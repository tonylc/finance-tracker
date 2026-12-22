const { test, expect } = require('@playwright/test');
const { seedAccounts, seedHoldings, VANGUARD_ACCOUNT, ROBINHOOD_ACCOUNT, goToView } = require('./seed');

test.describe('History Branch Totals', () => {
  test('snapshot renders as a date header row with branch and account sub-rows', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT, ROBINHOOD_ACCOUNT]);
    await seedHoldings(page, [], null, [
      {
        id: 'snap1',
        date: '2026-05-21',
        accounts: {
          'Vanguard *1234':  { value: 28550, costBasis: 21500 },
          'Robinhood *5678': { value: 5200,  costBasis: 4100  },
        },
        totalValue: 33750,
        totalCostBasis: 25600,
      },
    ]);
    await page.goto('index.html');
    await goToView(page, 'history');

    await expect(page.locator('.history-date-header-row')).toHaveCount(1);
    await expect(page.locator('.history-date-header-row')).toContainText('2026-05-21');
    await expect(page.locator('.history-date-header-row')).toContainText('33,750');
    await expect(page.locator('.history-branch-row')).toHaveCount(0);
    await page.locator('.history-date-header-row').first().click();
    await expect(page.locator('.history-branch-row')).toHaveCount(2);
    await expect(page.locator('.history-account-row')).toHaveCount(2);
  });

  test('two accounts sharing a branch render as one branch row with summed value', async ({ page }) => {
    await seedAccounts(page, [
      { id: 'rh1', name: 'Brokerage', last4: '1111', branch: 'Robinhood',
        inputCsvFormat: ['ticker', 'security_name', 'shares', 'cost_basis_per_share'] },
      { id: 'rh2', name: 'Roth IRA',  last4: '2222', branch: 'Robinhood',
        inputCsvFormat: ['ticker', 'security_name', 'shares', 'cost_basis_per_share'] },
    ]);
    await seedHoldings(page, [], null, [
      {
        id: 'snap1',
        date: '2026-05-21',
        accounts: {
          'Brokerage *1111': { value: 5200, costBasis: 4100 },
          'Roth IRA *2222':  { value: 3000, costBasis: 2500 },
        },
        totalValue: 8200,
        totalCostBasis: 6600,
      },
    ]);
    await page.goto('index.html');
    await goToView(page, 'history');

    await page.locator('.history-date-header-row').first().click();
    await expect(page.locator('.history-branch-row')).toHaveCount(1);
    await expect(page.locator('.history-branch-row')).toContainText('Robinhood');
    await expect(page.locator('.history-branch-row')).toContainText('8,200');
    await expect(page.locator('.history-account-row')).toHaveCount(2);
  });

  test('clicking a snapshot date header toggles its branch and account sub-rows', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT, ROBINHOOD_ACCOUNT]);
    await seedHoldings(page, [], null, [
      {
        id: 'snap1',
        date: '2026-05-21',
        accounts: {
          'Vanguard *1234':  { value: 28550, costBasis: 21500 },
          'Robinhood *5678': { value: 5200,  costBasis: 4100  },
        },
        totalValue: 33750,
        totalCostBasis: 25600,
      },
    ]);
    await page.goto('index.html');
    await goToView(page, 'history');

    // Minimized by default
    await expect(page.locator('.history-branch-row')).toHaveCount(0);
    await expect(page.locator('.history-account-row')).toHaveCount(0);

    // Click date header to expand
    await page.locator('.history-date-header-row').first().click();
    await expect(page.locator('.history-branch-row')).toHaveCount(2);
    await expect(page.locator('.history-account-row')).toHaveCount(2);

    // Click date header again to collapse
    await page.locator('.history-date-header-row').first().click();
    await expect(page.locator('.history-branch-row')).toHaveCount(0);
    await expect(page.locator('.history-account-row')).toHaveCount(0);
  });

  test('when no snapshots exist, empty state is shown', async ({ page }) => {
    await page.goto('index.html');
    await goToView(page, 'history');

    await expect(page.locator('#history-empty')).toBeVisible();
    await expect(page.locator('#history-main')).toBeHidden();
  });

  test('multiple snapshots render an SVG sparkline chart that masks dollar labels in Privacy Mode', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
    ], { fetchedAt: '2026-05-21', prices: { VTI: 285.50 } }, [
      { id: 'snap1', date: '2026-05-01', accounts: { 'Vanguard *1234': { value: 25000, costBasis: 21500 } }, totalValue: 25000, totalCostBasis: 21500 },
      { id: 'snap2', date: '2026-05-21', accounts: { 'Vanguard *1234': { value: 28550, costBasis: 21500 } }, totalValue: 28550, totalCostBasis: 21500 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'history');

    await expect(page.locator('#history-chart svg')).toBeVisible();
    await expect(page.locator('#history-chart svg')).toContainText('$28,550.00');

    // Toggle Privacy Mode from Portfolio and re-check sparkline
    await goToView(page, 'portfolio');
    await page.locator('#port-total-value-stat').dblclick();
    await goToView(page, 'history');
    await expect(page.locator('#history-chart svg')).toBeVisible();
    await expect(page.locator('#history-chart svg')).not.toContainText('$28,550.00');
    await expect(page.locator('#history-chart svg')).toContainText('••••••');
  });

  test('deleting a snapshot removes it and shows empty state when last snapshot is deleted', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [], null, [
      { id: 'snap1', date: '2026-05-21', accounts: { 'Vanguard *1234': { value: 28550, costBasis: 21500 } }, totalValue: 28550, totalCostBasis: 21500 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'history');

    page.on('dialog', d => d.accept());
    await page.locator('.history-date-header-row button[title="Delete snapshot"]').click();

    await expect(page.locator('#history-empty')).toBeVisible();
    await expect(page.locator('#history-main')).toBeHidden();
  });

  test('saved snapshot balances remain intact after portfolio holdings are cleared', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
    ], { fetchedAt: '2026-05-21', prices: { VTI: 285.50 } });
    await page.goto('index.html');
    await goToView(page, 'portfolio');
    await page.click('#port-snapshot-btn');

    // Clear all holdings on Upload tab
    await goToView(page, 'upload');
    page.on('dialog', d => d.accept());
    await page.locator('.account-chip button').click();
    await expect(page.locator('#upload-empty')).toBeVisible();

    // History snapshot balance is still intact
    await goToView(page, 'history');
    await expect(page.locator('.history-date-header-row')).toContainText('$28,550.00');
  });
});
