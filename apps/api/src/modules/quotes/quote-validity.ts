// Vendors pick a date, stored as its first moment, and the quote is valid through that day
const DAY_MS = 86_400_000;

// A deadline is stored the same way, so a reply on its last day is still on time
export function isAfterDay(moment: Date, day: Date): boolean {
  return moment.getTime() >= day.getTime() + DAY_MS;
}

export function earliestValidDate(): Date {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return today;
}
