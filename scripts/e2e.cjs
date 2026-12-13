const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:4173/'); await p.screenshot({ path: '/tmp/shots/1menu.png' });
  await p.click('text=Entraînement hors ligne');
  let shot = 0;
  for (let i = 0; i < 400; i++) {
    await p.waitForTimeout(400);
    if (await p.locator('.result-box').count()) break;
    if (await p.locator('.offers .char-card.clickable').count()) { if (!shot++) await p.screenshot({ path: '/tmp/shots/2pick.png' }); await p.locator('.offers .char-card.clickable').first().click(); continue; }
    if (await p.locator('.team-col.enemy .char-card.clickable').count()) { await p.screenshot({ path: '/tmp/shots/3ban.png' }); await p.locator('.team-col.enemy .char-card.clickable').first().click(); continue; }
    if (await p.locator('text=COMMENCER LE COMBAT').count()) { await p.screenshot({ path: '/tmp/shots/4teams.png' }); await p.click('text=COMMENCER LE COMBAT'); continue; }
    if (await p.locator('.topbar').count()) {
      await p.locator('.chip:has-text("Passer")').click().catch(()=>{});
      if (await p.locator('.panel .plan-row').count()) {
        const plans = p.locator('.plan');
        const n = await plans.count();
        for (let k = 0; k < n; k++) {
          await plans.nth(k).click();
          const sk = p.locator('.skill-btn:not(.locked)');
          const c = await sk.count(); await sk.nth(Math.floor(Math.random() * c)).click();
          const foes = p.locator('.col.enemy .unit:not(.dead)'); if (await foes.count()) await foes.first().click();
          if (await p.locator('.modal-back:not(.result)').count()) await p.locator('.modal .close').click();
        }
        if (!global.bs) { global.bs = 1; await p.screenshot({ path: '/tmp/shots/5battle.png' }); }
        const v = p.locator('text=VALIDER LE TOUR'); if (await v.isEnabled()) await v.click();
      }
    }
  }
  await p.screenshot({ path: '/tmp/shots/6end.png' });
  console.log('RESULT', await p.locator('.result-box h1').allTextContents(), 'turns:', await p.locator('.result-box p.small').allTextContents());
  console.log('ERRORS', errs);
  await b.close();
})();
