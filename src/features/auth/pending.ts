// Kept in memory only, between the age screen and the first login.
let birthDate: string | null = null;

export const pendingBirthDate = {
  get: () => birthDate,
  set: (value: string | null) => {
    birthDate = value;
  },
};
