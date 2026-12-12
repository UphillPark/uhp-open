/* land.js — 조경 · 외부 (D-734 · D-735, mine 2026-12-12). 설계 모드 화면 7단계 = 내부 8.
   목소리: 단계 자리 · 나무 가로/중정 따로 · 가로등 형상 (기둥 Z 압출 → 파이프, 위 끝점에서 도로와 직각 팔 = 파이프 또는 얇은 판) = mine.
   알고리즘 옮김 = ai-draft: 재귀 나무 (rhino-tree-generator 사양), 수관 간격 = 서클 패킹 (자코비 완화), 수관 반경 = 최소 외접원 (Welzl).
   기본값 = 관행 · ai (확인 필요, MEETING-2026-12-12-LANDSCAPE §5) — 모두 인스펙터에서 바꿈.
   전역 의존: doc · G · CTX · sitePoly · inPoly · glAt (core-planner.html). 3D = w8.js scene()이 landObjs()를 읽음. */
var LAND = null;
const LAND_DEF = {
  street: { on: true, sp: 8000, off: 1500, species: 'broad', H: 8000, road: 10000, minSeg: 3000, end: 2000 },
  court: { on: true, n: 8, gap: 1500, species: 'mix', H: 6000, seed: 1 },
  lamp: { on: true, sp: 25000, off: 500, H: 8000, L: 1500, d: 150, arm: 'pipe', stag: true },
  depth3d: 4,
  clr: 500   /* 수관 ↔ 건물 바깥선 (돌출 포함) 여유 (MEETING-2026-12-12-GROUND T-1 · T-2, ai) */
};
/* 종 = 성격 (각도 · 비율 · 가지 수 · 위로 쏠림 · 수관 반경 / 높이) */
const LAND_SP = {
  broad: { ko: '활엽 (느티 · 버즘)', ang: 30, ratio: 0.74, n: 2, up: 0.2, rx: 0.42, trunk: 0.35 },
  conifer: { ko: '침엽 (소나무)', ang: 58, ratio: 0.62, n: 3, up: -0.05, rx: 0.26, trunk: 0.3 },
  column: { ko: '원주형 (메타세쿼이아)', ang: 16, ratio: 0.8, n: 2, up: 0.5, rx: 0.18, trunk: 0.25 },
  blossom: { ko: '꽃나무 (벚)', ang: 40, ratio: 0.7, n: 3, up: 0.1, rx: 0.5, trunk: 0.3 }
};
const LAND_MIX = ['broad', 'blossom', 'conifer', 'broad', 'column'];

function landP() {
  if (!doc.P.land) doc.P.land = {};
  const L = doc.P.land;
  ['street', 'court', 'lamp'].forEach(k => { L[k] = Object.assign({}, LAND_DEF[k], L[k] || {}); });
  if (L.depth3d == null) L.depth3d = LAND_DEF.depth3d;
  if (L.clr == null) L.clr = LAND_DEF.clr;
  return L;
}
function landKey() {
  const P = landP();
  return JSON.stringify([P, G && G.closed ? G.outer : null, G && G.inner ? G.inner : null, (CTX.road || []).length, (CTX.subroad || []).length]);
}
function landRng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function landSegD(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy; let t = L2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t)); const x = a.x + dx * t - p.x, y = a.y + dy * t - p.y; return Math.sqrt(x * x + y * y); }
function landPolyD(p, P) { let d = Infinity; for (let i = 0; i < P.length; i++)d = Math.min(d, landSegD(p, P[i], P[(i + 1) % P.length])); return d; }
function landFO() { try { return typeof faceOut === 'function' ? (+faceOut() || 0) : 0; } catch (e) { return 0; } }
function landGL(p) { try { return typeof glAt === 'function' ? glAt(p) : 0; } catch (e) { return 0; } }

/* 최소 외접원 (Welzl 반복형, 기대 O(n)) */
function landMEC(pts) {
  const c2 = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: Math.hypot(a.x - b.x, a.y - b.y) / 2 });
  const c3 = (a, b, c) => { const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)); if (Math.abs(d) < 1e-9) return null; const A = a.x * a.x + a.y * a.y, B = b.x * b.x + b.y * b.y, C = c.x * c.x + c.y * c.y; const x = (A * (b.y - c.y) + B * (c.y - a.y) + C * (a.y - b.y)) / d, y = (A * (c.x - b.x) + B * (a.x - c.x) + C * (b.x - a.x)) / d; return { x, y, r: Math.hypot(a.x - x, a.y - y) }; };
  const inC = (c, p) => c && Math.hypot(p.x - c.x, p.y - c.y) <= c.r + 1e-6;
  const P = pts.slice(); if (!P.length) return { x: 0, y: 0, r: 0 };
  let c = { x: P[0].x, y: P[0].y, r: 0 };
  for (let i = 1; i < P.length; i++) if (!inC(c, P[i])) {
    c = { x: P[i].x, y: P[i].y, r: 0 };
    for (let j = 0; j < i; j++) if (!inC(c, P[j])) {
      c = c2(P[i], P[j]);
      for (let k = 0; k < j; k++) if (!inC(c, P[k])) c = c3(P[i], P[j], P[k]) || c;
    }
  }
  return c;
}

/* 재귀 나무 (원점 기준, mm). 결과 = 가지 선분 + 끝점. 높이 H · 수관 반경 R에 맞춰 Z · XY를 따로 늘림 */
function landTree(spKey, H, depth, seed) {
  const S = LAND_SP[spKey] || LAND_SP.broad, rnd = landRng(seed), segs = [], tips = [];
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const rot = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2]; return [v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d * (1 - c), v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d * (1 - c), v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d * (1 - c)]; };
  const trunk = 1000; segs.push({ a: [0, 0, 0], b: [0, 0, trunk], lv: 0 });
  const grow = (p, dir, len, lv) => {
    if (lv > depth) { tips.push(p); return; }
    for (let i = 0; i < S.n; i++) {
      let perp = norm(Math.abs(dir[2]) < 0.95 ? [-dir[1], dir[0], 0] : [1, 0, 0]);
      perp = rot(perp, dir, 2.39996 * (i + lv) + (rnd() - 0.5) * 0.6);
      let d = rot(dir, perp, (S.ang + (rnd() - 0.5) * 12) * Math.PI / 180);
      d = norm([d[0], d[1], d[2] + S.up]);
      const L = len * (0.85 + rnd() * 0.3), q = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L];
      segs.push({ a: p, b: q, lv }); grow(q, d, len * S.ratio, lv + 1);
    }
  };
  grow([0, 0, trunk], [0, 0, 1], trunk * 0.9, 1);
  /* 맞춤: 줄기 높이 = trunk 비 · 전체 높이 H · 수관 반경 R = rx · H */
  const R = S.rx * H, zt = S.trunk * H, all = segs.flatMap(s => [s.a, s.b]);
  const mec = landMEC(all.map(p => ({ x: p[0], y: p[1] })));
  const zMax = Math.max(...all.map(p => p[2])), kxy = mec.r > 0 ? R / mec.r : 1;
  const fz = z => z <= trunk ? z / trunk * zt : zt + (z - trunk) / Math.max(1, zMax - trunk) * (H - zt);
  const T = p => [(p[0] - mec.x) * kxy + 0, (p[1] - mec.y) * kxy, fz(p[2])];
  const out = segs.map(s => ({ a: s.lv === 0 ? [0, 0, 0] : T(s.a), b: s.lv === 0 ? [0, 0, zt] : T(s.b), lv: s.lv }));
  /* 줄기 끝 = 원점 위 (XY 중심 이동 뒤 첫 가지 시작점을 줄기 끝에 맞춤) */
  const off = T([0, 0, trunk]); out.forEach(s => { if (s.lv > 0) { s.a = [s.a[0] - off[0], s.a[1] - off[1], s.a[2]]; s.b = [s.b[0] - off[0], s.b[1] - off[1], s.b[2]]; } });
  const r2 = landMEC(out.flatMap(s => [s.a, s.b]).map(p => ({ x: p[0], y: p[1] })));
  const tipPts = out.filter(s => s.lv === depth).map(s => s.b);
  return { segs: out, tips: tipPts, R: r2.r || R, c: { x: r2.x, y: r2.y }, Rt: R, H, n: out.length, depth };
}

/* 도로 선분 → 대지 쪽 점 (간격 sp · 도로선에서 off · 대지 쪽 법선) */
function landRoadPts(sp, off, maxD, minSeg, endGap, shift) {
  const S = sitePoly; if (!S || S.length < 3) return [];
  const cx = S.reduce((a, p) => a + p.x, 0) / S.length, cy = S.reduce((a, p) => a + p.y, 0) / S.length, out = [];
  [['road', CTX.road], ['subroad', CTX.subroad]].forEach(([kind, L]) => (L || []).forEach((o, oi) => {
    const Q = o.c ? [...o.p, o.p[0]] : o.p;
    for (let i = 1; i < Q.length; i++) {
      const a = Q[i - 1], b = Q[i], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy); if (len < minSeg) continue;
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (inPoly(m, S) || landPolyD(m, S) > maxD) continue;
      const t = { x: dx / len, y: dy / len }; let n = { x: -t.y, y: t.x }; if (n.x * (cx - m.x) + n.y * (cy - m.y) < 0) n = { x: -n.x, y: -n.y };
      const use = len - 2 * endGap; if (use < 0) continue;
      const k = Math.floor(use / sp) + 1, s0 = endGap + (use - (k - 1) * sp) / 2 + (shift || 0);
      for (let j = 0; j < k; j++) {
        const s = s0 + j * sp; if (s < endGap - 1 || s > len - endGap + 1) continue;
        const p = { x: a.x + t.x * s + n.x * off, y: a.y + t.y * s + n.y * off };
        if (inPoly(p, S)) continue;
        out.push({ p, t, n, kind, road: oi + ':' + i });
      }
    }
  }));
  return out;
}

/* 중정: 무작위 시드 → 서클 패킹 (자코비: 쌍마다 겹침 절반씩 밀어 합산 후 동시 이동) → 경계 밖은 안으로 */
function landCourtPts(C, R, gap, n, seed, clr) {
  const P = G && G.inner; if (!P || P.length < 3 || n <= 0) return { pts: [], drop: 0 };
  const rnd = landRng(seed * 7919 + 13), xs = P.map(p => p.x), ys = P.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const okIn = p => inPoly(p, P) && landPolyD(p, P) >= R + (clr || 0);   /* T-1: 벽 (중정선 + 돌출)에서 수관 R + 여유 */
  const cx = xs.reduce((a, b) => a + b, 0) / xs.length, cy = ys.reduce((a, b) => a + b, 0) / ys.length;
  let pts = [];
  for (let t = 0; pts.length < n && t < n * 400; t++) { const p = { x: x0 + rnd() * (x1 - x0), y: y0 + rnd() * (y1 - y0) }; if (okIn(p)) pts.push(p); }
  const D = 2 * R + gap;
  for (let it = 0; it < 120; it++) {
    const mv = pts.map(() => ({ x: 0, y: 0 })); let moved = 0;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[j].x - pts[i].x, dy = pts[j].y - pts[i].y, d = Math.hypot(dx, dy) || 1e-3; if (d >= D) continue;
      const h = (D - d) / 2, ux = dx / d, uy = dy / d; mv[i].x -= ux * h; mv[i].y -= uy * h; mv[j].x += ux * h; mv[j].y += uy * h; moved++;
    }
    pts = pts.map((p, i) => { const q = { x: p.x + mv[i].x, y: p.y + mv[i].y }; if (okIn(q)) return q; const r = { x: p.x + (cx - p.x) * 0.05, y: p.y + (cy - p.y) * 0.05 }; return okIn(r) ? r : p; });
    if (!moved) break;
  }
  const keep = []; pts.forEach(p => { if (keep.every(q => Math.hypot(p.x - q.x, p.y - q.y) >= D - 1)) keep.push(p); });
  return { pts: keep, drop: pts.length - keep.length };
}

/* 계산 (잠금이면 이전 결과 유지) */
function landNow(force) {
  if (!G || !G.closed) return null;
  const k = landKey(); if (!force && LAND && LAND.k === k) return LAND;
  const P = landP(), trees = [], lamps = [], warn = [];
  const plant = (p, side, sp, H, seed) => { const t = landTree(sp, H, P.depth3d, seed); trees.push({ p, side, sp, H, R: t.R, c: { x: p.x + t.c.x, y: p.y + t.c.y }, z: landGL(p), g: t }); };
  if (P.street.on) {
    const S = P.street, O = G.outer, fo = landFO(); let cut = 0, drop = 0;
    landRoadPts(S.sp, S.off, S.road, S.minSeg, S.end, 0).forEach((o, i) => {
      const sp = S.species === 'mix' ? LAND_MIX[i % LAND_MIX.length] : S.species, R0 = (LAND_SP[sp] || LAND_SP.broad).rx * S.H;
      /* T-1 · T-3: 건물 바깥선 (+ 돌출)에서 수관 R + 여유. 모자라면 나무를 줄여 맞춤 (하한 0.6배), 그래도 안 되면 뺌 */
      const room = O && O.length > 2 ? (inPoly(o.p, O) ? -1 : landPolyD(o.p, O) - fo - P.clr) : Infinity;
      if (room >= R0) { plant(o.p, 'street', sp, S.H, 101 + i); return; }
      if (room >= R0 * 0.6) { plant(o.p, 'street', sp, S.H * room / R0, 101 + i); cut++; return; }
      drop++;
    });
    if (cut) warn.push(`가로수 ${cut}그루는 건물에 닿아 줄임`); if (drop) warn.push(`가로수 ${drop}그루는 건물과 너무 가까워 뺌`);
  }
  if (P.court.on) {
    const C = P.court, R = (C.species === 'mix' ? Math.max(...LAND_MIX.map(k => LAND_SP[k].rx)) : (LAND_SP[C.species] || LAND_SP.broad).rx) * C.H,   /* 섞기 = 가장 큰 수관으로 띄움 */ fo = landFO(), res = landCourtPts(C, R, C.gap, C.n, C.seed, P.clr + fo);
    res.pts.forEach((p, i) => plant(p, 'court', C.species === 'mix' ? LAND_MIX[i % LAND_MIX.length] : C.species, C.H, C.seed * 1000 + i));
    if (res.pts.length < C.n) warn.push(`중정 나무 ${C.n}그루 중 ${res.pts.length}그루만 들어감 (간격 ${(2 * R + C.gap) / 1000}m)`);
  }
  if (P.lamp.on) {
    const Lp = P.lamp; landRoadPts(Lp.sp, Lp.off, P.street.road, P.street.minSeg, P.street.end, 0).forEach(o => {
      let p = o.p;
      if (Lp.stag) for (let it = 0; it < 3; it++) { const hit = trees.find(t => t.side === 'street' && Math.hypot(t.p.x - p.x, t.p.y - p.y) < Math.max(2000, t.R * 0.6)); if (!hit) break; p = { x: p.x + o.t.x * P.street.sp / 2, y: p.y + o.t.y * P.street.sp / 2 }; }
      lamps.push({ p, dir: { x: -o.n.x, y: -o.n.y }, kind: o.kind, H: Lp.H, L: Lp.L, d: Lp.d, arm: Lp.arm, z: landGL(p) });
    });
  }
  const nS = trees.filter(t => t.side === 'street').length, nC = trees.length - nS;
  LAND = { k, trees, lamps, warn, nS, nC, nL: lamps.length, segs: trees.reduce((a, t) => a + t.g.n, 0) };
  return LAND;
}

/* 평면 (배치도): 종마다 다른 단선 기호 (건축 공모 도면풍 · 직접 그림), 가로등 = 기둥 원 + 팔 선 */
function landSym(ctx, sp, c, r, seed, ink) {
  const rnd = landRng(seed), a0 = rnd() * Math.PI * 2, P2 = (a, k) => [c.x + Math.cos(a) * r * k, c.y + Math.sin(a) * r * k];
  ctx.strokeStyle = ink; ctx.lineWidth = 0.7; ctx.fillStyle = 'rgba(120,140,110,.08)';
  ctx.beginPath();
  if (sp === 'conifer') {   /* 톱니 별: 바깥 R · 안 0.72R 번갈아 14점 + 가는 가지 4 */
    for (let i = 0; i <= 14; i++) { const p = P2(a0 + i * Math.PI / 7, i % 2 ? 0.72 : 1); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.fill(); ctx.stroke(); ctx.beginPath(); for (let i = 0; i < 4; i++) { const p = P2(a0 + i * Math.PI / 2, 0.55); ctx.moveTo(c.x, c.y); ctx.lineTo(p[0], p[1]); } ctx.stroke();
  } else if (sp === 'column') {   /* 겹원: 수관 R + 0.45R */
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(c.x, c.y, r * 0.45, 0, Math.PI * 2); ctx.stroke();
  } else if (sp === 'blossom') {   /* 구름 테두리 (작은 호 9) + 꽃 점 */
    const n = 9; for (let i = 0; i < n; i++) { const a = a0 + i * 2 * Math.PI / n, p = P2(a, 0.8); ctx.moveTo(p[0] + Math.cos(a - 1.6) * r * 0.3, p[1] + Math.sin(a - 1.6) * r * 0.3); ctx.arc(p[0], p[1], r * 0.3, a - 1.6, a + 1.6); }
    ctx.fill(); ctx.stroke(); ctx.fillStyle = ink; for (let i = 0; i < 7; i++) { const p = P2(rnd() * Math.PI * 2, 0.2 + rnd() * 0.5); ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.6, r * 0.04), 0, Math.PI * 2); ctx.fill(); }
  } else {   /* 활엽: 원 + 방사 가지 6 (끝 0.85R) */
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = a0 + i * Math.PI / 3 + (rnd() - 0.5) * 0.4, p = P2(a, 0.85), m = P2(a + 0.25, 0.5); ctx.moveTo(c.x, c.y); ctx.quadraticCurveTo(m[0], m[1], p[0], p[1]); } ctx.stroke();
  }
}
function landDrawPlan(ctx, P, scale, col) {
  const L = LAND; if (!L) return;
  ctx.save(); const ink = col || '#333';
  L.trees.forEach((t, i) => { const sc = P(t.c), s = P(t.p); landSym(ctx, t.sp, sc, t.R * scale, 31 + i, ink); ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(1, 150 * scale), 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill(); });
  L.lamps.forEach(l => {
    const s = P(l.p), e = P({ x: l.p.x + l.dir.x * l.L, y: l.p.y + l.dir.y * l.L });
    ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(1.5, l.d / 2 * scale), 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(e.x, e.y, Math.max(1.5, 250 * scale), 0, Math.PI * 2); ctx.strokeStyle = 'rgba(234,179,8,.9)'; ctx.stroke();
  });
  ctx.restore();
}

/* 3D: 관 (단면 n각, 반지름 r) 메쉬 = flat v · t (w8 solidMesh와 같은 꼴) */
function landTube(a, b, r, n, M, w) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]); if (l < 1) return;
  const u = [d[0] / l, d[1] / l, d[2] / l], h = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  let e1 = [u[1] * h[2] - u[2] * h[1], u[2] * h[0] - u[0] * h[2], u[0] * h[1] - u[1] * h[0]]; const k = Math.hypot(...e1); e1 = e1.map(x => x / k);
  const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
  const o = M.v.length / 3, rw = w || r;
  for (const P of [a, b]) for (let i = 0; i < n; i++) { const t = 2 * Math.PI * i / n + Math.PI / n, c = Math.cos(t) * rw, s = Math.sin(t) * r; M.v.push(P[0] + e1[0] * c + e2[0] * s, P[1] + e1[1] * c + e2[1] * s, P[2] + e1[2] * c + e2[2] * s); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.t.push(o + i, o + j, o + n + j, o + i, o + n + j, o + n + i); }
  for (let i = 1; i < n - 1; i++) { M.t.push(o, o + i + 1, o + i); M.t.push(o + n, o + n + i, o + n + i + 1); }
}
/* 잎 = 낮은 다면 타원구 (가로 8 · 세로 5) */
function landBall(c, rx, ry, rz, M) {
  const o = M.v.length / 3, nu = 8, nv = 5;
  M.v.push(c[0], c[1], c[2] - rz); for (let j = 1; j < nv; j++) { const ph = -Math.PI / 2 + Math.PI * j / nv; for (let i = 0; i < nu; i++) { const th = 2 * Math.PI * i / nu; M.v.push(c[0] + rx * Math.cos(ph) * Math.cos(th), c[1] + ry * Math.cos(ph) * Math.sin(th), c[2] + rz * Math.sin(ph)); } } M.v.push(c[0], c[1], c[2] + rz);
  const top = o + 1 + (nv - 1) * nu, id = (j, i) => o + 1 + j * nu + (i % nu);
  for (let i = 0; i < nu; i++) M.t.push(o, id(0, i + 1), id(0, i));
  for (let j = 0; j < nv - 2; j++) for (let i = 0; i < nu; i++) M.t.push(id(j, i), id(j, i + 1), id(j + 1, i + 1), id(j, i), id(j + 1, i + 1), id(j + 1, i));
  for (let i = 0; i < nu; i++) M.t.push(top, id(nv - 2, i), id(nv - 2, i + 1));
}
/* 종마다 잎 덩어리: 활엽 = 큰 공 5–7 · 침엽 = 아래가 넓은 납작 공 4단 (원뿔 꼴) · 원주형 = 길쭉한 공 1 + 위 1 · 꽃나무 = 작은 공 여러 개 (분홍 층) */
function landLeaves(t, base, M) {
  const g = t.g, R = t.R, H = t.H, zt = (LAND_SP[t.sp] || LAND_SP.broad).trunk * H, cx = base[0] + (t.c.x - t.p.x), cy = base[1] + (t.c.y - t.p.y), rnd = landRng(7 + Math.round(t.p.x) % 997), tip = k => g.tips[Math.floor(rnd() * g.tips.length)] || [0, 0, H * 0.8];
  if (t.sp === 'conifer') { const n = 4; for (let k = 0; k < n; k++) { const f = 1 - k / n, z = base[2] + zt + (H - zt) * (k + 0.5) / n; landBall([base[0], base[1], z], R * f, R * f, (H - zt) / n * 0.75, M); } return; }
  if (t.sp === 'column') { landBall([cx, cy, base[2] + zt + (H - zt) * 0.45], R, R, (H - zt) * 0.5, M); landBall([cx, cy, base[2] + H - (H - zt) * 0.12], R * 0.55, R * 0.55, (H - zt) * 0.16, M); return; }
  const n = t.sp === 'blossom' ? 11 : 6, r = t.sp === 'blossom' ? R * 0.3 : R * 0.42;
  landBall([cx, cy, base[2] + zt + (H - zt) * 0.6], R * 0.62, R * 0.62, (H - zt) * 0.32, M);
  for (let k = 0; k < n; k++) { const p = tip(k); landBall([base[0] + p[0] * 0.85, base[1] + p[1] * 0.85, base[2] + Math.min(p[2], H - r * 0.7)], r, r, r * 0.8, M); }
}
function landObjs() {
  const L = LAND; if (!L) return [];
  const out = [];
  L.trees.forEach((t, i) => {
    const M = { v: [], t: [] }, base = [t.p.x, t.p.y, t.z];
    t.g.segs.forEach(s => { const r = Math.max(15, 180 * Math.pow(0.62, s.lv)) * t.H / 8000; landTube([base[0] + s.a[0], base[1] + s.a[1], base[2] + s.a[2]], [base[0] + s.b[0], base[1] + s.b[1], base[2] + s.b[2]], r, s.lv < 2 ? 6 : 4, M); });
    const Lf = { v: [], t: [] }; landLeaves(t, base, Lf);
    out.push({ t: 'mesh', lay: t.sp === 'blossom' ? 'land_bloom' : 'land_leaf', name: `잎 ${i + 1} · ${(LAND_SP[t.sp] || {}).ko || t.sp}`, v: Lf.v, f: Lf.t, g: 'land:tree:' + i, misc: 1 });
    out.push({ t: 'mesh', lay: 'land_tree', name: `${t.side === 'street' ? '가로수' : '중정 나무'} ${i + 1} · ${(LAND_SP[t.sp] || {}).ko || t.sp} · H${(t.H / 1000).toFixed(1)}m R${(t.R / 1000).toFixed(1)}m`, v: M.v, f: M.t, g: 'land:tree:' + i, misc: 1 });
  });
  L.lamps.forEach((l, i) => {
    const M = { v: [], t: [] }, a = [l.p.x, l.p.y, l.z], top = [l.p.x, l.p.y, l.z + l.H], end = [l.p.x + l.dir.x * l.L, l.p.y + l.dir.y * l.L, l.z + l.H];
    landTube(a, top, l.d / 2, 8, M);
    if (l.arm === 'plate') landTube(top, end, 20, 4, M, 120); else landTube(top, end, l.d / 3, 8, M);
    out.push({ t: 'mesh', lay: 'land_lamp', name: `가로등 ${i + 1} · H${(l.H / 1000).toFixed(1)}m 팔 ${(l.L / 1000).toFixed(1)}m`, v: M.v, f: M.t, g: 'land:lamp:' + i, misc: 1 });
  });
  /* 다른 소비자 (단면 · 등각 · 그룹)가 o.P · z0 · z1을 읽으므로 외곽 상자를 같이 둠 */
  out.forEach(o => { let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity; for (let i = 0; i < o.v.length; i += 3) { x0 = Math.min(x0, o.v[i]); x1 = Math.max(x1, o.v[i]); y0 = Math.min(y0, o.v[i + 1]); y1 = Math.max(y1, o.v[i + 1]); z0 = Math.min(z0, o.v[i + 2]); z1 = Math.max(z1, o.v[i + 2]); } o.P = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]; o.H = []; o.z0 = z0; o.z1 = z1; });
  return out;
}
if (typeof module === 'object' && module.exports) module.exports = { landTree, landMEC, LAND_SP, LAND_DEF };
