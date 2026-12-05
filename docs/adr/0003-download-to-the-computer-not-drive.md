# Download exports to the computer, not Google Drive

Exports are sent back to the popup and downloaded straight to the user's computer; the script never writes to Google Drive. This keeps it at `@OnlyCurrentDoc` (access to this spreadsheet only, plus showing a popup), so the script needs fewer permissions. Exporting every assignment produces a single zip rather than one download per assignment, which avoids the browser's multiple-downloads prompt.

## Considered Options

- **Saving the CSVs to a Drive folder.** This was how an earlier version worked. Removed at the user's request because of the Drive access it needs.

## Consequences

The zip is passed to the popup as base64 and turned into a download in the browser. Anyone who authorized the earlier Drive version should revoke it at myaccount.google.com/permissions.
