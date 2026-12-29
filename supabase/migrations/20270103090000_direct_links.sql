-- Links that open a title directly on a streaming service, kept so each is looked up rarely.
-- The source allows 1,000 look-ups a month, so they are counted here.
create table public.title_links (
  title_id bigint not null references public.titles (id) on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  links jsonb not null,
  checked_at timestamptz not null default now(),
  primary key (title_id, country)
);
alter table public.title_links enable row level security;
revoke all on public.title_links from anon, authenticated;
grant all on public.title_links to service_role;

create table private.link_lookups (
  day date not null default current_date,
  user_id uuid not null references public.profiles (id) on delete cascade,
  calls integer not null default 1,
  primary key (day, user_id)
);
create index link_lookups_user on private.link_lookups (user_id);
alter table private.link_lookups enable row level security;

create table private.link_months (month date primary key, calls integer not null default 0);
alter table private.link_months enable row level security;

-- Used only by the tmdb function on the server. False once this person has used up
-- today's share, or everyone together this month's.
create function public.use_link_lookup(for_user uuid, per_day integer, per_month integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  this_month date := date_trunc('month', now())::date;
  used integer;
begin
  delete from private.link_lookups where day < current_date - 1;
  insert into private.link_months (month) values (this_month) on conflict do nothing;
  -- Locks the month, so two people cannot both take the last one.
  select calls into used from private.link_months where month = this_month for update;
  if used >= per_month then return false; end if;
  insert into private.link_lookups (user_id) values (for_user)
    on conflict (day, user_id) do update set calls = private.link_lookups.calls + 1
      where private.link_lookups.calls < per_day;
  if not found then return false; end if;
  update private.link_months set calls = calls + 1 where month = this_month;
  return true;
end $$;
revoke all on function public.use_link_lookup(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.use_link_lookup(uuid, integer, integer) to service_role;
