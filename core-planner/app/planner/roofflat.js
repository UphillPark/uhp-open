/* roofflat.js — 평지붕 + 파라펫 + 계단실 코어 옥탑 + 옥상 테라스 엔진 (D-720, ai-draft 계산식)
   입력 X = roofV2In()와 같음 (위젯 · node 공용). 출력 {inv, sum, geo}는 roofv2core.solve와 같은 모양이라 roofPlanNow · roof3Model · 평면 그리기가 그대로 씀.
   - 지붕 = 최상층 슬래브 위 평지붕 (주호 조각마다 칸 하나, 높이 = 그 라인 최상층 천장 + 지붕 마감 두께).
   - 파라펫 = 바깥이 낮은 지붕 변 (외벽 · 낮은 이웃 라인)에만, 높이 = 마감 지붕면 위 난간 높이 (옥상 광장 난간 1.2m, 건축법 시행령 40조 ①).
     재료 = 최상층 외벽 재료 (위젯 r3Bands 맨 위 띠). 높이 정하는 법: PARA.mode 'detail' (전용 디테일 치수) | 'module' (파사드 모듈 600 줄눈에 맞춰 올림 = 모듈 자투리 판).
   - 코어 옥탑 = 계단실 (계단 + 홀) 만 지붕 위로 (EV는 같은 탑 안이면 함께). 높이 = 옥상 출입문 2.1m + 인방 + 옥탑 지붕 두께, EV 오버헤드 (최상층 바닥 → 4.2m)보다 낮으면 올림.
   - 검사: 옥탑 수평투영 ≤ 건축면적 1/8 (시행령 119조 ① 5호 다목, 층수 · 높이 산입 안 함) · 옥탑 높이 ≤ 12m · 지붕 물매 ≥ 1/50 · 루프드레인 1개 / ≤ 150㎡ (자리표시) · 난간 ≥ 1.2m.
   경사지붕 (roofv2core.js)은 그대로 엔진 안에 남고, doc.P.roofKind = 'pitched'로 고름. */
(function (root) {
'use strict';
const P = {
  asm: 350,          /* 평지붕 마감 두께 (슬래브 위: 단열 · 방수 · 누름 콘크리트 · 물매 몰탈 평균) mm, ai-draft */
  slope: 1 / 50,     /* 최소 물매 (자리표시, KDS 41 · 방수 일반) */
  rail: 1200,        /* 옥상 광장 난간 높이 하한 (시행령 40조 ①) — 마감 지붕면에서 */
  para: { t: 200, coping: 50, over: 40, drip: 20, up: 300 },   /* 파라펫 두께 · 두겁 두께 · 내밂 · 물끊기 · 방수 치켜올림 ≥ 300 */
  mod: 600,          /* 파사드 모듈 줄눈 (W6_DEF.mod와 같음) — mode 'module'일 때 파라펫 높이를 이 줄눈에 올림 */
  tower: { door: 2100, lintel: 300, asm: 300, evOver: 4200, maxH: 12000, ratio: 1 / 8 },
  drain: 150e6,      /* 루프드레인 1개가 맡는 지붕 면적 (mm², 자리표시 ai-draft), 칸 묶음마다 2개 이상 */
  terrEdge: 600      /* 테라스 쓸 면적 = 지붕 − 옥탑 − 파라펫 앞 600 띠 (설비 · 배수 · 유지관리) */
};
const area = Q => { let a = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const cen = Q => { const a = area(Q) || 1e-9; let x = 0, y = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length], c = p[0] * q[1] - q[0] * p[1]; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; } return [x / (6 * a), y / (6 * a)]; };
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const pip = (p, Q) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[i], b = Q[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const hull = pts => { const s = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (s.length < 3) return s; const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
  s.forEach(p => { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }); s.slice().reverse().forEach(p => { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); });
  return lo.slice(0, -1).concat(up.slice(0, -1)); };

/* 파라펫 높이 (마감 지붕면 위 → 두겁 위): 'detail' = 난간 높이 그대로, 'module' = 슬래브 위 높이를 모듈 줄눈에 올림 (최상층 외벽 모듈판을 자투리 판으로 이어 감) */
function paraH(mode) { const need = P.rail + P.para.coping; if (mode !== 'module') return need; const fromSlab = P.asm + need; return Math.ceil(fromSlab / P.mod) * P.mod - P.asm; }

function solve(X, name, opt) {
  opt = opt || {}; const mode = opt.paraMode || 'detail', inv = [], I = (id, txt, ok, det) => inv.push({ id, txt, ok: !!ok, det: det || '' });
  const fl = no => X.floors.find(f => f.no === no) || X.floors[X.floors.length - 1];
  const hOf = new Map(X.lines.map(l => [l.i, l.h])), zSlab = h => { const f = fl(h); return f.z + f.H; };
  const pH = paraH(mode);
  /* 칸 = 주호 조각 (평면 그대로, 접힘 없음) */
  const bays = []; X.units.forEach(u => { const h = hOf.get(u.core) || X.maxF, zs = zSlab(h), zr = zs + P.asm;
    u.parts.forEach(Q => { if (Q.length < 3 || Math.abs(area(Q)) < 1e5) return; const z = Q.map(() => zr);
      bays.push({ id: bays.length, own: u.key, k: null, h, lock: false, fixLv: null, z0: fl(h).z, type: 'F', tri: false, planar: true, dg: null, lv: 0, raise: 0, fixed: false, seam: null, next: null,
        Q, T: [[[Q[0][0], Q[0][1], zr], [Q[1][0], Q[1][1], zr], [Q[2][0], Q[2][1], zr]]], F: [{ P: Q, z, t: 0 }], nIn: [0, 0], pit: [0], zc: zr, zs: [zr, zr], zSlab: zs, zRoof: zr, core: u.core }); }); });
  /* 코어: 평지붕 + 계단실 옥탑 (계단 + 홀 + 같은 상자 안 EV) */
  /* 옥탑 범위: 계단 + 홀 → 합이 건축면적 1/8을 넘으면 계단만 (되돌림 계단 층참이 옥상 문 앞 자리) */
  const stHull = (c, withHall) => { const st = (c.parts || []).filter(p => p.k === 'stair' || (withHall && p.k === 'hall')); return st.length ? hull(st.flatMap(p => p.P)) : c.outline; };
  const tScope = opt.bldA && X.cores.reduce((a, c) => a + Math.abs(area(stHull(c, true))), 0) > opt.bldA * P.tower.ratio ? 'stair' : 'stair+hall';
  const cores = [], towers = []; X.cores.forEach(c => { const h = hOf.get(c.i) || X.maxF, zs = zSlab(h), zr = zs + P.asm, O = c.outline;
    const st = (c.parts || []).filter(p => p.k === 'stair' || p.k === 'hall'), ev = (c.parts || []).filter(p => p.k === 'ev'), TP = stHull(c, tScope === 'stair+hall');
    const clr = P.tower.door + P.tower.lintel, zTop = zr + clr + P.tower.asm;
    const t = { core: c.i, k: 'stair', P: TP, expose: clr, zTop, zRoof: TP.map(() => zr), mat: 'top', wallH: TP.map(() => zTop - zr), A: Math.abs(area(TP)) }; towers.push(t);
    /* EV 오버헤드: 최상층 바닥 + 4.2m + 뚜껑이 계단실 옥탑보다 높으면 EV 상자만 따로 올림 (계단실 밖 EV) */
    ev.forEach(e => { const EP = hull(e.P), inT = EP.every(q => pip(q, TP) || TP.some(r => len(r, q) < 5)), zE = Math.max(zr + P.tower.asm, fl(h).z + P.tower.evOver + P.tower.asm);
      if (inT && zE <= zTop) return; towers.push({ core: c.i, k: 'ev', P: EP, expose: zE - zr, zTop: inT ? Math.max(zTop, zE) : zE, zRoof: EP.map(() => zr), mat: 'top', wallH: EP.map(() => zE - zr), A: Math.abs(area(EP)) }); });
    const t2 = towers.filter(x => x.core === c.i); cores.push({ i: c.i, key: c.key, t: c.t, P: O, h, hLine: h, stop: false, z0: fl(h).z, zU: zr, zT: Math.max(...t2.map(x => x.zTop)), flat: true, K: c.t === 'K', expose: 0, evExpose: 0, otherExpose: 0,
      pcs: [{ P: O, z: O.map(() => zr), F: [O] }], parts: [], towers: t2, zSlab: zs, zRoof: zr }); });
  /* 파라펫 변: 칸 변 중 같은 높이 이상인 다른 칸 · 코어와 겹치지 않는 변 (= 바깥이 낮음) */
  const solids = bays.map(b => ({ P: b.Q, z: b.zRoof })).concat(cores.map(c => ({ P: c.P, z: c.zRoof })));
  const outAt = p => { let z = -Infinity; solids.forEach(s => { if (pip(p, s.P)) z = Math.max(z, s.z); }); return z; };
  const paras = []; solids.forEach((s, si) => { const Q = s.P, sg = area(Q) > 0 ? 1 : -1; for (let j = 0; j < Q.length; j++) { const a = Q[j], b = Q[(j + 1) % Q.length], L = len(a, b); if (L < 50) continue;
      const t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [t[1] * sg, -t[0] * sg], m = Math.max(1, Math.ceil(L / 1200)); let run = null;
      for (let i = 0; i <= m; i++) { let low = false; if (i < m) { const q = [a[0] + t[0] * L * (i + 0.5) / m + n[0] * 60, a[1] + t[1] * L * (i + 0.5) / m + n[1] * 60]; low = outAt(q) < s.z - 1; }
        if (low && !run) run = i; if (!low && run != null) { const p0 = [a[0] + t[0] * L * run / m, a[1] + t[1] * L * run / m], p1 = [a[0] + t[0] * L * i / m, a[1] + t[1] * L * i / m];
          paras.push({ a: p0, b: p1, n, zRoof: s.z, zTop: s.z + pH, L: len(p0, p1), core: si >= bays.length ? cores[si - bays.length].i : null, own: si < bays.length ? bays[si].own : null }); run = null; } } } });
  /* 루프드레인: 높이 같은 칸 묶음 (라인 h)마다 n = max(2, ⌈A / 150㎡⌉), 가장 큰 칸부터 무게중심 */
  const byH = {}; bays.forEach(b => (byH[b.h] = byH[b.h] || []).push(b)); const drains = [];
  Object.entries(byH).forEach(([h, bs]) => { const A = bs.reduce((a, b) => a + Math.abs(area(b.Q)), 0), n = Math.max(2, Math.ceil(A / P.drain)); bs.slice().sort((x, y) => Math.abs(area(y.Q)) - Math.abs(area(x.Q))).slice(0, n).forEach(b => drains.push({ h: +h, P: cen(b.Q), bay: b.id })); });
  /* 요약 · 검사 */
  const roofA = bays.reduce((a, b) => a + Math.abs(area(b.Q)), 0) + cores.reduce((a, c) => a + Math.abs(area(c.P)), 0), towerA = towers.reduce((a, t) => a + t.A, 0);
  const paraL = paras.reduce((a, p) => a + p.L, 0), terrA = Math.max(0, roofA - towerA - paraL * P.terrEdge), bldA = opt.bldA || null;
  const tH = Math.max(0, ...towers.map(t => t.zTop - t.zRoof[0]));
  I('FLAT', '모든 지붕 = 평지붕 (칸 = 주호 조각, 접힘 없음)', bays.length > 0 && bays.every(b => b.planar), `칸 ${bays.length} · 지붕 ${(roofA / 1e6).toFixed(1)}㎡ · 마감 ${P.asm}mm`);
  I('RAIL', '파라펫 = 마감 지붕면 위 난간 ≥ 1.2m (시행령 40조 ①)', pH - P.para.coping >= P.rail, `파라펫 ${pH}mm (${mode === 'module' ? '모듈 ' + P.mod + ' 줄눈' : '전용 디테일'}) · 길이 ${(paraL / 1000).toFixed(1)}m`);
  I('TOWER', '계단실 옥탑: 높이 ≤ 12m · 수평투영 합 ≤ 건축면적 1/8 (시행령 119조 ① 5호 다목)', tH <= P.tower.maxH && (!bldA || towerA <= bldA * P.tower.ratio), `옥탑 ${towers.length} (${tScope === 'stair' ? '계단만 — 계단 + 홀은 1/8 넘음' : '계단 + 홀'}) · 높이 ${Math.round(tH)}mm · 합 ${(towerA / 1e6).toFixed(1)}㎡${bldA ? ' / 1/8 = ' + (bldA * P.tower.ratio / 1e6).toFixed(1) + '㎡' : ''}`);
  I('DRAIN', '루프드레인 1개 / ≤ 150㎡ · 묶음마다 2개 이상 (자리표시)', drains.length >= 2, `${drains.length}개 · 물매 1/${Math.round(1 / P.slope)}`);
  const sum = { name: name || '', kind: 'flat', bays: bays.length, units: X.units.length, roofA: roofA / 1e6, towerA: towerA / 1e6, towerH: tH, para: { h: pH, mode, L: paraL / 1000, n: paras.length }, terrA: terrA / 1e6, tScope, drains: drains.length, asm: P.asm, core: cores.map(c => ({ i: c.i, t: c.t, h: c.h, flat: true })) };
  const geo = { d: X.d, kind: 'flat', bays, cores, voids: [], stairs: [], towers, raise: {}, sky: [], upper: {}, terrMiss: [], fixed: [], day: null, fail: [], lockFix: [], forced: [], paras, drains, terr: { A: terrA / 1e6 } };
  return { inv, sum, geo };
}
const api = { P, solve, paraH, version: 'F1' };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ROOFFLAT = api;
})(typeof self !== 'undefined' ? self : this);
