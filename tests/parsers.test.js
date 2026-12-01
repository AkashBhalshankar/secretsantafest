import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { parseInput } from '../core/parser/index.js';
import { parseCsv, parseText } from '../core/parser/text.js';
import { detect } from '../core/detect.js';

const names = (rows) => detect(rows).people.map((p) => p.name);

test('csv: header, quotes, commas in cells, BOM, CRLF', () => {
  const csv = '﻿Name,Email,Team\r\n"Kumar, Ravi",r@x.com,Eng\r\n"Asha ""A"" Rao",a@x.com,HR\r\n';
  const rows = parseCsv(csv);
  assert.deepEqual(rows[1], ['Kumar, Ravi', 'r@x.com', 'Eng']);
  assert.deepEqual(names(rows), ['Kumar, Ravi', 'Asha "A" Rao']);
});

test('csv: semicolon and tab delimiters are sniffed', () => {
  assert.deepEqual(parseCsv('Name;Team\nA;X\nB;Y')[1], ['A', 'X']);
  assert.deepEqual(parseCsv('Name\tTeam\nA\tX\nB\tY')[2], ['B', 'Y']);
});

test('text: one name per line, bullets and numbering stripped', () => {
  const rows = parseText('1. Ravi Kumar\n2) Asha\n- Meera\n\n• Dev');
  assert.deepEqual(rows.flat(), ['Ravi Kumar', 'Asha', 'Meera', 'Dev']);
});

test('text: pasted table with delimiters becomes columns', () => {
  const rows = parseText('Name, Team\nRavi, Eng\nAsha, HR');
  assert.equal(detect(rows).people[1].team, 'HR');
});

test('parseInput: pasted string without a filename', async () => {
  const r = await parseInput({ data: 'Ravi\nAsha\nMeera' });
  assert.equal(r.sheets[0].rows.length, 3);
});

test('xlsx: multiple sheets returned, merged cells filled, empty sheet dropped', async () => {
  const wb = XLSX.utils.book_new();
  const s1 = XLSX.utils.aoa_to_sheet([
    ['Name', 'Email', 'Department'],
    ['Ravi', 'r@x.com', 'Eng'],
    ['Asha', 'a@x.com', 'Eng'],
  ]);
  s1['!merges'] = [{ s: { r: 1, c: 2 }, e: { r: 2, c: 2 } }];
  delete s1.C3; // merged cell below origin is blank in real files
  XLSX.utils.book_append_sheet(wb, s1, 'People');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Notes'], ['hello']]), 'Notes');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[]]), 'Empty');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const r = await parseInput({ name: 'team.xlsx', data: buf });
  assert.deepEqual(r.sheets.map((s) => s.name), ['People', 'Notes']);
  assert.match(r.warnings[0], /several sheets/);
  const people = detect(r.sheets[0].rows).people;
  assert.deepEqual(people.map((p) => [p.name, p.team]), [['Ravi', 'Eng'], ['Asha', 'Eng']]);
});

test('xls (legacy binary) is read', async () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Name'], ['Ravi'], ['Asha']]), 'S');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'biff8' });
  const r = await parseInput({ name: 'old.xls', data: buf });
  assert.deepEqual(names(r.sheets[0].rows), ['Ravi', 'Asha']);
});

async function makeDocx(bodyXml) {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${bodyXml}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}
const p = (t) => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`;
const cell = (t) => `<w:tc>${p(t)}</w:tc>`;

test('docx: paragraphs, one person per line', async () => {
  const buf = await makeDocx(p('Ravi Kumar') + p('Asha') + p('Meera'));
  const r = await parseInput({ name: 'list.docx', data: buf });
  assert.deepEqual(r.sheets[0].rows.flat(), ['Ravi Kumar', 'Asha', 'Meera']);
});

test('docx: table keeps columns', async () => {
  const row = (...c) => `<w:tr>${c.map(cell).join('')}</w:tr>`;
  const buf = await makeDocx(`<w:tbl>${row('Name', 'Team')}${row('Ravi', 'Eng')}${row('Asha', 'HR')}</w:tbl>`);
  const r = await parseInput({ name: 'table.docx', data: buf });
  const people = detect(r.sheets[0].rows).people;
  assert.deepEqual(people.map((x) => [x.name, x.team]), [['Ravi', 'Eng'], ['Asha', 'HR']]);
});

function makePdf(lines) {
  const content = lines
    .map(([x, y, t]) => `BT /F1 12 Tf ${x} ${y} Td (${t}) Tj ET`)
    .join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => {
    out += `${String(o).padStart(10, '0')} 00000 n \n`;
  });
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

test('pdf: text lines with columns are recovered', async () => {
  const buf = makePdf([
    [50, 700, 'Name'], [250, 700, 'Team'],
    [50, 680, 'Ravi Kumar'], [250, 680, 'Eng'],
    [50, 660, 'Asha Rao'], [250, 660, 'HR'],
  ]);
  const r = await parseInput({ name: 'people.pdf', data: buf });
  assert.equal(r.warnings.length, 0);
  const people = detect(r.sheets[0].rows).people;
  assert.deepEqual(people.map((x) => [x.name, x.team]), [['Ravi Kumar', 'Eng'], ['Asha Rao', 'HR']]);
});

test('pdf: no text layer warns about scanned PDF', async () => {
  const r = await parseInput({ name: 'scan.pdf', data: makePdf([]) });
  assert.match(r.warnings[0], /scanned/i);
});

test('unsupported type gives a clear error', async () => {
  await assert.rejects(() => parseInput({ name: 'a.exe', data: 'x' }), /Unsupported file type/);
});
