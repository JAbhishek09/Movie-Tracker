const SITE = 'https://kyadekhu.expo.app';

export const inviteText = (username: string) =>
  `I’m on Movie Tracker as @${username}. Add me and let’s swap recommendations: ${SITE}/u/${username}`;
export const groupLink = (code: string) => `${SITE}/join/${code}`;
export const groupInviteText = (group: string, code: string) => `Join “${group}” on Movie Tracker: ${groupLink(code)}`;

/** The secret part of a group link, from the whole link or the code alone. */
export const groupCode = (text: string) => text.trim().toLowerCase().match(/(?:^|\/join\/)([0-9a-f]{32})\/?(?:[?#].*)?$/)?.[1] ?? null;

/** The page an invitation link leads to, or null for any other link. */
export function invitedTo(url: string | null) {
  const username = url?.match(/\/u\/([a-z0-9._]{3,20})\/?(?:[?#].*)?$/i)?.[1]?.toLowerCase();
  if (username) return `/u/${username}` as const;
  const code = url?.includes('/join/') ? groupCode(url) : null;
  return code ? (`/join/${code}` as const) : null;
}
