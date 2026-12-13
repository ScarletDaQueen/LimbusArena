const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const mk = async () => { const c = await b.newContext({ viewport: { width: 1300, height: 900 } }); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type()==='error' && p.errs.push(m.text())); return p; };
  const A = await mk(), B = await mk();
  await A.goto('http://localhost:4173/'); await A.click('text=Créer un salon');
  await A.waitForSelector('.share code', { timeout: 20000 });
  const url = await A.locator('.share code').innerText(); console.log('URL', url);
  await B.goto(url); await B.click('text=Rejoindre');
  const step = async (p) => {
    if (await p.locator('.offers .char-card.clickable').count()) { await p.locator('.offers .char-card.clickable').first().click(); return; }
    if (await p.locator('.team-col.enemy .char-card.clickable').count()) { await p.locator('.team-col.enemy .char-card.clickable').first().click(); return; }
    if (await p.locator('text=COMMENCER LE COMBAT').count()) { await p.click('text=COMMENCER LE COMBAT'); return; }
    if (await p.locator('.topbar').count()) {
      await p.locator('.chip:has-text("Passer")').click().catch(()=>{});
      if (await p.locator('.panel .plan-row').count()) {
        const plans = p.locator('.plan'); const n = await plans.count();
        for (let k = 0; k < n; k++) { await plans.nth(k).click(); const sk = p.locator('.skill-btn:not(.locked)'); await sk.nth(Math.floor(Math.random()*await sk.count())).click(); const f = p.locator('.col.enemy .unit:not(.dead)'); if (await f.count()) await f.first().click(); if (await p.locator('.modal-back:not(.result)').count()) await p.locator('.modal .close').click(); }
        const v = p.locator('text=VALIDER LE TOUR'); if (await v.isEnabled()) await v.click();
      }
    }
  };
  let done = false;
  for (let i = 0; i < 600 && !done; i++) {
    await A.waitForTimeout(500);
    for (const p of [A, B]) { if (await p.locator('.result-box').count()) done = true; else await step(p).catch(()=>{}); }
  }
  await A.screenshot({ path: '/tmp/shots/online-A.png' });
  console.log('A', await A.locator('.result-box h1').allTextContents(), 'B', await B.locator('.result-box h1').allTextContents());
  console.log('ERRS A', A.errs, 'B', B.errs);
  await b.close();
})();
