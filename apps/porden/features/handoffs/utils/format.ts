export function formatTime(value: string) {
  return new Date(value).toLocaleString();
}

/** First letters of the first two words, for the account button. */
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0]?.toUpperCase() ?? '')
    .join('');
}

/** Machine values such as `awaiting_approval` shown as words. */
export function humanize(value: string) {
  return value.replaceAll('_', ' ');
}
