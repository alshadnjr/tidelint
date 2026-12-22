# Good First Issues

Five scoped, self-contained starter issues ready to file on GitHub (`good first issue` label).

1. **Add multi-sheet selector for Excel (`.xlsx`) uploads**
   - *Area:* Backend (`io_utils.py`, `app.py`) + Frontend (`WorkspacePage.tsx`)
   - *Scope:* Return `sheet_names` in `DatasetInfo` and accept an optional `sheet` parameter on `POST /api/v1/inspect` and `POST /api/v1/transform`. Default stays the first sheet.

2. **Add `rename_column` and `drop_column` transform operations**
   - *Area:* Backend (`transforms.py`, `models.py`) + Frontend (`engine.ts`)
   - *Scope:* Implement both ops with unit tests, add to `TransformOp`, and expose in the recipe JSON schema.

3. **Support custom CSV quote character in Export dialog**
   - *Area:* Frontend (`Dialogs.tsx`, `engine.ts`)
   - *Scope:* Let users pick standard double-quote (`"`) vs minimal quoting, with unit tests covering embedded commas/newlines.

4. **Add French & German date month names to `parse_date_to_iso`**
   - *Area:* Backend (`transforms.py`) + Frontend (`engine.ts`)
   - *Scope:* Extend month name lookup tables (e.g., `févr.`, `März`, `avr.`, `Dez.`) with paired Python + Vitest test cases.

5. **Add keyboard shortcut to toggle Before/After view (`b`) and Changed-only (`c`)**
   - *Area:* Frontend (`WorkspacePage.tsx`, `CommandPalette.tsx`)
   - *Scope:* Ignore keypresses inside form inputs, update the Shortcuts dialog, and cover with a Playwright assertion.
