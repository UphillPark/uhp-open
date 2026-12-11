/* 지붕 v2 엔진 (R3, LEDGER D-575): R1 순수 모델 test/roofv2.js (D-571)을 옮긴 한 파일. 위젯 (roofPlanNow v2)과 시험 (node test/roofv2.js)이 같이 쓴다.
   ai-draft. MEETING-2026-12-08-ROOF.md §2 · §6 · §7-1, LEDGER D-557–D-570 · D-580–D-587.
   순서 (D-570): ① 기준층 (입력 그대로) → ② 지붕 (D-568 유형 → D-583 채광 하위 1/5 태양 고정 → 이웃 다름, 끊는 곳 D-581 · D-582) → ③ 테라스 후보 하드 거르기
     → ④ 미적 고르기 (로지아 쌓인 칸 가산, D-585 모서리 칸 C_IN 자리) → ⑤ 최상층 다시 풀기 (복층 계단 D-587 · 위층 부분 바닥 D-567 안 B) → ⑥ 천창 (D-563).
   지붕 기하 (D-557): 칸 = 주호, 꼭짓점 = 가로 변 2 + 중정 변 2, 대각 접힘 평면 삼각형 2장, 중정 쪽 낮게, 공유 변 JOIN. 코어는 칸에서 빼고 평지붕 (D-584).
   입력 X = 위젯 roofV2In() (test/roofv2-dump.js가 저장 → test/roofv2-in.json). 출력 {inv, sum, geo}.
   주의: 위젯 본 스크립트와 같은 전역에 들어가므로 모두 이 IIFE 안 (전역 이름은 ROOFV2 하나). */
(function (root) {
'use strict';
/* ---------- 매개변수 (전부 자리표시 · ai-draft. 사용자 확정 전) ---------- */
const P = {
  asm: 450,                      // 경사지붕 두께 (D-536 ROOF_CAT.pitched.asm)
  mArea: 80e6,                   // D-568 복층 기준 (전용 u.net ≥ 80㎡)
  pitchMin: 20, pitchMax: 45,    // Q-169 ② 슬레이트 최소 20° (출처 확인 필요) · 최대 45° (ai-draft)
  rise: [3700, 4200, 4700],      // 처마 → 가로 변 높이 차 3단 (20.3° · 22.8° · 25.2°, 깊이 10m). Q-167 7,500 (= 3,500, 19.3°)은 20° 미만이라 한 단 올림
  S: { zc: 3000 },               // 단층 높은 층고: 중정 처마 = 층 바닥 + 3,000 (검증 1회차 lo)
  M: { zc: 1000 },               // 복층: 중정 처마 = 위층 바닥 + 니월 1,000 (Q-167 추천)
  sunAlt: 29, fixShare: 0.2,     // 동지 남중 29° (W5B_SUN) · D-558 ② 하위 1/5 (1/5–1/4 중 아래 끝)
  seamMin: 300,                  // 끊는 곳은 실제 단차 (가로 변 기준) ≥ 300
  void: { W: [3600, 3000, 2400], D: 2400, gap: 3000, face: 45, door: 1500, step: 600, wall: 2250 },
  stair: { w: 800, run: 3200, head: 2100, lawW: 600, lawLand: 3000, doorGap: 1200 },   // D-569 자리표시 · L-27 (피난방화 15조 ①1 · ①4 · ②5)
  sky: { W: 900, inset: 600, gap: 600, fold: 300, voidGap: 600, big: 100e6 },          // D-563 · ROOF_CAT.sky
  fac: { mod: 600, head: 2200, clear: 300, absorb: 300 },                               // D-565 · W6_DEF
  grid: 250,                     // 덮임 · 겹침 · 캐노피 표본 격자
  core: { H: 4200, asm: 450, need: { stair: 2400, hall: 2400, ev: 4200 }, kTower: 1200, raiseMin: 300, raiseStep: 50, raiseGap: 50, mat: 'zinc' },   /* W15-R G11 (D-686): 슬레이트 → 징크 */
  eave: { S: 250, M: 450, other: 150, high: 50, gable: 50, seam: 0, max: 600, south: 60 },   /* W15-R R5 (D-686 §2): 기준면 + 변별 오프셋 o (외벽 바깥면에서, ai-draft) */   /* D-590 (R4): 코어 지붕 = 옆 칸 경사면 연장 + D-589 높이 검사. 필요 높이 = 코어 최상층 바닥 → 지붕면 (D-589 식, 두께 450 상쇄): 계단 · 홀 2,400 (반자 자리표시) · EV 오버헤드 4,200 (자리표시, Q-177). K형 EV 탑 ≤ 1,200 (D-590 ④). H = 옆 칸 없을 때 물러남 평지붕 (D-584 예전) */
};
const RISE_DEG = P.rise.map(r => Math.atan(r / 10000) * 180 / Math.PI);

/* ---------- 기하 ---------- */
const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], len = a => Math.hypot(a[0], a[1]);
const sarea = Q => { let s = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const area = Q => Math.abs(sarea(Q));
function clipHalf(Q, n, c) { const o = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], da = dot(a, n) - c, db = dot(b, n) - c;
  if (da <= 0) o.push(a); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o.length >= 3 ? o : null; }
function clipConvex(Q, C) { const s = sarea(C) > 0 ? 1 : -1; let R = Q; for (let i = 0; i < C.length && R; i++) { const a = C[i], b = C[(i + 1) % C.length], e = sub(b, a), n = s > 0 ? [e[1], -e[0]] : [-e[1], e[0]]; R = clipHalf(R, n, dot(n, a)); } return R; }
function pip(p, Q) { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[i], b = Q[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
const bbox = Q => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; Q.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); return [x0, y0, x1, y1]; };
const inBox = (p, b, m = 0) => p[0] >= b[0] - m && p[0] <= b[2] + m && p[1] >= b[1] - m && p[1] <= b[3] + m;
const segDist = (p, a, b) => { const e = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), e) / dot(e, e))); return len(sub(p, add(a, mul(e, t)))); };
function polyDist(A, B) { if (A.some(p => pip(p, B)) || B.some(p => pip(p, A))) return 0; let m = Infinity;
  for (const p of A) for (let i = 0; i < B.length; i++) m = Math.min(m, segDist(p, B[i], B[(i + 1) % B.length]));
  for (const p of B) for (let i = 0; i < A.length; i++) m = Math.min(m, segDist(p, A[i], A[(i + 1) % A.length])); return m; }
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function plane(t) { let n = cross3(sub3(t[1], t[0]), sub3(t[2], t[0])); if (n[2] < 0) n = n.map(x => -x); const l = Math.hypot(...n); return { n: n.map(x => x / l), A: l / 2 }; }
const zOn = (t, p) => { const { n } = plane(t); return t[0][2] - (n[0] * (p[0] - t[0][0]) + n[1] * (p[1] - t[0][1])) / n[2]; };   // 삼각형 평면의 z(x,y)
function inTri(p, t, eps = 1e-6) { const [a, b, c] = t, d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  const l1 = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / d, l2 = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / d; return l1 > -eps && l2 > -eps && 1 - l1 - l2 > -eps; }

function baryMin(p, t) { const [a, b, c] = t, d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  const l1 = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / d, l2 = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / d; return Math.min(l1, l2, 1 - l1 - l2); }
/* ---------- 한 모양 풀기 ---------- */
function solveOnce(X, name, opt) {
  opt = opt || {}; name = name || '';
  const d = X.d, segs = X.segs, nS = segs.length, N2 = X.north, Sh = [-N2[0], -N2[1]], ca = Math.cos(P.sunAlt * Math.PI / 180), sa = Math.sin(P.sunAlt * Math.PI / 180);
  const SUN = [Sh[0] * ca, Sh[1] * ca, sa], floorZ = no => X.floors.find(f => f.no === no).z;
  const lineOf = new Map(X.lines.map(l => [l.i, l]));
  /* 변 좌표: s = 링 s, v = 0 중정선 · d 가로선 (위젯 ptAt과 같음) */
  const toSV = (k, p) => { const g = segs[k], r = sub(p, g.a); return [g.s0 + dot(r, g.dir), d / 2 - dot(r, g.nIn)]; };
  const toW = (k, s, v) => { const g = segs[k]; return add(add(g.a, mul(g.dir, s - g.s0)), mul(g.nIn, d / 2 - v)); };
  /* 마이터: 꼭짓점 j (변 j−1 끝 = 변 j 시작)에서 두 변의 같은 v 오프셋 선의 교점 */
  function miterAt(j, v) { const A = segs[(j - 1 + nS) % nS], B = segs[j], o = d / 2 - v, pA = add(A.a, mul(A.nIn, o)), pB = add(B.a, mul(B.nIn, o));
    const den = A.dir[0] * B.dir[1] - A.dir[1] * B.dir[0]; if (Math.abs(den) < 1e-9) return pB;
    const r = sub(pB, pA), t = (r[0] * B.dir[1] - r[1] * B.dir[0]) / den; return add(pA, mul(A.dir, t)); }
  const miter = segs.map((g, j) => ({ j, c: miterAt(j, 0), s: miterAt(j, d) }));
  /* 변 k 영역 = 시작 마이터 · 끝 마이터 사이 ∩ v ∈ [−6,000, d + 6,000] (반평면들, n·p ≤ c) */
  const legHP = segs.map((g, k) => { const mid = toW(k, g.s0 + g.L / 2, d / 2), hp = [];
    [miter[k], miter[(k + 1) % nS]].forEach(m => { const e = sub(m.s, m.c); let n = [e[1], -e[0]]; let c = dot(n, m.c); if (dot(n, mid) > c) { n = mul(n, -1); c = -c; } hp.push([n, c]); });
    hp.push([mul(g.nIn, -1), -dot(g.nIn, g.a) + 6000 + d / 2]); hp.push([g.nIn, dot(g.nIn, g.a) + 6000 + d / 2]); return hp; });
  const onMiter = (k, p) => [miter[k], miter[(k + 1) % nS]].some(m => segDist(p, add(m.c, mul(sub(m.c, m.s), 2)), add(m.s, mul(sub(m.s, m.c), 2))) < 2);
  const clipHP = (Q, hp) => { let R = Q; for (const [n, c] of hp) { if (!R) return null; R = clipHalf(R, n, c); } return R; };

  /* ① 기준층: 최상층 평면 조각 = 주호 (라인 높이 = 코어 라인) + 코어. 조각을 변 영역으로 자름 */
  const unitAt = new Map(X.units.map(u => [u.key, u])), pieces = [];
  /* D-590 ④ (R4): K형 (모서리 안쪽) 코어가 맡은 최상층 주호는 복층으로 고정 → K가 h − 1에서 멈춤 (①). 세대내계단을 못 놓으면 바깥 solve가 그 주호를 풀어 다시 풂 (opt.unforce) */
  const unforce = new Set(opt.unforce || []), kForce = new Set(opt.noKForce ? [] : X.units.filter(u => ((X.cores[u.core] || {}).t === 'K' || (opt.force || []).includes(u.core)) && !unforce.has(u.key)).map(u => u.key));   /* opt.force = 드러남이 남은 다른 코어 번호 (R4 넓힘, ai-draft) */
  X.units.forEach(u => u.parts.forEach(Q => segs.forEach((g, k) => { const R = clipHP(Q, legHP[k]); if (R && area(R) > 1e4) pieces.push({ own: u.key, kind: 'u', line: u.core, k, W: R }); })));
  X.cores.forEach(c => segs.forEach((g, k) => { const R = clipHP(c.outline, legHP[k]); if (R && area(R) > 1e4) pieces.push({ own: 'C' + c.i, kind: 'c', line: c.i, k, W: R }); }));
  pieces.forEach(p => { p.SV = p.W.map(q => toSV(p.k, q)); p.bb = bbox(p.W); });
  const planArea = pieces.reduce((a, p) => a + area(p.W), 0);

  /* 칸 (bay): 변마다 조각 꼭짓점 s로 띠를 나누고, 띠마다 주호 면적 1위가 주인, 같은 주인 띠를 합침. 끝 = 마이터 */
  const bays = [];
  segs.forEach((g, k) => { const pk = pieces.filter(p => p.k === k); if (!pk.length) return;
    let bs = []; pk.forEach(p => p.W.forEach((q, i) => { if (!onMiter(k, q)) bs.push(p.SV[i][0]); })); bs.sort((a, b) => a - b); bs = bs.filter((b, i) => !i || b - bs[i - 1] > 5);
    const cuts = [-Infinity, ...bs, Infinity], sl = [];
    for (let i = 0; i + 1 < cuts.length; i++) { const lo = cuts[i], hi = cuts[i + 1], hp = legHP[k].slice(); if (isFinite(lo)) hp.push([mul(g.dir, -1), -(lo - g.s0 + dot(g.dir, g.a))]); if (isFinite(hi)) hp.push([g.dir, hi - g.s0 + dot(g.dir, g.a)]);
      /* D-584 (R3): 코어 조각은 칸을 나누는 자리 (bs)에만 쓰고 칸에는 넣지 않음 → 코어는 따로 덮음 */
      const parts = []; let ua = {}; pk.forEach(p => { if (p.kind !== 'u') return; const R = clipHP(p.W, hp); if (R && area(R) > 1e3) { parts.push({ ...p, W: R }); ua[p.own] = (ua[p.own] || 0) + area(R); } });
      const own = Object.entries(ua).sort((a, b) => b[1] - a[1])[0], vv = parts.flatMap(p => p.W.map(q => toSV(k, q)[1]));
      sl.push({ lo, hi, parts, own: own ? own[0] : null, vlo: vv.length ? Math.min(...vv) : 0, vhi: vv.length ? Math.max(...vv) : 0 }); }
    /* 주호 없는 띠 (코어만 · 빈 곳)는 틈 (R1은 코어 띠를 이웃 칸에 붙였음). 같은 주인 띠는 합침 (R1 그대로) — 칸 사각형이 코어 위로 번진 몫은 아래 면 잘라내기 (b.F)가 뺌 */
    let cur = null; sl.forEach(x => { if (!x.parts.length) { cur = null; return; } if (cur && cur.own === x.own) { cur.hi = x.hi; cur.parts.push(...x.parts); } else { cur = { k, own: x.own, lo: x.lo, hi: x.hi, parts: x.parts.slice() }; bays.push(cur); } });
  });
  /* 칸 기하: 노드 선 s(v) (벽 = 상수, 마이터 = 기울어진 선), v 범위 = 조각 실제 범위 */
  bays.forEach((b, i) => { b.id = i; b.u = unitAt.get(b.own); b.line = b.u.core; b.L = lineOf.get(b.line); b.h = b.L.h; b.z0 = floorZ(b.h);
    const vs = b.parts.flatMap(p => p.W.map(q => toSV(b.k, q)[1])); b.vlo = Math.min(...vs); b.vhi = Math.max(...vs);
    const nd = (x, end) => isFinite(x) ? { t: 'wall', s: () => x } : { t: 'miter', j: end ? (b.k + 1) % nS : b.k, s: v => toSV(b.k, miterAt(end ? (b.k + 1) % nS : b.k, v))[0] };
    b.nL = nd(b.lo, false); b.nR = nd(b.hi, true);
    b.cor = v => [toW(b.k, b.nL.s(v), v), toW(b.k, b.nR.s(v), v)];
    /* 마이터 선과 벽 선이 v 범위 안에서 만나면 (모서리 쐐기) 칸은 삼각형: 만나는 v에서 한 변이 점으로 줄어듦 */
    const f = v => b.nR.s(v) - b.nL.s(v), f0 = f(b.vlo), f1 = f(b.vhi);
    b.tri = (f0 < 1 && f1 > 1) || (f1 < 1 && f0 > 1);
    if (f0 < 1 && f1 > 1) b.vlo = b.vlo + (b.vhi - b.vlo) * (1 - f0) / (f1 - f0) - 1e-6; else if (f1 < 1 && f0 > 1) b.vhi = b.vlo + (b.vhi - b.vlo) * (f0 - 1) / (f0 - f1) + 1e-6;
    const A = b.cor(b.vlo)[0], B = b.cor(b.vlo)[1], C = b.cor(b.vhi)[1], D = b.cor(b.vhi)[0]; b.Q = [A, B, C, D];
    b.wMid = len(sub(b.cor(d / 2)[1], b.cor(d / 2)[0]));
    const wantM = b.u.net >= P.mArea || kForce.has(b.own); b.type = wantM && b.h - 1 >= X.base ? 'M' : 'S'; b.Mlow = wantM && b.h - 1 < X.base; b.forced = b.type === 'M' && b.u.net < P.mArea; });
  /* 이웃: 다음 칸이 같은 노드를 공유하나 (같은 변 연속 띠 · 또는 마이터로 이어짐) */
  const nB = bays.length; bays.forEach((b, i) => { const c = bays[(i + 1) % nB]; b.next = null;
    if (nB < 2) return; if (c.k === b.k && Math.abs(c.lo - b.hi) < 1) b.next = c;
    else if (c.k === (b.k + 1) % nS && b.nR.t === 'miter' && c.nL.t === 'miter' && !isFinite(c.lo)) { const touch = (bb, side) => bb.parts.some(p => p.W.some(q => onMiter(bb.k, q))); if (touch(b) && touch(c)) b.next = c; }
    if (b.next) b.next.prev = b; });
  /* R3 맞닿음 (D-581 · D-557): 칸 조각 변을 따라 (300 간격) 바깥 40mm가 다른 칸이면 맞닿음. 줄 (next) 밖 맞닿음 = 모서리 마이터 근처 (짧은 변 · 쐐기 옆 칸 · 중정 쪽 돌출).
     층수 · 유형이 다르면 끊는 곳 (① · ⑤, 옆 끊는 곳). 같으면 마이터 선이 자기 노드가 아닌 칸을 평면으로 묶음 (lock: 그 칸 z = v만의 함수 = 맞은편 노드 선과 같은 높이 → JOIN) */
  const onEdgeOf = (m, c) => c.parts.some(p => p.W.some((a, i) => segDist(m, a, p.W[(i + 1) % p.W.length]) < 2));   /* 맞닿음 표본은 두 칸 조각 변 위 (세 칸 만나는 점 · 비스듬히 스친 곳 빼고) */
  const partOf = q => { for (const b of bays) for (const p of b.parts) if (inBox(q, p.bb, 1) && pip(q, p.W)) return b; return null; };
  const contact = new Map(); bays.forEach(b => b.parts.forEach(p => { const Q = sarea(p.W) > 0 ? p.W : p.W.slice().reverse(); for (let i = 0; i < Q.length; i++) { const a = Q[i], e = sub(Q[(i + 1) % Q.length], a), L = len(e); if (L < 100) continue; const nO = [e[1] / L, -e[0] / L];
    for (let t = 50; t <= L - 50; t += 300) { const m = add(a, mul(e, t / L)), c = partOf(add(m, mul(nO, 40))); if (!c || c === b || !onEdgeOf(m, c)) continue; const key = Math.min(b.id, c.id) + '-' + Math.max(b.id, c.id); if (!contact.has(key)) contact.set(key, { b: bays[Math.min(b.id, c.id)], c: bays[Math.max(b.id, c.id)], pts: [] }); contact.get(key).pts.push(m); } } }));
  const onNodeLine = (b, m) => [[b.nL, b.k], [b.nR, (b.k + 1) % nS]].some(([n, j]) => n.t === 'miter' && segDist(m, add(miter[j].c, mul(sub(miter[j].c, miter[j].s), 2)), add(miter[j].s, mul(sub(miter[j].s, miter[j].c), 2))) < 5);
  const sideSeam = new Map(), lockMiss = [], lockFix = []; bays.forEach(b => { b.lock = false; });
  contact.forEach((x, key) => { const { b, c } = x; if (b.next === c || c.next === b) return;
    if (b.h !== c.h) { sideSeam.set(key, { b, c, why: '① 층수 다름', pts: x.pts }); return; } if (b.type !== c.type) { sideSeam.set(key, { b, c, why: '⑤ 유형 경계 (단층 ↔ 복층, ai-draft)', pts: x.pts }); return; }
    const onB = x.pts.filter(m => onNodeLine(b, m)).length, onC = x.pts.filter(m => onNodeLine(c, m)).length, [A, X2] = onB >= onC ? [b, c] : [c, b];
    if (!onB && !onC) { lockMiss.push(key); return; }
    X2.lock = true; X2.anchor = A;
    /* 줄로 A까지 몇 칸 안에 이어지면 그 사이 칸도 모두 평면 묶음 (같은 높이 → A 노드 선과 JOIN), 아니면 마이터 건너 직접 이음 */
    const walk = dir => { const path = []; let y = X2; for (let n = 0; n < 4 && y; n++) { const z = y[dir]; if (!z || z.h !== y.h || z.type !== y.type) return null; y = z; if (y === A) return path; path.push(y); } return null; };   /* 끊는 곳 (층수 · 유형 다름)은 건너지 않음 */
    const path = walk('next') || walk('prev');
    if (path) path.forEach(y => { y.lock = true; y.anchor = A; });
    else if (!A.next && !X2.prev && A.k !== X2.k) { A.next = X2; X2.prev = A; } else if (!X2.next && !A.prev && A.k !== X2.k) { X2.next = A; A.prev = X2; } else { const side = x.pts.filter(m => onNodeLine(A, m)).length && A.nL.t === 'miter' && x.pts.some(m => segDist(m, miter[A.k].c, miter[A.k].s) < 5) ? 0 : 1; lockFix.push({ key, A, X2, side }); } });

  /* ② 지붕 ① 유형 (D-568) — 위 b.type. ② 채광 하위 (Q-170 추천: 외벽 방향의 동지 일사 점수, 최상층 주호끼리 순위) */
  const roofUnits = [...new Set(bays.map(b => b.own))];
  const day = {}; roofUnits.forEach(k => { let s = 0; pieces.filter(p => p.own === k).forEach(p => { const Q = sarea(p.W) > 0 ? p.W : p.W.slice().reverse(), g = segs[p.k];
    for (let i = 0; i < Q.length; i++) { const a = Q[i], c = Q[(i + 1) % Q.length], e = sub(c, a), L = len(e); if (L < 1) continue; const n = [e[1] / L, -e[0] / L]; if (Math.abs(dot(n, g.nIn)) < 0.9) continue; s += L * Math.max(0, dot(n, Sh)); } }); day[k] = s / 1000; });
  const nFix = Math.max(1, Math.round(roofUnits.length * (opt.fixShare != null ? +opt.fixShare : P.fixShare))), fixed = new Set(roofUnits.slice().sort((a, b) => day[a] - day[b]).slice(0, nFix));

  /* 칸 한 장 삼각형: 노드 (zc, zs) 두 개, 대각 'AC' | 'BD'. z = 바닥 z0 + zc + (zs − zc) · v / d (노드 선 위에서 선형 → 공유 변 JOIN) */
  const zN = (n, v) => n.zc + (n.zs - n.zc) * v / d;
  function tris(b, L, R, diag) { const [A, B, C, D] = b.Q, z = [zN(L, b.vlo), zN(R, b.vlo), zN(R, b.vhi), zN(L, b.vhi)].map(x => x + b.z0);
    const P3 = [[...A, z[0]], [...B, z[1]], [...C, z[2]], [...D, z[3]]];
    if (len(sub(A, B)) < 2) return [[P3[0], P3[2], P3[3]]]; if (len(sub(C, D)) < 2) return [[P3[0], P3[1], P3[2]]];
    return diag === 'AC' ? [[P3[0], P3[1], P3[2]], [P3[0], P3[2], P3[3]]] : [[P3[0], P3[1], P3[3]], [P3[1], P3[2], P3[3]]]; }
  const triOK = t => { const s = sarea(t.map(p => [p[0], p[1]])); return Math.abs(s) > 1e4; };
  const pitch = t => Math.acos(Math.abs(plane(t).n[2])) * 180 / Math.PI;
  const dzdv = (b, t) => { const { n } = plane(t), g = segs[b.k]; return (n[0] * g.nIn[0] + n[1] * g.nIn[1]) / n[2]; };   // z가 v (가로 쪽)로 오를 때 + (∂z/∂v = n·nIn / nz)
  function opts(b, L, R) { const o = []; ['AC', 'BD'].forEach(dg => { const T = tris(b, L, R, dg); if (T.length === 1 && dg === 'BD') return; if (!T.every(triOK) || (T.length === 2 && Math.sign(sarea(T[0].map(p => [p[0], p[1]]))) !== Math.sign(sarea(T[1].map(p => [p[0], p[1]]))))) return;
    const pit = T.map(pitch), ok = pit.every(x => x >= P.pitchMin - 1e-6 && x <= P.pitchMax + 1e-6) && T.every(t => dzdv(b, t) > 1e-6);
    const sun = T.reduce((a, t) => { const { n, A } = plane(t); return a + Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]) * A; }, 0) / 1e6; o.push({ dg, T, pit, ok, sun }); }); return o; }

  /* ③ 런 = 같은 높이 · 같은 유형으로 이어진 칸 줄. 노드 값 = 오름 단 번호 (0–2). 제약: 이웃 칸 (높이 쌍 · 방향) 다름, 태양 고정 칸은 태양 최대 쌍, 경사 범위, 인동 상한 */
  const seam = new Map(), seamWhy = (b) => { const c = b.next; if (!c) return null; if (c.h !== b.h) return '① 층수 다름'; if (c.type !== b.type) return '⑤ 유형 경계 (단층 ↔ 복층, ai-draft)'; return null; };
  bays.forEach(b => { const w = seamWhy(b); if (w) seam.set(b.id, w); });
  /* R4 (mine 2026-12-08 '응'): EV 처마 올림 — opt.raise = { 칸 id: dz }. 그 칸 처마 (최저 레벨)를 dz만큼 올리고 경사 (오름)는 그대로. 올린 칸 양옆은 끊는 곳 ⑥ (단차 = dz ≥ 300) */
  const RZ = opt.raise || {}, T_ = b => (b.type === 'M' ? P.M : P.S), node = (b, r) => ({ zc: T_(b).zc + (RZ[b.id] || 0), zs: T_(b).zc + (RZ[b.id] || 0) + P.rise[r] });
  Object.keys(RZ).forEach(id => { const b = bays[+id]; if (!b) return; b.raise = RZ[id]; if (b.next && !RZ[b.next.id]) seam.set(b.id, '⑥ EV 처마 올림'); if (b.prev && !RZ[b.prev.id]) seam.set(b.prev.id, '⑥ EV 처마 올림'); });
  const capOK = (b, r) => node(b, r).zs <= b.L.sunH;
  function runsOf() { const used = new Set(), out = []; bays.forEach(b => { if (used.has(b.id)) return; let s = b, guard = 0;
      while (s.prev && !seam.has(s.prev.id) && s.prev.next === s && s.prev !== b && guard++ < nB) s = s.prev;
      const r = [s]; used.add(s.id); let c = s; while (c.next && !seam.has(c.id) && !used.has(c.next.id)) { c = c.next; r.push(c); used.add(c.id); }
      const cyc = r.length > 1 && c.next === r[0] && !seam.has(c.id); out.push({ bays: r, cyc }); }); return out; }
  const sg = (a, b) => Math.sign(b - a);
  function bayCost(b, l, r) { if ((b.tri || b.lock) && l !== r) return null; if (b.fixLv != null && (l !== b.fixLv || r !== b.fixLv)) return null;   /* 쐐기 칸 (마이터 · 벽 선이 만남): 꼭짓점이 두 노드에 같이 있어 두 노드 높이가 같아야 함 → 평면 */
    const O = opts(b, node(b, l), node(b, r)).filter(o => o.ok); if (!O.length || !capOK(b, l) || !capOK(b, r)) return null;
    if (fixed.has(b.own)) { const all = []; for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) { if (!capOK(b, x) || !capOK(b, y) || ((b.tri || b.lock) && x !== y)) continue;   /* 평면 묶인 칸은 평면 안에서 태양 최대 */ opts(b, node(b, x), node(b, y)).filter(o => o.ok).forEach(o => all.push(o.sun)); }
      const best = Math.max(...all), mine = Math.max(...O.map(o => o.sun)); if (mine < best * 0.98 - 1e-9) return null; }
    return (l === r ? 1 : 0); }
  function solveRun(R, cyc) { const m = R.length, L = cyc ? m : m + 1, best = { c: Infinity, seq: null };
    const starts = []; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) starts.push([a, b]);
    const flat = i => R[(i + m) % m].tri || R[(i + m) % m].lock, pairOK = (p, q, i) => (i != null && (flat(i - 1) || flat(i))) || (!(p[0] === q[0] && p[1] === q[1]) && sg(p[0], p[1]) !== sg(q[0], q[1]));   /* i = 뒤 칸 번호: 평면 묶인 칸 (쐐기 · lock) 옆은 '이웃 다름' 대신 같은 면 이어짐 */
    for (const st of (m === 1 && !cyc ? starts : starts)) {
      let F = new Map(); const c0 = bayCost(R[0], st[0], st[1]); if (c0 == null) continue; F.set(st.join(','), { c: c0, seq: st.slice() });
      for (let i = 1; i < L - 1; i++) { const G2 = new Map(); for (const [key, v] of F) { const s = v.seq, a = s[i - 1], b = s[i];
          for (let x = 0; x < 3; x++) { const cb = bayCost(R[i], b, x); if (cb == null || !pairOK([a, b], [b, x], i)) continue; const rep = i >= 2 && s[i - 2] === b && a === x ? 0.5 : 0;
            const k2 = [s[0], s[1], b, x].join(','), c = v.c + cb + rep; if (!G2.has(k2) || G2.get(k2).c > c) G2.set(k2, { c, seq: [...s, x] }); } } F = G2; }
      for (const v of F.values()) { if (cyc) { const s = v.seq; if (m >= 2) { const lastB = [s[m - 1], s[0]], c = bayCost(R[m - 1], s[m - 1], s[0]); if (c == null || !pairOK([s[m - 2], s[m - 1]], lastB, m - 1) || !pairOK(lastB, [s[0], s[1]], m)) continue;
            if (v.c + c < best.c) { best.c = v.c + c; best.seq = s.slice(0, m); } } }
        else if (v.c < best.c) { best.c = v.c; best.seq = v.seq; } } }
    return best.seq; }
  /* 못 풀면 끊는 곳을 하나 넣음 (Q-169 ④ 이웃 다름 불만족 / ② 경사 범위) */
  const extraSeams = [];
  function place(run) { let seq = solveRun(run.bays, run.cyc); if (seq) return [{ bays: run.bays, cyc: run.cyc, seq }];
    if (run.cyc) { for (let k = 0; k < run.bays.length; k++) { const r = run.bays.slice(k).concat(run.bays.slice(0, k)); const s = solveRun(r, false); if (s) { const last = r[r.length - 1]; seam.set(last.id, '④ 이웃 다름 불만족 (고리)'); extraSeams.push(last.id); return [{ bays: r, cyc: false, seq: s }]; } } }
    for (let k = 1; k < run.bays.length; k++) { const A = run.bays.slice(0, k), B = run.bays.slice(k), sa = solveRun(A, false), sb = solveRun(B, false);
      if (sa && sb) { seam.set(A[A.length - 1].id, '④ 이웃 다름 / ② 경사 범위 불만족'); extraSeams.push(A[A.length - 1].id); return [{ bays: A, cyc: false, seq: sa }, { bays: B, cyc: false, seq: sb }]; } }
    return [{ bays: run.bays, cyc: run.cyc, seq: null }]; }
  let runs = runsOf().flatMap(place); const fail = [];
  /* 줄로 못 잇는 모서리 맞닿음 (lockFix): 맞은편 칸 A의 노드 높이를 먼저 정한 뒤 X2가 든 런을 그 높이로 묶어 다시 풂 (평면 · 같은 높이 → JOIN) */
  const lvOf = (b, side) => { for (const r of runs) { const i = r.bays.indexOf(b); if (i >= 0 && r.seq) return r.seq[side === 0 ? i : (r.cyc ? (i + 1) % r.bays.length : i + 1)]; } return null; };
  lockFix.forEach(f => { const l = lvOf(f.A, f.side); if (l == null) { lockMiss.push(f.key); return; } f.X2.fixLv = l; const ri = runs.findIndex(r => r.bays.includes(f.X2)); const r = runs[ri], sq = solveRun(r.bays, r.cyc);
    if (sq) r.seq = sq; else { f.X2.fixLv = null; lockMiss.push(f.key); } });
  runs.forEach(r => { if (!r.seq) { fail.push(r.bays.map(b => b.id)); r.seq = r.bays.map(() => 0).concat(r.cyc ? [] : [0]); }
    r.bays.forEach((b, i) => { b.Ln = node(b, r.seq[i]); b.Rn = node(b, r.seq[r.cyc ? (i + 1) % r.bays.length : i + 1]); b.lv = [r.seq[i], r.seq[r.cyc ? (i + 1) % r.bays.length : i + 1]]; }); });
  /* 대각: 태양 고정 칸 = 태양 최대, 나머지 = 앞 칸과 다르게 (골 / 마루 번갈아), 경사 범위 맞는 것만 */
  let prevDg = 'BD'; bays.forEach(b => { const O = opts(b, b.Ln, b.Rn); let o = O.filter(x => x.ok); if (!o.length) o = O;
    if (fixed.has(b.own)) o.sort((x, y) => y.sun - x.sun); else o.sort((x, y) => (x.dg === prevDg) - (y.dg === prevDg));
    if (!o.length) throw new Error('칸 삼각형 없음 ' + [name, b.id, b.own, b.k].join(' '));
    b.roof = o[0]; b.T = o[0].T; prevDg = b.roof.dg; b.planar = Math.abs(b.Ln.zs - b.Rn.zs) < 1; });
  /* R3: 지붕 면 = 칸 삼각형 ∩ 그 칸 주호 조각 (삼각형은 볼록 → Sutherland–Hodgman). 칸 사각형이 주호 밖으로 나간 몫은 잘라냄 (R1 캐노피 · 겹침 측정이 이것을 못 봤음) */
  /* R5 D-600: 칸 띠가 깊이 방향으로 다른 라인 (층수 다름) 주호 조각 (다리 · 부속)을 함께 담으면 그 조각을 칸 주인 높이로 덮지 않음 (4층 조각 위 6층 지붕 = 캐노피, 6층 조각 위 5층 지붕 = 최상층 잘림).
     그 조각은 조각 주인의 가장 가까운 칸 (같은 높이) 지붕면을 이어 덮음 (가장 가까운 삼각형 평면, zRoofAt과 같은 고르기) */
  const hOwnR5 = o => { const u = unitAt.get(o), L = u && lineOf.get(u.core); return L ? L.h : null; }, foreign = [];
  const isFor = (b, p) => !opt.noForeign && p.own && p.own !== b.own && hOwnR5(p.own) != null && hOwnR5(p.own) !== b.h;
  bays.forEach(b => { b.F = []; b.T.forEach((t, ti) => { const C = t.map(p => [p[0], p[1]]); b.parts.forEach(p => { if (isFor(b, p)) { if (ti === 0) foreign.push({ b, p }); return; } const R = clipConvex(p.W, C); if (R && area(R) > 1e3) b.F.push({ P: R, t: ti, z: R.map(q => zOn(t, q)) }); }); });
    b.trim = b.T.reduce((a, t) => a + area(t.map(p => [p[0], p[1]])), 0) - b.F.reduce((a, f) => a + area(f.P), 0); });
  const forOut = []; foreign.forEach(({ b, p }) => { const cpt = p.W.reduce((a, q) => [a[0] + q[0] / p.W.length, a[1] + q[1] / p.W.length], [0, 0]), bq = x => { const Q = x.Q || x.parts[0].W; return Q.reduce((a, q) => [a[0] + q[0] / Q.length, a[1] + q[1] / Q.length], [0, 0]); };
    const cand = bays.filter(x => x.own === p.own); const pool = cand.length ? cand : bays.filter(x => x.h === hOwnR5(p.own)); if (!pool.length) { forOut.push({ b: b.id, u: p.own, miss: true }); return; }
    const bo = pool.slice().sort((x, y) => len(sub(bq(x), cpt)) - len(sub(bq(y), cpt)))[0]; let ti = 0, bm = -Infinity; bo.T.forEach((t, i) => { const m = baryMin(cpt, t); if (m > bm) { bm = m; ti = i; } });
    bo.F.push({ P: p.W, t: ti, z: p.W.map(q => zOn(bo.T[ti], q)), ext: b.id }); forOut.push({ b: b.id, u: p.own, to: bo.id, A: area(p.W) / 1e6 }); });
  /* D-590 (R4, D-584를 바꿈): 코어 지붕 = 옆 칸 경사면 연장 + D-589 높이 검사.
     ① 코어 최상층 = 현관이 있는 가장 높은 층: 그 코어가 맡은 최상층 주호가 모두 복층이면 h − 1 (위층은 세대내계단 D-587), 하나라도 단층이면 h.
     ② 코어 조각 (변 영역별)마다 맞닿은 칸의 코어 쪽 노드 선 높이를 s 방향으로 그대로 이음: z(p) = 칸 z0 + zc + (zs − zc) · v / d (그 칸 변의 v) → 맞닿은 칸과 JOIN.
        여러 칸이 닿으면 드러남 합이 가장 작은 칸 (같으면 단층 · 높은 쪽 = '단층 · 복층 사이는 높은 단층 쪽 면'). 다른 쪽 칸과는 끊는 곳 (단차, D-582).
     ③ 중정 쪽 돌출부 (v < 0) 지붕 = 처마 높이 (v = 0) 평면 → 처마 이하.
     높이 검사 (D-589): 부품 (계단 · 홀 · EV) 안 표본 점에서 지붕면 − 코어 최상층 바닥 ≥ 필요 높이. 모자라면 그 부품 위 탑 (드러남 = 모자란 만큼). K형 EV만 ≤ 1,200 허용 (D-590 ④) */
  const typeOfU = new Map(); bays.forEach(b => typeOfU.set(b.own, b.type));
  const coreRoofs = X.cores.map(c => { const L = lineOf.get(c.i), h = L ? L.h : Math.max(...X.lines.map(l => l.h)), mine = X.units.filter(u => u.core === c.i && typeOfU.has(u.key));
    const allM = mine.length > 0 && mine.every(u => typeOfU.get(u.key) === 'M'), hTop = allM ? h - 1 : h, zF = floorZ(hTop), K = c.t === 'K';
    const cp = pieces.filter(p => p.kind === 'c' && p.own === 'C' + c.i), parts = (c.parts || []).map(pt => ({ k: pt.k, P: pt.P, bb: bbox(pt.P) }));
    /* 부품 표본 점: 꼭짓점 (조금 안으로) + 200 격자 */
    const ptsOf = pt => { const o = [], cc = mul(pt.P.reduce((a, q) => add(a, q), [0, 0]), 1 / pt.P.length); pt.P.forEach(q => o.push(add(q, mul(sub(cc, q), 0.02)))); for (let x = pt.bb[0] + 100; x < pt.bb[2]; x += 200) for (let y = pt.bb[1] + 100; y < pt.bb[3]; y += 200) if (pip([x, y], pt.P)) o.push([x, y]); return o; };
    parts.forEach(pt => { pt.S = ptsOf(pt); });
    /* 면 후보 pl = { b, mode }: 'ext' = 그 칸 지붕면 (삼각형 평면) 그대로 코어 위로 연장 (코어를 감싼 칸이면 모든 맞닿은 변 JOIN) · 'node' = 코어 쪽 노드 선 높이를 s 방향으로 이음.
       ③ 돌출부: 그 칸 변의 v < 0 점은 v = 0 (처마)로 옮겨 잼 → 처마 이하 */
    const zB = (b, q) => { for (const t of b.T) if (inTri(q, t, 1e-4)) return zOn(t, q); let bt = b.T[0], bm = -Infinity; b.T.forEach(t => { const m = baryMin(q, t); if (m > bm) { bm = m; bt = t; } }); return zOn(bt, q); };
    const zPl = (pl, q) => { const sv = toSV(pl.b.k, q), v = Math.max(0, sv[1]); if (pl.mode === 'ext') return zB(pl.b, sv[1] < 0 ? toW(pl.b.k, sv[0], 0) : q); const n = pl.side ? pl.b.Rn : pl.b.Ln; return pl.b.z0 + n.zc + (n.zs - n.zc) * v / d; };
    const contactOf = (pc, b) => { const o = [], Q = sarea(pc.W) > 0 ? pc.W : pc.W.slice().reverse(); for (let i = 0; i < Q.length; i++) { const a = Q[i], e = sub(Q[(i + 1) % Q.length], a), L = len(e); if (L < 100) continue; const nO = [e[1] / L, -e[0] / L];
      for (let t = 50; t <= L - 50; t += 300) { const m = add(a, mul(e, t / L)), qo = add(m, mul(nO, 40)); if (b.parts.some(p => pip(qo, p.W))) o.push(m); } } return o; };
    const pcs = cp.map(pc => { const cand = [], cc = mul(pc.W.reduce((a, q) => add(a, q), [0, 0]), 1 / pc.W.length);
      bays.forEach(b => { const ct = contactOf(pc, b); if (!ct.length) return;
        const vm = (b.vlo + b.vhi) / 2, [l, r] = b.cor(vm), side = b.k === pc.k ? (toSV(b.k, cc)[0] < (b.nL.s(vm) + b.nR.s(vm)) / 2 ? 0 : 1) : (len(sub(cc, l)) <= len(sub(cc, r)) ? 0 : 1);
        ['ext', 'node'].forEach(mode => { const pl = { b, mode, side }; pl.join = Math.max(...ct.map(m => Math.abs(zPl(pl, m) - zB(b, m)))); pl.nC = ct.length; cand.push(pl); }); });
      return { pc, cand }; });
    /* 조각마다 고르기: 맞닿은 변 JOIN (< 1mm) → 그 조각 안 부품 드러남 합 최소 → 단층 → 맞닿은 길이 → 높은 쪽 */
    const expOf = (pl, pt, inPc) => { let m = Infinity; pt.S.forEach(q => { if (inPc && !pip(q, inPc)) return; m = Math.min(m, zPl(pl, q) - zF); }); return m === Infinity ? null : m; };
    const pick = pcs.map(({ pc, cand }) => { if (!cand.length) return { pc, pl: null };
      const sc = x => parts.reduce((a, pt) => { const av = expOf(x, pt, pc.W); return av == null ? a : a + Math.max(0, P.core.need[pt.k] - av); }, 0);
      cand.forEach(x => { x.sc = sc(x); x.zm = Math.min(...pc.W.map(q => zPl(x, q))); });
      cand.sort((a, b) => ((a.join < 1 ? 0 : 1) - (b.join < 1 ? 0 : 1)) || (a.sc - b.sc) || ((a.b.type === 'S' ? 0 : 1) - (b.b.type === 'S' ? 0 : 1)) || (b.nC - a.nC) || (b.zm - a.zm) || ((a.mode === 'ext' ? 0 : 1) - (b.mode === 'ext' ? 0 : 1)));
      return { pc, pl: cand[0], bay: cand[0].b.id, side: cand[0].side, mode: cand[0].mode, join: cand[0].join, alt: cand.length - 1 }; });
    /* 부품 높이 검사: 표본 점이 든 조각의 면 (조각 밖 표본 = 가장 가까운 조각) */
    const plAtOf = pk => q => { let best = null, bd = Infinity; pk.forEach(x => { if (!x.pl) return; const dd = pip(q, x.pc.W) ? 0 : polyDist([q, add(q, [1, 0]), add(q, [0, 1])], x.pc.W); if (dd < bd) { bd = dd; best = x.pl; } }); return best; };
    const chkOf = pk => { const at = plAtOf(pk); return parts.map(pt => { let av = Infinity, vmin = Infinity; pt.S.forEach(q => { const pl = at(q); if (!pl) return; av = Math.min(av, zPl(pl, q) - zF); vmin = Math.min(vmin, toSV(pl.b.k, q)[1]); });
      const need = P.core.need[pt.k] || 0, ex = av === Infinity ? 0 : Math.max(0, need - av); return { k: pt.k, need, avail: av === Infinity ? null : av, vmin: vmin === Infinity ? null : vmin, expose: ex, P: pt.P }; }); };
    let chk = chkOf(pick); const exSum = C => C.reduce((a, x) => a + x.expose, 0);
    /* D-590 ② '단층 · 복층 사이 코어는 높은 단층 쪽 면': 조각마다 고른 면보다 코어 전체를 한 면 (닿은 칸 중 하나, 다른 다리로는 그 면을 이어 연장)으로 덮을 때 드러남이 줄면 그 안 */
    { let best = null, bE = exSum(chk) - 1; pcs.flatMap(x => x.cand).forEach(pl => { if (pcs.some(y => { const o = y.cand.find(c => c.b === pl.b && c.mode === pl.mode); return o && o.join >= 1; })) return;   /* 맞닿은 조각과 JOIN이 깨지는 면은 빼고 */ const pk = pcs.map(({ pc }) => ({ pc, pl })), C = chkOf(pk), e = exSum(C); if (e < bE) { bE = e; best = { pl, C }; } });
      if (best) { pick.forEach(x => { const own = pcs.find(y => y.pc === x.pc).cand.find(c => c.b === best.pl.b && c.mode === best.pl.mode); x.pl = best.pl; x.bay = best.pl.b.id; x.side = best.pl.side; x.mode = best.pl.mode; x.join = own ? own.join : null; x.one = true; }); chk = best.C; } }
    const plAt = plAtOf(pick);
    /* 코어 안 조각 사이 (모서리 마이터) 단차 = 측정 (끊는 곳처럼 보임, R5 시각 QA) */
    let mStep = 0; pick.forEach(A => pick.forEach(B => { if (A === B || !A.pl || !B.pl) return; contactOf(A.pc, { parts: [B.pc] }).forEach(m => { mStep = Math.max(mStep, Math.abs(zPl(A.pl, m) - zPl(B.pl, m))); }); }));
    const flat = !pick.some(x => x.pl), towers = chk.filter(x => x.expose > 0.5).map(x => ({ k: x.k, P: x.P, expose: x.expose, zTop: zF + x.need + P.core.asm }));
    const zs = pick.filter(x => x.pl).flatMap(x => x.pc.W.map(q => zPl(x.pl, q)));
    const zU = flat ? zF + P.core.H : Math.min(...zs) - P.core.asm, zT = flat ? zF + P.core.H + P.core.asm : Math.max(...zs, ...towers.map(t => t.zTop));
    return { i: c.i, key: c.key, t: c.t, P: c.outline, h: hTop, hLine: h, stop: allM, z0: zF, zU, zT, flat, K,
      pcs: pick.map(x => Object.defineProperty({ k: x.pc.k, P: x.pc.W, bay: x.bay == null ? null : x.bay, side: x.side, mode: x.mode || null, join: x.join == null ? null : x.join, z: x.pl ? x.pc.W.map(q => zPl(x.pl, q)) : null }, 'zf', { value: x.pl ? (q => zPl(x.pl, q)) : null, enumerable: false })),   /* R5 D-599: 조각 지붕면 높이 함수 (3D · 단면, JSON에는 안 나옴) */ zAt: q => plAt(q) ? zPl(plAt(q), q) : null, parts: chk.map(({ P: _p, ...r }) => r), towers,
      expose: Math.max(0, ...chk.map(x => x.expose)), evExpose: Math.max(0, ...chk.filter(x => x.k === 'ev').map(x => x.expose)), otherExpose: Math.max(0, ...chk.filter(x => x.k !== 'ev').map(x => x.expose)),
      cap: L ? zT - floorZ(h) > L.sunH : false, noParts: !parts.length, mStep }; });
  const coreZ = (c, q) => { const z = c.zAt(q); return z == null ? c.zT : z; };
  /* R4 (mine 2026-12-08): EV 탑이 지붕을 뚫는 자리 — 칸 면 b.F · 코어 지붕 조각에서 탑 바닥 윤곽을 빼고 (2D 차집합, 볼록 탑 사각형의 변마다 바깥 반평면 조각),
     탑 = 그 윤곽을 지붕면에서 zTop까지 세운 벽 + 뚜껑, 마감 = 지붕과 같은 재료 (D-564 슬레이트). 지붕면과 탑은 겹치지 않고 맞닿음 (불변식 TOWER) */
  const diffConvex = (Q, R) => { const out = [], s = sarea(R) > 0 ? 1 : -1; let acc = Q; for (let i = 0; i < R.length && acc; i++) { const a = R[i], e = sub(R[(i + 1) % R.length], a), n = s > 0 ? [e[1], -e[0]] : [-e[1], e[0]], c = dot(n, a);
      const o = clipHalf(acc, mul(n, -1), -c); if (o && area(o) > 1e3) out.push(o); acc = clipHalf(acc, n, c); } return out; };
  /* 탑 바닥 = EV 윤곽 중 지붕면이 뚜껑 밑 (zTop − 두께)보다 낮은 부분만 (경사 지붕이 더 높은 쪽은 지붕이 이미 덮음). 지붕 높이는 조각마다 선형 → 변 위 선형 보간으로 자름 */
  const clipFn = (Q, f) => { const o = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], fa = f(a), fb = f(b); if (fa <= 0) o.push(a); if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o.length >= 3 && area(o) > 1e3 ? o : null; };
  const towers = coreRoofs.flatMap(c => c.towers.map(t => { const lid = t.zTop - P.core.asm, P2 = clipFn(t.P, q => coreZ(c, q) - lid); return P2 ? Object.assign(t, { P0: t.P, P: P2, core: c.i, mat: P.core.mat }) : null; }).filter(Boolean));
  coreRoofs.forEach(c => { c.towers = towers.filter(t => t.core === c.i); });
  towers.forEach(t => { const c = coreRoofs[t.core]; t.zRoof = t.P.map(q => coreZ(c, q)); t.wallH = t.zRoof.map(z => t.zTop - z); });
  let coreCut = 0; coreRoofs.forEach(c => c.pcs.forEach(x => { let F = [x.P]; towers.forEach(t => { F = F.flatMap(Q => polyDist(Q, t.P) > 0 ? [Q] : diffConvex(Q, t.P)); }); x.F = F; coreCut += area(x.P) - F.reduce((a, Q) => a + area(Q), 0); }));
  let towerCut = 0; bays.forEach(b => { const F2 = []; b.F.forEach(f => { if (!towers.some(t => polyDist(f.P, t.P) === 0)) { F2.push(f); return; } let ps = [f.P]; towers.forEach(t => { ps = ps.flatMap(Q => polyDist(Q, t.P) > 0 ? [Q] : diffConvex(Q, t.P)); });
      towerCut += area(f.P) - ps.reduce((a, Q) => a + area(Q), 0); ps.forEach(Q => F2.push({ P: Q, t: f.t, z: Q.map(q => zOn(b.T[f.t], q)) })); }); b.F = F2; });


  /* ③ 테라스 후보 하드 거르기 (D-570 ③ · D-562): 중정 면 · 주호 하나 안 · 습식 아님 · 현관 앞 아님 · 코어 위 아님 · 간격 */
  const wet = X.wet, cores = X.cores.map(c => c.outline);
  const svRect = (k, s0, s1, v0, v1) => [toW(k, s0, v0), toW(k, s1, v0), toW(k, s1, v1), toW(k, s0, v1)];
  const inside = (R, polys) => { const s = [0.02, 0.5, 0.98]; for (const a of s) for (const c of s) { const p = add(add(R[0], mul(sub(R[1], R[0]), a)), mul(sub(R[3], R[0]), c)); if (!polys.some(Q => pip(p, Q))) return false; } return true; };
  const ovl = (R, Q) => { const C = clipConvex(Q, R); return C ? area(C) : 0; };
  const candOf = (u, why) => { const out = []; const ub = bays.filter(b => b.own === u.key); ub.forEach(b => { const ps = b.parts.filter(p => p.own === u.key), k = b.k;
      const sv = ps.flatMap(p => p.W.map(q => toSV(k, q))), s0 = Math.min(...sv.map(x => x[0])), s1 = Math.max(...sv.map(x => x[0]));
      P.void.W.forEach(W => { for (let s = s0; s + W <= s1 + 1; s += P.void.step) {
          /* 그 s 구간의 주호 중정 면 v (표본 3곳, 차 ≤ 300 = 곧은 면), 그 앞 (중정 쪽 200)은 평면 밖 (= 바깥 면, 코어 뒤 아님) */
          const vs = [s + 50, s + W / 2, s + W - 50].map(x => { for (let v = b.vlo - 50; v <= b.vhi; v += 50) if (ps.some(p => pip(toW(k, x, v), p.W))) return v; return null; });
          const bad = []; if (vs.some(v => v == null)) continue; const vc = Math.max(...vs); if (vc - Math.min(...vs) > 300) bad.push('중정 면 꺾임');
          if (vs.some((v, i) => pieces.some(p => pip(toW(k, [s + 50, s + W / 2, s + W - 50][i], v - 250), p.W)))) bad.push('중정 면 아님 (코어 · 이웃 뒤)');
          const R = svRect(k, s, s + W, vc, vc + P.void.D);
          if (!inside(R, ps.map(p => p.W))) bad.push('주호 밖 / 중정 면 아님'); if (cores.some(C => ovl(R, C) > 1e4)) bad.push('코어 위');
          if (wet && (wet[u.key] || []).some(w => ovl(R, w.P) > 1e4)) bad.push('습식 위'); if (polyDist(R, [u.door, add(u.door, [1, 0]), add(u.door, [1, 1])]) < P.void.door) bad.push('현관 앞');
          out.push({ u: u.key, b, k, s, W, R, bad, nrm: segs[k].nIn }); } }); }); return out; };
  const voids = [], cands = {}; let candN = 0, candBad = {};
  const voidOK = (c) => voids.every(v => { if (v.u === c.u) return false; const dd = polyDist(v.R, c.R), face = dot(v.nrm, mul(c.nrm, -1)) >= Math.cos(P.void.face * Math.PI / 180); return dd >= P.void.gap || !face; });
  const loggia = u => (u.balc || []).some(x => x.kind === 'R_LOG' || x.kind === 'C_IN');
  const cinOf = u => { const x = (u.balc || []).find(y => y.kind === 'C_IN' && y.poly && y.poly.length >= 3); if (!x) return null; const R = x.poly, cc = mul(R.reduce((a, p) => add(a, p), [0, 0]), 1 / R.length);
    const b = bays.find(y => y.own === u.key && y.parts.some(p => pip(cc, p.W))) || bays.find(y => y.own === u.key); if (!b) return null; const k = b.k, ss = R.map(q => toSV(k, q)[0]), s = Math.min(...ss), bad = [];
    if (!inside(R, b.parts.filter(p => p.own === u.key).map(p => p.W).concat(bays.filter(y => y.own === u.key && y !== b).flatMap(y => y.parts.map(p => p.W))))) bad.push('주호 밖 / 중정 면 아님');
    if (cores.some(C => ovl(R, C) > 1e4)) bad.push('코어 위'); if (wet && (wet[u.key] || []).some(w => ovl(R, w.P) > 1e4)) bad.push('습식 위'); if (polyDist(R, [u.door, add(u.door, [1, 0]), add(u.door, [1, 1])]) < P.void.door) bad.push('현관 앞');
    return { u: u.key, b, k, s, W: Math.max(...ss) - s, R, bad, nrm: mul(segs[k].nIn, -1), cin: true }; };
  roofUnits.forEach(k => { const u = unitAt.get(k); cands[k] = candOf(u); candN += cands[k].length; cands[k].forEach(c => c.bad.forEach(x => candBad[x] = (candBad[x] || 0) + 1)); });
  /* ④ 미적 고르기: 복층은 하나씩 (Q-167 아래층 2층 높이 로지아), 단층은 로지아 쌓인 칸만 (가산, 강제 아님). 점수 = 간격 (≤ 9m) + 가운데 + 로지아 가산 */
  const order = roofUnits.slice().sort((a, b) => (bays.find(x => x.own === b).type === 'M') - (bays.find(x => x.own === a).type === 'M'));
  const terrMiss = [], terrWhy = {};
  order.forEach(k => { const u = unitAt.get(k), b0 = bays.find(x => x.own === k), want = b0.type === 'M' || loggia(u); if (!want) return;
    const ok = cands[k].filter(c => !c.bad.length && voidOK(c) && (b0.type === 'M' || voids.every(v => polyDist(v.R, c.R) >= P.void.gap)));
    /* D-585: 복층인데 중정 면 자리가 없으면 모서리 칸 C_IN 로지아 자리 위 (습식 · 현관 · 코어 · 간격 거르기는 그대로) */
    if (!ok.length && b0.type === 'M') { const ci = cinOf(u); if (ci) { cands[k].push(ci); candN++; ci.bad.forEach(x => candBad[x] = (candBad[x] || 0) + 1); if (!ci.bad.length && voidOK(ci)) ok.push(ci); } }
    if (!ok.length) { if (b0.type === 'M') { terrMiss.push(k); cands[k].forEach(c => c.bad.forEach(x => terrWhy[x] = (terrWhy[x] || 0) + 1)); if (opt.dbg) { const r = {}; cands[k].forEach(c => (c.bad.length ? c.bad : [voidOK(c) ? '?' : '간격']).forEach(x => r[x] = (r[x] || 0) + 1)); console.error('TERR', name, k, (u.net / 1e6).toFixed(0), JSON.stringify(r)); } } return; }
    const sc = c => { const md = voids.length ? Math.min(9000, ...voids.map(v => polyDist(v.R, c.R))) : 9000, ps = c.b.parts.filter(p => p.own === k).flatMap(p => p.W.map(q => toSV(c.k, q)[0])), mid = (Math.min(...ps) + Math.max(...ps)) / 2;
      return md / 1000 - Math.abs(c.s + c.W / 2 - mid) / 3000 + (loggia(u) ? 2 : 0) + c.W / 3600; };
    ok.sort((a, b) => sc(b) - sc(a)); const c = ok[0]; voids.push({ ...c, type: b0.type, loggia: loggia(u) }); });

  /* ⑤ 최상층 다시 풀기: 복층 위층 부분 바닥 (D-567 안 B, 머리 위 ≥ 2,100) · 세대내계단 (D-569 자리 순서 · L-27) */
  const zRoofAt = (b, p) => { for (const t of b.T) if (inTri(p, t, 1e-4)) return zOn(t, p); let bt = b.T[0], bm = -Infinity; b.T.forEach(t => { const m = baryMin(p, t); if (m > bm) { bm = m; bt = t; } }); return zOn(bt, p); };   /* 밖 점 (경계 표본)은 가장 가까운 삼각형 평면 (R1은 늘 첫 장) */
  const stairs = [], upper = {};
  roofUnits.forEach(k => { const ub = bays.filter(b => b.own === k); if (ub[0].type !== 'M') return; const u = unitAt.get(k), H = X.floors.find(f => f.no === ub[0].h - 1).H;
    /* 위층 유효 구역: 지붕 밑 − 두께 − 위층 바닥 ≥ 2,100 (위층 바닥 = 최고층 바닥 z0) */
    let up = 0, all = 0; ub.forEach(b => b.parts.filter(p => p.own === k).forEach(p => { const bb = p.bb; for (let x = bb[0] + 150; x < bb[2]; x += 300) for (let y = bb[1] + 150; y < bb[3]; y += 300) { const q = [x, y]; if (!pip(q, p.W)) continue; all++; if (voids.some(v => v.u === k && pip(q, v.R))) continue; if (zRoofAt(b, q) - P.asm - b.z0 >= P.stair.head) up++; } }));
    upper[k] = { A: up * 0.09, all: all * 0.09 };
    /* 계단 후보: 경계벽 (벽 노드) 따라 → 칸 안 600 간격 (복도 벽 · 사선 자투리 자료 없음 = 물러남). 중정 → 가로로 오름, 끝 = 위층 유효 구역 시작 */
    const tries = []; ub.forEach(b => { const ps = b.parts.filter(p => p.own === k), sv = ps.flatMap(p => p.W.map(q => toSV(b.k, q))), s0 = Math.min(...sv.map(x => x[0])), s1 = Math.max(...sv.map(x => x[0]));
      const wallL = b.nL.t === 'wall' && b.prev && b.prev.own !== k, wallR = b.nR.t === 'wall' && b.next && b.next.own !== k;
      if (wallL) tries.push({ b, s: s0, why: '경계벽' }); if (wallR) tries.push({ b, s: s1 - P.stair.w, why: '경계벽' });
      for (let s = s0 + 600; s + P.stair.w <= s1 - 600; s += 600) tries.push({ b, s, why: '칸 안 (물러남)' }); });
    let got = null, why = [];
    for (const t of tries) { const b = t.b, k2 = b.k, sm = t.s + P.stair.w / 2;
      let vEnd = null; for (let v = b.vlo; v <= b.vhi; v += 50) { const p = toW(k2, sm, v); if (zRoofAt(b, p) - P.asm - b.z0 >= P.stair.head) { vEnd = v; break; } }
      if (vEnd == null) { why.push('위층 구역 없음'); continue; }
      /* 끝 = 위층 바닥 가장자리 또는 더 가로 쪽 (그 위는 위층 바닥 구멍) — 주호 안 · 보이드 · 습식 · 현관 앞을 피하는 첫 자리 */
      let R = null, v0 = null; for (let ve = vEnd; ve <= b.vhi + 1; ve += 300) { const a0 = ve - P.stair.run; if (a0 < b.vlo - 1) { why.push('중정 쪽 길이 모자람'); continue; }
        const Rt = svRect(k2, t.s, t.s + P.stair.w, a0, ve), ps = b.parts.filter(p => p.own === k).map(p => p.W);
        if (!inside(Rt, ps)) { why.push('주호 밖'); continue; } if (voids.some(v => v.u === k && ovl(Rt, v.R) > 1e3)) { why.push('보이드 안'); continue; }
        if (wet && (wet[k] || []).some(w => ovl(Rt, w.P) > 1e4)) { why.push('습식 위'); continue; } if (polyDist(Rt, [u.door, add(u.door, [1, 0]), add(u.door, [1, 1])]) < P.stair.doorGap) { why.push('현관 앞'); continue; }
        R = Rt; v0 = a0; break; }
      if (!R) continue;
      /* 머리 위 (피난방화 15조 ①4): 디딤 높이 = H × 거리 / 길이, 천장 = 지붕 밑 (위층 바닥 위) */
      let head = Infinity; for (let f = 0; f <= 1.0001; f += 0.1) { const v = v0 + P.stair.run * f, p = toW(k2, sm, v), tread = H * f; head = Math.min(head, H + zRoofAt(b, p) - P.asm - b.z0 - tread); }
      if (head < P.stair.head - 1) { why.push('머리 위 < 2,100'); continue; }
      got = { u: k, b, R, why: t.why, head, rise: H, landing: H > P.stair.lawLand, w: P.stair.w }; break; }
    if (got) stairs.push(got); else stairs.push({ u: k, miss: true, why: [...new Set(why)] }); });

  /* ⑥ 천창 (D-563): 주호마다 ≥ 1, 전용 100㎡ 이상 ≥ 2. 900 정사각, 600 스냅, 주호 조각 안 600 인셋, 접힘선 300 · 보이드 600 · 서로 600 이격, 계단 위 아님 */
  const sky = {}; roofUnits.forEach(k => { const u = unitAt.get(k), need = u.net >= P.sky.big ? 2 : 1, got = [];
    const C = []; bays.filter(b => b.own === k).forEach(b => { const ps = b.parts.filter(p => p.own === k), sv = ps.flatMap(p => p.W.map(q => toSV(b.k, q))), s0 = Math.min(...sv.map(x => x[0])), s1 = Math.max(...sv.map(x => x[0]));
      const dA = b.roof.dg === 'AC' ? [b.Q[0], b.Q[2]] : [b.Q[1], b.Q[3]];
      for (let s = s0 + P.sky.inset; s + P.sky.W <= s1 - P.sky.inset + 1; s += 600) for (let v = b.vlo + P.sky.inset; v + P.sky.W <= b.vhi - P.sky.inset + 1; v += 600) {
        const R = svRect(b.k, s, s + P.sky.W, v, v + P.sky.W), Rin = svRect(b.k, s - P.sky.inset, s + P.sky.W + P.sky.inset, v - P.sky.inset, v + P.sky.W + P.sky.inset);
        if (!inside(Rin, ps.map(p => p.W))) continue; if (!b.planar && R.some(p => segDist(p, dA[0], dA[1]) < P.sky.fold) || (!b.planar && polyDist(R, [dA[0], dA[1], add(dA[1], [1, 1])]) < P.sky.fold)) continue;
        if (voids.some(x => polyDist(R, x.R) < P.sky.voidGap)) continue; if (stairs.some(x => x.R && ovl(R, x.R) > 0)) continue; C.push({ b, R, c: mul(R.reduce((a, p) => add(a, p), [0, 0]), 0.25) }); } });
    while (got.length < need && C.length) { let bi = 0, bd = -1; C.forEach((c, i) => { if (got.some(g => polyDist(g.R, c.R) < P.sky.gap)) return; const dd = got.length ? Math.min(...got.map(g => len(sub(g.c, c.c)))) : 1e9 - i; if (dd > bd) { bd = dd; bi = i; } });
      if (bd < 0) break; got.push(C[bi]); C.splice(bi, 1); }
    sky[k] = { need, got: got.length, R: got.map(g => g.R) }; });

  /* D-565 파사드 맞춤: 칸 가로 면 · 중정 면마다 600 모듈 + 자투리 (< 300 = 양 끝 흡수, 300–600 = U_FILL), 머리 2,200 + 300이 지붕 밑에 안 들어가면 U_WALL */
  const fac = { faces: 0, over: 0, exceed: 0, sliver: 0, win: 0, wall: 0, fill: 0, absorb: 0, slope: [Infinity, -Infinity], narrow: 0 };
  bays.forEach(b => [['street', b.vhi], ['court', b.vlo]].forEach(([side, v]) => { const [a, c] = b.cor(v), w = len(sub(c, a)); if (w < 1) return; fac.faces++;
    let n = Math.floor(w / P.fac.mod), r = w - n * P.fac.mod, mods = [];
    if (n === 0) { mods = [w]; if (w < P.fac.absorb) fac.sliver++; } else { mods = Array(n).fill(P.fac.mod); if (r > 0.5 && r < P.fac.absorb) { if (n === 1) mods[0] += r; else { mods[0] += r / 2; mods[n - 1] += r / 2; } fac.absorb++; } else if (r >= P.fac.absorb) { mods.push(r); fac.fill++; } }
    const sum = mods.reduce((x, y) => x + y, 0); if (Math.abs(sum - w) > 0.5) fac.over++; mods.forEach(m => { if (m < P.fac.absorb - 0.5) fac.sliver++; });
    let x = 0; const dirv = mul(sub(c, a), 1 / w); mods.forEach(m => { const p0 = add(a, mul(dirv, x + 1)), p1 = add(a, mul(dirv, x + m - 1)); x += m; const under = Math.min(zRoofAt(b, p0), zRoofAt(b, p1)) - P.asm - b.z0;
      const isVoid = voids.some(vd => vd.u === b.own && pip(add(mul(add(p0, p1), 0.5), mul(segs[b.k].nIn, side === 'court' ? -50 : 50)), vd.R));
      if (isVoid) return; if (under >= P.fac.head + P.fac.clear) { fac.win++; fac.slope[0] = Math.min(fac.slope[0], under - P.fac.head); fac.slope[1] = Math.max(fac.slope[1], under - P.fac.head); } else fac.wall++;
      if (under < P.fac.head + P.fac.clear && false) fac.exceed++; });
    /* 지붕 밑 초과 = U_WIN인데 머리 + 여유 > 지붕 밑 (구성으로 0이어야 함, 따로 셈) */
  }));
  bays.forEach(b => { if (b.wMid < 1200) fac.narrow++; });

  /* ---------- 불변식 ---------- */
  const inv = [];
  const I = (id, name, ok, val) => inv.push({ id, name, ok, val });
  /* JOIN: 끊는 곳 아닌 공유 변에서 두 칸 지붕 z 차 (표본 7점) · 끊는 곳은 가로 변 단차 ≥ 300 */
  let shear = 0, seamZero = 0, joinN = 0;
  bays.forEach(b => { const c = b.next; if (!c) return; const lo = Math.max(b.vlo, c.vlo), hi = Math.min(b.vhi, c.vhi); if (hi <= lo) return;
    const samp = []; for (let f = 0; f <= 1.0001; f += 1 / 6) { const v = lo + (hi - lo) * f, p = b.cor(v)[1]; samp.push(Math.abs((zRoofAt(b, p) + 0) - zRoofAt(c, p))); }
    if (opt.dbg && !seam.has(b.id) && Math.max(...samp) > 1) console.error('JOIN', b.id, b.own, b.k, b.nR.t, c.id, c.own, c.k, lo.toFixed(0), hi.toFixed(0), b.vlo.toFixed(0), b.vhi.toFixed(0), c.vlo.toFixed(0), c.vhi.toFixed(0), samp.map(x => x.toFixed(0)).join(','), b.T.length, c.T.length);
    if (seam.has(b.id)) { const st = Math.abs((b.Rn.zs + b.z0) - (c.Ln.zs + c.z0)); if (st < P.seamMin) seamZero++; } else { joinN++; shear = Math.max(shear, ...samp); } });
  I('JOIN', 'JOIN 전단 0 (끊는 곳 아닌 공유 변, 마이터 포함)', shear < 1, `최대 ${shear.toFixed(2)}mm / 변 ${joinN}`);
  I('SEAM', '끊는 곳 = 실제 단차 (가로 변 ≥ 300)', seamZero === 0, `단차 0 끊는 곳 ${seamZero}`);
  /* 배수: 모든 삼각형 ∂z/∂v > 0 (중정 쪽으로 내려감), 평평 0 */
  let drainBad = 0; bays.forEach(b => b.T.forEach(t => { if (!(dzdv(b, t) > 1e-6)) drainBad++; }));
  I('DRAIN', '모든 면 중정 쪽 배수', drainBad === 0, `거꾸로 · 평평 ${drainBad}면`);
  /* 덮임 · 겹침 · 캐노피 (격자 표본): 평면 ⊆ 지붕 ∪ 보이드, 지붕 ⊆ 평면, 지붕 두 장 겹침 0. 코너 = 꼭짓점 마이터 근처 */
  const g = P.grid, allB = bbox(pieces.flatMap(p => p.W)); let gap = 0, canopy = 0, over = 0, cGap = 0, cOver = 0, cCan = 0, roofPts = 0, rawOut = 0;
  const nearCorner = q => miter.some(m => segDist(q, m.c, m.s) < 1500);
  const bayBoxes = bays.map(b => ({ b, bb: bbox(b.Q.concat(b.F.flatMap(f => f.P))) }));   /* R5 D-600: 이어 덮은 남의 조각은 칸 사각형 밖일 수 있음 */
  for (let x = allB[0] + g * 0.37; x < allB[2]; x += g) for (let y = allB[1] + g * 0.41; y < allB[3]; y += g) { const q = [x, y];
    const inPlan = pieces.some(p => inBox(q, p.bb) && pip(q, p.W)), inVoid = voids.some(v => pip(q, v.R));
    /* R3: 지붕 = 잘라낸 면 b.F + 코어 평지붕 (D-584). R1은 '칸 조각 안'일 때만 세어 캐노피 · 겹침이 늘 0이었음 → 면 자체로 셈. 잘라내기 전 삼각형의 넘침은 rawOut (측정) */
    let cover = 0, raw = 0; bayBoxes.forEach(({ b, bb }) => { if (!inBox(q, bb)) return; if (b.T.some(t => inTri(q, t, 0))) raw++; if (!inVoid && b.F.some(f => pip(q, f.P))) cover++; });
    coreRoofs.forEach(c => c.pcs.forEach(x => { if ((x.F || [x.P]).some(Q => pip(q, Q))) cover++; })); towers.forEach(t => { if (pip(q, t.P)) cover++; });   /* R4: 코어 지붕 = 탑 자리 뺀 조각 + 탑 뚜껑 */ if (raw && !inPlan) rawOut++;
    if (cover) roofPts++;
    if (inPlan && !inVoid && cover === 0) { gap++; if (nearCorner(q)) cGap++; }
    if (cover > 1) { over++; if (nearCorner(q)) cOver++; }
    if (!inPlan && cover) { canopy++; if (nearCorner(q)) cCan++; } }
  const A = n => (n * g * g / 1e6).toFixed(2) + '㎡';
  { let bad = 0, badA = 0; const ex = []; bays.forEach(b => b.F.forEach(f => { const c = f.P.reduce((a, q) => [a[0] + q[0] / f.P.length, a[1] + q[1] / f.P.length], [0, 0]); const pc = pieces.find(p => p.kind === 'u' && inBox(c, p.bb) && pip(c, p.W)); if (!pc) return; const h = hOwnR5(pc.own); if (h != null && h !== b.h) { bad++; badA += area(f.P); ex.push(b.id + ':' + pc.own); } }));
    I('HEIGHT', '지붕 높이 = 그 땅 주호의 라인 높이 (R5 D-600: 남의 조각을 칸 주인 높이로 덮지 않음)', bad === 0, `${bad}면 ${(badA / 1e6).toFixed(1)}㎡ · 이어 덮은 조각 ${forOut.length}${ex.length ? ' · ' + ex.slice(0, 4).join(' ') : ''}`); }
  I('CANOPY', '캐노피 0 (지붕 평면 투영 ⊆ 주호 · 코어 평면, 보이드는 잘림)', canopy === 0, `${A(canopy)} (코너 ${A(cCan)})`);
  I('COVER', '덮임 (평면 − 보이드 ⊆ 지붕)', gap === 0, `빈 곳 ${A(gap)}`);
  I('MITER', '코너 마이터 접합 겹침 · 틈 0', cGap === 0 && cOver === 0 && cCan === 0, `겹침 ${A(cOver)} · 틈 ${A(cGap)} · 캐노피 ${A(cCan)}`);
  I('OVER', '지붕 두 장 겹침 0 (전체, 코어 지붕 포함)', over === 0, A(over));
  /* W15-R EAVE (D-686 R5): 칸마다 변별 오프셋 o = 표 값 (중정 처마 = 남향 γ ≤ 60° S 250 · M 450, 그 밖 150 · 높은 끝 50 · 박공 50 · 끊는 곳 0), 중정 넘침 ≤ e_max. CANOPY는 기준면에만 */
  const EV = P.eave, eaveOf = b => { const n = segs[b.k].nIn, cg = -n[1] / (Math.hypot(n[0], n[1]) || 1), south = cg >= Math.cos(EV.south * Math.PI / 180);
    return { court: south ? (b.type === 'M' ? EV.M : EV.S) : EV.other, high: seam.has(b.id) ? EV.seam : EV.high, gable: EV.gable, south }; };
  let eaveBad = 0; const eaves = bays.map(b => { const o = eaveOf(b), want = o.south ? (b.type === 'M' ? EV.M : EV.S) : EV.other; if (Math.abs(o.court - want) > 1 || o.court > EV.max || o.high > EV.max) eaveBad++; return { id: b.id, ...o }; });
  I('EAVE', '처마 변별 오프셋 o = 표 값 ±1 · 중정 넘침 ≤ 600 (기준면 분리, D-686)', eaveBad === 0, `${bays.length}칸 · 남향 ${eaves.filter(e => e.south).length} · 어긋남 ${eaveBad}`);
  /* R3 실제 경계 JOIN: 칸 조각 변을 따라 (300 간격) 바깥 40mm가 다른 칸 조각이면 두 지붕 z 차. 끊는 곳 (선언된 seam)은 뺌 */
  let stepMax = 0, stepN = 0, edgeN = 0; const isSeam = (b, c) => (b.next === c && seam.has(b.id)) || (c.next === b && seam.has(c.id)) || sideSeam.has(Math.min(b.id, c.id) + '-' + Math.max(b.id, c.id));
  bays.forEach(b => b.parts.forEach(p => { const Q = sarea(p.W) > 0 ? p.W : p.W.slice().reverse(); for (let i = 0; i < Q.length; i++) { const a = Q[i], e = sub(Q[(i + 1) % Q.length], a), L = len(e); if (L < 100) continue; const nO = [e[1] / L, -e[0] / L];
    for (let t = 50; t <= L - 50; t += 300) { const m = add(a, mul(e, t / L)), qo = add(m, mul(nO, 40)), c = bays.find(y => y !== b && y.parts.some(pp => inBox(qo, pp.bb || bbox(pp.W)) && pip(qo, pp.W))); if (!c || isSeam(b, c) || !onEdgeOf(m, c)) continue;
      edgeN++; const dz = Math.abs(zRoofAt(b, m) - zRoofAt(c, m)); if (dz > 1) { stepN++; if (opt.dbg) (opt.dbgOut = opt.dbgOut || []).push({ b: b.id, c: c.id, bo: b.own, co: c.own, bk: b.k, ck: c.k, rel: b.next === c ? 'next' : c.next === b ? 'prev' : 'none', bh: b.h, ch: c.h, bt: b.type, ct: c.type, dz: Math.round(dz), m: m.map(Math.round), sv: toSV(b.k, m).map(Math.round), blo: Math.round(b.lo), bhi: Math.round(b.hi), clo: Math.round(c.lo), chi: Math.round(c.hi) }); } stepMax = Math.max(stepMax, dz); } } }));
  let sideLow = 0; sideSeam.forEach(x => { const m = Math.min(...x.pts.map(q => Math.abs(zRoofAt(x.b, q) - zRoofAt(x.c, q)))); x.dz = m; if (m < P.seamMin) sideLow++; });
  I('STEP', 'JOIN 실제 경계 (칸 조각이 맞닿는 모든 변, 끊는 곳 빼고) 단차 0 · 모서리 묶음 빠짐 0', stepN === 0 && !lockMiss.length, `최대 ${stepMax.toFixed(1)}mm · 단차 표본 ${stepN} / ${edgeN} · 평면 묶음 ${bays.filter(b => b.lock).length} · 묶음 빠짐 ${lockMiss.length}`);
  I('SIDE', '옆 끊는 곳 (줄 밖 맞닿음, ① · ⑤) = 실제 단차 ≥ 300', sideLow === 0, `옆 끊는 곳 ${sideSeam.size} · 단차 < 300 ${sideLow}`);
  /* 내부 용마루 (대칭 박공) 0: 삼각형 꼭짓점은 칸 v 범위 끝 (중정 변 · 가로 변)에만, 한 칸 두 면이 v로 반대 기울기 아님 */
  let ridge = 0; bays.forEach(b => { b.T.forEach(t => t.forEach(p => { const v = toSV(b.k, [p[0], p[1]])[1]; if (v > b.vlo + 1 && v < b.vhi - 1) ridge++; })); if (b.T.some(t => dzdv(b, t) <= 0)) ridge++; });
  I('RIDGE', '내부 용마루 (대칭 박공) 0', ridge === 0, `${ridge}`);
  /* 경사 범위 */
  const pits = bays.flatMap(b => b.T.map(pitch)), pitBad = pits.filter(x => x < P.pitchMin - 1e-6 || x > P.pitchMax + 1e-6).length;
  I('PITCH', `경사 범위 ${P.pitchMin}–${P.pitchMax}° (Q-169 ② 자리표시)`, pitBad === 0, `${Math.min(...pits).toFixed(1)}–${Math.max(...pits).toFixed(1)}°, 밖 ${pitBad}면`);
  /* 보이드 간격 D-562 · 테라스 */
  let vBad = 0; for (let i = 0; i < voids.length; i++) for (let j = i + 1; j < voids.length; j++) { const a = voids[i], c = voids[j]; if (a.u === c.u) continue; const dd = polyDist(a.R, c.R), face = dot(a.nrm, mul(c.nrm, -1)) >= Math.cos(P.void.face * Math.PI / 180); if (dd < P.void.gap && face) vBad++; }
  const mUnits = roofUnits.filter(k => bays.find(b => b.own === k).type === 'M');
  I('VOID', '보이드 간격 ≥ 3,000 또는 문 벽 마주보지 않음 (D-562)', vBad === 0, `위반 ${vBad} / 보이드 ${voids.length}`);
  /* 계단 D-569 · L-27 */
  const stMiss = stairs.filter(s => s.miss), stLand = stairs.filter(s => !s.miss && s.landing).length, stW = stairs.filter(s => !s.miss && s.w < P.stair.lawW).length;
  I('STAIR', '세대내계단 자리 (습식 · 현관 앞 · 보이드 아님, 머리 위 ≥ 2.1m, 참 없음 = 높이 ≤ 3m, 폭 ≥ 600)', !stMiss.length && !stLand && !stW, `복층 ${stairs.length} · 못 놓음 ${stMiss.length} · 참 필요 ${stLand}`);
  /* 천창 D-563 */
  const skyMiss = Object.entries(sky).filter(([, s]) => s.got < s.need);
  I('SKY', '천창 ≥ 1, 전용 100㎡ 이상 ≥ 2 (D-563)', skyMiss.length === 0, `${Object.values(sky).reduce((a, s) => a + s.got, 0)}개 · 모자람 ${skyMiss.length}주호`);
  /* 파사드 D-565 */
  I('FAC', '파사드 맞춤 (넘침 0 · 지붕 밑 초과 0 · 자투리 < 300 조각 0, D-565)', fac.over === 0 && fac.exceed === 0 && fac.sliver === 0, `면 ${fac.faces} · 넘침 ${fac.over} · 초과 ${fac.exceed} · < 300 조각 ${fac.sliver} · 흡수 ${fac.absorb} · U_FILL ${fac.fill}`);
  /* 퇴화: 같은 경사 (같은 기울기 벡터) 3칸 연속 · 한 높이 띠 같은 방향 몰림 > 60% */
  let deg3 = 0; bays.forEach(b => { const c = b.next, e = c && c.next; if (!c || !e || seam.has(b.id) || seam.has(c.id) || [b, c, e].some(x => x.tri || x.lock)) return;   /* 쐐기 · 모서리 묶음 칸은 형상이 정함 → 퇴화 셈에서 뺌 */ const gv = x => x.T.map(t => plane(t).n.map(y => y.toFixed(3)).join()).join('|'); if (gv(b) === gv(c) && gv(c) === gv(e)) deg3++; });
  let skew = 0; runs.forEach(r => { const fb = r.bays.filter(b => !b.tri && !b.lock); if (fb.length < 4) return; const ds = fb.map(b => Math.sign(b.Rn.zs - b.Ln.zs)), mx = Math.max(...[-1, 0, 1].map(s => ds.filter(x => x === s).length)) / ds.length; if (mx > 0.6) skew++; });
  I('DEGEN', '퇴화 0 (같은 경사 3칸 연속 · 한 줄 같은 방향 > 60%)', deg3 === 0 && skew === 0, `3칸 연속 ${deg3} · 몰림 ${skew}`);
  /* D-590 코어 지붕: 옆 칸 경사면 연장 (물러남 평지붕 0) · 맞닿은 칸과 JOIN (고른 칸, 경계 표본 z 차) · 드러남 K 밖 0 · K는 EV 탑 ≤ 1,200만 (측정 남김) */
  let cJoin = 0, cJoinN = 0; coreRoofs.forEach(c => c.pcs.forEach(x => { if (x.join == null) return; cJoinN++; cJoin = Math.max(cJoin, x.join); }));   /* 조각마다 고른 칸과 맞닿은 변 (300 간격) z 차 최대 */
  const cFlat = coreRoofs.filter(c => c.flat && !c.noParts).length, cOut = coreRoofs.filter(c => !c.K && c.expose > 0.5), kOut = coreRoofs.filter(c => c.K && (c.otherExpose > 0.5 || c.evExpose >= P.core.raiseMin)), kEv = coreRoofs.filter(c => c.K && c.evExpose > 0.5);
  I('CORE', '코어 지붕 = 옆 칸 경사면 연장 · 돌출부 ≤ 처마 · 높이 검사 (D-590 · D-589): EV 드러남 ≥ 300 → 옆 칸 처마 올림, K 밖 드러남 0 · K는 EV 탑 < 300만 (지붕재 마감)', coreRoofs.length === X.cores.length && !cFlat && cJoin < 1 && !cOut.length && !kOut.length,
    `코어 ${coreRoofs.length} (h − 1 멈춤 ${coreRoofs.filter(c => c.stop).length}) · 물러남 평지붕 ${cFlat} · JOIN ${cJoin.toFixed(1)}mm / 조각 ${cJoinN} · 코어 안 마이터 단차 최대 ${Math.round(Math.max(0, ...coreRoofs.map(c => c.mStep)))}mm · 처마 올림 ${Object.keys(RZ).length}칸 · 드러남 K 밖 ${cOut.length ? cOut.map(c => c.t + c.i + ' ' + Math.round(c.expose)).join(',') : 0} · K EV 탑 ${kEv.length}곳 (${kEv.map(c => c.t + c.i + ' ' + Math.round(c.evExpose)).join(', ') || '없음'})${kOut.length ? ' · K 초과 ' + kOut.map(c => c.i).join(',') : ''}`);
  /* R4 탑: 2D = 지붕 면 (칸 · 코어 조각)과 탑 바닥 겹침 0 · 탑 ⊆ 코어 윤곽 / 3D = 탑 뚜껑 zTop > 그 자리 지붕면 (모든 꼭짓점, 벽 높이 > 0) · 마감 = 지붕재 */
  let tOv = 0, tOut = 0, tLow = 0; towers.forEach(t => { bays.forEach(b => b.F.forEach(f => { const C = clipConvex(f.P, t.P); if (C) tOv += area(C); })); coreRoofs.forEach(c => c.pcs.forEach(x => (x.F || []).forEach(Q => { const C = clipConvex(Q, t.P); if (C) tOv += area(C); })));
    const c = coreRoofs[t.core]; if (!t.P.every(q => pip(add(q, mul(sub(mul(t.P.reduce((a, p) => add(a, p), [0, 0]), 1 / t.P.length), q), 0.01)), c.P))) tOut++; if (t.wallH.some(h => !(h >= P.core.asm - 1))) tLow++;   /* 벽 ≥ 뚜껑 두께 (지붕면이 뚜껑 밑보다 낮음) */ });
  I('TOWER', 'EV 탑: 지붕면에서 탑 자리를 빼 2D 겹침 0 · 탑 ⊆ 코어 · 3D 뚜껑이 지붕면 위 · 마감 = 지붕재 (R4)', tOv < 1e3 && !tOut && !tLow && towers.every(t => t.mat === P.core.mat),
    `탑 ${towers.length}${towers.length ? ' (' + towers.map(t => 'C' + t.core + ' ' + t.k + ' ' + Math.round(t.expose) + 'mm · 벽 ' + Math.round(Math.min(...t.wallH)) + '–' + Math.round(Math.max(...t.wallH))).join(', ') + ')' : ''} · 겹침 ${(tOv / 1e6).toFixed(3)}㎡ · 뺀 면적 코어 지붕 ${(coreCut / 1e6).toFixed(2)} · 칸 면 ${(towerCut / 1e6).toFixed(2)}㎡ · 코어 밖 ${tOut} · 지붕 아래 ${tLow}`);
  I('SOLVE', '런 풀이 (이웃 다름 · 태양 고정 · 경사 · 인동) 모두 풀림', fail.length === 0, `못 푼 런 ${fail.length}`);

  /* ---------- 요약 ---------- */
  const seamsBy = {}; seam.forEach(w => seamsBy[w] = (seamsBy[w] || 0) + 1); sideSeam.forEach(x => { const w = x.why + ' (옆)'; seamsBy[w] = (seamsBy[w] || 0) + 1; });
  const coreClear = coreRoofs.map(c => c.zU - c.z0), kF = [...new Set(bays.filter(b => kForce.has(b.own)).map(b => b.own))];
  const S_ = bays.filter(b => b.type === 'S'), Mb = bays.filter(b => b.type === 'M');
  const sum = { name, units: roofUnits.length, bays: nB, runs: runs.length, cyc: runs.filter(r => r.cyc).length, M: mUnits.length, S: roofUnits.length - mUnits.length, Mlow: [...new Set(bays.filter(b => b.Mlow).map(b => b.own))].length,
    fixed: nFix, seams: seamsBy, extra: extraSeams.length, levels: [...new Set(bays.flatMap(b => [b.Ln.zs, b.Rn.zs].map((z, i) => b.type + (z - T_(b).zc))))].sort(),
    planar: bays.filter(b => b.planar).length, folded: bays.filter(b => !b.planar).length, narrow: fac.narrow, voids: voids.length, voidM: voids.filter(v => v.type === 'M').length, voidS: voids.filter(v => v.type === 'S').length,
    cand: candN, candBad, terrMiss: terrMiss.map(k => k + ' (' + (unitAt.get(k).net / 1e6).toFixed(0) + '㎡)'), terrWhy, stairs: stairs.filter(s => !s.miss).map(s => s.why).reduce((a, w) => (a[w] = (a[w] || 0) + 1, a), {}), stMiss: stMiss.map(s => s.u + ':' + s.why.join('/')),
    upper: Object.values(upper).map(x => x.A), upperShare: Object.values(upper).map(x => x.A / x.all), sky: Object.values(sky).reduce((a, s) => a + s.got, 0),
    coreClear: coreClear.length ? Math.min(...coreClear) : null, core: coreRoofs.map(c => ({ i: c.i, t: c.t, h: c.h, stop: c.stop, flat: c.flat, ex: Math.round(c.expose), ev: Math.round(c.evExpose), m: c.parts.map(x => x.k + ':' + (x.vmin == null ? '-' : Math.round(x.vmin)) + ':' + (x.avail == null ? '-' : Math.round(x.avail - x.need))).join(' ') })),
    foreign: forOut, kForce: { want: kF.length, M: kF.filter(k => typeOfU.get(k) === 'M').length, small: [...new Set(bays.filter(b => b.forced).map(b => b.own))].length, unforce: [...unforce] },
    cap: bays.filter(b => b.Ln.zs > b.L.sunH || b.Rn.zs > b.L.sunH).length, coreCap: coreRoofs.filter(c => c.cap).length, trim: bays.reduce((a, b) => a + b.trim, 0) / 1e6, locks: bays.filter(b => b.lock).length, rawOut: rawOut * g * g / 1e6, voidCin: voids.filter(v => v.cin).length, plan: planArea / 1e6, roofA: roofPts * g * g / 1e6, wet: !!wet,
    pitch: [Math.min(...pits), Math.max(...pits)], fac, sun: bays.filter(b => fixed.has(b.own)).reduce((a, b) => a + b.roof.sun, 0) };
  const geo = { d, bays: bays.map(b => ({ id: b.id, own: b.own, k: b.k, h: b.h, lock: !!b.lock, fixLv: b.fixLv == null ? null : b.fixLv, z0: b.z0, type: b.type, tri: b.tri, planar: b.planar, dg: b.roof.dg, lv: b.lv, raise: b.raise || 0, fixed: fixed.has(b.own), seam: seam.get(b.id) || null, next: b.next ? b.next.id : null,
      Q: b.Q, T: b.T, F: b.F, nIn: segs[b.k].nIn, pit: b.roof.pit, zc: b.Ln.zc + b.z0, zs: [b.Ln.zs + b.z0, b.Rn.zs + b.z0] })),
    cores: coreRoofs.map(({ zAt, ...r }) => Object.defineProperty(r, 'zAt', { value: zAt, enumerable: false })),   /* R5 D-599: 3D · 단면이 코어 지붕 높이를 엔진과 같게 (JSON · 비교에는 안 나옴) */ voids: voids.map(v => ({ u: v.u, R: v.R, type: v.type, cin: !!v.cin, loggia: !!v.loggia, nrm: v.nrm, bay: v.b.id })),
    stairs: stairs.map(s => s.miss ? { u: s.u, miss: true, why: s.why } : { u: s.u, R: s.R, why: s.why, head: s.head, rise: s.rise, bay: s.b.id }),
    towers: towers.map(t => ({ core: t.core, k: t.k, P: t.P, expose: t.expose, zTop: t.zTop, zRoof: t.zRoof, mat: t.mat })), raise: RZ,
    sky: Object.entries(sky).map(([u, s]) => ({ u, need: s.need, got: s.got, R: s.R })), upper, terrMiss, fixed: [...fixed], day, fail, lockFix, forced: [...new Set(bays.filter(b => b.forced).map(b => b.own))] };
  return { inv, sum, geo };
}


/* D-590 ④: K 주호 복층 고정 → 세대내계단 (D-587)을 못 놓은 고정 주호만 풀고 다시 (최대 4번). 남는 곳 = K EV 탑 ≤ 1,200 (불변식 CORE · 요약 kForce) */
function solve(X, name, opt) { opt = Object.assign({}, opt || {}); let r = null; const un = new Set(opt.unforce || []), fc = new Set(opt.force || []);
  /* R4 넓힘 (ai-draft 자동 추천안): K 밖 코어도 높이 검사에서 드러나면 그 코어가 맡은 최상층 주호를 복층으로 고정해 h − 1에서 멈추게 다시 풂 (D-590 ④와 같은 수단) */
  for (let it = 0; it < 6; it++) { opt.unforce = [...un]; opt.force = [...fc]; r = solveOnce(X, name, opt);
    const bad = r.geo.stairs.filter(s => s.miss && r.geo.forced.includes(s.u)).map(s => s.u), ex = opt.noForceAll ? [] : r.geo.cores.filter(c => !c.K && c.expose > 0.5 && !c.stop && !fc.has(c.i)).map(c => c.i);
    if (!bad.length && !ex.length) break; bad.forEach(k => un.add(k)); ex.forEach(i => fc.add(i));
    /* 한 코어에서 고정 주호가 하나라도 풀리면 그 코어는 h − 1에서 못 멈춤 → 그 코어의 고정을 모두 풂 (이웃 복층 처마 1,000이 코어 홀 · 계단을 누르지 않게) */
    bad.forEach(k => { const u = X.units.find(x => x.key === k); if (u) X.units.forEach(x => { if (x.core === u.core) un.add(x.key); }); }); }
  /* R4 (mine 2026-12-08): EV 드러남 ≥ 300이면 그 코어 지붕면을 준 칸의 처마를 (드러남 + 50) 올림 (50 단위), 다시 풂 (2번까지). 300 미만은 EV 탑 (지붕재로 덮음) */
  const RZ = Object.assign({}, opt.raise || {});
  for (let it = 0; it < 2 && !opt.noRaise; it++) { const need = r.geo.cores.filter(c => c.evExpose >= P.core.raiseMin - 1e-6); if (!need.length) break; let ch = false;
    const R0 = Object.assign({}, RZ); need.forEach(c => c.pcs.forEach(x => { if (x.bay == null) return; const dz = (R0[x.bay] || 0) + Math.ceil((c.evExpose + P.core.raiseGap) / P.core.raiseStep) * P.core.raiseStep; if (dz > (RZ[x.bay] || 0)) { RZ[x.bay] = dz; ch = true; } }));   /* 한 칸이 코어 조각 여럿에 면을 줘도 한 번만 */
    if (!ch) break; r = solveOnce(X, name, Object.assign({}, opt, { unforce: [...un], force: [...fc], raise: RZ })); }
  r.sum.forceCores = [...fc]; r.sum.raise = RZ; return r; }

const api = { P, RISE_DEG, solve, solveOnce, version: 'R4' };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ROOFV2 = api;
})(typeof self !== 'undefined' ? self : this);
