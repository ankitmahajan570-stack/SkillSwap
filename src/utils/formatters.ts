export function formatISTDate(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatISTTime(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatISTDateTime(iso: string): string {
  return `${formatISTDate(iso)} · ${formatISTTime(iso)} IST`;
}

export function getShortBookingId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

export function toISTIsoFromLocalInputs(dateStr: string, timeStr: string): string {
  // dateStr: YYYY-MM-DD, timeStr: HH:mm -> explicit +05:30 IST offset
  return `${dateStr}T${timeStr}:00+05:30`;
}
