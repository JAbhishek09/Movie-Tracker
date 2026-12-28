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

-- M2A: library, diary, verdicts, notes
create temp table receipt (r jsonb); grant all on receipt to authenticated;
set role anon;
select t.sign_in(null);
select t.refused('select * from public.' || x, 'signed out: cannot read ' || x) from unnest(array['viewings', 'ratings', 'notes']) x;
select t.refused('select public.my_library()', 'signed out: cannot load a library');
reset role;
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select public.set_library(2, true);
select t.ok((select in_watchlist and not favorite and watchlisted_at is not null from public.library_entries where title_id = 2), 'adding to the watchlist records when');
select public.set_library(2, null, true);
select t.ok((select in_watchlist and favorite from public.library_entries where title_id = 2), 'favorite does not change the watchlist');
insert into receipt select public.log_viewing(2, current_date, 'home', 'worth_it', 4, ' Great ', true, 'only_me');
select t.ok((select not in_watchlist and favorite from public.library_entries where title_id = 2), 'watching takes it off the watchlist and keeps the favorite');
select t.ok((select verdict = 'worth_it' and stars = 4 and review = 'Great' and visibility = 'only_me' from public.ratings), 'the verdict is saved with it');
select public.log_viewing(2, current_date - 400, 'cinema');
select t.ok((select (j ->> 'timesWatched')::int = 2 and (j ->> 'watchedThisYear')::int = 1 and j ->> 'verdict' = 'worth_it'
  from json_array_elements(public.my_library()) j where (j ->> 'id')::int = 2), 'a rewatch counts twice and keeps the verdict');
select public.undo_viewing(r) from receipt;
select t.ok((select in_watchlist from public.library_entries where title_id = 2) and not exists (select 1 from public.ratings)
  and (select count(*) = 1 from public.viewings), 'undo restores the watchlist and removes the new verdict');
select t.refused('select public.undo_viewing(r) from receipt', 'undo works only once');
select public.save_rating(2, 'must_watch', 5);
truncate receipt; insert into receipt select public.log_viewing(2, null, null, 'skip', 1);
select public.undo_viewing(r) from receipt;
select t.ok((select verdict = 'must_watch' and stars = 5 from public.ratings), 'undo brings back the earlier verdict');
select t.refused('select public.log_viewing(2, current_date + 2)', 'a future date is refused');
select t.refused($$select public.save_rating(2, 'amazing')$$, 'unknown verdicts are refused');
select t.refused($$select public.save_rating(2, 'skip', 6)$$, '6 stars is refused');
select t.refused($$select public.save_rating(2, 'skip', 1, repeat('x', 501))$$, 'a review over 500 characters is refused');
select public.save_note(2, 'Rewatch the pilot');
select t.ok((select body = 'Rewatch the pilot' from public.notes), 'a note is saved');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok((select count(*) = 0 from public.viewings) and (select count(*) = 0 from public.ratings) and (select count(*) = 0 from public.notes),
  'B, a friend of A, cannot read A''s diary, ratings or notes');
select t.ok(public.my_library()::text = '[]', 'B''s library does not include A''s titles');
select t.refused('delete from public.viewings', 'B cannot delete A''s viewings');
select t.refused('update public.viewings set watched_on = null', 'B cannot edit A''s viewings');
select t.refused('delete from public.ratings', 'B cannot delete A''s ratings');
select t.refused('delete from public.notes', 'B cannot delete A''s notes');
select t.refused('select public.undo_viewing(jsonb_build_object(''viewing'', 2, ''title'', 2, ''rated'', false, ''watchlist'', false))', 'B cannot undo A''s viewing');
select t.refused($$insert into public.viewings (user_id, title_id) values ('00000000-0000-0000-0000-00000000000a', 1)$$, 'B cannot add to A''s diary');
select t.refused($$insert into public.ratings (title_id, verdict) values (1, 'skip')$$, 'ratings cannot be written directly');
select t.refused($$update public.viewings set user_id = '00000000-0000-0000-0000-00000000000a'$$, 'viewings cannot be handed to someone else');
reset role;
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000f' || g)::uuid from generate_series(1, 5) g;
insert into public.ratings (user_id, title_id, verdict, visibility)
  select ('00000000-0000-0000-0000-0000000000f' || g)::uuid, 1, case when g < 4 then 'must_watch' else 'skip' end, case when g = 5 then 'only_me' else 'friends' end from generate_series(1, 5) g;
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok(public.title_verdicts(1) is null, 'four shared votes show nothing');
select public.save_rating(1, 'worth_it');
select t.ok((select (v ->> 'total')::int = 5 and (v ->> 'must_watch')::int = 3 and (v ->> 'skip')::int = 1 from public.title_verdicts(1) v), 'five shared votes show totals, without the "Only me" one');
select t.sign_in('00000000-0000-0000-0000-0000000000f1');
select t.refused('select public.set_library(1, true)', 'no saves before the age check (watchlist)');
select t.refused('select public.log_viewing(1)', 'no saves before the age check (diary)');
select t.refused($$select public.save_note(1, 'x')$$, 'no saves before the age check (note)');
reset role;

-- Request limit
set role service_role;
select t.ok(public.use_tmdb_quota('00000000-0000-0000-0000-00000000000a', 2), 'call 1 of 2 passes');
select t.ok(public.use_tmdb_quota('00000000-0000-0000-0000-00000000000a', 2), 'call 2 of 2 passes');
select t.ok(not public.use_tmdb_quota('00000000-0000-0000-0000-00000000000a', 2), 'call 3 of 2 is stopped');
reset role;

delete from auth.users;
select t.ok((select count(*) = 0 from public.profiles) and (select count(*) = 0 from public.library_entries)
  and (select count(*) = 0 from public.connections)
  and (select count(*) = 0 from public.viewings) and (select count(*) = 0 from public.ratings)
  and (select count(*) = 0 from public.notes), 'deleting an account removes its data');
