const { test, expect } = require('playwright/test');
const { ACCOUNT, LOAD_CSV, seedAccounts, loadTransactions } = require('./seed');

test.describe('CSV Import', () => {
  test.beforeEach(async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
  });

  test('given account profile, when valid CSV pasted and imported, shows account chip and transaction count', async ({ page }) => {
    await loadTransactions(page, LOAD_CSV.simple);
    // Account chip appears in accounts-list
    const chip = page.locator('#accounts-list .account-chip').first();
    await expect(chip).toBeVisible();
    await expect(chip).toContainText('Chase');
    // Total count banner
    await expect(page.locator('#total-tx-count')).toHaveText('3');
  });

  test('given CSV where first row is a header, header row is skipped', async ({ page }) => {
    await loadTransactions(page, LOAD_CSV.withHeader);
    await expect(page.locator('#total-tx-count')).toHaveText('2');
  });

  test('given CSV with two identical rows, both are imported (no deduplication)', async ({ page }) => {
    await loadTransactions(page, LOAD_CSV.withDuplicate);
    await expect(page.locator('#total-tx-count')).toHaveText('2');
  });

  test('given CSV with an unparseable date, import blocked and validation error appears', async ({ page }) => {
    await loadTransactions(page, LOAD_CSV.badDate);
    const errDiv = page.locator('#load-errors');
    await expect(errDiv).toBeVisible();
    await expect(errDiv).toContainText('not-a-date');
    // Summary card should NOT appear
    await expect(page.locator('#load-summary')).toBeHidden();
  });

  test('given no account profile selected, the CSV section and import button are hidden', async ({ page }) => {
    await page.click('[data-view="load"]');
    // UI protection: #load-csv-section only appears after an account is selected
    await expect(page.locator('#load-csv-section')).toBeHidden();
    await expect(page.locator('#load-import-btn')).toBeHidden();
  });
});

test.describe('Uncategorized Notice', () => {
  test.beforeEach(async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
  });

  test('given loaded transactions with no uncategorized rows, uncategorized notice is hidden', async ({ page }) => {
    await loadTransactions(page, LOAD_CSV.simple);
    // All rows in LOAD_CSV.simple have a category, so notice should stay hidden
    const notice = page.locator('#uncategorized-notice');
    await expect(notice).toBeHidden();
  });

  test('given loaded transactions with uncategorized rows, uncategorized notice is visible', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('financeTrackerTx', JSON.stringify([
        { id: 'u1', accountKey: 'Chase *1234', date: '2026-03-01', description: 'STARBUCKS', amount: -5.50, category: '', fix: false },
      ]));
    });
    await page.reload();
    const notice = page.locator('#uncategorized-notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('1');
  });
});

test.describe('Per-Account Export', () => {
  test.beforeEach(async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    await loadTransactions(page, LOAD_CSV.simple);
  });

  test('given loaded transactions, export button shows CSV with header row sorted date-ascending', async ({ page }) => {
    const chipExportBtn = page.locator('#accounts-list .chip-export-btn').first();
    await chipExportBtn.click();
    await expect(page.locator('#load-export-card')).toBeVisible();
    const csv = await page.locator('#load-export-output').inputValue();
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('Date,Description,Amount,Category,Fix');
    // Header + 3 rows
    expect(lines.length).toBe(4);
    // First data row should be the earliest date (2024-03-01)
    expect(lines[1]).toContain('2024-03-01');
    // Last data row should be the latest date (2024-03-20)
    expect(lines[3]).toContain('2024-03-20');
  });
});

test.describe('Transaction Persistence', () => {
  test('transactions survive a page reload', async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    await loadTransactions(page, LOAD_CSV.categorized);
    await page.reload();
    await page.click('[data-view="load"]');
    await expect(page.locator('#load-summary')).toBeVisible();
    await expect(page.locator('#total-tx-count')).toHaveText('3');
  });

  test('clearing an account removes its transactions and hides summary when empty', async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    await loadTransactions(page, LOAD_CSV.categorized);
    await page.locator('.chip-clear-btn').first().click();
    await page.reload();
    await page.click('[data-view="load"]');
    await expect(page.locator('#load-summary')).toBeHidden();
  });
});

test.describe('All-Transactions CSV Backup', () => {
  test('uploading a 6-column CSV file replaces all existing transactions across accounts', async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    await loadTransactions(page, LOAD_CSV.simple);
    await expect(page.locator('#total-tx-count')).toHaveText('3');

    const allCsv = [
      'Account,Date,Description,Amount,Category,Fix',
      'Chase *1234,2026-02-01,Morning Coffee,-4.75,Coffee / Bakery,false',
      'BofA *5678,2026-02-02,Supermarket,-62.10,Groceries,true',
    ].join('\n');

    await page.locator('#load-all-file-input').setInputFiles({
      name: 'all-transactions.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(allCsv),
    });
    await page.click('#load-all-import-btn');

    await expect(page.locator('#total-tx-count')).toHaveText('2');
    await expect(page.locator('#accounts-list')).toContainText('Chase *1234');
    await expect(page.locator('#accounts-list')).toContainText('BofA *5678');
  });

  test('clicking Export All CSV downloads a 6-column CSV containing all loaded transactions', async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    await loadTransactions(page, LOAD_CSV.simple);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#load-export-all-btn'),
    ]);
    const content = await download.createReadStream().then(stream => new Promise((res, rej) => {
      let data = '';
      stream.on('data', c => { data += c; });
      stream.on('end', () => res(data));
      stream.on('error', rej);
    }));

    expect(content).toContain('Account,Date,Description,Amount,Category,Fix');
    expect(content).toContain('Chase *1234');
  });

  test('uploading an invalid 6-column CSV displays an error in #load-all-status', async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');

    await page.locator('#load-all-file-input').setInputFiles({
      name: 'bad-all.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Account,Date,Description,Amount,Category,Fix\n,not-a-date,BAD,-10,InvalidCat,false\n'),
    });
    await page.click('#load-all-import-btn');

    await expect(page.locator('#load-all-status')).toBeVisible();
    await expect(page.locator('#load-all-status')).toContainText('Row');
  });
});

test.describe('CSV File Upload', () => {
  test('uploading a .csv file with an optional top summary row and header row directly imports transactions on the Load page', async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    await page.selectOption('#load-acct-profile', ACCOUNT.id);

    const csvContent = [
      ',,-91.82,,',
      'Date,Description,Amount,Category,Fix',
      '2026-01-10,Coffee Roasters,-4.50,Coffee / Bakery,false',
      '2026-01-11,Whole Foods,-87.32,Groceries,false',
    ].join('\n');
    await page.setInputFiles('#load-file-input', {
      name: 'transactions.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csvContent, 'utf8'),
    });

    await expect(page.locator('#total-tx-count')).toHaveText('2');
    await expect(page.locator('#accounts-list')).toContainText('Chase *1234');
  });
});
