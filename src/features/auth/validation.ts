export const passwordRules = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { label: 'One number', test: (p: string) => /\d/.test(p) },
];
export const isStrongPassword = (p: string) => passwordRules.every((rule) => rule.test(p));

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export const cleanUsername = (value: string) => value.trim().replace(/^@/, '').toLowerCase();
export const isUsername = (value: string) => /^[a-z0-9._]{3,20}$/.test(value);

/** Returns YYYY-MM-DD, or null when the date does not exist or is in the future. */
export function toBirthDate(day: string, month: string, year: string, today = new Date()): string | null {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return null;
  const [d, m, y] = [Number(day), Number(month), Number(year)];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  if (y < today.getFullYear() - 120 || date.getTime() > today.getTime()) return null;
  return date.toISOString().slice(0, 10);
}

/** The same check, for the date something was watched. */
export const toPastDate = toBirthDate;

export function isAdult(birthDate: string, today = new Date()): boolean {
  const [y = 0, m = 0, d = 0] = birthDate.split('-').map(Number);
  const age = today.getFullYear() - y;
  const hadBirthday = today.getMonth() + 1 > m || (today.getMonth() + 1 === m && today.getDate() >= d);
  return (hadBirthday ? age : age - 1) >= 18;
}

export function maskEmail(email: string) {
  const [name = '', domain = ''] = email.split('@');
  return `${name.slice(0, 1)}••••@${domain}`;
}
