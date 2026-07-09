const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const assert = require('assert');

describe('Login flow E2E tests', function () {
  let driver;
  const baseUrl = process.env.TEST_URL || 'http://localhost:5173/#/login';

  before(async function () {
    const options = new chrome.Options();
    // Run headless in CI or if run locally with HEADLESS=true
    if (process.env.CI || process.env.HEADLESS === 'true') {
      options.addArguments('--headless');
      options.addArguments('--disable-gpu');
      options.addArguments('--no-sandbox');
      options.addArguments('--disable-dev-shm-usage');
    }

    driver = await new Builder()
      .forBrowser('chrome')
      .setChromeOptions(options)
      .build();
  });

  after(async function () {
    if (driver) {
      await driver.quit();
    }
  });

  it('Should successfully navigate to login page, enter details, and redirect to dashboard', async function () {
    this.timeout(20000);

    // 1. Navigate to the login page
    await driver.get(baseUrl);

    // 2. Wait for email input to be loaded
    const emailInput = await driver.wait(until.elementLocated(By.id('email')), 10000);
    const passwordInput = await driver.findElement(By.id('password'));
    const loginButton = await driver.findElement(By.id('login-button'));

    // 3. Clear and enter credentials
    await emailInput.clear();
    await emailInput.sendKeys('test@example.com');
    await passwordInput.clear();
    await passwordInput.sendKeys('password123');

    // 4. Submit form
    await loginButton.click();

    // 5. Wait for the URL to change to dashboard
    await driver.wait(until.urlContains('/dashboard'), 10000);

    // 6. Assert success
    const currentUrl = await driver.getCurrentUrl();
    assert.ok(currentUrl.includes('/dashboard'), `Expected URL to include /dashboard, but got: ${currentUrl}`);
  });
});
