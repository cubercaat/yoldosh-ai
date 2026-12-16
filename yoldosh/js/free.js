/* Hozirgi rejim: 1) hamma funksiya BEPUL (admin panel → Sozlamalar → «Hamma funksiya bepul»);
   2) Simulyator bo'limi vaqtincha o'chiq (o'zimizning simulyator qayta ishlanmoqda). Bu fayl hammadan keyin yuklanadi. */
(function () {
  'use strict';
  const V = (window.V = window.V || {}), CFG = window.YOLDOSH || {}, UI_ = window.UI || {};
  const free = () => !!CFG.allFree;
  const esc = UI_.esc || ((s) => String(s));
  const shell = (a, h) => (V.shellStudent ? V.shellStudent(a, h) : `<main class="main">${h}</main>`);

  /* ---------- 1. hamma narsa bepul ---------- */
  if (V.T) { const c = V.T.cur; V.T.cur = () => (free() ? 'max' : c()); }
  const freeToast = () => UI_.toast && UI_.toast("🎉 Hozir barcha imkoniyatlar BEPUL — hech narsa to'lash shart emas");
  V.acts = V.acts || {};
  for (const k of ['pay', 'pay-tier', 'pay-do']) { const o = V.acts[k]; V.acts[k] = function (el) { if (free()) { if (UI_.closeModal) UI_.closeModal(); freeToast(); return; } return o && o.apply(this, arguments); }; }
  const FREE_LIST = ["Imtihonda tushadigan 1276 ta rasmiy savol — rasmlari va izohlari bilan", "Haqiqiy imtihondek sinov: 20 savol, 25 daqiqa", "Xatolar daftari, saqlanganlar, o'xshash savollar", "Duel, batl va reytinglar", "AI yordamchi, ovozli sharhlar, darslik"];
  const prem = V.premium;
  V.premium = function () {
    if (!free()) return prem ? prem() : { redirect: '#/app' };
    return { html: shell('premium', `<div class="page-h"><div><h1>Hammasi bepul</h1><p class="mute">Hozircha Chorraha'ning barcha imkoniyatlari tekin. Ro'yxatdan o'tgan har kimga hammasi ochiq.</p></div></div>
      <div class="card free-card"><div class="free-badge">BEPUL · FREE</div><ul class="free-list">${FREE_LIST.map((t) => `<li>✅ ${esc(t)}</li>`).join('')}</ul>
      <div class="ai-acts"><a class="btn primary lg" href="#/app/tests">Testlarni boshlash</a><a class="btn soft" href="#/app/exam">Sinov imtihoni</a></div></div>`) };
  };

  /* ---------- 2. simulyator vaqtincha o'chiq ---------- */
  const off = (active) => () => ({ html: shell(active, `<div class="card sim-off"><div class="sim-off-i">🛠</div><h1>Simulyator vaqtincha ishlamayapti</h1>
      <p class="mute">Texnik ishlar olib borilmoqda — 3D simulyator va avtodrom tez orada qaytadi. Shu vaqtda testlar va sinov imtihonida tayyorlanishingiz mumkin.</p>
      <div class="ai-acts" style="justify-content:center"><a class="btn primary lg" href="#/app/tests">Testlarga o'tish</a><a class="btn soft" href="#/app">Bosh sahifa</a></div></div>`) });
  V.drive = off('drive');
  V.drivePlay = () => ({ redirect: '#/app/drive' });
  V.autodrom = off('drive'); V.adPlay = off('drive');
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="sim/"],a[href*="/sim/"],a[href^="avtodrom3d/"],a[href^="avtodrom/"]'); if (!a) return;
    e.preventDefault(); location.hash = '#/app/drive';
  }, true);
})();
