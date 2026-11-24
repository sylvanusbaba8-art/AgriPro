/** Groups thousands with plain spaces: 250000 -> "250 000". */
export function formatNumber(value: number | null | undefined): string {
  const n = Math.round(Number(value) || 0);
  const abs = Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return n < 0 ? `-${abs}` : abs;
}

export function formatFCFA(value: number | null | undefined): string {
  return `${formatNumber(value)} FCFA`;
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "0 %";
  return `${value.toFixed(1).replace(".", ",")} %`;
}

/** "2026-12-31" -> "31/12/2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

/** Local calendar date as ISO yyyy-mm-dd. */
export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function telHref(phone: string | null | undefined): string | undefined {
  if (!phone) return undefined;
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : undefined;
}
