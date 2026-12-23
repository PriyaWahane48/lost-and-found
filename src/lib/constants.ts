import type { CampusLocation, Category } from '../types';

export const CATEGORIES: readonly Category[] = [
  'Electronics',
  'ID Card',
  'Keys',
  'Wallet',
  'Books',
  'Clothing',
  'Bag',
  'Other',
] as const;

export const LOCATIONS: readonly CampusLocation[] = [
  'Main Library',
  'Canteen',
  'Academic Block',
  'Auditorium',
  'Parking Area',
  'Main Gate',
  'Hostel',
  'Sports Ground',
  'Other',
] as const;

export const PAGE_SIZE = 10;
export const REFRESH_INTERVAL_MS = 30_000;
export const MAX_IMAGE_DIMENSION = 800;
export const MAX_BASE64_LENGTH = 1_900_000;
export const SESSION_STORAGE_KEY = 'campus_lf_student_id';
export const POSTER_NAME_KEY = 'campus_lf_last_name';

export const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'near',
  'lost',
  'found',
  'item',
  'my',
  'in',
  'on',
  'at',
  'of',
  'to',
  'a',
  'an',
  'is',
  'was',
]);
