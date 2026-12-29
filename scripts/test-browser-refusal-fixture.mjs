/**
 * Test-only fixture for unrelated UI journeys after a visitor has already
 * refused optional measurement. The fresh browser consent and welcome tests
 * run BEFORE this fixture is enabled in build-check.yml.
 * No runtime/app code relies on this file. No consent is ever granted here.
 */
import { basename } from 'node:path';
const test = basename(process.argv[1] || '');
if (/test-.*-browser\.(?:mjs|ts)$/.test(test) && !['test-consentement-browser.mjs','test-public-welcome-partner-browser.mjs'].includes(test)) {
  const { chromium, webkit, firefox } = await import('playwright');
  const simulatedPublicHosts = new Set([
    'test-univers-browser.mjs', 'test-world-landing-browser.mjs',
    'test-pro-hero-centering-browser.mjs', 'test-regional-preferences-browser.mjs',
    'test-domain-selector-browser.mjs',
  ]);
  const hosts = ['localhost', '127.0.0.1', ...(simulatedPublicHosts.has(test)
    ? ['www.mkapms.site','www.mkapms.fr','www.mkapms.pro'] : [])];
  for (const engine of [chromium, webkit, firefox]) {
    const launch = engine.launch.bind(engine);
    engine.launch = async (...args) => {
      const browser = await launch(...args);
      const newContext = browser.newContext.bind(browser);
      browser.newContext = async (...options) => {
        const context = await newContext(...options);
        // All these tests use loopback or synthetic (intercepted) hosts.
        // Set only explicit refusal in the isolated test context and preserve
        // any purpose already intentionally selected by the test.
        await context.addInitScript(hosts => {
          if (!hosts.includes(location.hostname)) return;
          for (const choice of ['mkapms_audience_v1', 'mkapms_search_metrics_v2']) {
            if (!document.cookie.split(';').some(value => value.trim().startsWith(choice + '='))) {
              document.cookie = choice + '=no; Path=/; SameSite=Lax';
            }
          }
        }, hosts);
        return context;
      };
      return browser;
    };
  }
}
