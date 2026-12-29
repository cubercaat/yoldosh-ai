/* Kirishning qo'shimcha yo'llari:
   1) Telegram — birinchi ro'yxatdan o'tish (qayta kirganda ism-familya so'ralmaydi)
   2) Login + parol — ixtiyoriy, profilda o'rnatiladi
   3) Telefon raqami — kod Telegram botimizdan keladi (raqam botda bir marta ulanadi) */
(function () {
  'use strict';
  const { ico, esc, brand, toast } = UI;
  const { Store } = ST;
  const V = (window.V = window.V || {}), CFG = window.YOLDOSH || {};
  const API = () => String(CFG.apiBase || '').replace(/\/$/, '');
  const $ = (id) => document.getElementById(id);
  const post = async (path, body, auth) => {
    const r = await fetch(API() + path, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, auth && window.Cloud ? { authorization: 'Bearer ' + Cloud.token() } : {}), body: JSON.stringify(body || {}) });
    let j = {}; try { j = await r.json(); } catch (e) { }
    if (!r.ok) throw new Error(j.error || 'Xatolik, qayta urinib ko\'ring'); return j;
  };
  /* mavjud foydalanuvchi sifatida kirish (server javobi: session, user, state) */
  function enter(j) {
    Cloud.setToken(j.session); Cloud.isAdmin = !!(j.user && j.user.admin);
    Object.assign(Store.s, j.state || {}, { guest: false, guestTests: undefined, role: 'student', name: j.user.first + ' ' + j.user.last, region: j.user.region || Store.s.region });
    Store.s.login = (j.user && j.user.login) || ''; Store.s.hasPass = j.user && j.user.has_pass ? 1 : 0;
    Store.save(); toast('Xush kelibsiz, ' + j.user.first + '!'); location.hash = '#/app';
    offerPass();
  }
  /* Telegram orqali kirgandan keyin: «Login va parol qo'yasizmi?» (bir marta; «Keyinroq» bosilsa 7 kun so'ralmaydi) */
  function offerPass(force) {
    if (Store.s.hasPass || !(window.Cloud && Cloud.token())) return;
    try { if (!force && +localStorage.getItem('chq_pass_later') > Date.now()) return; } catch (e) { }
    let tries = 0;
    const show = () => { if (document.getElementById('modal') && tries++ < 90) { setTimeout(show, 1000); return; } UI.modal(`<h3>Login va parol qo'yasizmi?</h3>
      <p class="mute">Keyingi safar istalgan qurilmada Telegramsiz — login va parol bilan kirasiz. Esdan chiqsa, Telegram orqali kiraverasiz.</p>
      <form data-form="a2-offer" autocomplete="on" class="a2-pane">
        <div class="field"><label for="of-l">Login</label><input id="of-l" class="input" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" placeholder="masalan: zafar" data-loginchk="of-st"><small class="a2-st" id="of-st"></small></div>
        <div class="field"><label for="of-p">Parol</label><input id="of-p" class="input" type="password" autocomplete="new-password" maxlength="64" placeholder="kamida 6 belgi"></div>
        <div class="ai-acts"><button class="btn primary" type="submit">Saqlash</button><button class="btn soft" type="button" data-act="a2-later">Keyinroq</button></div>
      </form>`); };
    setTimeout(show, 900);
  }
  V.offerPass = offerPass;
  V.authEnter = enter;

  /* ---------- Kirish sahifasi ---------- */
  V.login = () => {
    const me = Store.s.meId && Store.s.name && window.Cloud && Cloud.token();
    return `<div class="login"><div class="card login-card auth2">${brand()}
      <h2>Kirish</h2><p class="mute">Qulay usulni tanlang. Birinchi marta bo'lsa — Telegram orqali ro'yxatdan o'ting.</p>
      ${me ? `<button class="role" data-act="continue-student"><span class="ic">${ico('check')}</span><span><b>Davom etish</b><span>${esc(Store.s.name)}</span></span></button>` : ''}
      <button class="tg-btn" data-go="#/register">${ico('send')} Telegram orqali kirish / ro'yxatdan o'tish</button>
      <div class="a2-tabs" role="tablist"><button class="on" data-act="a2-tab" data-t="lp" role="tab">Login va parol</button><button data-act="a2-tab" data-t="ph" role="tab">Telefon raqam</button></div>
      <form class="a2-pane" id="a2-lp" data-form="a2-login" autocomplete="on">
        <div class="field"><label for="a2l">Login</label><input id="a2l" class="input" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" placeholder="masalan: aziz_2007" value="${esc(lastLogin())}"></div>
        <div class="field"><label for="a2p">Parol</label><input id="a2p" class="input" type="password" autocomplete="current-password" maxlength="64"></div>
        <button class="btn primary lg" type="submit" style="width:100%">Kirish</button>
        <p class="mute a2-note">Login va parolni Telegram orqali kirgandan keyin <b>Profil</b> bo'limida o'rnatasiz.</p>
      </form>
      <form class="a2-pane" id="a2-ph" data-form="a2-phone" hidden>
        <div class="field"><label for="a2n">Telefon raqam</label><input id="a2n" class="input" type="tel" inputmode="tel" autocomplete="tel" placeholder="+998 90 123 45 67" maxlength="20"></div>
        <div class="field" id="a2c-f" hidden><label for="a2c">Telegram'ga kelgan kod</label><input id="a2c" class="input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 xonali kod"></div>
        <div id="a2-bot" hidden></div>
        <button class="btn primary lg" type="submit" id="a2-go" style="width:100%">Kod yuborish</button>
      </form>
      <p style="margin-top:20px;text-align:center"><a class="mute" href="#/">← Bosh sahifa</a>${(window.Cloud && Cloud.live()) ? ' · <a class="mute" href="#/admin">Admin</a>' : ''}</p>
    </div></div>`;
  };

  /* login band emasligini yozish paytida tekshirish */
  let lcT = null;
  document.addEventListener('input', (e) => {
    const inp = e.target; if (!inp || !inp.dataset || !inp.dataset.loginchk) return;
    const st = $(inp.dataset.loginchk); if (!st) return;
    const v = inp.value.trim().toLowerCase(); clearTimeout(lcT);
    if (!v) { st.textContent = ''; st.className = 'a2-st'; return; }
    if (!/^[a-z0-9_.]{4,24}$/.test(v)) { st.textContent = "4–24 belgi: lotin harflari, raqam, _ yoki ."; st.className = 'a2-st bad'; return; }
    st.textContent = 'Tekshirilmoqda…'; st.className = 'a2-st';
    lcT = setTimeout(async () => { try { const j = await post('/auth/login-free', { login: v }, true); if (inp.value.trim().toLowerCase() !== v) return; st.textContent = j.ok ? '✓ Bo\'sh — sizniki bo\'lishi mumkin' : '✗ ' + (j.error || 'Bu login band'); st.className = 'a2-st ' + (j.ok ? 'ok' : 'bad'); } catch (e) { st.textContent = ''; } }, 400);
  });
  const remember = (login) => { try { localStorage.setItem('chq_last_login', login); } catch (e) { } };
  const lastLogin = () => { try { return localStorage.getItem('chq_last_login') || ''; } catch (e) { return ''; } };
  /* brauzer/telefon parol saqlagichiga taklif qilish (qo'llansa) */
  const storeCred = async (id, password) => { try { if (window.PasswordCredential && navigator.credentials) await navigator.credentials.store(new PasswordCredential({ id, password, name: Store.s.name || id })); } catch (e) { } };
  V.a2LastLogin = lastLogin;

  V.acts = Object.assign(V.acts || {}, {
    'a2-later'() { try { localStorage.setItem('chq_pass_later', Date.now() + 7 * 864e5); } catch (e) { } UI.closeModal(); },
    async 'a2-reset'(el) {
      el.disabled = true;
      try { await post('/auth/resetcode', {}, true); toast("Kod Telegram'ga yuborildi"); const f = $('sp-cf'); if (f) f.hidden = false; const o = $('sp-of'); if (o) o.hidden = true; }
      catch (e) { toast('❌ ' + e.message); } el.disabled = false;
    },
    'a2-tab'(el) { document.querySelectorAll('.a2-tabs button').forEach((b) => b.classList.toggle('on', b === el)); $('a2-lp').hidden = el.dataset.t !== 'lp'; $('a2-ph').hidden = el.dataset.t !== 'ph'; },
    async 'a2-setpass'(el) {
      const login = ($('sp-l').value || '').trim().toLowerCase(), password = $('sp-p').value, old = $('sp-o') ? $('sp-o').value : '', code = $('sp-c') ? $('sp-c').value : '';
      if (!/^[a-z0-9_.]{4,24}$/.test(login)) { toast("Login 4–24 belgi: lotin harflari, raqam, _ yoki ."); return; }
      if (password.length < 6) { toast("Parol kamida 6 belgi bo'lsin"); return; }
      el.disabled = true;
      try { await post('/auth/setpass', { login, password, old, code }, true); Store.s.login = login; Store.s.hasPass = 1; Store.save(); remember(login); storeCred(login, password); toast('✅ Saqlandi. Endi «' + login + '» bilan kira olasiz'); V.rerender(); }
      catch (e) { toast('❌ ' + e.message); el.disabled = false; }
    },
  });

  /* formalar (Enter bilan ham ishlaydi) */
  document.addEventListener('submit', async (e) => {
    const f = e.target; if (!f || !f.dataset || !f.dataset.form || !/^a2-/.test(f.dataset.form)) return; e.preventDefault();
    const btn = f.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
    try {
      if (f.dataset.form === 'a2-offer') {
        const login = $('of-l').value.trim().toLowerCase(), password = $('of-p').value;
        if (!/^[a-z0-9_.]{4,24}$/.test(login)) throw new Error("Login 4–24 belgi: lotin harflari, raqam, _ yoki .");
        if (password.length < 6) throw new Error("Parol kamida 6 belgi bo'lsin");
        await post('/auth/setpass', { login, password }, true);
        Store.s.login = login; Store.s.hasPass = 1; Store.save(); remember(login); storeCred(login, password);
        UI.closeModal(); toast('✅ Saqlandi. Endi «' + login + '» va parolingiz bilan kira olasiz'); if (btn) btn.disabled = false; return;
      }
      if (f.dataset.form === 'a2-login') {
        const login = $('a2l').value.trim().toLowerCase(), password = $('a2p').value;
        if (!login || !password) throw new Error('Login va parolni yozing');
        const j = await post('/auth/login', { login, password }); remember(login); storeCred(login, password); enter(j);
      } else {
        const phone = $('a2n').value, codeF = $('a2c-f');
        if (codeF.hidden) {
          const j = await post('/auth/phone/start', { phone });
          if (j.need_bot) {
            $('a2-bot').hidden = false;
            $('a2-bot').innerHTML = `<div class="banner a2-botb">${ico('send')}<span>Bu raqam hali ulanmagan. Botimizni oching, <b>«📱 Raqamni yuborish»</b> tugmasini bosing, so'ng shu yerga qaytib yana «Kod yuborish»ni bosing.</span></div><a class="btn soft" href="${esc(j.link)}" target="_blank" rel="noopener" style="width:100%;margin:8px 0 12px">Botni ochish</a>`;
          } else { codeF.hidden = false; $('a2-bot').hidden = true; $('a2-go').textContent = 'Kirish'; $('a2n').readOnly = true; toast('Kod Telegram\'ga yuborildi'); setTimeout(() => $('a2c').focus(), 50); }
        } else {
          const j = await post('/auth/phone/verify', { phone, code: $('a2c').value });
          if (j.existing) enter(j); else location.hash = '#/tg/' + j.token;      // yangi: ism-familya so'raladi
        }
      }
    } catch (err) { toast('❌ ' + err.message); }
    if (btn) btn.disabled = false;
  }, true);

  /* ---------- Telegram'dan qaytganda: avval ro'yxatdan o'tgan bo'lsa, ism-familya so'ramasdan kiradi ---------- */
  const tgr = V.tgReturn;
  if (tgr) V.tgReturn = (token) => {
    const r = tgr(token), om = r.mount;
    r.mount = async () => {
      try {
        const c = await post('/auth/check', { token });
        if (c && c.ok && c.exists) { const j = await post('/auth/complete', { token }); if (j.existing) { enter(j); return; } }
      } catch (e) { /* oddiy yo'l bilan davom etadi */ }
      if (om) return om();
    };
    return r;
  };

  /* ---------- Profil: login va parol o'rnatish ---------- */
  const prof = V.profile;
  if (prof) V.profile = function () {
    const r = prof.apply(this, arguments); if (!r || !r.html || !(window.Cloud && Cloud.token())) return r;
    const has = !!Store.s.hasPass, lg = Store.s.login || '';
    const card = `<div class="card mt a2-card"><div class="h-sec"><span style="display:inline-flex;gap:8px;align-items:center">${ico('shield')} Login va parol <span class="mute" style="font-weight:500">(ixtiyoriy)</span></span></div>
      <p class="mute">O'rnatsangiz, keyingi safar Telegramsiz — login va parol bilan kira olasiz.</p>
      <div class="grid g2 keep2" style="gap:12px"><div class="field"><label for="sp-l">Login</label><input id="sp-l" class="input" autocomplete="username" autocapitalize="none" maxlength="24" value="${esc(lg)}" placeholder="aziz_2007" data-loginchk="sp-st"><small class="a2-st" id="sp-st"></small></div>
      <div class="field"><label for="sp-p">${has ? 'Yangi parol' : 'Parol'}</label><input id="sp-p" class="input" type="password" autocomplete="new-password" maxlength="64" placeholder="kamida 6 belgi"></div></div>
      ${has ? `<div class="field" id="sp-of"><label for="sp-o">Eski parol</label><input id="sp-o" class="input" type="password" autocomplete="current-password" maxlength="64"><button class="btn sm ghost" type="button" data-act="a2-reset" style="margin-top:6px">Eski parol esdan chiqdimi? Telegram'ga kod yuborish</button></div>
      <div class="field" id="sp-cf" hidden><label for="sp-c">Telegram'ga kelgan kod</label><input id="sp-c" class="input" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>` : ''}
      <button class="btn primary" data-act="a2-setpass">${has ? 'Parolni yangilash' : 'Saqlash'}</button></div>`;
    r.html = r.html.replace(/<\/main>(?![\s\S]*<\/main>)/, card + '</main>');
    return r;
  };
  /* serverdan login holatini olish */
  async function syncMe() {
    if (!(window.Cloud && Cloud.token())) return;
    try { const r = await fetch(API() + '/me', { headers: { authorization: 'Bearer ' + Cloud.token() } }); if (!r.ok) return; const j = await r.json(); if (j.user) { Store.s.login = j.user.login || ''; Store.s.hasPass = j.user.has_pass ? 1 : 0; Store.save(); } } catch (e) { }
  }
  addEventListener('load', () => setTimeout(syncMe, 1500));
})();
