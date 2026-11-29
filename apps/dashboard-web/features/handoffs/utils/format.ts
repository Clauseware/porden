export function formatTime(value: string) {
  return new Date(value).toLocaleString();
}

/** Machine values such as `awaiting_approval` shown as words. */
export function humanize(value: string) {
  return value.replaceAll('_', ' ');
}
