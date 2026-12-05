/**
 * PowerSchool (PowerTeacher Pro) score export.
 *
 * Adds a "PowerSchool" menu to the Sheet. "Export scores..." opens a dialog for the
 * tab you're on, where you can download one assignment's CSV, or a zip with one CSV
 * per assignment. With one tab per class, open the class's tab before exporting.
 * Files download straight to your computer; nothing is saved to Google Drive.
 *
 * Each CSV is student number, name (Last, First) and points, ready for gear icon >
 * Import Scores. The column used to identify students is set by STUDENT_HEADERS below.
 *
 * Install: Extensions > Apps Script, paste this file, save, reload the Sheet.
 *
 * @OnlyCurrentDoc  Limits the script to this spreadsheet only.
 */

// ---- Configure to match your Sheet ----
const HEADER_ROW = 1;               // row with column headers
// Accepted headers for the column that identifies each student in the CSV
// (matched case-insensitively). To match on last name instead, use: ['Last Name']
const STUDENT_HEADERS = ['Student ID', 'Student IDs', 'Student Number', 'Student Num', 'ID'];
// Other columns that are not assignments. Name columns also label rows in messages.
const NAME_HEADERS = ['First Name', 'Last Name', 'Student Name', 'Name'];
const ID_HEADERS = ['Student ID', 'Student IDs', 'Student Number', 'Student Num', 'ID'];
const INCLUDE_HEADER = true;        // with a header row, leave "Include First Row" unchecked
const ID_COLUMN_NAME = 'Student Number'; // CSV header for the student column
const NAME_COLUMN_NAME = 'Student Name'; // CSV header for the "Last, First" name column
const SCORE_COLUMN_NAME = 'Points';      // CSV header for the score column

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('PowerSchool')
    .addItem('Export scores...', 'showExportDialog')
    .addToUi();
}

// ---- Dialog ----

function showExportDialog() {
  const sheetName = SpreadsheetApp.getActiveSheet().getName();
  const names = readGrades_(sheetName).assignments;
  const options = names
    .map(function (n) { return '<option>' + escapeHtml_(n) + '</option>'; })
    .join('');
  const html = HtmlService.createHtmlOutput(
    '<style>body{font-family:Arial,sans-serif;font-size:14px}' +
    'select{width:100%;padding:6px;margin:8px 0 12px}button{padding:6px 12px;margin:0 6px 6px 0}' +
    '#msg{margin-top:12px;white-space:pre-line;max-height:150px;overflow:auto}</style>' +
    '<p>Tab: <b>' + escapeHtml_(sheetName) + '</b></p>' +
    '<label for="a">Assignment</label>' +
    '<select id="a">' + options + '</select>' +
    '<button onclick="downloadOne()">Download CSV</button>' +
    '<button onclick="downloadAll()">Download all assignments (zip)</button>' +
    '<div id="msg"></div>' +
    '<script>' +
    'var tab=' + JSON.stringify(sheetName).replace(/</g, '\\u003c') + ';' +
    'var msg=document.getElementById("msg");' +
    'function save(blob,name){' +
    '  var a=document.createElement("a");' +
    '  a.href=URL.createObjectURL(blob); a.download=name;' +
    '  document.body.appendChild(a); a.click(); a.remove();' +
    '}' +
    'function busy(on){' +
    '  var b=document.querySelectorAll("button");' +
    '  for(var i=0;i<b.length;i++)b[i].disabled=on;' +
    '  if(on)msg.textContent="Working...";' +
    '}' +
    'function done(text){busy(false);msg.textContent=text;}' +
    'function fail(e){done(e.message);}' +
    'function downloadOne(){' +
    '  busy(true);' +
    '  google.script.run.withFailureHandler(fail).withSuccessHandler(function(r){' +
    '    save(new Blob([r.csv],{type:"text/csv"}),r.fileName); done(r.summary);' +
    '  }).exportOne(document.getElementById("a").value,tab);' +
    '}' +
    'function downloadAll(){' +
    '  busy(true);' +
    '  google.script.run.withFailureHandler(fail).withSuccessHandler(function(r){' +
    '    var bin=atob(r.zipBase64), bytes=new Uint8Array(bin.length);' +
    '    for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);' +
    '    save(new Blob([bytes],{type:"application/zip"}),r.fileName); done(r.summary);' +
    '  }).exportAll(tab);' +
    '}' +
    '</script>'
  ).setWidth(460).setHeight(350);
  SpreadsheetApp.getUi().showModalDialog(html, 'Export to PowerSchool');
}

/** Called from the dialog. Returns one assignment's CSV text. */
function exportOne(name, sheetName) {
  return buildExport_(readGrades_(sheetName), name);
}

/** Called from the dialog. Returns a zip of every assignment's CSV, base64-encoded. */
function exportAll(sheetName) {
  const data = readGrades_(sheetName);
  const used = {};
  const blobs = [], report = [];
  data.assignments.forEach(function (name) {
    const result = buildExport_(data, name);
    let fileName = result.fileName;
    for (let n = 2; used[fileName.toLowerCase()]; n++) {
      fileName = result.fileName.replace(/\.csv$/, '_' + n + '.csv');
    }
    used[fileName.toLowerCase()] = true;
    blobs.push(Utilities.newBlob(result.csv, 'text/csv', fileName));
    report.push(result.summary);
  });
  const zipName = lowerFileName_('PowerSchool exports ' + safeFileName_(sheetName) + ' ' +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HHmm')) + '.zip';
  const zip = Utilities.zip(blobs, zipName);
  return {
    zipBase64: Utilities.base64Encode(zip.getBytes()),
    fileName: zipName,
    summary: blobs.length + ' files in ' + zipName + '\n\n' + report.join('\n'),
  };
}

// ---- Core ----

/** Reads the named tab (the tab that was active when the dialog opened). */
function readGrades_(sheetName) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(sheetName);
  if (!sheet) throw new Error('Tab "' + sheetName + '" not found. Was it renamed or deleted?');
  return parseGrades_(sheet.getDataRange().getValues());
}

/** Splits raw sheet values into headers, rows, the ID column and assignment names. */
function parseGrades_(values) {
  const headers = values[HEADER_ROW - 1].map(function (h) { return String(h).trim(); });
  const keyCol = findHeader_(headers, STUDENT_HEADERS);
  if (keyCol === -1) {
    throw new Error(
      'No "' + STUDENT_HEADERS[0] + '" column found in row ' + HEADER_ROW +
      '. Add that column header, then try again.'
    );
  }
  const nameCols = NAME_HEADERS
    .map(function (h) { return findHeader_(headers, [h]); })
    .filter(function (i) { return i !== -1; });
  const idCols = ID_HEADERS
    .map(function (h) { return findHeader_(headers, [h]); })
    .filter(function (i) { return i !== -1; });
  const assignments = headers.filter(function (h, i) {
    return h && i !== keyCol && nameCols.indexOf(i) === -1 && idCols.indexOf(i) === -1;
  });
  return {
    headers: headers,
    rows: values.slice(HEADER_ROW),
    keyCol: keyCol,
    nameCols: nameCols,
    lastCol: findHeader_(headers, ['Last Name']),
    firstCol: findHeader_(headers, ['First Name']),
    assignments: assignments,
  };
}

/** Builds one assignment's CSV. Blank or non-numeric scores are left out. */
function buildExport_(data, name) {
  const col = data.headers.indexOf(String(name).trim());
  if (col === -1) throw new Error('Assignment "' + name + '" not found.');

  const keyHeader = data.headers[data.keyCol];
  const lines = INCLUDE_HEADER ? [[ID_COLUMN_NAME, NAME_COLUMN_NAME, SCORE_COLUMN_NAME]] : [];
  let exported = 0, invalid = 0;
  const missingKey = [], seen = {}, duplicates = [];
  data.rows.forEach(function (row, r) {
    const raw = row[col];
    if (raw === '' || raw === null) return; // blank: nothing to import
    const score = typeof raw === 'number' ? raw : Number(String(raw).trim());
    if (String(raw).trim() === '' || isNaN(score)) { invalid++; return; }
    const key = String(row[data.keyCol]).trim();
    if (!key) { missingKey.push(rowLabel_(data, row, r)); return; }
    if (seen[key.toLowerCase()] && duplicates.indexOf(key) === -1) duplicates.push(key);
    seen[key.toLowerCase()] = true;
    lines.push([key, studentName_(data, row), score]);
    exported++;
  });

  let summary = data.headers[col] + ': ' + exported + ' scores';
  if (invalid) summary += ', ' + invalid + ' non-numeric skipped';
  if (missingKey.length) summary += '\n  Not exported, no ' + keyHeader + ': ' + missingKey.join('; ');
  if (duplicates.length) summary += '\n  Check in PowerSchool, shared ' + keyHeader + ': ' + duplicates.join('; ');

  return {
    csv: lines.map(function (r) { return r.map(csvCell_).join(','); }).join('\r\n'),
    fileName: lowerFileName_(safeFileName_(data.headers[col])) + '.csv',
    summary: summary,
  };
}

// ---- Helpers ----

function findHeader_(headers, candidates) {
  const wanted = candidates.map(function (c) { return c.toLowerCase(); });
  for (let i = 0; i < headers.length; i++) {
    if (wanted.indexOf(String(headers[i]).trim().toLowerCase()) !== -1) return i;
  }
  return -1;
}

/** Names a row for messages, using its name columns or else its row number. */
function rowLabel_(data, row, r) {
  const name = data.nameCols
    .map(function (i) { return String(row[i]).trim(); })
    .filter(Boolean)
    .join(' ');
  return name || 'row ' + (r + HEADER_ROW + 1);
}

/** Formats a row's student name as "Last, First" (or whichever part exists). */
function studentName_(data, row) {
  const last = data.lastCol === -1 ? '' : String(row[data.lastCol]).trim();
  const first = data.firstCol === -1 ? '' : String(row[data.firstCol]).trim();
  return last && first ? last + ', ' + first : last || first;
}

function csvCell_(v) {
  const s = String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function safeFileName_(name) {
  return name.replace(/[\\\/:*?"<>|]/g, '-').slice(0, 100);
}

/** Lowercases a file name and replaces spaces with underscores. */
function lowerFileName_(name) {
  return name.toLowerCase().replace(/\s+/g, '_');
}

function escapeHtml_(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}
