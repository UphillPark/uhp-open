/* siteplan.js — 배치도 편집 엔진 (D-739–D-743, MEETING-2026-12-12-SITEPLAN.md §6-1 P1–P5, W-ECO)
   P1 독립 주석 레이어 (doc.P.sp.anno) · 카탈로그 '배치 기호' 서브탭 · 속성 탭 수정 · 두 탭 공유 = ENT (보행 ×2 · 차량)
   P2 나무 · 가로등 손 편집 (doc.P.land.ed = {pin, del, add}) — 3D는 같은 LAND라 따라감
   P3 배치 시트 = 배치도 A-001 · 지침도 A-002 한 엔진 두 탭 (같은 프레임 대지 ± 12m), 지침도 = 외부 웹 district-guide.html 그리기 규칙 (LAYER_SPEC) 편입, 엔진 최소판 대체
   P4 그림자 (날짜 · 시각 · 투명도, 기본 동지 12시 · 30%)
   P5 포장 영역 (다각형 + 재료 4종)
   목소리: 구조 · 결정 = mine (D-738), 기호 모양 · 크기 · 색 · 씨앗 자리 · 그림자 계산 · 포장 해치 = ai-draft. 주석은 건축 요소와 연동 · 검사 없음 (mine). */
var SP = { tool: null, drag: null, pave: null };
const SP_K = {
  ent: { ko: '보행 주출입 △', both: 1 }, car: { ko: '차량 진·출입 ⇄', both: 1 }, sub: { ko: '부출입 ▲' }, carin: { ko: '차량 진입 →' }, walk: { ko: '보행 동선 ⇢' },
  lv: { ko: '레벨점 ▽' }, ramp: { ko: '경사로 ↗' }, text: { ko: '문구' }, cross: { ko: '횡단보도' }, bus: { ko: '버스정류장' },
  lvl: { ko: 'GL · 1FL 문구' }, scale: { ko: '동 규모 문구' }, road: { ko: '도로폭 문구' }
};
const SP_CAT = ['ent', 'car', 'sub', 'carin', 'walk', 'lv', 'ramp', 'text', 'cross', 'bus'];
const SP_PAVE = { deck: { ko: '데크', c: [196, 160, 112] }, grass: { ko: '잔디', c: [150, 190, 130] }, block: { ko: '보도블록', c: [190, 190, 185] }, gravel: { ko: '자갈', c: [210, 200, 180] } };
/* 외부 웹 district-guide.html LAYER_SPEC에서 지침도가 쓰는 것만 (색 · 흑백 · 선 굵기 1/100mm · 선 종류) */
const SP_LS = {
  'G-ZONE-RES': { rgb: [243, 240, 220], bw: [244, 244, 244], fill: 1, label: '주거지역' }, 'G-ZONE-SEMI': { rgb: [236, 221, 194], bw: [228, 228, 228], fill: 1, label: '준주거지역' },
  'G-ZONE-SITE': { rgb: [229, 206, 168], bw: [214, 214, 214], fill: 1, label: '대상지 (준주거)' }, 'G-ZONE-COM': { rgb: [235, 212, 210], bw: [204, 204, 204], fill: 1, label: '상업지역' },
  'G-ZONE-PARK': { rgb: [214, 228, 212], bw: [235, 235, 235], fill: 1, label: '공원 · 녹지' },
  'G-BLDG-EXIST': { lw: 5, rgb: [203, 213, 225], bw: [203, 213, 225], label: '주변 건물' }, 'G-ROAD': { lw: 9, rgb: [148, 163, 184], bw: [148, 163, 184], label: '도로 · 보도' },
  'G-DISTRICT': { lw: 13, rgb: [71, 85, 105], bw: [71, 85, 105], lt: 'CENTER', label: '지구단위계획구역계' },
  'G-BLDG-LINE': { lw: 18, rgb: [45, 104, 168], bw: [51, 65, 85], lt: 'DASHED', label: '건축선' }, 'G-LIMIT-LINE': { lw: 18, rgb: [124, 74, 154], bw: [71, 85, 105], lt: 'DASHDOT', label: '건축한계선' },
  'G-SITE-BOUNDARY': { lw: 50, rgb: [185, 28, 28], bw: [15, 23, 42], lt: 'PHANTOM', label: '대상지 경계' }, 'G-NO-CAR': { lw: 25, rgb: [185, 28, 28], bw: [15, 23, 42], label: '차량출입불허구간' },
  'G-PED-ARROW': { lw: 25, rgb: [194, 46, 46], bw: [15, 23, 42], label: '보행 주출입구' }, 'G-CAR-ARROW': { lw: 25, rgb: [29, 98, 176], bw: [30, 41, 59], label: '지하주차장 진·출입' }
};
const SP_DASH = { DASHED: [3.0, 1.6], CENTER: [6.0, 1.5, 1.5, 1.5], DASHDOT: [4.2, 1.4, 0.7, 1.4], PHANTOM: [7.0, 1.4, 1.1, 1.4, 1.1, 1.4] };

function spP() {
  if (!doc.P.sp) doc.P.sp = {};
  const o = doc.P.sp;
  if (!Array.isArray(o.anno)) o.anno = [];
  if (!Array.isArray(o.pave)) o.pave = [];
  if (!o.sd) o.sd = {};
  o.sh = Object.assign({ on: true, m: 12, d: 22, h: 12, a: 30 }, o.sh || {});
  o.g = Object.assign({ maxf: '7F', lot: '준주거 · 1획지', use: '1–2F 근린생활시설 / 3F+ 공동주택', area: '약 3,916 ㎡' }, o.g || {});
  if (o.lim == null) o.lim = true;
  if (!o.tone) o.tone = 'color';
  if (o.ctx == null) o.ctx = true;
  return o;
}
function spEd() { const L = landP(); if (!L.ed) L.ed = {}; const E = L.ed; E.pin = E.pin || {}; E.del = E.del || {}; E.add = E.add || []; return E; }
function spId(k) { return k + Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 1e3); }
function spLocked() { if (typeof w9IsLocked === 'function' && w9IsLocked(8)) { log('7단계 조경 · 외부가 🔒 잠겨 있어 배치도 편집이 막혀 있습니다.', 'warn'); try { w9FlashLock(8) } catch (e) { } return true } return false }
function spCommit(lb, fn, land) { if (spLocked()) return false; const b = snapDoc(); fn(); pushUndo(b, '배치도: ' + lb); save(); if (land) { try { landNow(true) } catch (e) { console.error(e) } } draw(); try { if (W9P && W9P.tab === 'props') renderProps() } catch (e) { } return true }

/* ---------- P1 씨앗: 자동값을 한 번만 주석 개체로 (그 뒤엔 독립) ---------- */
function spSeed() {
  if (!G || !G.closed || !G.outer) return; const o = spP(); let D = null; try { D = w16SiteData() } catch (e) { } if (!D) return;
  const S = sitePoly, n = S.length, sg = polyArea(S) > 0 ? 1 : -1, E = typeof glEdges === 'function' ? glEdges() : { e3: 0, e1: 4000 }, gl = z => (z >= 0 ? '+' : '−') + (Math.abs(z) / 1000).toFixed(1);
  if (!o.sd.ent && n >= 4) {
    [[0, E.e3], [2, E.e1]].forEach(([i, z]) => {
      const a = S[i], b = S[(i + 1) % n], u = unit(sub(b, a)), inn = mul(left(u), sg); let p = add(mul(add(a, b), .5), mul(inn, 1500));
      if (D.ent && ptSeg(D.ent.p, a, b).d < 15000) p = D.ent.p;
      o.anno.push({ id: spId('e'), k: 'ent', x: p.x, y: p.y, rot: Math.atan2(inn.y, inn.x) * 180 / Math.PI, txt: `ENT (GL${gl(z)})` });
    }); o.sd.ent = 1;
  }
  if (!o.sd.car && D.ramp) { const u = D.ramp.ax; o.anno.push({ id: spId('c'), k: 'car', x: D.ramp.p.x, y: D.ramp.p.y, rot: Math.atan2(u.y, u.x) * 180 / Math.PI }); o.sd.car = 1 }
  if (!o.sd.txt) {
    const c = centroid(G.outer); o.anno.push({ id: spId('t'), k: 'scale', x: c.x, y: c.y + 1500, auto: 'scale' }, { id: spId('t'), k: 'lvl', x: c.x, y: c.y - 1500, auto: 'lvl' });
    D.roads.forEach(r => { const m = add(add(r.E.a, mul(sub(r.E.b, r.E.a), .5)), mul(r.E.out, r.B * 500)); o.anno.push({ id: spId('t'), k: 'road', x: m.x, y: m.y, auto: 'road:' + r.i }) }); o.sd.txt = 1;
  }
}
function spAuto(a) {
  let D = null; try { D = w16SiteData() } catch (e) { } if (!D || !a.auto) return '';
  if (a.auto === 'scale') return D.scale;
  if (a.auto === 'lvl') return `1FL = GL${D.z1 - D.gl >= 0 ? '+' : ''}${fmt((D.z1 - D.gl) / 1000, 2)} · GL ${fmt(D.gl / 1000, 2)}`;
  if (a.auto.startsWith('road:')) { const r = D.roads.find(x => x.i === +a.auto.slice(5)); return r ? `B=${r.B.toFixed(1)}m 도로` : '' }
  return '';
}
function spText(a) { if (a.txt != null && a.txt !== '') return a.txt; if (a.auto) return spAuto(a); return { sub: '부출입', carin: '차량 진입', walk: '', lv: '+0.15', ramp: 'UP', text: '문구', bus: 'BUS', ent: 'ENT', car: '주차장 진·출입' }[a.k] || '' }
function spOn(a, tab) { return SP_K[a.k] && SP_K[a.k].both ? true : (a.tab || 'site') === tab }

/* ---------- 그리기: 주석 ---------- */
function spDrawAnno(P, v, tab) {
  const o = spP(), ink = col('--ink'), bw = o.tone === 'bw', sc = v.s;
  const C = (lay, d) => tab === 'guide' ? spRgb(lay) : (d || ink);
  o.anno.filter(a => spOn(a, tab)).forEach(a => {
    const s = P(a), r = (a.rot || 0) * Math.PI / 180, ux = Math.cos(r), uy = -Math.sin(r), sz = a.sz || 10, t = spText(a);
    const at = (f, l) => ({ x: s.x + ux * f - uy * l, y: s.y + uy * f + ux * l });   /* 화면: f = 방향 앞, l = 왼쪽 (px) */
    const wpx = mm => mm * sc;
    const tx = (txt, p, w, c) => { if (!txt) return; ctx.save(); ctx.font = `${w || 500} ${sz}px IBM Plex Sans KR, sans-serif`; ctx.fillStyle = c || ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, p.x, p.y); ctx.restore() };
    const arrow = (A, B, c, lw, dash) => { ctx.save(); ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = lw || 1.1; if (dash) ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); ctx.setLineDash([]); const g = Math.atan2(B.y - A.y, B.x - A.x); ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(B.x - 8 * Math.cos(g - .4), B.y - 8 * Math.sin(g - .4)); ctx.lineTo(B.x - 8 * Math.cos(g + .4), B.y - 8 * Math.sin(g + .4)); ctx.closePath(); ctx.fill(); ctx.restore() };
    xLayer(tab === 'guide' ? (a.k === 'car' ? 'G-CAR-ARROW' : a.k === 'ent' ? 'G-PED-ARROW' : 'G-ANNO-MAIN') : 'A-ANNO-SYM');
    if (a.k === 'ent' || a.k === 'sub') {
      const c = a.k === 'ent' ? C('G-PED-ARROW') : ink, p1 = at(9, 0), p2 = at(-5, 6), p3 = at(-5, -6); ctx.save(); ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.closePath();
      if (a.k === 'ent') { ctx.fillStyle = c; ctx.fill() } else { ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.stroke() } ctx.restore(); tx(t, at(-17, 0), 700, c);
    } else if (a.k === 'car') {
      const c = C('G-CAR-ARROW'), L = Math.max(18, wpx(5500)), o1 = 0.5 * Math.max(6, wpx(2400));
      arrow(at(-L * .7, o1), at(L * .3, o1), c); arrow(at(L * .3, -o1), at(-L * .7, -o1), c); tx(t, at(-L * .7 - 18, 0), 600, c);
    } else if (a.k === 'carin' || a.k === 'walk' || a.k === 'ramp') {
      const L = Math.max(20, wpx(a.k === 'walk' ? 8000 : a.k === 'ramp' ? 5000 : 6000)); arrow(at(-L / 2, 0), at(L / 2, 0), ink, a.k === 'walk' ? .9 : 1.2, a.k === 'walk' ? [5, 3] : null); tx(t, at(0, 10), 600);
    } else if (a.k === 'lv') {
      ctx.save(); ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - 5, s.y - 8); ctx.lineTo(s.x + 5, s.y - 8); ctx.closePath(); ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); tx(t, { x: s.x, y: s.y - 16 }, 600);
    } else if (a.k === 'cross') {
      const L = wpx(4000), w = Math.max(1.5, wpx(500)), g = Math.max(3, wpx(1000)); ctx.save(); ctx.fillStyle = rgbaOf(ink, .55);
      for (let j = -3; j <= 3; j++) { const c0 = at(-L / 2, j * g), c1 = at(L / 2, j * g); ctx.beginPath(); ctx.lineWidth = w; ctx.strokeStyle = rgbaOf(ink, .55); ctx.moveTo(c0.x, c0.y); ctx.lineTo(c1.x, c1.y); ctx.stroke() } ctx.restore();
    } else if (a.k === 'bus') {
      const q = [at(-wpx(1500), -wpx(750)), at(wpx(1500), -wpx(750)), at(wpx(1500), wpx(750)), at(-wpx(1500), wpx(750))]; ctx.save(); ctx.beginPath(); q.forEach((p, j) => j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); tx(t, s, 700);
    } else tx(t, s, a.k === 'scale' ? 700 : 500, a.k === 'text' ? ink : undefined);
    if (a.txt != null && a.txt !== '' && a.auto && a.txt !== spAuto(a)) { ctx.save(); ctx.fillStyle = col('--warn') || '#c80'; ctx.font = '600 8px IBM Plex Sans KR, sans-serif'; ctx.fillText('✎', s.x + 8, s.y - 8); ctx.restore() }   /* 손 문구 ≠ 자동값 */
    if (sel && sel.type === 'spa' && sel.id === a.id && !XR) { ctx.save(); ctx.strokeStyle = col('--accent'); ctx.setLineDash([3, 2]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(s.x, s.y, 14, 0, 7); ctx.stroke(); ctx.restore() }
  });
}
function spRgb(lay, a) { const L = SP_LS[lay]; if (!L) return col('--ink'); const c = spP().tone === 'bw' ? (L.bw || L.rgb) : L.rgb; return `rgba(${c[0]},${c[1]},${c[2]},${a == null ? 1 : a})` }

/* 스케일 바 (대지 왼쪽 아래, 세계 좌표 = 시트에도 같이) */
function spScaleBar(P) {
  xLayer('A-TITLE-SB'); const xs = sitePoly.map(p => p.x), ys = sitePoly.map(p => p.y), o = { x: Math.min(...xs), y: Math.min(...ys) - 7000 }, ink = col('--ink');
  ctx.save(); ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.font = '500 9px IBM Plex Sans KR, sans-serif'; ctx.fillStyle = ink; ctx.textAlign = 'center';
  [0, 5, 10, 20].forEach((m, j, A) => { const p = P({ x: o.x + m * 1000, y: o.y }); if (j < A.length - 1) { const q = P({ x: o.x + A[j + 1] * 1000, y: o.y }), h = 4; if (j % 2 === 0) ctx.fillRect(p.x, p.y - h, q.x - p.x, h); else ctx.strokeRect(p.x, p.y - h, q.x - p.x, h) } ctx.fillText(m + (j === A.length - 1 ? 'm' : ''), p.x, p.y + 11) });
  const q = P({ x: o.x + 26000, y: o.y }); ctx.textAlign = 'left'; ctx.font = '700 10px IBM Plex Sans KR, sans-serif'; ctx.fillText('S = 1/500', q.x, q.y); ctx.restore();
}

/* 배치도 주석 (drawSite에서 w16SiteAnno 대신): 치수 = 자동 그대로, 나머지 = 독립 주석 + 한계선 얇은 점선 + 스케일 바 */
function spSiteAnno(P, v) {
  spSeed(); const o = spP(), ink = col('--ink'); let D = null; try { D = w16SiteData() } catch (e) { }
  if (o.lim) { xLayer('G-건축한계선'); ctx.save(); ctx.strokeStyle = rgbaOf(ink, .55); ctx.lineWidth = .5; ctx.setLineDash([4, 3]); const pl = Q => { ctx.beginPath(); Q.forEach((p, j) => { const s = P(p); j ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y) }); ctx.stroke() };
    (CTX.setback || []).forEach(q => pl(q.p)); try { w16GuideData().lim.forEach(l => pl([l.a, l.b])) } catch (e) { } ctx.restore() }
  if (D) { xLayer('A-ANNO-DIM'); D.set.forEach(s => { const A = P(s.f), B = P(s.q); ctx.save(); ctx.strokeStyle = ink; ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); ctx.font = '500 9px IBM Plex Sans KR, sans-serif'; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.fillText(fmt(s.d / 1000, 2), (A.x + B.x) / 2, (A.y + B.y) / 2 - 7); ctx.restore() }) }
  spDrawAnno(P, v, 'site'); spScaleBar(P);
}

/* ---------- P4 그림자 ---------- */
function spSun(m, d, h) {
  const lat = 37.88 * Math.PI / 180, N = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][(m - 1) % 12] + d, dec = 23.45 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + N) / 365), H = 15 * (h - 12) * Math.PI / 180;
  const sa = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H), alt = Math.asin(sa);
  let ca = (Math.sin(dec) - sa * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat)); ca = Math.max(-1, Math.min(1, ca)); let az = Math.acos(ca); if (H > 0) az = 2 * Math.PI - az;
  return { alt, az };   /* az = 북에서 시계 방향 */
}
function spShadowVec() {
  const o = spP().sh; if (!o.on || !(o.a > 0)) return null; const S = spSun(+o.m, +o.d, +o.h); if (S.alt < 2 * Math.PI / 180) return null;
  let top = null, z1 = 0; try { top = W8.scene().top; z1 = floorList(doc.P).list[0].z } catch (e) { } if (top == null) return null;
  const Hh = top - z1, L = Hh / Math.tan(S.alt), th = NORTH * Math.PI / 180 + S.az;
  return { x: -Math.sin(th) * L, y: -Math.cos(th) * L, H: Hh, alt: S.alt };
}
function spShadowQuads() {
  const v = spShadowVec(); if (!v || !G || !G.outer) return [];
  const Q = []; [G.outer, G.inner].filter(R => R && R.length > 2).forEach(R => R.forEach((a, i) => { const b = R[(i + 1) % R.length]; let q = [a, b, add(b, v), add(a, v)]; if (polyArea(q) < 0) q = q.reverse(); Q.push(q) }));
  if (polyArea(G.outer) > 0) Q.push(G.outer); else Q.push([...G.outer].reverse());
  return Q;
}
function spShadow(P) {
  const Q = spShadowQuads(); if (!Q.length) return; xLayer('A-SHADOW'); ctx.save(); ctx.beginPath();
  Q.forEach(q => { q.forEach((p, j) => { const s = P(p); j ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y) }); ctx.closePath() });
  ctx.fillStyle = `rgba(40,40,48,${Math.max(0, Math.min(1, spP().sh.a / 100))})`; ctx.fill('nonzero'); ctx.restore();
}

/* ---------- P5 포장 영역 ---------- */
function spDrawPave(P) {
  const o = spP(), ink = col('--ink'); o.pave.forEach(pv => {
    const M = SP_PAVE[pv.m] || SP_PAVE.block; xLayer('L-PAVE-' + (pv.m || 'block').toUpperCase()); ctx.save(); ctx.beginPath(); pv.p.forEach((p, j) => { const s = P(p); j ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y) }); ctx.closePath();
    ctx.fillStyle = `rgba(${M.c[0]},${M.c[1]},${M.c[2]},.45)`; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = .6; ctx.stroke(); ctx.clip();
    const xs = pv.p.map(p => P(p).x), ys = pv.p.map(p => P(p).y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), st = pv.m === 'deck' ? 4 : pv.m === 'block' ? 6 : 9;
    ctx.strokeStyle = rgbaOf(ink, .3); ctx.lineWidth = .4; ctx.beginPath();
    if (pv.m === 'deck') for (let y = y0; y < y1; y += st) { ctx.moveTo(x0, y); ctx.lineTo(x1, y) }
    else if (pv.m === 'block') { for (let y = y0; y < y1; y += st) { ctx.moveTo(x0, y); ctx.lineTo(x1, y) } for (let x = x0; x < x1; x += st * 2) { ctx.moveTo(x, y0); ctx.lineTo(x, y1) } }
    else if (pv.m === 'grass') for (let y = y0; y < y1; y += st) for (let x = x0 + ((y / st) % 2) * st / 2; x < x1; x += st) { ctx.moveTo(x, y); ctx.lineTo(x + 1.5, y - 3) }
    else for (let y = y0; y < y1; y += st) for (let x = x0 + ((y / st) % 2) * st / 2; x < x1; x += st) { ctx.moveTo(x + 1.2, y); ctx.arc(x, y, 1.2, 0, 7) }
    ctx.stroke(); ctx.restore();
    if (sel && sel.type === 'spv' && sel.id === pv.id && !XR) { ctx.save(); ctx.strokeStyle = col('--accent'); ctx.setLineDash([3, 2]); ctx.lineWidth = 1.4; ctx.beginPath(); pv.p.forEach((p, j) => { const s = P(p); j ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y) }); ctx.closePath(); ctx.stroke(); ctx.restore() }
  });
  if (SP.pave && SP.pave.pts.length && !XR) { ctx.save(); ctx.strokeStyle = col('--accent'); ctx.setLineDash([4, 3]); ctx.beginPath(); SP.pave.pts.forEach((p, j) => { const s = P(p); j ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y) }); ctx.stroke(); SP.pave.pts.forEach(p => { const s = P(p); ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, 7); ctx.stroke() }); ctx.restore() }
}

/* ---------- P2 나무 · 가로등 손 편집 (landNow 뒤에 덧씌움) ---------- */
function spLandEd(L) {
  if (!L || L._ed) return L; L._ed = 1; const E = spEd(), P = landP(); let ns = 0, nc = 0;
  L.trees.forEach(t => { t.id = t.side === 'street' ? 's' + (ns++) : 'c' + (nc++) });
  L.trees = L.trees.filter(t => !E.del[t.id]);
  L.trees.forEach(t => { const q = E.pin[t.id]; if (q) { const dx = q.x - t.p.x, dy = q.y - t.p.y; t.p = { x: q.x, y: q.y }; t.c = { x: t.c.x + dx, y: t.c.y + dy }; t.z = landGL(t.p); t.pin = 1 } });
  E.add.forEach((a, i) => { const t = landTree(a.sp, a.H, P.depth3d, 7001 + i); L.trees.push({ id: a.id, p: { x: a.x, y: a.y }, side: 'user', sp: a.sp, H: a.H, R: t.R, c: { x: a.x + t.c.x, y: a.y + t.c.y }, z: landGL(a), g: t }) });
  L.lamps.forEach((l, i) => { l.id = 'l' + i }); L.lamps = L.lamps.filter(l => !E.del[l.id]);
  L.lamps.forEach(l => { const q = E.pin[l.id]; if (q) { l.p = { x: q.x, y: q.y }; l.z = landGL(l.p); l.pin = 1 } });
  (E.addL || []).forEach(a => { const D = P.lamp; L.lamps.push({ id: a.id, p: { x: a.x, y: a.y }, dir: { x: Math.cos(a.rot || 0), y: Math.sin(a.rot || 0) }, kind: 'user', H: D.H, L: D.L, d: D.d, arm: D.arm, z: landGL(a) }) });
  L.nS = L.trees.filter(t => t.side === 'street').length; L.nC = L.trees.filter(t => t.side === 'court').length; L.nU = L.trees.filter(t => t.side === 'user').length; L.nL = L.lamps.length; L.segs = L.trees.reduce((a, t) => a + t.g.n, 0);
  return L;
}

/* ---------- P3 지침도 A-002 (엔진 최소판 대체 · 외부 웹 그리기 규칙 편입) ---------- */
function spFit(i, key) {
  const v = VW.ve[i]; if (v.fit && v.fit !== W + 'x' + H + '|' + VW.key[i]) v.s = 0;
  if (!(v.s > 0)) { const xs = sitePoly.map(p => p.x), ys = sitePoly.map(p => p.y); w8Fit(i, Math.min(...xs) - 12000, Math.min(...ys) - 12000, Math.max(...xs) + 12000, Math.max(...ys) + 12000) } return v;
}
function w16DrawGuide(i) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = col('--canvas'); ctx.fillRect(0, 0, W, H); xLayer('0'); if (!G || !G.closed) return w8Msg('중심선을 닫으면 지구단위계획지침도가 보입니다.');
  spSeed(); const o = spP(), v = spFit(i), sc = v.s, P = p => ({ x: w8X(v, p.x), y: w8Y(v, p.y) }), used = new Set();
  const path = (Q, close) => { ctx.beginPath(); Q.forEach((p, j) => { const s = P(p); j ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y) }); if (close) ctx.closePath() };
  const stroke = (lay, Q, close) => { const L = SP_LS[lay]; xLayer(lay); used.add(lay); path(Q, close); ctx.save(); ctx.strokeStyle = spRgb(lay); ctx.lineWidth = Math.max(.5, (L.lw || 9) / 100 * 500 * sc * .6); if (L.lt) ctx.setLineDash(SP_DASH[L.lt].map(x => Math.max(1, x * 500 * sc))); ctx.stroke(); ctx.restore() };
  const fill = (lay, Q) => { xLayer(lay); used.add(lay); path(Q, true); ctx.fillStyle = spRgb(lay); ctx.fill() };
  (CTX.zoning_res || []).forEach(q => fill('G-ZONE-RES', q.p)); (CTX.zoning_comm || []).forEach(q => fill('G-ZONE-COM', q.p)); (CTX.zoning_semi || []).forEach(q => fill('G-ZONE-SEMI', q.p)); (CTX.green || []).forEach(q => fill('G-ZONE-PARK', q.p));
  fill('G-ZONE-SITE', sitePoly);
  if (o.ctx) BLDG.forEach(b => { xLayer('G-BLDG-EXIST'); used.add('G-BLDG-EXIST'); path(b.p, true); ctx.fillStyle = spRgb('G-BLDG-EXIST', .35); ctx.fill(); ctx.strokeStyle = spRgb('G-BLDG-EXIST'); ctx.lineWidth = .5; ctx.stroke() });
  ['road', 'subroad', 'sidewalk'].forEach(k => (CTX[k] || []).forEach(q => stroke('G-ROAD', q.p, q.c)));
  (CTX.boundary || []).forEach(q => stroke('G-DISTRICT', q.p, true));
  (CTX.bldg_line || []).forEach(q => stroke('G-BLDG-LINE', q.p, q.c));
  (CTX.setback || []).forEach(q => stroke('G-LIMIT-LINE', q.p, q.c));
  let D = null; try { D = w16GuideData() } catch (e) { }
  if (D) {
    D.lim.forEach(l => { stroke('G-LIMIT-LINE', [l.a, l.b]); const m = mul(add(l.e[0], l.e[1]), .5), u = unit(sub(l.e[1], l.e[0])), q = add(m, mul(mul(left(u), polyArea(sitePoly) > 0 ? 1 : -1), l.d)), s = P(mul(add(m, q), .5)); ctx.save(); ctx.font = '500 9px IBM Plex Sans KR, sans-serif'; ctx.fillStyle = spRgb('G-LIMIT-LINE'); ctx.fillText(fmt(l.d / 1000, 2) + 'm', s.x + 6, s.y); ctx.restore() });
    D.noCar.forEach(e => { const a = add(e.a, mul(e.out, 800)), b = add(e.b, mul(e.out, 800)), L = dist(a, b), u = unit(sub(b, a)), nn = left(u); stroke('G-NO-CAR', [a, b]); [a, b].forEach(p => stroke('G-NO-CAR', [add(p, mul(nn, 700)), add(p, mul(nn, -700))]));
      for (let t = 4000; t < L - 2000; t += 8000) { const s = P(add(a, mul(u, t))); ctx.save(); ctx.strokeStyle = spRgb('G-NO-CAR'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(s.x - 4, s.y - 4); ctx.lineTo(s.x + 4, s.y + 4); ctx.moveTo(s.x + 4, s.y - 4); ctx.lineTo(s.x - 4, s.y + 4); ctx.stroke(); ctx.restore() } });
  }
  stroke('G-SITE-BOUNDARY', sitePoly, true);
  spDrawAnno(P, v, 'guide'); if (o.anno.some(a => a.k === 'ent')) used.add('G-PED-ARROW'); if (o.anno.some(a => a.k === 'car')) used.add('G-CAR-ARROW');
  spScaleBar(P);
  /* 범례 + 규제표 (대지 오른쪽 위 4m, 세계 좌표) */
  xLayer('A-TITLE'); const ink = col('--ink'), LP = P({ x: Math.max(...sitePoly.map(p => p.x)) + 4000, y: Math.max(...sitePoly.map(p => p.y)) }), rows = Object.keys(SP_LS).filter(k => used.has(k)), g = o.g, tb = [['최고층수', g.maxf], ['획지', g.lot], ['용도', g.use], ['대지면적', g.area]];
  ctx.save(); const w = 190, h = 22 + rows.length * 15 + 14 + tb.length * 15; ctx.fillStyle = col('--canvas'); ctx.strokeStyle = ink; ctx.lineWidth = .6; ctx.fillRect(LP.x, LP.y, w, h); ctx.strokeRect(LP.x, LP.y, w, h);
  ctx.font = '700 10px IBM Plex Sans KR, sans-serif'; ctx.fillStyle = ink; ctx.fillText('범  례', LP.x + 8, LP.y + 14); ctx.font = '400 9px IBM Plex Sans KR, sans-serif';
  rows.forEach((k, j) => { const L = SP_LS[k], y = LP.y + 28 + j * 15; if (L.fill) { ctx.fillStyle = spRgb(k); ctx.fillRect(LP.x + 8, y - 5, 22, 10) } else { ctx.strokeStyle = spRgb(k); ctx.lineWidth = Math.max(.8, (L.lw || 9) / 25); ctx.setLineDash(L.lt ? SP_DASH[L.lt].map(x => x * 1.6) : []); ctx.beginPath(); ctx.moveTo(LP.x + 8, y); ctx.lineTo(LP.x + 30, y); ctx.stroke(); ctx.setLineDash([]) } ctx.fillStyle = ink; ctx.fillText(L.label, LP.x + 38, y + 3) });
  let y = LP.y + 28 + rows.length * 15 + 4; ctx.beginPath(); ctx.moveTo(LP.x, y - 8); ctx.lineTo(LP.x + w, y - 8); ctx.strokeStyle = ink; ctx.lineWidth = .5; ctx.stroke(); ctx.font = '700 9px IBM Plex Sans KR, sans-serif'; ctx.fillText('규제 사항', LP.x + 8, y + 2); ctx.font = '400 9px IBM Plex Sans KR, sans-serif';
  tb.forEach(([a, b], j) => { ctx.fillText(a, LP.x + 8, y + 16 + j * 15); ctx.fillText(b, LP.x + 62, y + 16 + j * 15) }); ctx.restore();
  /* 방위표 */ { const ya = NORTH * Math.PI / 180; ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.translate(W - 40, 60); ctx.rotate(ya); ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(7, 10); ctx.lineTo(0, 5); ctx.lineTo(-7, 10); ctx.closePath(); ctx.fillStyle = ink; ctx.fill(); ctx.rotate(-ya); ctx.font = '600 11px IBM Plex Sans KR, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('N', 0, -24); ctx.restore() }
  w8Head(`지구단위계획지침도 A-002 (1/500) · 배치도와 같은 프레임 · 기호 끌기 = 이동 · ${o.tone === 'bw' ? '흑백' : '컬러'}`);
}

/* ---------- 화면 ↔ 세계 · 집기 ---------- */
function spPane(i) { const k = String(VW.key[i]); return k === 'site' || k === 'guide' ? k : null }
function spWH(i) { return i ? VW.pw[i] : { W, H } }
function spS2W(i, x, y) { const v = VW.ve[i], d = spWH(i); return { x: (x - d.W / 2 - v.px) / v.s + v.cx, y: -(y - d.H / 2 - v.py) / v.s + v.cy } }
function spW2S(i, p) { const v = VW.ve[i], d = spWH(i); return { x: d.W / 2 + v.px + (p.x - v.cx) * v.s, y: d.H / 2 + v.py - (p.y - v.cy) * v.s } }
function spHit(i, x, y) {
  const tab = spPane(i), v = VW.ve[i]; if (!tab || !(v.s > 0)) return null; const o = spP(); let best = null;
  o.anno.filter(a => spOn(a, tab)).forEach(a => { const s = spW2S(i, a), d = Math.hypot(s.x - x, s.y - y); if (d < 16 && (!best || d < best.d)) best = { t: 'spa', id: a.id, d } });
  if (best || tab !== 'site') return best;
  const L = typeof LAND !== 'undefined' ? LAND : null;
  if (L) { L.lamps.forEach(l => { const s = spW2S(i, l.p), d = Math.hypot(s.x - x, s.y - y); if (d < 9 && (!best || d < best.d)) best = { t: 'spt', id: l.id, lamp: 1, d } });
    if (!best) L.trees.forEach(t => { const s = spW2S(i, t.p), d = Math.hypot(s.x - x, s.y - y), r = Math.max(8, t.R * v.s * .5); if (d < r && (!best || d < best.d)) best = { t: 'spt', id: t.id, d } }) }
  if (!best) { const w = spS2W(i, x, y); o.pave.forEach(pv => { if (inPoly(w, pv.p)) best = { t: 'spv', id: pv.id, d: 0 } }) }
  return best;
}
function spSel(h) { sel = h ? { type: h.t, id: h.id, lamp: !!h.lamp } : null; try { renderProps() } catch (e) { console.error(e) } draw() }

/* 놓기 (카탈로그 카드 → 캔버스 클릭) */
function spTool(k) {
  if (!G || !G.closed) { log('중심선을 닫은 뒤에 배치도에 기호를 놓을 수 있습니다.', 'err'); return }
  if (k.startsWith('pave:')) { SP.pave = { m: k.slice(5), pts: [] }; SP.tool = null } else { SP.tool = k; SP.pave = null }
  const cur = spPane(VW.act); if (!cur || (k.startsWith('tree') || k === 'lamp' || k.startsWith('pave')) && cur !== 'site') w7Pane('site');
  log(SP.pave ? `포장 (${SP_PAVE[SP.pave.m].ko}): 배치도에서 꼭짓점을 차례로 누르고, 첫 점을 다시 누르거나 Enter로 닫습니다 (Esc = 취소).` : `${spLabel(k)}: 배치도 (또는 지침도)를 누르면 그 자리에 놓입니다 (Esc = 취소).`);
}
function spLabel(k) { if (k.startsWith('tree:')) return '나무 · ' + ((LAND_SP[k.slice(5)] || {}).ko || k.slice(5)); if (k === 'lamp') return '가로등'; return (SP_K[k] || {}).ko || k }
function spPlace(i, w) {
  const k = SP.tool, tab = spPane(i); SP.tool = null;
  if (k.startsWith('tree:') || k === 'lamp') { const id = spId(k === 'lamp' ? 'ul' : 'ut'); spCommit(spLabel(k) + ' 추가', () => { const E = spEd(); if (k === 'lamp') (E.addL = E.addL || []).push({ id, x: w.x, y: w.y, rot: 0 }); else E.add.push({ id, x: w.x, y: w.y, sp: k.slice(5), H: landP().court.H }) }, true); spSel({ t: 'spt', id, lamp: k === 'lamp' }); return }
  const id = spId('a'); if (spCommit(spLabel(k) + ' 놓기', () => { spP().anno.push({ id, k, x: w.x, y: w.y, rot: 0, ...(SP_K[k].both ? {} : { tab }) }) })) spSel({ t: 'spa', id });
}
function spPaveClick(i, w) {
  const S = SP.pave, sv = spW2S(i, S.pts[0] || w), sw = spW2S(i, w);
  if (S.pts.length >= 3 && Math.hypot(sv.x - sw.x, sv.y - sw.y) < 10) return spPaveClose();
  S.pts.push(w); draw();
}
function spPaveClose() { const S = SP.pave; SP.pave = null; if (!S || S.pts.length < 3) { draw(); return } const id = spId('pv'); if (spCommit('포장 ' + SP_PAVE[S.m].ko, () => spP().pave.push({ id, m: S.m, p: S.pts }))) spSel({ t: 'spv', id }) }

/* ---------- 속성 탭 ---------- */
function spProps(el) {
  const o = spP(), id = sel.id, X = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  if (sel.type === 'spa') { const a = o.anno.find(x => x.id === id); if (!a) { el.innerHTML = '<p class="note">지워진 기호입니다.</p>'; return }
    const au = a.auto ? spAuto(a) : '';
    el.innerHTML = `<div class="grp"><h3>배치도 기호 · ${SP_K[a.k].ko}</h3><p class="note">독립 주석 — 건축 요소와 연동되지 않습니다 (D-738). ${SP_K[a.k].both ? '배치도 · 지침도 두 탭에 같이 보입니다.' : (a.tab === 'guide' ? '지침도' : '배치도') + ' 탭에만 보입니다.'}</p>
     <div class="w7r"><span class="lb">문구</span><input data-spp="txt" value="${X(a.txt)}" placeholder="${X(au || spText({ k: a.k }))}"></div>
     ${a.auto ? `<p class="note">자동값: ${X(au)}${a.txt && a.txt !== au ? ' · <b>손 문구가 자동값과 다름 ✎</b>' : ''}</p>` : ''}
     <div class="w7r"><span class="lb">글자 크기 (px)</span><input type="number" data-spp="sz" value="${a.sz || 10}" min="6" max="30" step="1"></div>
     <div class="w7r"><span class="lb">방향 (°)</span><input type="number" data-spp="rot" value="${Math.round(a.rot || 0)}" step="15"></div>
     <div class="w7r"><span class="lb">위치 x · y (m)</span><span class="w7v">${fmt(a.x / 1000, 2)} · ${fmt(a.y / 1000, 2)}</span></div>
     <div class="w7r">${a.auto ? '<button class="btn2" data-spp-a="auto">자동 문구로</button>' : ''}<button class="btn2" data-spp-a="del">지우기 (Del)</button></div></div>`;
  } else if (sel.type === 'spt') { const L = typeof LAND !== 'undefined' && LAND, t = L && (sel.lamp ? L.lamps : L.trees).find(x => x.id === id); if (!t) { el.innerHTML = '<p class="note">지워진 개체입니다.</p>'; return }
    const E = spEd(), u = sel.lamp ? (E.addL || []).find(x => x.id === id) : E.add.find(x => x.id === id), SPo = Object.keys(LAND_SP).map(k => `<option value="${k}"${t.sp === k ? ' selected' : ''}>${LAND_SP[k].ko}</option>`).join('');
    el.innerHTML = `<div class="grp"><h3>${sel.lamp ? '가로등' : '나무'} · ${u ? '손으로 추가' : t.pin ? '자리 고정 (옮김)' : '자동 배치'}</h3><p class="note">7단계 조경 결과를 배치도에서 고친 것 — 3D도 같이 바뀝니다. 다시 계산해도 손 편집은 남습니다.</p>
     ${!sel.lamp && u ? `<div class="w7r"><span class="lb">종</span><select data-spp="sp">${SPo}</select></div><div class="w7r"><span class="lb">높이 (mm)</span><input type="number" data-spp="H" value="${u.H}" min="2000" max="20000" step="500"></div>` : !sel.lamp ? `<div class="w7r"><span class="lb">종 · 높이</span><span class="w7v">${(LAND_SP[t.sp] || {}).ko || t.sp} · ${fmt(t.H / 1000, 1)}m</span></div>` : ''}
     <div class="w7r">${t.pin ? '<button class="btn2" data-spp-a="unpin">자리 고정 풀기</button>' : ''}<button class="btn2" data-spp-a="del">지우기 (Del)</button></div></div>`;
  } else if (sel.type === 'spv') { const pv = o.pave.find(x => x.id === id); if (!pv) { el.innerHTML = '<p class="note">지워진 포장입니다.</p>'; return }
    el.innerHTML = `<div class="grp"><h3>포장 영역</h3><div class="w7r"><span class="lb">재료</span><select data-spp="m">${Object.keys(SP_PAVE).map(k => `<option value="${k}"${pv.m === k ? ' selected' : ''}>${SP_PAVE[k].ko}</option>`).join('')}</select></div>
     <div class="w7r"><span class="lb">면적</span><span class="w7v">${fmt(Math.abs(polyArea(pv.p)) / 1e6, 1)} ㎡</span></div><div class="w7r"><button class="btn2" data-spp-a="del">지우기 (Del)</button></div></div>`;
  }
}
function spDel() {
  if (!sel || !/^sp[atv]$/.test(sel.type)) return false; const id = sel.id, t = sel.type;
  spCommit('지우기', () => { const o = spP(); if (t === 'spa') o.anno = o.anno.filter(a => a.id !== id); else if (t === 'spv') o.pave = o.pave.filter(a => a.id !== id); else { const E = spEd(); const n0 = E.add.length + (E.addL || []).length; E.add = E.add.filter(a => a.id !== id); if (E.addL) E.addL = E.addL.filter(a => a.id !== id); if (E.add.length + (E.addL || []).length === n0) E.del[id] = 1 } }, t === 'spt');
  sel = null; try { renderProps() } catch (e) { } draw(); return true;
}
/* ---------- 카탈로그 '배치 기호' 서브탭 · 인스펙터 ---------- */
function spCatHTML() {
  const C = (k, l) => `<button type="button" class="cat-card row" data-cat-pick="site:${k}" title="누른 뒤 배치도를 누르면 놓임">${l}</button>`;
  return `<div class="grp" data-w9cat="site"><h3>배치 기호 (7 · 배치도 · 지침도)</h3><p class="note">카드를 누른 뒤 배치도 (또는 지침도)를 누르면 놓입니다. 놓은 기호는 끌어서 옮기고, 누르면 속성 탭에서 문구 · 크기 · 방향을 고칩니다. 모든 기호 = 독립 주석 (건축 요소 · 검사와 연동 없음, D-738). △ ENT · ⇄ 차량은 배치도 · 지침도 두 탭이 같이 씁니다.</p>
   <div class="cat-grid">${SP_CAT.map(k => C(k, SP_K[k].ko)).join('')}</div></div>
   <div class="grp"><h3>나무 · 가로등 (배치도)</h3><div class="cat-grid">${Object.keys(LAND_SP).map(k => C('tree:' + k, '나무 · ' + LAND_SP[k].ko)).join('')}${C('lamp', '가로등')}</div></div>
   <div class="grp"><h3>포장 영역</h3><div class="cat-grid">${Object.keys(SP_PAVE).map(k => C('pave:' + k, SP_PAVE[k].ko)).join('')}</div></div>`;
}
function spInspHTML() {
  const o = spP(), s = o.sh, sun = spSun(+s.m, +s.d, +s.h);
  return `<div class="grp"><h3>배치도 편집 (D-738)</h3><p class="note">배치도에서 나무 · 가로등 · 기호를 끌어 옮기고, 누르면 속성 탭. 추가 = 카탈로그 › 배치 기호. 🔒이면 막힘.</p>
   <div class="w7r"><button class="btn2 w7act" data-spa="site">배치도 A-001</button><button class="btn2 w7act" data-spa="guide">지침도 A-002</button></div>
   <label class="w7r"><span class="lb">건축한계선 얇은 점선 (배치도)</span><input type="checkbox" data-spg="lim" ${o.lim ? 'checked' : ''}></label>
   <div class="w7r"><button class="btn2" data-spa="reseed" title="ENT · 차량 · 자동 문구를 지금 계산값으로 다시 놓음">주석 다시 씨앗</button><button class="btn2" data-spa="resetTree">나무 손 편집 지우기</button></div></div>
   <div class="grp"><h3>그림자</h3><label class="w7r"><span class="lb">켬</span><input type="checkbox" data-spg="sh.on" ${s.on ? 'checked' : ''}></label>
   <div class="w7r"><span class="lb">월 · 일</span><input type="number" data-spg="sh.m" value="${s.m}" min="1" max="12" style="width:4em"><input type="number" data-spg="sh.d" value="${s.d}" min="1" max="31" style="width:4em"></div>
   <div class="w7r"><span class="lb">시각 (시)</span><input type="number" data-spg="sh.h" value="${s.h}" min="7" max="17" step="0.5"></div>
   <div class="w7r"><span class="lb">투명도 ${s.a}%</span><input type="range" data-spg="sh.a" value="${s.a}" min="0" max="100" step="5"></div>
   <p class="note">기본 = 동지 12시 (mine) · 춘천 위도 37.9° · 태양 고도 ${fmt(sun.alt * 180 / Math.PI, 1)}° (ai-draft 계산). 높이 = 지붕 꼭대기 − 1FL 하나 (층 빼기 무시).</p></div>`;
}
function spPrintHTML() {
  const o = spP(), g = o.g, X = s => String(s).replace(/"/g, '&quot;');
  return `<div class="grp"><h3>배치 시트 (배치도 · 지침도 = 한 엔진, 같은 프레임 1:500)</h3><div class="w7r"><button class="btn2 w7act" data-spa="site">배치도 A-001</button><button class="btn2 w7act" data-spa="guide">지침도 A-002</button><button class="btn2" data-spa="tone">${o.tone === 'bw' ? '흑백 → 컬러' : '컬러 → 흑백'}</button></div>
   <label class="w7r"><span class="lb">지침도 주변 건물</span><input type="checkbox" data-spg="ctx" ${o.ctx ? 'checked' : ''}></label>
   ${[['maxf', '최고층수'], ['lot', '획지'], ['use', '용도'], ['area', '대지면적']].map(([k, l]) => `<div class="w7r"><span class="lb">${l}</span><input data-spg="g.${k}" value="${X(g[k])}"></div>`).join('')}
   <p class="note">외부 웹 district-guide.html은 그대로 둠 (오픈 소스). 지침도 그리기 규칙 (LAYER_SPEC 색 · 선 종류)을 엔진으로 옮김.</p></div>`;
}

/* 엔진 끼움 (core-planner.html 본문 뒤에 실행). ⑦b 일꾼 (Web Worker)도 data-src 글을 다 읽으므로 화면이 있을 때만 */
if (typeof document !== 'undefined' && document && typeof w8Down === 'function') (function spHook() {
/* 끌기: w8Down · w8Move · w8Up 앞에 끼움 */
  const SP_W8 = { d: w8Down, m: w8Move, u: w8Up };
w8Down = function (i, e) {
  const tab = spPane(i); if (!tab) return SP_W8.d(i, e);
  if (SP.pave) { spPaveClick(i, spS2W(i, e.offsetX, e.offsetY)); return true }
  if (SP.tool) { spPlace(i, spS2W(i, e.offsetX, e.offsetY)); return true }
  const h = spHit(i, e.offsetX, e.offsetY); if (!h) { if (sel && /^sp[atv]$/.test(sel.type)) { sel = null; try { renderProps() } catch (er) { } } return SP_W8.d(i, e) }
  spSel(h); if (h.t === 'spv') return true;
  let obj = null; if (h.t === 'spa') obj = spP().anno.find(a => a.id === h.id); else if (LAND) obj = (h.lamp ? LAND.lamps : LAND.trees).find(t => t.id === h.id);
  if (obj) SP.drag = { i, h, obj, x: e.offsetX, y: e.offsetY, o: h.t === 'spa' ? { x: obj.x, y: obj.y } : { ...obj.p }, oc: obj.c ? { ...obj.c } : null, b: snapDoc() };
  return true;
};
w8Move = function (i, e) {
  const D = SP.drag; if (!D || D.i !== i) return SP_W8.m(i, e); const v = VW.ve[i], dx = (e.offsetX - D.x) / v.s, dy = -(e.offsetY - D.y) / v.s;
  if (D.h.t === 'spa') { D.obj.x = D.o.x + dx; D.obj.y = D.o.y + dy } else { D.obj.p = { x: D.o.x + dx, y: D.o.y + dy }; if (D.oc) D.obj.c = { x: D.oc.x + dx, y: D.oc.y + dy } }
  D.moved = Math.abs(e.offsetX - D.x) + Math.abs(e.offsetY - D.y) > 2; draw(); return true;
};
w8Up = function (i, e) {
  const D = SP.drag; if (!D || D.i !== i) return SP_W8.u(i, e); SP.drag = null; if (!D.moved) { draw(); return true }
  if (spLocked()) { if (D.h.t === 'spa') { D.obj.x = D.o.x; D.obj.y = D.o.y } try { landNow(true) } catch (er) { } draw(); return true }
  if (D.h.t === 'spa') { pushUndo(D.b, '배치도: 기호 이동'); save(); draw(); return true }
  const p = { ...D.obj.p }; spCommit(D.h.lamp ? '가로등 이동' : '나무 이동', () => { const E = spEd(), u = D.h.lamp ? (E.addL || []).find(a => a.id === D.h.id) : E.add.find(a => a.id === D.h.id); if (u) { u.x = p.x; u.y = p.y } else E.pin[D.h.id] = p }, true);
  return true;
};

document.addEventListener('change', e => {
  const t = e.target, k = t.dataset && t.dataset.spp; if (k && sel) {
    const v = t.type === 'number' ? +t.value : t.value;
    if (sel.type === 'spa') spCommit('기호 ' + k, () => { const a = spP().anno.find(x => x.id === sel.id); if (a) a[k] = v });
    else if (sel.type === 'spv') spCommit('포장 재료', () => { const a = spP().pave.find(x => x.id === sel.id); if (a) a[k] = v });
    else if (sel.type === 'spt') spCommit('나무 ' + k, () => { const a = spEd().add.find(x => x.id === sel.id); if (a) a[k] = v }, true);
    return;
  }
  const g = t.dataset && t.dataset.spg; if (g) { const [grp, f] = g.split('.'); spCommit(g, () => { const o = spP(); if (grp === 'sh') o.sh[f] = t.type === 'checkbox' ? t.checked : +t.value; else if (grp === 'g') o.g[f] = t.value; else o[grp] = t.type === 'checkbox' ? t.checked : t.value }) }
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.spg === 'sh.a') { spP().sh.a = +t.value; draw() } });
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-spp-a],[data-spa]'); if (!b) return;
  const a = b.dataset.sppA || b.dataset.spa;
  if (a === 'del') spDel();
  else if (a === 'auto') spCommit('자동 문구', () => { const x = spP().anno.find(z => z.id === sel.id); if (x) delete x.txt });
  else if (a === 'unpin') spCommit('자리 고정 풀기', () => { delete spEd().pin[sel.id] }, true);
  else if (a === 'site' || a === 'guide') w7Pane(a);
  else if (a === 'tone') spCommit('흑백/컬러', () => { const o = spP(); o.tone = o.tone === 'bw' ? 'color' : 'bw' });
  else if (a === 'reseed') spCommit('주석 다시 씨앗', () => { const o = spP(); o.anno = o.anno.filter(x => !(x.k === 'ent' || x.k === 'car' || x.auto)); o.sd = {} });
  else if (a === 'resetTree') spCommit('나무 손 편집 지우기', () => { landP().ed = {} }, true);
});
document.addEventListener('keydown', e => {
  if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'Escape' && (SP.tool || SP.pave)) { SP.tool = null; SP.pave = null; draw(); e.stopImmediatePropagation(); return }
  if (e.key === 'Enter' && SP.pave) { spPaveClose(); e.stopImmediatePropagation(); return }
  if ((e.key === 'Delete' || e.key === 'Backspace') && sel && /^sp[atv]$/.test(sel.type)) { spDel(); e.preventDefault(); e.stopImmediatePropagation() }
}, true);


  const lnd = landNow; landNow = function (f) { return spLandEd(lnd.apply(this, arguments)) };
  const cat = w9CatHTML; w9CatHTML = function (H0) { if (typeof W9P === 'object' && W9P.sub && W9P.sub.catalog === 'site') return spCatHTML(); return cat.apply(this, arguments) };
  const pick = w9CatPick; w9CatPick = function (k) { if (k.startsWith('site:')) return spTool(k.slice(5)); return pick.apply(this, arguments) };
  const rp = renderProps; renderProps = function () { const el = $('#pane-props'); if (el && sel && /^sp[atv]$/.test(sel.type)) { spProps(el); try { if (W9P.tab === 'props') w9SubPaint() } catch (e) { } return } return rp.apply(this, arguments) };
  const sn = w9SelName; w9SelName = function () { if (sel && sel.type === 'spa') { const a = spP().anno.find(x => x.id === sel.id); return a ? SP_K[a.k].ko : '기호' } if (sel && sel.type === 'spt') return sel.lamp ? '가로등' : '나무'; if (sel && sel.type === 'spv') return '포장 영역'; return sn.apply(this, arguments) };
  const top = w9Top; w9Top = function (s) { const h = top.apply(this, arguments); if (s === 8) return h + spInspHTML(); if (s === 7) return h + spPrintHTML(); return h };
  try { if (W9_SUBS.catalog && !W9_SUBS.catalog.some(x => x[0] === 'site')) W9_SUBS.catalog.push(['site', '배치 기호']) } catch (e) { }
})();
