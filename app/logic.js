// Pure helpers for the wishlist page. No DOM, so `node app/check.mjs` can test them.

export const isLink = (s) => /^https:\/\/\S+$/.test((s || '').trim());

// Done = at least one visit that isn't deleted. Call attach() first so each item carries its visits.
export const isDone = (it) => (it.visits || []).length > 0;

const byNewest = (a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0);

// ratings = { [uid]: { [visitId]: { stars, note, again } } } — one document per person.
// Adds to each item: visits (newest first), cover (latest photo id), again (anyone wants to go again on the latest visit).
export function attach(items, visits, ratings) {
  const by = new Map();
  for (const v of visits) if (!v.deletedAt) (by.get(v.itemId) || by.set(v.itemId, []).get(v.itemId)).push(v);
  return items.map((it) => {
    const vs = (by.get(it.id) || []).sort(byNewest);
    const last = vs[0];
    const again = !!last && Object.values(ratings).some((r) => r && r[last.id] && r[last.id].again);
    return { ...it, visits: vs, cover: (vs.find((v) => v.photoId) || {}).photoId || null, again };
  });
}

export function visible(items) {
  return items.filter((it) => !it.deletedAt);
}

export function counts(items) {
  const v = visible(items);
  const done = v.filter(isDone).length;
  return { wish: v.length - done, done };
}

// f = { tab: 'wish' | 'done', area: string|null, inout: 'in'|'out'|null, kind: 'food'|'act'|null }
export function filterItems(items, f) {
  return visible(items)
    .filter((it) => (f.tab === 'done') === isDone(it))
    .filter((it) => !f.area || it.area === f.area)
    .filter((it) => !f.inout || it.inout === f.inout)
    .filter((it) => !f.kind || it.kind === f.kind)
    .filter((it) => !(f.tab === 'done' && f.again) || it.again)
    .sort((a, b) => f.tab === 'done'
      ? byNewest(a.visits[0], b.visits[0])
      : (b.createdAt || 0) - (a.createdAt || 0));
}

// Neighborhood chips: every area used by a visible item, most used first, then by name.
export function areasOf(items) {
  const n = new Map();
  for (const it of visible(items)) if (it.area) n.set(it.area, (n.get(it.area) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')).map(([a]) => a);
}

const SITES = { 'instagram.com': '인스타그램 게시물', 'naver.me': '네이버 지도', 'map.naver.com': '네이버 지도', 'place.map.kakao.com': '카카오맵', 'youtube.com': '유튜브', 'youtu.be': '유튜브' };

// Card title: the typed name, else the line itself, else a site label for a bare link.
export function title(it) {
  if (it.name) return it.name;
  if (!it.url) return it.text || '';
  let host = '';
  try { host = new URL(it.url).hostname.replace(/^www\./, ''); } catch { return it.text || ''; }
  return SITES[host] || host;
}

export const INOUT = { in: '실내', out: '실외' };
export const KIND = { food: '음식', act: '활동' };

export function meta(it) {
  return [it.area, KIND[it.kind], INOUT[it.inout]].filter(Boolean).join(' · ');
}

// People keep the colour of the order they joined in: first mint, second yellow.
export const PEOPLE_COLORS = [['#D6F0EB', '#2E7366'], ['#FDEBC8', '#8A5A12']];
export function personColor(users, uid) {
  const order = [...users].sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0)).map((u) => u.id);
  const i = order.indexOf(uid);
  return PEOPLE_COLORS[i < 0 ? 0 : i % PEOPLE_COLORS.length];
}

// Build the document for a new item from the add form. Returns null when there is nothing to save.
export function newItem({ text, name, area, inout, kind }, uid, now) {
  const t = (text || '').trim();
  if (!t) return null;
  const doc = { text: t, addedBy: uid, createdAt: now };
  if (isLink(t)) doc.url = t;
  const n = (name || '').trim();
  if (n) doc.name = n;
  const a = (area || '').trim();
  if (a) doc.area = a;
  if (inout === 'in' || inout === 'out') doc.inout = inout;
  if (KIND[kind]) doc.kind = kind;
  return doc;
}

// Korean subject particle: 보리가, 호두가, 지민이.
export function ga(name) {
  const c = (name || '').charCodeAt((name || '').length - 1);
  return name + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '이' : '가');
}

const DAYS = '일월화수목금토';
// 'YYYY-MM-DD' → '12월 6일 토' (local calendar, never UTC).
export function dayLabel(ymd) {
  const [y, m, d] = (ymd || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  return `${m}월 ${d}일 ${DAYS[new Date(y, m - 1, d).getDay()]}`;
}
export function today(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

// One line per visit for a card: '호두 ★5 · 보리 아직'. People in join order.
export function ratingLine(users, ratings, visitId) {
  return [...users].sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0))
    .map((u) => { const r = ratings[u.id] && ratings[u.id][visitId]; return u.nickname + (r && r.stars ? ' ★' + r.stars : ' 아직'); })
    .join(' · ');
}

// The rating to save from the visit form; null when the person left everything empty.
export function newRating({ stars, note, again }) {
  const s = Math.round(Number(stars) || 0);
  const n = (note || '').trim();
  if (!(s >= 1 && s <= 5) && !n && !again) return null;
  const r = { again: !!again };
  if (s >= 1 && s <= 5) r.stars = s;
  if (n) r.note = n;
  return r;
}

export const naverMap = (q) => 'https://map.naver.com/p/search/' + encodeURIComponent(q);

// ④ 캡처로 채우기 — the prompt sent with one screenshot, and how its answer fills the add form.
export function capturePrompt(areas) {
  return [
    '이 이미지는 휴대폰 화면 캡처예요 (인스타그램 게시물, 지도 앱, 블로그 등). 두 사람이 데이트로 가고 싶은 곳이나 하고 싶은 것을 모으는 목록에 넣으려고 해요.',
    '캡처에서 다음을 읽어 주세요:',
    '- name: 가게·장소·전시·활동의 이름. 짧게 (예: "연남 파스타집", "LP 듣는 카페"). 모르겠으면 null.',
    '- area: 서울 동네 이름 하나 (예: 성수, 연남, 을지로). ' + (areas.length ? '이미 쓰는 동네: ' + areas.join(', ') + '. 이 중 맞는 게 있으면 그 글자 그대로. ' : '') + '해외면 도시 말고 나라 이름 (예: 베트남, 일본). 모르겠으면 null.',
    '- inout: 실내면 "in", 실외면 "out", 모르겠으면 null.',
    '- kind: 먹고 마시는 곳(식당, 카페, 술집)이면 "food", 하는 것(전시, 공방, 산책, 공연)이면 "act", 모르겠으면 null.',
    '추측하지 말고 캡처에 보이는 것만. JSON 하나로만 답해 주세요: {"name": ..., "area": ..., "inout": ..., "kind": ...}',
  ].join('\n');
}

// Returns the form changes; never overwrites what the person already typed.
export function applyCapture(res, areas, form) {
  const out = {};
  const str = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : '');
  const name = str(res && res.name), area = str(res && res.area);
  if (name) {
    if (!(form.what || '').trim()) out.what = name;
    else if (isLink(form.what) && !(form.iname || '').trim()) out.iname = name;
  }
  if (area && !form.area) {
    if (areas.includes(area)) out.area = area;
    else { out.newArea = true; out.newAreaText = area.slice(0, 12); }
  }
  if (res && (res.inout === 'in' || res.inout === 'out') && !form.inout) out.inout = res.inout;
  if (res && KIND[res.kind] && !form.kind) out.kind = res.kind;
  return out;
}

// ⑤ 지도 — where a user-made neighborhood name sits on the Seoul admin-dong map.
// dongs = [{ n: '성수1가1동', g: '성동구', c: [lng, lat] }]
const ALIASES = {
  홍대: ['서교동', '마포구'], 연트럴파크: ['연남동', '마포구'], 익선: ['종로1·2·3·4가동', '종로구'], 익선동: ['종로1·2·3·4가동', '종로구'],
  북촌: ['가회동', '종로구'], 서촌: ['청운효자동', '종로구'], 가로수길: ['신사동', '강남구'], 해방촌: ['용산2가동', '용산구'],
  경리단길: ['이태원1동', '용산구'], 서울숲: ['성수1가1동', '성동구'], 여의도: ['여의동', '영등포구'], 망리단길: ['망원1동', '마포구'],
};
const avg = (cs) => [cs.reduce((s, c) => s + c[0], 0) / cs.length, cs.reduce((s, c) => s + c[1], 0) / cs.length];

// Returns { c: [lng, lat], g: '마포구' } or null. null also when the name fits dongs in more than one 구 (신사 → 은평·관악·강남).
export function areaPlace(area, dongs) {
  const a = (area || '').trim().replace(/\s+/g, '');
  if (a.length < 2) return null;
  let hit;
  if (ALIASES[a]) { const [n, g] = ALIASES[a]; hit = dongs.filter((x) => x.n === n && x.g === g); }
  else {
    const base = a.replace(/동$/, '');
    hit = dongs.filter((d) => d.n === a || (d.n.startsWith(base) && /^[0-9동가·]/.test(d.n.slice(base.length))));
    if (!hit.length) hit = dongs.filter((d) => d.g === a || d.g === base + '구');
  }
  if (!hit.length || new Set(hit.map((d) => d.g)).size > 1) return null;
  return { c: avg(hit.map((d) => d.c)), g: hit[0].g };
}

// One pin per neighborhood (the map is one fixed zoom, so per-item pins would stack).
export function mapPins(items, dongs) {
  const by = new Map(), unknown = [];
  for (const it of items) {
    if (!it.area) continue;
    const pl = areaPlace(it.area, dongs);
    if (!pl) { if (!unknown.includes(it.area)) unknown.push(it.area); continue; }
    if (!by.has(it.area)) by.set(it.area, { area: it.area, ...pl, list: [] });
    by.get(it.area).list.push(it);
  }
  return { pins: [...by.values()], unknown };
}

// ⑥ 지우기 — deleting only stamps deletedAt; after KEEP_DAYS the next page that opens removes it for good.
export const KEEP_DAYS = 30;
const DAY = 86400000;
export function daysLeft(deletedAt, now) {
  return Math.max(0, Math.ceil(KEEP_DAYS - (now - deletedAt) / DAY));
}

// The 지운 것 list: deleted items, and deleted visits of items that are still there. Newest deletion first.
export function trashList(items, visits) {
  const live = new Set(items.filter((it) => !it.deletedAt).map((it) => it.id));
  return [
    ...items.filter((it) => it.deletedAt).map((it) => ({ type: 'item', id: it.id, item: it, deletedAt: it.deletedAt })),
    ...visits.filter((v) => v.deletedAt && live.has(v.itemId)).map((v) => ({ type: 'visit', id: v.id, visit: v, item: items.find((it) => it.id === v.itemId), deletedAt: v.deletedAt })),
  ].sort((a, b) => b.deletedAt - a.deletedAt);
}

// What to remove for good now: expired items with all their visits, and expired visits.
export function purgeTargets(items, visits, now) {
  const old = (x) => x.deletedAt && now - x.deletedAt >= KEEP_DAYS * DAY;
  const goneItems = new Set(items.filter(old).map((it) => it.id));
  return {
    items: [...goneItems],
    visits: visits.filter((v) => old(v) || goneItems.has(v.itemId)).map((v) => ({ id: v.id, photoId: v.photoId || null })),
  };
}

// 해외 — an item abroad keeps only its country as its 동네 ("베트남"). names = Natural Earth NAME_KO list.
const COUNTRY_ALIASES = { 대만: '중화민국', 타이완: '중화민국', 중국: '중화인민공화국', 호주: '오스트레일리아', 튀르키예: '터키', 남아공: '남아프리카 공화국', 사이판: '북마리아나 제도', 하와이: '미국', 체코공화국: '체코' };
export function countryOf(area, names) {
  const a = (area || '').trim().replace(/\s+/g, '');
  if (!a) return null;
  const k = COUNTRY_ALIASES[a] || a;
  return names.find((n) => n === k || n.replace(/\s+/g, '') === k) || null;
}

// One pin per country. countries = [{ k: '베트남', p: [lng, lat] }]
export function countryPins(items, countries) {
  const names = countries.map((c) => c.k), by = new Map();
  for (const it of items) {
    const k = countryOf(it.area, names);
    if (!k) continue;
    if (!by.has(k)) by.set(k, { k, c: countries.find((c) => c.k === k).p, list: [] });
    by.get(k).list.push(it);
  }
  return [...by.values()];
}

// 앨범 — every visit a tile, grouped by month, newest first. Deleted visits and visits of deleted items stay out.
// The year shows on the first group and wherever it changes.
export function albumMonths(items, visits) {
  const live = new Map(items.filter((it) => !it.deletedAt).map((it) => [it.id, it]));
  const vs = visits.filter((v) => !v.deletedAt && live.has(v.itemId) && /^\d{4}-\d{2}/.test(v.date || ''))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  const out = [];
  for (const v of vs) {
    const ym = v.date.slice(0, 7);
    if (!out.length || out[out.length - 1].ym !== ym) out.push({ ym, tiles: [] });
    out[out.length - 1].tiles.push({ visitId: v.id, itemId: v.itemId, photoId: v.photoId || null, title: title(live.get(v.itemId)) });
  }
  return out.map((g, i) => {
    const [y, m] = g.ym.split('-');
    const showYear = i === 0 || out[i - 1].ym.slice(0, 4) !== y;
    return { label: (showYear ? y + '년 ' : '') + Number(m) + '월', n: g.tiles.length, tiles: g.tiles };
  });
}
