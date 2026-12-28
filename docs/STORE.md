# Google Play

Pictures are in the `store` folder. They use invented movies and our own drawings, because we do not own real posters. Do not add screenshots that show real ones.

## 1. Build the store file

```
npx eas-cli@latest env:push production --path .env
npx eas-cli@latest build --platform android --profile production
```

This makes an `.aab` file. Download it from the link at the end. It is for uploading to Google Play and does not install on a phone directly.

## 2. Open the account

1. Go to https://play.google.com/console and choose a **personal** account.
2. Pay US$25 once, and verify your identity and an Android phone.
3. Create an app: name **Kya Dekhu**, English, App, Free.

## 3. Store listing

| Field | Text |
| --- | --- |
| App name | Kya Dekhu |
| Short description | Track movies and shows, and swap recommendations with friends you trust. |
| App icon | `store/icon-512.png` |
| Feature graphic | `store/feature-graphic.png` |
| Phone screenshots | `store/screenshot-1.png` to `screenshot-6.png` |
| Category | Entertainment |
| Email | kya.dekhu.09@gmail.com |

**Full description**

> “Kya dekhu?” Ask people whose taste you trust.
>
> Kya Dekhu is a private place to remember what you watched and to share it with friends.
>
> • Keep a diary of movies and shows, episode by episode
> • Give a verdict: Must Watch, Worth It, One Time or Skip
> • Recommend a title to a friend and see when they watch it
> • Make a private group with one shared watchlist
> • See where a title can be streamed, and mark the services you have
> • Keep private notes, tags and lists
>
> Nothing you write is public. There are no ads. You can download your data or delete your account at any time.
>
> For people aged 18 or older.
>
> This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming data from JustWatch.

## 4. App content forms

| Form | Answer |
| --- | --- |
| Privacy policy | https://kyadekhu.expo.app/privacy |
| Ads | No |
| App access | Login needed. Make a separate account for Google's reviewers, with a few titles and one friend, and type its email and password into the form yourself |
| Target age | 18 and over only |
| Content rating | Category social or communication. People can interact and share text and photos: yes. Can block and report: yes. Shares location: no. Purchases: no |
| Delete account link | https://kyadekhu.expo.app/delete-account |

**Data safety**

| Question | Answer |
| --- | --- |
| Collects data | Yes |
| Shares data with other companies | No. Supabase, Expo and Google only process it for us |
| Encrypted while sent | Yes |
| People can ask for deletion | Yes |
| Personal info | Name, email address, user ID. Required. For app features and account management |
| Photos | Optional. For app features |
| Messages | Notes on recommendations and comments, as "other in-app messages". Optional |
| App activity | Other content people write, and other actions such as what they watched. For app features |
| Location, contacts, money, health, device ID | Not collected |

Read each question again when you fill it in, because Google changes these forms.

## 5. The test before launch

1. Under **Testing > Closed testing**, make a track, upload the `.aab` and add testers by their Google email.
2. Wait for Google's check, then send testers the join link. They must join and install from Google Play.
3. At least 12 people must stay joined for 14 days in a row. Invite 15 to 20.
4. Ask them to really use it, and to send feedback from **Settings > Help and feedback**. Note what you changed because of it.
5. Then choose **Apply for production** and answer the questions about the test.

## 6. Before everyone can install it

- Supabase's free plan pauses a project after a week without use, and has no automatic backups. Check the current plans.
- Gmail limits how many emails it sends in a day. A real launch needs an email service and a domain.
- Ask someone who knows Indian data law to read the Privacy Policy and Terms.
- TMDB is free only while the app earns nothing.
