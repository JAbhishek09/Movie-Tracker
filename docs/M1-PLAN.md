# M1 plan: accounts, onboarding, search and title details

**Status: approved and built. See SETUP.md to run it, and section 9 for what differs from this plan.**

**Done when:** a new user can sign up on a real phone, finish onboarding, search for any movie or show, and open its details.

## 1. Tools

| Part | Choice |
| --- | --- |
| App | Expo SDK 58, React Native, Expo Router, TypeScript strict |
| Server data | Supabase client with TanStack Query |
| Login storage | Expo SecureStore |
| Backend | Supabase: Postgres, Auth, Storage, Edge Functions |
| Tests | Jest for the app; SQL tests for database access rules |

Exact versions are fixed with `expo install` at setup, so every package matches the SDK.

## 2. Folders

```text
src/
  app/                 screens and navigation (Expo Router)
    (auth)/            splash, value, sign up, log in, verify, reset
    (onboarding)/      profile, genres, taste, people, summary
    (tabs)/            home, discover, groups, my-movies
    title/[type]/[id]  movie and TV details
  components/          shared buttons, cards, inputs, states
  features/            auth, onboarding, search, titles (data and logic)
  lib/                 Supabase client, error handling
  theme/               colours, type, spacing
supabase/
  migrations/          database tables and access rules
  functions/tmdb/      the only code that talks to TMDB
  tests/               access-rule tests
```

## 3. Screens

| Screen | Mockup | PRD |
| --- | --- | --- |
| Splash | 00_Onboarding/01 | ONB-1 |
| Value proposition | 02 | ONB-2 |
| Sign up, with 18+ check | 03 + new | ONB-3, G7 |
| Verify email by code | 01_Auth/04 | AUTH-6 |
| Log in | 01_Auth/01 | AUTH-1 |
| Forgot, verify code, new password, success | 01_Auth/02, 04, 05, 06 | AUTH-2 to AUTH-5 |
| Profile setup | 04 | ONB-4 |
| Genres | 05 | ONB-5 |
| Taste picks | 06 | ONB-6 |
| Find people | 07 (both) | ONB-7 |
| Summary | 08 | ONB-8 |
| Discover: search and genres | 04_Discover/01 | DIS-1 |
| Search results, no results, recent searches | 02 + new | DIS-2, DIS-3, DIS-7 |
| Genre browse and filters | 03 + new | DIS-5, DIS-6 |
| Movie details | 05_Details/01 | DET-1 |
| TV details | 02 | DET-4 |
| Basic settings: log out, About with TMDB credit | 10_Settings/00, 09 | SET-10 |
| Offline, server error, not found, session expired | 11/01 + new | SYS-1, SYS-2 |

Mockup fixes: one progress bar with one step count, correct selection counters, one icon set, no screen numbers in titles, and the "Check your email / Resend Link" screen is dropped.

**Left out of M1 so nothing looks broken**
- Home, Groups and My Movies tabs show a real "nothing here yet" state that links to Discover.
- The Add (+) button opens search until M2.
- Details show information and a trailer. Watchlist, watched and verdict buttons arrive in M2; Recommend in M3; Add to Group in M4.
- Find people sends friend requests. Accepting them arrives in M3.

## 4. Database

M1 creates only the first row. The rest is designed now so later milestones don't need rework.

| Milestone | Tables |
| --- | --- |
| **M1** | `profiles`, `user_genres`, `titles` (TMDB cache), `library_entries`, `connections` |
| M2 | `viewings`, `ratings` (verdict, stars, review, spoiler flag), `notes`, `tags`, `viewing_tags`, `episode_progress`, `lists`, `list_items`, `user_services` |
| M3 | `recommendations`, `notifications`, `push_tokens`, `blocks`, `likes`, `comments` |
| M4 | `groups`, `memberships`, `invite_links`, `group_invitations`, `group_bans`, `group_titles`, `group_recommendations`, `activities` |
| M5 | `reports`, `feedback`, `export_requests` |
| M6 | `title_interests`, `import_jobs` |

### M1 tables

| Table | Main fields | Who can access it |
| --- | --- | --- |
| `profiles` | id, username (unique, ignores case), name, photo, bio, visibility, adult_confirmed_at, onboarding_step | Owner: all but the age-check time, which only the server writes. Signed-in users: name, username and photo through search only |
| `user_genres` | user, genre | Owner only |
| `titles` | tmdb_id, type, details, cached_at | Signed-in users read; only the server writes |
| `library_entries` | user, title, in_watchlist, favorite, added_at, source | Owner only |
| `connections` | requester, addressee, status, created_at | The two people involved. Only the addressee can accept. One row per pair |

### Access tests
- A signed-out visitor can read nothing.
- User A cannot read or change user B's library, genres or private profile fields.
- User A cannot accept their own friend request or change who it is from.
- The app cannot write to the title cache or set the age-check time.

## 5. Movie data

The app calls our `tmdb` function, which holds the token, allows only the requests we need, limits calls per user and caches titles. Search waits briefly after typing stops. Missing fields are hidden.

## 6. Build order

1. Project setup, theme, shared components
2. Database, access rules and their tests
3. Sign up, email code, log in, password reset
4. Onboarding, resuming at the last unfinished step
5. TMDB function, search, genre browse, details
6. Error and offline states, full test run, phone test

## 7. What the owner needs to do

Do steps 1 and 2 before the build can be tested with real data.

1. **Supabase:** create a free project at supabase.com. Put the project URL and publishable key in `.env` (copy `.env.example`).
2. **TMDB:** create an account at themoviedb.org and request a developer API token under account settings. Keep it private; it goes into Supabase's function secrets.
3. **Phone:** install Expo Go.

Never paste the TMDB token, the database password or the Supabase secret key into a chat.

**Later**
- Google login needs a Google Cloud OAuth client and a development build; it is built last in M1.
- Apple login and iPhone store builds need a paid Apple developer account. Email login works without it.
- Real users need a proper email-sending service, because Supabase's built-in one is meant for testing.

## 8. Please confirm

1. The starred defaults in DECISIONS.md are fine.
2. Email login comes first, then Google, with Apple login added once there is an Apple developer account.
3. The left-out list in section 3 is fine.

## 9. Changes made while building

- **Email codes:** new free Supabase projects cannot edit their email templates without their own email service. Codes and "Forgot password?" are built but stay off until one is connected (SETUP.md, part 5).
- **Five wrong codes:** the app stops after five and asks for a new code. Supabase's own rate limits are the real protection, because it has no five-try setting.
- **Google login:** built, and hidden until Google is set up. It has not been tested against Google.
- **People tab in search:** shows actors and directors. Friends are found by username in onboarding.
- **Movie data runtime:** search results leave out running time, because TMDB only gives it on the details page.
- **TMDB logo:** the required notice is on the About screen. The logo file still has to be added before launch, from TMDB's own logo page.
- **Opening the app offline:** shows "Unable to connect". Reading your saved library offline arrives with the library in M2.
