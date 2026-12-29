/* Online menu: sab phones mein ek hi menu, super admin ki ijazat, ghanti aur notification */
(() => {
const cfg = window.AMMI_CONFIG || {};
if (!cfg.firebase?.apiKey) return;

const $ = i => document.getElementById(i);
const TS = () => firebase.firestore.FieldValue.serverTimestamp();
let H, fs, auth, admin = false, myId = '', mine = {}, list = [], notes = null, resolve = null, sheet = '', unDev = null, unList = null, unNote = null;
const asked = new Set();
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const kind = isIos ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computer';
const INP = 'display:block;width:100%;font:500 16px Figtree,sans-serif;min-height:48px;padding:12px 14px;border:1.5px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink)';
const link = (c, t) => `<button data-c="${c}" style="width:100%;margin-top:14px;color:var(--link)">${t}</button>`;

/* darwaza: link khola, request khud chali gayi, admin ne haan ki, bas */
let screen = '';
const box = (n, h) => { if (screen === n) return; screen = n; document.body.classList.add('gate'); $('main').innerHTML = `<div class="box" style="margin-top:20px">${h}</div>`; };
const gateIos = () => box('ios', `<h2>Pehle app phone mein lagao</h2><p style="margin:8px 0 0">Neeche Share ka button dabao, phir "Add to Home Screen" chuno. Uske baad Home Screen se app kholo, access ki request khud chali jayegi.</p>${link('go', 'Bina lagaye yahin chalao')}${link('adm', 'Main admin hoon')}`);
const gateOut = () => box('out', `<h2>Ammi aaj kaa pakaye ke</h2><button class="btn" data-c="go">Access maango</button>${link('adm', 'Main admin hoon')}`);
const gateWait = () => mine.blocked ? box('no', '<h2>Ijazat nahi mili</h2><p style="margin-top:8px">Admin ne is phone ko access nahi diya hai.</p>')
  : box('wait' + (mine.name ? 1 : 0), `<h2>Request chali gayi</h2><p style="margin:8px 0 14px">Admin haan karega to menu yahin khul jayega. Dobara kabhi nahi poochega.</p>${mine.name ? `<p><strong>${H.esc(mine.name)}</strong></p>`
    : '<label for="gn">Apna naam likh do, taake admin pehchan le</label><input type="text" id="gn" maxlength="40" autocomplete="name"><button class="btn" data-c="nm">Naam bhejo</button>'}${link('adm', 'Main admin hoon')}`);
const gateAdmin = () => box('adm', `<h2>Admin login</h2><form id="af" style="margin-top:12px"><label for="ae">Email</label><input type="email" id="ae" autocomplete="username" style="${INP}">
  <label for="ap" style="margin-top:12px">Password</label><input type="password" id="ap" autocomplete="current-password" style="${INP}"><button class="btn">Login</button></form>${link('back', 'Wapas')}`);
const fail = e => H.toast({ 'auth/network-request-failed': 'Internet nahi hai. Dobara karo.', 'auth/invalid-credential': 'Email ya password galat hai', 'auth/wrong-password': 'Email ya password galat hai', 'auth/user-not-found': 'Email ya password galat hai', 'auth/too-many-requests': 'Bahut baar koshish hui. Thodi der baad karo.', 'permission-denied': 'Is kaam ki ijazat nahi hai' }[e?.code] || 'Nahi hua. Internet dekh kar dobara karo.');

async function request() {
  try {
    const u = auth.currentUser || (await auth.signInAnonymously()).user;
    store.set('ammi-anon', u.uid);
    await fs.doc('devices/' + u.uid).set({ name: '', ok: false, ua: kind, at: TS() });
  } catch (e) { fail(e); gateOut(); }
}
function gate() {
  if (sessionStorage.getItem('ammi-out')) return gateOut();
  if (isIos && !standalone() && !sessionStorage.getItem('ammi-here')) return gateIos();
  box('load', '<p>Khul raha hai…</p>'); request();
}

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

const BELL = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10zM10 20a2.200 2.200 0 0 0 4 0"/></svg>'.replace(/\.(\d)00/g, '.$1');
const ms = a => a?.toMillis ? a.toMillis() : typeof a === 'number' ? a : Date.now();
function enter() {
  screen = ''; document.body.classList.remove('gate');
  if (!$('bell')) {
    const g = document.createElement('button'); g.id = 'bell'; g.dataset.c = 'bell'; g.setAttribute('aria-label', 'Notification'); g.innerHTML = BELL + '<b id="bn" hidden></b>';
    $('bhejo').before(g); $('bhejo').lastChild.textContent = ''; $('bhejo').setAttribute('aria-label', 'WhatsApp pe bhejo');
  }
  unNote ??= fs.collection('notices').orderBy('at', 'desc').limit(30).onSnapshot(s => {
    const old = notes && new Set(notes.map(n => n.id + ms(n.at)));
    notes = s.docs.map(d => ({ id: d.id, ...d.data() }));
    if (old) { const n = notes.find(n => n.from !== myId && !old.has(n.id + ms(n.at))); if (n && sheet !== 'bell') H.toast(n.title); }
    badge(); if (sheet === 'bell') bell();
  }, () => {});
  badge(); autoPush();
  if (resolve) { resolve(db); resolve = null; }
}

const wait = () => list.filter(d => !d.ok && !d.blocked);
const seen = () => +store.get('ammi-seen') || 0;
function badge() { const n = wait().length + (notes || []).filter(x => x.from !== myId && ms(x.at) > seen()).length, b = $('bn'); if (b) { b.hidden = !n; b.textContent = n; } }

function onUser(u) {
  unDev?.(); unList?.(); unDev = unList = null; mine = {}; admin = false;
  if (!u) return gate();
  if (!u.isAnonymous) {
    /* admin wahi hai jise database ke rules admin maanein */
    let k = store.get('ammi-dev'); if (!k) { k = 'admin-' + Math.random().toString(36).slice(2, 10); store.set('ammi-dev', k); }
    myId = k;
    unList = fs.collection('devices').onSnapshot(s => {
      admin = true;
      const an = store.get('ammi-anon');
      if (an) { const d = s.docs.find(d => d.id === an); store.set('ammi-anon', null); if (d && !d.data().ok) fs.doc('devices/' + an).delete().catch(() => {}); }
      list = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.admin && d.id !== an); mine = s.docs.find(d => d.id === myId)?.data() || {};
      if (resolve || document.body.classList.contains('gate')) enter();
      badge(); if (sheet === 'bell') bell(); else knock();
    }, e => { if (e?.code === 'permission-denied') { sessionStorage.setItem('ammi-out', 1); auth.signOut(); H.toast('Ye account admin nahi hai'); } else fail(e); });
    return;
  }
  myId = u.uid;
  let was = false;
  unDev = fs.doc('devices/' + myId).onSnapshot({ includeMetadataChanges: true }, s => {
    if (!s.exists) { if (s.metadata.fromCache && navigator.onLine) return; if (was) return location.reload(); if (!s.metadata.fromCache) gate(); return; }
    mine = s.data();
    if (mine.ok) { was = true; enter(); if (sheet === 'bell') bell(); }
    else if (was) location.reload(); else if (screen !== 'adm') gateWait();
  }, fail);
}

/* notification khud chalu: phone ek baar ijazat poochta hai, uske liye pehla touch chahiye */
const pushOk = () => cfg.vapidKey && 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
const saveMine = d => fs.doc('devices/' + myId).set(admin ? { name: 'Admin', ok: true, admin: true, ...d } : d, { merge: true });
async function token() {
  const reg = await navigator.serviceWorker.ready, t = await firebase.messaging().getToken({ vapidKey: cfg.vapidKey, serviceWorkerRegistration: reg });
  if (t && t !== mine.tok) { mine = { ...mine, tok: t }; await saveMine({ tok: t }); }
  if (sheet === 'bell') bell();
}
let armed = false;
const askPush = () => Notification.requestPermission().then(p => { if (p === 'granted' && (admin || mine.ok)) return token(); }).catch(() => {});
function autoPush() {
  if (!pushOk()) return;
  if (Notification.permission === 'granted') return token().catch(() => {});
  if (Notification.permission === 'default' && !armed) { armed = true; document.addEventListener('click', askPush, { once: true, capture: true }); }
}

/* admin ke samne naye phone ki darkhwast khud khul jati hai */
function knock() {
  const n = wait().filter(d => !asked.has(d.id));
  if (sheet === 'knock' ? wait().length : n.length && !$('dlg').open) {
    wait().forEach(d => asked.add(d.id)); sheet = 'knock';
    H.open('Naya phone access maang raha hai', wait().map(row).join(''));
  } else if (sheet === 'knock') H.close();
}
const row = d => `<div class="box" style="margin:0 0 10px"><h3>${H.esc(d.name || 'Naam nahi likha')}</h3><p style="color:var(--soft);font-size:15px">${H.esc(d.ua || '')}${d.blocked ? ', band kiya hua' : d.ok ? (d.w === false ? ', sirf dekh sakta hai' : '') : ''}</p>
  <div class="row" style="margin:10px 0 0">${d.ok ? `<button class="btn two" data-c="dw" data-v="${d.w === false ? 1 : ''}" data-id="${H.esc(d.id)}">${d.w === false ? 'Badalne bhi do' : 'Sirf dekhne do'}</button><button class="btn two" data-c="db" data-id="${H.esc(d.id)}">Band karo</button>`
    : `<button class="btn" data-c="do" data-id="${H.esc(d.id)}">Accept karo</button>${d.blocked ? '' : `<button class="btn two" data-c="db" data-id="${H.esc(d.id)}">Mana karo</button>`}`}</div></div>`;
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'abhi' : m < 60 ? m + ' minute pehle' : m < 1440 ? Math.round(m / 60) + ' ghante pehle' : Math.round(m / 1440) + ' din pehle'; };

function bell() {
  const e = H.esc, first = sheet !== 'bell', old = seen(); sheet = 'bell';
  const top = $('dlg').scrollTop, det = !first && !!$('dlgB').querySelector('details')?.open, n = mine.noti || {}, up = H.upcoming(), W = wait(), rest = list.filter(d => d.ok || d.blocked);
  const chip = (v, t) => `<button data-c="nt" data-v="${v}" aria-pressed="${n[v] !== false}">${t}</button>`;
  const item = (t, b, s, hot) => `<div class="box" style="margin:0 0 10px;padding:12px 16px${hot ? ';box-shadow:inset 0 0 0 2px var(--zaf)' : ''}"><h3>${e(t)}</h3>${b ? `<p style="white-space:pre-line;font-size:15px;margin-top:4px">${e(b)}</p>` : ''}<p style="color:var(--soft);font-size:14px;margin-top:4px">${e(s)}</p></div>`;
  const upD = new Set(up.map(x => x.k)), N = (notes || []).filter(x => !upD.has(x.day) && x.day >= H.today());
  const state = !pushOk() ? (isIos && !standalone() ? 'iPhone par app ko Home Screen par lagaoge to notification aayegi.' : 'Is phone ya browser mein notification nahi chalti.')
    : Notification.permission === 'denied' ? 'Phone ne notification rok rakhi hai. Phone ki settings mein is app ki notification chalu karo.' : '';
  H.open('Notification', (W.length ? `<div class="lb" style="margin-top:4px">Access maang rahe hain</div>${W.map(row).join('')}` : '')
    + (up.length ? `<div class="lb">Khaas din</div>${up.map(x => { const m = (notes || []).find(q => q.day === x.k); return item(x.when + ': ' + x.title, x.body, m?.by ? m.by + ' ne lagaya, ' + ago(ms(m.at)) : '', m && m.from !== myId && ms(m.at) > old); }).join('')}` : '')
    + N.map(x => item(x.title, x.body, (x.by ? x.by + ', ' : '') + ago(ms(x.at)), x.from !== myId && ms(x.at) > old)).join('')
    + (!W.length && !up.length && !N.length ? '<p class="empty">Abhi koi notification nahi. Dawat ya khaas din lagaoge to yahan aur sab ke phone par aayega.</p>' : '')
    + `<div class="lb">Phone par kya kya aaye</div>${state ? `<p style="color:var(--soft)">${state}</p>` : `<div class="chips wrap">${chip('m', 'Subah aaj ka menu')}${chip('t', 'Raat ko kal ki tayyari')}${chip('d', 'Dawat aur khaas din')}</div>`}`
    + (admin ? `${rest.length ? `<details${det ? ' open' : ''} style="margin-top:18px"><summary style="font-weight:700;min-height:44px;cursor:pointer">Ghar walon ke phone (${rest.length})</summary>${rest.map(row).join('')}</details>` : ''}
      <div class="row"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Ammi aaj kaa pakaye ke: ghar ka menu. Link kholo, main access de dunga.\n' + location.href.split('#')[0])}">Ghar walon ko link bhejo</a></div><button data-c="out" style="width:100%;color:var(--soft)">Admin logout</button>` : ''));
  if (!first) $('dlg').scrollTop = top;
  store.set('ammi-seen', Date.now()); badge();
}

const dev = (id, d) => fs.doc('devices/' + id).set(d, { merge: true }).catch(fail);
const C = {
  go() { sessionStorage.setItem('ammi-here', 1); sessionStorage.removeItem('ammi-out'); gate(); },
  nm() { const v = $('gn').value.trim().slice(0, 40); if (!v) return H.toast('Naam likho'); if (pushOk() && Notification.permission === 'default') askPush(); saveMine({ name: v }).catch(fail); },
  adm: gateAdmin, back() { screen = ''; auth.currentUser ? gateWait() : gate(); }, bell,
  nt(b) { const n = { ...mine.noti, [b.dataset.v]: mine.noti?.[b.dataset.v] === false }; mine = { ...mine, noti: n }; saveMine({ noti: n }).catch(fail); bell(); },
  do(b) { dev(b.dataset.id, { ok: true, blocked: false }); H.toast('Access de diya'); }, db: b => dev(b.dataset.id, { ok: false, blocked: true }), dw: b => dev(b.dataset.id, { w: !!b.dataset.v }),
  async out() { sessionStorage.setItem('ammi-out', 1); await auth.signOut(); location.reload(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) C[b.dataset.c](b); });
document.addEventListener('submit', async e => { if (e.target.id !== 'af') return; e.preventDefault(); if (pushOk() && Notification.permission === 'default') askPush(); try { await auth.signInWithEmailAndPassword($('ae').value.trim(), $('ap').value); sessionStorage.removeItem('ammi-out'); } catch (x) { fail(x); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gn') C.nm(); });
$('dlg').addEventListener('close', () => sheet = '');

const st = document.createElement('style');
st.textContent = '.gate nav,.gate #bhejo,.gate #strip,.gate #bell,.gate #inst{display:none!important}#bell{position:relative}#bn{position:absolute;top:-5px;right:-5px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--zaf);color:#2a0b14;font-size:13px;line-height:22px;text-align:center}';
document.head.append(st);

window.CLOUD = {
  start(h) {
    H = h; firebase.initializeApp(cfg.firebase); auth = firebase.auth(); fs = firebase.firestore();
    fs.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    return new Promise(r => { resolve = r; auth.onAuthStateChanged(onUser); });
  },
  /* dawat ya khaas din save hua: sab ko khabar */
  event(day, o, title, body) {
    if (canWrite()) fs.doc('notices/' + day + '-' + (o === 'txt' ? 'txt' : 'occ')).set({ day, o, title: title.slice(0, 80), body: body.slice(0, 300), by: admin ? 'Admin' : (mine.name || ''), from: myId, at: TS() }).catch(() => {});
  }
};
})();
