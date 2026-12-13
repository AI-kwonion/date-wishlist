// Demo only: stands in for the Claude artifact runtime (db, user, assets, sample) in memory,
// seeded with made-up data, so the app runs as a plain static page. Nothing is saved.
(() => {
  const D = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
  const T = (d) => Date.now() - d * 864e5;
  const seed = {
    'users/me': { nickname: '호두', joinedAt: 1 }, 'users/you': { nickname: '보리', joinedAt: 2 },
    'items/i1': { text: '연남 파스타집', area: '연남', inout: 'in', kind: 'food', addedBy: 'me', createdAt: T(80) },
    'items/i2': { text: '성수 LP 바', area: '성수', inout: 'in', kind: 'food', addedBy: 'you', createdAt: T(70) },
    'items/i3': { text: '한강 피크닉', area: '여의도', inout: 'out', kind: 'act', addedBy: 'you', createdAt: T(60) },
    'items/i4': { text: '도자기 공방 원데이 클래스', area: '망원', inout: 'in', kind: 'act', addedBy: 'me', createdAt: T(50) },
    'items/i5': { text: '을지로 노포', area: '을지로', inout: 'in', kind: 'food', addedBy: 'me', createdAt: T(40) },
    'items/i6': { text: '서울숲 산책', area: '서울숲', inout: 'out', kind: 'act', addedBy: 'you', createdAt: T(30) },
    'items/i7': { text: '다낭 바다', area: '베트남', inout: 'out', kind: 'act', addedBy: 'you', createdAt: T(20) },
    'items/i8': { text: '익선동 한옥 카페', area: '익선동', inout: 'in', kind: 'food', addedBy: 'me', createdAt: T(10) },
    'items/i9': { text: '북촌 골목 사진 찍기', area: '북촌', inout: 'out', kind: 'act', addedBy: 'you', createdAt: T(5) },
    'items/i10': { text: '오사카 먹방', area: '일본', kind: 'food', addedBy: 'me', createdAt: T(3) },
    'visits/v1': { itemId: 'i1', date: D(75), photoId: 'p1', createdBy: 'me', createdAt: T(75) },
    'visits/v2': { itemId: 'i2', date: D(62), photoId: 'p2', createdBy: 'you', createdAt: T(62) },
    'visits/v3': { itemId: 'i3', date: D(45), photoId: 'p3', createdBy: 'you', createdAt: T(45) },
    'visits/v4': { itemId: 'i5', date: D(33), createdBy: 'me', createdAt: T(33) },
    'visits/v5': { itemId: 'i1', date: D(20), photoId: 'p5', createdBy: 'you', createdAt: T(20) },
    'visits/v6': { itemId: 'i4', date: D(12), photoId: 'p6', createdBy: 'me', createdAt: T(12) },
    'visits/v7': { itemId: 'i6', date: D(4), photoId: 'p7', createdBy: 'you', createdAt: T(4) },
    'ratings/me': { v1: { stars: 5, note: '트러플 크림이 진짜였다. 다음엔 라구도 먹어 보기', again: true }, v2: { stars: 4, note: '신청곡 틀어 줌' }, v3: { stars: 4 }, v5: { stars: 4, again: true }, v6: { stars: 5, note: '컵 두 개 만들었다. 한 달 뒤 받음' } },
    'ratings/you': { v1: { stars: 4, note: '면이 좋음' }, v2: { stars: 5, note: '분위기 최고', again: true }, v3: { stars: 5, note: '노을 시간 맞춰 가기' }, v4: { stars: 3 }, v7: { stars: 4 } },
  };
  const store = new Map(Object.entries(seed)); const subs = [];
  const rid = () => 'x' + Math.random().toString(36).slice(2, 10);
  const snapOf = (col) => { const docs = [...store].filter(([k]) => k.split('/').length === 2 && k.startsWith(col + '/')).map(([k, v]) => ({ id: k.split('/').pop(), exists: true, data: () => v, metadata: { fromCache: false } })); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; };
  const notify = () => setTimeout(() => subs.forEach(([col, fn]) => fn(snapOf(col))), 10);
  const doc = (p) => ({ id: p.split('/').pop(), path: p,
    set: async (d) => { store.set(p, structuredClone(d)); notify(); },
    update: async (d) => { store.set(p, { ...store.get(p), ...d }); notify(); },
    delete: async () => { store.delete(p); notify(); },
    get: async () => ({ exists: store.has(p), data: () => store.get(p) }) });
  const db = { doc, collection: (col) => ({
    doc: (id) => doc(col + '/' + (id || rid())),
    add: async (d) => { const r = doc(col + '/' + rid()); await r.set(d); return r; },
    onSnapshot: (fn) => { subs.push([col, fn]); setTimeout(() => fn(snapOf(col)), 30); return () => {}; } }) };
  // Photos: uploads stay as object URLs; seeded ones are drawn (soft gradient "photos", no real pictures).
  const urls = {};
  const PAL = [['#F6B89F', '#FBE3C4'], ['#89D5C9', '#E1F3EE'], ['#FAC172', '#FDEBC8'], ['#ADC865', '#E8F0D2'], ['#C9B6E4', '#F0E9F8'], ['#9EC5E8', '#E4EFF9']];
  window.__blob = (id) => {
    if (urls[id]) return urls[id];
    const c = document.createElement('canvas'); c.width = c.height = 600; const g = c.getContext('2d');
    const [a, b] = PAL[[...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % PAL.length];
    const gr = g.createLinearGradient(0, 0, 600, 600); gr.addColorStop(0, b); gr.addColorStop(1, a); g.fillStyle = gr; g.fillRect(0, 0, 600, 600);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(420, 190, 70, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.08)'; g.beginPath(); g.moveTo(0, 600); g.lineTo(0, 420); g.quadraticCurveTo(220, 300, 600, 460); g.lineTo(600, 600); g.fill();
    return (urls[id] = c.toDataURL('image/jpeg', 0.8));
  };
  const assets = { upload: async (b) => { const id = rid(); urls[id] = URL.createObjectURL(b); return { id }; }, delete: async () => {} };
  const sample = async () => ({ text: '' });
  sample.limits = async () => ({ images: { maxCount: 5 } });
  sample.json = async () => { await new Promise((r) => setTimeout(r, 400)); return { name: 'LP 듣는 카페', area: '망원', inout: 'in', kind: 'food' }; };
  const user = { id: async () => 'me', can: async () => true };
  window.claude = { use: async (n) => ({ db, user, assets, sample }[n] || null) };
})();
