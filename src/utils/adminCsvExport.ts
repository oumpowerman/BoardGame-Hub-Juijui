/**
 * Shared CSV export helper for TabletopNexus Admin Center.
 * Escapes spreadsheet formula prefixes (=, +, -, @, tab, CR) to guard against CSV formula injection
 * and prepends a UTF-8 BOM so Thai text renders cleanly when opened in Microsoft Excel.
 */

export function escapeAdminCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAdminCsvContent(
  headers: string[],
  rows: Array<Array<unknown>>
): string {
  const lines = [
    headers.map(escapeAdminCsvCell).join(','),
    ...rows.map((row) => row.map(escapeAdminCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadAdminCsvFile(
  filenamePrefix: string,
  headers: string[],
  rows: Array<Array<unknown>>
): void {
  const csv = buildAdminCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
