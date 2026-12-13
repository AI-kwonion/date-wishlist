// node app/check.mjs — fails loudly if the wishlist rules break.
import assert from 'node:assert/strict';
import { visible, filterItems, counts, areasOf, title, meta, newItem, personColor, isLink, PEOPLE_COLORS, attach, ga, dayLabel, today, ratingLine, newRating, applyCapture, capturePrompt, areaPlace, mapPins, daysLeft, trashList, purgeTargets, KEEP_DAYS, countryOf, countryPins, albumMonths } from './public/logic.js';
import { readFileSync } from 'node:fs';

const raw = [
  { id: 'a', text: '성수 도자기 공방', area: '성수', inout: 'in', createdAt: 1 },
  { id: 'b', text: 'https://www.instagram.com/p/x', area: '연남', inout: 'in', createdAt: 2 },
  { id: 'c', text: '한강 피크닉', area: '성수', inout: 'out', createdAt: 3 },
  { id: 'd', text: '지운 것', area: '을지로', createdAt: 4, deletedAt: 5 },
  { id: 'e', text: '그냥 산책', createdAt: 5 },
];
const visits = [
  { id: 'v1', itemId: 'c', date: '2026-10-19', createdAt: 1 },
  { id: 'v2', itemId: 'c', date: '2026-12-06', createdAt: 2, photoId: 'p2' },
  { id: 'v3', itemId: 'a', date: '2026-12-01', createdAt: 3, deletedAt: 4 },
];
const ratings = { u1: { v2: { stars: 5, again: true } }, u2: { v1: { stars: 3 } } };
const items = attach(raw, visits, ratings);

// Wish and Done split the visible items with nothing lost or doubled.
const wish = filterItems(items, { tab: 'wish' }), done = filterItems(items, { tab: 'done' });
const c = counts(items);
assert.equal(wish.length, c.wish);
assert.equal(done.length, c.done);
assert.equal(wish.length + done.length, items.filter((i) => !i.deletedAt).length);
assert.ok(![...wish, ...done].some((i) => i.deletedAt));
assert.deepEqual(new Set([...wish, ...done].map((i) => i.id)).size, wish.length + done.length);

// Newest first; every filter narrows to a subset whose fields match.
assert.deepEqual(wish.map((i) => i.id), ['e', 'b', 'a']);
const f = filterItems(items, { tab: 'wish', area: '성수', inout: 'in' });
assert.ok(f.every((i) => i.area === '성수' && i.inout === 'in'));
assert.ok(f.every((i) => wish.includes(i)));

// Areas come only from visible items, most used first.
assert.deepEqual(areasOf(items), ['성수', '연남']);

// Visits: newest first, deleted ones ignored, cover = newest photo, again from the latest visit.
const c2 = items.find((i) => i.id === 'c');
assert.deepEqual(c2.visits.map((v) => v.id), ['v2', 'v1']);
assert.equal(c2.cover, 'p2');
assert.equal(c2.again, true);
assert.equal(items.find((i) => i.id === 'a').visits.length, 0); // deleted visit → still Wish
assert.deepEqual(done.map((i) => i.id), ['c']);
assert.deepEqual(filterItems(items, { tab: 'done', again: true }).map((i) => i.id), ['c']);
assert.deepEqual(filterItems(attach(raw, visits, {}), { tab: 'done', again: true }), []);

assert.equal(ga('보리'), '보리가'); assert.equal(ga('지민'), '지민이'); assert.equal(ga('Bo'), 'Bo가');
assert.equal(dayLabel('2026-12-06'), '12월 6일 일');
assert.equal(dayLabel('2026-12-05'), '12월 5일 토');
assert.equal(today(new Date(2026, 0, 2, 23, 59)), '2026-01-02');
const us = [{ id: 'u2', nickname: '보리', joinedAt: 2 }, { id: 'u1', nickname: '호두', joinedAt: 1 }];
assert.equal(ratingLine(us, ratings, 'v2'), '호두 ★5 · 보리 아직');
assert.equal(newRating({ stars: 0, note: ' ', again: false }), null);
assert.deepEqual(newRating({ stars: '4', note: ' 면이 좋음 ', again: false }), { again: false, stars: 4, note: '면이 좋음' });
assert.deepEqual(newRating({ stars: 9, again: true }), { again: true });

assert.equal(title(items[1]), 'https://www.instagram.com/p/x'); // no url field yet → shows the line
assert.equal(title({ url: 'https://www.instagram.com/p/x' }), '인스타그램 게시물');
assert.equal(title({ url: 'https://example.com/a', name: '연남 파스타집' }), '연남 파스타집');
assert.equal(meta(raw[0]), '성수 · 실내');
assert.equal(meta(raw[4]), '');

assert.equal(newItem({ text: '   ' }, 'u1', 9), null);
const n = newItem({ text: ' https://www.instagram.com/p/y ', name: ' LP 카페 ', area: '', inout: 'x' }, 'u1', 9);
assert.deepEqual(n, { text: 'https://www.instagram.com/p/y', url: 'https://www.instagram.com/p/y', name: 'LP 카페', addedBy: 'u1', createdAt: 9 });
assert.ok(!isLink('http://insecure.example'));
assert.ok(!isLink('javascript:alert(1)'));

const users = [{ id: 'b', joinedAt: 2 }, { id: 'a', joinedAt: 1 }];
assert.deepEqual(personColor(users, 'a'), PEOPLE_COLORS[0]);
assert.deepEqual(personColor(users, 'b'), PEOPLE_COLORS[1]);

// Capture fills only empty fields; known areas pick the chip, new ones open the new-area box.
const A = ['성수', '연남'];
assert.deepEqual(applyCapture({ name: 'LP 카페', area: '연남', inout: 'in' }, A, { what: '' }), { what: 'LP 카페', area: '연남', inout: 'in' });
assert.deepEqual(applyCapture({ name: 'LP 카페', area: '망원', inout: 'x' }, A, { what: 'https://www.instagram.com/p/z' }), { iname: 'LP 카페', newArea: true, newAreaText: '망원' });
assert.deepEqual(applyCapture({ name: 'LP 카페', area: '연남', inout: 'out' }, A, { what: '내가 쓴 것', area: '성수', inout: 'in' }), {});
assert.deepEqual(applyCapture(null, A, { what: '' }), {});
assert.deepEqual(applyCapture({ name: 7, area: '  ' }, A, { what: '' }), {});
assert.ok(capturePrompt(A).includes('성수, 연남'));

// Map: every name resolves to one 구 or to nothing; the real Seoul file is what the page loads.
const geo = JSON.parse(readFileSync(new URL('./public/seoul.geojson', import.meta.url)));
const dongs = geo.dongs;
assert.equal(new Set(dongs.map((d) => d.g)).size, geo.features.length);
for (const [a, g] of [['성수', '성동구'], ['연남', '마포구'], ['을지로', '중구'], ['한남', '용산구'], ['망원', '마포구'], ['홍대', '마포구'], ['가로수길', '강남구'], ['연남동', '마포구'], ['강남', '강남구'], ['송파구', '송파구']])
  assert.equal(areaPlace(a, dongs)?.g, g, a);
assert.equal(areaPlace('신사', dongs), null);   // 은평·관악·강남 — ambiguous, never a guess
assert.equal(areaPlace('제주', dongs), null);
assert.equal(areaPlace('한', dongs), null);
const its = [{ id: 1, area: '성수' }, { id: 2, area: '성수' }, { id: 3, area: '신사' }, { id: 4 }, { id: 5, area: '연남' }];
const mp = mapPins(its, dongs);
assert.equal(mp.pins.reduce((n, p) => n + p.list.length, 0) + its.filter((i) => !i.area).length + its.filter((i) => i.area === '신사').length, its.length);
assert.deepEqual(mp.unknown, ['신사']);
assert.equal(mp.pins.find((p) => p.area === '성수').list.length, 2);

// Kind (음식/활동) is its own axis beside 실내/실외.
assert.equal(newItem({ text: 'a', kind: 'food' }, 'u', 1).kind, 'food');
assert.equal(newItem({ text: 'a', kind: 'x' }, 'u', 1).kind, undefined);
assert.equal(meta({ area: '홍대', kind: 'food', inout: 'in' }), '홍대 · 음식 · 실내');
const K = [{ id: 'k1', text: 'a', kind: 'food', visits: [] }, { id: 'k2', text: 'b', kind: 'act', visits: [] }, { id: 'k3', text: 'c', visits: [] }];
assert.deepEqual(filterItems(K, { tab: 'wish', kind: 'act' }).map((x) => x.id), ['k2']);
assert.equal(filterItems(K, { tab: 'wish' }).length, K.length);
assert.equal(applyCapture({ kind: 'act' }, [], { what: 'x' }).kind, 'act');
assert.equal(applyCapture({ kind: 'act' }, [], { what: 'x', kind: 'food' }).kind, undefined);

// Delete = hide for KEEP_DAYS, then purge; a purged item takes every visit of it along.
const D = 86400000, NOW = 100 * D;
assert.equal(daysLeft(NOW, NOW), KEEP_DAYS);
assert.equal(daysLeft(NOW - (KEEP_DAYS - 0.5) * D, NOW), 1);
assert.equal(daysLeft(NOW - 40 * D, NOW), 0);
const TI = [{ id: 'a' }, { id: 'b', deletedAt: NOW - 31 * D }, { id: 'c', deletedAt: NOW - D }, { id: 'd', deletedAt: null }];
const TV = [{ id: 'v1', itemId: 'a', deletedAt: NOW - 2 * D, photoId: 'p1' }, { id: 'v2', itemId: 'b', photoId: 'p2' }, { id: 'v3', itemId: 'a' }, { id: 'v4', itemId: 'a', deletedAt: NOW - 30 * D }, { id: 'v5', itemId: 'c', deletedAt: NOW - D }];
assert.deepEqual(trashList(TI, TV).map((t) => t.id), ['c', 'v1', 'v4', 'b']);   // v5 hides with its item c
const pt = purgeTargets(TI, TV, NOW);
assert.deepEqual(pt.items, ['b']);
assert.deepEqual(pt.visits, [{ id: 'v2', photoId: 'p2' }, { id: 'v4', photoId: null }]);
assert.ok(!pt.visits.some((v) => v.id === 'v3' || v.id === 'v1'));
assert.ok(visible(TI).some((x) => x.id === 'd'));   // restored = deletedAt null

// 해외: a country name (or a common nickname) finds its country; a Seoul 동네 never does.
const world = JSON.parse(readFileSync(new URL('./public/world.geojson', import.meta.url))).features.map((f) => f.properties);
const WN = world.map((c) => c.k);
for (const [a, k] of [['베트남', '베트남'], ['대만', '중화민국'], ['호주', '오스트레일리아'], ['싱가포르', '싱가포르'], ['홍콩', '홍콩'], ['괌', '괌'], ['사이판', '북마리아나 제도'], [' 일본 ', '일본']])
  assert.equal(countryOf(a, WN), k, a);
for (const a of ['연남', '성수', '홍대', '대한민국', '', '푸꾸옥']) assert.equal(countryOf(a, WN), null, a);
const cp = countryPins([{ id: 1, area: '베트남' }, { id: 2, area: '베트남' }, { id: 3, area: '연남' }, { id: 4, area: '대만' }], world);
assert.deepEqual(cp.map((p) => [p.k, p.list.length]), [['베트남', 2], ['중화민국', 1]]);

// Album: months newest first, every live visit exactly once, year only where it changes.
const AI = [{ id: 'a', text: 'A' }, { id: 'b', text: 'B', deletedAt: 5 }, { id: 'c', text: 'C' }];
const AV = [
  { id: 'v1', itemId: 'a', date: '2026-12-12', photoId: 'p' }, { id: 'v2', itemId: 'c', date: '2026-12-01' },
  { id: 'v3', itemId: 'a', date: '2026-11-03' }, { id: 'v4', itemId: 'b', date: '2026-11-04' },
  { id: 'v5', itemId: 'c', date: '2026-11-05', deletedAt: 9 }, { id: 'v6', itemId: 'c', date: '2025-12-24' },
];
const am = albumMonths(AI, AV);
assert.deepEqual(am.map((g) => g.label), ['2026년 12월', '11월', '2025년 12월']);
assert.deepEqual(am.flatMap((g) => g.tiles.map((t) => t.visitId)), ['v1', 'v2', 'v3', 'v6']);
assert.equal(am.reduce((n, g) => n + g.n, 0), AV.filter((v) => !v.deletedAt && v.itemId !== 'b').length);
assert.equal(am[0].tiles[0].title, 'A');
assert.deepEqual(albumMonths([], []), []);

console.log('ok');
