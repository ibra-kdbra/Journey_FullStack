# Principles SOLID And Advanced Angular

An Angular 22 + Angular Material app that shows how to build a small, reusable
data-table toolkit by following the SOLID principles. One page renders the same
building blocks in seven combinations (table, paginator, sort, filter, export).

## What each piece demonstrates

All of it lives in `src/app/shared/components/` and is declared in `AppModule`.

| Component | Responsibility (single) | Notes |
| --- | --- | --- |
| `app-table` | Renders rows in a `mat-table`, with optional sorting (`isSort`) and paging (`isPaginator`). | Open for extension through inputs: `displayedColumns`, `data`, `pageSizeOptions` and `filterPredicate`. Knows nothing about filtering UI or export. |
| `app-table-filter` | Builds a reactive form from a list of `IItemForm` descriptions (text `input` or `select`) and writes the form values, as JSON, to the table's `MatTableDataSource.filter`. | The form is described by data, so adding a filter means adding an item, not changing the component. |
| `app-table-export` | Exports the currently filtered rows to `excel.xlsx` with SheetJS (`xlsx`). | Works on any `MatTableDataSource`, so it combines with filter and paginator without knowing about them. |

The row-matching rule is separate from the filter UI. `AppComponent.predicate`
decodes the JSON the filter component writes (the `search` entry matches any of
its columns by substring, every other entry must equal its columns exactly, an
empty value always matches) and is handed to the table through
`[filterPredicate]`. Filter and table therefore only share the filter string,
not each other's internals.

## Requirements

- Node.js 24 and npm 11 (see `.github/projects.json`; the lockfile needs npm 11).
- Google Chrome or Chromium for the unit tests.

## Commands

```bash
npm ci          # install
npm start       # dev server on http://localhost:4200/
npm run build   # production build into dist/
npm run lint    # ESLint with angular-eslint
npm test        # Karma + Jasmine, headless Chrome, single run
npm run test:watch   # Karma in watch mode with a real browser
```

`npm test` runs `ng test --watch=false --browsers=ChromeHeadless`. If Chrome
cannot start its sandbox (for example when running as root in a container), point
`CHROME_BIN` at a small wrapper script that execs Chrome with `--no-sandbox`.

There is no end-to-end test suite.
