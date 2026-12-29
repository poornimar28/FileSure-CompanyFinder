import { readFile, writeFile } from 'node:fs/promises';
import { parseCSV } from '../src/csv.js';
const csv = await readFile(new URL('../data/companies.csv', import.meta.url), 'utf8');
const rows = parseCSV(csv);
const required = ['company_number','name','old_name','state','incorporated','status','paid_up_capital_inr'];
if (!rows.length || required.some(key => !(key in rows[0]))) throw new Error('Unexpected CSV columns');
if (new Set(rows.map(c=>c.company_number)).size !== rows.length) throw new Error('Duplicate company number');
await writeFile(new URL('../data/companies.js', import.meta.url), '/* Generated from companies.csv. Run npm run prepare-data after replacing CSV. */\nexport default '+JSON.stringify(rows)+';\n');
console.log('Prepared '+rows.length+' companies.');
