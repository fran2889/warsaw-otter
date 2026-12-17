export function formatPln(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const text = Number.isInteger(rounded)
    ? new Intl.NumberFormat('en-US').format(rounded)
    : new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
        rounded,
      );
  return `${text} zł`;
}

export function formatCostRange(min: number, max: number): string {
  if (min === max) return formatPln(min);
  return `${new Intl.NumberFormat('en-US').format(min)}–${max} zł`;
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
}

export function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Lowercase, strip Polish diacritics and accents so "lazienki" finds "Łazienki". */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
