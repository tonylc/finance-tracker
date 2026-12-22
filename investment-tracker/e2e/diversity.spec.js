const { test, expect } = require('@playwright/test');
const { seedAccounts, seedHoldings, VANGUARD_ACCOUNT, goToView } = require('./seed');

test.describe('Diversity View', () => {
  test('given overlapping funds, stocks, international equity, and cash, renders X-Ray look-through, wrapper groups, breakdowns, and respects Privacy Mode', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(
      page,
      [
        { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VOO',   securityName: 'Vanguard S&P 500 ETF', shares: 10, costBasis: 4000 },
        { id: 'h2', accountKey: 'Vanguard *1234', ticker: 'VFIAX', securityName: 'Vanguard 500 Admiral', shares: 5,  costBasis: 2000 },
        { id: 'h3', accountKey: 'Vanguard *1234', ticker: 'AAPL',  securityName: 'Apple Inc',            shares: 5,  costBasis: 1000 },
        { id: 'h4', accountKey: 'Vanguard *1234', ticker: 'SHEL',  securityName: 'Shell PLC',            shares: 10, costBasis: 800 },
        { id: 'h5', accountKey: 'Vanguard *1234', ticker: 'VMFXX', securityName: 'Money Market',         shares: 500, costBasis: 500 },
      ],
      {
        fetchedAt: '2026-05-21',
        prices: { VOO: 500, VFIAX: 500, AAPL: 200, SHEL: 100, VMFXX: 1 },
      }
    );

    await page.goto('index.html');
    await goToView(page, 'diversity');

    // Total = 5000 + 2500 + 1000 + 1000 + 500 = $10,000.00, 100% classified
    await expect(page.locator('#div-total-value')).toContainText('$10,000.00');
    await expect(page.locator('#div-classified-pct')).toContainText('100.0%');
    await expect(page.locator('#div-unclassified-alert')).not.toBeVisible();

    // Look-through company row combines direct AAPL + VOO/VFIAX ETF exposure and shows market cap
    await expect(page.locator('#div-companies-tbody')).toContainText('AAPL');
    await expect(page.locator('#div-companies-tbody')).toContainText('VFIAX');
    await expect(page.locator('#div-companies-tbody')).toContainText('VOO');
    const aaplRow = page.locator('#div-companies-tbody tr', { hasText: 'AAPL' }).first();
    await expect(aaplRow).toContainText('Large');

    // Wrapper group surfaces VOO + VFIAX ($7,500.00 / 75.0%)
    await expect(page.locator('#div-wrappers-tbody')).toContainText('VFIAX');
    await expect(page.locator('#div-wrappers-tbody')).toContainText('VOO');
    await expect(page.locator('#div-wrappers-tbody')).toContainText('75.0%');

    // Sector, Asset Class, and Geography tables render (including sector contributors)
    const techSectorRow = page.locator('#div-sectors-tbody tr', { hasText: 'Information Technology' });
    await expect(techSectorRow).toContainText('AAPL');
    await expect(techSectorRow).toContainText('VOO');
    const energySectorRow = page.locator('#div-sectors-tbody tr', { hasText: 'Energy' });
    await expect(energySectorRow).toContainText('SHEL');
    await expect(page.locator('#div-asset-tbody')).toContainText('Equity');
    await expect(page.locator('#div-asset-tbody')).toContainText('Cash');
    await expect(page.locator('#div-geo-tbody')).toContainText('US');
    await expect(page.locator('#div-geo-tbody')).toContainText('International');

    // Double-click Analyzed Value to toggle Privacy Mode: masks $ values, keeps %
    await page.locator('#div-total-value-stat').dblclick();
    await expect(page.locator('#div-total-value')).toHaveText('••••••');
    await expect(page.locator('#div-wrappers-tbody')).not.toContainText('$7,500.00');
    await expect(page.locator('#div-wrappers-tbody')).toContainText('75.0%');
  });

  test('given an unclassified ticker, clicking its alert chip and saving a profile updates breakdowns and persists across reload', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(
      page,
      [
        { id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VOO',   securityName: 'Vanguard S&P 500 ETF', shares: 8,  costBasis: 3200 },
        { id: 'h2', accountKey: 'Vanguard *1234', ticker: 'NEWCO', securityName: 'New Health Corp',      shares: 10, costBasis: 900 },
      ],
      {
        fetchedAt: '2026-05-21',
        prices: { VOO: 500, NEWCO: 100 },
      }
    );

    await page.goto('index.html');
    await goToView(page, 'diversity');

    // $4,000 classified / $5,000 total = 80.0%
    await expect(page.locator('#div-unclassified-alert')).toBeVisible();
    await expect(page.locator('#div-unclassified-alert')).toContainText('NEWCO');
    await expect(page.locator('#div-classified-pct')).toContainText('80.0%');

    // Click chip to prefill inline profile form and classify as Mid-Cap US Health Care stock
    await page.click('.div-classify-chip[data-ticker="NEWCO"]');
    await expect(page.locator('#dp-ticker')).toHaveValue('NEWCO');
    await page.selectOption('#dp-type', 'stock');
    await page.selectOption('#dp-sector', 'Health Care');
    await page.selectOption('#dp-cap', 'Mid');
    await page.click('#dp-save-btn');

    await expect(page.locator('#div-unclassified-alert')).not.toBeVisible();
    await expect(page.locator('#div-classified-pct')).toContainText('100.0%');
    await expect(page.locator('#div-companies-tbody')).toContainText('NEWCO');
    await expect(page.locator('#div-companies-tbody tr', { hasText: 'NEWCO' })).toContainText('Mid');
    await expect(page.locator('#div-sectors-tbody tr', { hasText: 'Health Care' })).toContainText('NEWCO');

    // Reload and verify custom profile persisted in localStorage
    await page.reload();
    await goToView(page, 'diversity');
    await expect(page.locator('#div-unclassified-alert')).not.toBeVisible();
    await expect(page.locator('#div-classified-pct')).toContainText('100.0%');
  });

  test('submitting an invalid inline profile or invalid profiles JSON displays validation errors', async ({ page }) => {
    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(
      page,
      [{ id: 'h1', accountKey: 'Vanguard *1234', ticker: 'VOO', securityName: 'Vanguard S&P 500', shares: 2, costBasis: 800 }],
      { fetchedAt: '2026-05-21', prices: { VOO: 500 } }
    );

    await page.goto('index.html');
    await goToView(page, 'diversity');

    await page.click('#div-toggle-profiles-btn');
    await page.fill('#dp-ticker', 'SELF');
    await page.selectOption('#dp-type', 'proxy');
    await page.fill('#dp-proxy-ticker', 'SELF');
    await page.click('#dp-save-btn');
    await expect(page.locator('#dp-form-error')).toBeVisible();

    await page.fill('#dp-import-field', '{invalid-json');
    await page.click('#dp-import-btn');
    await expect(page.locator('#dp-import-error')).toBeVisible();
  });

  test('when more than 10 company exposures exist, shows top 10 by default and toggles only direct holdings in the extra drawer', async ({ page }) => {
    const tickers = ['AAPL', 'SHEL', 'NVDA', 'AMZN', 'META', 'GOOGL', 'AVGO', 'TSLA', 'JPM', 'LLY', 'UNH', 'XOM', 'COST'];
    const holdings = [
      ...tickers.map((t, i) => ({
        id: `h${i + 1}`,
        accountKey: 'Vanguard *1234',
        ticker: t,
        securityName: t,
        shares: 10,
        costBasis: (tickers.length - i) * 100,
      })),
      // Large VOO holding creates fund-only MSFT exposure that would otherwise rank inside the top 10
      { id: 'h-voo', accountKey: 'Vanguard *1234', ticker: 'VOO', securityName: 'Vanguard S&P 500 ETF', shares: 100, costBasis: 40000 },
    ];
    const prices = { VOO: 500 };
    tickers.forEach((t, i) => { prices[t] = (tickers.length - i) * 10; });

    await seedAccounts(page, [VANGUARD_ACCOUNT]);
    await seedHoldings(page, holdings, { fetchedAt: '2026-05-21', prices });
    await page.goto('index.html');
    await goToView(page, 'diversity');

    // Top 10 direct holdings visible by default; fund-only MSFT excluded from both top 10 and drawer
    await expect(page.locator('#div-companies-tbody tr.div-company-row')).toHaveCount(10);
    await expect(page.locator('#div-companies-tbody')).toContainText('AAPL');
    await expect(page.locator('#div-companies-tbody')).not.toContainText('MSFT');
    await expect(page.locator('#div-companies-tbody')).not.toContainText('COST');
    await expect(page.locator('#div-companies-drawer-toggle')).toBeVisible();
    await expect(page.locator('#div-companies-drawer-toggle')).toContainText('Show 3 more');

    // Open drawer — all 13 direct holdings visible, fund-only MSFT still excluded
    await page.click('#div-companies-drawer-toggle');
    await expect(page.locator('#div-companies-tbody tr.div-company-row')).toHaveCount(13);
    await expect(page.locator('#div-companies-tbody')).toContainText('UNH');
    await expect(page.locator('#div-companies-tbody')).toContainText('XOM');
    await expect(page.locator('#div-companies-tbody')).toContainText('COST');
    await expect(page.locator('#div-companies-tbody')).not.toContainText('MSFT');
    await expect(page.locator('#div-companies-drawer-toggle')).toContainText('Hide 3');

    // Close drawer — back to top 10
    await page.click('#div-companies-drawer-toggle');
    await expect(page.locator('#div-companies-tbody tr.div-company-row')).toHaveCount(10);
    await expect(page.locator('#div-companies-tbody')).not.toContainText('COST');
  });

  test('shows Cost Basis and Net Gain on direct-only rows, hides Direct sub-rows by default until clicked, excludes no-basis lots, and respects Privacy Mode', async ({ page }) => {
    await seedAccounts(page, [
      VANGUARD_ACCOUNT,
      { id: 'seed-acct-2', name: 'Brokerage', last4: '9999', inputCsvFormat: ['ticker', 'security_name', 'shares', 'cost_basis_per_share'] },
    ]);
    await seedHoldings(
      page,
      [
        { id: 'h1', accountKey: 'Vanguard *1234',  ticker: 'VOO',   securityName: 'Vanguard S&P 500 ETF', shares: 10, costBasis: 4000 },
        { id: 'h2', accountKey: 'Vanguard *1234',  ticker: 'VFIAX', securityName: 'Vanguard 500 Admiral', shares: 5,  costBasis: 2000 },
        { id: 'h3', accountKey: 'Vanguard *1234',  ticker: 'AAPL',  securityName: 'Apple Inc',            shares: 5,  costBasis: 800  },
        { id: 'h4', accountKey: 'Brokerage *9999', ticker: 'AAPL',  securityName: 'Apple Inc',            shares: 10, costBasis: 0    },
        { id: 'h5', accountKey: 'Vanguard *1234',  ticker: 'SHEL',  securityName: 'Shell PLC',            shares: 10, costBasis: 800  },
      ],
      { fetchedAt: '2026-05-21', prices: { VOO: 500, VFIAX: 500, AAPL: 200, SHEL: 100 } }
    );
    await page.goto('index.html');
    await goToView(page, 'diversity');

    // Direct-only SHEL: value $1,000, costBasis $800, gain +$200 (+25.00%) on main row
    const shelRow = page.locator('#div-companies-tbody tr.div-company-row', { hasText: 'SHEL' });
    await expect(shelRow).toContainText('$800.00');
    await expect(shelRow).toContainText('$200.00');
    await expect(shelRow).toContainText('+25.00%');

    // Mixed AAPL: Direct sub-row is HIDDEN by default
    const aaplRow = page.locator('#div-companies-tbody tr.div-company-row', { hasText: 'AAPL' });
    const aaplDirectRow = page.locator('#div-companies-tbody tr.div-company-direct-subrow', { hasText: 'AAPL' });
    await expect(aaplDirectRow).toHaveCount(0);

    // Click AAPL row to expand Direct sub-row — excludes the $2,000 no-basis lot, showing $1,000 value, $800 basis, +$200 (+25.00%)
    await aaplRow.click();
    await expect(aaplDirectRow).toBeVisible();
    await expect(aaplDirectRow).toContainText('$1,000.00');
    await expect(aaplDirectRow).toContainText('$800.00');
    await expect(aaplDirectRow).toContainText('$200.00');
    await expect(aaplDirectRow).toContainText('+25.00%');

    // Wrapper group VOO + VFIAX: costBasis $6,000, gain +$1,500 (+25.00%)
    const vooWrapRow = page.locator('#div-wrappers-tbody tr', { hasText: 'VOO' });
    await expect(vooWrapRow).toContainText('$6,000.00');
    await expect(vooWrapRow).toContainText('$1,500.00');
    await expect(vooWrapRow).toContainText('+25.00%');

    // Privacy Mode hides dollar Cost Basis / Net Gain but keeps +25.00% visible
    await page.locator('#div-total-value-stat').dblclick();
    await expect(shelRow).not.toContainText('$800.00');
    await expect(shelRow).toContainText('+25.00%');
    await expect(aaplDirectRow).not.toContainText('$800.00');
    await expect(aaplDirectRow).toContainText('+25.00%');
    await expect(vooWrapRow).not.toContainText('$6,000.00');
    await expect(vooWrapRow).toContainText('+25.00%');

    // Clicking AAPL row again collapses the Direct sub-row
    await aaplRow.click();
    await expect(aaplDirectRow).toHaveCount(0);
  });
});
