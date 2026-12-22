# Investment Tracker — Product Requirements

A lightweight, client-side investment portfolio tracker (single-file HTML/JS, no backend required) with local persistence in `localStorage`.

## Core Views & Features

### 1. Upload
- **Account Selection**: Select from configured account profiles displayed with `Branch — Name *last4` labels (or `Name *last4` when no branch is set).
- **CSV Import**: Import holdings CSVs via file picker or paste using each account's configured column mapping, automatically skipping a leading header row and validating ticker and positive share counts.
- **Per-Account Replacement**: Uploading holdings for an account replaces all existing holdings for that account while leaving other accounts untouched.
- **Bulk Multi-Account CSV Upload**: Selecting `All Accounts (Bulk CSV)` imports a unified multi-account holdings CSV (`Branch,Last4,Ticker,Security Name,Shares,Cost Basis`), matching each row to its configured account by `last4` (using optional `Branch` to disambiguate collisions), replacing holdings only for accounts present in the CSV while leaving other accounts untouched, and displaying a post-import summary of updated vs. not-updated configured accounts.
- **Current Holdings (Grouped & Sorted)**: Aggregate duplicate tax lots per `(account, ticker)` and display Current Holdings organized by branch/brokerage → account → ticker, sorted alphabetically at every level (branches, accounts, tickers, and account chips), with branch and account cost-basis subtotals and per-account clear buttons.

### 2. Portfolio
- **Summary Banner**: Display Total Value, Cost Basis, Unrealized Gain, and Return % across all current holdings using the latest saved prices.
- **Privacy Mode**: Double-clicking the Total Value header toggles hiding absolute balances (dollar values and shares) across Upload, Portfolio, Diversity, and History while keeping percentages (Return % and portfolio weights) visible; the toggle state persists across page reloads in `localStorage`.
- **Positions Table**: Display aggregated positions grouped by branch → account with branch, account, and grand totals, plus alerts when holdings or prices are missing.
- **Save Snapshot**: Persist a self-contained account-level networth snapshot to History.

### 3. Diversity
- **Look-Through Company & Wrapper X-Ray**: Combine direct stock holdings with ETF/fund top-constituent weights and canonical share-class/proxy mappings to display directly held single-company concentrations (excluding fund-only constituents from both the default top 10 and the collapsible drawer for remaining direct holdings), market-cap tier (`Large` / `Mid` / `Small`), multi-ticker wrapper groups, and exact `Cost Basis`, `Net Gain`, and `Return %` for direct holdings (using an indented Direct sub-row that is hidden by default until clicked and excludes any direct lots missing a cost basis) and wrapper groups.
- **Sector, Asset Class, Geography & Market-Cap Breakdowns**: Display look-through GICS sector weights vs. S&P 500 benchmark deltas with contributing stocks and funds per sector, asset class allocation, U.S. vs. International split, and Large/Mid/Small market-cap exposure.
- **Unclassified Ticker Workflow & Custom Security Profiles**: Flag holdings missing a security profile, allow inline creation/override (`stock`, `proxy`, `fund`, `cash`) and JSON export/import of custom profiles persisted in `localStorage` and full backups.

### 4. Prices
- **Tracked Tickers**: Display only the unique, alphabetically sorted tickers currently present in `state.holdings`.
- **Price Entry & Import**: Fetch current prices from Yahoo Finance (with graceful fallback), import a two-column `Ticker,Price` CSV, export tracked tickers as CSV, or enter/edit prices manually.
- **Save Prices**: Persist the current price map and date to `localStorage`.

### 5. History
- **Networth Sparkline**: Plot total portfolio value across saved snapshots chronologically.
- **Snapshots Table**: Display self-contained historical snapshots organized by date (newest-first) → branch → account (alphabetical), with collapsible branch/account details (minimized by default) under each date header, preserving past balances regardless of subsequent portfolio updates, with per-snapshot delete.

### 6. Settings
- **Account Profiles**: Add, edit, and delete broker account profiles with optional branch, account name, 4-character alphanumeric `last4`, JSON column mapping, and automatic `accountKey` cascade across stored holdings when an account's name or `last4` is edited.
- **Backup Export & Import**: Export and restore full JSON backups (`accounts`, `holdings`, `currentPrices`, `networthSnapshots`, and optional custom `tickerProfiles`) or accounts-only JSON.
