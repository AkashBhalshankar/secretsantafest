import * as XLSX from 'xlsx';

/**
 * Returns every sheet so the UI can let the user pick one.
 * Merged cells are filled down/across with the merged value.
 * Hidden-empty sheets are dropped.
 */
export function parseXlsx(data) {
  const wb = XLSX.read(data, { type: 'array', cellDates: true });
  const sheets = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    for (const m of ws['!merges'] || []) {
      const origin = ws[XLSX.utils.encode_cell(m.s)];
      if (!origin) continue;
      for (let r = m.s.r; r <= m.e.r; r++) {
        for (let c = m.s.c; c <= m.e.c; c++) {
          const addr = XLSX.utils.encode_cell({ r, c });
          if (!ws[addr]) ws[addr] = { ...origin };
        }
      }
    }
    const rows = XLSX.utils
      .sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: false })
      .map((r) => r.map((c) => String(c ?? '').trim()));
    if (rows.some((r) => r.some(Boolean))) sheets.push({ name, rows });
  }
  return sheets;
}
