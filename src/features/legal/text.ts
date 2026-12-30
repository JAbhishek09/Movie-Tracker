import { APP_NAME, CONTACT_EMAIL, SITE } from '@/lib/app';

/** Plain drafts, not legal advice. Change `UPDATED` whenever the text changes. */
export const UPDATED = '28 December 2026';
export type Part = { heading: string; text?: string[]; bullets?: string[] };

export const deletion = {
  erased: [
    'Your profile, photo and login',
    'Your diary, verdicts, reviews, notes and tags',
    'Your watchlist, favourites and lists',
    'Your friends, recommendations, likes and comments, including those other people can see',
  ],
  stays: [
    'Shows you added to a movie night stay for the group, without your name',
    'Titles you added to a group stay for its members, without your name',
    'A group you own passes to its longest-standing member. If you are the only member, it is deleted',
    'If someone reported you, the reason and the result are kept for 90 days, without your name or content',
  ],
};

export const privacy: Part[] = [
  { heading: 'In short', bullets: [
    `${APP_NAME} is a private app for tracking movies and shows and sharing them with friends. It has no ads, no trackers and nothing for sale.`,
    'Nothing you write is public. You choose what friends see.',
    'You can download everything or delete your account at any time, inside the app.',
  ] },
  { heading: 'Who runs it', text: [`${APP_NAME} is run by one person in India as a non-commercial project. For anything about your data, including a complaint, write to ${CONTACT_EMAIL}.`] },
  { heading: 'What we keep', bullets: [
    'Your email address and a scrambled form of your password, so you can log in.',
    'Your name, username, photo, bio, favourite genres, country, city and streaming services, if you add them.',
    'What you save: watched titles and dates, verdicts, reviews, private notes, tags, watchlist, favourites and lists.',
    'What you do with others: friends, blocked people, recommendations, likes, comments, groups and movie nights.',
    'Reports and feedback you send, with a copy of what you reported.',
    'Technical logs from our hosting services, such as the time and network address of a request. They are used to keep the app working and safe.',
  ] },
  { heading: 'What we do not keep', bullets: [
    'Your date of birth. It is checked once and thrown away. We keep only the time of the check.',
    'Your location, contacts or phone number.',
    'Hidden details inside photos, such as where they were taken. They are removed before the photo is uploaded.',
  ] },
  { heading: 'Who can see it', bullets: [
    'Other people who use the app can find your name and photo by your username. You can turn this off.',
    'Friends see your bio, and the verdicts, reviews and lists you set to “Friends”.',
    'Members of your groups see what you add there, and whether you watched or rated a title in that group. In a movie night they see your votes and whether you are going.',
    'Everyone may see totals of verdicts for a title, but only after at least five people have voted, and never who voted.',
    'Only you see your notes, tags, watchlist, diary and anything set to “Only me”.',
    'The person who runs the app reviews reports, and sees what was reported. The database is also under their control. They look at anything else in it only when that is needed to fix a problem, stop abuse or obey the law.',
  ] },
  { heading: 'Services that help us', text: ['We never sell your data. These services handle some of it so that the app can work, and may store it outside India:'], bullets: [
    'Supabase stores accounts, data and photos.',
    'Expo hosts the website and builds the apps.',
    'Google (Gmail) sends the codes for signing up, resetting a password and changing an email.',
    'Booking and streaming sites open only when you tap their buttons or links. We send them nothing about you, but their own rules apply once you are there.',
    'TMDB supplies movie information and pictures. Pictures load straight from TMDB, so it sees your network address, but not who you are. Streaming information comes from JustWatch through TMDB.',
    'Movie of the Night gives us the links that open a title on a streaming service. It gets the title’s number and country from our server, and nothing about you.',
    'YouTube opens if you choose to play a trailer.',
  ] },
  { heading: 'Why we use it', text: ['Only to run the features you use, keep people safe and fix problems. We use it because you agreed by creating an account. You can take that back at any time by deleting the account.'] },
  { heading: 'How long', text: ['Until you delete it or your account. Closed reports are erased after 90 days. Logs and any backups kept by our hosting services are erased on their own schedule.'] },
  { heading: 'Your rights', bullets: [
    'See and download your data: Settings, Download my data.',
    'Correct it: Settings, Edit profile, or on the item itself.',
    `Delete it: Settings, Delete account, or ${SITE}/delete-account.`,
    `Ask a question or complain: ${CONTACT_EMAIL}. If we do not solve it, you can go to the data protection authority where you live.`,
  ] },
  { heading: 'Age', text: [`${APP_NAME} is only for people aged 18 or older. If you think someone younger has an account, tell us and we will remove it.`] },
  { heading: 'Changes', text: ['If this policy changes in a way that matters, we will say so in the app before it takes effect.'] },
];

export const terms: Part[] = [
  { heading: 'The agreement', text: [`By creating an account you agree to these terms, the community rules and the Privacy Policy. If you do not agree, please do not use ${APP_NAME}.`] },
  { heading: 'Your account', bullets: ['You must be 18 or older.', 'One person, one account. Keep your password to yourself.', 'You are responsible for what happens in your account. Tell us if someone else gets in.'] },
  { heading: 'What you write', text: ['It stays yours. You let us store it and show it to the people you chose, only so the app can work. Post only what you have the right to post.'] },
  { heading: 'What is not allowed', bullets: ['Breaking the community rules.', 'Breaking the law, or helping someone else do it.', 'Collecting other people’s data, or copying the app’s content in bulk.', 'Trying to get around limits, security or a suspension.'] },
  { heading: 'If rules are broken', text: ['We can remove content, or suspend or close an account. A suspended person can still download their data and delete their account. If you think we made a mistake, write to us.'] },
  { heading: 'Movie information', text: ['This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming information comes from JustWatch. We cannot promise that either is correct or up to date. Kya Dekhu does not sell tickets and is not connected to any cinema or booking site. Ticket prices are typed in by members, so check before you pay. Movie names, posters and pictures belong to their owners.'] },
  { heading: 'No promises', text: [`${APP_NAME} is free and run in spare time. It is provided as it is, and it may change, break or stop. Download your data now and then if it matters to you. As far as the law allows, we are not responsible for losses that come from using it. Nothing here takes away rights the law gives you.`] },
  { heading: 'Ending it', text: ['You can delete your account at any time. If the app closes, we will try to tell you early enough to download your data.'] },
  { heading: 'Law', text: ['The laws of India apply to these terms.'] },
  { heading: 'Contact', text: [CONTACT_EMAIL] },
];

export const rules: Part[] = [
  { heading: 'Be kind', text: [`${APP_NAME} is for friends who love movies. Disagree about the film, not about the person.`] },
  { heading: 'Never okay', bullets: [
    'Harassment, threats, bullying or stalking.',
    'Hate against people for their religion, caste, race, sex, sexuality, gender, disability or where they come from.',
    'Sexual content, and anything at all that sexualises children.',
    'Encouraging violence, self-harm or crime.',
    'Pretending to be someone else.',
    'Spam, scams and ads.',
    'Sharing someone’s private information.',
    'Links to pirated movies or shows.',
  ] },
  { heading: 'Mark your spoilers', text: ['Turn on “Has spoilers” when a review gives something away.'] },
  { heading: 'If you see something', bullets: ['Tap the flag, or open the menu on a person’s page, and choose Report.', 'Block anyone you do not want to hear from. They are not told about either.', 'We aim to look at every report within 24 hours.'] },
  { heading: 'What we do', text: ['We may remove the content or suspend the account. For threats or anything involving a child, we may also inform the police.', `To reach us directly, write to ${CONTACT_EMAIL}.`] },
];
