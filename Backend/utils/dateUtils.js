/**
 * Returns the number of days between two dates
 */
const daysBetween = (dateA, dateB) => {
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((new Date(dateB) - new Date(dateA)) / msPerDay);
};

/**
 * Returns how many days until a future date (negative if past)
 */
const daysUntil = (date) => daysBetween(new Date(), new Date(date));

/**
 * Checks if a lease is expiring within N days
 */
const isExpiringSoon = (endDate, days = 30) => {
  const remaining = daysUntil(endDate);
  return remaining >= 0 && remaining <= days;
};

/**
 * Checks if a date is in the past
 */
const isOverdue = (date) => new Date(date) < new Date();

/**
 * Formats a Date to Nigerian date style: "14th September, 2024"
 */
const formatNigerianDate = (date) => {
  const d = new Date(date);
  const day = d.getDate();
  const suffix =
    day % 10 === 1 && day !== 11
      ? 'st'
      : day % 10 === 2 && day !== 12
      ? 'nd'
      : day % 10 === 3 && day !== 13
      ? 'rd'
      : 'th';
  const month = d.toLocaleString('en-NG', { month: 'long' });
  const year = d.getFullYear();
  return `${day}${suffix} ${month}, ${year}`;
};

/**
 * Returns a date N days from now
 */
const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

/**
 * Determines lease status based on dates
 */
const resolveLeaseStatus = (startDate, endDate, currentStatus) => {
  if (['terminated', 'renewal_sent'].includes(currentStatus)) return currentStatus;
  const now = new Date();
  if (new Date(endDate) < now) return 'expired';
  if (new Date(startDate) > now) return 'pending';
  return 'active';
};

module.exports = {
  daysBetween,
  daysUntil,
  isExpiringSoon,
  isOverdue,
  formatNigerianDate,
  addDays,
  resolveLeaseStatus,
};