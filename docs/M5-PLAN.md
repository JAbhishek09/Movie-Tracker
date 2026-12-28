# M5 plan: Safety, settings and launch

**Status: approved. Both parts are built and ship together.**

**Done when:** anyone can report a problem, edit their profile, download their data and delete their account inside the app, and the Android app is ready to upload to Google Play for its test.

| Part | What it covers |
| --- | --- |
| **M5A: Safety and account** | Reports, the owner's review page, word filter, edit profile, change email and password, download data, delete account |
| **M5B: Launch** | Privacy Policy and Terms, help and feedback, notification settings, better error screens, store build and store listing |

## 1. M5A: Safety and account

| Feature | What it does | PRD |
| --- | --- | --- |
| Report | From a person, verdict, comment, recommendation, shared list or group: pick a reason, add details (up to 1,000 characters), then an offer to block. The reported person is not told who reported them | SAFE-2 |
| My reports | Shows "Under review" or "Closed" for each report you sent | SAFE-2 |
| Review page | Only the owner's account can open it. Shows each report with a saved copy of what was reported. Actions: close, remove the content, or suspend the person | SAFE-4 |
| Suspension | The person is locked out and friends no longer see their activity. The owner can undo it | SAFE-4 |
| Word filter | Stops slurs and sexual abuse, in English and Hindi written in English letters, before they are posted. Private notes are never checked | 6.2 |
| Edit profile | Photo, name, username, bio (150) and favourite genres | PRO-2 |
| Who can see my profile | Friends or only me | SET-8 |
| Change email | A 6-digit code goes to the new address first | SET-1 |
| Change password | Asks for the current password, then signs out other devices | SET-3 |
| Download my data | One file with history, verdicts, reviews, notes, tags, watchlist, lists, friends and groups. Choose CSV or JSON | SET-9 |
| Delete account | Shows what will go, then asks for the password and the word DELETE | SET-2 |

### What deleting an account does

| Data | Result |
| --- | --- |
| Profile, photo, diary, verdicts, notes, tags, lists, friends, recommendations, likes, comments | Erased at once. Cannot be undone |
| Titles added to a group | Stay, shown as added by "Deleted user" |
| Groups the person owned | The longest-standing member becomes owner. With no one left, the group is deleted (decided in M4) |
| Reports about the person | The reason and result are kept for 90 days without the profile, then erased |

## 2. M5B: Launch

| Feature | What it does | PRD |
| --- | --- | --- |
| Privacy Policy, Terms, community rules | Public web pages that open without logging in, linked from sign-up and Settings | ONB-3, SET-10 |
| Delete account web page | A public page that explains deletion and leads to it. Google Play asks for this link | 6.2 |
| Help | Common questions, contact email and a feedback form (type and 1,000 characters) | SET-10 |
| Notification settings | Turn off friends, recommendations, likes and comments, or groups, one by one | SET-4 |
| Sign out other devices | One button in Settings | SET-7 |
| Error screens | No connection, server problem, page not found and login expired, checked on every screen | SYS-1, SYS-2 |
| Accessibility check | Text size, contrast, button size and screen-reader labels | 6.1 |
| Store build | Signed Android file for Google Play, with version numbers | |
| Store listing | Name, descriptions, icon, feature picture, phone screenshots, and answers for the data safety and content rating forms | |

Store pictures use only our own art. No movie posters, because we do not own them.

## 3. Database and server

| Item | Purpose |
| --- | --- |
| `reports` | Who reported what, the reason, a saved copy and the result |
| `feedback` | Messages from the feedback form |
| `notification_settings` | What each person turned off |
| `private.admins` | Who can open the review page. Filled in once by the owner, never from the app |
| `private.suspensions` | Who is locked out and why |
| `private.blocked_words` | The word filter |
| `account` server function | Deletes the photo files and the account. It runs on the server because the app must never hold that power |

### Access rules and tests
- A report can be read only by the person who sent it and by the owner. The sender sees its status, not the owner's notes.
- You can report only something you are able to see. Limit: 20 reports a day.
- The owner sees only what was reported. The review page does not open anyone's diary, notes or private lists.
- The database checks for the owner every time. Hiding the page is not the protection.
- Suspended people are refused by the database, not only by the app.
- Deleting an account and downloading data need the password again.
- A test deletes a full account and then checks every table and the photo storage for anything left.

## 4. What the owner needs to do

| # | Step | Cost |
| --- | --- | --- |
| 1 | The usual release steps, plus one new server function | Free |
| 2 | Run one command that marks your account as the owner's account | Free |
| 3 | Read the Privacy Policy and Terms. They are drafts, not legal advice | Free |
| 4 | Open a personal Google Play developer account and verify your identity | US$25, once |
| 5 | Find at least 12 testers with Android phones who stay in the test for 14 days in a row. Ask 15 to 20, in case some drop out | Free |
| 6 | Apply for public release and answer Google's questions about the test | Free |

The iPhone app needs Apple's paid yearly membership. Until then, iPhone users add the website to their Home Screen.

## 5. Check before a public launch

- **Supabase free plan:** its limits on pausing, backups and storage. Real users' data needs a backup.
- **Gmail:** fine for friends and testers, but it has a daily sending limit. A public launch needs a proper email service and a domain.
- **TMDB:** free for non-commercial use only. Get a licence before any ads or payments.
- **Indian data law (DPDP):** ask a legal adviser to check the policy.

## 6. Left out of M5

- Phone push notifications, Google sign-in and two-factor login.
- Screenshots attached to reports. The app saves a copy of what was reported instead.
- Themes, app languages and a list of every signed-in device.
- Upcoming calendar, stats, year recap and Letterboxd import (M6).

## 7. Changes from the PRD

- **Deleting while owning a group** is allowed. Ownership passes on, as decided in M4.
- **The data file downloads straight away** instead of arriving by email, so no copy sits on a server.
- **Profiles have no "Everyone" option,** because nothing in this app is public.

## 8. Changes made while building

- **Changing email needs two codes,** one from the old address and one from the new. This is Supabase's safer default, so nobody with an open phone can take over an account.
- **Notification choices** are a column on the profile, not a table.
- **The word list** is stored as md5, so a public repository does not show a list of slurs.
- **Removing a reported profile** blanks the name, username, photo and bio. Removing a review keeps its verdict. Removing a list makes it private.
- **A suspended person** can still download their data, delete their account and read the rules.
- **Someone you blocked** can still be reported.
- **Closed reports** are erased after 90 days, the next time someone sends a report or the owner opens the review page.
- **Owners** cannot be suspended.

## 9. Choices confirmed by the owner

| # | Question | Chosen | Other option |
| --- | --- | --- | --- |
| 1 | One release or two? | Build both parts and release once, like M4 | M5A first, then M5B |
| 2 | Name in the app and store? | **Kya Dekhu**, to match the web address. "Movie Tracker" is a common name and hard to find. | Keep Movie Tracker |
| 3 | Permanent app ID? | Change to `app.kyadekhu.mobile` with the new name. It can never change after the first upload to Google Play. Friends will need to install the app again | Keep `app.movietracker.mobile` |
| 4 | When does deletion happen? | At once | A 30-day wait in which people can change their mind |
| 5 | Who reviews reports? | You, within 24 hours | Add a second trusted person |
