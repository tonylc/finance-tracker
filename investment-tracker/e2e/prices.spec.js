const { test, expect } = require('@playwright/test');
const { seedFullState, seedAccounts, seedHoldings, VANGUARD_ACCOUNT, PRICES_CSV, goToView } = require('./seed');

test.describe('Prices', () => {
  test('when no holdings exist, fetch button is disabled and no-tickers message shown', async ({ page }) => {
    await page.goto('index.html');
    await goToView(page, 'prices');

    await expect(page.locator('#prices-no-tickers')).toBeVisible();
    await expect(page.locator('#prices-fetch-btn')).toBeDisabled();
  });

  test('given holdings, price inputs are shown for each tracked ticker', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
      { id: 'h2', accountKey: 'Vanguard *1234', ticker: 'BND', securityName: '', shares: 50, costBasis: 3650 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'prices');

    await expect(page.locator('#prices-table-wrap')).toBeVisible();
    await expect(page.locator('#prices-tbody tr')).toHaveCount(2);
    await expect(page.locator('#prices-tbody')).toContainText('VTI');
    await expect(page.locator('#prices-tbody')).toContainText('BND');
  });

  test('manually entering prices and saving persists them', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'prices');

    const input = page.locator('input[data-ticker="VTI"]');
    await input.fill('290.00');
    await page.click('#prices-save-btn');

    await expect(page.locator('#prices-success')).toBeVisible();
    await expect(page.locator('#prices-success')).toContainText('Saved 1');
    await expect(page.locator('#prices-last-fetched')).toContainText('Last saved:');
  });

  test('Export Tickers downloads a CSV containing all tracked tickers', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
      { id: 'h2', accountKey: 'Vanguard *1234', ticker: 'BND', securityName: '', shares: 50, costBasis: 3650 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'prices');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#prices-export-btn'),
    ]);

    const content = await download.createReadStream().then(stream => new Promise((res, rej) => {
      let data = '';
      stream.on('data', c => { data += c; });
      stream.on('end', () => res(data));
      stream.on('error', rej);
    }));

    expect(content).toContain('Ticker,Price');
    expect(content).toContain('VTI');
    expect(content).toContain('BND');
    expect(download.suggestedFilename()).toBe('tickers.csv');
  });

  test('Export Tickers pre-fills saved prices in the CSV', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
    ], { fetchedAt: '2026-05-21', prices: { VTI: 285.50 } });
    await page.goto('index.html');
    await goToView(page, 'prices');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#prices-export-btn'),
    ]);

    const content = await download.createReadStream().then(stream => new Promise((res, rej) => {
      let data = '';
      stream.on('data', c => { data += c; });
      stream.on('end', () => res(data));
      stream.on('error', rej);
    }));

    expect(content).toContain('VTI,285.5');
  });

  test('Import CSV populates prices for tracked tickers and saves them', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
      { id: 'h2', accountKey: 'Vanguard *1234', ticker: 'BND', securityName: '', shares: 50,  costBasis: 3650 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'prices');

    await page.locator('#prices-file').setInputFiles({
      name: 'prices.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(PRICES_CSV),
    });

    await expect(page.locator('#prices-success')).toContainText('Loaded');
    await expect(page.locator('input[data-ticker="VTI"]')).toHaveValue('285.5');
    await expect(page.locator('input[data-ticker="BND"]')).toHaveValue('74.2');

    await page.click('#prices-save-btn');
    await expect(page.locator('#prices-success')).toContainText('Saved');
  });

  test('Import CSV with no valid price rows shows an error', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'prices');

    await page.locator('#prices-file').setInputFiles({
      name: 'bad-prices.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Ticker,Price\nVTI,not-a-number\n'),
    });

    await expect(page.locator('#prices-error')).toBeVisible();
    await expect(page.locator('#prices-error')).toContainText('No valid');
  });

  test('Fetch from Yahoo Finance populates prices when API succeeds', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
    ]);
    await page.route('**/v7/finance/quote*', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ quoteResponse: { result: [{ symbol: 'VTI', regularMarketPrice: 291.25 }] } }),
    }));
    await page.goto('index.html');
    await goToView(page, 'prices');

    await page.click('#prices-fetch-btn');
    await expect(page.locator('#prices-success')).toContainText('Fetched prices for 1 of 1');
    await expect(page.locator('input[data-ticker="VTI"]')).toHaveValue('291.25');
  });

  test('Fetch from Yahoo Finance shows fallback error message when API fails', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
    ]);
    await page.route('**/v7/finance/quote*', route => route.fulfill({ status: 503, body: 'Unavailable' }));
    await page.goto('index.html');
    await goToView(page, 'prices');

    await page.click('#prices-fetch-btn');
    await expect(page.locator('#prices-error')).toBeVisible();
    await expect(page.locator('#prices-error')).toContainText('HTTP 503');
  });

  test('Save Prices with no valid prices entered shows an error', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, [
      { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VTI', securityName: '', shares: 100, costBasis: 21500 },
    ]);
    await page.goto('index.html');
    await goToView(page, 'prices');

    await page.click('#prices-save-btn');
    await expect(page.locator('#prices-error')).toBeVisible();
    await expect(page.locator('#prices-error')).toContainText('No valid prices');
  });
});
