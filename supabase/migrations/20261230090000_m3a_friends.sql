-- M3A: recommendations, notifications, blocking.
-- None of these tables can be read directly. A sender must not learn that a
-- recommendation was dismissed, and nobody may learn that they were blocked, so
-- the functions below decide what each person gets to see.

create table public.recommendations (
  id bigint generated always as identity primary key,
  sender uuid not null references public.profiles (id) on delete cascade,
  recipient uuid not null references public.profiles (id) on delete cascade,
  title_id bigint not null references public.titles (id),
  note text not null default '' check (char_length(note) <= 200),
  reasons text[] not null default '{}' check (cardinality(reasons) <= 3 and reasons <@ array[
    'story', 'acting', 'visuals', 'music', 'funny', 'emotional', 'twists', 'comfort', 'your_taste']),
  status text not null default 'inbox' check (status in ('inbox', 'accepted', 'watched', 'dismissed')),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender <> recipient)
);
-- The same title cannot be sent to the same person again until they answer.
create unique index recommendations_unanswered on public.recommendations (sender, recipient, title_id) where status = 'inbox';
create index recommendations_recipient on public.recommendations (recipient, created_at desc);
create index recommendations_sender on public.recommendations (sender, recipient);
create index recommendations_title on public.recommendations (recipient, title_id);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('friend_request', 'friend_accepted', 'recommendation', 'recommendation_watched')),
  actor uuid not null references public.profiles (id) on delete cascade,
  recommendation_id bigint references public.recommendations (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user on public.notifications (user_id, created_at desc);
create index notifications_actor on public.notifications (actor);
create index notifications_recommendation on public.notifications (recommendation_id);

create table public.blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index blocks_blocked on public.blocks (blocked);

-- Counts requests and recommendations, so undoing one does not reset the limit.
create table private.actions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  at timestamptz not null default now()
);
create index actions_recent on private.actions (user_id, kind, at);

alter table public.recommendations enable row level security;
alter table public.notifications enable row level security;
alter table public.blocks enable row level security;
alter table private.actions enable row level security;
revoke all on public.recommendations, public.notifications, public.blocks from anon, authenticated;
grant all on public.recommendations, public.notifications, public.blocks to service_role;

-- ----------------------------------------------------------------- helpers
create function private.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.connections
    where status = 'accepted' and least(requester, addressee) = least(a, b) and greatest(requester, addressee) = greatest(a, b));
$$;

create function private.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;

create function private.use_allowance(what text, allowed integer, every interval) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- One at a time for each person, so parallel requests cannot slip past the limit.
  perform 1 from public.profiles where id = auth.uid() for update;
  delete from private.actions where user_id = auth.uid() and at < now() - interval '1 day';
  if (select count(*) from private.actions where user_id = auth.uid() and kind = what and at > now() - every) >= allowed then
    raise exception 'too many requests' using errcode = 'P0429';
  end if;
  insert into private.actions (user_id, kind) values (auth.uid(), what);
end $$;

create function private.person_json(p public.profiles) returns json
language sql immutable set search_path = '' as $$
  select json_build_object('id', p.id, 'username', p.username, 'name', p.name, 'photo_path', p.photo_path);
$$;
create function private.title_json(t public.titles) returns json
language sql stable set search_path = '' as $$
  select json_build_object('id', t.id, 'tmdbId', t.tmdb_id, 'type', t.type, 'name', t.name, 'year', t.year,
    'posterPath', t.poster_path, 'genres', t.genres, 'score', t.score, 'overview', left(t.overview, 300), 'releaseDate', t.release_date);
$$;

-- ------------------------------------------------------------ keeping up
-- A request that is cancelled, declined or ended takes its notifications with it.
create function private.connection_ended() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications where kind in ('friend_request', 'friend_accepted')
    and ((user_id = old.requester and actor = old.addressee) or (user_id = old.addressee and actor = old.requester));
  return null;
end $$;
create trigger connection_ended after delete on public.connections
  for each row execute function private.connection_ended();

create function private.connection_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, kind, actor) values (new.addressee, 'friend_request', new.requester);
  elsif new.status = 'accepted' and old.status = 'pending' then
    delete from public.notifications where kind = 'friend_request' and user_id = new.addressee and actor = new.requester;
    insert into public.notifications (user_id, kind, actor) values (new.requester, 'friend_accepted', new.addressee);
  end if;
  return null;
end $$;
create trigger connection_changed after insert or update on public.connections
  for each row execute function private.connection_changed();

-- Adding a title to the watchlist anywhere in the app accepts its recommendations.
create function private.watchlist_answers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.in_watchlist then
    update public.recommendations set status = 'accepted', read_at = coalesce(read_at, now())
      where recipient = new.user_id and title_id = new.title_id and status = 'inbox';
  end if;
  return null;
end $$;
create trigger watchlist_answers after insert or update of in_watchlist on public.library_entries
  for each row execute function private.watchlist_answers();

create function private.finish_recommendations(who uuid, what bigint) returns void
language sql security definer set search_path = '' as $$
  with done as (
    update public.recommendations set status = 'watched', read_at = coalesce(read_at, now())
      where recipient = who and title_id = what and status in ('inbox', 'accepted')
      returning id, sender
  )
  insert into public.notifications (user_id, kind, actor, recommendation_id)
    select sender, 'recommendation_watched', who, id from done where private.are_friends(sender, who);
$$;

-- So does watching it, and the sender is told. Undoing that puts everything back.
create function private.viewing_answers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.season is null then perform private.finish_recommendations(new.user_id, new.title_id); end if;
    return null;
  end if;
  if old.season is null and not exists (select 1 from public.viewings
      where user_id = old.user_id and title_id = old.title_id and season is null) then
    delete from public.notifications n using public.recommendations r
      where n.recommendation_id = r.id and n.kind = 'recommendation_watched'
        and r.recipient = old.user_id and r.title_id = old.title_id;
    -- A sender may have sent it again since, and only one can be unanswered.
    update public.recommendations set status = 'accepted'
      where recipient = old.user_id and title_id = old.title_id and status = 'watched';
  end if;
  return null;
end $$;
create trigger viewing_answers after insert or delete on public.viewings
  for each row execute function private.viewing_answers();

-- ----------------------------------------------------------------- friends
-- Now also hides anyone blocked, in both directions.
create or replace function public.search_people(term text)
returns table (id uuid, username text, name text, photo_path text, state text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.name, p.photo_path,
    case when c.id is null then 'none'
         when c.status = 'accepted' then 'friends'
         when c.requester = auth.uid() then 'sent'
         else 'received' end
  from public.profiles p
  left join public.connections c
    on least(c.requester, c.addressee) = least(p.id, auth.uid())
   and greatest(c.requester, c.addressee) = greatest(p.id, auth.uid())
  where private.is_adult()
    and char_length(btrim(term, ' @')) >= 3
    and starts_with(p.username, lower(btrim(term, ' @')))
    and p.id <> auth.uid()
    and p.visibility <> 'only_me'
    and p.onboarding_step <> 'profile'
    and not private.is_blocked(p.id, auth.uid())
  order by p.username
  limit 20;
$$;

create or replace function public.request_connection(target uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  existing public.connections;
begin
  perform private.require_adult();
  if target = me then raise exception 'cannot add yourself' using errcode = '22023'; end if;

  select * into existing from public.connections
    where least(requester, addressee) = least(me, target)
      and greatest(requester, addressee) = greatest(me, target)
    for update;
  if found then
    if existing.status = 'accepted' then return 'friends'; end if;
    if existing.requester = me then return 'sent'; end if;
    update public.connections set status = 'accepted', responded_at = now() where id = existing.id;
    return 'friends';
  end if;

  perform private.use_allowance('request', 30, interval '1 hour');
  -- A blocked person gets the same answer as for someone who does not exist.
  if private.is_blocked(me, target) or not exists (select 1 from public.profiles
      where id = target and username is not null and visibility <> 'only_me') then
    raise exception 'person not found' using errcode = 'P0002';
  end if;
  insert into public.connections (requester, addressee) values (me, target)
    on conflict do nothing;
  return 'sent';
end $$;

-- Cancels a request, declines one, or ends a friendship. The other person is not told.
create function public.remove_connection(target uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.connections
    where auth.uid() in (requester, addressee) and target in (requester, addressee) and target <> auth.uid();
$$;

-- One person's page. Bio, join date and what you sent them are for friends only.
create function public.person_page(p_username text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  p public.profiles;
  c public.connections;
begin
  perform private.require_adult();
  select * into p from public.profiles where username = lower(btrim(p_username, ' @'));
  select * into c from public.connections
    where least(requester, addressee) = least(me, p.id) and greatest(requester, addressee) = greatest(me, p.id);
  if p.id is null or private.is_blocked(me, p.id)
    or (p.visibility = 'only_me' and p.id <> me and c.id is null) then
    raise exception 'person not found' using errcode = 'P0002';
  end if;
  return json_build_object(
    'person', private.person_json(p),
    'state', case when p.id = me then 'me' when c.id is null then 'none' when c.status = 'accepted' then 'friends'
      when c.requester = me then 'sent' else 'received' end,
    'bio', case when p.id = me or c.status = 'accepted' then p.bio end,
    'joinedAt', case when p.id = me or c.status = 'accepted' then p.created_at end,
    'friendsSince', case when c.status = 'accepted' then c.responded_at end,
    -- "Watched" is shared with the sender. Anything else only reads as sent.
    'sent', case when c.status = 'accepted' then (
      select coalesce(json_agg(json_build_object('id', r.id, 'title', private.title_json(t), 'watched', r.status = 'watched', 'createdAt', r.created_at)
        order by r.created_at desc), '[]'::json)
      from (select * from public.recommendations where sender = me and recipient = p.id order by created_at desc limit 50) r
      join public.titles t on t.id = r.title_id) else '[]'::json end);
end $$;

-- ---------------------------------------------------------------- blocking
create function public.block_person(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  perform private.require_adult();
  if target = me then raise exception 'cannot block yourself' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = target) then
    raise exception 'person not found' using errcode = 'P0002';
  end if;
  insert into public.blocks (blocker, blocked) values (me, target) on conflict do nothing;
  delete from public.connections where me in (requester, addressee) and target in (requester, addressee);
  delete from public.notifications where (user_id = me and actor = target) or (user_id = target and actor = me);
end $$;

create function public.unblock_person(target uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.blocks where blocker = auth.uid() and blocked = target;
$$;

create function public.my_blocks() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('person', private.person_json(p), 'blockedAt', b.created_at) order by b.created_at desc), '[]'::json)
  from public.blocks b join public.profiles p on p.id = b.blocked where b.blocker = auth.uid();
$$;

-- --------------------------------------------------------- recommendations
-- Returns how many were sent. Friends who have not answered an earlier one are skipped.
create function public.send_recommendation(p_title bigint, p_to uuid[], p_note text default '', p_reasons text[] default '{}')
returns json language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  friend uuid;
  new_id bigint;
  sent integer := 0;
  people uuid[];
begin
  perform private.require_adult();
  select coalesce(array_agg(distinct u), '{}') into people from unnest(p_to) u;
  if cardinality(people) not between 1 and 20 then raise exception 'choose 1 to 20 people' using errcode = '22023'; end if;
  if exists (select 1 from unnest(people) u where not private.are_friends(me, u)) then
    raise exception 'only friends can be sent a recommendation' using errcode = '42501';
  end if;
  foreach friend in array people loop
    insert into public.recommendations (sender, recipient, title_id, note, reasons)
      values (me, friend, p_title, btrim(coalesce(p_note, '')), coalesce(p_reasons, '{}'))
      on conflict (sender, recipient, title_id) where status = 'inbox' do nothing
      returning id into new_id;
    if new_id is not null then
      perform private.use_allowance('recommend', 50, interval '1 day');
      insert into public.notifications (user_id, kind, actor, recommendation_id) values (friend, 'recommendation', me, new_id);
      sent := sent + 1;
    end if;
  end loop;
  return json_build_object('sent', sent, 'skipped', cardinality(people) - sent);
end $$;

create function public.my_recommendations() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('id', r.id, 'sender', private.person_json(p), 'title', private.title_json(t),
    'note', r.note, 'reasons', r.reasons, 'status', r.status, 'createdAt', r.created_at, 'readAt', r.read_at) order by r.created_at desc), '[]'::json)
  from (select * from public.recommendations x where x.recipient = auth.uid() and not private.is_blocked(x.sender, x.recipient)
    order by x.created_at desc limit 500) r
  join public.profiles p on p.id = r.sender
  join public.titles t on t.id = r.title_id;
$$;

-- dismiss: hide it. restore: undo that. watched: you had already seen it.
create function public.answer_recommendation(p_id bigint, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r public.recommendations;
begin
  select * into r from public.recommendations where id = p_id and recipient = me for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_action = 'dismiss' and r.status in ('inbox', 'accepted') then
    update public.recommendations set status = 'dismissed', read_at = coalesce(read_at, now()) where id = p_id;
  elsif p_action = 'restore' and r.status = 'dismissed' then
    update public.recommendations set status = case when exists (select 1 from public.library_entries e
        where e.user_id = me and e.title_id = r.title_id and e.in_watchlist)
      or exists (select 1 from public.recommendations o where o.sender = r.sender and o.recipient = me
        and o.title_id = r.title_id and o.status = 'inbox') then 'accepted' else 'inbox' end where id = p_id;
  elsif p_action = 'watched' and exists (select 1 from public.viewings
      where user_id = me and title_id = r.title_id and season is null) then
    perform private.finish_recommendations(me, r.title_id);
  else
    raise exception 'cannot do that' using errcode = '22023';
  end if;
end $$;

-- Without an id, marks every one as read.
create function public.read_recommendations(p_id bigint default null) returns void
language sql security definer set search_path = '' as $$
  update public.recommendations set read_at = now()
    where recipient = auth.uid() and read_at is null and (p_id is null or id = p_id);
  update public.notifications set read_at = now()
    where user_id = auth.uid() and read_at is null and kind = 'recommendation' and (p_id is null or recommendation_id = p_id);
$$;

-- ------------------------------------------------------------ notifications
create function public.my_notifications() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('id', n.id, 'kind', n.kind, 'actor', private.person_json(p),
    'title', case when t.id is not null then private.title_json(t) end, 'recommendationId', n.recommendation_id,
    'createdAt', n.created_at, 'readAt', n.read_at) order by n.created_at desc, n.id desc), '[]'::json)
  from (select * from public.notifications x where x.user_id = auth.uid() order by x.created_at desc limit 100) n
  join public.profiles p on p.id = n.actor
  left join public.recommendations r on r.id = n.recommendation_id
  left join public.titles t on t.id = r.title_id;
$$;

create function public.read_notifications(p_id bigint default null) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
    where user_id = auth.uid() and read_at is null and (p_id is null or id = p_id);
$$;

revoke all on function
  private.are_friends(uuid, uuid), private.is_blocked(uuid, uuid), private.use_allowance(text, integer, interval),
  private.person_json(public.profiles), private.title_json(public.titles), private.connection_ended(),
  private.connection_changed(), private.watchlist_answers(), private.finish_recommendations(uuid, bigint), private.viewing_answers()
  from public, anon, authenticated;
revoke all on function
  public.remove_connection(uuid), public.person_page(text), public.block_person(uuid), public.unblock_person(uuid),
  public.my_blocks(), public.send_recommendation(bigint, uuid[], text, text[]), public.my_recommendations(),
  public.answer_recommendation(bigint, text), public.read_recommendations(bigint),
  public.my_notifications(), public.read_notifications(bigint)
  from public, anon, authenticated;
grant execute on function
  public.remove_connection(uuid), public.person_page(text), public.block_person(uuid), public.unblock_person(uuid),
  public.my_blocks(), public.send_recommendation(bigint, uuid[], text, text[]), public.my_recommendations(),
  public.answer_recommendation(bigint, text), public.read_recommendations(bigint),
  public.my_notifications(), public.read_notifications(bigint)
  to authenticated;
