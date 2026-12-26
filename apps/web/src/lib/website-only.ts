/**
 * What the earlier forms save to `PUT /v1/admin/site`. They hold the whole document as they read it,
 * so sending the business settings back could undo a change made since, such as a booking pause.
 */
export function websiteOnly<Document extends object>(
  document: Document,
): Omit<Document, 'business' | 'updatedAt'> {
  const website = { ...document } as Record<string, unknown>;
  delete website.business;
  delete website.updatedAt;
  return website as Omit<Document, 'business' | 'updatedAt'>;
}
