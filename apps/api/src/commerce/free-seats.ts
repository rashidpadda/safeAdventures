/** A departure's seats still for sale, as a database expression for an atomic update. */
export const FREE_SEATS = {
  $subtract: ['$capacity', { $add: ['$booked', '$held', { $ifNull: ['$partnerHold', 0] }] }],
};
