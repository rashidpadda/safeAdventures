/**
 * The link box takes an https link or an uploaded photo's path, nothing else. Other text is kept,
 * marked so that no rule can mistake it for a library name.
 */
const NOT_A_LINK = '?';
const isLink = (text: string) => text.startsWith('https://') || text.startsWith('/v1/assets/');

export function keyOfLink(typed: string): string {
  return typed === '' || isLink(typed) ? typed : `${NOT_A_LINK}${typed}`;
}

/** What the box shows for the tour's photo. Empty for a library photo. */
export function linkOfKey(key: string): string {
  if (key.startsWith(NOT_A_LINK)) return key.slice(NOT_A_LINK.length);
  return isLink(key) ? key : '';
}
