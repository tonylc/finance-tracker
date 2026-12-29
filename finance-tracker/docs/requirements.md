# Finance Tracker — Product Requirements

A lightweight, client-side personal finance tracker (single-file HTML/JS, no backend required) with local persistence in `localStorage`.

## Core Views & Features

### 1. Load
- **CSV Import**: Import transaction CSVs for configured accounts via direct `.csv` file upload or paste (automatically skipping an optional top single-number summary row and header row, with validation and duplicate detection).
- **Uncategorized Notice**: Flag imported transactions that are missing a category.
- **Per-Account Export**: Export a single account's transactions as CSV.
- **Transaction Persistence**: Persist loaded transactions across browser reloads in `localStorage`.
- **All-Transactions CSV Backup**: Export and re-import all transactions across accounts as a single CSV file.

### 2. Budget
- **Empty State**: Show a clear empty state when no transactions are loaded.
- **Date Range Filter & Month Navigation**: Filter spending by month presets, custom date ranges, and keyboard left/right month stepping.
- **Account Filter**: Toggle or isolate individual accounts via filter chips when multiple accounts are loaded.
- **Transaction Search**: Search transactions by description or `fix` flag, keeping banner totals and charts in sync.
- **Bar Chart & Banner**: Visualize spending by category with grand totals and automatic exclusion of `Transfer` categories.
- **Category Drill-Down**: Click any category bar to inspect matching transactions, search within the category, and navigate back.
- **Transaction List & Pagination**: Browse and paginate the full filtered transaction list.
- **Uncategorized Warning**: Warn when the active period contains uncategorized transactions.

### 3. Categorize
- **CSV Import & Quoted Field Parsing**: Import raw bank/card CSVs via direct `.csv` file upload or paste using each account's configured column mapping (automatically skipping bank header rows like `Posted Date`/`Transaction Date`/`Payee`/`Debit`/`Credit`, and handling quoted fields and inner quotes).
- **Duplicate Highlighting & Skipping**: Automatically detect incoming rows that match already-stored transactions (`accountKey`, `date`, `description`, `amount`), highlight them in the review table with a `Duplicate — skipped` badge, require no categorization, and exclude them from CSV export and Merge to Account.
- **Auto-Categorize by Payee Rules**: Pre-populate categories for uncategorized rows matching configured payee rules (case-insensitive, whitespace/tab-normalized, supporting both literal special characters like `*` and regex patterns).
- **Category Assignment & Fix Flag**: Assign categories per row and flag rows needing follow-up.
- **Keyboard Workflow**: Fast keyboard row navigation and single-key category cycling.
- **Multi-Select & Bulk Assignment**: Toggle multi-select, select all/individual rows, and bulk-assign categories.
- **Export & Merge**: Validate all rows are categorized, export categorized CSV (with Copy and Download CSV actions), and merge categorized rows directly into the Load store.

### 4. Settings
- **Account Profiles**: Add, edit, and delete account profiles with `last4` validation, account type (`credit` / `bank`), column format validation, optional amount sign inversion (`-amount`), and automatic `accountKey` cascade across stored transactions when an account's name or `last4` is changed.
- **Payee Auto-Categorize Rules**: Manage payee rules per category (stored uppercase with case-insensitive, whitespace-normalized deduplication), export/import rules JSON, and discover candidate rules from existing categorized credit card and checking/ACH transactions.
- **Settings & Full Backup Export/Import**: Export/import settings-only JSON or full backups (accounts + payee rules + transactions).
- **Google Drive Sync**: Configure a Google OAuth Client ID, connect directly from the browser via Google Identity Services (`drive.file` scope), save/restore full JSON backups at `My Drive/apps/finance-tracker/finance-tracker-backup.json` (automatically ignoring trashed cached files), and display direct links to the synced Drive folder and backup file with animated status feedback.
- **Cloud Backup Safety Guard**: Saving a backup to Google Drive is blocked when there are no local transactions, or when any account has more transactions in the existing cloud backup than locally (`cloud > local` per account, including accounts present in cloud but missing locally), preventing accidental overwrites.
