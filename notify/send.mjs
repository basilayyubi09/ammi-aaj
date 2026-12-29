// GitHub Actions ise din mein kai baar chalata hai. Har notification din mein ek hi baar jati hai.
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { ist, morning, evening } from './text.mjs';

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

const ref = db.doc('sys/sent'), sent = (await ref.get()).data() || {};
if (kind && (process.env.KIND || sent[kind] !== key)) {
  const G = Object.fromEntries((await db.collection('ghar').get()).docs.map(d => [d.id, d.data()]));
  const msg = kind === 'm' ? morning(G, key) : evening(G, key);
  if (msg && await push(devs.filter(d => d.ok && d.noti?.[kind]), msg) !== false) { await ref.set({ [kind]: key }, { merge: true }); }
}
const fresh = devs.filter(d => !d.ok && !d.blocked && !(sent.asked || []).includes(d.id));
if (fresh.length && devs.some(d => d.admin && d.tok)) {
  await push(devs.filter(d => d.admin), { title: 'Naya phone access maang raha hai', body: fresh.map(d => String(d.name).slice(0, 40)).join(', ') });
  await ref.set({ asked: [...(sent.asked || []), ...fresh.map(d => d.id)].slice(-200) }, { merge: true });
}
