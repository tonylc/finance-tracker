const { test, expect } = require('playwright/test');
const { ACCOUNT, seedAccounts } = require('./seed');

async function saveAccountWithType(page, { name, last4, format, type = 'credit' }) {
  await page.goto('index.html');
  await page.click('[data-view="settings"]');
  await page.click('#settings-add-btn');
  await page.fill('#sf-name', name);
  await page.fill('#sf-last4', last4);
  await page.selectOption('#sf-type', type);
  await page.fill('#sf-format-input', format);
  await page.click('#sf-save-btn');
}

// Navigate to Settings and click Add Account
async function openAddForm(page) {
  await page.click('[data-view="settings"]');
  await page.click('#settings-add-btn');
  await expect(page.locator('#settings-form-card')).toBeVisible();
}

// Fill form with JSON format array and save
async function fillAndSaveAccount(page, {
  name = 'Test Bank',
  last4 = '5678',
  format = '["date","description","amount"]',
} = {}) {
  await page.fill('#sf-name', name);
  await page.fill('#sf-last4', last4);
  await page.fill('#sf-format-input', format);
  await page.click('#sf-save-btn');
}

test.describe('Add Account Profile', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('index.html');
    await openAddForm(page);
  });

  test('filling name, last4, format; saving — account appears in table', async ({ page }) => {
    await fillAndSaveAccount(page);
    await expect(page.locator('#settings-form-card')).toBeHidden();
    await expect(page.locator('#settings-tbody')).toContainText('Test Bank');
    await expect(page.locator('#settings-tbody')).toContainText('*5678');
  });
});

test.describe('Edit Account Profile', () => {
  test('editing name and saving updates the account in the table', async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    await page.click('[data-view="settings"]');
    await page.click('#settings-tbody button:not(.btn-danger)'); // Edit button
    await expect(page.locator('#settings-form-title')).toHaveText('Edit Account');
    await page.fill('#sf-name', 'Updated Bank');
    await page.click('#sf-save-btn');
    await expect(page.locator('#settings-tbody')).toContainText('Updated Bank');
    await expect(page.locator('#settings-tbody')).not.toContainText('Chase');
  });

  test('editing last4 cascades accountKey to stored transactions and preserves duplicate detection in Categorize', async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    await page.evaluate(() => {
      localStorage.setItem('financeTrackerTx', JSON.stringify([
        { id: 'stored-1', accountKey: 'Chase *1234', date: '2026-01-10', description: 'Coffee Roasters', amount: -4.50, category: 'Coffee / Bakery', fix: false },
      ]));
    });
    await page.reload();

    // Change last4 from 1234 to 5678 in Settings
    await page.click('[data-view="settings"]');
    await page.click('#settings-tbody button:not(.btn-danger)');
    await page.fill('#sf-last4', '5678');
    await page.click('#sf-save-btn');

    // Load summary should reflect the updated accountKey
    await page.click('[data-view="load"]');
    await expect(page.locator('#accounts-list')).toContainText('Chase *5678');
    await expect(page.locator('#accounts-list')).not.toContainText('Chase *1234');

    // Categorize import with the updated account should still flag the stored row as a duplicate
    await page.click('[data-view="categorize"]');
    await page.selectOption('#cat-acct-profile', ACCOUNT.id);
    await page.fill('#cat-csv', '2026-01-10,Coffee Roasters,,-4.50');
    await page.click('#cat-import-btn');
    await expect(page.locator('#cat-tbody tr[data-idx="0"]')).toHaveClass(/row-duplicate/);
  });
});

test.describe('Last 4 Validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('index.html');
    await openAddForm(page);
  });

  test('last4 with special characters shows validation error and blocks save', async ({ page }) => {
    await page.fill('#sf-name', 'Test Bank');
    await page.fill('#sf-last4', '12!4');
    await page.fill('#sf-format-input', '["date","description","amount"]');
    await page.click('#sf-save-btn');
    await expect(page.locator('#sf-form-error')).toBeVisible();
    await expect(page.locator('#sf-form-error')).toContainText('alphanumeric');
    await expect(page.locator('#settings-form-card')).toBeVisible();
  });

});

test.describe('Column Format Validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('index.html');
    await openAddForm(page);
  });

  test('saving with invalid JSON shows error and blocks save', async ({ page }) => {
    await page.fill('#sf-name', 'Test Bank');
    await page.fill('#sf-last4', '5678');
    await page.fill('#sf-format-input', 'not json');
    await page.click('#sf-save-btn');
    await expect(page.locator('#sf-form-error')).toBeVisible();
    await expect(page.locator('#sf-form-error')).toContainText('JSON');
  });

  test('saving without amount field shows error and blocks save', async ({ page }) => {
    await page.fill('#sf-name', 'Test Bank');
    await page.fill('#sf-last4', '5678');
    await page.fill('#sf-format-input', '["date","description"]');
    await page.click('#sf-save-btn');
    await expect(page.locator('#sf-form-error')).toBeVisible();
    await expect(page.locator('#sf-form-error')).toContainText('Amount');
  });

  test('saving with debit_amount and credit_amount succeeds', async ({ page }) => {
    await page.fill('#sf-name', 'Test Bank');
    await page.fill('#sf-last4', '5678');
    await page.fill('#sf-format-input', '["date","description","debit_amount","credit_amount"]');
    await page.click('#sf-save-btn');
    await expect(page.locator('#settings-form-card')).toBeHidden();
    await expect(page.locator('#settings-tbody')).toContainText('Test Bank');
  });

});

test.describe('Delete Account Profile', () => {
  test.beforeEach(async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    await page.click('[data-view="settings"]');
  });

  test('clicking delete removes account from table', async ({ page }) => {
    await expect(page.locator('#settings-tbody')).toContainText('Chase');
    await page.click('#settings-tbody button.btn-danger');
    await expect(page.locator('#settings-empty')).toBeVisible();
    await expect(page.locator('#settings-table')).toBeHidden();
  });

  test('deleted account no longer appears in Load and Categorize dropdowns', async ({ page }) => {
    await page.click('#settings-tbody button.btn-danger');
    await page.click('[data-view="load"]');
    const loadOpts = await page.locator('#load-acct-profile option').allTextContents();
    expect(loadOpts.join('')).not.toContain('Chase');
    await page.click('[data-view="categorize"]');
    const catOpts = await page.locator('#cat-acct-profile option').allTextContents();
    expect(catOpts.join('')).not.toContain('Chase');
  });
});

test.describe('Export Settings', () => {
  test('export button shows JSON textarea containing all account profiles', async ({ page }) => {
    await seedAccounts(page);
    await page.goto('index.html');
    await page.click('[data-view="settings"]');
    await page.click('#settings-export-btn');
    await expect(page.locator('#settings-export-section')).toBeVisible();
    const json = await page.locator('#settings-export-field').inputValue();
    expect(json).toContain('seed-acct-1');
    expect(json).toContain('Chase');
    expect(json).toContain('1234');
  });
});

test.describe('Import Settings', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('index.html');
    await page.click('[data-view="settings"]');
  });

  test('pasting valid exported JSON and importing restores all accounts', async ({ page }) => {
    const validJSON = JSON.stringify([{
      id: 'imported-1',
      name: 'Imported Bank',
      last4: '9999',
      inputCsvFormat: ['date', 'description', null, 'amount'],
    }]);
    await page.fill('#settings-import-field', validJSON);
    await page.click('#settings-import-btn');
    await expect(page.locator('#settings-import-error')).toBeHidden();
    await expect(page.locator('#settings-tbody')).toContainText('Imported Bank');
    await expect(page.locator('#settings-tbody')).toContainText('*9999');
  });

  test('importing malformed JSON shows inline validation error', async ({ page }) => {
    await page.fill('#settings-import-field', '{not valid json}');
    await page.click('#settings-import-btn');
    await expect(page.locator('#settings-import-error')).toBeVisible();
  });

  test('importing a full backup with transactions replaces existing transactions and bootstraps Load and Budget views', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('financeTrackerTx', JSON.stringify([
        { id: 'old-1', accountKey: 'Old *0000', date: '2025-01-01', description: 'OLD TX', amount: -99, category: 'Misc', fix: false },
      ]));
    });
    await page.reload();
    await page.click('[data-view="settings"]');

    const backup = JSON.stringify({
      accounts: [{ id: 'imp-1', name: 'Chase', last4: '1234', type: 'credit', inputCsvFormat: ['date', 'description', 'amount'] }],
      payeeRules: { 'Coffee / Bakery': ['STARBUCKS'] },
      transactions: [
        { id: 'new-1', accountKey: 'Chase *1234', date: '2026-02-01', description: 'STARBUCKS', amount: -6.25, category: 'Coffee / Bakery', fix: false },
      ],
    });
    await page.fill('#settings-import-field', backup);
    await page.click('#settings-import-btn');

    await expect(page.locator('#settings-import-error')).toBeHidden();
    await page.click('[data-view="load"]');
    await expect(page.locator('#total-tx-count')).toHaveText('1');
    await expect(page.locator('#accounts-list')).toContainText('Chase *1234');
    await expect(page.locator('#accounts-list')).not.toContainText('Old *0000');
  });

  test('importing settings without transactions preserves existing transactions', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('financeTrackerTx', JSON.stringify([
        { id: 'keep-1', accountKey: 'Existing *0000', date: '2025-01-01', description: 'KEEP ME', amount: -42, category: 'Misc', fix: false },
      ]));
    });
    await page.reload();
    await page.click('[data-view="settings"]');

    const settingsOnly = JSON.stringify({
      accounts: [{ id: 'imp-1', name: 'Chase', last4: '1234', type: 'credit', inputCsvFormat: ['date', 'description', 'amount'] }],
      payeeRules: { 'Coffee / Bakery': ['STARBUCKS'] },
    });
    await page.fill('#settings-import-field', settingsOnly);
    await page.click('#settings-import-btn');

    await page.click('[data-view="load"]');
    await expect(page.locator('#total-tx-count')).toHaveText('1');
    await expect(page.locator('#accounts-list')).toContainText('Existing *0000');
  });

});

test.describe('Amount Sign Inversion', () => {
  async function addInvertAccount(page) {
    await page.goto('index.html');
    await page.click('[data-view="settings"]');
    await page.click('#settings-add-btn');
    await page.fill('#sf-name', 'My Bank');
    await page.fill('#sf-last4', '7777');
    await page.fill('#sf-format-input', '["date","description","-amount","category","fix"]');
    await page.click('#sf-save-btn');
    await expect(page.locator('#settings-form-card')).toBeHidden();
  }

  // Correct single-inversion: -amount normalizes at raw ingestion (Categorize view)
  test('account with -amount format: positive raw amounts are normalized to negative on Categorize import', async ({ page }) => {
    await addInvertAccount(page);
    await page.click('[data-view="categorize"]');
    await page.selectOption('#cat-acct-profile', { label: 'My Bank *7777' });
    await page.fill('#cat-csv', '2024-03-01,Coffee,5.00,Coffee / Bakery,false');
    await page.click('#cat-import-btn');
    expect(await page.evaluate(() => state.catSession[0].amount)).toBe(-5);
  });

  // Regression guard: crossing the Categorize-export → Load-import seam must not double-flip
  test('normalized amounts survive a Categorize-export → Load-import round-trip without double-inversion', async ({ page }) => {
    await addInvertAccount(page);

    // Categorize import of raw positive amounts → normalized to negative
    await page.click('[data-view="categorize"]');
    await page.selectOption('#cat-acct-profile', { label: 'My Bank *7777' });
    await page.fill('#cat-csv', '2024-03-01,Coffee,5.00,Coffee / Bakery,false\n2024-03-15,Groceries,20.00,Groceries,false');
    await page.click('#cat-import-btn');
    await page.click('#cat-export-btn');
    const canonical = await page.locator('#export-output').inputValue();
    const dataRows = canonical.trim().split('\n').slice(1).join('\n'); // drop header row

    // Load-import the canonical export for the same (-amount) account
    await page.click('[data-view="load"]');
    await page.selectOption('#load-acct-profile', { label: 'My Bank *7777' });
    await page.fill('#load-csv', dataRows);
    await page.click('#load-import-btn');

    // Budget total stays normalized (-$25.00), NOT double-flipped to +$25.00
    await page.click('[data-view="budget"]');
    await expect(page.locator('#budget-month-total-banner')).toHaveText('-$25.00');
  });
});

test.describe('Account Type', () => {
  test('type:bank saved as Bank Account appears in settings table', async ({ page }) => {
    await saveAccountWithType(page, {
      name: 'My Bank', last4: '9999',
      format: '["date","description",null,"amount"]',
      type: 'bank',
    });
    await expect(page.locator('#settings-tbody')).toContainText('Bank Account');
  });

  test('type:credit saved as Credit Card appears in settings table', async ({ page }) => {
    await saveAccountWithType(page, {
      name: 'My Card', last4: '1111',
      format: '["date","description","amount"]',
      type: 'credit',
    });
    await expect(page.locator('#settings-tbody')).toContainText('Credit Card');
  });
});

test.describe('Payee Auto-Categorize Rules', () => {
  test('imports, displays alphabetically by category, exports minified JSON, and discovers verified candidates', async ({ page }) => {
    await page.goto('index.html');
    await page.click('[data-view="settings"]');

    const rulesJson = JSON.stringify({
      'Restaurants': ['ZETA GRILL', 'ALPHA DINER'],
      'Coffee / Bakery': ['MORNING BREW'],
    });
    await page.fill('#payee-import-field', rulesJson);
    await page.click('#payee-import-btn');

    await expect(page.locator('#payee-rules-list')).toContainText('Coffee / Bakery');
    await expect(page.locator('#payee-rules-list')).toContainText('ALPHA DINER');

    await page.click('#payee-export-btn');
    const exported = await page.inputValue('#payee-export-field');
    expect(exported).not.toContain('\n');
    expect(JSON.parse(exported)['Restaurants']).toEqual(['ALPHA DINER', 'ZETA GRILL']);

    // Seed loaded transactions with a 6-count single-category payee and a multi-category payee (VENMO)
    await page.evaluate(() => {
      const txs = [
        ...Array.from({ length: 6 }, (_, i) => ({
          id: `t${i}`, accountKey: 'Chase *1234', date: '2026-01-10',
          description: `TST* TACO PLACE - ${i}`, amount: -12, category: 'Restaurants', fix: false,
        })),
        ...Array.from({ length: 5 }, (_, i) => ({
          id: `v1_${i}`, accountKey: 'Chase *1234', date: '2026-01-11',
          description: 'VENMO PAYMENT', amount: -20, category: 'Restaurants', fix: false,
        })),
        ...Array.from({ length: 3 }, (_, i) => ({
          id: `v2_${i}`, accountKey: 'Chase *1234', date: '2026-01-12',
          description: 'VENMO PAYMENT', amount: -30, category: 'Bills', fix: false,
        })),
      ];
      localStorage.setItem('financeTrackerTx', JSON.stringify(txs));
    });
    await page.reload();
    await page.click('[data-view="settings"]');

    await page.click('#payee-discover-btn');
    await expect(page.locator('#payee-candidates-tbody tr')).toHaveCount(1);
    await expect(page.locator('#payee-candidates-tbody .payee-candidate-pattern')).toHaveValue('TACO PLACE');

    // User verifies and clicks Add Selected Rules
    await page.click('#payee-add-selected-btn');
    await expect(page.locator('#payee-rules-list')).toContainText('TACO PLACE');
  });

  test('deleting a payee rule removes it from the list and shows empty state when none remain', async ({ page }) => {
    await page.goto('index.html');
    await page.click('[data-view="settings"]');

    await page.fill('#payee-import-field', JSON.stringify({ 'Coffee / Bakery': ['STARBUCKS'] }));
    await page.click('#payee-import-btn');
    await expect(page.locator('#payee-rules-list')).toContainText('STARBUCKS');

    await page.locator('#payee-rules-list button[title="Remove pattern"]').click();
    await expect(page.locator('#payee-rules-empty')).toBeVisible();
  });

  test('importing invalid payee rules JSON displays an error message', async ({ page }) => {
    await page.goto('index.html');
    await page.click('[data-view="settings"]');

    await page.fill('#payee-import-field', '{"UnknownCategory":["FOO"]}');
    await page.click('#payee-import-btn');

    await expect(page.locator('#payee-import-error')).toBeVisible();
    await expect(page.locator('#payee-import-error')).toContainText('Unknown');
  });
});

test.describe('Google Drive Sync', () => {
  const MOCK_CLIENT_ID = '1234567890-testclient.apps.googleusercontent.com';

  async function mockGoogleAuth(page) {
    await page.addInitScript(() => {
      window.google = {
        accounts: {
          oauth2: {
            initTokenClient: ({ callback }) => ({
              requestAccessToken: () => callback({ access_token: 'mock-access-token', expires_in: 3600 }),
            }),
            revoke: (_token, cb) => { if (cb) cb(); },
          },
        },
      };
    });
  }

  test('connects to Google Drive, creates apps/finance-tracker folders, saves backup, and restores backup in fresh state', async ({ page }) => {
    await mockGoogleAuth(page);

    let savedBackupBody = '';
    const createdFolders = [];
    const existingFolders = {};

    await page.route('https://www.googleapis.com/**', async route => {
      const url = route.request().url();
      const method = route.request().method();

      // Create folder in Drive
      if (url.includes('/drive/v3/files') && !url.includes('/upload/') && method === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        if (body.mimeType === 'application/vnd.google-apps.folder') {
          const id = `folder-${body.name}`;
          const parent = Array.isArray(body.parents) ? body.parents[0] : '';
          createdFolders.push({ name: body.name, parent });
          existingFolders[body.name] = { id, name: body.name, trashed: false, modifiedTime: '2026-03-01T12:00:00Z' };
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ id, name: body.name }),
          });
        }
      }
      // Upload new backup file
      if (url.includes('/upload/drive/v3/files') && method === 'POST') {
        savedBackupBody = route.request().postData() || '';
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id: 'drive-file-1', name: 'finance-tracker-backup.json', modifiedTime: '2026-03-01T12:00:00Z' }),
        });
      }
      // Download backup file content
      if (url.includes('/drive/v3/files/drive-file-1') && url.includes('alt=media')) {
        const parts = savedBackupBody.split('\r\n\r\n');
        const jsonPart = parts[2].split('\r\n--')[0];
        return route.fulfill({ status: 200, contentType: 'application/json', body: jsonPart });
      }
      // List files/folders in Drive
      if (url.includes('/drive/v3/files') && method === 'GET') {
        const decoded = decodeURIComponent(url);
        if (decoded.includes("application/vnd.google-apps.folder")) {
          const files = Object.values(existingFolders);
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files }) });
        }
        const files = savedBackupBody
          ? [{ id: 'drive-file-1', name: 'finance-tracker-backup.json', modifiedTime: '2026-03-01T12:00:00Z', trashed: false }]
          : [];
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files }) });
      }
      return route.fulfill({ status: 404, body: '{}' });
    });

    await seedAccounts(page);
    await page.goto('index.html');
    await page.evaluate(() => {
      localStorage.setItem('financeTrackerTx', JSON.stringify([
        { id: 'tx-1', accountKey: 'Chase *1234', date: '2026-02-01', description: 'STARBUCKS', amount: -5.75, category: 'Coffee / Bakery', fix: false },
      ]));
    });
    await page.reload();
    await page.click('[data-view="settings"]');

    // Save Client ID and connect
    await page.fill('#gdrive-client-id', MOCK_CLIENT_ID);
    await page.click('#gdrive-save-client-id-btn');
    await page.click('#gdrive-connect-btn');
    await expect(page.locator('#gdrive-status')).toContainText('Connected');

    // Save backup to Drive
    await page.click('#gdrive-push-btn');
    await expect(page.locator('#gdrive-feedback')).toContainText('Saved backup to Google Drive');
    await expect(page.locator('#gdrive-feedback')).toContainText('1 transaction');
    await expect(page.locator('#gdrive-feedback')).toHaveClass(/gdrive-feedback-animate/);
    expect(createdFolders).toEqual([
      { name: 'apps', parent: 'root' },
      { name: 'finance-tracker', parent: 'folder-apps' },
    ]);
    expect(savedBackupBody).toContain('"parents":["folder-finance-tracker"]');
    expect(savedBackupBody).toContain('STARBUCKS');

    // Wipe local data to simulate restoring on another device
    await page.evaluate(() => {
      localStorage.removeItem('financeTrackerTx');
      localStorage.removeItem('financeTrackerConfig');
    });
    await page.reload();
    await page.click('[data-view="settings"]');
    await page.click('#gdrive-connect-btn');

    // Restore backup from Drive
    await page.click('#gdrive-pull-btn');
    await expect(page.locator('#gdrive-feedback')).toContainText('Restored backup from Google Drive');
    await expect(page.locator('#gdrive-feedback')).toContainText('1 transaction');
    await expect(page.locator('#gdrive-feedback')).toHaveClass(/gdrive-feedback-animate/);
    await page.click('[data-view="load"]');
    await expect(page.locator('#total-tx-count')).toHaveText('1');
    await expect(page.locator('#accounts-list')).toContainText('Chase *1234');
  });

  test('saving an invalid Client ID shows inline error and blocks connect', async ({ page }) => {
    await page.goto('index.html');
    await page.click('[data-view="settings"]');
    await page.fill('#gdrive-client-id', 'not-valid-id');
    await page.click('#gdrive-save-client-id-btn');
    await expect(page.locator('#gdrive-feedback')).toBeVisible();
    await expect(page.locator('#gdrive-feedback')).toContainText('.apps.googleusercontent.com');
    await expect(page.locator('#gdrive-connect-btn')).toBeDisabled();
  });

  test('restoring when no backup exists in Drive shows inline error without losing local data', async ({ page }) => {
    await mockGoogleAuth(page);
    await page.route('https://www.googleapis.com/**', async route => {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files: [] }) });
    });

    await seedAccounts(page);
    await page.goto('index.html');
    await page.evaluate(() => {
      localStorage.setItem('financeTrackerTx', JSON.stringify([
        { id: 'keep-1', accountKey: 'Chase *1234', date: '2026-02-01', description: 'KEEP', amount: -10, category: 'Misc', fix: false },
      ]));
    });
    await page.reload();
    await page.click('[data-view="settings"]');

    await page.fill('#gdrive-client-id', MOCK_CLIENT_ID);
    await page.click('#gdrive-save-client-id-btn');
    await page.click('#gdrive-connect-btn');
    await page.click('#gdrive-pull-btn');

    await expect(page.locator('#gdrive-feedback')).toBeVisible();
    await expect(page.locator('#gdrive-feedback')).toContainText('No backup file found');
    await page.click('[data-view="load"]');
    await expect(page.locator('#total-tx-count')).toHaveText('1');
  });

  test('blocks saving backup when local transactions are empty without calling Drive upload', async ({ page }) => {
    await mockGoogleAuth(page);
    let uploadAttempted = false;
    await page.route('https://www.googleapis.com/**', async route => {
      if (route.request().url().includes('/upload/')) uploadAttempted = true;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files: [] }) });
    });

    await seedAccounts(page);
    await page.goto('index.html');
    await page.click('[data-view="settings"]');
    await page.fill('#gdrive-client-id', MOCK_CLIENT_ID);
    await page.click('#gdrive-save-client-id-btn');
    await page.click('#gdrive-connect-btn');
    await page.click('#gdrive-push-btn');

    await expect(page.locator('#gdrive-feedback')).toBeVisible();
    await expect(page.locator('#gdrive-feedback')).toContainText('no local transactions');
    expect(uploadAttempted).toBe(false);
  });

  test('blocks saving backup when any account has fewer local transactions than stored in Drive', async ({ page }) => {
    await mockGoogleAuth(page);
    let uploadAttempted = false;
    const cloudBackup = JSON.stringify({
      accounts: [{ id: 'a1', name: 'Chase', last4: '1234', type: 'credit', inputCsvFormat: ['date', 'description', 'amount'] }],
      payeeRules: {},
      transactions: [
        { id: 'c1', accountKey: 'Chase *1234', date: '2026-02-01', description: 'TX 1', amount: -10, category: 'Misc', fix: false },
        { id: 'c2', accountKey: 'Chase *1234', date: '2026-02-02', description: 'TX 2', amount: -20, category: 'Misc', fix: false },
        { id: 'c3', accountKey: 'Amex *9999', date: '2026-02-03', description: 'TX 3', amount: -30, category: 'Misc', fix: false },
      ],
    });

    await page.route('https://www.googleapis.com/**', async route => {
      const url = route.request().url();
      if (url.includes('/upload/')) {
        uploadAttempted = true;
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      }
      if (url.includes('/drive/v3/files/drive-file-1') && url.includes('alt=media')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: cloudBackup });
      }
      if (url.includes('/drive/v3/files')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ files: [{ id: 'drive-file-1', name: 'finance-tracker-backup.json', trashed: false, modifiedTime: '2026-03-01T12:00:00Z' }] }),
        });
      }
      return route.fulfill({ status: 404, body: '{}' });
    });

    await seedAccounts(page);
    await page.goto('index.html');
    await page.evaluate(() => {
      // Total is 3 (same as cloud), but Amex *9999 has 0 local vs 1 in Drive
      localStorage.setItem('financeTrackerTx', JSON.stringify([
        { id: 'l1', accountKey: 'Chase *1234', date: '2026-02-01', description: 'TX 1', amount: -10, category: 'Misc', fix: false },
        { id: 'l2', accountKey: 'Chase *1234', date: '2026-02-02', description: 'TX 2', amount: -20, category: 'Misc', fix: false },
        { id: 'l3', accountKey: 'Chase *1234', date: '2026-02-04', description: 'TX 4', amount: -40, category: 'Misc', fix: false },
      ]));
    });
    await page.reload();
    await page.click('[data-view="settings"]');
    await page.fill('#gdrive-client-id', MOCK_CLIENT_ID);
    await page.click('#gdrive-save-client-id-btn');
    await page.click('#gdrive-connect-btn');
    await page.click('#gdrive-push-btn');

    await expect(page.locator('#gdrive-feedback')).toBeVisible();
    await expect(page.locator('#gdrive-feedback')).toContainText('Amex *9999 (0 local vs 1 in Drive)');
    expect(uploadAttempted).toBe(false);
  });

  test('moves a cached legacy backup file from Drive root into apps/finance-tracker on save', async ({ page }) => {
    await mockGoogleAuth(page);
    let patchUrl = '';
    const existingCloudBackup = JSON.stringify({
      accounts: [{ id: 'seed-acct-1', name: 'Chase', last4: '1234', type: 'credit', inputCsvFormat: ['date', 'description', null, 'amount'] }],
      payeeRules: {},
      transactions: [
        { id: 'tx-1', accountKey: 'Chase *1234', date: '2026-02-01', description: 'STARBUCKS', amount: -5.75, category: 'Coffee / Bakery', fix: false },
      ],
    });

    await page.route('https://www.googleapis.com/**', async route => {
      const url = route.request().url();
      const method = route.request().method();

      if (url.includes('/upload/drive/v3/files/legacy-file-1') && method === 'PATCH') {
        patchUrl = url;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id: 'legacy-file-1', name: 'finance-tracker-backup.json', modifiedTime: '2026-03-02T12:00:00Z' }),
        });
      }
      if (url.includes('/drive/v3/files/legacy-file-1') && url.includes('alt=media')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: existingCloudBackup });
      }
      if (url.includes('/drive/v3/files/legacy-file-1') && url.includes('fields=')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'legacy-file-1', name: 'finance-tracker-backup.json', trashed: false, parents: ['my-drive-root-id'] }) });
      }
      if (url.includes('/drive/v3/files') && method === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        const id = body.name === 'apps' ? 'folder-apps' : 'folder-finance-tracker';
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id, name: body.name }) });
      }
      if (url.includes('/drive/v3/files') && method === 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files: [] }) });
      }
      return route.fulfill({ status: 404, body: '{}' });
    });

    await seedAccounts(page);
    await page.goto('index.html');
    await page.evaluate((clientId) => {
      localStorage.setItem('financeTrackerGDrive', JSON.stringify({
        clientId,
        backupFileId: 'legacy-file-1',
        lastSyncedAt: '2026-03-01T12:00:00Z',
      }));
      localStorage.setItem('financeTrackerTx', JSON.stringify([
        { id: 'tx-1', accountKey: 'Chase *1234', date: '2026-02-01', description: 'STARBUCKS', amount: -5.75, category: 'Coffee / Bakery', fix: false },
      ]));
    }, MOCK_CLIENT_ID);
    await page.reload();
    await page.click('[data-view="settings"]');

    await page.click('#gdrive-connect-btn');
    await page.click('#gdrive-push-btn');

    await expect(page.locator('#gdrive-feedback')).toContainText('Saved backup to Google Drive');
    expect(patchUrl).toContain('addParents=folder-finance-tracker');
    expect(patchUrl).toContain('removeParents=my-drive-root-id');
  });

  test('ignores a trashed cached backupFileId, creates a fresh backup in apps/finance-tracker, and shows Drive links', async ({ page }) => {
    await mockGoogleAuth(page);
    let createdFreshFile = false;
    let patchedTrashedFile = false;

    await page.route('https://www.googleapis.com/**', async route => {
      const url = route.request().url();
      const method = route.request().method();

      if (url.includes('/drive/v3/files/trashed-file-1') && url.includes('fields=')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id: 'trashed-file-1', name: 'finance-tracker-backup.json', trashed: true, parents: ['root-id'] }),
        });
      }
      if (url.includes('/upload/drive/v3/files/trashed-file-1') && method === 'PATCH') {
        patchedTrashedFile = true;
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      }
      if (url.includes('/upload/drive/v3/files') && method === 'POST') {
        createdFreshFile = true;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id: 'fresh-file-1', name: 'finance-tracker-backup.json', modifiedTime: '2026-03-03T12:00:00Z' }),
        });
      }
      if (url.includes('/drive/v3/files') && method === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        const id = body.name === 'apps' ? 'folder-apps' : 'folder-finance-tracker';
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id, name: body.name }) });
      }
      if (url.includes('/drive/v3/files') && method === 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files: [] }) });
      }
      return route.fulfill({ status: 404, body: '{}' });
    });

    await seedAccounts(page);
    await page.goto('index.html');
    await page.evaluate((clientId) => {
      localStorage.setItem('financeTrackerGDrive', JSON.stringify({
        clientId,
        backupFileId: 'trashed-file-1',
        lastSyncedAt: '2026-03-01T12:00:00Z',
      }));
      localStorage.setItem('financeTrackerTx', JSON.stringify([
        { id: 'tx-1', accountKey: 'Chase *1234', date: '2026-02-01', description: 'STARBUCKS', amount: -5.75, category: 'Coffee / Bakery', fix: false },
      ]));
    }, MOCK_CLIENT_ID);
    await page.reload();
    await page.click('[data-view="settings"]');

    await page.click('#gdrive-connect-btn');
    await page.click('#gdrive-push-btn');

    await expect(page.locator('#gdrive-feedback')).toContainText('Saved backup to Google Drive');
    expect(patchedTrashedFile).toBe(false);
    expect(createdFreshFile).toBe(true);
    await expect(page.locator('#gdrive-folder-link')).toHaveAttribute('href', 'https://drive.google.com/drive/folders/folder-finance-tracker');
    await expect(page.locator('#gdrive-file-link')).toHaveAttribute('href', 'https://drive.google.com/file/d/fresh-file-1/view');
  });
});
