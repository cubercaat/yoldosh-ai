// Mahalliy sinov: node --experimental-sqlite server/worker.test.mjs  (KV, D1 va Telegram soxta)
import w from './worker.js'; import { DatabaseSync } from 'node:sqlite'; import fs from 'node:fs';
const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
const stmt = (sql) => { let a = []; const o = { bind: (...x) => { a = x; return o; }, first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => { db.prepare(sql).run(...a); return { meta: {} }; } }; return o; };
const kv = new Map(), sent = [];
const env = { DB: { prepare: stmt, batch: async () => { } }, AUTH: { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); } }, WEBHOOK_SECRET: 's3', BOT_USERNAME: 'chorraha_bot', SITE_URL: 'https://x.github.io/app/', TELEGRAM_BOT_TOKEN: 'T' };
globalThis.fetch = async (u, o) => { sent.push({ u, b: JSON.parse(o.body) }); return { ok: true }; };
const call = (p, b, h = {}) => w.fetch(new Request('https://w' + p, { method: 'POST', headers: h, body: JSON.stringify(b) }), env).then(r => r.json().then(j => [r.status, j]));
const ok = (c, m) => { if (!c) { console.log('XATO:', m); process.exitCode = 1; } else console.log('ok  ', m); };
const [, s] = await call('/auth/start', {}); ok(s.token && s.link === 'https://t.me/chorraha_bot?start=' + s.token, 'start token + link');
let [, c0] = await call('/auth/check', { token: s.token }); ok(!c0.ok && c0.pending, 'tasdiqlanmagan (pending)');
let [st] = await call('/telegram/webhook', {}, {}); ok(st === 403, 'webhook sirsiz rad');
const upd = { message: { chat: { id: 5, type: 'private' }, from: { id: 5, first_name: 'Aziz', username: 'aziz_k' }, text: '/start ' + s.token } };
[st] = await call('/telegram/webhook', upd, { 'x-telegram-bot-api-secret-token': 's3' }); ok(st === 200, 'webhook qabul');
ok(sent[0].b.reply_markup.inline_keyboard[0][0].url === 'https://x.github.io/app/#/tg/' + s.token, 'qaytish tugmasi');
let [, c1] = await call('/auth/check', { token: s.token, consume: true }); ok(c1.ok && c1.tg.username === 'aziz_k' && c1.tg.id === 5, 'tasdiqlandi');
[, c1] = await call('/auth/check', { token: s.token }); ok(!c1.ok, 'bir martalik');
sent.length = 0; await call('/telegram/webhook', { message: { ...upd.message, text: '/start AAAAAAAAAAAAAAAAAAAAAA' } }, { 'x-telegram-bot-api-secret-token': 's3' }); ok(/eskirgan/.test(sent[0].b.text), 'nomalum token');
// /kirish: bir martalik kirish havolasi; noma'lum matn: yordam
sent.length = 0; await call('/telegram/webhook', { message: { chat: { id: 7, type: 'private' }, from: { id: 7, first_name: 'Ali' }, text: '/kirish' } }, { 'x-telegram-bot-api-secret-token': 's3' });
const kb = sent.find(x => x.b.reply_markup && /#\/tg\//.test(JSON.stringify(x.b.reply_markup)));
ok(kb, '/kirish havola yuboradi');
const kt = kb && /#\/tg\/([A-Za-z0-9_-]+)/.exec(kb.b.reply_markup.inline_keyboard[0][0].url)[1];
let [, kc] = await call('/auth/check', { token: kt }); ok(kc.ok, '/kirish tokeni tasdiqlangan');
sent.length = 0; await call('/telegram/webhook', { message: { chat: { id: 7, type: 'private' }, from: { id: 7 }, text: 'salom' } }, { 'x-telegram-bot-api-secret-token': 's3' });
ok(sent[0] && /\/kirish/.test(sent[0].b.text), "noma'lum matnga yordam");
