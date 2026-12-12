/* roofdetail.js — 외벽 상세 시트 (D-722 → D-723, ai-draft 치수 · 제조사 · 법규 대조 전). 위젯 · node 공용: window.ROOFDETAIL / module.exports.
   한 모델 → 여러 뷰: 외벽 하나를 기초 ~ 두겁까지 실제 mm로 한 번 만들고 (model), 뷰는 그 모델을 z 구간으로 잘라 보여 줌.
   → 전체 단면 S-01 (절단 구간 쌓기 + 절단선) · D-01 파라펫 · D-02 창 머리 · D-03 창대 · D-04 기단이 같은 수치를 씀 (수치 통일).
   시트: 용지 A1 · A2 · A3 × 가로 · 세로, 테두리 (철 20 · 나머지 10) · 표제란 · 뷰 칸마다 축척 자동 (5 · 10 · 20 · 25 · 50 중 칸에 맞는 가장 큰 그림).
   좌표: 모델 x = RC 바깥면 0 (밖 −, 안 +), z = 1F FL 0. 시트 = 용지 mm (선 굵기 · 글 크기 · 해치 간격은 축척과 무관하게 용지 mm로 같음).
   캡션 (시트 공통): 왼쪽 칸 글 = 같은 x (왼쪽 맞춤), 오른쪽 칸 글 = 같은 x, 지시선 = 가로 · 세로만 (칸 끝 → 꺾는 길 → 세로 → 가로 → 점), 제목 2.6 굵게 + 밑줄 · 항목 2.0 '재료 두께' (겹 순서). */
(function (root) {
'use strict';
const PAPER = { A1: [841, 594], A2: [594, 420], A3: [420, 297] };
const LW = { cut: 0.5, view: 0.25, thin: 0.13, lead: 0.18, frame: 0.7 }, FT = { title: 2.6, item: 2.0, view: 4.0, small: 1.8 };
const SCALES = [5, 10, 20, 25, 50];
const ROOF = [
  { k: 'mortar', t: 60, n: '물매 몰탈', d: '30–90 (1/50)' },
  { k: 'membrane', t: 8, n: '개량 아스팔트 시트방수 2겹', d: '4 + 4 (프라이머 위)' },
  { k: 'xps', t: 200, n: '압출법 보온판 XPS 1호', d: '200 (U ≈ 0.13)' },
  { k: 'fabric', t: 2, n: '분리 부직포', d: '2' },
  { k: 'conc', t: 80, n: '누름 콘크리트', d: '80 (와이어메시 · 신축줄눈 @3,000)' }
];
const FLOOR = [{ t: 30, n: '완충재 (EPS 차음)', d: '30' }, { t: 40, n: '경량 기포 콘크리트', d: '40' }, { t: 40, n: '마감 몰탈 + 바닥재', d: '40' }];
const RS = { panel: 10, gap: 8, rail: 40, brk: 600, anch: 80, pad: 5, modV: 600 };
const WIN = { depth: 100, xo: -110, frame: 80, glass: 44, sillOut: 40, drip: 30, slope: 5, board: 20 };

/* ---------- 모델 ---------- */
function model(o) {
  o = Object.assign({ vent: 40, ins: 135, st: 200, asm: 350, pH: 1250, slab: 200, floors: null, base: 3, GL: -150, head: 2200, sill: 700, cat: null }, o || {});
  const C = o.cat || { name: '징크 (티타늄 아연) 두겁', t: 0.8, over: 40, drip: { leg: 50, kick: 15, off: 25 }, in: { leg: 80, kick: 10 }, slope: 0.05, gap: 10, join: '거멀접기 이음 + 받침판 150', clip: 600 };
  const FL = o.floors || [{ no: 1, z: 0, H: 4000 }, { no: 2, z: 4000, H: 4000 }, { no: 3, z: 8000, H: 3000 }, { no: 4, z: 11000, H: 3000 }];
  const fin = FLOOR.reduce((a, x) => a + x.t, 0), st = o.st, ins = o.ins, vent = o.vent, xI = -ins, xV = -(ins + vent), xS = xV - RS.panel, top = FL[FL.length - 1];
  const zR = top.z + top.H - fin, zTop = zR + o.asm + o.pH, cop = 50, sub = 18, zRC = zTop - cop - sub, xIn = st + 16 + 50, Zmin = o.GL - 1700, X1 = 1600, GL = o.GL;
  const P = [], T = [], LV = [];
  const poly = (pts, f, sw, dash) => P.push({ t: 'p', pts, f, sw, dash }), rect = (x0, z0, x1, z1, f, sw) => poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], f, sw), line = (pts, sw, dash) => P.push({ t: 'l', pts, sw, dash }), memb = (pts, th) => P.push({ t: 'm', pts, th });
  const tag = (x, z, side, title, items, id) => T.push({ x, z, side, title, items, id });
  const wins = FL.filter(f => f.no >= o.base).map(f => ({ f, s: f.z + o.sill, h: f.z + o.head }));
  const inWin = z => wins.some(w => z > w.s - 150 && z < w.h + 150);
  /* RC 벽 (창 구멍 빼고) */
  let z0 = Zmin; wins.forEach(w => { rect(0, z0, st, w.s - WIN.board, 'hC', 'cut'); z0 = w.h; }); rect(0, z0, st, zRC, 'hC', 'cut');
  /* 슬래브 · 바닥 겹 */
  FL.forEach(f => { const SL = f.z - fin; rect(st, SL - o.slab, X1, SL, 'hC', 'cut'); let z = SL; FLOOR.forEach((L, i) => { rect(st + 10, z, X1, z + L.t, i === 0 ? 'hW2' : 'hM', 'thin'); z += L.t; }); line([[st + 5, SL], [st + 5, SL + fin]], 'thin');
    LV.push({ z: f.z, t: f.no + 'F FL ' + (f.z >= 0 ? '+' : '') + f.z.toLocaleString() }); });
  LV.push({ z: zR, t: 'RF SL +' + zR.toLocaleString() }, { z: zR + o.asm, t: '옥상 FL +' + (zR + o.asm).toLocaleString() }, { z: GL, t: 'GL ' + GL });
  rect(st, zR - o.slab, X1, zR, 'hC', 'cut');
  /* 지붕 겹 + 치켜올림 + 내측 XPS */
  const mz = x => 90 - (x - st) / 50, cant = 60; poly([[st, zR], [X1, zR], [X1, zR + mz(X1)], [st + cant, zR + mz(st + cant)], [st, zR + mz(st) + cant]], 'hM', 'thin');
  memb([[st, zR + o.asm + 300], [st, zR + mz(st) + cant], [st + cant, zR + mz(st + cant)], [X1, zR + mz(X1)]], 8);
  poly([[st + 66, zR + mz(st + 66) + 8], [X1, zR + mz(X1) + 8], [X1, zR + o.asm - 82], [st + 66, zR + o.asm - 82]], 'hX', 'thin');
  line([[st + 66, zR + o.asm - 81], [X1, zR + o.asm - 81]], 'thin', '1 1'); rect(st + 66, zR + o.asm - 80, X1, zR + o.asm, 'hC', 'thin');
  rect(st + 16, zR + o.asm, xIn, zRC, 'hX', 'thin'); rect(st + 8, zR + o.asm + 270, st + 22, zR + o.asm + 310, '#000', 0);
  const zFall = zTop - Math.round((xIn + 30 - (xS - C.over)) * C.slope);
  line([[xIn + 2, zFall - cop - sub - 10], [xIn + 2, zR + o.asm + 220], [xIn - 30, zR + o.asm + 180]], 'view');
  /* 두겁 */
  rect(xS + 8, zRC, xIn, zRC + sub, 'hP', 'thin'); const d = C.drip, cx0 = xS - C.over, cx1 = xIn + 30;
  line([[cx0 + d.kick, zTop - cop - d.leg - d.kick], [cx0, zTop - cop - d.leg], [cx0, zTop], [cx1, zFall], [cx1, zFall - cop - C.in.leg], [cx1 - C.in.kick, zFall - cop - C.in.leg - C.in.kick]], 'cut');
  /* 바깥 단열 */
  rect(-108, Zmin, -8, GL + 600, 'hX', 'thin'); memb([[-4, Zmin], [-4, GL + 300]], 8);
  let zi = GL + 600; wins.forEach(w => { rect(xI, zi, 0, w.s - 10, 'hW', 'thin'); rect(xI, w.h - 40, WIN.xo, w.h + 20, 'hW', 'thin'); rect(WIN.xo + WIN.depth, w.h, 0, w.h + 20, 'hW', 'thin'); zi = w.h + 20; }); rect(xI, zi, 0, zRC, 'hW', 'thin');
  /* 레일 · 브라켓 · 앵커 */
  for (let z = zRC - 250; z > GL + 800; z -= RS.brk) { if (inWin(z)) continue; rect(-RS.pad, z - 60, 0, z + 60, '#000', 0); line([[-RS.pad, z + 50], [xV, z + 50]], 'cut'); line([[-RS.pad, z + 50], [-RS.pad, z - 60]], 'cut'); line([[-RS.pad - 20, z], [st * 0.4, z]], 'cut'); }
  { let z = GL + 750; const segs = []; wins.forEach(w => { segs.push([z, w.s - 60]); z = w.h + 40; }); segs.push([z, zRC + 10]); segs.forEach(([a, b]) => rect(xV, a, xV + 6, b, '#555', 'thin')); }
  /* 슬레이트 (두겁 밑에서 아래로 600, 창 자리 비움) */
  const zPan = zTop - cop - d.leg - 5; for (let zj = zPan; zj > GL + 750; zj -= RS.modV) { const a = Math.max(GL + 750 + RS.gap, zj - RS.modV + RS.gap), b = zj, cut = wins.find(w => b > w.s - 60 && a < w.h + 40);
    if (cut) { if (b > cut.h + 40) rect(xS, cut.h + 40, xV - 1, b, '#3a3d40', 'thin'); if (a < cut.s - 60) rect(xS, a, xV - 1, cut.s - 60, '#3a3d40', 'thin'); } else rect(xS, a, xV - 1, b, '#3a3d40', 'thin'); }
  /* 창 */
  wins.forEach(w => { const x0 = WIN.xo, x1 = WIN.xo + WIN.depth, gm = (x0 + x1) / 2;
    rect(x0, w.h - WIN.frame, x1, w.h, '#fff', 'cut'); rect(x0, w.s, x1, w.s + WIN.frame, '#fff', 'cut'); line([[x0 + 30, w.h - WIN.frame], [x0 + 30, w.h]], 'thin'); line([[x0 + 30, w.s], [x0 + 30, w.s + WIN.frame]], 'thin');
    [-WIN.glass / 2, 0, WIN.glass / 2].forEach(dx => line([[gm + dx, w.s + WIN.frame], [gm + dx, w.h - WIN.frame]], 'view'));
    line([[x0, w.h + 5], [xS - 20, w.h + 5], [xS - 20, w.h - 15]], 'cut');
    const sx = xS - WIN.sillOut, sz = w.s - 10 - Math.tan(WIN.slope * Math.PI / 180) * (x0 - sx); line([[x0 + 10, w.s - 2], [x0, w.s - 10], [sx, sz], [sx, sz - WIN.drip], [sx + 10, sz - WIN.drip - 8]], 'cut');
    rect(xI, w.s - 120, x0, w.s - 12, 'hX', 'thin');
    rect(x1, w.s - WIN.board, st + 40, w.s, '#d9d9d9', 'thin');
    line([[x1 + 4, w.h], [x1 + 4, w.h + 30]], 'view', '1 0.6'); line([[x1 + 4, w.s - WIN.board], [x1 + 4, w.s + 30]], 'view', '1 0.6'); });
  /* 기단 · 배수 · 흙 */
  rect(xS - 30, GL - 200, xV - 1, GL + 750, 'hC', 'cut'); line([[xV + 2, GL + 760], [xI - 2, GL + 760]], 'view', '0.6 0.4');
  rect(-1600, Zmin, xS - 330, GL, 'hE', 0); rect(xS - 330, GL - 300, xS - 30, GL, 'hG', 'thin'); line([[-1600, GL], [xS - 330, GL]], 'cut'); line([[xS - 330, Zmin], [xS - 330, GL - 300], [xS - 30, GL - 300]], 'thin');
  rect(xS - 30, Zmin, -108, GL - 200, 'hE', 0); line([[-112, Zmin], [-112, GL - 50]], 'view', '2 1');
  /* ---- 캡션 (L = 밖, R = 안) ---- */
  const wb = wins[0] || { s: o.sill, h: o.head };
  tag((cx0 + cx1) / 2, (zTop + zFall) / 2, 'L', '두겁 (' + C.name.split(' ')[0] + ')', [C.name + ' ' + C.t + 't', '물끊기 ' + d.leg + ' + ' + d.kick + ' · 외장면 띄움 ' + d.off, '윗면 물매 ' + Math.round(C.slope * 100) + '% · 안쪽 다리 ' + C.in.leg, '방부 합판 ' + sub + ' · 클립 @' + C.clip, '이음 ' + C.gap + ' · ' + C.join], 'cop');
  tag(1000, zR + o.asm - 40, 'R', '지붕 (외단열 보호형)', ROOF.slice().reverse().map(x => x.n + ' ' + x.d).concat(['RC 슬래브 ' + o.slab]), 'roof');
  tag(st + 30, zR + mz(st) + 30, 'R', '방수 치켜올림', ['몰탈 캔트 ' + cant + '×' + cant + ' (45°)', '시트방수 ≥ 300 (마감면 위)', '누름바 + 실란트', '금속 후레싱 0.8t', '내측 XPS 50 (열교 끊기)'], 'up');
  tag(xS + 5, zRC - 800, 'L', '외벽 (슬레이트 레인스크린)', ['천연 슬레이트 ' + RS.panel + ' · 모듈 ' + RS.modV + ' · 오픈 줄눈 ' + RS.gap, '스테인리스 히든 클립', '통기층 ' + vent + ' · Al T 레일 ' + RS.rail + '×' + vent, 'Al L 브라켓 @' + RS.brk + ' · 열교 패드 ' + RS.pad, '앵커 M10 STS (매입 ' + RS.anch + ')', '미네랄울 ' + ins + ' · RC ' + st], 'wall');
  tag(xS - 20, wb.h - 5, 'L', '창 머리', ['금속 후레싱 0.8t · 물끊기 15', '미네랄울 프레임 앞 겹침 40', '슬레이트 끝 + 방충망 (통기)'], 'head');
  tag(WIN.xo + WIN.depth / 2, (wb.s + wb.h) / 2, 'R', '창호', ['Al 단열 프레임 깊이 ' + WIN.depth + ' (단열 면 설치)', '3중 유리 ' + WIN.glass + ' (4-16-4-16-4)', '실내 기밀 · 실외 투습 방수 테이프', '설치 앵글 브라켓 @600'], 'win');
  tag(xS - WIN.sillOut + 5, wb.s - 20, 'L', '창대 (밖)', ['Al 창대 2.0t · 물매 ' + WIN.slope + '°', '내밂 ' + WIN.sillOut + ' · 물끊기 ' + WIN.drip, '창대 밑 XPS 받침 · 끝막이 캡'], 'sill');
  tag(st + 20, wb.s - 10, 'R', '창대판 (안)', ['인조대리석 ' + WIN.board, 'RC 창대 위 몰탈 고정'], 'board');
  wins.forEach(w => tag(800, w.f.z - fin + 60, 'R', '바닥 (주거층)', FLOOR.slice().reverse().map(x => x.n + ' ' + x.d).concat(['RC 슬래브 ' + o.slab, '측면 완충재 10']), 'floor'));
  tag(xS - 15, GL + 400, 'L', '기단', ['프리캐스트 콘크리트 패널 60', '(GL − 200 ~ +750)', '통기 하부 방충망 · 물빠짐', 'XPS 100 (GL + 600까지)'], 'plinth');
  tag(xS - 180, GL - 150, 'L', '배수 · 지하 외벽', ['자갈 배수 띠 300 · 입경 20–40', '딤플 배수판 + 보호 부직포', '시트방수 (GL + 300까지) · XPS 100', '되메우기 흙'], 'below');
  return { P, T, LV, o, C, FL, zR, zTop, zRC, wins, GL, Zmin, xS, X1, fin };
}

/* ---------- 뷰 정의 (모델 구간) ---------- */
function views(M) { const f = M.wins[0] ? M.wins[0].f : M.FL[M.FL.length - 1], w = M.wins[0] || { s: f.z + 700, h: f.z + 2200 }, nx = M.FL.find(x => x.no === f.no + 1), SLn = (nx ? nx.z : M.zR + M.fin) - M.fin, SL = f.z - M.fin;
  return [
    { id: 'S-01', name: '외벽 전체 단면', x: [-1000, 1400], zones: [[M.zR - 400, M.zTop + 200], [SL - 350, SLn + 60], [M.GL - 1200, M.GL + 1250]] },
    { id: 'D-01', name: '파라펫 · 평지붕', x: [-520, 1000], zones: [[M.zR - 350, M.zTop + 150]] },
    { id: 'D-02', name: '창 머리', x: [-520, 900], zones: [[w.h - 300, SLn + 60]] },
    { id: 'D-03', name: '창대 · 바닥', x: [-560, 900], zones: [[SL - 300, w.s + 350]] },
    { id: 'D-04', name: '기단 · 배수', x: [-700, 820], zones: [[M.GL - 1000, M.GL + 1000]] }
  ]; }

/* ---------- 그리기 ---------- */
const PAT = `<pattern id="hC" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1.2" r="0.28"/><circle cx="4" cy="3.6" r="0.2"/><path d="M2.6 0.6 l0.7 1 h-1.4z M0.8 3.6 l0.6 0.9 h-1.2z M4.6 4.9 l0.6 0.8 h-1.2z" fill="none" stroke="#000" stroke-width="0.12"/></pattern>
<pattern id="hM" width="1.6" height="1.6" patternUnits="userSpaceOnUse"><circle cx="0.4" cy="0.4" r="0.14"/><circle cx="1.2" cy="1.1" r="0.14"/></pattern>
<pattern id="hX" width="2.4" height="2.4" patternUnits="userSpaceOnUse"><path d="M0 2.4 L2.4 0 M0 0 L2.4 2.4" stroke="#000" stroke-width="0.1"/></pattern>
<pattern id="hW" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0 C2.7 0,2.7 1.5,1.5 1.5 S0.3 3,3 3" fill="none" stroke="#000" stroke-width="0.12"/></pattern>
<pattern id="hW2" width="2" height="1" patternUnits="userSpaceOnUse"><path d="M0 0.5 Q0.5 0 1 0.5 T2 0.5" fill="none" stroke="#000" stroke-width="0.1"/></pattern>
<pattern id="hP" width="4" height="1.6" patternUnits="userSpaceOnUse"><path d="M0 0.4 Q1 0 2 0.4 T4 0.4 M0 1.2 Q1 0.8 2 1.2 T4 1.2" fill="none" stroke="#000" stroke-width="0.08"/></pattern>
<pattern id="hE" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5 L5 0 M-1 1 L1 -1 M4 6 L6 4" stroke="#000" stroke-width="0.12"/><circle cx="1.5" cy="1.5" r="0.25"/></pattern>
<pattern id="hG" width="2.4" height="2.4" patternUnits="userSpaceOnUse"><circle cx="0.8" cy="0.8" r="0.55" fill="none" stroke="#000" stroke-width="0.1"/><circle cx="2" cy="1.9" r="0.4" fill="none" stroke="#000" stroke-width="0.1"/></pattern>`;
const fillOf = f => !f ? 'none' : /^h/.test(f) ? `url(#${f})` : f, swOf = s => s === 0 ? 0 : LW[s] || LW.view, f2 = p => p[0].toFixed(2) + ',' + p[1].toFixed(2);

function drawView(M, V, cell, uid, colW) {
  const gapP = 7, titleH = 10, availW = cell.w - 2 * colW - 4, availH = cell.h - titleH - 4, mw = V.x[1] - V.x[0], mh = V.zones.reduce((a, z) => a + z[1] - z[0], 0), nG = V.zones.length - 1;
  const s = SCALES.find(k => mw / k <= availW && mh / k + nG * gapP <= availH) || SCALES[SCALES.length - 1];
  const dw = mw / s, dh = mh / s + nG * gapP, ox = cell.x + colW + 2 + (availW - dw) / 2, oy = cell.y + titleH + (availH - dh) / 2;
  const zs = V.zones.slice().sort((a, b) => b[1] - a[1]); let cy = oy; const Z = zs.map(z => { const r = { a: z[0], b: z[1], y: cy }; cy += (z[1] - z[0]) / s + gapP; return r; });
  const X = x => ox + (x - V.x[0]) / s, toP = (x, z) => { const k = Z.find(q => z >= q.a - 1e-6 && z <= q.b + 1e-6); return k ? [X(x), k.y + (k.b - z) / s] : null; };
  let out = '', defs = '';
  Z.forEach((k, i) => { const cid = uid + 'z' + i; defs += `<clipPath id="${cid}"><rect x="${ox}" y="${k.y}" width="${dw}" height="${(k.b - k.a) / s}"/></clipPath>`; let g = '';
    const pp = (x, z) => [X(x), k.y + (k.b - z) / s];
    M.P.forEach(e => { const pts = e.pts.map(p => f2(pp(p[0], p[1]))).join(' ');
      if (e.t === 'p') g += `<polygon points="${pts}" fill="${fillOf(e.f)}" stroke="#000" stroke-width="${swOf(e.sw)}"/>`;
      else if (e.t === 'l') g += `<polyline points="${pts}" fill="none" stroke="#000" stroke-width="${swOf(e.sw)}"${e.dash ? ` stroke-dasharray="${e.dash}"` : ''}/>`;
      else if (e.t === 'm') { const w = Math.max(0.7, e.th / s); g += `<polyline points="${pts}" fill="none" stroke="#fff" stroke-width="${w}"/><polyline points="${pts}" fill="none" stroke="#000" stroke-width="${w}" stroke-dasharray="${(w * 1.4).toFixed(2)} ${(w * 1.4).toFixed(2)}"/>`; } });
    out += `<g clip-path="url(#${cid})">${g}</g>`;
    /* 절단선 (잡지 상세 방식): 잘린 쪽마다 가로선 + 가운데 Z 꺾임, 그림 폭보다 2mm 넘게 */
    const brk = y => { const xa = ox - 2, xb = ox + dw + 2, xm = (xa + xb) / 2; return `<polyline points="${xa},${y} ${xm - 1.2},${y} ${xm - 0.4},${y - 1.6} ${xm + 0.4},${y + 1.6} ${xm + 1.2},${y} ${xb},${y}" fill="none" stroke="#000" stroke-width="${LW.view}"/>`; };
    if (i > 0) out += brk(k.y); if (i < Z.length - 1) out += brk(k.y + (k.b - k.a) / s); });
  M.LV.forEach(l => { const p = toP(V.x[1], l.z); if (!p) return; out += `<polyline points="${p[0] - 6},${p[1]} ${p[0] + 1},${p[1]}" stroke="#000" stroke-width="${LW.thin}" fill="none"/><polygon points="${p[0] + 1},${p[1]} ${p[0] + 2.2},${p[1] - 1.4} ${p[0] - 0.2},${p[1] - 1.4}" fill="#000"/><text x="${p[0] + 3}" y="${p[1] - 0.5}" font-size="${FT.small}">${l.t}</text>`; });
  /* 캡션 */
  const seen = new Set(), tg = M.T.map(t => ({ t, p: toP(t.x, t.z) })).filter(o => o.p && o.p[0] >= ox - 0.5 && o.p[0] <= ox + dw + 0.5).filter(o => !seen.has(o.t.id) && seen.add(o.t.id));   /* 같은 태그 (층마다 바닥)는 뷰마다 한 번 */
  ['L', 'R'].forEach(side => { const L = tg.filter(o => o.t.side === side).sort((a, b) => a.p[1] - b.p[1]); if (!L.length) return;
    const xT = side === 'L' ? cell.x + 1 : cell.x + cell.w - colW + 3, edge = side === 'L' ? cell.x + colW - 1 : cell.x + cell.w - colW + 1, lh = FT.item * 1.35;
    const hOf = o => FT.title + 1.2 + o.t.items.length * lh + 2.5; let y = cell.y + titleH + FT.title; L.forEach(o => { o.y = Math.max(y, o.p[1]); y = o.y + hOf(o); });
    const bot = cell.y + cell.h; for (let i = L.length - 1; i >= 0; i--) { const lim = i === L.length - 1 ? bot : L[i + 1].y; if (L[i].y + hOf(L[i]) - FT.title > lim) L[i].y = Math.max(cell.y + titleH + FT.title, lim - hOf(L[i]) + FT.title); }
    let lane = 0; L.forEach(o => { const yT = o.y, yA = o.p[1], xA = o.p[0], yL = yT + 0.8;
      out += `<text x="${xT}" y="${yT}" font-size="${FT.title}" font-weight="700">${o.t.title}</text>`; o.t.items.forEach((it, j) => { out += `<text x="${xT}" y="${yT + 1.2 + (j + 1) * lh}" font-size="${FT.item}">${it}</text>`; });
      out += `<line x1="${side === 'L' ? xT : edge}" y1="${yL}" x2="${side === 'L' ? edge : xT + colW - 6}" y2="${yL}" stroke="#000" stroke-width="${LW.lead}"/>`;
      const sg = side === 'L' ? 1 : -1; let pts;
      if (Math.abs(yL - yA) < 0.4) pts = [[edge, yL], [xA, yL]]; else { const xE = edge + sg * (2 + 1.2 * lane++); pts = [[edge, yL], [xE, yL], [xE, yA], [xA, yA]]; }
      out += `<polyline points="${pts.map(f2).join(' ')}" fill="none" stroke="#000" stroke-width="${LW.lead}"/><circle cx="${xA}" cy="${yA}" r="0.6"/>`; }); });
  out += `<circle cx="${cell.x + colW + 5}" cy="${cell.y + 4.5}" r="3.6" fill="none" stroke="#000" stroke-width="${LW.view}"/><text x="${cell.x + colW + 5}" y="${cell.y + 5.6}" font-size="2.4" text-anchor="middle" font-weight="700">${V.id.split('-')[1]}</text>`
    + `<text x="${cell.x + colW + 10.5}" y="${cell.y + 5.6}" font-size="${FT.view}" font-weight="700">${V.id}  ${V.name}</text><text x="${cell.x + colW + 10.5}" y="${cell.y + 9}" font-size="${FT.small}">1 : ${s}</text>`;
  return { svg: out, defs, s };
}

function sheet(o) {
  o = Object.assign({ paper: 'A1', orient: 'L', title: '외벽 상세 — 파라펫 · 창 · 기단', no: 'A-501', proj: '26-2 설계스튜디오 8 · 후평동 904 주거동', date: '' }, o || {});
  const M = model(o), VS = views(M); let [W, H] = PAPER[o.paper] || PAPER.A1; if (o.orient === 'P') [W, H] = [H, W];
  const mL = 20, m = 10, ix = mL, iy = m, iw = W - mL - m, ih = H - 2 * m, tbH = 26, colW = { A1: 46, A2: 38, A3: 32 }[o.paper] || 46;
  const secW = Math.round(iw * (o.orient === 'P' ? 0.42 : 0.36)), gw = iw - secW, gh = ih - tbH, cells = [{ x: ix, y: iy, w: secW, h: gh }];
  if (o.orient === 'P') for (let r = 0; r < 4; r++) cells.push({ x: ix + secW, y: iy + r * gh / 4, w: gw, h: gh / 4 });   /* 세로 용지: 상세 4개를 오른쪽에 한 줄씩 */
  else for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) cells.push({ x: ix + secW + c * gw / 2, y: iy + r * gh / 2, w: gw / 2, h: gh / 2 });
  let body = '', defs = PAT; const sc = [];
  VS.forEach((V, i) => { const c = cells[i]; if (!c) return; const r = drawView(M, V, { x: c.x + 3, y: c.y + 3, w: c.w - 6, h: c.h - 6 }, 'v' + i, colW); body += r.svg; defs += r.defs; sc.push(V.id + ' 1:' + r.s);
    body += `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="none" stroke="#000" stroke-width="${LW.thin}"/>`; });
  const ty = iy + ih - tbH; body += `<rect x="${ix}" y="${iy}" width="${iw}" height="${ih}" fill="none" stroke="#000" stroke-width="${LW.frame}"/>`;
  const col = [0, 0.42, 0.64, 0.82].map(t => ix + iw * t); col.slice(1).forEach(x => { body += `<line x1="${x}" y1="${ty}" x2="${x}" y2="${iy + ih}" stroke="#000" stroke-width="${LW.thin}"/>`; });
  const lab = (x, l, v, sz) => `<text x="${x + 2}" y="${ty + 4.5}" font-size="${FT.small}">${l}</text><text x="${x + 2}" y="${ty + 13}" font-size="${sz}" font-weight="700">${v}</text>`;
  body += lab(col[0], '도면명', o.title, 5) + `<text x="${col[0] + 2}" y="${ty + 21}" font-size="${FT.small}">${o.proj}</text>`;
  body += lab(col[1], '축척', sc.slice(0, 3).join('   '), 2.2) + `<text x="${col[1] + 2}" y="${ty + 18}" font-size="2.2" font-weight="700">${sc.slice(3).join('   ')}</text>`;
  body += lab(col[2], '용지', o.paper + (o.orient === 'P' ? ' 세로 ' : ' 가로 ') + W + ' × ' + H, 3) + `<text x="${col[2] + 2}" y="${ty + 21}" font-size="${FT.small}">치수 mm · ai-draft (제조사 · 에너지 · 법규 대조 전)</text>`;
  body += lab(col[3], '도면 번호', o.no, 6) + `<text x="${col[3] + 2}" y="${ty + 21}" font-size="${FT.small}">${o.date}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm" font-family="Pretendard, 'Noto Sans KR', sans-serif" style="background:#fff"><defs>${defs}</defs><rect width="${W}" height="${H}" fill="#fff"/><line x1="${ix}" y1="${ty}" x2="${ix + iw}" y2="${ty}" stroke="#000" stroke-width="${LW.view}"/>${body}</svg>`;
}
function svg(o) { return sheet(o); }
const api = { sheet, svg, model, views, PAPER, ROOF, FLOOR, RS, WIN, version: 'D2' };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ROOFDETAIL = api;
})(typeof self !== 'undefined' ? self : this);
