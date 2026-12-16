// Google uchun statik sahifalar: har bir savol alohida sahifa (uz + ru), ro'yxat sahifalari, landinglar, sitemap.xml, robots.txt.
// Ishga tushirish: node seo/build.mjs   (CI'da GitHub Pages'ga yuklashdan oldin o'zi ishlaydi)
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../yoldosh');
const SITE = 'https://chorrahaa.uz';
const TODAY = new Date().toISOString().slice(0, 10);

/* ---- ma'lumotlar ---- */
const ctx = { window: {} }; ctx.window.BANK = { TOPICS: [], topicById: new Proxy({}, { get: () => ({ name: '' }) }), Q: [], byId: {} }; ctx.BANK = ctx.window.BANK;
vm.createContext(ctx);
for (const f of ['js/questions-official.js', 'js/explain-data.js', 'js/ru/q.js', 'js/ru/e.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx);
const Q = ctx.window.BANK.Q.filter(q => q.official).sort((a, b) => a.n - b.n);
const EXPL = ctx.window.EXPL || {}, RU_Q = ctx.window.RU_Q || {}, RU_E = ctx.window.RU_E || {};
const TOPIC = {
  uz: { info: "Axborot-ishora belgilari", rules: "Umumiy qoidalar va xavfsizlik", cross: "Kesishmalar va ustunlik", signals: "Svetofor va tartibga solish", marks: "Yo'l chiziqlari" },
  ru: { info: 'Информационные знаки', rules: 'Общие правила и безопасность', cross: 'Перекрёстки и приоритет', signals: 'Светофор и регулировщик', marks: 'Дорожная разметка' },
};
const PER = 50, PAGES = Math.ceil(Q.length / PER);

/* ---- yordamchilar ---- */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
const imgOf = (q) => q.img ? '/' + q.img.replace(/\?.*$/, '') : '';
const write = (rel, html) => { const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };
const urls = [];
const L = {
  uz: { q: '/savol/', list: '/savollar/', home: '/prava-test/', lang: 'uz', loc: 'uz_UZ', start: "Testni boshlash — bepul", app: '/#/', ans: "To'g'ri javob", expl: 'Tushuntirish', prev: '← Oldingi', next: 'Keyingi →', all: 'Barcha savollar', brand: 'Chorraha', nav: [["Prava test", '/prava-test/'], ['Savollar', '/savollar/'], ['На русском', '/ru/']] },
  ru: { q: '/ru/vopros/', list: '/ru/voprosy/', home: '/ru/', lang: 'ru', loc: 'ru_RU', start: 'Начать тест — бесплатно', app: '/#/', ans: 'Правильный ответ', expl: 'Объяснение', prev: '← Предыдущий', next: 'Следующий →', all: 'Все вопросы', brand: 'Chorraha', nav: [['Тест ПДД', '/ru/'], ['Вопросы', '/ru/voprosy/'], ["O'zbekcha", '/prava-test/']] },
};

const CSS = `:root{--bg:#fff;--fg:#14213d;--mut:#5b6785;--line:#e3e8f2;--card:#f5f7fb;--brand:#0f1b3a;--acc:#b8f53b;--ok:#1f8f4e;--okbg:#e9f8ef}
@media (prefers-color-scheme:dark){:root{--bg:#0b1220;--fg:#e8edf7;--mut:#9aa6c2;--line:#1f2a44;--card:#111a2e;--brand:#0f1b3a;--ok:#5fd68f;--okbg:#10291c;color-scheme:dark}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:inherit}header{background:var(--brand);color:#fff}header .w{display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding-block:12px}
header .logo{font-weight:800;font-size:19px;text-decoration:none;display:flex;align-items:center;gap:8px}header .logo i{width:12px;height:12px;border-radius:3px;background:var(--acc);display:inline-block}
header nav{display:flex;gap:14px;flex-wrap:wrap;font-size:14px}header nav a{text-decoration:none;opacity:.85}header nav a:hover{opacity:1}
.w{max-width:860px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
main{padding-block:24px 48px}h1{font-size:clamp(22px,4vw,30px);line-height:1.25;margin:8px 0 14px;text-wrap:balance}h2{font-size:20px;margin:28px 0 10px}
.crumb{font-size:13px;color:var(--mut)}.crumb a{text-decoration:none}.mut{color:var(--mut)}
.q img{display:block;max-width:100%;height:auto;border-radius:12px;border:1px solid var(--line);margin:8px 0 14px}
ol.opt{list-style:none;padding:0;margin:0;display:grid;gap:8px}ol.opt li{padding:11px 14px;border:1px solid var(--line);border-radius:10px;background:var(--card)}
ol.opt li b{display:inline-block;min-width:32px;color:var(--mut)}ol.opt li.ok{border-color:var(--ok);background:var(--okbg)}ol.opt li.ok b{color:var(--ok)}
.ex{margin-top:16px;padding:14px 16px;border-left:4px solid var(--acc);background:var(--card);border-radius:0 10px 10px 0}
.cta{display:inline-block;margin:22px 0 4px;padding:13px 22px;border-radius:12px;background:var(--acc);color:#0f1b3a;font-weight:700;text-decoration:none}
.pn{display:flex;justify-content:space-between;gap:12px;margin-top:26px;font-size:15px}.pn a{text-decoration:none;padding:9px 14px;border:1px solid var(--line);border-radius:10px}
.list{list-style:none;padding:0;margin:0}.list li{padding:10px 0;border-bottom:1px solid var(--line)}.list li a{text-decoration:none}.list li a:hover{text-decoration:underline}.list .n{color:var(--mut);display:inline-block;min-width:52px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}.grid a{padding:10px;border:1px solid var(--line);border-radius:10px;text-decoration:none;text-align:center;background:var(--card)}
footer{border-top:1px solid var(--line);padding-block:20px;font-size:14px;color:var(--mut)}`;

function page(lg, { url, title, desc, body, alt, img, ld }) {
  const t = L[lg]; urls.push({ url, alt });
  const altLinks = alt ? `<link rel="alternate" hreflang="${lg}" href="${SITE}${url}"><link rel="alternate" hreflang="${lg === 'uz' ? 'ru' : 'uz'}" href="${SITE}${alt}">` : '';
  return `<!doctype html><html lang="${t.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${url}">${altLinks}
<meta property="og:type" content="article"><meta property="og:site_name" content="Chorraha"><meta property="og:locale" content="${t.loc}"><meta property="og:url" content="${SITE}${url}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}${img || '/img/og.png'}">
<link rel="icon" href="/img/icon-48.png"><meta name="theme-color" content="#0f1b3a">${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ''}
<link rel="stylesheet" href="/css/seo.css?v=1"></head><body>
<header><div class="w"><a class="logo" href="${t.home}"><i></i>Chorraha</a><nav>${t.nav.map(([a, h]) => `<a href="${h}">${a}</a>`).join('')}<a href="${t.app}">${lg === 'uz' ? 'Ilovani ochish' : 'Открыть приложение'}</a></nav></div></header>
<main class="w">${body}</main>
<footer class="w">© Chorraha — chorrahaa.uz · ${lg === 'uz' ? "Haydovchilik guvohnomasi (prava) imtihoniga bepul tayyorgarlik" : 'Бесплатная подготовка к экзамену на водительские права в Узбекистане'} · <a href="https://t.me/chorahabot">Telegram bot</a></footer>
</body></html>`;
}
const crumbLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + u })) });

fs.writeFileSync(path.join(ROOT, 'css/seo.css'), CSS);
/* ---- bitta savol sahifasi ---- */
function qText(lg, q) { if (lg === 'ru') { const r = RU_Q[q.n]; return r ? { text: r[0], opts: r.slice(1) } : null; } return { text: q.text, opts: q.options.map(o => o.label) }; }
for (const lg of ['uz', 'ru']) {
  const t = L[lg];
  Q.forEach((q, i) => {
    const d = qText(lg, q); if (!d) return;
    const ex = lg === 'uz' ? EXPL[q.n] : RU_E[q.n], img = imgOf(q), right = d.opts[q.answer];
    const listPage = Math.floor(i / PER), lp = `${listPage * PER + 1}-${Math.min(Q.length, (listPage + 1) * PER)}`;
    const title = lg === 'uz' ? `${q.n}-savol: ${cut(d.text, 70)} — Prava test javobi` : `Вопрос ${q.n}: ${cut(d.text, 70)} — ответ, тест ПДД`;
    const desc = (lg === 'uz' ? `To'g'ri javob: ${cut(right, 80)}. ` : `Правильный ответ: ${cut(right, 80)}. `) + cut(ex || d.text, 110);
    const url = `${t.q}${q.n}/`, alt = `${L[lg === 'uz' ? 'ru' : 'uz'].q}${q.n}/`;
    const prev = Q[i - 1], next = Q[i + 1];
    const body = `<div class="crumb"><a href="${t.home}">${lg === 'uz' ? 'Prava test' : 'Тест ПДД'}</a> › <a href="${t.list}${lp}/">${lg === 'uz' ? 'Savollar' : 'Вопросы'} ${lp}</a> › ${q.n}</div>
<article class="q"><h1>${lg === 'uz' ? `${q.n}-savol` : `Вопрос ${q.n}`}. ${esc(d.text)}</h1>
<p class="mut">${esc(TOPIC[lg][q.topic] || '')}</p>
${img ? `<img src="${img}" alt="${esc(cut(d.text, 120))}" width="900" height="506" loading="lazy" decoding="async">` : ''}
<ol class="opt">${d.opts.map((o, k) => `<li${k === q.answer ? ' class="ok"' : ''}><b>F${k + 1}</b>${esc(o)}${k === q.answer ? ` — <strong>${t.ans}</strong>` : ''}</li>`).join('')}</ol>
${ex ? `<div class="ex"><strong>${t.expl}:</strong> ${esc(ex)}</div>` : ''}</article>
<a class="cta" href="${t.app}">${t.start}</a>
<div class="pn">${prev ? `<a href="${t.q}${prev.n}/" rel="prev">${t.prev}</a>` : '<span></span>'}${next ? `<a href="${t.q}${next.n}/" rel="next">${t.next}</a>` : '<span></span>'}</div>`;
    write(url.slice(1) + 'index.html', page(lg, { url, alt, title, desc, body, img, ld: crumbLd([[lg === 'uz' ? 'Prava test' : 'Тест ПДД', t.home], [lp, `${t.list}${lp}/`], [String(q.n), url]]) }));
  });

  /* ---- ro'yxat sahifalari (har 50 ta) ---- */
  const ranges = [];
  for (let p = 0; p < PAGES; p++) {
    const part = Q.slice(p * PER, (p + 1) * PER), lp = `${part[0].n}-${part[part.length - 1].n}`; ranges.push(lp);
    const url = `${t.list}${lp}/`, alt = `${L[lg === 'uz' ? 'ru' : 'uz'].list}${lp}/`;
    const title = lg === 'uz' ? `Prava test savollari ${lp} (javoblari bilan) — Chorraha` : `Билеты ПДД Узбекистан: вопросы ${lp} с ответами — Chorraha`;
    const desc = lg === 'uz' ? `Haydovchilik guvohnomasi imtihonining ${lp}-savollari, to'g'ri javoblar va tushuntirishlar. Bepul onlayn test.` : `Вопросы ${lp} экзамена на права в Узбекистане с правильными ответами и объяснениями. Бесплатный онлайн-тест.`;
    const body = `<div class="crumb"><a href="${t.home}">${lg === 'uz' ? 'Prava test' : 'Тест ПДД'}</a> › <a href="${t.list}">${t.all}</a> › ${lp}</div>
<h1>${lg === 'uz' ? `Prava test savollari ${lp}` : `Вопросы ПДД ${lp}`}</h1>
<ul class="list">${part.map(q => { const d = qText(lg, q); return d ? `<li><span class="n">${q.n}.</span><a href="${t.q}${q.n}/">${esc(cut(d.text, 140))}</a></li>` : ''; }).join('')}</ul>
<a class="cta" href="${t.app}">${t.start}</a>
<div class="pn">${p ? `<a href="${t.list}${ranges[p - 1]}/">${t.prev}</a>` : '<span></span>'}${p < PAGES - 1 ? `<a href="${t.list}${Q[(p + 1) * PER].n}-${Q[Math.min(Q.length, (p + 2) * PER) - 1].n}/">${t.next}</a>` : '<span></span>'}</div>`;
    write(url.slice(1) + 'index.html', page(lg, { url, alt, title, desc, body }));
  }
  /* ---- barcha savollar ---- */
  {
    const url = t.list, alt = L[lg === 'uz' ? 'ru' : 'uz'].list;
    const title = lg === 'uz' ? `Prava test: barcha ${Q.length} ta savol javoblari bilan (2026) — Chorraha` : `Билеты ПДД Узбекистан 2026: все ${Q.length} вопросов с ответами — Chorraha`;
    const desc = lg === 'uz' ? `Haydovchilik guvohnomasi (prava) imtihonining barcha ${Q.length} ta rasmiy savoli: to'g'ri javoblar, rasmlar va o'zbekcha tushuntirishlar.` : `Все ${Q.length} официальных вопросов экзамена на права в Узбекистане: правильные ответы, картинки и объяснения.`;
    const body = `<h1>${lg === 'uz' ? `Prava test — barcha ${Q.length} ta savol` : `Билеты ПДД — все ${Q.length} вопросов`}</h1>
<p>${lg === 'uz' ? `Haydovchilik guvohnomasi nazariy imtihonidagi rasmiy savollar to'g'ri javoblari va tushuntirishlari bilan. Savolni tanlang yoki darhol <a href="/#/">onlayn testni boshlang</a>.` : `Официальные вопросы теоретического экзамена на водительские права в Узбекистане с правильными ответами и объяснениями. Выберите блок или сразу <a href="/#/">начните онлайн-тест</a>.`}</p>
<div class="grid">${ranges.map(r => `<a href="${t.list}${r}/">${r}</a>`).join('')}</div>
<a class="cta" href="${t.app}">${t.start}</a>`;
    write(url.slice(1) + 'index.html', page(lg, { url, alt, title, desc, body, ld: crumbLd([[lg === 'uz' ? 'Prava test' : 'Тест ПДД', t.home], [t.all, url]]) }));
  }
}

/* ---- landinglar ---- */
const sample = (lg) => Q.slice(0, 8).map(q => { const d = qText(lg, q); return `<li><a href="${L[lg].q}${q.n}/">${esc(cut(d.text, 120))}</a></li>`; }).join('');
write('prava-test/index.html', page('uz', {
  url: '/prava-test/', alt: '/ru/', title: "Prava test 2026 — onlayn imtihon, 1276 savol javoblari bilan | Chorraha",
  desc: "Haydovchilik guvohnomasi (prava) imtihoniga bepul onlayn tayyorgarlik: 1276 ta rasmiy YHQ savoli, to'g'ri javoblar, o'zbekcha ovozli tushuntirish, imtihon rejimi va AI yordamchi.",
  ld: { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Chorraha — Prava test', url: SITE + '/prava-test/', applicationCategory: 'EducationalApplication', inLanguage: 'uz', offers: { '@type': 'Offer', price: '0', priceCurrency: 'UZS' } },
  body: `<h1>Prava test 2026 — haydovchilik guvohnomasi imtihoniga bepul tayyorgarlik</h1>
<p><strong>Chorraha</strong> (chorrahaa.uz) — prava olmoqchi bo'lganlar uchun onlayn test: yo'l harakati qoidalari (YHQ) bo'yicha <strong>1276 ta rasmiy imtihon savoli</strong>, har biriga to'g'ri javob va tushunarli o'zbekcha izoh. Ro'yxatdan o'tmasdan ham sinab ko'rish mumkin.</p>
<a class="cta" href="/#/">Prava testni boshlash — bepul</a>
<h2>Nimalar bor</h2>
<ul><li>Imtihondagidek 20 talik test, 50 va 100 talik testlar, «3 ta xatogacha» rejimi</li><li>Barcha 1276 savol rasmlari bilan, F1–F4 javob tugmalari</li><li>Har bir savolga o'zbekcha ovozli tushuntirish va AI yordamchi</li><li>Xatolaringiz ustida alohida ishlash, reyting va do'stlar bilan bellashuv</li><li>Telefon (Android) va kompyuter (Windows) uchun ilova, Telegram bot</li></ul>
<h2>Savollardan namunalar</h2><ul class="list">${sample('uz')}</ul>
<p><a href="/savollar/">Barcha savollarni javoblari bilan ko'rish →</a></p>
<h2>Ko'p beriladigan savollar</h2>
<p><strong>Prava imtihonida nechta savol bo'ladi?</strong> Nazariy imtihonda 20 ta savol beriladi, rasmiy baza 1276 ta savoldan iborat — Chorraha'da ularning hammasi bor.</p>
<p><strong>Chorraha pullimi?</strong> Hozir barcha imkoniyatlar bepul.</p>
<p><strong>Ruscha bormi?</strong> Ha — <a href="/ru/">тест ПДД на русском</a>.</p>` }));
write('ru/index.html', page('ru', {
  url: '/ru/', alt: '/prava-test/', title: 'Тест ПДД Узбекистан 2026 — экзамен на права онлайн, 1276 вопросов | Chorraha',
  desc: 'Бесплатная подготовка к экзамену на водительские права в Узбекистане: 1276 официальных вопросов ПДД с ответами и объяснениями, режим экзамена, ИИ-помощник.',
  ld: { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Chorraha — тест ПДД', url: SITE + '/ru/', applicationCategory: 'EducationalApplication', inLanguage: 'ru', offers: { '@type': 'Offer', price: '0', priceCurrency: 'UZS' } },
  body: `<h1>Тест ПДД Узбекистан 2026 — бесплатная подготовка к экзамену на права</h1>
<p><strong>Chorraha</strong> (chorrahaa.uz) — онлайн-тренажёр для экзамена на водительское удостоверение в Узбекистане: <strong>1276 официальных вопросов</strong> с правильными ответами и понятными объяснениями. Можно начать без регистрации.</p>
<a class="cta" href="/#/">Начать тест ПДД — бесплатно</a>
<h2>Что есть</h2>
<ul><li>Экзамен на 20 вопросов как в ГАИ, тесты на 50 и 100 вопросов, режим «до 3 ошибок»</li><li>Все 1276 вопросов с картинками</li><li>Объяснение к каждому вопросу и ИИ-помощник</li><li>Работа над ошибками, рейтинг, приложение для Android и Windows, Telegram-бот</li></ul>
<h2>Примеры вопросов</h2><ul class="list">${sample('ru')}</ul>
<p><a href="/ru/voprosy/">Все вопросы с ответами →</a></p>` }));

/* ---- sitemap va robots ---- */
const prio = (u) => u === '/' ? '1.0' : /^\/(prava-test|ru)\/$/.test(u) ? '0.9' : /voprosy|savollar/.test(u) ? '0.7' : '0.6';
const all = [{ url: '/', alt: '/ru/' }, ...urls];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  all.map(u => `<url><loc>${SITE}${u.url}</loc><lastmod>${TODAY}</lastmod><priority>${prio(u.url)}</priority></url>`).join('\n') + `\n</urlset>\n`);
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /server/\nDisallow: /avtodrom/\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('sahifalar:', all.length);
