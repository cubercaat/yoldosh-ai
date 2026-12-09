/* Savol rasmi: bosilsa butun ekranni qoplaydi, yana bosilsa joyiga qaytadi.
   Katta rasmda: ikki barmoq / g'ildirak bilan kattalashtirish, surish. Esc — yopish.
   Savol matni o'lchami: A− / A+ tugmalari (har bir odamda o'zi tanlagani saqlanadi). */
(function () {
  'use strict';
  const KEY = 'chorraha_qzoom', MIN = 0.85, MAX = 1.6;
  const get = () => { try { return Math.min(MAX, Math.max(MIN, +localStorage.getItem(KEY) || 1)); } catch (e) { return 1; } };
  const apply = (v) => document.documentElement.style.setProperty('--qz', String(v));
  apply(get());
  const step = (d) => { const v = Math.round(Math.min(MAX, Math.max(MIN, get() + d)) * 100) / 100; try { localStorage.setItem(KEY, v); } catch (e) { } apply(v); if (window.UI && UI.toast) UI.toast('Matn o\'lchami: ' + Math.round(v * 100) + '%'); };
  const V = (window.V = window.V || {}); V.acts = V.acts || {};
  V.acts['fs-up'] = () => step(0.1); V.acts['fs-dn'] = () => step(-0.1);
  V.fsBtns = () => `<span class="q-fs" role="group" aria-label="Matn o'lchami"><button class="btn sm ghost" data-act="fs-dn" aria-label="Matnni kichraytirish">A−</button><button class="btn sm ghost" data-act="fs-up" aria-label="Matnni kattalashtirish">A+</button></span>`;

  /* ---------- rasmni butun ekranga ---------- */
  let ov = null;
  function close() {
    if (!ov) return; const o = ov; ov = null; o.classList.remove('on');
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { }
    document.documentElement.classList.remove('imgfs-open');
    setTimeout(() => o.remove(), 180);
  }
  function open(src, alt) {
    if (ov) return close();
    const o = document.createElement('div'); o.className = 'imgfs'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Rasm — yopish uchun bosing');
    o.innerHTML = `<img alt=""><button class="imgfs-x" aria-label="Yopish">✕</button>`;
    const img = o.querySelector('img'); img.src = src; img.alt = alt || '';
    document.body.appendChild(o); ov = o; document.documentElement.classList.add('imgfs-open');
    requestAnimationFrame(() => o.classList.add('on'));
    try { if (o.requestFullscreen) o.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); } catch (e) { }
    /* kattalashtirish va surish */
    let s = 1, x = 0, y = 0, moved = false, pts = new Map(), d0 = 0, s0 = 1, last = null;
    const set = () => { img.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
    const clamp = () => { s = Math.min(6, Math.max(1, s)); if (s === 1) { x = 0; y = 0; } };
    o.addEventListener('wheel', (e) => { e.preventDefault(); s *= e.deltaY < 0 ? 1.15 : 1 / 1.15; clamp(); set(); moved = true; }, { passive: false });
    o.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); moved = false; last = [e.clientX, e.clientY]; if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); s0 = s; } });
    o.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) { s = s0 * d / d0; clamp(); set(); moved = true; } }
      else if (s > 1 && last) { const dx = e.clientX - last[0], dy = e.clientY - last[1]; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; x += dx; y += dy; set(); }
      else if (last && Math.hypot(e.clientX - last[0], e.clientY - last[1]) > 8) moved = true;
      last = [e.clientX, e.clientY];
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) d0 = 0; };
    o.addEventListener('pointerup', up); o.addEventListener('pointercancel', up);
    o.addEventListener('click', (e) => { if (moved && !e.target.closest('.imgfs-x')) { moved = false; return; } close(); });
  }
  document.addEventListener('click', (e) => {
    const im = e.target.closest && e.target.closest('.q-media img, .q-card img.q-img');
    if (!im || ov) return; e.preventDefault(); e.stopPropagation(); open(im.currentSrc || im.src, im.alt);
  }, true);
  document.addEventListener('keydown', (e) => { if (ov && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }, true);
  document.addEventListener('fullscreenchange', () => { if (ov && !document.fullscreenElement && ov.dataset.fs) close(); if (ov && document.fullscreenElement === ov) ov.dataset.fs = '1'; });
  window.addEventListener('hashchange', close);
})();
