/** A package or extra is on sale unless it was switched off; rows from before have no flag. */
export const ON_SALE = { isActive: { $ne: false } } as const;

export const isOnSale = (row: { isActive?: boolean }) => row.isActive !== false;
