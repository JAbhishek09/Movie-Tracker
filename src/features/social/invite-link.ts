const SITE = 'https://kyadekhu.expo.app';

export const inviteText = (username: string) =>
  `I’m on Movie Tracker as @${username}. Add me and let’s swap recommendations: ${SITE}/u/${username}`;

/** The username in an invite link, or null. */
export const invitedBy = (url: string | null) => url?.match(/\/u\/([a-z0-9._]{3,20})\/?(?:[?#].*)?$/i)?.[1]?.toLowerCase() ?? null;
