/* Online menu: sab phones mein ek hi menu, super admin ki ijazat, aur notification */
(() => {
const cfg = window.AMMI_CONFIG || {};
if (!cfg.firebase?.apiKey) return;

const $ = i => document.getElementById(i);
const FV = firebase.firestore.FieldValue;
let H, fs, auth, me = null, admin = false, myId = '', mine = {}, list = [], resolve = null, sheet = '', unDev = null, unList = null;

/* gate: naam likho, ijazat ka intezaar */
const box = h => { document.body.classList.add('gate'); $('main').innerHTML = `<div class="box" style="margin-top:20px">${h}</div>`; };
const gateAsk = () => box(`<h2>Assalamu alaikum</h2><p style="margin:8px 0 14px">Ye menu sirf ghar walon ke liye hai. Apna naam likho, admin ek baar ijazat dega, phir dobara nahi poochega.</p>
  <label for="gn">Aapka naam</label><input type="text" id="gn" maxlength="40" autocomplete="name"><button class="btn" data-c="ask">Ijazat maango</button>
  <button data-c="adm" style="width:100%;margin-top:14px;color:var(--link)">Main admin hoon</button>`);
const gateWait = d => box(d.blocked
  ? '<h2>Ijazat nahi mili</h2><p style="margin-top:8px">Admin ne is phone ko access nahi diya hai.</p>'
  : `<h2>Admin ki ijazat ka intezaar</h2><p style="margin:8px 0 0">${H.esc(d.name)}, aapki request pahunch gayi. Admin haan karega to menu yahin khul jayega.</p><button data-c="adm" style="width:100%;margin-top:14px;color:var(--link)">Main admin hoon</button>`);
const gateAdmin = () => box(`<h2>Admin login</h2><form id="af" style="margin-top:12px"><label for="ae">Email</label><input type="email" id="ae" autocomplete="username" style="${INP}">
  <label for="ap" style="margin-top:12px">Password</label><input type="password" id="ap" autocomplete="current-password" style="${INP}"><button class="btn">Login</button></form>
  <button data-c="back" style="width:100%;margin-top:14px;color:var(--link)">Wapas</button>`);
const INP = 'display:block;width:100%;font:500 16px Figtree,sans-serif;min-height:48px;padding:12px 14px;border:1.5px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink)';
const fail = e => H.toast({ 'auth/network-request-failed': 'Internet nahi hai. Dobara karo.', 'auth/invalid-credential': 'Email ya password galat hai', 'auth/wrong-password': 'Email ya password galat hai', 'auth/user-not-found': 'Email ya password galat hai', 'auth/too-many-requests': 'Bahut baar koshish hui. Thodi der baad karo.', 'permission-denied': 'Is kaam ki ijazat nahi hai' }[e?.code] || 'Nahi hua. Internet dekh kar dobara karo.');

/* page jis tarah database maangta hai, waise Firestore ko pesh karo */
const canWrite = () => admin || mine.w !== false;
const db = {
  doc(p) {
    const r = fs.doc(p), put = d => {
      if (!canWrite()) return Promise.reject({ code: 'invalid_argument' });
      /* internet na ho to phone mein rakh leta hai, baad mein khud bhej deta hai */
      r.set(JSON.parse(JSON.stringify(d)), { merge: true }).catch(fail);
      return Promise.resolve();
    };
    return { set: put, update: put };
  },
  collection: c => ({
    onSnapshot(next, err) {
      let seeding = false;
      return fs.collection(c).onSnapshot({ includeMetadataChanges: true }, async s => {
        if (s.empty && !s.metadata.fromCache && admin && !seeding) {
          seeding = true;
          try { const d = await H.local(), b = fs.batch(); for (const id in d) if (/^(dishes|plan-\d{4}-\d{2})$/.test(id)) b.set(fs.doc(c + '/' + id), d[id]); await b.commit(); H.toast('Menu online chala gaya'); } catch (e) { fail(e); }
          return;
        }
        if (s.empty && s.metadata.fromCache) return;
        next({ docs: s.docs.map(d => ({ id: d.id, data: () => d.data() })), metadata: { fromCache: false } });
      }, err);
    }
  })
};

function enter() {
  document.body.classList.remove('gate');
  if (!$('gear')) {
    const g = document.createElement('button'); g.id = 'gear'; g.dataset.c = 'set'; g.setAttribute('aria-label', 'Settings');
    g.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.2.8 3.5 2.7 3.5 5.5"/></svg><b id="gb" hidden></b>';
    $('bhejo').before(g); $('bhejo').lastChild.textContent = ''; $('bhejo').setAttribute('aria-label', 'WhatsApp pe bhejo');
  }
  badge(); refreshToken();
  if (resolve) { resolve(db); resolve = null; }
}

const wait = () => list.filter(d => !d.ok && !d.blocked);
function badge() { const n = wait().length, b = $('gb'); if (b) { b.hidden = !n; b.textContent = n; } }

function onUser(u) {
  unDev?.(); unList?.(); unDev = unList = null; me = u;
  if (!u) return gateAsk();
  admin = false;
  if (!u.isAnonymous) {
    /* admin wahi hai jise database ke rules admin maanein */
    let k = localStorage.getItem('ammi-dev'); if (!k) { k = 'admin-' + Math.random().toString(36).slice(2, 10); localStorage.setItem('ammi-dev', k); }
    myId = k;
    unList = fs.collection('devices').onSnapshot(s => {
      admin = true;
      list = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.admin); mine = s.docs.find(d => d.id === myId)?.data() || {};
      if (resolve || document.body.classList.contains('gate')) enter();
      badge(); if (sheet === 'set') settings();
    }, e => { if (e?.code === 'permission-denied') { auth.signOut(); H.toast('Ye account admin nahi hai'); } else fail(e); });
    return;
  }
  myId = u.uid;
  let was = false;
  unDev = fs.doc('devices/' + myId).onSnapshot({ includeMetadataChanges: true }, s => {
    if (!s.exists) { if (s.metadata.fromCache && navigator.onLine) return; if (was) return location.reload(); return gateAsk(); }
    mine = s.data();
    if (mine.ok) { was = true; enter(); if (sheet === 'set') settings(); }
    else if (was) location.reload(); else gateWait(mine);
  }, fail);
}

/* notification */
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const pushOk = () => cfg.vapidKey && 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
async function token() { const reg = await navigator.serviceWorker.ready; return firebase.messaging().getToken({ vapidKey: cfg.vapidKey, serviceWorkerRegistration: reg }); }
const saveMine = d => fs.doc('devices/' + myId).set(admin ? { name: 'Admin', ok: true, admin: true, ...d } : d, { merge: true });
async function refreshToken() { try { if (pushOk() && Notification.permission === 'granted' && mine.tok) { const t = await token(); if (t && t !== mine.tok) await saveMine({ tok: t }); } } catch {} }
async function pushOn() {
  if (await Notification.requestPermission() !== 'granted') return H.toast('Phone ne notification ki ijazat nahi di. Phone ki settings mein is app ke liye chalu karo.');
  try { const t = await token(); await saveMine({ tok: t, noti: { m: true, t: true } }); mine = { ...mine, tok: t, noti: { m: true, t: true } }; settings(); H.toast('Notification chalu ho gayi'); } catch (e) { fail(e); }
}

function settings() {
  sheet = 'set'; const e = H.esc, n = mine.noti || {}, on = mine.tok && pushOk() && Notification.permission === 'granted';
  const chip = (c, v, t, p, id = '') => `<button data-c="${c}" data-v="${v}" data-id="${e(id)}" aria-pressed="${!!p}">${t}</button>`;
  const noti = !pushOk() ? `<p style="color:var(--soft)">${isIos && !standalone() ? 'iPhone par pehle app ko Home Screen par lagao, phir yahan se chalu karo.' : 'Is phone ya browser mein notification nahi chalti.'}</p>`
    : on ? `<div class="chips wrap">${chip('nt', 'm', 'Subah: aaj ka menu', n.m)}${chip('nt', 't', 'Raat: kal ki tayyari', n.t)}</div>${admin ? '<p style="color:var(--soft);margin-top:8px">Naye phone ki request bhi aapko yahin pata chalegi.</p>' : ''}`
    : '<button class="btn" data-c="pon">Notification chalu karo</button>';
  const row = d => `<div class="box" style="margin:0 0 10px"><h3>${e(d.name)}</h3><p style="color:var(--soft);font-size:15px">${d.blocked ? 'Band kiya hua' : d.ok ? (d.w === false ? 'Sirf dekh sakta hai' : 'Dekh aur badal sakta hai') : 'Access maang raha hai'}${d.ua ? ', ' + e(d.ua) : ''}</p>
    <div class="chips wrap">${d.ok ? chip('dw', d.w === false ? '1' : '', 'Menu badal sakta hai', d.w !== false, d.id) + `<button data-c="db" data-id="${e(d.id)}" style="color:var(--link)">Access band karo</button>` : `<button data-c="do" data-id="${e(d.id)}" aria-pressed="true">Access do</button>${d.blocked ? '' : `<button data-c="db" data-id="${e(d.id)}" style="color:var(--link)">Mana karo</button>`}`}</div></div>`;
  const L = admin ? [['Naye phone', wait()], ['Jinke paas access hai', list.filter(d => d.ok)], ['Band kiye hue', list.filter(d => d.blocked)]].filter(x => x[1].length) : [];
  H.open(admin ? 'Super admin' : 'Settings', `<div class="lb">Notification</div>${noti}${admin ? (L.map(([t, x]) => `<div class="lb" style="margin-bottom:8px">${t} (${x.length})</div>${x.map(row).join('')}`).join('') || '<div class="lb">Ghar wale</div><p style="color:var(--soft)">Abhi kisi ne access nahi maanga. App ka link ghar walon ko bhejo.</p>')
    + `<div class="row"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Ammi aaj kaa pakaye ke: ghar ka menu app. Kholo, naam likho, main ijazat de dunga.\n' + location.href.split('#')[0])}">Link WhatsApp karo</a><button class="btn two" data-c="out">Logout</button></div>`
    : `<p style="margin-top:18px;color:var(--soft)">${e(mine.name)}, ${mine.w === false ? 'aap menu dekh sakte ho, badal nahi sakte.' : 'aap menu dekh aur badal sakte ho.'}</p>`}`);
}

const dev = (id, d) => fs.doc('devices/' + id).set(d, { merge: true }).catch(fail);
const C = {
  async ask() {
    const name = $('gn').value.trim().slice(0, 40); if (!name) return H.toast('Pehle naam likho');
    try {
      const u = auth.currentUser || (await auth.signInAnonymously()).user;
      await fs.doc('devices/' + u.uid).set({ name, ok: false, ua: isIos ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computer', at: FV.serverTimestamp() });
    } catch (e) { fail(e); }
  },
  adm: gateAdmin, back: () => mine.name ? gateWait(mine) : gateAsk(), set: settings, pon: pushOn,
  nt(b) { const n = { m: false, t: false, ...mine.noti, [b.dataset.v]: !mine.noti?.[b.dataset.v] }; mine = { ...mine, noti: n }; saveMine({ noti: n }).catch(fail); settings(); },
  do: b => dev(b.dataset.id, { ok: true, blocked: false }), db: b => dev(b.dataset.id, { ok: false, blocked: true }), dw: b => dev(b.dataset.id, { w: !!b.dataset.v }),
  async out() { await auth.signOut(); location.reload(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) C[b.dataset.c](b); });
document.addEventListener('submit', async e => { if (e.target.id !== 'af') return; e.preventDefault(); try { await auth.signInWithEmailAndPassword($('ae').value.trim(), $('ap').value); } catch (x) { fail(x); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gn') C.ask(); });
$('dlg').addEventListener('close', () => sheet = '');

const st = document.createElement('style');
st.textContent = '.gate nav,.gate #bhejo,.gate #strip,.gate #gear{display:none!important}#gear{position:relative}#gb{position:absolute;top:-5px;right:-5px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--zaf);color:#2a0b14;font-size:13px;line-height:22px;text-align:center}';
document.head.append(st);

window.CLOUD = {
  start(h) {
    H = h; firebase.initializeApp(cfg.firebase); auth = firebase.auth(); fs = firebase.firestore();
    fs.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    return new Promise(r => { resolve = r; auth.onAuthStateChanged(onUser); });
  }
};
})();
