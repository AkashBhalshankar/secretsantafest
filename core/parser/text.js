// CSV / TSV / pasted-text parsing. No DOM, no dependencies.

/** RFC-4180-ish CSV parser (quotes, escaped quotes, newlines inside quotes). */
export function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Pick the delimiter that appears most consistently across the first lines. */
export function sniffDelimiter(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 10);
  if (!lines.length) return null;
  let best = null;
  let bestScore = 0;
  for (const d of [',', '\t', ';', '|']) {
    const counts = lines.map((l) => l.split(d).length - 1);
    const min = Math.min(...counts);
    if (min > 0 && min * lines.length > bestScore) {
      best = d;
      bestScore = min * lines.length;
    }
  }
  return best;
}

export function parseCsv(text) {
  text = stripBom(text);
  const d = sniffDelimiter(text) ?? ',';
  return parseDelimited(text, d);
}

const BULLET = /^\s*(?:[-*•●◦]|\d{1,3}[.)])\s+/;

/**
 * Plain text / pasted text. If lines look delimited, parse as a table;
 * otherwise treat each line as one person (bullets and numbering stripped).
 */
export function parseText(text) {
  text = stripBom(text);
  const d = sniffDelimiter(text);
  if (d) return parseDelimited(text, d);
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(BULLET, '').trim())
    .filter(Boolean)
    .map((l) => [l]);
}
