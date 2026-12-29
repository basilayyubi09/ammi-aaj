// GitHub Actions ise din mein kai baar chalata hai. Har notification din mein ek hi baar jati hai.
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { ist, morning, evening, special, posts } from './text.mjs';

if (!process.env.FIREBASE_SA) { console.log('FIREBASE_SA secret abhi nahi hai, kuch nahi bheja.'); process.exit(0); }
initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SA)) });
const db = getFirestore(), url = process.env.APP_URL || './';
const { key, hour } = ist(), kind = process.env.KIND || (hour >= 6 && hour < 11 ? 'm' : hour >= 19 ? 't' : '');

const devs = (await db.collection('devices').get()).docs.map(d => ({ id: d.id, ...d.data() }));
async function push(list, msg) {
  const L = list.filter(d => d.tok); if (!L.length) { console.log('Kisi phone par notification chalu nahi:', msg.title); return false; }
  const r = await getMessaging().sendEachForMulticast({ tokens: L.map(d => d.tok), data: { ...msg, url }, webpush: { headers: { Urgency: 'high', TTL: '10800' } } });
  console.log(`${msg.title}: ${r.successCount} gayi, ${r.failureCount} nahi gayi`);
  await Promise.all(r.responses.map((x, i) => /registration-token-not-registered|invalid-argument/.test(x.error?.code || '') ? db.doc('devices/' + L[i].id).set({ tok: null }, { merge: true }) : 0));
}

let G0; const menu = async () => G0 ??= Object.fromEntries((await db.collection('ghar').get()).docs.map(d => [d.id, d.data()]));
const ref = db.doc('sys/sent'), sent = (await ref.get()).data() || {};
if (kind && (process.env.KIND || sent[kind] !== key)) {
  const G = await menu();
  const msg = kind === 'm' ? morning(G, key) : evening(G, key);
  if (msg && await push(devs.filter(d => d.ok && d.noti?.[kind] !== false), msg) !== false) { await ref.set({ [kind]: key }, { merge: true }); }
}
// Dawat aur khaas din: save hone ke baad ek baar, lagane wale ke siwa sab ko
const N = (await db.collection('notices').get()).docs.map(d => ({ id: d.id, ...d.data(), ms: d.get('at')?.toMillis?.() || 0 })), told = sent.notes || {}, keep = {};
for (const n of N) {
  if (n.day < key) { await db.doc('notices/' + n.id).delete(); continue; }
  keep[n.id] = told[n.id] || 0;
  // 2 minute ruk kar, taake galti se lagaya ho to wapas lene ka waqt mile
  if (n.ms <= keep[n.id] || Date.now() - n.ms < 12e4) continue;
  if (special(await menu(), n.day)) await push(devs.filter(d => d.ok && d.id !== n.from && d.noti?.d !== false), { title: n.title, body: n.body });
  keep[n.id] = n.ms;
}
if (JSON.stringify(keep) !== JSON.stringify(told)) await ref.set({ ...sent, ...(await ref.get()).data(), notes: keep });
// Lana hai aur elaan: likhne wale ke siwa sab ko, ek hi baar
const B = (await db.collection('board').get()).docs.map(d => ({ id: d.id, ...d.data(), ms: d.get('at')?.toMillis?.() || 0 })), upto = sent.board || 0, top = Math.max(upto, ...B.map(p => p.ms));
for (const { from, msg } of posts(B, upto)) await push(devs.filter(d => d.ok && d.id !== from && d.noti?.b !== false), msg);
if (top > upto) await ref.set({ board: top }, { merge: true });
// purani cheezein saaf: elaan 3 din, jo aa gaya wo 10 din
for (const p of B) if (Date.now() - p.ms > (p.k === 'e' ? 3 : p.ok ? 10 : 1e4) * 864e5) await db.doc('board/' + p.id).delete();
const fresh = devs.filter(d => !d.ok && !d.blocked && !(sent.asked || []).includes(d.id));
if (fresh.length && devs.some(d => d.admin && d.tok)) {
  await push(devs.filter(d => d.admin), { title: 'Naya phone access maang raha hai', body: fresh.map(d => String(d.name || d.ua || 'Naam nahi likha').slice(0, 40)).join(', ') + '. Kholo aur accept karo.' });
  await ref.set({ asked: [...(sent.asked || []), ...fresh.map(d => d.id)].slice(-200) }, { merge: true });
}
