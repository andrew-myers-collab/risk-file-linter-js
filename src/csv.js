'use strict';
// Small CSV reader and writer. Same behavior as the common "excel" dialect.

// Parse text into records (arrays of strings). A blank line gives an empty record.
function parseCsv(text) {
  const records = [];
  let record = [];
  let field = '';
  let inQuotes = false;
  let started = false; // true when the current record has any character
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else { inQuotes = false; }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === '') {
      inQuotes = true;
      started = true;
    } else if (ch === ',') {
      record.push(field);
      field = '';
      started = true;
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      if (started) record.push(field);
      records.push(record);
      record = [];
      field = '';
      started = false;
    } else {
      field += ch;
      started = true;
    }
  }
  if (started) {
    record.push(field);
    records.push(record);
  }
  return records;
}

function quote(value) {
  const s = String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Write columns and rows as CSV with LF line ends and no final line end.
function writeCsv(columns, rows) {
  const lines = [columns.map(quote).join(',')];
  for (const row of rows) lines.push(columns.map((c) => quote(row[c])).join(','));
  return lines.join('\n');
}

module.exports = { parseCsv, writeCsv };
