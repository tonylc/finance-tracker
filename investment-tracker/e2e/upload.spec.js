const { test, expect } = require('@playwright/test');
const { VANGUARD_ACCOUNT, ROBINHOOD_ACCOUNT, VANGUARD_CSV, ROBINHOOD_CSV, INVALID_CSV, seedAccounts, seedHoldings, goToView } = require('./seed');

test.describe('Holdings Upload', () => {
  test('given a configured account, when a valid CSV is pasted and imported, holdings appear in the table', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await page.goto('index.html');
    await goToView(page, 'upload');

    await page.selectOption('#upload-acct-select', VANGUARD_ACCOUNT.id);
    await page.fill('#upload-csv', VANGUARD_CSV);
    await page.click('#upload-import-btn');

    await expect(page.locator('#upload-success')).toBeVisible();
    await expect(page.locator('#upload-holdings-tbody tr.holding-row')).toHaveCount(2);
    await expect(page.locator('#upload-holdings-tbody')).toContainText('VTI');
    await expect(page.locator('#upload-holdings-tbody')).toContainText('BND');
  });

  test('given a CSV with a missing ticker, import shows a validation error', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await page.goto('index.html');
    await goToView(page, 'upload');

    await page.selectOption('#upload-acct-select', VANGUARD_ACCOUNT.id);
    await page.fill('#upload-csv', INVALID_CSV);
    await page.click('#upload-import-btn');

    await expect(page.locator('#upload-error')).toBeVisible();
    await expect(page.locator('#upload-error')).toContainText('ticker');
  });

  test('when no accounts are configured, settings prompt is shown instead of account dropdown', async ({ page }) => {
    await page.goto('index.html');
    await goToView(page, 'upload');

    await expect(page.locator('#upload-no-accounts')).toBeVisible();
    await expect(page.locator('#upload-acct-wrap')).not.toBeVisible();
  });

  test('uploading holdings for the same account replaces previous holdings', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await page.goto('index.html');
    await goToView(page, 'upload');

    // First import
    await page.selectOption('#upload-acct-select', VANGUARD_ACCOUNT.id);
    await page.fill('#upload-csv', VANGUARD_CSV);
    await page.click('#upload-import-btn');
    await expect(page.locator('#upload-holdings-tbody tr.holding-row')).toHaveCount(2);

    // Second import — only one holding
    await page.fill('#upload-csv', 'VTI,Vanguard Total Stock Market ETF,200,220.00');
    await page.click('#upload-import-btn');

    // Should now have 1 row (replaced)
    await expect(page.locator('#upload-holdings-tbody tr.holding-row')).toHaveCount(1);
    await expect(page.locator('#upload-holdings-tbody')).toContainText('200');
  });

  test('two holdings of the same ticker in one account are shown as a single aggregated row', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
      { id: 'h2', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 50, costBasis: 11000 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'upload');

    await expect(page.locator('#upload-holdings-tbody tr.holding-row')).toHaveCount(1);
    await expect(page.locator('#upload-holdings-tbody')).toContainText('150');
  });

  test('per-account clear button removes only that account\'s holdings', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT, ROBINHOOD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
      { id: 'h2', accountKey: 'Robinhood *5678', ticker: 'AAPL', securityName: '', shares: 10, costBasis: 1500 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'upload');

    page.on('dialog', d => d.accept());
    // Click the × on the Vanguard chip
    await page.locator('.account-chip', { hasText: 'Vanguard *1234' }).locator('button').click();

    // Vanguard gone, Robinhood remains
    await expect(page.locator('#upload-holdings-tbody')).not.toContainText('VTI');
    await expect(page.locator('#upload-holdings-tbody')).toContainText('AAPL');
  });

  test('upload view displays branch consistently in dropdown, success banner, account chip, and holdings table', async ({ page }) => {
    const branchedAccount = {
      id: 'seed-branched-1',
      branch: 'Vanguard',
      name: 'Roth IRA',
      last4: '4321',
      inputCsvFormat: ['ticker', 'security_name', 'shares', 'cost_basis_per_share'],
    };
    await seedAccounts(page, [branchedAccount, ROBINHOOD_ACCOUNT]);
    await page.goto('index.html');
    await goToView(page, 'upload');

    await expect(page.locator('#upload-acct-select option[value="seed-branched-1"]'))
      .toHaveText('Vanguard — Roth IRA *4321');
    await expect(page.locator(`#upload-acct-select option[value="${ROBINHOOD_ACCOUNT.id}"]`))
      .toHaveText('Robinhood *5678');

    await page.selectOption('#upload-acct-select', 'seed-branched-1');
    await page.fill('#upload-csv', VANGUARD_CSV);
    await page.click('#upload-import-btn');

    await expect(page.locator('#upload-success')).toContainText('Vanguard — Roth IRA *4321');
    await expect(page.locator('.account-chip')).toContainText('Vanguard — Roth IRA *4321');
    await expect(page.locator('#upload-holdings-tbody tr.branch-row td').first()).toHaveText('Vanguard');
    await expect(page.locator('#upload-holdings-tbody tr.acct-row td').first()).toHaveText('Roth IRA *4321');

    let confirmMsg = '';
    page.on('dialog', d => { confirmMsg = d.message(); d.accept(); });
    await page.locator('.account-chip', { hasText: 'Vanguard — Roth IRA *4321' }).locator('button').click();
    expect(confirmMsg).toContain('Vanguard — Roth IRA *4321');
    await expect(page.locator('#upload-empty')).toBeVisible();
  });

  test('Current Holdings groups by branch and sorts branches, accounts, tickers, and chips alphabetically', async ({ page }) => {
    const rhRoth = {
      id: 'rh-roth',
      branch: 'Robinhood',
      name: 'Roth IRA',
      last4: '2222',
      inputCsvFormat: ['ticker', 'security_name', 'shares', 'cost_basis_per_share'],
    };
    const rhBrok = {
      id: 'rh-brok',
      branch: 'Robinhood',
      name: 'Brokerage',
      last4: '1111',
      inputCsvFormat: ['ticker', 'security_name', 'shares', 'cost_basis_per_share'],
    };
    await seedAccounts(page, [VANGUARD_ACCOUNT, rhRoth, rhBrok]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234',  ticker: 'VTI',  securityName: '', shares: 100, costBasis: 21500 },
      { id: 'h2', accountKey: 'Vanguard *1234',  ticker: 'BND',  securityName: '', shares: 50,  costBasis: 3650 },
      { id: 'h3', accountKey: 'Roth IRA *2222',  ticker: 'QQQ',  securityName: '', shares: 10,  costBasis: 4000 },
      { id: 'h4', accountKey: 'Brokerage *1111', ticker: 'MSFT', securityName: '', shares: 5,   costBasis: 1500 },
      { id: 'h5', accountKey: 'Brokerage *1111', ticker: 'AAPL', securityName: '', shares: 10,  costBasis: 1800 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'upload');

    // Branches sorted alphabetically: Robinhood, Vanguard
    const branchTexts = await page.locator('#upload-holdings-tbody tr.branch-row td:first-child').allTextContents();
    expect(branchTexts).toEqual(['Robinhood', 'Vanguard']);

    // Accounts sorted alphabetically within each branch
    const acctTexts = await page.locator('#upload-holdings-tbody tr.acct-row td:first-child').allTextContents();
    expect(acctTexts).toEqual(['Brokerage *1111', 'Roth IRA *2222', 'Vanguard *1234']);

    // Holding tickers sorted alphabetically within each account
    const tickerTexts = await page.locator('#upload-holdings-tbody tr.holding-row td:nth-child(2)').allTextContents();
    expect(tickerTexts).toEqual(['AAPL', 'MSFT', 'QQQ', 'BND', 'VTI']);

    // Account chips also sorted in matching branch → account order
    const chipTexts = await page.locator('#upload-accounts-chips .account-chip').allTextContents();
    expect(chipTexts[0]).toContain('Robinhood — Brokerage *1111');
    expect(chipTexts[1]).toContain('Robinhood — Roth IRA *2222');
    expect(chipTexts[2]).toContain('Vanguard *1234');
  });

  test('uploading a CSV file with a leading header row via file picker skips the header and imports holdings', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await page.goto('index.html');
    await goToView(page, 'upload');

    await page.selectOption('#upload-acct-select', VANGUARD_ACCOUNT.id);
    const csvWithHeader = 'Ticker,Security Name,Shares,Cost Basis Per Share\n' + VANGUARD_CSV;
    await page.locator('#upload-file').setInputFiles({
      name: 'vanguard.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csvWithHeader),
    });

    await expect(page.locator('#upload-file-name')).toHaveText('vanguard.csv');
    await page.click('#upload-import-btn');

    await expect(page.locator('#upload-success')).toBeVisible();
    await expect(page.locator('#upload-holdings-tbody tr.holding-row')).toHaveCount(2);
    await expect(page.locator('#upload-holdings-tbody')).toContainText('VTI');
    await expect(page.locator('#upload-holdings-tbody')).toContainText('BND');
  });
});

test.describe('Bulk Holdings Upload', () => {
  test('selecting All Accounts (Bulk CSV) replaces only included accounts and displays updated vs not-updated summary', async ({ page }) => {
    const vgAcct = { id: 'vg-1', branch: 'Vanguard',  name: 'Brokerage',  last4: '1234', inputCsvFormat: ['ticker', 'security_name', 'shares', 'cost_basis'] };
    const mlAcct = { id: 'ml-1', branch: 'Merrill',   name: 'CMA',        last4: '9012', inputCsvFormat: ['ticker', 'security_name', 'shares', 'cost_basis'] };
    const rhAcct = { id: 'rh-1', branch: 'Robinhood', name: 'Individual', last4: '5678', inputCsvFormat: ['ticker', 'security_name', 'shares', 'cost_basis'] };
    await seedAccounts(page, [vgAcct, mlAcct, rhAcct]);
    await seedHoldings(page, [
      { id: 'h-old-vg', accountKey: 'Brokerage *1234',  ticker: 'OLD',  securityName: '', shares: 5,  costBasis: 500 },
      { id: 'h-keep',   accountKey: 'Individual *5678', ticker: 'AAPL', securityName: '', shares: 10, costBasis: 1500 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'upload');

    await page.selectOption('#upload-acct-select', '__all__');
    const bulkCsv = [
      'Branch,Last4,Ticker,Security Name,Shares,Cost Basis',
      'Vanguard,1234,VTI,Total Stock Market ETF,100,21500',
      'Vanguard,1234,BND,Total Bond Market ETF,50,3650',
      'Merrill,9012,QQQ,Invesco QQQ,20,8000',
    ].join('\n');
    await page.fill('#upload-csv', bulkCsv);
    await page.click('#upload-import-btn');

    await expect(page.locator('#upload-success')).toBeVisible();
    await expect(page.locator('#upload-success')).toContainText('Updated');
    await expect(page.locator('#upload-success')).toContainText('Merrill — CMA *9012 (1)');
    await expect(page.locator('#upload-success')).toContainText('Vanguard — Brokerage *1234 (2)');
    await expect(page.locator('#upload-success')).toContainText('Not updated');
    await expect(page.locator('#upload-success')).toContainText('Robinhood — Individual *5678');

    // Old Vanguard holding replaced, new Vanguard + Merrill added, Robinhood untouched
    await expect(page.locator('#upload-holdings-tbody')).not.toContainText('OLD');
    await expect(page.locator('#upload-holdings-tbody')).toContainText('VTI');
    await expect(page.locator('#upload-holdings-tbody')).toContainText('BND');
    await expect(page.locator('#upload-holdings-tbody')).toContainText('QQQ');
    await expect(page.locator('#upload-holdings-tbody')).toContainText('AAPL');
  });

  test('bulk CSV with an unrecognized account shows a validation error and leaves existing holdings untouched', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'upload');

    await page.selectOption('#upload-acct-select', '__all__');
    const badBulkCsv = [
      'Branch,Last4,Ticker,Security Name,Shares,Cost Basis',
      'Vanguard,9999,BND,Total Bond,50,3650',
    ].join('\n');
    await page.fill('#upload-csv', badBulkCsv);
    await page.click('#upload-import-btn');

    await expect(page.locator('#upload-error')).toBeVisible();
    await expect(page.locator('#upload-error')).toContainText('9999');
    await expect(page.locator('#upload-holdings-tbody')).toContainText('VTI');
    await expect(page.locator('#upload-holdings-tbody')).not.toContainText('BND');
  });
});
