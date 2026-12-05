/**
 * Static school identity and enumerations.
 * No secrets, no network configuration, no Veritas knowledge.
 */

export const SCHOOL = {
  name: "Madrasatus Sahaba Li Tahfizul Qur'an",
  initials: 'MS',
  headOfSchool: 'Sheikh Abdullahi Babayo',
  admissionOfficer: 'Admission Officer',
} as const;

export const CLASSES = [
  'Thanawiyyah 1',
  'Thanawiyyah 2',
  'Thanawiyyah 3',
  'Thanawiyyah 4',
  'Thanawiyyah 5',
  'Thanawiyyah 6',
] as const;

export type ClassName = (typeof CLASSES)[number];

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
