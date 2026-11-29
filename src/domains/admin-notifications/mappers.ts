/**
 * Formats ISO date to Vietnam locale string: dd/MM/yyyy HH:mm
 */
export function formatVnDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '—';
  }
}

/**
 * Generates an automatic slugified dedupeKey suggestion from title and current date:
 * e.g. "Bảo trì hệ thống 28/11" -> "bao-tri-he-thong-28-11-2026-11-27"
 */
export function generateDedupeKey(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 35);
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return slug ? `${slug}-${datePart}` : `system-notif-${datePart}`;
}

/**
 * Validates whether a dedupeKey complies with backend pattern `^[a-z0-9-]{3,100}$`
 */
export function isValidDedupeKey(key: string): boolean {
  return /^[a-z0-9-]{3,100}$/.test(key);
}

/**
 * Calculates read percentage rounded to 1 decimal place
 */
export function calculateReadRate(readCount: number, recipientCount: number): number {
  if (recipientCount <= 0) return 0;
  return Math.round((readCount / recipientCount) * 1000) / 10;
}
