-- M3B: friends' verdicts and reviews, likes, comments, shared lists.
-- Other people's rows are never readable directly. The functions below answer only
-- for accepted friends, and only for what its owner set to "Friends".

create table public.likes (
  author uuid not null,
  title_id bigint not null,
  person uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (author, title_id, person),
  foreign key (author, title_id) references public.ratings (user_id, title_id) on delete cascade,
  check (author <> person)
);
create index likes_person on public.likes (person);

create table public.comments (
  id bigint generated always as identity primary key,
  author uuid not null,
  title_id bigint not null,
  person uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now(),
  foreign key (author, title_id) references public.ratings (user_id, title_id) on delete cascade
);
create index comments_review on public.comments (author, title_id, created_at);
create index comments_person on public.comments (person);

alter table public.lists add column visibility text not null default 'only_me' check (visibility in ('only_me', 'friends'));

alter table public.notifications
  add column title_id bigint references public.titles (id),
  add column comment_id bigint references public.comments (id) on delete cascade,
  -- Whose review it is about.
  add column author uuid references public.profiles (id) on delete cascade,
  drop constraint notifications_kind_check,
  add constraint notifications_kind_check check (kind in ('friend_request', 'friend_accepted', 'recommendation',
    'recommendation_watched', 'review_liked', 'review_commented', 'review_replied'));
create index notifications_comment on public.notifications (comment_id);
create index notifications_author on public.notifications (author);

alter table public.likes enable row level security;
alter table public.comments enable row level security;
revoke all on public.likes, public.comments from anon, authenticated;
grant all on public.likes, public.comments to service_role;

-- ----------------------------------------------------------------- helpers
create function private.can_see_review(who uuid, p_author uuid, p_title bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ratings r where r.user_id = p_author and r.title_id = p_title
    and (p_author = who or (r.visibility = 'friends' and private.are_friends(who, p_author))));
$$;

-- What someone leaves on a review shows only while they are friends with its author,
-- and never to someone who blocked them or whom they blocked.
create function private.shows_to(viewer uuid, p_author uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (p_person = p_author or private.are_friends(p_author, p_person)) and not private.is_blocked(viewer, p_person);
$$;

create function private.review_json(r public.ratings) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('verdict', r.verdict, 'stars', r.stars, 'review', r.review, 'hasSpoiler', r.has_spoiler,
    'at', r.updated_at,
    'likes', (select count(*) from public.likes l where l.author = r.user_id and l.title_id = r.title_id
      and private.shows_to(auth.uid(), r.user_id, l.person)),
    'liked', exists (select 1 from public.likes l where l.author = r.user_id and l.title_id = r.title_id and l.person = auth.uid()),
    'comments', (select count(*) from public.comments c where c.author = r.user_id and c.title_id = r.title_id
      and private.shows_to(auth.uid(), r.user_id, c.person)));
$$;

-- ----------------------------------------------------------------- reading
-- Your own review of a title with its likes and comments, and each friend's.
create function public.title_opinions(p_title bigint) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'mine', (select private.review_json(r) from public.ratings r where r.user_id = auth.uid() and r.title_id = p_title),
    'friends', (select coalesce(json_agg(json_build_object('person', private.person_json(p), 'review', private.review_json(r)) order by r.updated_at desc), '[]'::json)
      from public.ratings r join public.profiles p on p.id = r.user_id
      where r.title_id = p_title and r.user_id <> auth.uid() and private.can_see_review(auth.uid(), r.user_id, p_title)));
$$;

-- What a friend shares: their latest verdicts and their shared lists. Empty for anyone else.
create function public.friend_shares(p_person uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'reviews', (select coalesce(json_agg(json_build_object('title', private.title_json(t), 'review', private.review_json(r)) order by r.updated_at desc), '[]'::json)
      from (select * from public.ratings x where x.user_id = p_person and x.visibility = 'friends'
        and private.are_friends(auth.uid(), p_person) order by x.updated_at desc limit 50) r
      join public.titles t on t.id = r.title_id),
    'lists', (select coalesce(json_agg(json_build_object('id', l.id, 'name', l.name, 'description', l.description,
        'count', (select count(*) from public.list_items i where i.list_id = l.id),
        'posters', (select coalesce(json_agg(x.poster_path), '[]'::json) from (select t.poster_path from public.list_items i
          join public.titles t on t.id = i.title_id where i.list_id = l.id order by i.position limit 3) x)) order by l.updated_at desc), '[]'::json)
      from public.lists l where l.user_id = p_person and l.visibility = 'friends' and private.are_friends(auth.uid(), p_person)));
$$;

create function public.shared_list(p_list bigint) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  answer json;
begin
  select json_build_object('id', l.id, 'name', l.name, 'description', l.description, 'owner', private.person_json(p),
    'items', (select coalesce(json_agg(json_build_object('note', i.note, 'position', i.position, 'title', private.title_json(t)) order by i.position, i.added_at), '[]'::json)
      from public.list_items i join public.titles t on t.id = i.title_id where i.list_id = l.id))
    into answer
    from public.lists l join public.profiles p on p.id = l.user_id
    where l.id = p_list and l.visibility = 'friends' and private.are_friends(auth.uid(), l.user_id);
  if answer is null then raise exception 'list not found' using errcode = 'P0002'; end if;
  return answer;
end $$;

create function public.review_page(p_username text, p_title bigint) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  p public.profiles;
  answer json;
begin
  select * into p from public.profiles where username = lower(btrim(p_username, ' @'));
  if p.id is null or not private.can_see_review(me, p.id, p_title) then
    raise exception 'review not found' using errcode = 'P0002';
  end if;
  select json_build_object('author', private.person_json(p), 'mine', p.id = me, 'title', private.title_json(t),
    'review', private.review_json(r), 'visibility', case when p.id = me then r.visibility end,
    'likedBy', (select coalesce(json_agg(private.person_json(x) order by l.created_at desc), '[]'::json)
      from public.likes l join public.profiles x on x.id = l.person
      where l.author = p.id and l.title_id = p_title and private.shows_to(me, p.id, l.person)),
    'comments', (select coalesce(json_agg(json_build_object('id', c.id, 'person', private.person_json(x), 'body', c.body,
        'createdAt', c.created_at, 'canDelete', me in (c.person, p.id)) order by c.created_at, c.id), '[]'::json)
      from public.comments c join public.profiles x on x.id = c.person
      where c.author = p.id and c.title_id = p_title and private.shows_to(me, p.id, c.person)))
    into answer
    from public.ratings r join public.titles t on t.id = r.title_id
    where r.user_id = p.id and r.title_id = p_title;
  return answer;
end $$;

-- ----------------------------------------------------------------- writing
create function public.like_review(p_author uuid, p_title bigint, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  perform private.require_adult();
  if not p_on then
    delete from public.likes where author = p_author and title_id = p_title and person = me;
    delete from public.notifications where kind = 'review_liked' and user_id = p_author and actor = me and title_id = p_title;
    return;
  end if;
  if p_author = me or not private.can_see_review(me, p_author, p_title) then
    raise exception 'review not found' using errcode = 'P0002';
  end if;
  insert into public.likes (author, title_id, person) values (p_author, p_title, me) on conflict do nothing;
  if found then
    perform private.use_allowance('like', 300, interval '1 day');
    insert into public.notifications (user_id, kind, actor, title_id, author) values (p_author, 'review_liked', me, p_title, p_author);
  end if;
end $$;

create function public.add_comment(p_author uuid, p_title bigint, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_id bigint;
begin
  perform private.require_adult();
  if not private.can_see_review(me, p_author, p_title) then
    raise exception 'review not found' using errcode = 'P0002';
  end if;
  perform private.use_allowance('comment', 100, interval '1 day');
  insert into public.comments (author, title_id, person, body) values (p_author, p_title, me, btrim(p_body)) returning id into new_id;
  if me <> p_author then
    insert into public.notifications (user_id, kind, actor, title_id, author, comment_id)
      values (p_author, 'review_commented', me, p_title, p_author, new_id);
  else
    -- The author answered, so tell the friends who commented.
    insert into public.notifications (user_id, kind, actor, title_id, author, comment_id)
      select distinct c.person, 'review_replied', me, p_title, p_author, new_id
      from public.comments c where c.author = p_author and c.title_id = p_title and c.person <> me
        and private.can_see_review(c.person, p_author, p_title);
  end if;
end $$;

-- Your own comments, and any comment on your own review.
create function public.delete_comment(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.comments where id = p_id and auth.uid() in (person, author);
  if not found then raise exception 'comment not found' using errcode = 'P0002'; end if;
end $$;

-- ------------------------------------------------------------------- lists
-- Leaving out p_visibility keeps it as it is, or "Only me" for a new list.
drop function public.save_list(text, text, bigint);
create function public.save_list(p_name text, p_description text default '', p_list bigint default null, p_visibility text default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  saved bigint;
begin
  perform private.require_adult();
  if p_list is null then
    if (select count(*) from public.lists where user_id = auth.uid()) >= 100 then
      raise exception 'too many lists' using errcode = '22023';
    end if;
    insert into public.lists (user_id, name, description, visibility)
      values (auth.uid(), btrim(p_name), btrim(coalesce(p_description, '')), coalesce(p_visibility, 'only_me')) returning id into saved;
  else
    update public.lists set name = btrim(p_name), description = btrim(coalesce(p_description, '')),
        visibility = coalesce(p_visibility, visibility), updated_at = now()
      where id = p_list and user_id = auth.uid() returning id into saved;
    if saved is null then raise exception 'list not found' using errcode = 'P0002'; end if;
  end if;
  return saved;
end $$;

create or replace function public.my_lists() returns json
language sql stable security invoker set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
    'id', l.id, 'name', l.name, 'description', l.description, 'visibility', l.visibility,
    'items', (select coalesce(json_agg(json_build_object('note', i.note, 'position', i.position, 'title', json_build_object(
        'id', t.id, 'tmdbId', t.tmdb_id, 'type', t.type, 'name', t.name, 'year', t.year, 'posterPath', t.poster_path,
        'genres', t.genres, 'score', t.score, 'overview', '', 'releaseDate', t.release_date)) order by i.position, i.added_at), '[]'::json)
      from public.list_items i join public.titles t on t.id = i.title_id where i.list_id = l.id)
  ) order by l.updated_at desc), '[]'::json)
  from public.lists l where l.user_id = auth.uid();
$$;

-- ------------------------------------------------------------ notifications
-- "author" is whose review it is about, so the app can open it.
create or replace function public.my_notifications() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('id', n.id, 'kind', n.kind, 'actor', private.person_json(p),
    'title', case when t.id is not null then private.title_json(t) end, 'recommendationId', n.recommendation_id,
    'author', a.username, 'createdAt', n.created_at, 'readAt', n.read_at) order by n.created_at desc, n.id desc), '[]'::json)
  from (select * from public.notifications x where x.user_id = auth.uid() order by x.created_at desc limit 100) n
  join public.profiles p on p.id = n.actor
  left join public.recommendations r on r.id = n.recommendation_id
  left join public.titles t on t.id = coalesce(n.title_id, r.title_id)
  left join public.profiles a on a.id = n.author;
$$;

revoke all on function private.can_see_review(uuid, uuid, bigint), private.shows_to(uuid, uuid, uuid), private.review_json(public.ratings)
  from public, anon, authenticated;
revoke all on function
  public.title_opinions(bigint), public.friend_shares(uuid), public.shared_list(bigint), public.review_page(text, bigint),
  public.like_review(uuid, bigint, boolean), public.add_comment(uuid, bigint, text), public.delete_comment(bigint),
  public.save_list(text, text, bigint, text)
  from public, anon, authenticated;
grant execute on function
  public.title_opinions(bigint), public.friend_shares(uuid), public.shared_list(bigint), public.review_page(text, bigint),
  public.like_review(uuid, bigint, boolean), public.add_comment(uuid, bigint, text), public.delete_comment(bigint),
  public.save_list(text, text, bigint, text)
  to authenticated;
