-- M2B: episode progress, custom lists, diary tags, where to watch.

-- ---------------------------------------------------------------- episodes
-- An episode is a viewing with a season and number. Ticked with "all earlier"
-- it has no date, so it counts as progress but stays out of the diary.
alter table public.viewings add column minutes integer check (minutes between 1 and 1000);
create unique index viewings_episode on public.viewings (user_id, title_id, season, episode) where season is not null;

-- ------------------------------------------------------------------- lists
create table public.lists (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lists_user on public.lists (user_id, updated_at desc);

create table public.list_items (
  list_id bigint not null references public.lists (id) on delete cascade,
  title_id bigint not null references public.titles (id),
  position integer not null,
  note text not null default '' check (char_length(note) <= 300),
  added_at timestamptz not null default now(),
  primary key (list_id, title_id)
);
create index list_items_title on public.list_items (title_id);

-- -------------------------------------------------------------------- tags
create table public.tags (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 30)
);
create unique index tags_name on public.tags (user_id, lower(name));

create table public.viewing_tags (
  viewing_id bigint not null references public.viewings (id) on delete cascade,
  tag_id bigint not null references public.tags (id) on delete cascade,
  primary key (viewing_id, tag_id)
);
create index viewing_tags_tag on public.viewing_tags (tag_id);

-- A tag disappears with its last use, so there is nothing to tidy up by hand.
create function private.drop_unused_tag() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.tags t where t.id = old.tag_id
    and not exists (select 1 from public.viewing_tags v where v.tag_id = old.tag_id);
  return null;
end $$;
create trigger drop_unused_tag after delete on public.viewing_tags
  for each row execute function private.drop_unused_tag();

-- ---------------------------------------------------------- where to watch
alter table public.profiles add column country text not null default 'IN' check (country ~ '^[A-Z]{2}$');

create table public.user_services (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  service_id integer not null check (service_id > 0),
  primary key (user_id, country, service_id)
);

-- Read and written only by the tmdb function on the server.
create table public.title_providers (
  title_id bigint not null references public.titles (id) on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  offers jsonb not null,
  link text,
  checked_at timestamptz not null default now(),
  primary key (title_id, country)
);

-- ------------------------------------------------------- lock, then grant
alter table public.lists enable row level security;
alter table public.list_items enable row level security;
alter table public.tags enable row level security;
alter table public.viewing_tags enable row level security;
alter table public.user_services enable row level security;
alter table public.title_providers enable row level security;
revoke all on public.lists, public.list_items, public.tags, public.viewing_tags,
  public.user_services, public.title_providers from anon, authenticated;

-- Everything else goes through the functions below.
grant select, delete on public.lists, public.list_items to authenticated;
grant update (note) on public.list_items to authenticated;
grant select on public.tags, public.viewing_tags, public.user_services to authenticated;
grant all on public.lists, public.list_items, public.tags, public.viewing_tags,
  public.user_services, public.title_providers to service_role;

create policy "read own lists" on public.lists
  for select to authenticated using (user_id = (select auth.uid()));
create policy "delete own lists" on public.lists
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "read own list items" on public.list_items
  for select to authenticated using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())));
create policy "edit own list items" on public.list_items
  for update to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())))
  with check (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())));
create policy "delete own list items" on public.list_items
  for delete to authenticated using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())));
create policy "read own tags" on public.tags
  for select to authenticated using (user_id = (select auth.uid()));
create policy "read own viewing tags" on public.viewing_tags
  for select to authenticated using (exists (select 1 from public.tags t where t.id = tag_id and t.user_id = (select auth.uid())));
create policy "read own services" on public.user_services
  for select to authenticated using (user_id = (select auth.uid()));

-- ------------------------------------------------------ episode functions
-- p_episodes: [{"season": 1, "episode": 3, "minutes": 47}]. Skips the ones already
-- ticked and returns the ids of the new ones, which is what undo removes.
create function public.log_episodes(p_title bigint, p_episodes jsonb, p_watched_on date default null)
returns json language plpgsql security definer set search_path = '' as $$
declare
  added json;
begin
  perform private.require_adult();
  if jsonb_typeof(p_episodes) is distinct from 'array' or jsonb_array_length(p_episodes) not between 1 and 3000
    or not exists (select 1 from public.titles where id = p_title and type = 'tv') then
    raise exception 'bad episodes' using errcode = '22023';
  end if;
  with new_rows as (
    insert into public.viewings (user_id, title_id, season, episode, minutes, watched_on)
      select auth.uid(), p_title, (e ->> 'season')::integer, (e ->> 'episode')::integer, (e ->> 'minutes')::integer, p_watched_on
      from jsonb_array_elements(p_episodes) e
      where e ->> 'season' is not null and e ->> 'episode' is not null
    on conflict (user_id, title_id, season, episode) where season is not null do nothing
    returning id
  )
  select coalesce(json_agg(id), '[]'::json) into added from new_rows;
  return added;
end $$;

-- Replaces the tags on some of your viewings. Creates tags that are new.
create function public.set_viewing_tags(p_viewings bigint[], p_names text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  names text[];
begin
  perform private.require_adult();
  select coalesce(array_agg(distinct btrim(n)), '{}') into names from unnest(p_names) n where btrim(n) <> '';
  if cardinality(names) > 10 then raise exception 'too many tags' using errcode = '22023'; end if;
  insert into public.tags (user_id, name) select me, n from unnest(names) n
    on conflict (user_id, lower(name)) do nothing;
  insert into public.viewing_tags (viewing_id, tag_id)
    select v.id, t.id from public.viewings v
    join public.tags t on t.user_id = me and lower(t.name) in (select lower(n) from unnest(names) n)
    where v.id = any (p_viewings) and v.user_id = me
  on conflict do nothing;
  delete from public.viewing_tags vt using public.viewings v, public.tags t
    where v.id = vt.viewing_id and t.id = vt.tag_id and v.id = any (p_viewings) and v.user_id = me
      and lower(t.name) not in (select lower(n) from unnest(names) n);
  -- Nothing to attach them to: the viewings were not yours or are gone.
  delete from public.tags t where t.user_id = me
    and not exists (select 1 from public.viewing_tags vt where vt.tag_id = t.id);
end $$;

-- Deletes viewings and returns them, tags included, so they can be put back.
create function public.delete_viewings(p_ids bigint[]) returns json
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  removed json;
begin
  select json_agg(json_build_object('title', v.title_id, 'season', v.season, 'episode', v.episode,
    'minutes', v.minutes, 'watchedOn', v.watched_on, 'place', v.place,
    'tags', (select coalesce(json_agg(t.name), '[]'::json) from public.viewing_tags vt
      join public.tags t on t.id = vt.tag_id where vt.viewing_id = v.id)))
    into removed from public.viewings v where v.id = any (p_ids) and v.user_id = me;
  if removed is null then raise exception 'not found' using errcode = 'P0002'; end if;
  delete from public.viewings where id = any (p_ids) and user_id = me;
  return removed;
end $$;

-- Only ever adds rows for the person calling it, under the same checks as any other row.
create function public.restore_viewings(p_rows jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb;
  new_id bigint;
begin
  perform private.require_adult();
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 3000 then
    raise exception 'bad rows' using errcode = '22023';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into public.viewings (user_id, title_id, season, episode, minutes, watched_on, place)
      values (auth.uid(), (r ->> 'title')::bigint, (r ->> 'season')::integer, (r ->> 'episode')::integer,
        (r ->> 'minutes')::integer, (r ->> 'watchedOn')::date, r ->> 'place')
      on conflict (user_id, title_id, season, episode) where season is not null do nothing
      returning id into new_id;
    if new_id is not null and jsonb_array_length(coalesce(r -> 'tags', '[]')) > 0 then
      perform public.set_viewing_tags(array[new_id], array(select jsonb_array_elements_text(r -> 'tags')));
    end if;
  end loop;
end $$;

-- Newest first, 50 at a time, with an optional tag.
create function public.my_diary(p_offset integer default 0, p_tag text default null) returns json
language sql stable security invoker set search_path = '' as $$
  select coalesce(json_agg(e order by e."watchedOn" desc, e.id desc), '[]'::json) from (
    select v.id, v.watched_on as "watchedOn", v.place, v.season, v.episode,
      array(select t.name from public.viewing_tags vt join public.tags t on t.id = vt.tag_id
        where vt.viewing_id = v.id order by lower(t.name)) as tags,
      json_build_object('id', t.id, 'tmdbId', t.tmdb_id, 'type', t.type, 'name', t.name, 'year', t.year,
        'posterPath', t.poster_path, 'genres', t.genres, 'score', t.score, 'overview', '', 'releaseDate', null) as title
    from public.viewings v join public.titles t on t.id = v.title_id
    where v.user_id = auth.uid() and v.watched_on is not null
      and (p_tag is null or exists (select 1 from public.viewing_tags vt join public.tags g on g.id = vt.tag_id
        where vt.viewing_id = v.id and lower(g.name) = lower(p_tag)))
    order by v.watched_on desc, v.id desc
    offset greatest(p_offset, 0) limit 50
  ) e;
$$;

create function public.my_tags() returns json
language sql stable security invoker set search_path = '' as $$
  select coalesce(json_agg(name order by lower(name)), '[]'::json) from public.tags where user_id = auth.uid();
$$;

-- --------------------------------------------------------- list functions
-- Creates a list when p_list is empty, otherwise renames it. Returns its id.
create function public.save_list(p_name text, p_description text default '', p_list bigint default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  saved bigint;
begin
  perform private.require_adult();
  if p_list is null then
    if (select count(*) from public.lists where user_id = auth.uid()) >= 100 then
      raise exception 'too many lists' using errcode = '22023';
    end if;
    insert into public.lists (user_id, name, description)
      values (auth.uid(), btrim(p_name), btrim(coalesce(p_description, ''))) returning id into saved;
  else
    update public.lists set name = btrim(p_name), description = btrim(coalesce(p_description, '')), updated_at = now()
      where id = p_list and user_id = auth.uid() returning id into saved;
    if saved is null then raise exception 'list not found' using errcode = 'P0002'; end if;
  end if;
  return saved;
end $$;

-- Locks the list, so two changes at once cannot give two titles the same place.
create function private.own_list(p_list bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_adult();
  update public.lists set updated_at = now() where id = p_list and user_id = auth.uid();
  if not found then raise exception 'list not found' using errcode = 'P0002'; end if;
end $$;

-- p_position puts a title back where it was, for undo. Without it, the title goes last.
create function public.add_to_list(p_list bigint, p_title bigint, p_note text default '', p_position integer default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.own_list(p_list);
  if (select count(*) from public.list_items where list_id = p_list) >= 500 then
    raise exception 'list is full' using errcode = '22023';
  end if;
  insert into public.list_items (list_id, title_id, note, position)
    values (p_list, p_title, btrim(coalesce(p_note, '')),
      coalesce(p_position, (select coalesce(max(position), 0) + 1 from public.list_items where list_id = p_list)))
  on conflict do nothing;
end $$;

-- p_titles is the new order. Titles that are not in the list are ignored.
create function public.order_list(p_list bigint, p_titles bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.own_list(p_list);
  update public.list_items i set position = o.place
    from unnest(p_titles) with ordinality as o (title_id, place)
    where i.list_id = p_list and i.title_id = o.title_id;
end $$;

create function public.my_lists() returns json
language sql stable security invoker set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
    'id', l.id, 'name', l.name, 'description', l.description,
    'items', (select coalesce(json_agg(json_build_object('note', i.note, 'position', i.position, 'title', json_build_object(
        'id', t.id, 'tmdbId', t.tmdb_id, 'type', t.type, 'name', t.name, 'year', t.year, 'posterPath', t.poster_path,
        'genres', t.genres, 'score', t.score, 'overview', '', 'releaseDate', t.release_date)) order by i.position, i.added_at), '[]'::json)
      from public.list_items i join public.titles t on t.id = i.title_id where i.list_id = l.id)
  ) order by l.updated_at desc), '[]'::json)
  from public.lists l where l.user_id = auth.uid();
$$;

-- ------------------------------------------------------ service functions
create function public.set_my_services(p_country text, p_services integer[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_adult();
  if cardinality(p_services) > 100 then raise exception 'too many services' using errcode = '22023'; end if;
  update public.profiles set country = p_country where id = auth.uid();
  delete from public.user_services where user_id = auth.uid() and country = p_country;
  insert into public.user_services (user_id, country, service_id)
    select distinct auth.uid(), p_country, s from unnest(p_services) s;
end $$;

-- Services are kept for each country, so switching back does not lose them.
create function public.my_services() returns json
language sql stable security invoker set search_path = '' as $$
  select json_build_object('country', p.country, 'services', (
    select coalesce(json_object_agg(country, ids), '{}'::json) from (
      select country, json_agg(service_id order by service_id) as ids
      from public.user_services where user_id = auth.uid() group by country) s))
  from public.profiles p where p.id = auth.uid();
$$;

-- --------------------------------------------- the library, now with episodes
create or replace function public.my_library() returns json
language sql stable security invoker set search_path = '' as $$
  with seen as (
    select title_id, count(*) as times, max(watched_on) as last_on,
      count(*) filter (where watched_on >= date_trunc('year', current_date)) as this_year
    from public.viewings where user_id = auth.uid() and season is null group by title_id
  ), seasons as (
    select title_id, season, json_agg(episode order by episode) as numbers,
      sum(minutes) as minutes, max(created_at) as last_at
    from public.viewings where user_id = auth.uid() and season is not null group by title_id, season
  ), episodes as (
    select title_id, json_object_agg(season, numbers) as numbers, sum(minutes) as minutes, max(last_at) as last_at
    from seasons group by title_id
  ), mine as (
    select title_id from public.library_entries where user_id = auth.uid() and (in_watchlist or favorite)
    union select title_id from seen
    union select title_id from episodes
    union select title_id from public.ratings where user_id = auth.uid()
    union select title_id from public.notes where user_id = auth.uid()
  )
  select coalesce(json_agg(json_build_object(
    'id', t.id, 'tmdbId', t.tmdb_id, 'type', t.type, 'name', t.name, 'year', t.year,
    'posterPath', t.poster_path, 'genres', t.genres, 'score', t.score, 'overview', left(t.overview, 200),
    'releaseDate', coalesce(t.release_date::text, t.details ->> 'releaseDate'),
    'minutes', case when t.type = 'movie' then (t.details ->> 'runtime')::integer
      else (t.details ->> 'runtime')::integer * (t.details ->> 'episodeCount')::integer end,
    'inWatchlist', coalesce(e.in_watchlist, false), 'watchlistedAt', e.watchlisted_at,
    'favorite', coalesce(e.favorite, false), 'favoritedAt', e.favorited_at,
    'timesWatched', coalesce(s.times, 0), 'lastWatchedOn', s.last_on, 'watchedThisYear', coalesce(s.this_year, 0),
    'episodesSeen', coalesce(p.numbers, '{}'::json), 'episodeMinutes', coalesce(p.minutes, 0), 'lastEpisodeAt', p.last_at,
    'seasons', case when t.type = 'tv' then coalesce(t.details -> 'seasons', '[]') else '[]' end,
    'nextEpisode', t.details -> 'nextEpisode',
    'verdict', r.verdict, 'stars', r.stars, 'review', coalesce(r.review, ''),
    'hasSpoiler', coalesce(r.has_spoiler, false), 'visibility', coalesce(r.visibility, 'friends'),
    'note', n.body, 'noteAt', n.updated_at)), '[]'::json)
  from mine m
  join public.titles t on t.id = m.title_id
  left join public.library_entries e on e.title_id = t.id and e.user_id = auth.uid()
  left join seen s on s.title_id = t.id
  left join episodes p on p.title_id = t.id
  left join public.ratings r on r.title_id = t.id and r.user_id = auth.uid()
  left join public.notes n on n.title_id = t.id and n.user_id = auth.uid();
$$;

revoke all on function private.drop_unused_tag(), private.own_list(bigint) from public, anon, authenticated;
revoke all on function
  public.log_episodes(bigint, jsonb, date), public.set_viewing_tags(bigint[], text[]),
  public.delete_viewings(bigint[]), public.restore_viewings(jsonb), public.my_diary(integer, text), public.my_tags(),
  public.save_list(text, text, bigint), public.add_to_list(bigint, bigint, text, integer),
  public.order_list(bigint, bigint[]), public.my_lists(),
  public.set_my_services(text, integer[]), public.my_services()
  from public, anon, authenticated;
grant execute on function
  public.log_episodes(bigint, jsonb, date), public.set_viewing_tags(bigint[], text[]),
  public.delete_viewings(bigint[]), public.restore_viewings(jsonb), public.my_diary(integer, text), public.my_tags(),
  public.save_list(text, text, bigint), public.add_to_list(bigint, bigint, text, integer),
  public.order_list(bigint, bigint[]), public.my_lists(),
  public.set_my_services(text, integer[]), public.my_services()
  to authenticated;
