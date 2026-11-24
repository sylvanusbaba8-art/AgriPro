/** Lowercase, strip accents and collapse whitespace — used for matching names and headers. */
export function normalizeText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * FCFA amounts have no decimals. Accepts "250 000", "250.000", "250,000 FCFA", 250000.
 * Returns null when no digits are present.
 */
export function parseAmount(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : null;
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  // Drop a trailing decimal part like ",00" or ".50" (2 digits or fewer after the last separator).
  const withoutDecimals = raw.replace(/[.,]\d{1,2}(?=\s*(fcfa|xof|f)?\s*$)/i, "");
  const digits = withoutDecimals.replace(/[^\d-]/g, "");
  if (!/\d/.test(digits)) return null;
  const n = Number(digits);
  return Number.isFinite(n) ? n : null;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function validYMD(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Accepts Date objects, Excel serial numbers, dd/mm/yyyy, dd-mm-yy, yyyy-mm-dd. Returns ISO or null. */
export function parseDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return validYMD(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  if (typeof value === "number" && value > 20000 && value < 80000) {
    // Excel serial (1900 system): day 25569 = 1970-01-01
    const dt = new Date(Math.round((value - 25569) * 86_400_000));
    return validYMD(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  const s = String(value ?? "").trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return validYMD(Number(m[1]), Number(m[2]), Number(m[3]));
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    return validYMD(y, Number(m[2]), Number(m[1]));
  }
  if (/^\d{5}$/.test(s)) return parseDate(Number(s));
  return null;
}

/** Pick the first header index whose normalized text matches one of the synonyms. */
export function guessColumn(header: unknown[], synonyms: string[]): number | undefined {
  const norm = header.map(normalizeText);
  for (const syn of synonyms) {
    const target = normalizeText(syn);
    const exact = norm.findIndex((h) => h === target);
    if (exact >= 0) return exact;
  }
  for (const syn of synonyms) {
    const target = normalizeText(syn);
    const partial = norm.findIndex((h) => h.includes(target));
    if (partial >= 0) return partial;
  }
  return undefined;
}
