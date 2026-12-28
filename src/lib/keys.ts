export const profileKey = (userId: string | undefined) => ['profile', userId] as const;
export const libraryKey = (userId: string | undefined) => ['library', userId] as const;
