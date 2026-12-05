# Identify students by PowerSchool student number

Each CSV row is keyed by the school's student number, taken from a student number column in the gradebook. The PTP User Guide says Import Scores requires the student number; names are used only by the optional "Validate Student Names" check, so a file keyed by name won't import.

## Considered Options

- **Last name.** Used briefly (2026-11-07) because PTP's import screen appeared to say it matched by name and student numbers are hard to find in PTP. Reverted on 2026-11-09 to follow the user guide. A test import on 2026-12-05 (#4) confirmed PTP matches by student number. Last names are also not unique (the sample data has two students with the same one).
- **A Roster tab mapping names to student numbers**, filled from PTP's "Export Score Template". Built and then dropped once the gradebook got its own student number column.

## Consequences

The gradebook needs real PowerSchool student numbers, formatted as plain text if any have leading zeros. Switching the key back to last name is a one-line change to `STUDENT_HEADERS`.
