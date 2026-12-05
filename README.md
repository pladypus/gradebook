# Gradebook → PowerSchool export

A Google Apps Script that exports assignment scores from a Google Sheets gradebook as CSV files for PowerSchool PowerTeacher Pro (PTP). You import them with PTP's **Import Scores** instead of retyping them.

> **Status:** the current version (student numbers, `Student Number,Student Name,Points` header) has not been tested in Sheets or in a real PTP import yet.

## How it works

The script adds a **PowerSchool** menu to the Sheet. **PowerSchool → Export scores...** opens a popup for the tab you're on, with:

- an **Assignment** dropdown listing every assignment column on that tab
- **Download CSV**: downloads the selected assignment as one CSV
- **Download all assignments (zip)**: downloads a zip with one CSV per assignment

Files download straight to your computer. Nothing is saved to Google Drive. Both buttons are disabled while an export runs, and a summary (or error) appears under them when it finishes.

## Install

1. Open the gradebook Sheet and go to **Extensions → Apps Script**.
2. Replace the contents of the editor with [`powerschool-export.gs`](powerschool-export.gs) and save.
3. Reload the Sheet. The **PowerSchool** menu appears after a few seconds.
4. The first time you run it, Google asks you to authorize the script. It should ask only to see and edit this spreadsheet and to show a popup inside Sheets.

No deployment is needed. To update the script, paste the whole new file over the old one, save, and reload the Sheet.

The script is bound to the spreadsheet: it is copied when the Sheet is copied and deleted with it. It also shows up at [script.google.com](https://script.google.com) → My Projects. Any editor of the Sheet can run it after authorizing once; viewers can't. District Workspace admins can block Apps Script entirely.

## Sheet layout

- **One tab per class** works well: the export uses whichever tab is active when you open the popup.
- **Headers in row 1** (`HEADER_ROW`).
- **A student number column**, with one of these headers (case-insensitive): `Student ID`, `Student IDs`, `Student Number`, `Student Num`, `ID`. These must be the school's PowerSchool student numbers. If any have leading zeros, format the column as **Plain text**.
- **Name columns** (optional): `First Name`, `Last Name`, `Student Name`, `Name`. `Last Name` and `First Name` fill the CSV's name column; any of them label rows in the summary.
- **Every other non-empty header is an assignment.**

Example:

| First Name | Last Name | Student Number | Syllabus 9/11 5 pts | Water Bottle Flip Lab 11 pts 9/15 |
|---|---|---|---|---|
| Ada | Lovelace | 100234 | 5 | 11 |
| Alan | Turing | 100235 | 4 | |

## Output

Each CSV covers one assignment:

```csv
Student Number,Student Name,Points
100234,"Lovelace, Ada",5
100235,"Turing, Alan",4
```

- The name is quoted because it contains a comma. Lines end in CRLF.
- The file is named after the assignment header, lowercased, with spaces as `_` and `/` or other illegal characters as `-`: `Syllabus 9/11 5 pts` → `syllabus_9-11_5_pts.csv`. Repeated names in a zip get `_2`, `_3`, and so on.
- The zip is named `powerschool_exports_<tab>_<yyyy-mm-dd>_<hhmm>.zip`.

What gets left out:

- **Blank scores** are skipped, so the import leaves any existing PTP score alone.
- **Non-numeric scores** (e.g. `EX`, `M`) are skipped and counted in the summary.
- **Rows with a score but no student number** are skipped and named in the summary.
- **Student numbers that appear twice** are exported but flagged in the summary.

## Importing into PowerTeacher Pro

PTP imports one assignment at a time:

1. Open the assignment in PTP, click the **gear icon → Import Scores**.
2. **Browse Files**, pick the CSV, set **Format** to CSV, and click **Next**.
3. Leave **Include First Row** **unchecked** (the file has a header row).
4. Set **File Score Type** to **Points**. PTP converts to the assignment's own score type.
5. In the preview, choose whether to keep or overwrite existing scores, and what to do with scores above the assignment's maximum. Then click **Import**.

PTP matches rows by the school's student number; names are used only by the optional "Validate Student Names" check. Source: [PowerTeacher Pro User Guide](https://www.fullertonsd.org/cms/lib/CA50010905/Centricity/Domain/1188/ps12x_powerteacher_pro_user_guide.pdf), "Importing and Exporting Scores".

## Settings

At the top of `powerschool-export.gs`:

| Setting | Default | What it does |
|---|---|---|
| `HEADER_ROW` | `1` | Row with the column headers |
| `STUDENT_HEADERS` | ID/number headers | Headers accepted for the column that identifies students |
| `NAME_HEADERS` | `First Name`, `Last Name`, `Student Name`, `Name` | Name columns, never treated as assignments |
| `ID_HEADERS` | ID/number headers | ID columns, never treated as assignments |
| `INCLUDE_HEADER` | `true` | Write a header row in each CSV |
| `ID_COLUMN_NAME` | `Student Number` | CSV header for the student column |
| `NAME_COLUMN_NAME` | `Student Name` | CSV header for the name column |
| `SCORE_COLUMN_NAME` | `Points` | CSV header for the score column |

## Permissions

The script is marked `@OnlyCurrentDoc`, so it can access only the spreadsheet it's installed in. It has no Drive access. If an earlier version was authorized with Drive access, revoke it at [myaccount.google.com/permissions](https://myaccount.google.com/permissions).

## Developing

- There's no local runtime or test suite. Changes are tested by pasting the script into a real Sheet.
- Don't name the popup's button handlers after `document` or element properties (`all`, `open`, `close`, `write`, `title`, ...). Inline `onclick` handlers look names up on `document` first, so a handler named `all()` silently calls `document.all` instead.
- The popup's plain Arial styling is intentional; a Google-style restyle was tried and reverted.
- Design decisions are recorded in [`docs/adr/`](docs/adr/).
- CI scans every push and pull request for secrets with [gitleaks](https://github.com/gitleaks/gitleaks). To scan the full history locally with Nix:

  ```sh
  nix run nixpkgs#gitleaks -- git --redact -v .
  ```
