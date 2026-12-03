/** Business types, in the order the select lists them. Keys match the API values (TODO(you): confirm). */
export const BUSINESS_TYPES = [
  'restaurant',
  'cafe',
  'grocery',
  'minimarket',
  'pharmacy',
  'clothing',
  'furniture',
  'cosmetics',
  'accessories',
  'electronics',
  'salon',
  'retail',
] as const;

export type BusinessType = (typeof BUSINESS_TYPES)[number];

/** Longest business name, in both languages. */
export const NAME_MAX_LENGTH = 200;
