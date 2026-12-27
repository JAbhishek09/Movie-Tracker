-- M1: profiles, genres, title cache, library entries, friend requests.
-- Rule: nothing is reachable from the app unless it is granted here on purpose.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text check (username ~ '^[a-z0-9._]{3,20}$'),
  name text check (char_length(btrim(name)) between 1 and 50),
  photo_path text check (photo_path like id::text || '/%'),
  bio text not null default '' check (char_length(bio) <= 150),
  visibility text not null default 'connections'
    check (visibility in ('everyone', 'connections', 'only_me')),
  adult_confirmed_at timestamptz,
  onboarding_step text not null default 'profile'
    check (onboarding_step in ('profile', 'genres', 'taste', 'people', 'summary', 'done')),
  created_at timestamptz not null default now(),
  constraint profile_filled_in check (
    onboarding_step = 'profile'
    or (username is not null and name is not null and adult_confirmed_at is not null)
  )
);
create unique index profiles_username_key on public.profiles (lower(username));

create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.create_profile();

-- ------------------------------------------------------------- user_genres
create table public.user_genres (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  genre text not null check (genre in (
    'action', 'thriller', 'sci-fi', 'comedy', 'drama', 'horror', 'romance',
    'mystery', 'crime', 'adventure', 'fantasy', 'animation', 'documentary', 'biography')),
  primary key (user_id, genre)
);

-- ------------------------------------------------------------------ titles
create table public.titles (
  id bigint generated always as identity primary key,
  tmdb_id integer not null,
  type text not null check (type in ('movie', 'tv')),
  name text not null,
  year integer,
  poster_path text,
  genres text[] not null default '{}',
  score numeric(3, 1),
  overview text not null default '',
  details jsonb,
  details_at timestamptz,
  cached_at timestamptz not null default now(),
  unique (type, tmdb_id)
);

-- --------------------------------------------------------- library_entries
create table public.library_entries (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title_id bigint not null references public.titles (id),
  in_watchlist boolean not null default false,
  favorite boolean not null default false,
  source text not null default 'self' check (source in ('self', 'friend', 'group')),
  added_at timestamptz not null default now(),
  primary key (user_id, title_id)
);
create index library_entries_title on public.library_entries (title_id);

-- ------------------------------------------------------------- connections
create table public.connections (
  id bigint generated always as identity primary key,
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester <> addressee)
);
create unique index connections_pair
  on public.connections (least(requester, addressee), greatest(requester, addressee));
create index connections_requester on public.connections (requester, created_at);
create index connections_addressee on public.connections (addressee);

-- ---------------------------------------------------------- request limits
create table private.api_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  minute timestamptz not null,
  calls integer not null default 1,
  primary key (user_id, minute)
);

-- ------------------------------------------------------- lock, then grant
alter table public.profiles enable row level security;
alter table public.user_genres enable row level security;
alter table public.titles enable row level security;
alter table public.library_entries enable row level security;
alter table public.connections enable row level security;
alter table private.api_usage enable row level security;

revoke all on public.profiles, public.user_genres, public.titles,
  public.library_entries, public.connections from anon, authenticated;

grant select on public.profiles, public.user_genres, public.titles,
  public.library_entries, public.connections to authenticated;
grant update (name, username, photo_path, bio, visibility, onboarding_step)
  on public.profiles to authenticated;
grant insert (title_id, in_watchlist, favorite, source),
  update (in_watchlist, favorite), delete on public.library_entries to authenticated;
grant delete on public.connections to authenticated;
grant all on public.profiles, public.user_genres, public.titles,
  public.library_entries, public.connections to service_role;

create function private.is_adult() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and adult_confirmed_at is not null);
$$;
grant usage on schema private to authenticated;
revoke all on function private.is_adult() from public;
grant execute on function private.is_adult() to authenticated;
revoke all on function private.create_profile() from public, anon, authenticated;

create policy "read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "edit own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and private.is_adult())
  with check (id = (select auth.uid()));

create policy "read own genres" on public.user_genres
  for select to authenticated using (user_id = (select auth.uid()));

create policy "read titles" on public.titles
  for select to authenticated using (true);

create policy "read own library" on public.library_entries
  for select to authenticated using (user_id = (select auth.uid()));
create policy "add to own library" on public.library_entries
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_adult());
create policy "edit own library" on public.library_entries
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "remove from own library" on public.library_entries
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "read own connections" on public.connections
  for select to authenticated
  using ((select auth.uid()) in (requester, addressee));
create policy "end own connections" on public.connections
  for delete to authenticated
  using ((select auth.uid()) in (requester, addressee));

-- --------------------------------------------------------------- functions
-- The date is checked and thrown away. An under-age account is removed at once.
create function public.confirm_adult(birth_date date) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = me and adult_confirmed_at is not null) then
    return true;
  end if;
  if birth_date is null or birth_date > current_date or birth_date < current_date - interval '120 years' then
    raise exception 'invalid date' using errcode = '22023';
  end if;
  if birth_date > current_date - interval '18 years' then
    delete from auth.users where id = me;
    return false;
  end if;
  update public.profiles set adult_confirmed_at = now() where id = me;
  return true;
end $$;

create function public.username_available(wanted text) returns boolean
language sql stable security definer set search_path = '' as $$
  select wanted ~ '^[a-z0-9._]{3,20}$'
    and lower(wanted) not in ('admin', 'support', 'help', 'movietracker', 'movie.tracker', 'moderator', 'deleted')
    and not exists (
      select 1 from public.profiles p
      where lower(p.username) = lower(wanted) and p.id <> (select auth.uid()));
$$;

create function private.block_reserved_usernames() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.username in ('admin', 'support', 'help', 'movietracker', 'movie.tracker', 'moderator', 'deleted') then
    raise exception 'username not allowed' using errcode = '23505';
  end if;
  return new;
end $$;
create trigger reserved_usernames before insert or update of username on public.profiles
  for each row execute function private.block_reserved_usernames();

create function public.set_my_genres(wanted text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_adult() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.user_genres where user_id = auth.uid();
  insert into public.user_genres (user_id, genre)
    select distinct auth.uid(), g from unnest(wanted) g;
end $$;

-- Username search. "Only me" profiles are never returned.
create function public.search_people(term text)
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
  order by p.username
  limit 20;
$$;

create function public.my_people()
returns table (id uuid, username text, name text, photo_path text, state text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.name, p.photo_path,
    case when c.status = 'accepted' then 'friends'
         when c.requester = auth.uid() then 'sent' else 'received' end
  from public.connections c
  join public.profiles p
    on p.id = case when c.requester = auth.uid() then c.addressee else c.requester end
  where auth.uid() in (c.requester, c.addressee)
  order by c.created_at desc;
$$;

-- Sends a request. If that person already asked you, this accepts instead.
create function public.request_connection(target uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  existing public.connections;
begin
  if not private.is_adult() then raise exception 'not allowed' using errcode = '42501'; end if;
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

  if (select count(*) from public.connections
      where requester = me and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many requests' using errcode = 'P0429';
  end if;
  if not exists (select 1 from public.profiles
      where id = target and username is not null and visibility <> 'only_me') then
    raise exception 'person not found' using errcode = 'P0002';
  end if;
  insert into public.connections (requester, addressee) values (me, target)
    on conflict do nothing;
  return 'sent';
end $$;

create function public.accept_connection(from_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.connections set status = 'accepted', responded_at = now()
    where requester = from_user and addressee = auth.uid() and status = 'pending';
  if not found then raise exception 'request not found' using errcode = 'P0002'; end if;
end $$;

-- Used only by the tmdb function on the server.
create function public.use_tmdb_quota(for_user uuid, per_minute integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  used integer;
begin
  delete from private.api_usage where user_id = for_user and minute < now() - interval '10 minutes';
  insert into private.api_usage (user_id, minute) values (for_user, date_trunc('minute', now()))
    on conflict (user_id, minute) do update set calls = private.api_usage.calls + 1
    returning calls into used;
  return used <= per_minute;
end $$;

revoke all on function
  public.confirm_adult(date), public.username_available(text), public.set_my_genres(text[]),
  public.search_people(text), public.my_people(), public.request_connection(uuid),
  public.accept_connection(uuid), public.use_tmdb_quota(uuid, integer)
  from public, anon, authenticated;
grant execute on function
  public.confirm_adult(date), public.username_available(text), public.set_my_genres(text[]),
  public.search_people(text), public.my_people(), public.request_connection(uuid),
  public.accept_connection(uuid) to authenticated;
grant execute on function public.use_tmdb_quota(uuid, integer) to service_role;

-- ---------------------------------------------------------- profile photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

create policy "signed-in users see photos" on storage.objects
  for select to authenticated using (bucket_id = 'avatars');
create policy "add own photo" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "remove own photo" on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
