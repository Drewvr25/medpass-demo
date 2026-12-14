const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

async function test() {
  const linux = process.platform === 'linux' && !process.env.CHROME_PATH;
  const binary = linux && require('@sparticuz/chromium');
  const browser = await chromium.launch(linux ?
    {args:binary.args,executablePath:await binary.executablePath()} :
    (process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'}));
  try {
    const page = await browser.newPage({viewport:{width:1280,height:820}, reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error('Page error', e.message); });
    page.on('requestfailed', r => { if (!r.failure()?.errorText.includes('ABORTED')) errors.push(r.url()); });
    await page.route(/^https?:/, route => {errors.push(route.request().url()); return route.abort()});
    page.setDefaultTimeout(4800);
    const home = pathToFileURL(process.env.DEMO_ENTRY || 'dist/index.html').href;
    const click = selector => page.locator(selector).first().click();
    const visible = selector => page.locator(selector).first().waitFor({state:'visible'});
    const checkWidth = async () => {
      const overflow = await page.evaluate(()=>document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow < 2, page.url()+' overflows by '+overflow+'px');
    };
    await page.goto(home);
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.fonts.check('48px "Vellum Vital"')));
    await click('#home-nav-labels');
    await visible('#generic-modal svg');
    await page.keyboard.press('Escape');
    await click('#home-nav-epic');
    await visible('#generic-modal');
    await click('#btn-close-generic-modal');
    console.log('Home and previews passed');
    await click('#home-btn-demo-pass');
    await visible('[data-band="4821"]');
    assert.match(await page.innerText('#mp-header'), /Maya/);
    assert.ok(await page.isDisabled('#give-btn-m1'));
    await click('[data-band="5194"]');
    assert.match(await page.innerText('#band-error'), /mismatch/);
    assert.ok(await page.isDisabled('#give-btn-m1'));
    assert.equal(await page.evaluate(() => state.auditLog[0].action), 'BLOCKED');
    await click('[data-band="4821"]');
    const before = await page.innerText('#stat-accuracy');
    await click('#give-btn-m1');
    assert.notEqual(await page.innerText('#stat-accuracy'),before);
    assert.equal(await page.evaluate(() => state.auditLog[0].action),'GIVEN');
    await click('#give-btn-m2');
    await click('#mp-footer button:last-child');
    assert.match(await page.innerText('#mp-header'), /Marcus/);
    await click('[data-band="5194"]');
    await click('button[onclick^="fillTestLowVitals"]');
    assert.ok(await page.isDisabled('#give-btn-m3'));
    await click('button[onclick^="autoLogVitalHold"]');
    assert.equal(await page.evaluate(() => state.auditLog[0].action),'HELD');
    assert.ok(await page.evaluate(() => computeShiftMetrics().held > 0));
    await page.fill('#witness-pin-m4','0000');
    assert.ok(await page.isDisabled('#give-btn-m4'));
    await page.fill('#witness-pin-m4','1234');
    await click('#give-btn-m4');
    assert.equal(await page.evaluate(() => state.auditLog[0].action),'GIVEN');
    console.log('Identity, pass, vital hold, witness and audit passed');
    await click('#mp-footer button');
    await click('#nav-audit');
    assert.match(await page.innerText('#audit-log-list'), /Marcus Chen/);
    await page.selectOption('#audit-action','BLOCKED');
    assert.match(await page.innerText('#audit-log-list'), /wristband mismatch/);
    await page.fill('#audit-search','Marcus');
    assert.match(await page.innerText('#audit-log-list'), /No entries/);
    await page.fill('#audit-search','Maya');
    assert.match(await page.innerText('#audit-log-list'), /Maya/);
    await page.evaluate(() => openAddOrderModal());
    await page.fill('#order-name','Amoxicillin');
    await visible('#order-allergy-alert');
    assert.ok(await page.isDisabled('#order-submit-btn'));
    await page.keyboard.press('Escape');
    console.log('Visible audit entries and simulated order conflict passed');
    await page.evaluate(() => openMedPass('res-1','9:00 PM'));
    assert.match(await page.innerText('#mp-body'), /Magnesium/);
    await page.reload();
    await visible('[data-band="4821"]');
    assert.ok(await page.isDisabled('#give-btn-m1'));
    await page.setViewportSize({width:820,height:1024});
    await checkWidth();
    await page.goto(home);
    await click('.demo-client-link');
    await click('header button[onclick="triggerLiveReminder()"]');
    await click('#reminder-modal-actions button');
    await page.evaluate(() => {state.doses.forEach(d=>{if(d.status==='due')takeDose(d.id)});triggerLiveReminder()});
    assert.ok(await page.isHidden('#reminder-modal'));
    assert.equal(await page.innerText('#stat-adherence'),'100%');
    await click('main button[onclick="openMissedDoseModal()"]');
    assert.match(await page.innerText('#missed-advice-box'),/simulation/);
    console.log('Evening round, reset, reminder completion and missed-dose handoff passed');
    await page.setViewportSize({width:390,height:844});
    for(const url of [home,home.replace('index.html','calma-client.html?direct=1'),home.replace('index.html','calma-clinic.html?direct=1')]) {
      await page.goto(url);
      await checkWidth();
    }
    await click('header button[onclick="startNextDuePass()"]');
    await click('[data-band="4821"]');
    await click('#give-btn-m1');
    assert.equal(await page.evaluate(() => state.auditLog[0].action),'GIVEN');
    await checkWidth();
    assert.deepEqual([...new Set(errors)],[]);
    console.log('Phone layout and offline requests passed');
  } finally { await browser.close(); }
}
test().catch(error => {console.error(error); process.exitCode=1});
