// Small RFC-style CSV parser: quoted commas, escaped quotes, CRLF and BOM.
export function parseCSV(input) {
  const records = []; let row = [], value = '', quoted = false;
  const source = input.replace(/^\uFEFF/, '');
  function endRow() {
    row.push(value); value = '';
    if (row.some(cell => cell !== '')) records.push(row);
    row = [];
  }
  for (let i=0; i<source.length; i++) {
    const c=source[i];
    if (c === '"') {
      if (quoted && source[i+1] === '"') { value+='"'; i++; }
      else quoted=!quoted;
    } else if (!quoted && c === ',') { row.push(value); value=''; }
    else if (!quoted && (c === '\n' || c === '\r')) {
      if (c==='\r' && source[i+1]==='\n') i++;
      endRow();
    } else value += c;
  }
  if (quoted) throw new Error('Unclosed quoted field');
  if (row.length || value) endRow();
  const header = records.shift() || [];
  return records.map((cells,i) => {
    if (cells.length !== header.length) throw new Error('Invalid CSV row '+(i+2));
    return Object.fromEntries(header.map((key,j) => [key.trim(), cells[j].trim()]));
  });
}
