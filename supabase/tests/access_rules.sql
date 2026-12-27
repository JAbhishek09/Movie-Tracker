-- Who can NOT read or change what. Any failure stops the run.
\set ON_ERROR_STOP on
\set QUIET on
create schema t;
create function t.sign_in(who uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(who::text, ''), false); end $$;
create function t.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAILED: %', label; end if;
  raise notice 'ok - %', label;
end $$;
-- Passes when the statement is refused, or when it changes nothing.
create function t.refused(stmt text, label text) returns void language plpgsql as $$
declare n integer := 0;
begin
  begin execute stmt; get diagnostics n = row_count;
  exception when insufficient_privilege or check_violation or unique_violation
    or no_data_found or invalid_parameter_value then n := 0;
  end;
  if n > 0 then raise exception 'FAILED (was allowed): %', label; end if;
  raise notice 'ok - %', label;
end $$;
grant usage on schema t to anon, authenticated, service_role;
grant execute on all functions in schema t to anon, authenticated, service_role;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c'), ('00000000-0000-0000-0000-00000000000d');
insert into public.titles (tmdb_id, type, name) values (27205, 'movie', 'Inception'), (1396, 'tv', 'Breaking Bad');
select t.ok((select count(*) = 4 from public.profiles), 'a profile is created for each new account');

-- Signed out
set role anon;
select t.sign_in(null);
select t.refused('select * from public.' || x, 'signed out: cannot read ' || x)
  from unnest(array['profiles', 'user_genres', 'titles', 'library_entries', 'connections']) x;
select t.refused('select * from public.search_people(''bob'')', 'signed out: cannot search people');
reset role;

-- Age check
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.refused($$update public.profiles set name = 'A'$$, 'no edits before the age check');
select t.refused($$insert into public.library_entries (title_id, favorite) values (1, true)$$, 'no saves before the age check');
select t.refused($$select public.request_connection('00000000-0000-0000-0000-00000000000b')$$, 'no friend requests before the age check');
select t.refused($$update public.profiles set adult_confirmed_at = now()$$, 'cannot set the age-check time directly');
select t.refused($$select public.confirm_adult(current_date + 1)$$, 'a future birth date is refused');
select t.ok(public.confirm_adult((current_date - interval '18 years')::date), 'exactly 18 today is allowed');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok(public.confirm_adult('1990-01-01'), 'an adult is allowed');
select t.sign_in('00000000-0000-0000-0000-00000000000c');
select t.ok(public.confirm_adult('1990-01-01'), 'a second adult is allowed');
select t.sign_in('00000000-0000-0000-0000-00000000000d');
select t.ok(not public.confirm_adult((current_date - interval '18 years' + interval '1 day')::date), 'one day under 18 is refused');
reset role;
select t.ok(not exists (select 1 from auth.users where id::text like '%d'), 'the under-age account is removed');

-- Profiles
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.refused($$update public.profiles set onboarding_step = 'done'$$, 'cannot finish onboarding without a name and username');
update public.profiles set name = 'Asha', username = 'asha', onboarding_step = 'genres';
select t.ok((select count(*) = 1 from public.profiles), 'A sees only their own profile row');
select t.refused($$update public.profiles set username = 'Asha!'$$, 'bad usernames are refused');
select t.refused($$update public.profiles set username = 'admin'$$, 'reserved usernames are refused');
select t.refused($$update public.profiles set name = 'x' where id = '00000000-0000-0000-0000-00000000000b'$$, 'A cannot edit B');
select t.refused($$update public.profiles set photo_path = '00000000-0000-0000-0000-00000000000b/x.jpg'$$, 'A cannot use a photo from B''s folder');
select t.refused($$insert into public.profiles (id) values (gen_random_uuid())$$, 'cannot create extra profiles');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok(not public.username_available('asha'), 'a taken username is reported as taken');
select t.refused($$update public.profiles set username = 'asha'$$, 'a taken username is refused');
update public.profiles set name = 'Bilal', username = 'bilal', onboarding_step = 'genres';
select t.sign_in('00000000-0000-0000-0000-00000000000c');
update public.profiles set name = 'Chitra', username = 'chitra', visibility = 'only_me';

-- Genres and library
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select public.set_my_genres(array['action', 'drama', 'drama', 'crime']);
select t.ok((select count(*) = 3 from public.user_genres), 'genres are saved without duplicates');
select t.refused($$select public.set_my_genres(array['cooking'])$$, 'unknown genres are refused');
select t.refused($$insert into public.user_genres (genre) values ('comedy')$$, 'genres cannot be written directly');
insert into public.library_entries (title_id, favorite) values (1, true);
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok((select count(*) = 0 from public.library_entries), 'B cannot see A''s library');
select t.ok((select count(*) = 0 from public.user_genres), 'B cannot see A''s genres');
select t.refused('update public.library_entries set favorite = false', 'B cannot change A''s library');
select t.refused('delete from public.library_entries', 'B cannot delete from A''s library');
select t.refused($$insert into public.library_entries (user_id, title_id) values ('00000000-0000-0000-0000-00000000000a', 2)$$, 'B cannot add to A''s library');

-- Title cache and server-only function
select t.ok((select count(*) = 2 from public.titles), 'signed-in users can read titles');
select t.refused($$insert into public.titles (tmdb_id, type, name) values (1, 'movie', 'Fake')$$, 'the app cannot add titles');
select t.refused($$update public.titles set name = 'Fake'$$, 'the app cannot change titles');
select t.refused($$select public.use_tmdb_quota(auth.uid(), 5)$$, 'the app cannot touch request limits');
select t.refused('select * from private.api_usage', 'the app cannot read request limits');

-- Friend requests
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 1 from public.search_people('@bil')), 'search finds a username by its start');
select t.ok((select count(*) = 0 from public.search_people('bi')), 'search needs 3 letters');
select t.ok((select count(*) = 0 from public.search_people('chitra')), '"only me" people are not found');
select t.refused($$select public.request_connection('00000000-0000-0000-0000-00000000000c')$$, '"only me" people cannot be added');
select t.refused('select public.request_connection(auth.uid())', 'cannot add yourself');
select t.ok(public.request_connection('00000000-0000-0000-0000-00000000000b') = 'sent', 'A sends B a request');
select t.ok(public.request_connection('00000000-0000-0000-0000-00000000000b') = 'sent', 'sending twice keeps one request');
select t.refused($$select public.accept_connection('00000000-0000-0000-0000-00000000000b')$$, 'A cannot accept their own request');
select t.refused($$update public.connections set status = 'accepted'$$, 'status cannot be changed directly');
select t.refused($$insert into public.connections (requester, addressee) values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a')$$, 'requests cannot be forged');
select t.sign_in('00000000-0000-0000-0000-00000000000c');
select t.ok((select count(*) = 0 from public.connections), 'C cannot see A and B''s request');
select t.refused('delete from public.connections', 'C cannot delete A and B''s request');
select t.refused($$select public.accept_connection('00000000-0000-0000-0000-00000000000a')$$, 'C cannot accept B''s request');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok((select state = 'received' from public.my_people()), 'B sees a received request');
select t.ok(public.request_connection('00000000-0000-0000-0000-00000000000a') = 'friends', 'adding someone who asked you accepts');

-- Photos
select t.refused($$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-00000000000a/x.jpg')$$, 'B cannot upload into A''s folder');
insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-00000000000b/x.jpg');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.refused('delete from storage.objects', 'A cannot delete B''s photo');
reset role;

-- Request limit
set role service_role;
select t.ok(public.use_tmdb_quota('00000000-0000-0000-0000-00000000000a', 2), 'call 1 of 2 passes');
select t.ok(public.use_tmdb_quota('00000000-0000-0000-0000-00000000000a', 2), 'call 2 of 2 passes');
select t.ok(not public.use_tmdb_quota('00000000-0000-0000-0000-00000000000a', 2), 'call 3 of 2 is stopped');
reset role;

delete from auth.users;
select t.ok((select count(*) = 0 from public.profiles) and (select count(*) = 0 from public.library_entries)
  and (select count(*) = 0 from public.connections), 'deleting an account removes its data');
