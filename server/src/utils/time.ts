export function clinicLocalDate(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(instant);
  const value = (kind: string) => parts.find(part => part.type === kind)?.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}

export function isoUtc(instant: Date): string {
  return instant.toISOString();
}
