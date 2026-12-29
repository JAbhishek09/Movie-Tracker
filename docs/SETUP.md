# Setup

Run commands in a terminal opened in `D:\Apps\Movie-Tracker`. You need [Node.js](https://nodejs.org) 22 or newer (`node -v` shows yours).

Never share or commit the TMDB token, the database password or the Supabase secret key.

## 1. Install

```
npm install
```

## 2. Connect Supabase

1. Create a project at supabase.com. Save the database password somewhere safe.
2. Copy `.env.example` to a new file named `.env`.
3. In Supabase, open **Project Settings > API Keys**. Copy the project URL and the **publishable** key into `.env`.
4. Create the tables. The project ref is the part before `.supabase.co` in your URL.

```
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push --remote --dry-run
npx supabase db push --remote
```

The dry run should list only the `m1_accounts_and_titles` file. Choose **Yes** when the second command asks.

5. In Supabase, open **Authentication** settings and find the **Email** provider:
   - Turn **Confirm email** off. This is for testing only; part 5 turns it back on.
   - Set the minimum password length to 8, and require lowercase, uppercase letters and digits.

## 3. Connect movie data

Create the file `supabase/functions/.env` (Git ignores it) with one line: `TMDB_TOKEN=` followed by your TMDB **API Read Access Token**, the long one. Never put it in the main `.env`. Then run:

```
npx supabase secrets set --env-file supabase/functions/.env --remote=YOUR_PROJECT_REF
npx supabase functions deploy tmdb --use-api --remote=YOUR_PROJECT_REF
```

**Direct links to Netflix and others.** Make a free account at https://developers.movieofthenight.com and copy the API key. Add a second line to `supabase/functions/.env`: `WATCH_LINKS_KEY=` followed by the key. Then run both commands above again. The free plan allows 1,000 look-ups a month. Each title is looked up only when someone taps a service, then kept for 14 days. Without the key, or past the limit, the app opens the service's search instead.

You can do this later. Until then, screens with movies say "Movie data is not set up yet", and you can skip the taste step.

## 4. Run on your phone

1. Install **Expo Go**, and put the phone on the same Wi-Fi as the computer.
2. Run `npm start` and scan the QR code (Android: in Expo Go; iPhone: with the camera).
3. If the phone cannot connect, run `npx expo start --tunnel`.

After changing `.env`, stop the app and run `npx expo start --clear`.

To open it in a browser instead, press `w` in the terminal. Above 900px wide it switches to the desktop layout.

## 5. Email codes (needed before real users)

Supabase's built-in email is only for testing: it sends very few messages, and only to your own team.

1. Get SMTP details from an email sending service. With no domain of your own, a separate Gmail account is enough for a small test:
   - Turn on 2-Step Verification for it, then create an app password at https://myaccount.google.com/apppasswords
   - Host `smtp.gmail.com`, port `465`, username and sender email are the Gmail address, password is the app password
2. Enter them in Supabase under **Authentication > SMTP settings**. Never put them in `.env` or in the code.
3. Under **Authentication > Email templates**, paste `supabase/templates/confirm-signup.html` into **Confirm signup** , `reset-password.html` into **Reset password** and `change-email.html` into **Change email address**. Keep **Secure email change** on: the app asks for a code from both addresses.
4. In the Email provider settings, set the code length to 6 and expiry to 600 seconds.
5. Turn **Confirm email** back on, set `EXPO_PUBLIC_EMAIL_CODES=true` in `.env`, then deploy the website again and rebuild the Android app (parts 7 and 8).

## 6. Google login (optional)

1. Create an OAuth client in Google Cloud and add its details in Supabase under **Authentication > Providers > Google**.
2. Add `kyadekhu://auth/callback` to Supabase's allowed redirect URLs.
3. Set `EXPO_PUBLIC_GOOGLE_LOGIN=true`. This needs a development build, not Expo Go.

## Check that it works

- Sign up, pick 3 genres and 2 movies, then close the app halfway and reopen it. It should return to the same step.
- Search for a movie, open it and play the trailer.
- Turn on airplane mode and search. It should say "Unable to connect".
- Log out and back in.

## 7. Deploy

You need a free account at expo.dev. Log in once with `npx eas-cli@latest login`.

**Website**

```
npx expo export --platform web --clear
npx eas-cli@latest deploy --prod
```

Run both again after every change. The settings in `.env` are built into the site, so check that it holds only the `EXPO_PUBLIC_` lines.

**Android test app (APK)**

Send the settings to Expo once, because `.env` is never uploaded, then build:

```
npx eas-cli@latest env:push preview --path .env
npx eas-cli@latest build --platform android --profile preview
```

An iPhone test app needs a paid Apple Developer account.

Before sharing with anyone beyond friends who are testing, finish part 5 (email codes).

## 8. Release an update

Always in this order, because the app expects the new tables to be there:

1. `npx supabase db push --remote --dry-run`, check the list, then `npx supabase db push --remote`
2. Only when something in `supabase/functions` changed: `npx supabase functions deploy tmdb --use-api --remote=YOUR_PROJECT_REF`, and the same with `account` in place of `tmdb`
3. `npx expo export --platform web --clear`, then `npx eas-cli@latest deploy --prod`
4. `npx eas-cli@latest build --platform android --profile preview`, then install the new version

## 9. Running the app

**Make yourself the owner.** Once, after signing up. In Supabase open **SQL Editor** and run this with the email you log in with:

```
insert into private.admins (user_id)
select id from auth.users where email = 'YOUR_EMAIL'
on conflict do nothing;
```

It should say that 1 row was added. Reopen the app, and **Settings** shows **Reports and feedback**. Try to answer reports within 24 hours.

**Add a word to the filter.** Lower case letters only:

```
insert into private.blocked_words values (md5('theword'));
```

**Google Play:** see `STORE.md`.
