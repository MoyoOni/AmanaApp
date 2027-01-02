// Vendors pick a date, stored as its first moment, and the quote is valid through that day
export function earliestValidDate(): Date {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return today;
}
