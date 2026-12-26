/**
 * Case-insensitive form of a string for searching in English and Turkish.
 * Plain lower-casing turns "İ" into "i" plus a combining dot, so "ilkel" would
 * not find "İlkel"; the dotted and dotless i are therefore treated as one.
 */
export function searchKey(text) {
  return text.replace(/[İIı]/g, 'i').toLowerCase();
}
