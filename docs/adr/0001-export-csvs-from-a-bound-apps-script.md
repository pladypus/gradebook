# Export CSVs from a bound Apps Script with a popup

Scores get from the Sheet into PowerTeacher Pro as CSV files built by an Apps Script bound to the gradebook, using PTP's own Import Scores. The assignment is picked in a popup, not in a cell, so nothing the export uses ever sits on a tab that could end up in a CSV.

## Considered Options

- **An "Export" tab built with formulas, downloaded with File → Download → CSV.** Dropped: the dropdown for picking the assignment lived on that tab and leaked into the downloaded CSV. The script also made the tab unnecessary.
- **Chrome extensions that paste grades from Sheets into the PTP scoresheet** (e.g. Classroom Grade Transfer). Not evaluated. They match students by name, so no student numbers are needed, but they touch student data and would need district approval.
