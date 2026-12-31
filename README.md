<p align="center">
  <img src="store/feature-graphic.png" alt="Kya Dekhu — Movies worth recommending." width="640" />
</p>

# Kya Dekhu

A private app for tracking movies and TV shows, recommending them to friends you trust, and planning movie nights together.

- **Live friends-only test:** https://kyadekhu.expo.app
- **App ID:** `app.kyadekhu.mobile` (repository: `Movie-Tracker`)
- **Audience & model:** 18+ only, non-commercial, no ads, and nothing you write is public

<p align="center">
  <img src="store/screenshot-1.png" alt="Home screen with friend recommendations and group activity" width="220" />
  <img src="store/screenshot-3.png" alt="Private group shared watchlist" width="220" />
  <img src="store/screenshot-5.png" alt="My Movies overview with verdict breakdown" width="220" />
</p>

## Status

| Milestone | Scope | Status |
| --- | --- | --- |
| M1 | Accounts, 18+ check, onboarding, search, and title details | Live |
| M2A / M2B | Library, diary, verdicts, TV episode progress, custom lists, tags, and where to watch | Live |
| M3A / M3B | Friends, recommendations, notifications, blocking, verdicts, likes, comments, and shared lists | Live |
| M4 | Private groups, shared watchlists, group activity, and member stats | Live |
| M5 | Reports, moderation queue, account settings, CSV/JSON data export, deletion, and store prep | Live |
| M6A | Cinema booking links and group movie nights | Live |
| Post-M6A | Taste-based suggestions by actor, director, and creator | Live |
| New look | Poster-first design, verdict stamps, *Kya mood hai?* picker, and *Aur dekho* on every title | Built |
| Launch | Google Play closed test | Planned |
| M6B | Upcoming calendar, stats, year recap, and Letterboxd export import | Planned |

## Features

- **Personal library & diary:** Watchlist, Watched, Favorites, Diary (including rewatches), episode-by-episode TV progress, custom lists, tags, private notes, and Shuffle.
- **Verdicts & reviews:** Main verdict (*Must Watch*, *Worth It*, *One Time*, or *Skip*) with optional 1–5 whole stars, cinema/home tracking, and spoiler-hidden reviews.
- **Friends & recommendations:** Accepted-friend recommendations with notes and reasons (*Inbox*, *Accepted*, *Watched*, *Dismissed*), friends' verdicts, likes and comments, shared lists, in-app notifications, and blocking.
- **Private groups & movie nights:** Invite-only groups (up to 50 members and 500 titles) with *Owner* and *Member* roles, shared watchlists, activity feeds, member stats, and movie-night planning with show options, lowest-price highlighting, voting, *Going / Can't go* responses, and links to BookMyShow and District (plus PVR INOX and Cinepolis links in plans).
- **Discovery & where to watch:** Search movies, TV shows, actors, and directors; browse genres and *In cinemas now* (India); get suggestions based on shared directors, creators, and actors; check streaming, rent, and buy availability (India first, via JustWatch) with optional direct links for Netflix, Prime Video, Hotstar, SonyLIV, ZEE5, Apple TV, Crunchyroll, and MUBI.
- **Privacy, safety & account controls:** Row-level security on every database table, 18+ age check at sign-up (date of birth is not stored), reporting and owner review queue, word filter, profile/email/password controls, immediate data export (CSV or JSON), and account deletion. Includes public `/privacy`, `/terms`, `/rules`, and `/delete-account` web pages.

## Tech Stack

- **App:** Expo SDK 58, React Native 0.88, React 19, Expo Router (typed routes), TypeScript (strict), React Compiler
- **Client data & storage:** TanStack Query, `@supabase/supabase-js`, Expo SecureStore, AsyncStorage
- **Backend:** Supabase (Postgres with RLS, Auth, Storage, and Deno Edge Functions)
- **External APIs:** TMDB (proxied through an Edge Function), JustWatch watch providers, and optional direct links via Streaming Availability API (Movie of the Night)
- **Platforms:** Android, iOS (Expo Go / web home screen until Apple Developer release), and responsive web (side navigation at 900px and wider)
- **Testing & checks:** Jest (`jest-expo`, React Native Testing Library), ESLint (`eslint-config-expo`), TypeScript, and Postgres SQL access-rule tests

## Quick Start

**Start here for the full walkthrough: [docs/SETUP.md](docs/SETUP.md)** (Supabase setup, Edge Functions, email codes, Google login, deployment, and admin setup).

Requires [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
cp .env.example .env
# Fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env
npm start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS), or press `w` to open the web build. Run `npx expo start --clear` after changing `.env`.

### Environment variables

Never commit `.env`, `supabase/functions/.env`, or any secret key.

| File | Variable | Required | Notes |
| --- | --- | --- | --- |
| `.env` | `EXPO_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `.env` | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable (client-safe) key |
| `.env` | `EXPO_PUBLIC_EMAIL_CODES` | No | Set to `true` only after SMTP and 6-digit email codes are configured |
| `.env` | `EXPO_PUBLIC_GOOGLE_LOGIN` | No | Set to `true` only after Google OAuth is configured (needs a dev build) |
| `supabase/functions/.env` | `TMDB_TOKEN` | For movie data | TMDB API Read Access Token (Edge Function secret only) |
| `supabase/functions/.env` | `WATCH_LINKS_KEY` | No | Movie of the Night API key for direct streaming links (Edge Function secret only) |

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Starts the Expo dev server (scan the QR code with Expo Go) |
| `npm run android` | Starts the Expo dev server targeting Android |
| `npm run ios` | Starts the Expo dev server targeting iOS |
| `npm run web` | Starts the Expo dev server targeting web |
| `npm test` | Runs Jest tests for app logic and Edge Function handlers |
| `npm run typecheck` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Runs ESLint (`expo lint`) |

### Database access tests

`supabase/tests/` verifies row-level security and who can **not** read or write each table. On an **empty Postgres database**, run `stub_supabase.sql`, then **all** migrations in `supabase/migrations/` in filename order, then `access_rules.sql`:

```bash
psql "$DATABASE_URL" -f supabase/tests/stub_supabase.sql
for f in supabase/migrations/*.sql; do psql "$DATABASE_URL" -f "$f"; done
psql "$DATABASE_URL" -f supabase/tests/access_rules.sql
```

> **Never** run `stub_supabase.sql` on a real Supabase project.

## Project Structure

```text
src/
  app/                 Expo Router screens (auth, onboarding, tabs, groups, settings, legal)
  components/          Shared UI components
  features/            Feature modules (account, auth, cinema, groups, legal, library,
                       lists, onboarding, people, plans, safety, services, social,
                       suggestions, titles)
  lib/                 Supabase client, env config, caching, error handling, utilities
  theme/               Theme tokens (colours, spacing, typography, radii)
  __tests__/           Jest unit and Edge Function handler tests
supabase/
  migrations/          Database schema, RPCs, and row-level security policies
  functions/           tmdb and account Edge Functions
  templates/           Email HTML templates (confirm signup, reset password, change email)
  tests/               Postgres access-rule tests
assets/ & public/      App icons, splash screen, and web/PWA assets
store/                 Original-art store graphics and screenshots (no third-party posters)
docs/                  PRD, decisions, setup guide, milestone plans, and Google Play guide
```

## Documentation

- [Setup & deployment guide](docs/SETUP.md)
- [Decisions that override the PRD](docs/DECISIONS.md)
- [Product requirements (PRD)](docs/PRD.md)
- [Working rules & conventions](CLAUDE.md)
- [M1 plan and what changed](docs/M1-PLAN.md)
- [M2 plan (My Movies, TV, lists, streaming)](docs/M2-PLAN.md)
- [M3 plan (friends, recommendations, opinions)](docs/M3-PLAN.md)
- [M4 plan (private groups)](docs/M4-PLAN.md)
- [M5 plan (safety, account controls, launch prep)](docs/M5-PLAN.md)
- [M6A plan (cinema booking links and movie nights)](docs/M6A-PLAN.md)
- [Google Play release guide](docs/STORE.md)

## Contributing

Read [CLAUDE.md](CLAUDE.md) before making changes. In short:

- Order of authority: `docs/DECISIONS.md` → `docs/PRD.md` → mockups.
- Keep TypeScript strict (no `any` without a comment explaining why).
- Add row-level security and an access-rule test for every new table.
- Keep secrets out of the app and git; call TMDB only from the `tmdb` Edge Function.
- Give every screen loading, empty, and error states, and reuse theme tokens and shared components.
- Never use real movie posters in store assets or copy third-party app names, text, or designs.
- Before committing, run `npm run typecheck`, `npm run lint`, and `npm test`.

## Credits

- This product uses the [TMDB](https://www.themoviedb.org) API but is not endorsed or certified by TMDB.
- Where-to-watch information is provided by [JustWatch](https://www.justwatch.com).
- Direct links to streaming services are provided by the [Streaming Availability API by Movie of the Night](https://www.movieofthenight.com/about/api).
- Cinema booking buttons link to BookMyShow and District. Kya Dekhu is not connected to or endorsed by either service.
