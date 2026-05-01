/**
 * Utility formatters used across the dashboard.
 */

/**
 * Get initials from a full name (max 2 chars).
 * @param {string} name
 * @returns {string}
 */
export function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0].toUpperCase())
    .slice(0, 2)
    .join('');
}

/**
 * Format a URL to display without https:// prefix.
 * @param {string} url
 * @returns {string}
 */
export function formatUrl(url = '') {
  return url.replace(/^https?:\/\/(www\.)?/, '');
}

/**
 * Truncate text to a max length with ellipsis.
 * @param {string} text
 * @param {number} maxLen
 * @returns {string}
 */
export function truncate(text = '', maxLen = 120) {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen).trimEnd() + '…';
}

/**
 * Format a date string like "Jan 2022" or "2022" to a readable label.
 * @param {string} dateStr
 * @param {boolean} isCurrent
 * @returns {string}
 */
export function formatDateRange(startDate = '', endDate = '', isCurrent = false) {
  const end = isCurrent ? 'Present' : endDate || '';
  if (!startDate && !end) return '—';
  if (!startDate) return end;
  if (!end) return startDate;
  return `${startDate} — ${end}`;
}

/**
 * Capitalize first letter of each word.
 * @param {string} str
 * @returns {string}
 */
export function titleCase(str = '') {
  return str.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Count filled vs total fields in a resume parsedData object.
 * Returns a completion percentage.
 * @param {Object} parsedData
 * @returns {number} 0-100
 */
export function getProfileCompleteness(parsedData) {
  if (!parsedData) return 0;
  const checks = [
    parsedData.firstName,
    parsedData.lastName,
    parsedData.email,
    parsedData.phone,
    parsedData.location?.city,
    parsedData.links?.linkedin,
    parsedData.skills?.length > 0,
    parsedData.workExperience?.length > 0,
    parsedData.education?.length > 0,
  ];
  const filled = checks.filter(Boolean).length;
  return Math.round((filled / checks.length) * 100);
}
