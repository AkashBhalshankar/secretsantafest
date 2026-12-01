import * as XLSX from 'xlsx';
const rows = [
  ['Name', 'Email', 'Team', 'Location', 'WhatsApp no.', 'Wishlist'],
  ['Asha Rao', 'asha@company.com', 'Engineering', 'Pune', '919800000001', 'Books'],
  ['Ravi Kumar', 'ravi@company.com', 'HR', 'Delhi', '919800000002', 'Coffee'],
  ['Meera Nair', 'meera@company.com', 'Sales', 'Pune', '919800000003', 'Plants'],
];
const ws = XLSX.utils.aoa_to_sheet(rows);
ws['!cols'] = [20, 26, 16, 14, 16, 20].map((wch) => ({ wch }));
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'People');
import('node:fs').then((fs) => fs.writeFileSync('web/public/secretsantafest-template.xlsx', XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })));
const csv = rows.map((r) => r.join(',')).join('\n') + '\n';
(await import('node:fs')).writeFileSync('web/public/secretsantafest-template.csv', csv);
console.log('templates written');
