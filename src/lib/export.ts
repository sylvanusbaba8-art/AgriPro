export interface ExportColumn<T> {
  header: string;
  value: (row: T) => string | number;
}

function csvCell(v: string | number): string {
  const s = String(v ?? "");
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Semicolon-separated with BOM so Excel (French locale) opens it correctly. */
export function toCSV<T>(rows: T[], columns: ExportColumn<T>[]): string {
  const lines = [columns.map((c) => csvCell(c.header)).join(";")];
  for (const r of rows) lines.push(columns.map((c) => csvCell(c.value(r))).join(";"));
  return "\uFEFF" + lines.join("\r\n");
}

export function downloadBlob(content: BlobPart, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCSV<T>(rows: T[], columns: ExportColumn<T>[], filename: string) {
  downloadBlob(toCSV(rows, columns), filename, "text/csv;charset=utf-8");
}

export async function downloadPDF<T>(
  title: string,
  subtitle: string,
  rows: T[],
  columns: ExportColumn<T>[],
  filename: string,
) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setFontSize(16);
  doc.text(title, 40, 40);
  doc.setFontSize(10);
  doc.text(subtitle, 40, 58);
  autoTable(doc, {
    startY: 72,
    head: [columns.map((c) => c.header)],
    // jsPDF's default font lacks the narrow no-break space; plain strings only.
    body: rows.map((r) => columns.map((c) => String(c.value(r)))),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [46, 74, 52] },
    alternateRowStyles: { fillColor: [244, 241, 230] },
  });
  doc.save(filename);
}
