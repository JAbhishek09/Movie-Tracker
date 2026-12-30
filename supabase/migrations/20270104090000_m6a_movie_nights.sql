-- M6A: movie nights in groups, and the city for booking buttons.

alter table public.profiles add column city text check (city ~ '^[a-z-]{2,30}$');
grant update (city) on public.profiles to authenticated;

create table public.group_plans (
  id bigint generated always as identity primary key,
  group_id bigint not null references public.groups (id) on delete cascade,
  title_id bigint not null references public.titles (id),
  -- These two are emptied when that person deletes their account.
  made_by uuid references public.profiles (id) on delete set null,
  booked_by uuid references public.profiles (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'chosen', 'booked', 'cancelled')),
  option_id bigint,
  created_at timestamptz not null default now(),
  check ((status in ('chosen', 'booked')) = (option_id is not null) or status = 'cancelled')
);
create index group_plans_group on public.group_plans (group_id);
create index group_plans_title on public.group_plans (title_id);
create index group_plans_made_by on public.group_plans (made_by);
create index group_plans_booked_by on public.group_plans (booked_by);

create table public.plan_options (
  id bigint generated always as identity primary key,
  plan_id bigint not null references public.group_plans (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  cinema text not null check (char_length(btrim(cinema)) between 1 and 80),
  starts_at timestamptz not null,
  -- Whole rupees for one ticket with all fees. Empty when not known.
  price integer check (price between 0 and 20000),
  link text check (char_length(link) <= 500),
  note text not null default '' check (char_length(note) <= 100),
  priced_at timestamptz not null default now(),
  unique (plan_id, id)
);
create index plan_options_by on public.plan_options (added_by);
alter table public.group_plans add constraint group_plans_option foreign key (id, option_id) references public.plan_options (plan_id, id);

create table public.plan_votes (
  option_id bigint not null references public.plan_options (id) on delete cascade,
  person uuid not null references public.profiles (id) on delete cascade,
  primary key (option_id, person)
);
create index plan_votes_person on public.plan_votes (person);
create table public.plan_answers (
  plan_id bigint not null references public.group_plans (id) on delete cascade,
  person uuid not null references public.profiles (id) on delete cascade,
  going boolean not null,
  primary key (plan_id, person)
);
create index plan_answers_person on public.plan_answers (person);

alter table public.group_plans enable row level security;
alter table public.plan_options enable row level security;
alter table public.plan_votes enable row level security;
alter table public.plan_answers enable row level security;
revoke all on public.group_plans, public.plan_options, public.plan_votes, public.plan_answers from anon, authenticated;
grant all on public.group_plans, public.plan_options, public.plan_votes, public.plan_answers to service_role;

alter table public.notifications drop constraint notifications_kind_check,
  add constraint notifications_kind_check check (kind in ('friend_request', 'friend_accepted', 'recommendation',
    'recommendation_watched', 'review_liked', 'review_commented', 'review_replied',
    'group_invite', 'group_joined', 'group_titles', 'group_recommended', 'group_owner',
    'group_plan', 'group_plan_chosen', 'group_plan_changed', 'group_plan_cancelled'));

create function private.filter_plan_words() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_words(new.cinema, new.note);
  return new;
end $$;
create trigger filter_words before insert or update of cinema, note on public.plan_options
  for each row execute function private.filter_plan_words();

-- Leaving a group takes your votes and answers with you.
create function private.leave_plans() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.plan_votes v using public.plan_options o, public.group_plans p
    where v.person = old.user_id and o.id = v.option_id and p.id = o.plan_id and p.group_id = old.group_id;
  delete from public.plan_answers a using public.group_plans p
    where a.person = old.user_id and p.id = a.plan_id and p.group_id = old.group_id;
  return null;
end $$;
create trigger leave_plans after delete on public.group_members
  for each row execute function private.leave_plans();

-- ----------------------------------------------------------------- helpers
-- Over once the chosen show began four hours ago, or every suggestion has passed.
create function private.plan_over(p public.group_plans) returns boolean
language sql stable security definer set search_path = '' as $$
  select p.status = 'cancelled' or coalesce((select max(o.starts_at) from public.plan_options o
    where o.plan_id = p.id and (p.option_id is null or o.id = p.option_id)) < now() - interval '4 hours', true);
$$;

-- Only booking sites people know, so a plan cannot carry a scam link.
create function private.booking_link(link text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  tidy text := nullif(btrim(coalesce(link, '')), '');
begin
  if tidy is null then return null; end if;
  if tidy !~* '^https://([a-z0-9-]+\.)*(bookmyshow\.com|district\.in|pvrcinemas\.com|pvrinox\.com|inoxmovies\.com|cinepolisindia\.com)([/?#][^\s<>"]*)?$' then
    raise exception 'not a booking site' using errcode = 'P0423';
  end if;
  return tidy;
end $$;

create function private.check_show(starts timestamptz) returns void
language plpgsql stable set search_path = '' as $$
begin
  if starts is null or starts < now() or starts > now() + interval '1 year' then
    raise exception 'the show must be in the coming year' using errcode = '22023';
  end if;
end $$;

-- Finds and locks a plan that can still change. `needs_lead` is for its maker or the group's owner.
create function private.live_plan(p_plan bigint, needs_lead boolean default false) returns public.group_plans
language plpgsql security definer set search_path = '' as $$
declare
  p public.group_plans;
begin
  perform private.require_adult();
  select * into p from public.group_plans where id = p_plan for update;
  if not found or private.group_role(p.group_id, auth.uid()) is null then raise exception 'plan not found' using errcode = 'P0002'; end if;
  if needs_lead and p.made_by is distinct from auth.uid() and private.group_role(p.group_id, auth.uid()) <> 'owner' then
    raise exception 'only the planner or the owner can do that' using errcode = '42501';
  end if;
  if private.plan_over(p) then raise exception 'this plan is over' using errcode = '22023'; end if;
  return p;
end $$;

create function private.new_option(p_plan bigint, p_cinema text, p_starts timestamptz, p_price integer, p_link text, p_note text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  saved bigint;
begin
  perform private.check_show(p_starts);
  perform private.use_allowance('plan_option', 20, interval '1 day');
  insert into public.plan_options (plan_id, added_by, cinema, starts_at, price, link, note)
    values (p_plan, auth.uid(), btrim(p_cinema), p_starts, p_price, private.booking_link(p_link), btrim(coalesce(p_note, ''))) returning id into saved;
  -- Whoever suggests a show can make it.
  insert into public.plan_votes (option_id, person) values (saved, auth.uid());
  return saved;
end $$;

-- ------------------------------------------------------------------- plans
create function public.start_plan(p_group bigint, p_title bigint, p_cinema text, p_starts timestamptz, p_price integer default null, p_link text default null, p_note text default '')
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  saved bigint;
begin
  perform private.require_group(p_group);
  perform 1 from public.groups where id = p_group for update;
  if (select count(*) from public.group_plans p where p.group_id = p_group and not private.plan_over(p)) >= 5 then
    raise exception 'too many plans' using errcode = 'P0429';
  end if;
  insert into public.group_plans (group_id, title_id, made_by) values (p_group, p_title, auth.uid()) returning id into saved;
  perform private.new_option(saved, p_cinema, p_starts, p_price, p_link, p_note);
  -- A title you plan to see together belongs in the shared watchlist too.
  if (select count(*) from public.group_titles where group_id = p_group) < 500 then
    insert into public.group_titles (group_id, title_id, added_by) values (p_group, p_title, auth.uid()) on conflict do nothing;
  end if;
  perform private.tell_group(p_group, 'group_plan', p_title);
  return saved;
end $$;

create function public.add_plan_option(p_plan bigint, p_cinema text, p_starts timestamptz, p_price integer default null, p_link text default null, p_note text default '')
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  p public.group_plans := private.live_plan(p_plan);
begin
  if p.status <> 'open' then raise exception 'a show is already chosen' using errcode = '22023'; end if;
  if (select count(*) from public.plan_options where plan_id = p.id) >= 10 then raise exception 'too many shows' using errcode = 'P0429'; end if;
  return private.new_option(p.id, p_cinema, p_starts, p_price, p_link, p_note);
end $$;

create function public.edit_plan_option(p_option bigint, p_cinema text, p_starts timestamptz, p_price integer default null, p_link text default null, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  p public.group_plans := private.live_plan((select plan_id from public.plan_options where id = p_option));
  o public.plan_options;
  moved boolean;
begin
  select * into o from public.plan_options where id = p_option;
  if o.added_by is distinct from auth.uid() then raise exception 'only who added it can change it' using errcode = '42501'; end if;
  if p.status = 'booked' then raise exception 'already booked' using errcode = '22023'; end if;
  perform private.check_show(p_starts);
  moved := (o.cinema, o.starts_at) is distinct from (btrim(p_cinema), p_starts);
  update public.plan_options set cinema = btrim(p_cinema), starts_at = p_starts, link = private.booking_link(p_link), note = btrim(coalesce(p_note, '')),
    price = p_price, priced_at = case when price is distinct from p_price then now() else priced_at end where id = o.id;
  if moved then delete from public.plan_votes where option_id = o.id and person <> auth.uid(); end if;
  -- A yes was for the old time and price, so it has to be given again.
  if p.option_id = o.id and (moved or o.price is distinct from p_price) then
    delete from public.plan_answers where plan_id = p.id;
    perform private.tell_group(p.group_id, 'group_plan_changed', p.title_id);
  end if;
end $$;

create function public.remove_plan_option(p_option bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.group_plans := private.live_plan((select plan_id from public.plan_options where id = p_option));
begin
  if p.option_id = p_option then raise exception 'this show is chosen' using errcode = '22023'; end if;
  if (select count(*) from public.plan_options where plan_id = p.id) = 1 then raise exception 'cancel the plan instead' using errcode = '22023'; end if;
  delete from public.plan_options where id = p_option
    and (auth.uid() in (added_by, p.made_by) or private.group_role(p.group_id, auth.uid()) = 'owner');
  if not found then raise exception 'not yours to remove' using errcode = '42501'; end if;
end $$;

create function public.vote_plan_option(p_option bigint, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.group_plans := private.live_plan((select plan_id from public.plan_options where id = p_option));
begin
  if p.status <> 'open' then raise exception 'a show is already chosen' using errcode = '22023'; end if;
  if p_on then
    insert into public.plan_votes (option_id, person) values (p_option, auth.uid()) on conflict do nothing;
  else
    delete from public.plan_votes where option_id = p_option and person = auth.uid();
  end if;
end $$;

-- Locks one show, or with nothing opens the choice again.
create function public.choose_plan_option(p_plan bigint, p_option bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.group_plans := private.live_plan(p_plan, true);
begin
  if p.status = 'booked' then raise exception 'already booked' using errcode = '22023'; end if;
  if p.option_id is not distinct from p_option then return; end if;
  if p_option is not null and not exists (select 1 from public.plan_options where id = p_option and plan_id = p.id and starts_at > now()) then
    raise exception 'that show has passed' using errcode = '22023';
  end if;
  update public.group_plans set option_id = p_option, status = case when p_option is null then 'open' else 'chosen' end where id = p.id;
  delete from public.plan_answers where plan_id = p.id;
  if p_option is null then
    perform private.tell_group(p.group_id, 'group_plan_changed', p.title_id);
  else
    insert into public.plan_answers (plan_id, person, going) values (p.id, auth.uid(), true);
    perform private.tell_group(p.group_id, 'group_plan_chosen', p.title_id);
  end if;
end $$;

create function public.answer_plan(p_plan bigint, p_going boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.group_plans := private.live_plan(p_plan);
begin
  if p.option_id is null then raise exception 'no show chosen yet' using errcode = '22023'; end if;
  insert into public.plan_answers (plan_id, person, going) values (p.id, auth.uid(), p_going)
    on conflict (plan_id, person) do update set going = excluded.going;
end $$;

create function public.book_plan(p_plan bigint, p_booked boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.group_plans := private.live_plan(p_plan);
begin
  if p.option_id is null then raise exception 'no show chosen yet' using errcode = '22023'; end if;
  if p_booked then
    if p.status = 'booked' then raise exception 'already booked' using errcode = '22023'; end if;
    update public.group_plans set status = 'booked', booked_by = auth.uid() where id = p.id;
    insert into public.plan_answers (plan_id, person, going) values (p.id, auth.uid(), true)
      on conflict (plan_id, person) do update set going = true;
  else
    if auth.uid() is distinct from p.booked_by and auth.uid() is distinct from p.made_by and private.group_role(p.group_id, auth.uid()) <> 'owner' then
      raise exception 'only who booked can undo it' using errcode = '42501';
    end if;
    update public.group_plans set status = 'chosen', booked_by = null where id = p.id;
  end if;
end $$;

create function public.cancel_plan(p_plan bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.group_plans := private.live_plan(p_plan, true);
begin
  update public.group_plans set status = 'cancelled' where id = p.id;
  perform private.tell_group(p.group_id, 'group_plan_cancelled', p.title_id);
end $$;

-- Everything a member may see. People you blocked, or who blocked you, are left out.
create function public.group_plans(p_group bigint) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  perform private.require_group(p_group);
  return (select coalesce(json_agg(json_build_object(
    'id', p.id, 'title', private.title_json(t), 'status', p.status, 'optionId', p.option_id, 'over', private.plan_over(p), 'createdAt', p.created_at,
    'madeBy', (select private.person_json(m) from public.profiles m where m.id = p.made_by and not private.is_blocked(me, m.id)),
    'bookedBy', (select private.person_json(m) from public.profiles m where m.id = p.booked_by and not private.is_blocked(me, m.id)),
    'canLead', p.made_by is not distinct from me or private.group_role(p_group, me) = 'owner',
    'options', (select coalesce(json_agg(json_build_object('id', o.id, 'cinema', o.cinema, 'startsAt', o.starts_at, 'price', o.price, 'link', o.link,
        'note', case when private.is_blocked(me, o.added_by) then '' else o.note end, 'pricedAt', o.priced_at, 'addedBy', case when not private.is_blocked(me, o.added_by) then (select private.person_json(m) from public.profiles m where m.id = o.added_by) end,
        'mine', o.added_by is not distinct from me,
        'voters', (select coalesce(json_agg(private.person_json(m) order by m.name), '[]'::json) from public.plan_votes v join public.profiles m on m.id = v.person
          where v.option_id = o.id and not private.is_blocked(me, m.id))) order by o.id), '[]'::json)
      from public.plan_options o where o.plan_id = p.id),
    'answers', (select coalesce(json_agg(json_build_object('person', private.person_json(m), 'going', a.going) order by m.name), '[]'::json)
      from public.plan_answers a join public.profiles m on m.id = a.person where a.plan_id = p.id and not private.is_blocked(me, m.id)))
    order by p.id desc), '[]'::json)
  from (select * from public.group_plans where group_id = p_group order by id desc limit 100) p join public.titles t on t.id = p.title_id);
end $$;

-- ------------------------------------------- reports and download, extended
alter table public.reports drop constraint reports_kind_check,
  add constraint reports_kind_check check (kind in ('person', 'review', 'comment', 'recommendation', 'list', 'group', 'group_post', 'plan_option'));

create or replace function public.send_report(p_kind text, p_ref text, p_reason text, p_details text default '', p_title bigint default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  who uuid;
  copy jsonb;
  place jsonb := jsonb_build_object('id', p_ref);
begin
  perform private.require_adult();
  if p_kind = 'person' then
    select p.id, jsonb_build_object('text', p.bio, 'photoPath', p.photo_path) into who, copy
      from public.profiles p where p.id = p_ref::uuid and p.username is not null
        -- Blocking someone first must not stop you reporting them.
        and (exists (select 1 from public.blocks b where b.blocker = me and b.blocked = p.id)
          or (not private.is_blocked(me, p.id) and (p.visibility <> 'only_me'
            or exists (select 1 from public.connections c where me in (c.requester, c.addressee) and p.id in (c.requester, c.addressee))
            or exists (select 1 from public.group_members a join public.group_members b on b.group_id = a.group_id where a.user_id = me and b.user_id = p.id))));
  elsif p_kind = 'review' then
    place := place || jsonb_build_object('title', p_title);
    select r.user_id, jsonb_build_object('text', r.review, 'about', t.name) into who, copy
      from public.ratings r join public.titles t on t.id = r.title_id
      where r.user_id = p_ref::uuid and r.title_id = p_title and private.can_see_review(me, r.user_id, p_title);
  elsif p_kind = 'comment' then
    select c.person, jsonb_build_object('text', c.body, 'about', t.name) into who, copy
      from public.comments c join public.titles t on t.id = c.title_id
      where c.id = p_ref::bigint and private.can_see_review(me, c.author, c.title_id) and private.shows_to(me, c.author, c.person);
  elsif p_kind = 'recommendation' then
    select r.sender, jsonb_build_object('text', r.note, 'about', t.name) into who, copy
      from public.recommendations r join public.titles t on t.id = r.title_id
      where r.id = p_ref::bigint and r.recipient = me and not private.is_blocked(me, r.sender);
  elsif p_kind = 'list' then
    select l.user_id, jsonb_build_object('about', l.name, 'text', concat_ws(E'\n', nullif(l.description, ''),
        (select string_agg(i.note, E'\n' order by i.position) from public.list_items i where i.list_id = l.id and i.note <> ''))) into who, copy
      from public.lists l where l.id = p_ref::bigint and l.visibility = 'friends' and private.are_friends(me, l.user_id);
  elsif p_kind = 'group' then
    select m.user_id, jsonb_build_object('about', g.name, 'text', g.description, 'photoPath', g.photo_path) into who, copy
      from public.groups g join public.group_members m on m.group_id = g.id and m.role = 'owner'
      where g.id = p_ref::bigint and (private.group_role(g.id, me) is not null
        or exists (select 1 from public.group_invites i where i.group_id = g.id and i.user_id = me));
  elsif p_kind = 'group_post' then
    select o.person, jsonb_build_object('text', o.note, 'about', t.name) into who, copy
      from public.group_posts o join public.titles t on t.id = o.title_id
      where o.id = p_ref::bigint and private.group_role(o.group_id, me) is not null and not private.is_blocked(me, o.person);
  elsif p_kind = 'plan_option' then
    select o.added_by, jsonb_build_object('text', concat_ws(E'\n', o.cinema, nullif(o.note, ''), o.link), 'about', t.name) into who, copy
      from public.plan_options o join public.group_plans p on p.id = o.plan_id join public.titles t on t.id = p.title_id
      where o.id = p_ref::bigint and private.group_role(p.group_id, me) is not null and not private.is_blocked(me, o.added_by);
  end if;
  if who is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if who = me then raise exception 'cannot report yourself' using errcode = '22023'; end if;

  perform private.use_allowance('report', 20, interval '1 day');
  perform private.drop_old_reports();
  insert into public.reports (reporter, reported, kind, target, snapshot, reason, details)
    select me, who, p_kind, place, copy || jsonb_build_object('name', p.name, 'username', p.username), p_reason, btrim(coalesce(p_details, ''))
    from public.profiles p where p.id = who
    on conflict do nothing;
end $$;

create or replace function private.remove_reported(r public.reports) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ref text := r.target ->> 'id';
begin
  case r.kind
    when 'person' then update public.profiles set name = 'Member', bio = '', photo_path = null,
      username = 'user' || left(replace(gen_random_uuid()::text, '-', ''), 12) where id = r.reported;
    when 'review' then update public.ratings set review = '' where user_id = r.reported and title_id = (r.target ->> 'title')::bigint;
    when 'comment' then delete from public.comments where id = ref::bigint;
    when 'recommendation' then update public.recommendations set note = '' where id = ref::bigint;
    when 'list' then update public.lists set visibility = 'only_me' where id = ref::bigint;
    when 'group' then update public.groups set name = 'Group', description = '', photo_path = null where id = ref::bigint;
    when 'group_post' then update public.group_posts set note = '' where id = ref::bigint;
    when 'plan_option' then update public.plan_options set cinema = 'Removed', note = '', link = null where id = ref::bigint;
  end case;
end $$;

create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  perform private.require_recent_login();
  return jsonb_build_object(
    'exportedAt', now(),
    'profile', (select jsonb_build_object('email', (select u.email from auth.users u where u.id = me), 'name', p.name, 'username', p.username, 'bio', p.bio,
        'joinedAt', p.created_at, 'visibility', p.visibility, 'country', p.country, 'city', p.city, 'mutedNotifications', p.muted,
        'genres', (select coalesce(jsonb_agg(g.genre order by g.genre), '[]') from public.user_genres g where g.user_id = me),
        'services', (select coalesce(jsonb_agg(jsonb_build_object('country', s.country, 'serviceId', s.service_id)), '[]') from public.user_services s where s.user_id = me))
      from public.profiles p where p.id = me),
    'diary', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('season', v.season, 'episode', v.episode, 'watchedOn', v.watched_on,
        'place', v.place, 'loggedAt', v.created_at, 'tags', (select coalesce(jsonb_agg(g.name order by g.name), '[]') from public.viewing_tags vt
          join public.tags g on g.id = vt.tag_id where vt.viewing_id = v.id)) order by v.watched_on, v.id), '[]')
      from public.viewings v join public.titles t on t.id = v.title_id where v.user_id = me),
    'verdicts', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('verdict', r.verdict, 'stars', r.stars, 'review', r.review,
        'hasSpoiler', r.has_spoiler, 'visibility', r.visibility, 'updatedAt', r.updated_at) order by r.updated_at), '[]')
      from public.ratings r join public.titles t on t.id = r.title_id where r.user_id = me),
    'notes', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('note', n.body, 'updatedAt', n.updated_at) order by n.updated_at), '[]')
      from public.notes n join public.titles t on t.id = n.title_id where n.user_id = me),
    'watchlist', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('addedAt', e.watchlisted_at) order by e.watchlisted_at), '[]')
      from public.library_entries e join public.titles t on t.id = e.title_id where e.user_id = me and e.in_watchlist),
    'favorites', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('addedAt', e.favorited_at) order by e.favorited_at), '[]')
      from public.library_entries e join public.titles t on t.id = e.title_id where e.user_id = me and e.favorite),
    'lists', (select coalesce(jsonb_agg(jsonb_build_object('name', l.name, 'description', l.description, 'visibility', l.visibility, 'createdAt', l.created_at,
        'items', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('note', i.note, 'addedAt', i.added_at) order by i.position), '[]')
          from public.list_items i join public.titles t on t.id = i.title_id where i.list_id = l.id)) order by l.created_at), '[]')
      from public.lists l where l.user_id = me),
    'friends', (select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'username', p.username, 'status', c.status, 'since', c.responded_at) order by p.name), '[]')
      from public.connections c join public.profiles p on p.id = case when c.requester = me then c.addressee else c.requester end where me in (c.requester, c.addressee)),
    'blocked', (select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'username', p.username, 'at', b.created_at)), '[]')
      from public.blocks b join public.profiles p on p.id = b.blocked where b.blocker = me),
    'recommendationsSent', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('to', p.username, 'note', r.note, 'reasons', r.reasons, 'at', r.created_at) order by r.created_at), '[]')
      from public.recommendations r join public.titles t on t.id = r.title_id join public.profiles p on p.id = r.recipient where r.sender = me),
    'recommendationsReceived', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('from', p.username, 'note', r.note, 'reasons', r.reasons, 'status', r.status, 'at', r.created_at) order by r.created_at), '[]')
      from public.recommendations r join public.titles t on t.id = r.title_id join public.profiles p on p.id = r.sender where r.recipient = me),
    'comments', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('reviewBy', p.username, 'comment', c.body, 'at', c.created_at) order by c.created_at), '[]')
      from public.comments c join public.titles t on t.id = c.title_id join public.profiles p on p.id = c.author where c.person = me),
    'likes', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('reviewBy', p.username, 'at', k.created_at) order by k.created_at), '[]')
      from public.likes k join public.titles t on t.id = k.title_id join public.profiles p on p.id = k.author where k.person = me),
    'groups', (select coalesce(jsonb_agg(jsonb_build_object('name', g.name, 'role', m.role, 'joinedAt', m.joined_at,
        'titlesAdded', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('addedAt', gt.added_at) order by gt.added_at), '[]')
          from public.group_titles gt join public.titles t on t.id = gt.title_id where gt.group_id = g.id and gt.added_by = me),
        'recommendations', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('note', o.note, 'reasons', o.reasons, 'at', o.created_at) order by o.created_at), '[]')
          from public.group_posts o join public.titles t on t.id = o.title_id where o.group_id = g.id and o.person = me)) order by g.name), '[]')
      from public.group_members m join public.groups g on g.id = m.group_id where m.user_id = me),
    'plans', (select coalesce(jsonb_agg(private.title_short(t) || jsonb_build_object('group', g.name, 'startedByMe', p.made_by is not distinct from me, 'bookedByMe', p.booked_by is not distinct from me,
        'going', (select a.going from public.plan_answers a where a.plan_id = p.id and a.person = me),
        'showsAdded', (select coalesce(jsonb_agg(jsonb_build_object('cinema', o.cinema, 'startsAt', o.starts_at, 'price', o.price, 'link', o.link, 'note', o.note) order by o.id), '[]')
          from public.plan_options o where o.plan_id = p.id and o.added_by = me),
        'votedFor', (select coalesce(jsonb_agg(o.cinema || ', ' || o.starts_at::text order by o.id), '[]') from public.plan_votes v join public.plan_options o on o.id = v.option_id where o.plan_id = p.id and v.person = me)) order by p.id), '[]')
      from public.group_plans p join public.groups g on g.id = p.group_id join public.titles t on t.id = p.title_id
      where me in (p.made_by, p.booked_by) or exists (select 1 from public.plan_answers a where a.plan_id = p.id and a.person = me)
        or exists (select 1 from public.plan_options o left join public.plan_votes v on v.option_id = o.id and v.person = me where o.plan_id = p.id and (o.added_by = me or v.person is not null))),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('kind', r.kind, 'reason', r.reason, 'details', r.details, 'status', r.status, 'at', r.created_at)), '[]')
      from public.reports r where r.reporter = me),
    'feedback', (select coalesce(jsonb_agg(jsonb_build_object('kind', f.kind, 'body', f.body, 'at', f.created_at)), '[]') from public.feedback f where f.user_id = me));
end $$;

revoke all on function
  private.filter_plan_words(), private.leave_plans(), private.plan_over(public.group_plans), private.booking_link(text), private.check_show(timestamptz),
  private.live_plan(bigint, boolean), private.new_option(bigint, text, timestamptz, integer, text, text)
  from public, anon, authenticated;
revoke all on function
  public.start_plan(bigint, bigint, text, timestamptz, integer, text, text), public.add_plan_option(bigint, text, timestamptz, integer, text, text),
  public.edit_plan_option(bigint, text, timestamptz, integer, text, text), public.remove_plan_option(bigint), public.vote_plan_option(bigint, boolean),
  public.choose_plan_option(bigint, bigint), public.answer_plan(bigint, boolean), public.book_plan(bigint, boolean), public.cancel_plan(bigint), public.group_plans(bigint)
  from public, anon, authenticated;
grant execute on function
  public.start_plan(bigint, bigint, text, timestamptz, integer, text, text), public.add_plan_option(bigint, text, timestamptz, integer, text, text),
  public.edit_plan_option(bigint, text, timestamptz, integer, text, text), public.remove_plan_option(bigint), public.vote_plan_option(bigint, boolean),
  public.choose_plan_option(bigint, bigint), public.answer_plan(bigint, boolean), public.book_plan(bigint, boolean), public.cancel_plan(bigint), public.group_plans(bigint)
  to authenticated;
