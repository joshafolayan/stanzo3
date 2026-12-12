// Films the storefront inside a phone frame, one frame at a time, at 30 fps.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { mockApi } = require('./mock');

const FPS = 30;
const ORIGIN = 'http://localhost:5173';
const OUT = path.join(__dirname, 'frames'); // (frames/ and timing.json are build output)
const PREVIEW = process.argv.includes('--preview'); // only a few stills
const STEPS = [
  'Browse the shop',
  'Tap a product you like',
  'Pick a colour, then add to cart',
  'Open your cart and check out',
  'Choose delivery or store pickup',
  'Pay by transfer, then confirm on WhatsApp',
];
const INTRO = 2.6;

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await mockApi(ctx);
  await ctx.route(ORIGIN + '/__reel', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, 'stage.html')) }));
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('pageerror', e.message));
  await page.goto(ORIGIN + '/__reel');
  await page.evaluate(s => setup(s), STEPS);
  await page.evaluate(() => document.fonts.ready);
  const iframe = await page.$('#site');
  await iframe.evaluate(el => { el.src = '/'; });
  await page.waitForTimeout(500);
  const site = await iframe.contentFrame();
  await site.waitForLoadState('networkidle');
  await site.evaluate(() => document.fonts.ready);
  // no scrollbars inside the phone
  const hideBars = () => site.addStyleTag({ content: '::-webkit-scrollbar{display:none} html{scrollbar-width:none}' });
  await hideBars();
  await page.waitForTimeout(1200);

  const taps = [];
  const st = { t: 0, introEnd: INTRO, outroStart: 999, step: -1, stepStart: 0, stepEnd: 1, tap: null };
  let frame = 0;
  const snap = async () => {
    st.t = frame / FPS;
    await page.evaluate(s => render(s), st);
    if (!PREVIEW || frame % 45 === 0)
      await page.screenshot({ path: path.join(OUT, String(frame).padStart(5, '0') + '.png') });
    frame++;
  };
  const hold = async (sec) => { const n = Math.round(sec * FPS); for (let i = 0; i < n; i++) await snap(); };
  const easeIO = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

  // Scroll the page (or a scroll container inside it) smoothly
  const scrollTo = async (target, sec, container = null) => {
    const from = await site.evaluate(c => c ? document.querySelector(c).scrollTop : scrollY, container);
    const n = Math.round(sec * FPS);
    for (let i = 1; i <= n; i++) {
      const y = from + (target - from) * easeIO(i / n);
      await site.evaluate(([c, y]) => c ? (document.querySelector(c).scrollTop = y) : scrollTo(0, y), [container, y]);
      await snap();
    }
  };
  // Show a tap on an element, then click it (via JS, so no hover effects)
  const rectOf = (fn) => site.evaluate(fn);
  const tap = async (findEl, { after = 0.5, click = true } = {}) => {
    const r = await site.evaluate(`(() => { const el = (${findEl})(); el.dataset.reelTap = '1'; const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
    st.tap = { ...r, t0: frame / FPS }; taps.push(frame / FPS);
    await hold(0.2);
    if (click) await site.evaluate(() => { const el = document.querySelector('[data-reel-tap]'); el.removeAttribute('data-reel-tap'); el.click(); });
    else await site.evaluate(() => document.querySelector('[data-reel-tap]').removeAttribute('data-reel-tap'));
    await hold(after);
  };
  const step = (i, sec) => { st.step = i; st.stepStart = frame / FPS; st.stepEnd = st.stepStart + sec; };
  const typeInto = async (selector, text) => {
    await site.focus(selector);
    for (const ch of text) { await site.type(selector, ch); await snap(); await snap(); }
  };

  // ---- Intro ----
  await hold(INTRO);

  // ---- 1. Browse ----
  step(0, 4.0);
  await hold(1.0);
  const dealsY = await site.evaluate(() => {
    const h = [...document.querySelectorAll('h2,h3')].find(e => e.textContent.trim() === 'Deals');
    return h.getBoundingClientRect().top + scrollY - 110;
  });
  await scrollTo(dealsY, 2.0);
  await hold(1.0);

  // ---- 2. Tap a product ----
  step(1, 2.6);
  await hold(0.5);
  await tap(`() => document.querySelector('a[href="/product/1"] img')`, { after: 0 });
  await site.waitForSelector('text=Color:', { timeout: 10000 });
  await hideBars();
  await site.evaluate(() => scrollTo(0, 0));
  await site.waitForTimeout(400);
  await hold(1.0);
  const swY = await site.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(b => /select a colour/i.test(b.textContent));
    return btn.getBoundingClientRect().bottom + scrollY - (innerHeight - 64 - 70);
  });
  await scrollTo(swY, 1.0);

  // ---- 3. Colour + add to cart ----
  step(2, 3.6);
  await hold(0.6);
  await tap(`() => document.querySelector('button[title="Grey"]')`, { after: 0.9 });
  await tap(`() => [...document.querySelectorAll('button')].find(b => /^add to cart$/i.test(b.textContent.trim()))`, { after: 1.4 });

  // ---- 4. Cart + checkout ----
  step(3, 3.6);
  await hold(0.4);
  await tap(`() => document.querySelector('header button.relative')`, { after: 1.4 });
  await tap(`() => [...document.querySelectorAll('button')].find(b => /proceed to checkout/i.test(b.textContent))`, { after: 0.7 });

  // ---- 5. Delivery details ----
  step(4, 6.5);
  await hold(0.3);
  await tap(`() => [...document.querySelectorAll('button')].find(b => b.textContent.includes('Deliver to my address'))`, { after: 0.5 });
  const MODAL = '.max-w-lg .overflow-y-auto';
  await site.evaluate(m => document.querySelector(m).classList.add('reel-scroll'), MODAL);
  const fieldTop = (sel) => site.evaluate(s => {
    const box = document.querySelector('.reel-scroll'); const el = document.querySelector(s);
    return el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 90;
  }, sel);
  await scrollTo(await fieldTop('input[name="name"]'), 0.6, '.reel-scroll');
  await typeInto('input[name="name"]', 'Amaka Obi');
  await typeInto('input[name="phone"]', '08031234567');
  await scrollTo(await fieldTop('select'), 0.7, '.reel-scroll');
  await site.selectOption('select', 'Lagos');
  await hold(0.3);
  await typeInto('textarea', '12 Adeola St, Ikeja');
  await hold(0.3);

  // ---- 6. Pay + WhatsApp ----
  step(5, 4.6);
  await site.evaluate(() => document.activeElement && document.activeElement.blur());
  const bankY = await site.evaluate(() => {
    const box = document.querySelector('.reel-scroll');
    const h = [...box.querySelectorAll('h3')].find(e => /bank transfer/i.test(e.textContent));
    return h.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 20;
  });
  await scrollTo(bankY, 1.0, '.reel-scroll');
  await hold(1.4);
  await scrollTo(await site.evaluate(() => { const b = document.querySelector('.reel-scroll'); return b.scrollHeight; }), 0.8, '.reel-scroll');
  await hold(0.3);
  await tap(`() => [...document.querySelectorAll('button')].find(b => /chat on whatsapp/i.test(b.textContent))`, { click: false, after: 0.8 });

  // ---- Outro ----
  st.outroStart = frame / FPS;
  st.step = STEPS.length; // all bars full
  await hold(3.6);

  fs.writeFileSync(path.join(__dirname, 'timing.json'), JSON.stringify({ taps, total: frame / FPS, intro: INTRO, outro: st.outroStart }));
  console.log('frames', frame, 'seconds', (frame / FPS).toFixed(1));
  await browser.close();
})();
