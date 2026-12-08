/** Row ranges of the server-side pages, for the "Viewing 1–10 of N" selector. */
export function pageRanges(total: number, limit: number) {
  return Array.from({ length: Math.max(1, Math.ceil(total / limit)) }, (_, index) => ({
    label: `${index * limit + 1}–${Math.min((index + 1) * limit, total)}`,
    value: index + 1,
  }));
}
