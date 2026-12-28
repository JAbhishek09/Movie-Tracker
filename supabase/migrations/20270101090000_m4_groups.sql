-- M4: private groups with a shared watchlist.
-- No table here can be read directly. The functions below answer members only.
-- What members watched and rated is worked out from their own records each time, so
-- making a verdict private, or leaving the group, takes effect at once.

create table public.groups (
  id bigint generated always as identity primary key,
  name text not null check (char_length(btrim(name)) between 1 and 30),
  description text not null default '' check (char_length(description) <= 150),
  art text not null default 'popcorn' check (art in ('popcorn', 'clapper', 'ticket', 'sofa', 'heart', 'ghost', 'rocket', 'star')),
  photo_path text,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id bigint not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user on public.group_members (user_id);
create unique index group_members_one_owner on public.group_members (group_id) where role = 'owner';

-- One link for each group. The code is random and far too long to guess.
create table public.group_links (
  group_id bigint primary key references public.groups (id) on delete cascade,
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  active boolean not null default true
);

create table public.group_invites (
  group_id bigint not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  invited_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_invites_user on public.group_invites (user_id);
create index group_invites_by on public.group_invites (invited_by);

-- Removed by the owner. The link stops working for them until the owner invites them.
create table public.group_bans (
  group_id bigint not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (group_id, user_id)
);
create index group_bans_user on public.group_bans (user_id);

create table public.group_titles (
  group_id bigint not null references public.groups (id) on delete cascade,
  title_id bigint not null references public.titles (id),
  -- Empty once that person deletes their account.
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (group_id, title_id)
);
create index group_titles_title on public.group_titles (title_id);
create index group_titles_by on public.group_titles (added_by);

create table public.group_posts (
  id bigint generated always as identity primary key,
  group_id bigint not null,
  title_id bigint not null,
  person uuid not null references public.profiles (id) on delete cascade,
  note text not null default '' check (char_length(note) <= 200),
  reasons text[] not null default '{}' check (cardinality(reasons) <= 3 and reasons <@ array[
    'story', 'acting', 'visuals', 'music', 'funny', 'emotional', 'twists', 'comfort', 'your_taste']),
  created_at timestamptz not null default now(),
  unique (group_id, title_id, person),
  foreign key (group_id, title_id) references public.group_titles (group_id, title_id) on delete cascade
);
create index group_posts_person on public.group_posts (person);

alter table public.notifications
  add column group_id bigint references public.groups (id) on delete cascade,
  add column amount integer not null default 1,
  drop constraint notifications_kind_check,
  add constraint notifications_kind_check check (kind in ('friend_request', 'friend_accepted', 'recommendation',
    'recommendation_watched', 'review_liked', 'review_commented', 'review_replied',
    'group_invite', 'group_joined', 'group_titles', 'group_recommended', 'group_owner'));
create index notifications_group on public.notifications (group_id);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_links enable row level security;
alter table public.group_invites enable row level security;
alter table public.group_bans enable row level security;
alter table public.group_titles enable row level security;
alter table public.group_posts enable row level security;
revoke all on public.groups, public.group_members, public.group_links, public.group_invites, public.group_bans,
  public.group_titles, public.group_posts from anon, authenticated;
grant all on public.groups, public.group_members, public.group_links, public.group_invites, public.group_bans,
  public.group_titles, public.group_posts to service_role;

-- ----------------------------------------------------------------- helpers
create function private.group_role(g bigint, who uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.group_members where group_id = g and user_id = who;
$$;

-- Stops anyone who is not a member, or not the owner when that is needed.
create function private.require_group(g bigint, needs_owner boolean default false) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  mine text := private.group_role(g, auth.uid());
begin
  perform private.require_adult();
  if mine is null then raise exception 'group not found' using errcode = 'P0002'; end if;
  if needs_owner and mine <> 'owner' then raise exception 'only the owner can do that' using errcode = '42501'; end if;
end $$;

create function private.group_json(g public.groups) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('id', g.id, 'name', g.name, 'description', g.description, 'art', g.art, 'photoPath', g.photo_path,
    'createdAt', g.created_at, 'members', (select count(*) from public.group_members m where m.group_id = g.id));
$$;

create function private.tell_group(g bigint, p_kind text, p_title bigint default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Several titles added before someone looks become one notification with a count.
  if p_kind = 'group_titles' then
    update public.notifications n set amount = n.amount + 1, actor = auth.uid(), title_id = p_title, created_at = now()
      where n.kind = 'group_titles' and n.group_id = g and n.read_at is null and n.user_id <> auth.uid()
        and not private.is_blocked(n.user_id, auth.uid());
  end if;
  insert into public.notifications (user_id, kind, actor, group_id, title_id)
    select m.user_id, p_kind, auth.uid(), g, p_title from public.group_members m
    where m.group_id = g and m.user_id <> auth.uid() and not private.is_blocked(m.user_id, auth.uid())
      and not (p_kind = 'group_titles' and exists (select 1 from public.notifications n
        where n.user_id = m.user_id and n.kind = 'group_titles' and n.group_id = g and n.read_at is null));
end $$;

-- A group always has one owner. When the owner's account goes, the longest-standing
-- member takes over. With nobody left, the group goes too.
create function private.member_left() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  heir uuid;
begin
  delete from public.notifications where group_id = old.group_id and user_id = old.user_id;
  if old.role <> 'owner' or exists (select 1 from public.group_members where group_id = old.group_id and role = 'owner') then
    return null;
  end if;
  select user_id into heir from public.group_members where group_id = old.group_id order by joined_at, user_id limit 1;
  if heir is null then
    delete from public.groups where id = old.group_id;
  else
    update public.group_members set role = 'owner' where group_id = old.group_id and user_id = heir;
    insert into public.notifications (user_id, kind, actor, group_id) values (heir, 'group_owner', heir, old.group_id);
  end if;
  return null;
end $$;
create trigger member_left after delete on public.group_members
  for each row execute function private.member_left();

/*
 * Everything that happened in a group, as one person may see it:
 * - watched and rated only for titles in the group, from the day the title was added
 *   or the person joined, whichever is later
 * - "Friends" verdicts only to friends, "Only me" verdicts to nobody else
 * - nothing from anyone the viewer blocked or was blocked by
 */
create function private.group_events(g bigint, viewer uuid)
returns table (kind text, person uuid, title_id bigint, at timestamptz, verdict text, stars integer, note text, reasons text[], post bigint)
language sql stable security definer set search_path = '' as $$
  select e.* from (
    select case when m.joined_at = gr.created_at then 'created' else 'joined' end, m.user_id, null::bigint, m.joined_at,
      null::text, null::integer, null::text, null::text[], null::bigint
      from public.group_members m join public.groups gr on gr.id = m.group_id where m.group_id = g
    union all
    select 'added', t.added_by, t.title_id, t.added_at, null, null, null, null, null
      from public.group_titles t where t.group_id = g and t.added_by is not null
        and not exists (select 1 from public.group_posts p where p.group_id = g and p.title_id = t.title_id and p.person = t.added_by and p.created_at = t.added_at)
    union all
    select 'recommended', p.person, p.title_id, p.created_at, null, null, p.note, p.reasons, p.id
      from public.group_posts p where p.group_id = g
    union all
    select 'watched', v.user_id, v.title_id, min(v.created_at), null, null, null, null, null
      from public.group_titles t
      join public.group_members m on m.group_id = t.group_id
      join public.viewings v on v.title_id = t.title_id and v.user_id = m.user_id and v.season is null
        and v.created_at >= greatest(t.added_at, m.joined_at)
      where t.group_id = g group by v.user_id, v.title_id
    union all
    select 'rated', r.user_id, r.title_id, r.updated_at, r.verdict, r.stars, null, null, null
      from public.group_titles t
      join public.group_members m on m.group_id = t.group_id
      join public.ratings r on r.title_id = t.title_id and r.user_id = m.user_id
        and r.updated_at >= greatest(t.added_at, m.joined_at)
      where t.group_id = g and (r.user_id = viewer or (r.visibility = 'friends' and private.are_friends(viewer, r.user_id)))
  ) as e (kind, person, title_id, at, verdict, stars, note, reasons, post)
  where e.person = viewer or not private.is_blocked(viewer, e.person);
$$;

create function private.group_activity(g bigint, viewer uuid, most integer) returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('kind', e.kind, 'person', private.person_json(p),
    'title', case when t.id is not null then private.title_json(t) end, 'at', e.at,
    'verdict', e.verdict, 'stars', e.stars, 'note', coalesce(e.note, ''), 'reasons', coalesce(e.reasons, '{}'), 'post', e.post) order by e.at desc), '[]'::json)
  from (select * from private.group_events(g, viewer) order by at desc limit most) e
  join public.profiles p on p.id = e.person
  left join public.titles t on t.id = e.title_id;
$$;

-- Joining, from a link or an invitation.
create function private.enter_group(g bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  -- One at a time, so two people cannot both take the last place.
  perform 1 from public.groups where id = g for update;
  if exists (select 1 from public.group_members where group_id = g and user_id = me) then return; end if;
  if (select count(*) from public.group_members where group_id = g) >= 50
    or (select count(*) from public.group_members where user_id = me) >= 20 then
    raise exception 'no room' using errcode = 'P0429';
  end if;
  insert into public.group_members (group_id, user_id) values (g, me);
  delete from public.group_invites where group_id = g and user_id = me;
  delete from public.notifications where group_id = g and user_id = me and kind = 'group_invite';
  insert into public.notifications (user_id, kind, actor, group_id)
    select user_id, 'group_joined', me, g from public.group_members
    where group_id = g and role = 'owner' and not private.is_blocked(user_id, me);
end $$;

-- ------------------------------------------------------------------ groups
create function public.save_group(p_name text, p_description text default '', p_art text default 'popcorn', p_photo text default null, p_group bigint default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  saved bigint := p_group;
begin
  perform private.require_adult();
  -- A new photo must come from your own folder. Keeping the old one is always fine.
  if p_photo is not null and not starts_with(p_photo, me::text || '/')
    and not exists (select 1 from public.groups where id = p_group and photo_path = p_photo) then
    raise exception 'not your photo' using errcode = '42501';
  end if;
  if p_group is null then
    if (select count(*) from public.group_members where user_id = me) >= 20 then
      raise exception 'too many groups' using errcode = 'P0429';
    end if;
    insert into public.groups (name, description, art, photo_path)
      values (btrim(p_name), btrim(coalesce(p_description, '')), p_art, p_photo) returning id into saved;
    insert into public.group_members (group_id, user_id, role) values (saved, me, 'owner');
    insert into public.group_links (group_id) values (saved);
  else
    perform private.require_group(p_group, true);
    update public.groups set name = btrim(p_name), description = btrim(coalesce(p_description, '')), art = p_art, photo_path = p_photo
      where id = p_group;
  end if;
  return saved;
end $$;

create function public.my_groups() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'groups', (select coalesce(json_agg(x.j order by x.at desc), '[]'::json) from (
      select coalesce((select max(e.at) from private.group_events(g.id, auth.uid()) e), g.created_at) as at,
        json_build_object('group', private.group_json(g), 'role', m.role,
          'titles', (select count(*) from public.group_titles t where t.group_id = g.id),
          'titleIds', (select coalesce(json_agg(t.title_id), '[]'::json) from public.group_titles t where t.group_id = g.id),
          'faces', (select coalesce(json_agg(private.person_json(p)), '[]'::json) from (
            select p.* from public.group_members o join public.profiles p on p.id = o.user_id where o.group_id = g.id order by o.joined_at limit 4) p),
          'latest', private.group_activity(g.id, auth.uid(), 1) -> 0) as j
      from public.group_members m join public.groups g on g.id = m.group_id where m.user_id = auth.uid()) x),
    'invites', (select coalesce(json_agg(json_build_object('group', private.group_json(g), 'by', private.person_json(p)) order by i.created_at desc), '[]'::json)
      from public.group_invites i join public.groups g on g.id = i.group_id join public.profiles p on p.id = i.invited_by
      where i.user_id = auth.uid() and not private.is_blocked(i.invited_by, auth.uid())));
$$;

create function public.group_page(p_group bigint) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  perform private.require_group(p_group);
  return (select json_build_object(
    'group', private.group_json(g), 'role', private.group_role(g.id, me),
    'code', (select code from public.group_links l where l.group_id = g.id and l.active),
    'members', (select json_agg(json_build_object('person', private.person_json(p), 'role', m.role, 'joinedAt', m.joined_at)
      order by m.role = 'owner' desc, m.joined_at) from public.group_members m join public.profiles p on p.id = m.user_id where m.group_id = g.id),
    'titles', (select coalesce(json_agg(json_build_object('title', private.title_json(t),
        'addedBy', case when p.id = me or not private.is_blocked(me, p.id) then private.person_json(p) end, 'addedAt', gt.added_at,
        'canRemove', gt.added_by = me or private.group_role(g.id, me) = 'owner',
        'minutes', case when t.type = 'movie' then (t.details ->> 'runtime')::integer
          else (t.details ->> 'runtime')::integer * (t.details ->> 'episodeCount')::integer end) order by gt.added_at desc), '[]'::json)
      from public.group_titles gt join public.titles t on t.id = gt.title_id left join public.profiles p on p.id = gt.added_by where gt.group_id = g.id),
    'activity', private.group_activity(g.id, me, 1000))
    from public.groups g where g.id = p_group);
end $$;

-- ----------------------------------------------------------- links, invites
-- What someone with the link sees before joining. A wrong code answers with nothing
-- instead of an error, so the try still counts towards the limit.
create function public.group_preview(p_code text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  perform private.require_adult();
  perform private.use_allowance('group_link', 30, interval '1 hour');
  return (select json_build_object('group', private.group_json(g), 'member', private.group_role(g.id, me) is not null,
      'owner', (select private.person_json(p) from public.group_members m join public.profiles p on p.id = m.user_id where m.group_id = g.id and m.role = 'owner'))
    from public.group_links l join public.groups g on g.id = l.group_id
    where l.code = lower(btrim(p_code)) and l.active
      and not exists (select 1 from public.group_bans b where b.group_id = g.id and b.user_id = me));
end $$;

create function public.join_group(p_code text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
begin
  perform private.require_adult();
  select l.group_id into g from public.group_links l where l.code = lower(btrim(p_code)) and l.active
    and not exists (select 1 from public.group_bans b where b.group_id = l.group_id and b.user_id = auth.uid());
  if g is null then raise exception 'link does not work' using errcode = 'P0002'; end if;
  perform private.enter_group(g);
  return g;
end $$;

create function public.invite_to_group(p_group bigint, p_people uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  friend uuid;
  sent integer := 0;
begin
  perform private.require_group(p_group);
  if cardinality(p_people) not between 1 and 50 then raise exception 'choose someone' using errcode = '22023'; end if;
  foreach friend in array p_people loop
    if not private.are_friends(me, friend) then raise exception 'only friends can be invited' using errcode = '42501'; end if;
    if private.group_role(p_group, me) = 'owner' then
      delete from public.group_bans where group_id = p_group and user_id = friend;
    end if;
    -- Someone the owner removed can only be invited back by the owner.
    if private.group_role(p_group, friend) is null
      and not exists (select 1 from public.group_bans where group_id = p_group and user_id = friend) then
      insert into public.group_invites (group_id, user_id, invited_by) values (p_group, friend, me) on conflict do nothing;
      if found then
        perform private.use_allowance('group_invite', 100, interval '1 day');
        insert into public.notifications (user_id, kind, actor, group_id) values (friend, 'group_invite', me, p_group);
        sent := sent + 1;
      end if;
    end if;
  end loop;
  return sent;
end $$;

create function public.answer_group_invite(p_group bigint, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_adult();
  if not exists (select 1 from public.group_invites where group_id = p_group and user_id = auth.uid()) then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;
  if p_accept then
    perform private.enter_group(p_group);
  else
    delete from public.group_invites where group_id = p_group and user_id = auth.uid();
    delete from public.notifications where group_id = p_group and user_id = auth.uid() and kind = 'group_invite';
  end if;
end $$;

-- 'new' replaces the link, so the old one stops working. 'off' turns it off.
create function public.set_group_link(p_group bigint, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_group(p_group, true);
  if p_action = 'new' then
    update public.group_links set code = replace(gen_random_uuid()::text, '-', ''), active = true where group_id = p_group;
  elsif p_action = 'off' then
    update public.group_links set active = false where group_id = p_group;
  else
    raise exception 'unknown action' using errcode = '22023';
  end if;
end $$;

-- ------------------------------------------------------------------ titles
-- Returns false when the title was already there.
create function public.add_to_group(p_group bigint, p_title bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_group(p_group);
  perform 1 from public.groups where id = p_group for update;
  if exists (select 1 from public.group_titles where group_id = p_group and title_id = p_title) then return false; end if;
  if (select count(*) from public.group_titles where group_id = p_group) >= 500 then
    raise exception 'group list is full' using errcode = 'P0429';
  end if;
  insert into public.group_titles (group_id, title_id, added_by) values (p_group, p_title, auth.uid());
  perform private.tell_group(p_group, 'group_titles', p_title);
  return true;
end $$;

create function public.remove_from_group(p_group bigint, p_title bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_group(p_group);
  delete from public.group_titles where group_id = p_group and title_id = p_title
    and (added_by = auth.uid() or private.group_role(p_group, auth.uid()) = 'owner');
  if not found then raise exception 'only the owner or whoever added it can remove it' using errcode = '42501'; end if;
  delete from public.notifications where group_id = p_group and title_id = p_title and kind in ('group_titles', 'group_recommended');
end $$;

-- Recommends a title to everyone in the group, and shares it if it is not there yet.
create function public.recommend_to_group(p_group bigint, p_title bigint, p_note text default '', p_reasons text[] default '{}')
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_group(p_group);
  perform private.use_allowance('group_recommend', 50, interval '1 day');
  if (select count(*) from public.group_titles where group_id = p_group) >= 500
    and not exists (select 1 from public.group_titles where group_id = p_group and title_id = p_title) then
    raise exception 'group list is full' using errcode = 'P0429';
  end if;
  insert into public.group_titles (group_id, title_id, added_by) values (p_group, p_title, auth.uid()) on conflict do nothing;
  insert into public.group_posts (group_id, title_id, person, note, reasons)
    values (p_group, p_title, auth.uid(), btrim(coalesce(p_note, '')), coalesce(p_reasons, '{}'))
    on conflict (group_id, title_id, person) do update set note = excluded.note, reasons = excluded.reasons, created_at = now();
  perform private.tell_group(p_group, 'group_recommended', p_title);
end $$;

-- ------------------------------------------------- leaving and running it
create function public.leave_group(p_group bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_group(p_group);
  if private.group_role(p_group, auth.uid()) = 'owner' then
    raise exception 'hand over the group first' using errcode = '42501';
  end if;
  delete from public.group_members where group_id = p_group and user_id = auth.uid();
end $$;

create function public.remove_group_member(p_group bigint, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_group(p_group, true);
  if p_person = auth.uid() then raise exception 'cannot remove yourself' using errcode = '22023'; end if;
  delete from public.group_members where group_id = p_group and user_id = p_person;
  if not found then raise exception 'member not found' using errcode = 'P0002'; end if;
  insert into public.group_bans (group_id, user_id) values (p_group, p_person) on conflict do nothing;
end $$;

create function public.transfer_group(p_group bigint, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_group(p_group, true);
  perform 1 from public.groups where id = p_group for update;
  if p_person = auth.uid() or private.group_role(p_group, p_person) is null then
    raise exception 'member not found' using errcode = 'P0002';
  end if;
  update public.group_members set role = 'member' where group_id = p_group and user_id = auth.uid();
  update public.group_members set role = 'owner' where group_id = p_group and user_id = p_person;
  insert into public.notifications (user_id, kind, actor, group_id) values (p_person, 'group_owner', auth.uid(), p_group);
end $$;

-- The name has to match, so this cannot happen by accident.
create function public.delete_group(p_group bigint, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_group(p_group, true);
  delete from public.groups where id = p_group and lower(name) = lower(btrim(p_name));
  if not found then raise exception 'name does not match' using errcode = '22023'; end if;
end $$;

-- ------------------------------------------------------- Home and Discover
create function public.group_highlights() returns json
language sql stable security definer set search_path = '' as $$
  with mine as (
    select g.* from public.group_members m join public.groups g on g.id = m.group_id where m.user_id = auth.uid()
  ), events as (
    select mine.id as group_id, e.* from mine cross join lateral private.group_events(mine.id, auth.uid()) e
  ), picks as (
    -- Added, recommended or watched by others in the last two weeks, most active first.
    select e.title_id, count(*) as score, max(e.at) as at from events e
    where e.title_id is not null and e.person <> auth.uid() and e.at > now() - interval '14 days'
      and not exists (select 1 from public.viewings v where v.user_id = auth.uid() and v.title_id = e.title_id and v.season is null)
    group by e.title_id order by score desc, at desc limit 12
  )
  select json_build_object(
    'activity', (select coalesce(json_agg(json_build_object('kind', e.kind, 'group', json_build_object('id', g.id, 'name', g.name),
        'person', private.person_json(p), 'title', case when t.id is not null then private.title_json(t) end, 'at', e.at,
        'verdict', e.verdict, 'stars', e.stars, 'note', coalesce(e.note, ''), 'reasons', coalesce(e.reasons, '{}'), 'post', e.post) order by e.at desc), '[]'::json)
      from (select * from events where person <> auth.uid() order by at desc limit 3) e
      join public.groups g on g.id = e.group_id join public.profiles p on p.id = e.person left join public.titles t on t.id = e.title_id),
    'picks', (select coalesce(json_agg(private.title_json(t) order by k.score desc, k.at desc), '[]'::json) from picks k join public.titles t on t.id = k.title_id));
$$;

-- ------------------------------------------------------------ notifications
create or replace function public.my_notifications() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('id', n.id, 'kind', n.kind, 'actor', private.person_json(p),
    'title', case when t.id is not null then private.title_json(t) end, 'recommendationId', n.recommendation_id,
    'author', a.username, 'group', case when g.id is not null then json_build_object('id', g.id, 'name', g.name) end, 'amount', n.amount,
    'createdAt', n.created_at, 'readAt', n.read_at) order by n.created_at desc, n.id desc), '[]'::json)
  from (select * from public.notifications x where x.user_id = auth.uid() order by x.created_at desc limit 100) n
  join public.profiles p on p.id = n.actor
  left join public.recommendations r on r.id = n.recommendation_id
  left join public.titles t on t.id = coalesce(n.title_id, r.title_id)
  left join public.groups g on g.id = n.group_id
  left join public.profiles a on a.id = n.author;
$$;

revoke all on function
  private.group_role(bigint, uuid), private.require_group(bigint, boolean), private.group_json(public.groups),
  private.tell_group(bigint, text, bigint), private.member_left(), private.group_events(bigint, uuid),
  private.group_activity(bigint, uuid, integer), private.enter_group(bigint)
  from public, anon, authenticated;
revoke all on function
  public.save_group(text, text, text, text, bigint), public.my_groups(), public.group_page(bigint), public.group_preview(text),
  public.join_group(text), public.invite_to_group(bigint, uuid[]), public.answer_group_invite(bigint, boolean),
  public.set_group_link(bigint, text), public.add_to_group(bigint, bigint), public.remove_from_group(bigint, bigint),
  public.recommend_to_group(bigint, bigint, text, text[]), public.leave_group(bigint), public.remove_group_member(bigint, uuid),
  public.transfer_group(bigint, uuid), public.delete_group(bigint, text), public.group_highlights()
  from public, anon, authenticated;
grant execute on function
  public.save_group(text, text, text, text, bigint), public.my_groups(), public.group_page(bigint), public.group_preview(text),
  public.join_group(text), public.invite_to_group(bigint, uuid[]), public.answer_group_invite(bigint, boolean),
  public.set_group_link(bigint, text), public.add_to_group(bigint, bigint), public.remove_from_group(bigint, bigint),
  public.recommend_to_group(bigint, bigint, text, text[]), public.leave_group(bigint), public.remove_group_member(bigint, uuid),
  public.transfer_group(bigint, uuid), public.delete_group(bigint, text), public.group_highlights()
  to authenticated;
