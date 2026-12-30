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
create function t.fails(stmt text, state text, label text) returns void language plpgsql as $$
begin
  begin execute stmt;
  exception when others then
    if sqlstate <> state then raise exception 'FAILED: % (%: %)', label, sqlstate, sqlerrm; end if;
    raise notice 'ok - %', label;
    return;
  end;
  raise exception 'FAILED (was allowed): %', label;
end $$;
create function t.login_at(secs_ago integer) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('amr', json_build_array(json_build_object('method', 'password',
  'timestamp', floor(extract(epoch from now()))::bigint - secs_ago)))::text, false); end $$;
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
select t.refused($$select public.use_link_lookup(auth.uid(), 5, 5)$$, 'or the direct link limits');
select t.refused($$select * from public.title_links$$, 'saved links cannot be read directly');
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

-- M2B: episodes, lists, tags, services
create temp table made (list_id bigint, ids json, gone json); grant all on made to authenticated;
insert into made default values;
set role anon;
select t.sign_in(null);
select t.refused('select * from public.' || x, 'signed out: cannot read ' || x)
  from unnest(array['lists', 'list_items', 'tags', 'viewing_tags', 'user_services', 'title_providers']) x;
select t.refused('select public.' || x || '()', 'signed out: cannot call ' || x) from unnest(array['my_lists', 'my_diary', 'my_tags', 'my_services']) x;
reset role;
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-00000000000a');
update made set ids = public.log_episodes(2, '[{"season":1,"episode":1,"minutes":58},{"season":1,"episode":2,"minutes":48}]', current_date);
select t.ok((select json_array_length(ids) = 2 from made), 'two episodes are ticked');
select t.ok(json_array_length(public.log_episodes(2, '[{"season":1,"episode":2},{"season":1,"episode":3}]')) = 1, 'an episode is never ticked twice');
select t.ok((select j -> 'episodesSeen' ->> '1' = '[1, 2, 3]' and (j ->> 'episodeMinutes')::int = 106 and (j ->> 'timesWatched')::int = 1
  from json_array_elements(public.my_library()) j where (j ->> 'id')::int = 2), 'progress is counted apart from whole-show viewings');
select t.ok((select count(*) = 2 from json_array_elements(public.my_diary()) d where d ->> 'episode' is not null), 'an episode with no date stays out of the diary');
select t.refused($$select public.log_episodes(1, '[{"season":1,"episode":1}]')$$, 'a movie has no episodes');
select t.refused($$select public.log_episodes(2, '[]')$$, 'an empty episode list is refused');
select t.refused($$select public.log_episodes(2, '[{"season":2,"episode":1}]', current_date + 2)$$, 'a future episode date is refused');
select public.set_viewing_tags(array(select json_array_elements_text(ids)::bigint), array['With dad', ' Weekend ', 'with DAD']) from made;
select t.ok(json_array_length(public.my_tags()) = 2 and lower(public.my_tags() ->> 0) = 'weekend', 'tags ignore case and spaces');
select t.ok(json_array_length(public.my_diary(0, 'weekend')) = 2 and json_array_length(public.my_diary(0, 'nope')) = 0, 'the diary filters by tag');
select t.refused($$select public.set_viewing_tags(array[1], array(select 'tag' || g from generate_series(1, 11) g))$$, 'more than 10 tags is refused');
update made set gone = public.delete_viewings(array(select json_array_elements_text(ids)::bigint));
select t.ok(json_array_length(public.my_diary(0, 'weekend')) = 0 and public.my_tags()::text = '[]', 'deleting entries removes tags nobody uses');
select public.restore_viewings(gone::jsonb) from made;
select t.ok(json_array_length(public.my_diary(0, 'weekend')) = 2, 'undo brings back the entries and their tags');
update made set list_id = public.save_list(' Rainy days ', 'Cosy');
select public.add_to_list(list_id, 1), public.add_to_list(list_id, 2, 'Start here') from made;
select public.order_list(list_id, array[2, 1]) from made;
select t.ok((select l ->> 'name' = 'Rainy days' and l -> 'items' -> 0 -> 'title' ->> 'name' = 'Breaking Bad' and l -> 'items' -> 0 ->> 'note' = 'Start here'
  from json_array_elements(public.my_lists()) l), 'a list keeps its order and notes');
select t.refused($$select public.save_list('  ')$$, 'a list needs a name');
select public.set_my_services('IN', array[8, 119, 8]);
select public.set_my_services('US', array[8]);
select t.ok(public.my_services() ->> 'country' = 'US' and public.my_services() -> 'services' ->> 'IN' = '[8, 119]', 'services are kept for each country');
select t.refused($$select public.set_my_services('India', array[8])$$, 'a made-up country is refused');
select t.refused('select * from public.title_providers', 'where-to-watch data is only for the server');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok((select count(*) = 0 from public.lists) and (select count(*) = 0 from public.list_items) and (select count(*) = 0 from public.tags)
  and (select count(*) = 0 from public.viewing_tags) and (select count(*) = 0 from public.user_services), 'B, a friend of A, cannot read A''s lists, tags or services');
select t.ok(public.my_lists()::text = '[]' and public.my_diary()::text = '[]', 'B''s lists and diary do not include A''s');
select t.refused('select public.add_to_list(list_id, 1) from made', 'B cannot add to A''s list');
select t.refused('select public.order_list(list_id, array[1, 2]) from made', 'B cannot reorder A''s list');
select t.refused('select public.save_list(''Mine'', '''', list_id) from made', 'B cannot rename A''s list');
select t.refused('delete from public.lists', 'B cannot delete A''s lists');
select t.refused('delete from public.list_items', 'B cannot remove titles from A''s list');
select t.refused($$update public.list_items set note = 'x'$$, 'B cannot edit notes in A''s list');
select t.refused('insert into public.list_items (list_id, title_id, position) select list_id, 1, 9 from made', 'list items cannot be written directly');
select t.refused('select public.delete_viewings(array(select generate_series(1, 200)))', 'B cannot delete A''s episodes');
select public.set_viewing_tags(array(select generate_series(1, 200)), array['mine']);
select t.ok(public.my_tags()::text = '[]', 'B cannot tag A''s diary');
select t.refused($$insert into public.user_services (country, service_id) values ('IN', 8)$$, 'services cannot be written directly');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok(json_array_length(public.my_diary(0, 'weekend')) = 2, 'A''s tags are untouched');
select t.sign_in('00000000-0000-0000-0000-0000000000f1');
select t.refused($$select public.log_episodes(2, '[{"season":1,"episode":1}]')$$, 'no saves before the age check (episodes)');
select t.refused($$select public.save_list('x')$$, 'no saves before the age check (lists)');
select t.refused($$select public.restore_viewings('[{"title":1}]')$$, 'no saves before the age check (undo)');
select t.refused($$select public.set_my_services('IN', array[8])$$, 'no saves before the age check (services)');
reset role;

-- M3A: recommendations, notifications, blocking. A and B are friends, C is a stranger.
create function t.n(j json) returns integer language sql as $$ select json_array_length(j) $$;
grant execute on function t.n(json) to authenticated;
set role anon;
select t.sign_in(null);
select t.refused('select * from public.' || x, 'signed out: cannot read ' || x) from unnest(array['recommendations', 'notifications', 'blocks']) x;
select t.refused('select public.' || x, 'signed out: cannot call ' || x)
  from unnest(array['my_recommendations()', 'my_notifications()', 'my_blocks()', 'person_page(''asha'')']) x;
reset role;
delete from public.library_entries; delete from public.viewings;
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok((select n ->> 'kind' = 'friend_accepted' and n -> 'actor' ->> 'username' = 'bilal' from json_array_elements(public.my_notifications()) n), 'A is told that B accepted');
select t.refused('select * from public.' || x, 'cannot read directly: ' || x) from unnest(array['recommendations', 'notifications', 'blocks']) x;
select t.ok((public.send_recommendation(1, array['00000000-0000-0000-0000-00000000000b']::uuid[], ' Watch it ', array['story'])) ->> 'sent' = '1', 'A recommends a title to B');
select t.ok((public.send_recommendation(1, array['00000000-0000-0000-0000-00000000000b']::uuid[])) ->> 'skipped' = '1', 'the same title is not sent twice while unanswered');
select t.refused($$select public.send_recommendation(1, array['00000000-0000-0000-0000-00000000000c']::uuid[])$$, 'A cannot recommend to a stranger');
select t.refused($$select public.send_recommendation(2, array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c']::uuid[])$$, 'one stranger in the list stops all of them');
select t.refused($$select public.send_recommendation(2, array['00000000-0000-0000-0000-00000000000b']::uuid[], '', array['made_up'])$$, 'unknown reasons are refused');
select t.refused($$select public.send_recommendation(2, array['00000000-0000-0000-0000-00000000000b']::uuid[], repeat('x', 201))$$, 'a note over 200 characters is refused');
select t.ok(t.n(public.my_recommendations()) = 0, 'A does not have it in their own inbox');
select t.sign_in('00000000-0000-0000-0000-00000000000c');
select t.ok(t.n(public.my_recommendations()) = 0 and t.n(public.my_notifications()) = 0, 'C sees none of it');
select t.refused('select public.answer_recommendation(1, ''dismiss'')', 'C cannot answer for B');
select t.ok((select g ->> 'state' = 'none' and g ->> 'bio' is null and g ->> 'joinedAt' is null from public.person_page('bilal') g), 'a stranger sees only name, username and photo');
select t.refused($$select public.send_recommendation(1, array['00000000-0000-0000-0000-00000000000a']::uuid[])$$, 'a stranger cannot recommend');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.refused($$select public.person_page('chitra')$$, '"only me" people have no page');
select t.ok((select r ->> 'status' = 'inbox' and r ->> 'note' = 'Watch it' and r -> 'sender' ->> 'username' = 'asha' from json_array_elements(public.my_recommendations()) r), 'B gets it with the note');
select t.ok((select count(*) = 1 from json_array_elements(public.my_notifications()) n where n ->> 'kind' = 'recommendation' and n ->> 'readAt' is null), 'B gets a notification');
select public.read_recommendations(1);
select t.ok((select count(*) = 0 from json_array_elements(public.my_notifications()) n where n ->> 'kind' = 'recommendation' and n ->> 'readAt' is null), 'opening it marks the notification read');
select public.answer_recommendation(1, 'dismiss');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok((select (g -> 'sent' -> 0 ->> 'watched') = 'false' and g::text not like '%dismiss%' from public.person_page('bilal') g)
  and not exists (select 1 from json_array_elements(public.my_notifications()) n where n ->> 'kind' like 'recommendation%'), 'A is never told it was dismissed');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select public.answer_recommendation(1, 'restore');
select t.refused('select public.answer_recommendation(1, ''watched'')', 'cannot claim to have watched it without a viewing');
select public.set_library(1, true);
select t.ok((select r ->> 'status' = 'accepted' from json_array_elements(public.my_recommendations()) r), 'adding it to the watchlist anywhere accepts it');
truncate receipt; insert into receipt select public.log_viewing(1, current_date);
select t.ok((select r ->> 'status' = 'watched' from json_array_elements(public.my_recommendations()) r), 'watching it anywhere answers it');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 1 from json_array_elements(public.my_notifications()) n where n ->> 'kind' = 'recommendation_watched'), 'A is told that B watched it');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select public.undo_viewing(r) from receipt;
select t.ok((select r ->> 'status' = 'accepted' from json_array_elements(public.my_recommendations()) r), 'undo puts the recommendation back');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 0 from json_array_elements(public.my_notifications()) n where n ->> 'kind' = 'recommendation_watched'), 'undo takes the message back too');
select public.log_episodes(2, '[{"season":4,"episode":1}]');
select public.block_person('00000000-0000-0000-0000-00000000000b');
select t.ok(not exists (select 1 from public.my_people()) and public.my_blocks() -> 0 -> 'person' ->> 'username' = 'bilal', 'blocking ends the friendship and lists the person');
select t.ok((select count(*) = 0 from public.search_people('bilal')), 'A no longer finds B');
select t.refused($$select public.person_page('bilal')$$, 'A cannot open B''s page');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok(t.n(public.my_blocks()) = 0 and (select count(*) = 0 from public.search_people('asha')), 'B cannot find A, and is not told why');
select t.refused($$select public.person_page('asha')$$, 'B cannot open A''s page');
select t.refused($$select public.request_connection('00000000-0000-0000-0000-00000000000a')$$, 'B cannot send A a request');
select t.refused($$select public.send_recommendation(2, array['00000000-0000-0000-0000-00000000000a']::uuid[])$$, 'B cannot recommend to A');
select t.ok(t.n(public.my_recommendations()) = 0, 'recommendations between them are hidden');
select public.unblock_person('00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 0 from public.search_people('asha')), 'B cannot undo A''s block');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select public.unblock_person('00000000-0000-0000-0000-00000000000b');
select t.ok((select state = 'none' from public.search_people('bilal')), 'unblocking does not bring the friendship back');
select public.request_connection('00000000-0000-0000-0000-00000000000b');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok((select count(*) = 1 from json_array_elements(public.my_notifications()) n where n ->> 'kind' = 'friend_request'), 'B is told about a new request');
select public.remove_connection('00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 0 from json_array_elements(public.my_notifications()) n where n ->> 'kind' = 'friend_request'), 'declining clears the notification');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 0 from json_array_elements(public.my_notifications()) n where n ->> 'kind' like 'friend%'), 'A is not told about the decline');
do $$ begin for i in 1..28 loop perform public.request_connection('00000000-0000-0000-0000-00000000000b'); perform public.remove_connection('00000000-0000-0000-0000-00000000000b'); end loop; end $$;
do $$ begin perform public.request_connection('00000000-0000-0000-0000-00000000000b'); perform t.ok(false, 'request limit'); exception when sqlstate 'P0429' then perform t.ok(true, 'cancelling requests does not reset the hourly limit'); end $$;
select t.sign_in('00000000-0000-0000-0000-0000000000f1');
select t.refused($$select public.block_person('00000000-0000-0000-0000-00000000000b')$$, 'nothing works before the age check (block)');
select t.refused($$select public.person_page('bilal')$$, 'nothing works before the age check (pages)');
reset role;

-- M3B: opinions and shared lists. A is friends with B and G. B and G are strangers. C is a stranger to all.
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a9');
update public.profiles set name = 'Gita', username = 'gita', adult_confirmed_at = now(), onboarding_step = 'done' where id = '00000000-0000-0000-0000-0000000000a9';
delete from public.connections; delete from public.ratings; delete from public.notifications; delete from private.actions; delete from public.lists;
insert into public.connections (requester, addressee, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a9', 'accepted');
delete from public.notifications;
set role anon;
select t.sign_in(null);
select t.refused('select * from public.' || x, 'signed out: cannot read ' || x) from unnest(array['likes', 'comments']) x;
select t.refused('select public.' || x, 'signed out: cannot call ' || x) from unnest(array['title_opinions(1)', 'shared_list(1)', 'review_page(''asha'', 1)']) x;
reset role;
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select public.save_rating(1, 'must_watch', 5, 'Loved it', true, 'friends');
select public.save_rating(2, 'skip', 1, 'Secret', false, 'only_me');
update made set list_id = public.save_list('Private one');
select public.add_to_list(list_id, 1, 'My note') from made;
select t.refused($$insert into public.likes (author, title_id, person) values (auth.uid(), 1, auth.uid())$$, 'likes cannot be written directly');
select t.refused('select * from public.comments', 'comments cannot be read directly');
select t.refused('select public.like_review(auth.uid(), 1, true)', 'you cannot like your own review');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok((select t.n(o -> 'friends') = 1 and o -> 'friends' -> 0 -> 'review' ->> 'review' = 'Loved it' and (o -> 'friends' -> 0 -> 'review' ->> 'hasSpoiler')::boolean from public.title_opinions(1) o), 'a friend sees a shared review, marked as a spoiler');
select t.ok(t.n(public.title_opinions(2) -> 'friends') = 0, 'a friend does not see an "Only me" review');
select t.refused($$select public.review_page('asha', 2)$$, 'or open it');
select t.refused($$select public.like_review('00000000-0000-0000-0000-00000000000a', 2, true)$$, 'or like it');
select t.refused($$select public.add_comment('00000000-0000-0000-0000-00000000000a', 2, 'hi')$$, 'or comment on it');
select t.ok((select count(*) = 0 from public.ratings) and (select count(*) = 0 from public.lists), 'friends'' ratings and lists still cannot be read directly');
select t.ok((select t.n(s -> 'reviews') = 1 and t.n(s -> 'lists') = 0 and s::text not like '%Secret%' from public.friend_shares('00000000-0000-0000-0000-00000000000a') s), 'a friend''s page shows only what is shared');
select t.refused('select public.shared_list(list_id) from made', 'an "Only me" list cannot be opened');
select public.like_review('00000000-0000-0000-0000-00000000000a', 1, true), public.like_review('00000000-0000-0000-0000-00000000000a', 1, true);
select public.add_comment('00000000-0000-0000-0000-00000000000a', 1, ' Same! ');
select t.refused($$select public.add_comment('00000000-0000-0000-0000-00000000000a', 1, '   ')$$, 'an empty comment is refused');
select t.refused($$select public.add_comment('00000000-0000-0000-0000-00000000000a', 1, repeat('x', 301))$$, 'a comment over 300 characters is refused');
select t.sign_in('00000000-0000-0000-0000-00000000000c');
select t.ok(t.n(public.title_opinions(1) -> 'friends') = 0 and t.n(public.friend_shares('00000000-0000-0000-0000-00000000000a') -> 'reviews') = 0, 'a stranger sees no reviews');
select t.refused($$select public.review_page('asha', 1)$$, 'a stranger cannot open one');
select t.refused($$select public.add_comment('00000000-0000-0000-0000-00000000000a', 1, 'hi')$$, 'a stranger cannot comment');
select t.refused($$select public.like_review('00000000-0000-0000-0000-00000000000a', 1, true)$$, 'a stranger cannot like');
select t.refused('select public.delete_comment(1)', 'a stranger cannot delete a comment');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok((select (o -> 'mine' ->> 'likes')::int = 1 and (o -> 'mine' ->> 'comments')::int = 1 from public.title_opinions(1) o), 'A sees one like and one comment');
select t.ok((select string_agg(n ->> 'kind', ',' order by n ->> 'kind') = 'review_commented,review_liked' and min(n ->> 'author') = 'asha' from json_array_elements(public.my_notifications()) n), 'A is told once about each');
select public.add_comment('00000000-0000-0000-0000-00000000000a', 1, 'Right?');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok((select n ->> 'kind' = 'review_replied' and n ->> 'author' = 'asha' from json_array_elements(public.my_notifications()) n), 'B is told that A answered');
select t.sign_in('00000000-0000-0000-0000-0000000000a9');
select t.ok((select t.n(r -> 'comments') = 2 and not (r -> 'comments' -> 0 ->> 'canDelete')::boolean and r ->> 'visibility' is null from public.review_page('asha', 1) r), 'another friend of A sees the comments but cannot delete them');
select t.refused('select public.delete_comment(1)', 'and is refused when trying');
select public.block_person('00000000-0000-0000-0000-00000000000b');
select t.ok((select t.n(r -> 'comments') = 1 and t.n(r -> 'likedBy') = 0 and (r -> 'review' ->> 'comments')::int = 1 from public.review_page('asha', 1) r), 'someone you blocked disappears from reviews');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select public.like_review('00000000-0000-0000-0000-00000000000a', 1, false);
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 0 from json_array_elements(public.my_notifications()) n where n ->> 'kind' = 'review_liked'), 'taking a like back removes its notification');
select public.delete_comment(1);
select t.ok((select t.n(r -> 'comments') = 1 from public.review_page('asha', 1) r) and (select count(*) = 0 from json_array_elements(public.my_notifications()) n where n ->> 'kind' = 'review_commented'), 'A can delete a comment on their own review');
select public.save_list('Shared one', '', list_id, 'friends') from made;
select public.save_list('Renamed', '', list_id) from made;
select t.ok(public.my_lists() -> 0 ->> 'visibility' = 'friends', 'renaming a list keeps who can see it');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok((select l ->> 'name' = 'Renamed' and l -> 'items' -> 0 ->> 'note' = 'My note' and l -> 'owner' ->> 'username' = 'asha' from made, public.shared_list(list_id) l), 'a friend can open a shared list');
select t.ok((select (s -> 'lists' -> 0 ->> 'count')::int = 1 from public.friend_shares('00000000-0000-0000-0000-00000000000a') s), 'and sees it on the page');
select t.refused('select public.add_to_list(list_id, 2) from made', 'but cannot add to it');
select t.refused('select public.save_list(''Mine'', '''', list_id, ''only_me'') from made', 'or change it');
select public.add_comment('00000000-0000-0000-0000-00000000000a', 1, 'Back');
select public.remove_connection('00000000-0000-0000-0000-00000000000a');
select t.refused('select public.shared_list(list_id) from made', 'ending the friendship ends access to the list');
select t.refused($$select public.review_page('asha', 1)$$, 'and to the review');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok((select t.n(r -> 'comments') = 1 from public.review_page('asha', 1) r), 'and hides what they wrote');
select t.sign_in('00000000-0000-0000-0000-0000000000f1');
select t.refused($$select public.add_comment('00000000-0000-0000-0000-0000000000f1', 1, 'x')$$, 'nothing works before the age check (comments)');
select t.refused($$select public.like_review('00000000-0000-0000-0000-00000000000a', 1, true)$$, 'nothing works before the age check (likes)');
reset role;

-- M4: groups. A owns the group. B joins by link and G by invitation, and both are friends of A. C is a stranger.
delete from public.connections; delete from public.blocks; delete from public.ratings; delete from public.viewings; delete from public.notifications; delete from private.actions;
insert into public.connections (requester, addressee, status) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'accepted'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a9', 'accepted');
delete from public.notifications;
create temp table grp (id bigint, code text, old_code text); grant all on grp to authenticated; insert into grp default values;
create function t.kinds(g bigint) returns text language sql as $$
  select coalesce(string_agg(e ->> 'kind' || ':' || (e -> 'person' ->> 'username'), ',' order by e ->> 'kind', e -> 'person' ->> 'username'), '') from json_array_elements(public.group_page(g) -> 'activity') e $$;
grant execute on function t.kinds(bigint) to authenticated;
set role anon;
select t.sign_in(null);
select t.refused('select * from public.' || x, 'signed out: cannot read ' || x)
  from unnest(array['groups', 'group_members', 'group_links', 'group_invites', 'group_bans', 'group_titles', 'group_posts']) x;
select t.refused('select public.' || x, 'signed out: cannot call ' || x) from unnest(array['my_groups()', 'group_page(1)', 'group_preview(''x'')', 'group_highlights()']) x;
reset role;
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.refused($$select public.save_group('  ')$$, 'a group needs a name');
select t.refused($$select public.save_group('x', '', 'popcorn', '00000000-0000-0000-0000-00000000000b/x.jpg')$$, 'someone else''s photo is refused');
update grp set id = public.save_group(' Movie Night ', 'Fridays');
update grp set code = public.group_page(id) ->> 'code';
select t.ok((select char_length(code) = 32 from grp), 'a new group has a long random link');
select t.refused('select * from public.' || x, 'members cannot read directly: ' || x)
  from unnest(array['groups', 'group_members', 'group_links', 'group_titles']) x;
select public.log_viewing(2, current_date);
select t.ok(public.add_to_group(id, 2) and not public.add_to_group(id, 2), 'a title is shared once') from grp;
select t.ok(t.kinds(id) = 'added:asha,created:asha', 'what A watched before sharing stays private') from grp;
-- strangers
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.refused('select public.group_page(id) from grp', 'a friend who is not a member cannot open the group');
select t.refused('select public.add_to_group(id, 1) from grp', 'or add titles');
select t.refused('select public.invite_to_group(id, array[''00000000-0000-0000-0000-00000000000a'']::uuid[]) from grp', 'or invite');
select t.ok(public.group_preview('wrong') is null, 'a wrong link shows nothing');
select t.ok((select g -> 'group' ->> 'name' = 'Movie Night' and g -> 'owner' ->> 'username' = 'asha' and not (g ->> 'member')::boolean and g::text not like '%Breaking%'
  from grp, public.group_preview(code) g), 'the right link shows only the name, picture, owner and size');
select public.join_group(code) from grp; select public.join_group(code) from grp;
select t.ok((select json_array_length(public.group_page(id) -> 'members') = 2 from grp), 'B joins once');
select public.log_viewing(2, current_date - 3, 'home', 'must_watch', 5, '', false, 'only_me');
select t.ok(t.kinds(id) = 'added:asha,created:asha,joined:bilal,rated:bilal,watched:bilal', 'B sees their own private verdict') from grp;
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok(t.kinds(id) = 'added:asha,created:asha,joined:bilal,watched:bilal', 'A sees that B watched it, but not the "Only me" verdict') from grp;
select t.ok((select n ->> 'kind' = 'group_joined' and n -> 'group' ->> 'name' = 'Movie Night' from json_array_elements(public.my_notifications()) n), 'the owner is told who joined');
select t.ok((select public.invite_to_group(id, array['00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-00000000000b']::uuid[]) = 1 from grp), 'inviting skips members');
select t.refused('select public.invite_to_group(id, array[''00000000-0000-0000-0000-00000000000c'']::uuid[]) from grp', 'a stranger cannot be invited');
select t.sign_in('00000000-0000-0000-0000-0000000000a9');
select t.refused('select public.group_page(id) from grp', 'an invited person cannot look inside yet');
select t.ok(public.my_groups() -> 'invites' -> 0 -> 'by' ->> 'username' = 'asha', 'G sees who invited them');
select public.answer_group_invite(id, true) from grp;
select t.refused('select public.answer_group_invite(id, true) from grp', 'an invitation works once');
select public.add_to_group(id, 1) from grp;
select public.save_rating(1, 'worth_it', 4, '', false, 'friends');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok(t.kinds(id) like '%rated:gita%', 'a friend in the group sees a "Friends" verdict') from grp;
select t.ok((select n ->> 'kind' = 'group_titles' and (n ->> 'amount')::int = 1 from json_array_elements(public.my_notifications()) n where n ->> 'kind' = 'group_titles'), 'members are told about a new title');
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok(t.kinds(id) not like '%rated:gita%' and t.kinds(id) like '%added:gita%', 'a member who is not a friend does not see the verdict') from grp;
select t.refused('select public.remove_from_group(id, 1) from grp', 'B cannot remove what G added');
select t.refused('select public.save_group(''Mine'', '''', ''popcorn'', null, id) from grp', 'a member cannot edit the group');
select t.refused('select public.set_group_link(id, ''new'') from grp', 'or change the link');
select t.refused('select public.remove_group_member(id, ''00000000-0000-0000-0000-0000000000a9'') from grp', 'or remove someone');
select t.refused('select public.transfer_group(id, ''00000000-0000-0000-0000-00000000000b'') from grp', 'or take over');
select t.refused('select public.delete_group(id, ''Movie Night'') from grp', 'or delete it');
select public.recommend_to_group(id, 1, 'So good', array['story']) from grp;
select t.ok(t.kinds(id) like '%recommended:bilal%', 'B recommends a title to the group') from grp;
select public.block_person('00000000-0000-0000-0000-0000000000a9');
select t.ok(t.kinds(id) not like '%gita%' and (select e -> 'addedBy' is null or e ->> 'addedBy' is null from json_array_elements(public.group_page(id) -> 'titles') e where e -> 'title' ->> 'name' = 'Inception'), 'someone you blocked disappears from the group''s activity') from grp;
select t.sign_in('00000000-0000-0000-0000-0000000000a9');
select t.ok(t.kinds(id) not like '%bilal%', 'and does not see yours') from grp;
select t.ok((select json_array_length(h -> 'activity') > 0 and json_array_length(h -> 'picks') = 1 and h::text not like '%bilal%' from public.group_highlights() h), 'Home and Discover follow the same rules');
select t.refused('select public.remove_from_group(id, 2) from grp', 'G cannot remove what A added');
select public.leave_group(id) from grp;
select t.refused('select public.group_page(id) from grp', 'after leaving, G cannot open the group');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.ok((select json_array_length(public.group_page(id) -> 'titles') = 2 and t.kinds(id) not like '%watched:gita%' and t.kinds(id) like '%added:gita%' from grp), 'what G shared stays, what G watched does not');
select t.refused('select public.leave_group(id) from grp', 'the owner cannot leave without handing over');
update grp set old_code = code; select public.set_group_link(id, 'new') from grp; update grp set code = public.group_page(id) ->> 'code';
select public.remove_group_member(id, '00000000-0000-0000-0000-00000000000b') from grp;
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.refused('select public.group_page(id) from grp', 'a removed member loses access at once');
select t.ok(public.group_preview(code) is null and public.group_preview(old_code) is null, 'neither the new link nor the old one works for them') from grp;
select t.refused('select public.join_group(code) from grp', 'they cannot join again');
select t.sign_in('00000000-0000-0000-0000-0000000000a9');
select t.refused('select public.join_group(old_code) from grp', 'the old link stopped working for everyone');
select public.join_group(code) from grp;
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select public.invite_to_group(id, array['00000000-0000-0000-0000-00000000000b']::uuid[]) from grp;
select public.set_group_link(id, 'off') from grp;
select t.ok(public.group_page(id) ->> 'code' is null, 'the link can be turned off') from grp;
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select public.answer_group_invite(id, true) from grp;
select t.ok(json_array_length(public.group_page(id) -> 'members') = 3, 'the owner can invite a removed person back') from grp;
select t.sign_in('00000000-0000-0000-0000-00000000000c');
select t.refused('select public.join_group(code) from grp', 'a link that is off does not work');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select public.transfer_group(id, '00000000-0000-0000-0000-00000000000b') from grp;
select t.ok(public.group_page(id) ->> 'role' = 'member', 'after handing over, A is a member') from grp;
select t.refused('select public.transfer_group(id, ''00000000-0000-0000-0000-00000000000a'') from grp', 'and cannot take it back');
reset role;
select t.ok((select count(*) = 1 from public.group_members, grp where group_id = grp.id and role = 'owner'), 'there is exactly one owner');
select t.refused('update public.group_members set role = ''owner''', 'the database refuses a second owner');
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a8');
update public.profiles set name = 'Omar', username = 'omar', adult_confirmed_at = now(), onboarding_step = 'done' where id = '00000000-0000-0000-0000-0000000000a8';
update public.group_members set role = 'member' where user_id = '00000000-0000-0000-0000-00000000000b';
insert into public.group_members (group_id, user_id, role) select id, '00000000-0000-0000-0000-0000000000a8', 'owner' from grp;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000a8';
select t.ok((select user_id = '00000000-0000-0000-0000-00000000000a' from public.group_members, grp where group_id = grp.id and role = 'owner'), 'when the owner''s account goes, the longest-standing member takes over');
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select t.refused('select public.delete_group(id, ''Wrong'') from grp', 'deleting needs the exact name');
select public.delete_group(id, 'movie night') from grp;
select t.sign_in('00000000-0000-0000-0000-00000000000b');
select t.ok(json_array_length(public.my_groups() -> 'groups') = 0 and not exists (select 1 from json_array_elements(public.my_notifications()) n where n ->> 'kind' like 'group%'), 'a deleted group is gone for everyone');
do $$ begin for i in 1..27 loop perform public.group_preview('guess' || i); end loop; perform public.group_preview('x'); perform public.group_preview('x'); perform t.ok(false, 'guess limit');
  exception when sqlstate 'P0429' then perform t.ok(true, 'guessing links is slowed down'); end $$;
select t.sign_in('00000000-0000-0000-0000-0000000000f1');
select t.refused($$select public.save_group('x')$$, 'nothing works before the age check (groups)');
select t.sign_in('00000000-0000-0000-0000-00000000000a');
select public.save_group('Alone');
reset role;

-- M5. Esha is a friend of Farid, Gita is a stranger, Harsh runs the app.
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000005' || x)::uuid, x || '@example.com' from unnest(array['e1', 'e2', 'e3', 'e4']) x;
update public.profiles set adult_confirmed_at = now(), name = initcap(v.u), username = v.u, onboarding_step = 'done'
  from (values ('e1', 'esha.m5'), ('e2', 'farid.m5'), ('e3', 'gita.m5'), ('e4', 'harsh.m5')) v (x, u) where id = ('00000000-0000-0000-0000-0000000005' || v.x)::uuid;
insert into public.connections (requester, addressee, status) values ('00000000-0000-0000-0000-0000000005e1', '00000000-0000-0000-0000-0000000005e2', 'accepted');
insert into private.admins values ('00000000-0000-0000-0000-0000000005e4');
delete from public.notifications;
create temp table m5 (k text primary key, v bigint); grant all on m5 to authenticated;

set role anon;
select t.sign_in(null);
select t.refused('select public.' || f, 'signed out: cannot call ' || f) from unnest(array['my_reports()', 'my_status()', 'admin_inbox()',
  'export_my_data()', 'check_recent_login()', 'send_report(''person'', ''x'', ''spam'')', 'send_feedback(''idea'', ''x'')', 'my_groups()', 'my_notifications()']) f;
reset role;
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-0000000005e2');
select t.refused('select * from public.' || x, 'cannot read ' || x || ' directly') from unnest(array['reports', 'feedback']) x;
select t.refused('select * from private.' || x, 'cannot read private ' || x) from unnest(array['admins', 'suspensions', 'blocked_words']) x;
select t.refused('insert into private.admins values (auth.uid())', 'nobody can make themselves the owner');
select t.refused('select private.my_groups()', 'the unchecked version cannot be called');
select t.refused('select public.' || f, 'not the owner: refused ' || f) from unnest(array['admin_inbox()', 'admin_decide(1, ''suspend'')',
  'admin_unsuspend(auth.uid())', 'admin_feedback_done(1, true)']) f;

-- Word filter
select public.save_rating(1, 'worth_it', 4, 'A lovely night out', false, 'friends');
select t.fails($$select public.save_rating(1, 'skip', null, 'what a f4gg' || '0t film', false, 'friends')$$, 'P0422', 'a slur in a shared review is stopped, disguised or not');
select public.save_rating(1, 'skip', null, 'f' || 'aggot', false, 'only_me');
select t.fails($$update public.profiles set bio = 'f' || 'aggot'$$, 'P0422', 'and in a bio');
select t.fails($$select public.save_group('F' || 'aggot')$$, 'P0422', 'and in a group name');
select t.fails($$select public.add_comment(auth.uid(), 1, 'f' || 'aggot')$$, 'P0422', 'and in a comment');
select public.save_note(1, 'f' || 'aggot');
select t.ok(true, 'private notes and "Only me" reviews are not checked');
insert into m5 values ('list', public.save_list('F' || 'aggot'));
select t.fails($$select public.save_list('F' || 'aggot', '', v, 'friends') from m5 where k = 'list'$$, 'P0422', 'a private list is checked when it is shared');
select public.save_list('Rainy days', 'For slow evenings', v, 'friends') from m5 where k = 'list';
select public.add_to_list(v, 1, 'Start here') from m5 where k = 'list';
select t.fails($$update public.list_items set note = 'f' || 'aggot'$$, 'P0422', 'and notes in a shared list');
select public.save_rating(1, 'worth_it', 4, 'Scunthorpe and Dicky Bird approve', false, 'friends');
select t.ok(true, 'ordinary words that contain one are fine');

-- Usernames and settings
select t.ok(not public.username_available('kya.dekhu') and not public.username_available('ad.min'), 'names that look official are not available');
select t.refused($$update public.profiles set username = 'official'$$, 'and cannot be taken directly');
select t.refused($$update public.profiles set muted = array['everything']$$, 'only known settings can be saved');
select t.sign_in('00000000-0000-0000-0000-0000000005e1');
update public.profiles set muted = array['reviews'];
select public.save_rating(1, 'must_watch', 5, 'Go see it', false, 'friends');
select t.sign_in('00000000-0000-0000-0000-0000000005e2');
select public.like_review('00000000-0000-0000-0000-0000000005e1', 1, true);
select public.add_comment('00000000-0000-0000-0000-0000000005e1', 1, 'Rude remark');
insert into m5 select 'comment', (public.review_page('esha.m5', 1) -> 'comments' -> 0 ->> 'id')::bigint;
select public.send_recommendation(2, array['00000000-0000-0000-0000-0000000005e1']::uuid[], 'Rude note');
select t.sign_in('00000000-0000-0000-0000-0000000005e1');
select t.ok((select array_agg(n ->> 'kind') = array['recommendation'] from json_array_elements(public.my_notifications()) n), 'muted topics send nothing, the others still do');
insert into m5 select 'rec', (public.my_recommendations() -> 0 ->> 'id')::bigint;

-- Reports
select public.send_report('person', '00000000-0000-0000-0000-0000000005e2', 'fake', 'Not a real person');
select public.send_report('review', '00000000-0000-0000-0000-0000000005e2', 'spam', '', 1);
select public.send_report('comment', (select v::text from m5 where k = 'comment'), 'harassment');
select public.send_report('comment', (select v::text from m5 where k = 'comment'), 'harassment');
select public.send_report('recommendation', (select v::text from m5 where k = 'rec'), 'inappropriate');
select public.send_report('list', (select v::text from m5 where k = 'list'), 'other');
select t.ok(json_array_length(public.my_reports()) = 5, 'five things reported, and reporting one twice keeps one');
select t.ok(not exists (select 1 from json_array_elements(public.my_reports()) r where r ->> 'outcome' is not null or r ->> 'snapshot' is not null), 'the sender does not see decisions');
select t.refused($$select public.send_report('person', auth.uid()::text, 'spam')$$, 'cannot report yourself');
select t.refused($$select public.send_report('person', '00000000-0000-0000-0000-0000000005e3', 'rude')$$, 'the reason must be one of the five');
select t.refused($$select public.send_report('group', '999999', 'spam')$$, 'cannot report a group you are not in');
select t.sign_in('00000000-0000-0000-0000-0000000005e3');
select t.refused($$select public.send_report('review', '00000000-0000-0000-0000-0000000005e2', 'spam', '', 1)$$, 'a stranger cannot report, or test for, a review they cannot see');
select t.refused($$select public.send_report('comment', (select v::text from m5 where k = 'comment'), 'spam')$$, 'or a comment');
select t.refused($$select public.send_report('recommendation', (select v::text from m5 where k = 'rec'), 'spam')$$, 'or a recommendation');
select t.refused($$select public.send_report('list', (select v::text from m5 where k = 'list'), 'spam')$$, 'or a list');
select t.ok(json_array_length(public.my_reports()) = 0, 'reports are visible only to who sent them');
select public.block_person('00000000-0000-0000-0000-0000000005e2');
select public.send_report('person', '00000000-0000-0000-0000-0000000005e2', 'spam');
select t.ok(json_array_length(public.my_reports()) = 1, 'someone you blocked can still be reported');
select t.sign_in('00000000-0000-0000-0000-0000000005e2');
select t.refused($$select public.send_report('person', '00000000-0000-0000-0000-0000000005e3', 'spam')$$, 'someone who blocked you looks as if they were not there');
insert into m5 values ('group', public.save_group('Night owls', 'Late films'));
select t.sign_in('00000000-0000-0000-0000-0000000005e3');
select public.unblock_person('00000000-0000-0000-0000-0000000005e2');
select t.sign_in('00000000-0000-0000-0000-0000000005e1');
do $$ begin for i in 1..30 loop perform public.send_report('person', '00000000-0000-0000-0000-0000000005e3', 'spam'); end loop; perform t.ok(false, 'report limit');
  exception when sqlstate 'P0429' then perform t.ok(true, 'only so many reports a day'); end $$;
reset role;
insert into public.group_members (group_id, user_id) select v, '00000000-0000-0000-0000-0000000005e3' from m5 where k = 'group';
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-0000000005e2');
select public.recommend_to_group(v, 2, 'Rude post') from m5 where k = 'group';
select t.sign_in('00000000-0000-0000-0000-0000000005e3');
select public.send_report('group', (select v::text from m5 where k = 'group'), 'spam');
select public.send_report('group_post', (select e ->> 'post' from m5, json_array_elements(public.group_page(v) -> 'activity') e where k = 'group' and e ->> 'kind' = 'recommended'), 'spam');
select public.send_feedback('idea', 'Add a calendar', '1.0.0');
select t.refused($$select public.send_feedback('idea', '  ')$$, 'empty feedback is refused');
select t.ok((public.my_status() ->> 'admin')::boolean = false and (public.my_status() ->> 'waiting')::integer = 0, 'others are not told how much is waiting');

-- The owner decides
select t.sign_in('00000000-0000-0000-0000-0000000005e4');
select t.ok((public.my_status() ->> 'admin')::boolean and (public.my_status() ->> 'waiting')::integer = 9, 'the owner sees how much is waiting');
create temp table inbox as select (r ->> 'id')::bigint as id, r ->> 'kind' as kind, r as r from json_array_elements(public.admin_inbox() -> 'reports') r;
select t.ok((select r -> 'snapshot' ->> 'text' = 'Rude remark' and r -> 'snapshot' ->> 'about' = 'Inception' from inbox where kind = 'comment'), 'each report keeps a copy of what was said');
select t.ok((select count(*) = 0 from public.notes) and (select count(*) = 0 from public.viewings) and (select count(*) = 0 from public.ratings), 'the owner still cannot open anyone''s diary, notes or verdicts');
select public.admin_decide(id, 'nothing') from inbox where kind = 'list';
select t.refused($$select public.admin_decide(id, 'nothing') from inbox where kind = 'list'$$, 'a closed report cannot be decided again');
select t.refused($$select public.admin_decide(id, 'explode') from inbox where kind = 'group'$$, 'unknown decisions are refused');
select public.admin_decide(id, 'remove') from inbox where kind in ('review', 'comment', 'recommendation', 'group', 'group_post');
select public.admin_feedback_done((public.admin_inbox() -> 'feedback' -> 0 ->> 'id')::bigint, true);
select t.sign_in('00000000-0000-0000-0000-0000000005e1');
select t.ok(json_array_length(public.review_page('esha.m5', 1) -> 'comments') = 0, 'a removed comment is gone');
select t.ok(public.my_recommendations() -> 0 ->> 'note' = '', 'a removed recommendation note is gone');
select t.ok((select r -> 'review' ->> 'review' = '' and r -> 'review' ->> 'verdict' = 'worth_it' from json_array_elements(public.friend_shares('00000000-0000-0000-0000-0000000005e2') -> 'reviews') r), 'a removed review keeps its verdict');
select t.ok(json_array_length(public.friend_shares('00000000-0000-0000-0000-0000000005e2') -> 'lists') = 1, 'a report closed with nothing changes nothing');
select t.sign_in('00000000-0000-0000-0000-0000000005e3');
select t.ok((select public.group_page(v) -> 'group' ->> 'name' = 'Group' from m5 where k = 'group'), 'a removed group name is replaced');

-- Suspension
select t.sign_in('00000000-0000-0000-0000-0000000005e4');
select public.admin_decide(id, 'suspend') from inbox where kind = 'person' and r ->> 'reason' = 'fake';
select t.ok((select json_array_length(public.admin_inbox() -> 'suspended') = 1), 'the owner sees who is suspended');
select t.sign_in('00000000-0000-0000-0000-0000000005e2');
select t.ok((public.my_status() ->> 'suspended')::boolean, 'the person is told');
select t.refused(q, 'suspended: ' || q) from unnest(array[
  $$select public.save_rating(1, 'skip')$$, $$select public.set_library(1, true)$$, $$select public.save_note(1, 'x')$$,
  $$select public.save_group('x')$$, $$select public.send_feedback('idea', 'x')$$, $$select public.request_connection('00000000-0000-0000-0000-0000000005e3')$$,
  $$select public.person_page('esha.m5')$$, $$select * from public.search_people('esha.m5')$$, $$select * from public.my_people()$$,
  $$update public.profiles set name = 'x'$$, $$insert into public.library_entries (title_id) values (2)$$,
  $$insert into storage.objects (bucket_id, name) values ('avatars', auth.uid() || '/x.jpg')$$,
  $$select public.block_person('00000000-0000-0000-0000-0000000005e1')$$]) q;
select t.ok(json_array_length(public.my_groups() -> 'groups') = 0 and json_array_length(public.my_notifications()) = 0 and json_array_length(public.my_recommendations()) = 0
  and json_array_length(public.friend_shares('00000000-0000-0000-0000-0000000005e1') -> 'reviews') = 0, 'a suspended person sees nobody else''s things');
select t.login_at(60);
select t.ok(jsonb_array_length(public.export_my_data() -> 'verdicts') = 1, 'but can still download their own data');
select t.sign_in('00000000-0000-0000-0000-0000000005e1');
select t.ok(json_array_length(public.friend_shares('00000000-0000-0000-0000-0000000005e2') -> 'reviews') = 0 and not exists (select 1 from public.my_people())
  and json_array_length(public.my_recommendations()) = 0 and json_array_length(public.my_notifications()) = 0, 'friends no longer see a suspended person');
select t.refused($$select public.person_page('farid.m5')$$, 'their page is gone');
select t.sign_in('00000000-0000-0000-0000-0000000005e3');
select t.ok(not exists (select 1 from m5, json_array_elements(public.group_page(v) -> 'activity') e where k = 'group' and e -> 'person' ->> 'id' like '%5e2'), 'and groups do not show their activity');
select t.sign_in('00000000-0000-0000-0000-0000000005e4');
select public.admin_unsuspend('00000000-0000-0000-0000-0000000005e2');
select t.sign_in('00000000-0000-0000-0000-0000000005e2');
select public.set_library(1, true);
select t.ok((select count(*) = 1 from public.my_people()), 'lifting it brings everything back');
reset role;
insert into public.reports (reporter, reported, kind, target, snapshot, reason) values ('00000000-0000-0000-0000-0000000005e1', '00000000-0000-0000-0000-0000000005e4', 'person', '{"id":"h"}', '{}', 'spam');
insert into public.reports (reporter, reported, kind, target, snapshot, reason, status, outcome, closed_at) values ('00000000-0000-0000-0000-0000000005e1', '00000000-0000-0000-0000-0000000005e2', 'person', '{"id":"old"}', '{}', 'spam', 'closed', 'nothing', now() - interval '91 days');
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-0000000005e4');
select t.refused($$select public.admin_decide((r ->> 'id')::bigint, 'suspend') from json_array_elements(public.admin_inbox() -> 'reports') r where r -> 'reported' ->> 'username' = 'harsh.m5' and r ->> 'status' = 'open'$$, 'an owner cannot be locked out');
select t.ok(public.admin_inbox() is not null, 'opening the review page tidies up');
reset role;
select t.ok(not exists (select 1 from public.reports where target ->> 'id' = 'old'), 'closed reports go after 90 days');

-- Download and delete
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-0000000005e1');
select t.login_at(3600);
select t.fails('select public.export_my_data()', 'P0401', 'an old login cannot download');
select t.fails('select public.check_recent_login()', 'P0401', 'or delete');
select set_config('request.jwt.claims', '{}', false);
select t.fails('select public.export_my_data()', 'P0401', 'and neither can one with no time');
select t.login_at(60);
select t.ok((select d -> 'profile' ->> 'email' = 'e1@example.com' and jsonb_array_length(d -> 'friends') = 1 and jsonb_array_length(d -> 'verdicts') = 1
  and jsonb_array_length(d -> 'recommendationsReceived') = 1 and d::text not like '%aggot%' from public.export_my_data() d), 'the download has your data and nobody else''s private things');
select set_config('request.jwt.claims', '', false);
reset role;
update public.groups set photo_path = '00000000-0000-0000-0000-0000000005e2/g.jpg' where id = (select v from m5 where k = 'group');
delete from auth.users where id = '00000000-0000-0000-0000-0000000005e2';
select t.ok(not exists (select 1 from public.reports where snapshot ->> 'username' = 'farid.m5' or status = 'open' and reported is null), 'reports about a deleted person keep no profile and are closed');
select t.ok((select photo_path is null from public.groups where id = (select v from m5 where k = 'group')), 'a group photo they uploaded is dropped');
select t.ok((select added_by is null from public.group_titles where group_id = (select v from m5 where k = 'group')), 'titles they shared stay, without a name');
select t.ok((select role = 'owner' from public.group_members where group_id = (select v from m5 where k = 'group') and user_id = '00000000-0000-0000-0000-0000000005e3'), 'and the group has a new owner');
-- Looks through every column of every table for what is left of the account.
do $$ declare c record; n integer; begin
  for c in select table_schema s, table_name tn, column_name cn from information_schema.columns join information_schema.tables using (table_schema, table_name)
      where table_schema in ('public', 'private') and table_type = 'BASE TABLE' and data_type in ('uuid', 'text', 'jsonb') loop
    execute format('select count(*) from %I.%I where %I::text like %L', c.s, c.tn, c.cn, '%0000000005e2%') into n;
    if n > 0 then raise exception 'FAILED: % is left in %.%', n, c.tn, c.cn; end if;
  end loop;
  perform t.ok(true, 'nothing with their id is left in any table');
end $$;

-- M6A. Anu owns the group, Bina and Dev are members, Zoya is not. Anu and Bina are friends.
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000006' || x)::uuid, x || '@example.com' from unnest(array['f1', 'f2', 'f3', 'f4']) x;
update public.profiles set adult_confirmed_at = now(), name = initcap(v.u), username = v.u || '.m6', onboarding_step = 'done'
  from (values ('f1', 'anu'), ('f2', 'bina'), ('f3', 'dev'), ('f4', 'zoya')) v (x, u) where id = ('00000000-0000-0000-0000-0000000006' || v.x)::uuid;
create temp table m6 (k text primary key, v bigint); grant all on m6 to authenticated;
create function t.v(key text) returns bigint language sql stable as $$ select v from m6 where k = key $$;
create function t.plan(n integer default 0) returns json language sql stable as $$ select public.group_plans(t.v('g')) -> n $$;
grant execute on function t.v(text), t.plan(integer) to authenticated;
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-0000000006f1');
insert into m6 values ('g', public.save_group('Friday films'));
reset role;
insert into public.group_members (group_id, user_id, joined_at) select t.v('g'), ('00000000-0000-0000-0000-0000000006' || x)::uuid, now() + interval '1 second' from unnest(array['f2', 'f3']) x;
delete from public.notifications;
set role anon;
select t.sign_in(null);
select t.refused('select public.' || f, 'signed out: cannot call ' || f) from unnest(array['group_plans(1)', 'start_plan(1, 1, ''x'', now())', 'cancel_plan(1)', 'vote_plan_option(1, true)', 'book_plan(1, true)']) f;
reset role;
set role authenticated;

select t.sign_in('00000000-0000-0000-0000-0000000006f2');
select t.refused('select * from public.' || x, 'cannot read ' || x || ' directly') from unnest(array['group_plans', 'plan_options', 'plan_votes', 'plan_answers']) x;
insert into m6 select 'p', public.start_plan(t.v('g'), 1, ' PVR Juhu ', now() + interval '2 days', 350, 'https://in.bookmyshow.com/movies/mumbai/x/ET1', 'Recliners');
insert into m6 select 'o1', (t.plan() -> 'options' -> 0 ->> 'id')::bigint;
select t.ok(t.plan() ->> 'status' = 'open' and t.plan() -> 'options' -> 0 ->> 'cinema' = 'PVR Juhu' and json_array_length(t.plan() -> 'options' -> 0 -> 'voters') = 1, 'any member can start a plan, and votes for their own show');
select t.fails(format($$select public.start_plan(t.v('g'), 1, 'X', now() + interval '1 day', 1, %L)$$, l), 'P0423', 'link refused: ' || l) from unnest(array[
  'http://in.bookmyshow.com/x', 'https://bookmyshow.com.evil.example/x', 'https://evil.example/bookmyshow.com', 'https://bookmyshow.com@evil.example', 'https://evilbookmyshow.com/', 'javascript:alert(1)', 'https://bookmyshow.com/a b']) l;
select t.fails($$select public.start_plan(t.v('g'), 1, 'F' || 'aggot hall', now() + interval '1 day')$$, 'P0422', 'the word filter covers plans');
select t.refused($$select public.start_plan(t.v('g'), 1, 'X', now() - interval '1 hour')$$, 'a show in the past is refused');
select t.refused($$select public.start_plan(t.v('g'), 1, 'X', now() + interval '1 day', -5)$$, 'a price below zero is refused');
select t.sign_in('00000000-0000-0000-0000-0000000006f3');
select t.ok((select n ->> 'kind' = 'group_plan' from json_array_elements(public.my_notifications()) n), 'the others hear about a new plan');
insert into m6 select 'o2', public.add_plan_option(t.v('p'), 'Cinepolis Andheri', now() + interval '3 days', 220, 'https://www.district.in/movies/x');
select public.vote_plan_option(t.v('o1'), true);
select t.ok(json_array_length(t.plan() -> 'options' -> 0 -> 'voters') = 2, 'a member can vote for more than one show');
select t.refused($$select public.choose_plan_option(t.v('p'), t.v('o2'))$$, 'a member who did not start it cannot choose');
select t.refused($$select public.cancel_plan(t.v('p'))$$, 'or cancel');
select t.refused($$select public.edit_plan_option(t.v('o1'), 'Mine now', now() + interval '1 day')$$, 'or change someone else''s show');
select t.refused($$select public.remove_plan_option(t.v('o1'))$$, 'or remove it');
select t.refused($$select public.answer_plan(t.v('p'), true)$$, 'nobody can answer before a show is chosen');
select t.refused($$select public.book_plan(t.v('p'), true)$$, 'or book');
select t.sign_in('00000000-0000-0000-0000-0000000006f4');
select t.refused(q, 'outsider: ' || q) from unnest(array['select public.group_plans(t.v(''g''))', 'select public.start_plan(t.v(''g''), 1, ''x'', now() + interval ''1 day'')',
  'select public.add_plan_option(t.v(''p''), ''x'', now() + interval ''1 day'')', 'select public.vote_plan_option(t.v(''o1''), true)', 'select public.edit_plan_option(t.v(''o1''), ''x'', now() + interval ''1 day'')',
  'select public.remove_plan_option(t.v(''o1''))', 'select public.choose_plan_option(t.v(''p''), t.v(''o1''))', 'select public.answer_plan(t.v(''p''), true)', 'select public.book_plan(t.v(''p''), true)',
  'select public.cancel_plan(t.v(''p''))', 'select public.send_report(''plan_option'', t.v(''o1'')::text, ''spam'')']) q;

select t.sign_in('00000000-0000-0000-0000-0000000006f2');
select public.choose_plan_option(t.v('p'), t.v('o2'));
select t.ok(t.plan() ->> 'status' = 'chosen' and json_array_length(t.plan() -> 'answers') = 1, 'the planner can choose any show');
select t.refused($$select public.add_plan_option(t.v('p'), 'Late', now() + interval '1 day')$$, 'no more shows once one is chosen');
select t.refused($$select public.vote_plan_option(t.v('o1'), true)$$, 'and no more votes');
select t.refused($$select public.remove_plan_option(t.v('o2'))$$, 'the chosen show cannot be removed');
select t.sign_in('00000000-0000-0000-0000-0000000006f1');
select public.answer_plan(t.v('p'), true);
select t.sign_in('00000000-0000-0000-0000-0000000006f3');
select public.answer_plan(t.v('p'), false);
select t.ok(json_array_length(t.plan() -> 'answers') = 3, 'everyone can answer');
select public.edit_plan_option(t.v('o2'), 'Cinepolis Andheri', (select (t.plan() -> 'options' -> 1 ->> 'startsAt')::timestamptz), 260);
select t.ok(json_array_length(t.plan() -> 'answers') = 0, 'a new price asks everyone again');
select t.sign_in('00000000-0000-0000-0000-0000000006f1');
select t.ok((select array_agg(n ->> 'kind') @> array['group_plan', 'group_plan_chosen', 'group_plan_changed'] from json_array_elements(public.my_notifications()) n), 'and tells them');
select public.book_plan(t.v('p'), true);
select t.ok(t.plan() ->> 'status' = 'booked' and t.plan() -> 'bookedBy' ->> 'username' = 'anu.m6', 'any member can say it is booked');
select t.sign_in('00000000-0000-0000-0000-0000000006f3');
select t.refused($$select public.edit_plan_option(t.v('o2'), 'Elsewhere', now() + interval '1 day')$$, 'a booked show cannot be changed');
select t.refused($$select public.book_plan(t.v('p'), false)$$, 'someone else cannot undo a booking');
select t.sign_in('00000000-0000-0000-0000-0000000006f1');
select public.book_plan(t.v('p'), false);
select public.choose_plan_option(t.v('p'), null);
select t.ok(t.plan() ->> 'status' = 'open' and t.plan() ->> 'optionId' is null, 'the group owner can open the choice again');
select public.send_report('plan_option', t.v('o2')::text, 'spam');
select public.block_person('00000000-0000-0000-0000-0000000006f3');
select t.ok((select o ->> 'addedBy' is null and o ->> 'note' = '' from json_array_elements(t.plan() -> 'options') o where (o ->> 'id')::bigint = t.v('o2'))
  and not exists (select 1 from json_array_elements(t.plan() -> 'options') o, json_array_elements(o -> 'voters') x where x ->> 'username' = 'dev.m6'), 'someone you blocked is not named');
select public.unblock_person('00000000-0000-0000-0000-0000000006f3');
do $$ begin for i in 1..5 loop perform public.start_plan(t.v('g'), 2, 'Hall', now() + interval '1 day'); end loop; perform t.ok(false, 'plan limit');
  exception when sqlstate 'P0429' then perform t.ok(true, 'five live plans at most'); end $$;

-- The city is private, and must look like one
update public.profiles set city = 'mumbai';
select t.refused($$update public.profiles set city = 'https://x'$$, 'a city is a plain word');
select t.sign_in('00000000-0000-0000-0000-0000000006f2');
select t.ok(not exists (select 1 from public.profiles where city is not null) and public.person_page('anu.m6')::text not like '%mumbai%', 'nobody else sees your city');

-- Leaving, over, download, delete
select t.sign_in('00000000-0000-0000-0000-0000000006f3');
select t.login_at(5);
select t.ok((select jsonb_array_length(d -> 'plans') = 1 and d -> 'plans' -> 0 -> 'showsAdded' -> 0 ->> 'price' = '260' from public.export_my_data() d), 'the download has your plans');
select set_config('request.jwt.claims', '', false);
select public.leave_group(t.v('g'));
reset role;
select t.ok(not exists (select 1 from public.plan_votes where person = '00000000-0000-0000-0000-0000000006f3') and exists (select 1 from public.plan_options where added_by = '00000000-0000-0000-0000-0000000006f3'), 'leaving takes your votes, the show stays');
update public.group_plans set status = 'chosen', option_id = t.v('o1') where id = t.v('p');
update public.plan_options set starts_at = now() - interval '5 hours' where id = t.v('o1');
set role authenticated;
select t.sign_in('00000000-0000-0000-0000-0000000006f2');
select t.ok((t.plan() ->> 'over')::boolean, 'a plan is over some hours after the show');
select t.refused($$select public.cancel_plan(t.v('p'))$$, 'and can no longer change');
insert into m6 select 'p2', public.start_plan(t.v('g'), 1, 'Regal', now() + interval '2 days', 300);
select t.ok(t.v('p2') is not null, 'which leaves room for a new one');
select public.cancel_plan(t.v('p2'));
select t.ok(t.plan() ->> 'status' = 'cancelled', 'the planner can cancel');
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000006f2';
select t.ok((select made_by is null from public.group_plans where id = t.v('p')) and (select added_by is null from public.plan_options where id = t.v('o1')), 'after deletion a plan stays without a name');
do $$ declare c record; n integer; begin
  for c in select table_schema s, table_name tn, column_name cn from information_schema.columns join information_schema.tables using (table_schema, table_name)
      where table_schema in ('public', 'private') and table_type = 'BASE TABLE' and data_type in ('uuid', 'text', 'jsonb') loop
    execute format('select count(*) from %I.%I where %I::text like %L', c.s, c.tn, c.cn, '%0000000006f2%') into n;
    if n > 0 then raise exception 'FAILED: % is left in %.%', n, c.tn, c.cn; end if;
  end loop;
  perform t.ok(true, 'and nothing with their id is left');
end $$;
delete from public.groups where id = t.v('g');
select t.ok(not exists (select 1 from public.group_plans where group_id = t.v('g')), 'deleting a group deletes its plans');

-- Request limit
set role service_role;
select t.ok(public.use_tmdb_quota('00000000-0000-0000-0000-00000000000a', 2), 'call 1 of 2 passes');
select t.ok(public.use_tmdb_quota('00000000-0000-0000-0000-00000000000a', 2), 'call 2 of 2 passes');
select t.ok(not public.use_tmdb_quota('00000000-0000-0000-0000-00000000000a', 2), 'call 3 of 2 is stopped');
select t.ok(public.use_link_lookup(a, 1, 2) and not public.use_link_lookup(a, 1, 2), 'one person cannot use more links than a day allows') from (values ('00000000-0000-0000-0000-00000000000a'::uuid)) v (a);
reset role;
select t.ok((select calls = 1 from private.link_months), 'and a refused one is not counted');
set role service_role;
select t.ok(public.use_link_lookup(a, 9, 2) and not public.use_link_lookup(a, 9, 2), 'everyone together stops at the month limit') from (values ('00000000-0000-0000-0000-00000000000a'::uuid)) v (a);
reset role;

delete from auth.users;
select t.ok((select count(*) = 0 from public.profiles) and (select count(*) = 0 from public.library_entries)
  and (select count(*) = 0 from public.connections)
  and (select count(*) = 0 from public.viewings) and (select count(*) = 0 from public.ratings)
  and (select count(*) = 0 from public.notes)
  and (select count(*) = 0 from public.lists) and (select count(*) = 0 from public.list_items) and (select count(*) = 0 from public.tags)
  and (select count(*) = 0 from public.user_services)
  and (select count(*) = 0 from public.recommendations) and (select count(*) = 0 from public.notifications) and (select count(*) = 0 from public.blocks)
  and (select count(*) = 0 from public.likes) and (select count(*) = 0 from public.comments)
  and (select count(*) = 0 from public.groups) and (select count(*) = 0 from public.group_members), 'deleting an account removes its data');
