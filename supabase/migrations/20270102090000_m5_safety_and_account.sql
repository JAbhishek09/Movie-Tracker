-- M5: reports, suspensions, a word filter, feedback, notification settings,
-- data download, and what happens to the rest when an account is deleted.

-- ------------------------------------------------------------- who runs it
-- Filled in by hand, once (docs/SETUP.md). The app has no way to add to it.
create table private.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade
);

create table private.suspensions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  reason text not null,
  at timestamptz not null default now()
);

create function private.is_suspended(who uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.suspensions where user_id = who);
$$;

-- Everything that writes already asks one of these three, so a suspension takes
-- effect everywhere at once. Their own data stays readable, so they can download it.
create or replace function private.is_adult() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and adult_confirmed_at is not null)
    and not private.is_suspended((select auth.uid()));
$$;
create or replace function private.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.connections
    where status = 'accepted' and least(requester, addressee) = least(a, b) and greatest(requester, addressee) = greatest(a, b))
    and not private.is_suspended(a) and not private.is_suspended(b);
$$;
-- A suspended person looks the same as one who blocked you: not there.
create or replace function private.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a))
    or (a <> b and (private.is_suspended(a) or private.is_suspended(b)));
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_adult() and exists (select 1 from private.admins where user_id = (select auth.uid()));
$$;
create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
end $$;

-- True when the password was entered in the last 10 minutes. The time comes from the
-- signed login, and renewing a login does not change it.
create function private.require_recent_login() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]' end) a
    where (a ->> 'timestamp')::numeric > extract(epoch from now() - interval '10 minutes')) then
    raise exception 'log in again first' using errcode = 'P0401';
  end if;
end $$;

-- ------------------------------------------------------------- word filter
-- Whole words only, kept as md5 so the list is not readable here. To add one:
-- insert into private.blocked_words values (md5('theword'));  lower case, letters only.
create table private.blocked_words (hash text primary key);
insert into private.blocked_words (hash) values
  ('041d873b81ad2c4cde1cb1fbfdca37e4'), ('066fc7b468bbf62055fe69a4f097de90'), ('08e0567bbad9fdb249a1ef72b9c1676b'),
  ('0bbc09d484fc468a7f7661806213e71a'), ('1961ae749d853643ffb1093ae0130438'), ('19b171677358a3ab4839b0a704971adb'),
  ('1d123b3c5603b87fd84e1a48ba0bed6c'), ('20acb740b1fd3e0ddb22810c8c627507'), ('21151bd0e76785142a36f8196bccdeb2'),
  ('2c3d50fe3594e31f8838993d27ebafb3'), ('2d2b0783a2ca0e0df1e60fd7dd24d526'), ('2e478bdf94813b54ccd94e31dd53060e'),
  ('369672dffc296fa9cce286cf87b71d09'), ('39aafed9fccb3893336ab26eceba4e2c'), ('3d3817de53ed48d3339093ac676bf54e'),
  ('44dda4dd8d90c1ebc40d80145f3d27c7'), ('4f3c00fe982564ba8d799b568081da78'), ('572600ab2645f466f8a1f22c0d03890c'),
  ('5b880fb36fe4ca2275d86930e95e4725'), ('5bc2e3cc745fefcee230fdf069a172ff'), ('6a97ec3c14b77ab042435e1fb196540c'),
  ('7229e6bf22ad4538741f5d2442e7be70'), ('766f57463e2b23280cbeeea8ba832c5f'), ('83ef8d8d11b97e77ea1462a8f57a6f0e'),
  ('848908bf8a95da5c02067fbb8e714f86'), ('9271d6eecedd55fcfa6143a33029d496'), ('9d02a5db2d4d9638b811968c1c9c003e'),
  ('a47b88270b81c6436ad68a3559169bea'), ('a6ab927538c392303c3d88287ac0d099'), ('ad557e11468d733d77a81d309bad1007'),
  ('ade5c53a7aea64989739f2712a1ac07b'), ('b1860783a249a02405f6988c9e83f65a'), ('b52b073595ccb35eaebb87178227b779'),
  ('b9118b8e131ae4106832b3251f9a42a6'), ('bf4b3ba0692b4378406f3df1df1e326a'), ('bf4b7336538de8c86aa71732ab9db5ac'),
  ('c35312fb3a7e05b7a44db2326bd29040'), ('cb205edee16b24366c871cf55e781346'), ('d15b0ff178b085c809d334f5c5850eab'),
  ('d24a98fdc3760325314cc68823406dfd'), ('f5ab462e064d758a6e082ddb6d991ac0'), ('f9e06fb9d5ff2500fb76873475d7636d'),
  ('fea321ba42e9f3c587f652f07c7f19d4');

create function private.check_words(variadic parts text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (
    select 1 from unnest(parts) p,
      regexp_split_to_table(translate(lower(coalesce(p, '')), '013457@$', 'oieastas'), '[^a-z]+') w
    where w <> '' and exists (select 1 from private.blocked_words b where b.hash = md5(w))) then
    raise exception 'word not allowed' using errcode = 'P0422';
  end if;
end $$;

-- Checks only what other people can see. Notes, tags and "Only me" are left alone.
create function private.filter_words() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  case tg_table_name
    when 'profiles' then perform private.check_words(new.name, new.username, new.bio);
    when 'ratings' then if new.visibility = 'friends' then perform private.check_words(new.review); end if;
    when 'comments' then perform private.check_words(new.body);
    when 'recommendations' then perform private.check_words(new.note);
    when 'group_posts' then perform private.check_words(new.note);
    when 'groups' then perform private.check_words(new.name, new.description);
    when 'lists' then
      if new.visibility = 'friends' then
        perform private.check_words(variadic array[new.name, new.description]
          || array(select i.note from public.list_items i where i.list_id = new.id));
      end if;
    when 'list_items' then
      if exists (select 1 from public.lists l where l.id = new.list_id and l.visibility = 'friends') then
        perform private.check_words(new.note);
      end if;
  end case;
  return new;
end $$;
create trigger filter_words before insert or update of name, username, bio on public.profiles for each row execute function private.filter_words();
create trigger filter_words before insert or update of review, visibility on public.ratings for each row execute function private.filter_words();
create trigger filter_words before insert or update of body on public.comments for each row execute function private.filter_words();
create trigger filter_words before insert or update of note on public.recommendations for each row execute function private.filter_words();
create trigger filter_words before insert or update of note on public.group_posts for each row execute function private.filter_words();
create trigger filter_words before insert or update of name, description on public.groups for each row execute function private.filter_words();
create trigger filter_words before insert or update of name, description, visibility on public.lists for each row execute function private.filter_words();
create trigger filter_words before insert or update of note on public.list_items for each row execute function private.filter_words();

-- ---------------------------------------------------------------- profiles
create function private.is_reserved(wanted text) returns boolean
language sql immutable set search_path = '' as $$
  select regexp_replace(lower(wanted), '[._]', '', 'g') in ('admin', 'administrator', 'support', 'help', 'movietracker', 'kyadekhu',
    'moderator', 'deleted', 'deleteduser', 'owner', 'official', 'team');
$$;
create or replace function public.username_available(wanted text) returns boolean
language sql stable security definer set search_path = '' as $$
  select wanted ~ '^[a-z0-9._]{3,20}$' and not private.is_reserved(wanted)
    and not exists (
      select 1 from public.profiles p
      where lower(p.username) = lower(wanted) and p.id <> (select auth.uid()));
$$;
create or replace function private.block_reserved_usernames() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.username is not distinct from old.username then return new; end if;
  if private.is_reserved(new.username) then
    raise exception 'username not allowed' using errcode = '23505';
  end if;
  return new;
end $$;

-- What this person does not want to be told about.
alter table public.profiles add column muted text[] not null default '{}'
  check (muted <@ array['friends', 'recommendations', 'reviews', 'groups']);
grant update (muted) on public.profiles to authenticated;

create function private.respect_muted() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  topic text := case
    when new.kind like 'friend%' then 'friends'
    when new.kind like 'recommendation%' then 'recommendations'
    when new.kind like 'review%' then 'reviews'
    -- Becoming the owner is a duty, so it is always announced.
    when new.kind like 'group%' and new.kind <> 'group_owner' then 'groups' end;
begin
  if exists (select 1 from public.profiles where id = new.user_id and topic = any (muted)) then return null; end if;
  return new;
end $$;
create trigger respect_muted before insert on public.notifications
  for each row execute function private.respect_muted();

drop policy "add own photo" on storage.objects;
create policy "add own photo" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and private.is_adult());

-- ----------------------------------------------------------------- reports
create table public.reports (
  id bigint generated always as identity primary key,
  -- Emptied by account_ending() below when that account is deleted.
  reporter uuid,
  reported uuid,
  kind text not null check (kind in ('person', 'review', 'comment', 'recommendation', 'list', 'group', 'group_post')),
  -- Where to find it, and a copy of how it looked at that moment.
  target jsonb not null,
  snapshot jsonb not null,
  reason text not null check (reason in ('spam', 'harassment', 'inappropriate', 'fake', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'closed')),
  outcome text check (outcome in ('nothing', 'removed', 'suspended', 'account_deleted')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create unique index reports_once on public.reports (reporter, kind, target) where status = 'open';
create index reports_reported on public.reports (reported);
create index reports_status on public.reports (status, created_at);

create table public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('problem', 'idea', 'other')),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  version text not null default '' check (char_length(version) <= 60),
  created_at timestamptz not null default now(),
  done boolean not null default false
);
create index feedback_user on public.feedback (user_id);

alter table private.admins enable row level security;
alter table private.suspensions enable row level security;
alter table private.blocked_words enable row level security;
alter table public.reports enable row level security;
alter table public.feedback enable row level security;
revoke all on public.reports, public.feedback from anon, authenticated;
grant all on public.reports, public.feedback to service_role;

-- Closed reports are kept for 90 days.
create function private.drop_old_reports() returns void
language sql security definer set search_path = '' as $$
  delete from public.reports where status = 'closed' and closed_at < now() - interval '90 days';
$$;

/*
 * Reports something you can see. p_ref is the id of the person, comment, recommendation,
 * list, group or group post, or the author of a review (with p_title).
 * Reporting the same thing twice keeps the first report.
 */
create function public.send_report(p_kind text, p_ref text, p_reason text, p_details text default '', p_title bigint default null)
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

-- The sender sees that it was looked at, not what was decided.
create function public.my_reports() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('id', r.id, 'kind', r.kind, 'reason', r.reason, 'name', r.snapshot ->> 'name',
    'about', r.snapshot ->> 'about', 'status', r.status, 'createdAt', r.created_at) order by r.created_at desc), '[]'::json)
  from (select * from public.reports where reporter = auth.uid() order by created_at desc limit 100) r;
$$;

create function public.send_feedback(p_kind text, p_body text, p_version text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_adult();
  perform private.use_allowance('feedback', 10, interval '1 day');
  insert into public.feedback (user_id, kind, body, version) values (auth.uid(), p_kind, btrim(p_body), left(coalesce(p_version, ''), 60));
end $$;

-- Read each time the app opens.
create function public.my_status() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('suspended', private.is_suspended(auth.uid()), 'admin', private.is_admin(),
    'waiting', case when private.is_admin() then (select count(*) from public.reports where status = 'open')
      + (select count(*) from public.feedback where not done) else 0 end);
$$;

-- --------------------------------------------------------- the review page
create function public.admin_inbox() returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  perform private.drop_old_reports();
  return json_build_object(
    'reports', (select coalesce(json_agg(json_build_object('id', r.id, 'kind', r.kind, 'reason', r.reason, 'details', r.details,
        'snapshot', r.snapshot, 'status', r.status, 'outcome', r.outcome, 'createdAt', r.created_at, 'closedAt', r.closed_at,
        'reporter', (select private.person_json(p) from public.profiles p where p.id = r.reporter),
        'reported', (select private.person_json(p) from public.profiles p where p.id = r.reported),
        'suspended', private.is_suspended(r.reported),
        'earlier', (select count(*) from public.reports o where o.reported = r.reported and o.id <> r.id))
        order by r.status = 'open' desc, coalesce(r.closed_at, r.created_at) desc), '[]'::json)
      from (select * from public.reports order by status = 'open' desc, created_at desc limit 200) r),
    'feedback', (select coalesce(json_agg(json_build_object('id', f.id, 'kind', f.kind, 'body', f.body, 'version', f.version,
        'done', f.done, 'createdAt', f.created_at, 'person', private.person_json(p)) order by f.done, f.created_at desc), '[]'::json)
      from (select * from public.feedback order by done, created_at desc limit 200) f join public.profiles p on p.id = f.user_id),
    'suspended', (select coalesce(json_agg(json_build_object('person', private.person_json(p), 'reason', s.reason, 'at', s.at) order by s.at desc), '[]'::json)
      from private.suspensions s join public.profiles p on p.id = s.user_id));
end $$;

create function private.remove_reported(r public.reports) returns void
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
  end case;
end $$;

-- nothing: close it. remove: also take the content away. suspend: also lock the person out.
create function public.admin_decide(p_report bigint, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.reports;
begin
  perform private.require_admin();
  select * into r from public.reports where id = p_report and status = 'open' for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_action not in ('nothing', 'remove', 'suspend') then raise exception 'unknown action' using errcode = '22023'; end if;
  if p_action = 'suspend' and exists (select 1 from private.admins where user_id = r.reported) then
    raise exception 'cannot suspend an owner' using errcode = '42501';
  end if;
  if p_action in ('remove', 'suspend') and r.reported is not null then
    perform private.remove_reported(r);
  end if;
  if p_action = 'suspend' and r.reported is not null then
    insert into private.suspensions (user_id, reason) values (r.reported, r.reason) on conflict do nothing;
  end if;
  update public.reports set status = 'closed', closed_at = now(),
    outcome = case p_action when 'remove' then 'removed' when 'suspend' then 'suspended' else 'nothing' end where id = r.id;
end $$;

create function public.admin_unsuspend(p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  delete from private.suspensions where user_id = p_person;
end $$;

create function public.admin_feedback_done(p_id bigint, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.feedback set done = p_done where id = p_id;
end $$;

-- --------------------------------------------------------- download, delete
create function private.title_short(t public.titles) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('title', t.name, 'year', t.year, 'type', t.type, 'tmdbId', t.tmdb_id);
$$;

-- Everything the app keeps about you. Asks for a login from the last few minutes.
create function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  perform private.require_recent_login();
  return jsonb_build_object(
    'exportedAt', now(),
    'profile', (select jsonb_build_object('email', (select u.email from auth.users u where u.id = me), 'name', p.name, 'username', p.username, 'bio', p.bio,
        'joinedAt', p.created_at, 'visibility', p.visibility, 'country', p.country, 'mutedNotifications', p.muted,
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
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('kind', r.kind, 'reason', r.reason, 'details', r.details, 'status', r.status, 'at', r.created_at)), '[]')
      from public.reports r where r.reporter = me),
    'feedback', (select coalesce(jsonb_agg(jsonb_build_object('kind', f.kind, 'body', f.body, 'at', f.created_at)), '[]') from public.feedback f where f.user_id = me));
end $$;

-- The account function on the server asks this before it deletes anything.
create function public.check_recent_login() returns void
language sql stable security definer set search_path = '' as $$ select private.require_recent_login(); $$;

-- Most rows go by themselves. This covers the ones that outlive the person.
create function private.account_ending() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.reports set target = '{}', reported = null, snapshot = '{}', details = '', status = 'closed',
    outcome = coalesce(outcome, 'account_deleted'), closed_at = coalesce(closed_at, now()) where reported = old.id;
  update public.reports set reporter = null, details = '' where reporter = old.id;
  -- Its file is about to go, so the group shows its picture instead.
  update public.groups set photo_path = null where starts_with(photo_path, old.id::text || '/');
  return old;
end $$;
create trigger account_ending before delete on public.profiles
  for each row execute function private.account_ending();

-- ------------------------------------------- hidden from, and by, suspension
create or replace function public.my_people()
returns table (id uuid, username text, name text, photo_path text, state text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.name, p.photo_path,
    case when c.status = 'accepted' then 'friends'
         when c.requester = auth.uid() then 'sent' else 'received' end
  from public.connections c
  join public.profiles p
    on p.id = case when c.requester = auth.uid() then c.addressee else c.requester end
  where auth.uid() in (c.requester, c.addressee) and not private.is_blocked(c.requester, c.addressee)
  order by c.created_at desc;
$$;

-- These two answered before asking who is calling, so they go behind a check.
alter function public.my_groups() set schema private;
create function public.my_groups() returns json
language sql stable security definer set search_path = '' as $$
  select case when private.is_adult() then private.my_groups() else '{"groups":[],"invites":[]}'::json end;
$$;
alter function public.my_notifications() set schema private;
create function public.my_notifications() returns json
language sql stable security definer set search_path = '' as $$
  select case when private.is_adult() then coalesce((select json_agg(n) from json_array_elements(private.my_notifications()) n
    where (n -> 'actor' ->> 'id')::uuid = auth.uid() or not private.is_suspended((n -> 'actor' ->> 'id')::uuid)), '[]'::json) else '[]'::json end;
$$;

revoke all on function
  private.my_groups(), private.my_notifications(), private.is_suspended(uuid), private.is_admin(), private.require_admin(),
  private.require_recent_login(), private.check_words(text[]), private.filter_words(), private.is_reserved(text), private.respect_muted(),
  private.drop_old_reports(), private.remove_reported(public.reports), private.title_short(public.titles), private.account_ending()
  from public, anon, authenticated;
revoke all on function
  public.send_report(text, text, text, text, bigint), public.my_reports(), public.send_feedback(text, text, text), public.my_status(),
  public.admin_inbox(), public.admin_decide(bigint, text), public.admin_unsuspend(uuid), public.admin_feedback_done(bigint, boolean),
  public.export_my_data(), public.check_recent_login(), public.my_groups(), public.my_notifications()
  from public, anon, authenticated;
grant execute on function
  public.send_report(text, text, text, text, bigint), public.my_reports(), public.send_feedback(text, text, text), public.my_status(),
  public.admin_inbox(), public.admin_decide(bigint, text), public.admin_unsuspend(uuid), public.admin_feedback_done(bigint, boolean),
  public.export_my_data(), public.check_recent_login(), public.my_groups(), public.my_notifications()
  to authenticated;
