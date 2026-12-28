# M2 plan: My Movies

**Status: M2A is live. M2B is built.**

**Done when:** a user can save a movie, mark it watched with a verdict, find it in their diary, follow a TV show episode by episode, and see where to watch it in India.

M2 is large, so it ships in two parts. Each is tested and deployed before the next one starts.

| Part | What people get |
| --- | --- |
| **M2A: Library** | Watchlist, watched, verdicts, reviews, favorites, diary, private notes |
| **M2B: TV, lists, streaming** | Episode progress, custom lists, tags, where to watch |

## 1. M2A: Library

| Screen | Mockup | What it does | PRD |
| --- | --- | --- | --- |
| Title details | 05_Details/01 | Buttons work: Watchlist, Mark as Watched, Favorite. Shows your verdict and private note | DET-2, DET-3 |
| Rate sheet | 05_Details/03 | Verdict, optional 1-5 stars, date watched, review (500 characters), spoiler switch, who can see it, Cinema or Home | RATE-1, RATE-2, LIB-8 |
| My Movies: Overview | 07_Library/00 | Counts, recently added, watchlist | LIB-1, LIB-2 |
| Watchlist | 07_Library/01 | All, Movies, TV, Upcoming; sort; search; Shuffle picks one for you | LIB-3, LIB-4 |
| Watched | 07_Library/02 | Totals, watch time, this year; filter by verdict; Rewatch | LIB-5 |
| Favorites | 07_Library/03 | Separate from watched | LIB-6 |
| Diary | 07_Library/04 | Every viewing by date, including rewatches; edit or delete an entry | LIB-7 |
| Add (+) button | New | Find a title, then: add to watchlist, or mark watched | G3 |

- Every list has an empty state. Removing something offers **Undo**.
- Marking watched takes a title off the watchlist. Undo puts it back.
- Buttons respond at once and go back if saving fails.

**Changes from the mockups:** TMDB scores replace IMDb, verdicts lead and stars are optional, the "Longest streak" number is dropped, and play buttons appear only where there is a trailer.

## 2. M2B: TV, lists and streaming

| Screen | What it does | PRD |
| --- | --- | --- |
| TV details | Tick episodes, "24 of 62 watched", next episode, "mark all earlier episodes watched". No episode is locked | DET-4 to DET-6 |
| Lists | Create, rename, reorder, add notes, delete. Private in M2 | Decision 8 |
| Tags | Add your own tags to a diary entry and filter by them | Decision log |
| Where to watch | Streaming, rent and buy options by country, India first, with the JustWatch credit | New |
| My services | Pick the services you pay for, then filter the watchlist by them | New |

Sharing lists with friends arrives in M3, and with groups in M4.

## 3. Database

| Table | Main fields | Part |
| --- | --- | --- |
| `library_entries` (exists) | in_watchlist, favorite, added_at | M2A |
| `viewings` | title, season and episode (TV only), watched_on (can be empty), place, minutes | M2A |
| `ratings` | title, verdict, stars, review, has_spoiler, visibility. One per person per title | M2A |
| `notes` | title, text. Never shared with anyone | M2A |
| `lists`, `list_items` | name, description; title, position, note | M2B |
| `tags`, `viewing_tags` | name; viewing | M2B |
| `user_services` | country, service. `profiles.country` holds the chosen country, India by default | M2B |
| `title_providers` | title, country, offers. Read and written only by the server, and checked again after a day | M2B |

- `viewings` also covers TV progress, so the separate `episode_progress` table from the M1 plan is not needed.
- `titles` gains running time and episode count, needed for watch time.
- An episode marked by "all earlier" has no date. It counts as progress but stays out of the diary and "this year".

### Access rules and tests
- Only you can read or change your viewings, notes, tags, lists and services.
- In M2 only you can read your ratings, whatever visibility you pick. M3 adds the rule that lets accepted friends read the "Friends" ones.
- All-user verdict totals come from one server function that returns nothing below 5 votes and never says who voted.
- Each table gets tests proving that another user and a signed-out visitor cannot read or write it.

## 4. Build order

**M2A:** database and tests; title buttons and rate sheet; My Movies lists; diary and notes; Add button; full test; deploy.

**M2B:** database and tests; TV progress; lists and tags; where to watch; full test; deploy.

## 5. What the owner needs to do

1. Merge the last branch into `main`, then start a new branch for M2A.
2. When M2A is ready: run `db push`, redeploy the `tmdb` function, then redeploy the website and rebuild the Android app.

The database changes only add to what exists. Current accounts and favorites are kept.

## 6. Left out of M2

- Friends' verdicts, likes, comments and recommendations (M3)
- Home feed from friends and groups (M3, M4)
- Stats pages, year recap, release calendar, Letterboxd import (M6)

## 7. Changes made while building M2A

- **Watch time** uses the length stored with each title, so `viewings` has no `minutes` column yet. M2B adds it for episodes.
- **"Mark Watched" on a TV show** marks the whole show. Single episodes arrive in M2B.
- **Deleting a diary entry** keeps the verdict and review.
- **"Everyone's verdict"** leaves out ratings set to "Only me", even though it shows no names.
- **Offline:** the app opens from a saved copy and My Movies can be read. The diary, search and saving need a connection. Logging out deletes the saved copy.

## 8. Changes made while building M2B

- **Ticking one episode** puts it in today's diary. Marking earlier episodes or a whole season has no date, so it counts as progress only.
- **Unaired episodes** cannot be ticked. Every other episode can, in any order.
- **The diary** joins a day's episodes of one show into one entry.
- **Finishing a show** asks for a verdict, and that moves it to Watched. Until then it is under "Continue watching".
- **Watch time** counts a show once: by its episodes, or as a whole.
- **"On my services"** covers titles included with a service or free with ads. Rent and buy do not count.
- **Tags** can be added to any diary entry, up to 10. A tag nobody uses disappears.
- **Limits:** 100 lists for each person and 500 titles in each list.

## 9. Confirmed by the owner

1. **Two parts:** build M2A first, then M2B.
2. **Verdict names:** Must Watch, Worth It, One Time, Skip.
3. **New reviews** start as "Friends", and can be switched to "Only me" each time. The alternative is starting as "Only me".
4. **Average rating** appears only when you have given stars. Otherwise My Movies shows how many of each verdict you gave.
