-- M2A: watchlist, viewings (diary), verdicts and reviews, private notes.

alter table public.titles add column release_date date;

-- ------------------------------------------------- watchlist and favorites
alter table public.library_entries
  add column watchlisted_at timestamptz,
  add column favorited_at timestamptz,
  add column changed_at timestamptz not null default now();
update public.library_entries set
  watchlisted_at = case when in_watchlist then added_at end,
  favorited_at = case when favorite then added_at end;

-- Remembers when a title joined each list. Undoing a removal within a minute
-- keeps the old date, so the title returns to its old place.
create function private.stamp_library_entry() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.watchlisted_at := case when new.in_watchlist then now() end;
    new.favorited_at := case when new.favorite then now() end;
  else
    if new.in_watchlist and not old.in_watchlist
      and (old.watchlisted_at is null or old.changed_at < now() - interval '1 minute') then
      new.watchlisted_at := now();
    end if;
    if new.favorite and not old.favorite
      and (old.favorited_at is null or old.changed_at < now() - interval '1 minute') then
      new.favorited_at := now();
    end if;
  end if;
  new.changed_at := now();
  return new;
end $$;
create trigger stamp_library_entry before insert or update on public.library_entries
  for each row execute function private.stamp_library_entry();

-- ---------------------------------------------------------------- viewings
create table public.viewings (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title_id bigint not null references public.titles (id),
  -- Empty for a movie or a whole show. TV episodes arrive in M2B.
  season integer check (season >= 0),
  episode integer check (episode >= 0),
  -- Empty when the person does not remember the date.
  watched_on date check (watched_on >= '1900-01-01'),
  place text check (place in ('cinema', 'home')),
  created_at timestamptz not null default now(),
  check ((season is null) = (episode is null))
);
create index viewings_diary on public.viewings (user_id, watched_on desc, id desc);
create index viewings_title on public.viewings (user_id, title_id);

create function private.check_viewing_date() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- One day of slack, because "today" can already be tomorrow in India.
  if new.watched_on > current_date + 1 then
    raise exception 'date is in the future' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger check_viewing_date before insert or update on public.viewings
  for each row execute function private.check_viewing_date();

-- ----------------------------------------------------------------- ratings
create table public.ratings (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title_id bigint not null references public.titles (id),
  verdict text not null check (verdict in ('must_watch', 'worth_it', 'one_time', 'skip')),
  stars integer check (stars between 1 and 5),
  review text not null default '' check (char_length(review) <= 500),
  has_spoiler boolean not null default false,
  -- "friends" takes effect in M3. Until then only the author can read a rating.
  visibility text not null default 'friends' check (visibility in ('only_me', 'friends')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, title_id)
);
create index ratings_title on public.ratings (title_id);

-- ------------------------------------------------------------------- notes
create table public.notes (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title_id bigint not null references public.titles (id),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  updated_at timestamptz not null default now(),
  primary key (user_id, title_id)
);

-- ------------------------------------------------------- lock, then grant
alter table public.viewings enable row level security;
alter table public.ratings enable row level security;
alter table public.notes enable row level security;
revoke all on public.viewings, public.ratings, public.notes from anon, authenticated;

-- New rows go through the functions below.
grant select, delete on public.viewings, public.ratings, public.notes to authenticated;
grant update (watched_on, place) on public.viewings to authenticated;
grant all on public.viewings, public.ratings, public.notes to service_role;

create policy "read own viewings" on public.viewings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "edit own viewings" on public.viewings
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own viewings" on public.viewings
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "read own ratings" on public.ratings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "delete own ratings" on public.ratings
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "read own notes" on public.notes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "delete own notes" on public.notes
  for delete to authenticated using (user_id = (select auth.uid()));

-- --------------------------------------------------------------- functions
create function private.require_adult() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not private.is_adult() then raise exception 'not allowed' using errcode = '42501'; end if;
end $$;

-- Leave an argument out to keep that setting as it is.
create function public.set_library(p_title bigint, p_watchlist boolean default null, p_favorite boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_adult();
  insert into public.library_entries as e (user_id, title_id, in_watchlist, favorite)
    values (auth.uid(), p_title, coalesce(p_watchlist, false), coalesce(p_favorite, false))
  on conflict (user_id, title_id) do update set
    in_watchlist = coalesce(p_watchlist, e.in_watchlist),
    favorite = coalesce(p_favorite, e.favorite);
end $$;

create function public.save_rating(
  p_title bigint, p_verdict text, p_stars integer default null, p_review text default '',
  p_spoiler boolean default false, p_visibility text default 'friends')
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_adult();
  insert into public.ratings (user_id, title_id, verdict, stars, review, has_spoiler, visibility)
    values (auth.uid(), p_title, p_verdict, p_stars, btrim(coalesce(p_review, '')), coalesce(p_spoiler, false), p_visibility)
  on conflict (user_id, title_id) do update set
    verdict = excluded.verdict, stars = excluded.stars, review = excluded.review,
    has_spoiler = excluded.has_spoiler, visibility = excluded.visibility, updated_at = now();
end $$;

-- Marks a title watched. With a verdict, saves that too. Takes the title off the
-- watchlist. Returns what undo_viewing needs to put everything back.
create function public.log_viewing(
  p_title bigint, p_watched_on date default null, p_place text default null,
  p_verdict text default null, p_stars integer default null, p_review text default '',
  p_spoiler boolean default false, p_visibility text default 'friends')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  new_id bigint;
  was_listed boolean;
  before jsonb;
begin
  perform private.require_adult();
  select in_watchlist into was_listed from public.library_entries where user_id = me and title_id = p_title;
  select to_jsonb(r) into before from public.ratings r where user_id = me and title_id = p_title;

  insert into public.viewings (user_id, title_id, watched_on, place)
    values (me, p_title, p_watched_on, p_place) returning id into new_id;
  if p_verdict is not null then
    perform public.save_rating(p_title, p_verdict, p_stars, p_review, p_spoiler, p_visibility);
  end if;
  if was_listed then
    update public.library_entries set in_watchlist = false where user_id = me and title_id = p_title;
  end if;
  return jsonb_build_object('viewing', new_id, 'title', p_title, 'watchlist', coalesce(was_listed, false),
    'rated', p_verdict is not null, 'rating', before);
end $$;

create function public.undo_viewing(p_receipt jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  t bigint := (p_receipt ->> 'title')::bigint;
  old jsonb := p_receipt -> 'rating';
begin
  delete from public.viewings
    where id = (p_receipt ->> 'viewing')::bigint and user_id = me and title_id = t;
  -- Stops a receipt being used twice or made up.
  if not found then raise exception 'nothing to undo' using errcode = 'P0002'; end if;
  if (p_receipt ->> 'rated')::boolean then
    if jsonb_typeof(old) = 'object' then
      perform public.save_rating(t, old ->> 'verdict', (old ->> 'stars')::integer, old ->> 'review',
        (old ->> 'has_spoiler')::boolean, old ->> 'visibility');
    else
      delete from public.ratings where user_id = me and title_id = t;
    end if;
  end if;
  if (p_receipt ->> 'watchlist')::boolean then perform public.set_library(t, true); end if;
end $$;

-- An empty note deletes it.
create function public.save_note(p_title bigint, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_adult();
  if btrim(coalesce(p_body, '')) = '' then
    delete from public.notes where user_id = auth.uid() and title_id = p_title;
    return;
  end if;
  insert into public.notes (user_id, title_id, body) values (auth.uid(), p_title, btrim(p_body))
  on conflict (user_id, title_id) do update set body = excluded.body, updated_at = now();
end $$;

-- Everything My Movies needs, in one answer the app can also keep for offline use.
-- Runs with the caller's own rights, so the access rules above still apply.
create function public.my_library() returns json
language sql stable security invoker set search_path = '' as $$
  with seen as (
    select title_id, count(*) as times, max(watched_on) as last_on,
      count(*) filter (where watched_on >= date_trunc('year', current_date)) as this_year
    from public.viewings where user_id = auth.uid() and season is null group by title_id
  ), mine as (
    select title_id from public.library_entries where user_id = auth.uid() and (in_watchlist or favorite)
    union select title_id from seen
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
    'verdict', r.verdict, 'stars', r.stars, 'review', coalesce(r.review, ''),
    'hasSpoiler', coalesce(r.has_spoiler, false), 'visibility', coalesce(r.visibility, 'friends'),
    'note', n.body, 'noteAt', n.updated_at)), '[]'::json)
  from mine m
  join public.titles t on t.id = m.title_id
  left join public.library_entries e on e.title_id = t.id and e.user_id = auth.uid()
  left join seen s on s.title_id = t.id
  left join public.ratings r on r.title_id = t.id and r.user_id = auth.uid()
  left join public.notes n on n.title_id = t.id and n.user_id = auth.uid();
$$;

-- Totals only, never who. Nothing below 5 votes, and "Only me" ratings are left out.
create function public.title_verdicts(p_title bigint) returns json
language sql stable security definer set search_path = '' as $$
  select case when count(*) >= 5 then json_build_object(
    'total', count(*),
    'must_watch', count(*) filter (where verdict = 'must_watch'),
    'worth_it', count(*) filter (where verdict = 'worth_it'),
    'one_time', count(*) filter (where verdict = 'one_time'),
    'skip', count(*) filter (where verdict = 'skip')) end
  from public.ratings where title_id = p_title and visibility <> 'only_me';
$$;

revoke all on function private.stamp_library_entry(), private.check_viewing_date(), private.require_adult()
  from public, anon, authenticated;
revoke all on function
  public.set_library(bigint, boolean, boolean),
  public.save_rating(bigint, text, integer, text, boolean, text),
  public.log_viewing(bigint, date, text, text, integer, text, boolean, text),
  public.undo_viewing(jsonb), public.save_note(bigint, text), public.my_library(), public.title_verdicts(bigint)
  from public, anon, authenticated;
grant execute on function
  public.set_library(bigint, boolean, boolean),
  public.save_rating(bigint, text, integer, text, boolean, text),
  public.log_viewing(bigint, date, text, text, integer, text, boolean, text),
  public.undo_viewing(jsonb), public.save_note(bigint, text), public.my_library(), public.title_verdicts(bigint)
  to authenticated;
