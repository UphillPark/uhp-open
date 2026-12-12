/* roofdetail.js — 외벽 상세 (D-722 → D-723 → D-724, ai-draft 치수 · 제조사 · 법규 대조 전). 위젯 · node 공용: window.ROOFDETAIL / module.exports.
   한 모델 → 다섯 상세: 외벽 하나를 기초 ~ 두겁까지 실제 mm로 한 번 만들고 (model), 뷰는 z 구간으로 자름 → 수치 통일.
   D-01 파라펫 · 평지붕 / D-02 기준층 창 (창 머리 · 블라인드 · 창대 · 바닥 · 반자) / D-03 전이층 (전이보 + 위 벽식 · 아래 기둥 · 2F 상가 창) / D-04 기단 · 1F / D-05 지하 외벽 · 매트기초.
   출력 두 가지 (D-724, mine): 'each' = 상세마다 한 장 (A3 세로) · 'tall' = 다섯 구간을 세로로 쌓은 전체 단면 한 장 (A1 세로), 둘 다 1:20 (o.scale로 바꿈).
   창 하나를 모든 파사드 창에 씀 (주거 창 · 상가 창): 레퍼런스 = 단열 알루미늄 창호 75 계열 일반형 (예: Schüco AWS 75.SI+ 류, 형상은 일반화한 것) + 외부 블라인드 (Z 슬랫, Al 박스는 슬레이트 뒤).
   좌표: x = 주거층 RC 바깥면 0 (밖 −, 안 +), z = 1F FL 0. 시트 = 용지 mm (선 · 글 · 해치는 축척과 무관).
   캡션: 왼쪽 칸 글 같은 x · 오른쪽 칸 글 같은 x · 지시선 가로 · 세로만 · 제목 2.6 굵게 + 밑줄 · 항목 2.0 (겹 순서). */
(function (root) {
'use strict';
const PAPER = { A0: [1189, 841], A1: [841, 594], A2: [594, 420], A3: [420, 297] };
const LW = { cut: 0.5, view: 0.25, thin: 0.13, hair: 0.08, lead: 0.18, frame: 0.7 }, FT = { title: 2.6, item: 2.0, view: 4.0, small: 1.8 };
const SCALES = [5, 10, 20, 25, 50];
const ROOF = [
  { k: 'mortar', t: 60, n: '물매 몰탈', d: '30–90 (1/50)' },
  { k: 'membrane', t: 8, n: '개량 아스팔트 시트방수 2겹', d: '4 + 4 (프라이머 위)' },
  { k: 'xps', t: 200, n: '압출법 보온판 XPS 1호', d: '200' },
  { k: 'fabric', t: 2, n: '분리 부직포', d: '2' },
  { k: 'conc', t: 80, n: '누름 콘크리트', d: '80 (와이어메시 · 신축줄눈 @3,000)' }
];
const FLOOR = [{ t: 30, n: '완충재 (EPS 차음)', d: '30' }, { t: 40, n: '경량 기포 콘크리트', d: '40' }, { t: 40, n: '마감 몰탈 + 바닥재', d: '40' }];
const RS = { panel: 10, gap: 8, rail: 40, brk: 600, anch: 80, pad: 5, modV: 600 };
/* 창 (모든 파사드 창 공용): 프레임 75 · 단열바 24 × 2 · 3중 유리 44 (4 + 16Ar + 4 + 16Ar + 4) · 웜엣지 간봉 · 1차 부틸 · 2차 실리콘 · EPDM 개스킷 · 비드 · 세팅 블록 · 앵글 브라켓 · PU 폼 · 안 기밀 · 밖 투습 테이프 · 외부 블라인드 박스 */
const WIN = { xf: -80, D: 75, fh: 60, sash: 75, igu: [4, 16, 4, 16, 4], edge: 18, spacer: 8, sec: 6, setting: 5, box: { w: 85, h: 200 }, slat: 'Z-90', stack: 160, sillOut: 40, drip: 30, slope: 5, board: 20, brk: 'L-75×50×5 @600' };
const IN = { bond: 10, gb: 12.5, ceil: 2300, ceilB: 19 };   /* 내부 마감: 석고보드 12.5 GL 본드 (공간 10) · 반자 석고보드 9.5 × 2 · 반자 높이 2,300 */
const TR = { beam: 1500, bw: 700, col: 800, slabP: 250, edge: 600 };   /* 전이보 (2F 천장) · 기둥 · 공공층 슬래브 · 테두리보 */
const BF = { wall: 400, mat: 1000, topping: 150, prot: 50, lean: 60, gravel: 200, toe: 800, B1: -4000 };   /* 지하 외벽 · 매트기초 */

function model(o) {
  o = Object.assign({ vent: 40, ins: 135, st: 200, asm: 350, pH: 1250, slab: 200, floors: null, base: 3, GL: -150, head: 2200, sill: 700, cat: null }, o || {});
  const C = o.cat || { name: '징크 (티타늄 아연) 두겁', t: 0.8, over: 40, drip: { leg: 50, kick: 15, off: 25 }, in: { leg: 80, kick: 10 }, slope: 0.05, gap: 10, join: '거멀접기 이음 + 받침판 150', clip: 600 };
  const FL = (o.floors || [{ no: 1, z: 0, H: 4000 }, { no: 2, z: 4000, H: 4000 }, { no: 3, z: 8000, H: 3000 }, { no: 4, z: 11000, H: 3000 }, { no: 5, z: 14000, H: 3000 }]).slice().sort((a, b) => a.z - b.z);
  const fin = FLOOR.reduce((a, x) => a + x.t, 0), st = o.st, ins = o.ins, vent = o.vent, xI = -ins, xV = -(ins + vent), xS = xV - RS.panel, top = FL[FL.length - 1], GL = o.GL;
  const zR = top.z + top.H - fin, zTop = zR + o.asm + o.pH, cop = 50, sub = 18, zRC = zTop - cop - sub, xIn = st + 16 + 50, X1 = 1700;
  const res = FL.filter(f => f.no >= o.base), pub = FL.filter(f => f.no < o.base), fT = res[0] || top, SLT = fT.z - fin;   /* 전이 = 기준층 슬래브 */
  const B1FL = BF.B1, matTop = B1FL - BF.topping, matBot = matTop - BF.mat, Zmin = matBot - BF.prot - BF.lean - BF.gravel - 400;
  const P = [], T = [], LV = [];
  const poly = (pts, f, sw, dash) => P.push({ t: 'p', pts, f, sw, dash }), rect = (x0, z0, x1, z1, f, sw, dash) => { if (z1 - z0 > 0.1 && Math.abs(x1 - x0) > 0.1) poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], f, sw, dash); }, line = (pts, sw, dash) => P.push({ t: 'l', pts, sw, dash }), memb = (pts, th) => P.push({ t: 'm', pts, th }), dot = (x, z, r) => P.push({ t: 'c', x, z, r });
  const tag = (x, z, side, title, items, id) => T.push({ x, z, side, title, items, id });
  /* ---- 창 하나 (모든 파사드 창): 머리 zH · 창대 zS ---- */
  const W = WIN, xf = W.xf, xb = xf + W.D, gm = xf + W.D / 2 + 4, gT = W.igu.reduce((a, b) => a + b, 0), g0 = gm - gT / 2;
  const glass = (zEdge, dir) => {   /* dir = −1 머리 (유리가 아래로) · +1 창대 (유리가 위로); 판 · 간봉 · 1차 부틸 · 2차 실리콘 */
    let x = g0; const zIn = zEdge + dir * 400; W.igu.forEach((t, i) => { if (i % 2 === 0) rect(x, Math.min(zEdge, zIn), x + t, Math.max(zEdge, zIn), '#e8f1f6', 'thin'); else { const a = zEdge + dir * W.sec, b = a + dir * W.spacer; rect(x, Math.min(zEdge, a), x + t, Math.max(zEdge, a), '#9a9a9a', 'hair'); rect(x + 1, Math.min(a, b), x + t - 1, Math.max(a, b), '#fff', 'thin'); dot(x + t / 2, (a + b) / 2, 0.9); line([[x, a], [x, b]], 'view'); line([[x + t, a], [x + t, b]], 'view'); } x += t; });
    line([[g0 + 4.5, zEdge + dir * 30], [g0 + 4.5, zIn]], 'hair', '2 2'); line([[g0 + gT - 4.5, zEdge + dir * 30], [g0 + gT - 4.5, zIn]], 'hair', '2 2');   /* Low-E 면 */
  };
  const frame = (zE, dir) => {   /* zE = 프레임 바깥 끝 (머리 = 위 끝, 창대 = 아래 끝), dir = 유리 쪽 방향 */
    const a = zE, b = zE + dir * W.fh, c = b + dir * (W.sash - 20);
    rect(xf, Math.min(a, b), xb, Math.max(a, b), '#fff', 'cut');   /* 바깥 틀 */
    rect(xf + 26, Math.min(a, b) + 6, xf + 50, Math.max(a, b) - 6, 'hX', 'thin');   /* 폴리아미드 단열바 24 × 2 */
    line([[xf + 8, Math.min(a, b) + 6], [xf + 8, Math.max(a, b) - 6]], 'hair'); line([[xb - 8, Math.min(a, b) + 6], [xb - 8, Math.max(a, b) - 6]], 'hair');
    rect(xf + 6, Math.min(b, c), xb + 14, Math.max(b, c), '#fff', 'cut');   /* 문짝 */
    rect(xf + 30, Math.min(b, c) + 5, xf + 54, Math.max(b, c) - 5, 'hX', 'thin');
    const zG = c - dir * W.edge;   /* 유리 끝 (홈 깊이 18) */
    rect(g0 - 5, Math.min(zG, c), g0, Math.max(zG, c) + 0, '#000', 0); rect(g0 + gT, Math.min(zG, c), g0 + gT + 5, Math.max(zG, c), '#000', 0);   /* EPDM 개스킷 밖 · 안 */
    rect(g0 + gT + 5, Math.min(c, c + dir * 22), xb + 12, Math.max(c, c + dir * 22), '#fff', 'thin');   /* 글레이징 비드 */
    if (dir > 0) rect(g0, zG - W.setting, g0 + gT, zG, '#000', 0);   /* 세팅 블록 5 */
    glass(zG, dir);
    rect(xb + 2, Math.min(a, a - dir * 0) - 0, xb + 2, Math.max(a, a), '#000', 0);
  };
  const win = (zS, zH, kind) => {
    /* 머리: 블라인드 박스 (슬레이트 뒤) · 슬랫 적층 · 내림 위치 점선 · 박스 밑 솔 · 앵글 브라켓 · PU 폼 · 테이프 */
    const bx0 = xV + 4, bx1 = xf - 4, bz0 = zH, bz1 = zH + W.box.h;
    rect(bx0, bz0, bx1, bz1, '#fff', 'cut'); for (let z = bz0 + 25; z < bz0 + 25 + W.stack * 0.6; z += 6) line([[bx0 + 12, z], [bx1 - 12, z + 4]], 'hair');
    line([[(bx0 + bx1) / 2, bz0], [(bx0 + bx1) / 2, zS + 60]], 'thin', '6 3');   /* 슬랫 내림 위치 */
    frame(zH, -1);
    rect(xb + 2, zH, st, zH + 6, '#000', 0);   /* 앵글 브라켓 (단면) */ line([[xb + 2, zH + 6], [xb + 2, zH + 60]], 'cut');
    rect(xb + 2, zH - 20, 0, zH, 'hF', 'hair'); rect(xb + 2, zS, 0, zS + 20, 'hF', 'hair');   /* PU 폼 */
    line([[0 + 2, zH - 30], [0 + 2, zH + 80]], 'view', '1 0.6'); line([[xf - 2, zH + 6], [xf - 2, zH - 40]], 'view', '0.4 0.4');   /* 안 기밀 · 밖 투습 테이프 */
    /* 창대: 금속 창대 5° · 물끊기 · 끝막이 · 받침 XPS · 하부 프로파일 · 실내 창대판 */
    rect(xf, zS - 30, xb, zS, '#fff', 'thin');   /* 하부 프로파일 30 */
    frame(zS, +1);
    const sx = xS - W.sillOut, sz = zS - 32 - Math.tan(W.slope * Math.PI / 180) * (xf - sx); line([[xf + 10, zS - 30], [xf, zS - 32], [sx, sz], [sx, sz - W.drip], [sx + 10, sz - W.drip - 8]], 'cut');
    rect(xI, zS - 140, xf, zS - 34, 'hX', 'thin');
    rect(xb + 2, zS - W.board - 2, st + IN.bond + IN.gb + 40, zS - 2, '#d9d9d9', 'thin');
    line([[xb + 6, zS - W.board - 2], [xb + 6, zS + 40]], 'view', '1 0.6');
    /* 실란트 + 백업재 (외장 ↔ 창대 · 박스) */ dot(xS + 4, bz0 - 2, 3); dot(xS - 6, sz + 4, 3);
  };
  /* ---- 레벨 ---- */
  FL.forEach(f => LV.push({ z: f.z, t: f.no + 'F FL ' + (f.z >= 0 ? '+' : '') + f.z.toLocaleString() }));
  LV.push({ z: zR, t: 'RF SL +' + zR.toLocaleString() }, { z: zR + o.asm, t: '옥상 FL +' + (zR + o.asm).toLocaleString() }, { z: GL, t: 'GL ' + GL }, { z: B1FL, t: 'B1 FL ' + B1FL.toLocaleString() });
  /* ---- 주거층 (기준층 ~ 지붕): RC 벽 200 · 슬래브 · 바닥 · 반자 · 창 · 실내 마감 ---- */
  const wins = res.map(f => ({ f, s: f.z + o.sill, h: f.z + o.head }));
  let z0 = SLT; wins.forEach(w => { rect(0, z0, st, w.s - W.board - 2, 'hC', 'cut'); z0 = w.h + 6; }); rect(0, z0, st, zRC, 'hC', 'cut');
  res.forEach((f, i) => { const SL = f.z - fin; if (i > 0) rect(st, SL - o.slab, X1, SL, 'hC', 'cut'); let z = SL; FLOOR.forEach((L, k) => { rect(st + IN.bond + IN.gb, z, X1, z + L.t, k === 0 ? 'hW2' : 'hM', 'thin'); z += L.t; });
    const zc = f.z + IN.ceil, nx = FL.find(x => x.no === f.no + 1), SLn = (nx ? nx.z : zR + fin) - fin;
    rect(st + IN.bond + IN.gb, zc, X1, zc + IN.ceilB, '#efefef', 'thin'); line([[st + 300, zc + IN.ceilB], [st + 300, SLn - o.slab]], 'hair'); line([[st + 900, zc + IN.ceilB], [st + 900, SLn - o.slab]], 'hair');   /* 반자 · 행거 */
    const w = wins.find(q => q.f === f); rect(st + IN.bond, f.z - 0, st + IN.bond + IN.gb, w.s - W.board - 2, '#f4f4f4', 'thin'); rect(st + IN.bond, w.h + 6, st + IN.bond + IN.gb, zc, '#f4f4f4', 'thin');   /* 석고보드 (GL 본드) */
    for (let z = SL + fin + 150; z < w.s - 60; z += 300) dot(st + IN.bond / 2, z, 4); for (let z = w.h + 150; z < zc; z += 300) dot(st + IN.bond / 2, z, 4); });
  /* 지붕 슬래브 · 지붕 겹 · 치켜올림 · 두겁 */
  rect(st, zR - o.slab, X1, zR, 'hC', 'cut');
  const mz = x => 90 - (x - st) / 50, cant = 60; poly([[st, zR], [X1, zR], [X1, zR + mz(X1)], [st + cant, zR + mz(st + cant)], [st, zR + mz(st) + cant]], 'hM', 'thin');
  memb([[st, zR + o.asm + 300], [st, zR + mz(st) + cant], [st + cant, zR + mz(st + cant)], [X1, zR + mz(X1)]], 8);
  poly([[st + 66, zR + mz(st + 66) + 8], [X1, zR + mz(X1) + 8], [X1, zR + o.asm - 82], [st + 66, zR + o.asm - 82]], 'hX', 'thin');
  line([[st + 66, zR + o.asm - 81], [X1, zR + o.asm - 81]], 'thin', '1 1'); rect(st + 66, zR + o.asm - 80, X1, zR + o.asm, 'hC', 'thin');
  rect(st + 16, zR + o.asm, xIn, zRC, 'hX', 'thin'); rect(st + 8, zR + o.asm + 270, st + 22, zR + o.asm + 310, '#000', 0);
  const zFall = zTop - Math.round((xIn + 30 - (xS - C.over)) * C.slope); line([[xIn + 2, zFall - cop - sub - 10], [xIn + 2, zR + o.asm + 220], [xIn - 30, zR + o.asm + 180]], 'view');
  rect(xS + 8, zRC, xIn, zRC + sub, 'hP', 'thin'); const d = C.drip, cx0 = xS - C.over, cx1 = xIn + 30;
  line([[cx0 + d.kick, zTop - cop - d.leg - d.kick], [cx0, zTop - cop - d.leg], [cx0, zTop], [cx1, zFall], [cx1, zFall - cop - C.in.leg], [cx1 - C.in.kick, zFall - cop - C.in.leg - C.in.kick]], 'cut');
  /* ---- 전이층: 전이보 (기준층 슬래브 밑, 깊이 1,500) · 위 벽식 · 아래 기둥 (단면 뒤) · 2F 상가 창 ---- */
  const bB = SLT - TR.beam; rect(0, bB, TR.bw, SLT, 'hC', 'cut'); rect(TR.bw, SLT - o.slab, X1, SLT, 'hC', 'cut');
  line([[TR.bw + 60, bB - 10], [TR.bw + 60, bB + 120]], 'thin'); line([[60, bB + 60], [TR.bw - 60, bB + 60]], 'hair', '8 4'); line([[60, SLT - 60], [TR.bw - 60, SLT - 60]], 'hair', '8 4');   /* 주근 (점선) */
  { let z = SLT; FLOOR.forEach((L, k) => { rect(st + IN.bond + IN.gb, z, X1, z + L.t, k === 0 ? 'hW2' : 'hM', 'thin'); z += L.t; }); }
  /* 공공층 (1F · 2F): 테두리보 · 슬래브 250 · 상가 창 (같은 창) · 기둥 (단면 뒤, 가는 선) · 천장 */
  const pubBot = f => f.z - fin, pubTopUnder = f => { const nx = FL.find(x => x.no === f.no + 1); return nx && nx.no === fT.no ? bB : (nx ? nx.z - fin - TR.edge : bB); };
  pub.forEach(f => { const SL = pubBot(f), uz = pubTopUnder(f), zS = f.z + 150, zH = uz - W.box.h - 20;
    if (f.no > 1) { rect(0, SL - TR.edge, 400, SL, 'hC', 'cut'); rect(400, SL - TR.slabP, X1, SL, 'hC', 'cut'); }
    let z = SL; FLOOR.forEach((L, k) => { rect(260, z, X1, z + L.t, k === 0 ? 'hW2' : 'hM', 'thin'); z += L.t; });
    rect(0, SL, 250, zS - 2, 'hC', 'cut');   /* 창 밑 RC 턱 */
    win(zS, zH, 'shop'); rect(xI, zH + W.box.h, 0, uz, 'hW', 'thin'); rect(xS, zH + W.box.h + RS.gap, xV - 1, uz + 400, '#3a3d40', 'thin');
    rect(300, SL + fin, 300 + TR.col, uz, 'none', 'thin', '3 2');   /* 기둥 800 (단면 뒤) */
    rect(900, f.z + 3000, X1, f.z + 3000 + IN.ceilB, '#efefef', 'thin'); });
  /* ---- 바깥 단열 · 레일 · 브라켓 · 슬레이트 (주거층 · 전이보 앞) ---- */
  rect(xI, bB - 400, 0, wins[0] ? wins[0].s - 30 : zRC, 'hW', 'thin');
  wins.forEach((w, i) => { const nxt = wins[i + 1]; rect(xI, w.h + W.box.h, 0, nxt ? nxt.s - 30 : zRC, 'hW', 'thin'); });
  const isOpen = z => wins.some(w => z > w.s - 160 && z < w.h + W.box.h + 60) || pub.some(f => z > f.z && z < pubTopUnder(f) + 100);
  for (let z = zRC - 250; z > bB - 300; z -= RS.brk) { if (isOpen(z)) continue; rect(-RS.pad, z - 60, 0, z + 60, '#000', 0); line([[-RS.pad, z + 50], [xV, z + 50]], 'cut'); line([[-RS.pad, z + 50], [-RS.pad, z - 60]], 'cut'); line([[-RS.pad - 20, z], [st * 0.4, z]], 'cut'); }
  const zPan = zTop - cop - d.leg - 5, zLow = bB - 400; for (let zj = zPan; zj > zLow; zj -= RS.modV) { const a = Math.max(zLow, zj - RS.modV + RS.gap), b = zj, cut = wins.find(w => b > w.s - 60 && a < w.h + W.box.h);
    if (cut) { if (b > cut.h + W.box.h) rect(xS, cut.h + W.box.h + RS.gap, xV - 1, b, '#3a3d40', 'thin'); if (a < cut.s - 60) rect(xS, a, xV - 1, cut.s - 60, '#3a3d40', 'thin'); } else rect(xS, a, xV - 1, b, '#3a3d40', 'thin'); }
  rect(xV, zLow, xV + 6, zRC + 10, '#555', 'thin');
  wins.forEach(w => win(w.s, w.h, 'res'));
  /* ---- 기단 (1F): RC 턱 · 콘크리트 기단 패널 (GL − 200 ~ 1F 창대) · 자갈 배수 띠 ---- */
  rect(xS - 30, GL - 200, xV - 1, 150 - 34, 'hC', 'cut'); rect(-108, GL - 1200, -8, 150 - 34, 'hX', 'thin');
  rect(xS - 330, GL - 300, xS - 30, GL, 'hG', 'thin'); line([[xS - 330, GL - 300], [xS - 30, GL - 300]], 'thin');
  /* ---- 지하 외벽 · 매트기초 · 배수 ---- */
  const SL1 = -fin; rect(0, matTop, BF.wall, SL1, 'hC', 'cut'); rect(BF.wall, SL1 - 300, X1, SL1, 'hC', 'cut');
  rect(-BF.toe, matBot, X1, matTop, 'hC', 'cut'); rect(BF.wall, matTop, X1, B1FL, 'hM', 'thin');   /* 매트 1,000 · 무근 150 (물매 · 트렌치) */
  memb([[-BF.toe - 20, matBot - BF.prot], [X1, matBot - BF.prot]], 6); rect(-BF.toe - 20, matBot - BF.prot, X1, matBot, 'hM', 'thin');
  rect(-BF.toe - 120, matBot - BF.prot - BF.lean, X1, matBot - BF.prot - 3, 'hC', 'thin'); rect(-BF.toe - 220, matBot - BF.prot - BF.lean - BF.gravel, X1, matBot - BF.prot - BF.lean, 'hG', 'thin');
  memb([[-4, GL + 300], [-4, matTop], [-BF.toe, matTop], [-BF.toe - 20, matBot - BF.prot]], 6);   /* 외벽 → 기초 옆 → 바닥 방수 이어짐 */
  rect(-60, matTop, -10, GL - 1200, 'hX', 'thin'); line([[-70, matTop], [-70, GL - 50]], 'view', '2 1');   /* 보호판 50 · 딤플 배수판 */
  rect(-BF.toe - 400, matTop - 300, -BF.toe - 20, matTop + 100, 'hG', 'thin'); dot(-BF.toe - 210, matTop - 120, 75); dot(-BF.toe - 210, matTop - 120, 65);   /* 유공관 Ø150 · 자갈 · 부직포 */
  poly([[-1300, GL], [xS - 330, GL], [xS - 330, GL - 300], [-72, GL - 300], [-72, matTop + 100], [-BF.toe - 400, matTop + 100], [-BF.toe - 400, matTop - 300], [-1300, matTop - 300]], 'hE', 0); line([[-1300, GL], [xS - 330, GL]], 'cut');
  rect(-1300, Zmin, X1, matBot - BF.prot - BF.lean - BF.gravel, 'hE2', 0);
  /* ---- 캡션 (L = 밖, R = 안) ---- */
  const wb = wins[Math.min(1, wins.length - 1)] || { s: o.sill, h: o.head }, pf = pub[pub.length - 1];
  tag((cx0 + cx1) / 2, (zTop + zFall) / 2, 'L', '두겁 (' + C.name.split(' ')[0] + ')', [C.name + ' ' + C.t + 't', '물끊기 ' + d.leg + ' + ' + d.kick + ' · 외장면 띄움 ' + d.off, '윗면 물매 ' + Math.round(C.slope * 100) + '% · 안쪽 다리 ' + C.in.leg, '방부 합판 ' + sub + ' · 클립 @' + C.clip, '이음 ' + C.gap + ' · ' + C.join], 'cop');
  tag(1000, zR + o.asm - 40, 'R', '지붕 (외단열 보호형)', ROOF.slice().reverse().map(x => x.n + ' ' + x.d).concat(['RC 슬래브 ' + o.slab]), 'roof');
  tag(st + 30, zR + mz(st) + 30, 'R', '방수 치켜올림', ['몰탈 캔트 ' + cant + '×' + cant + ' (45°)', '시트방수 ≥ 300 (마감면 위)', '누름바 + 실란트 · 금속 후레싱 0.8t', '내측 XPS 50 (열교 끊기)'], 'up');
  tag(xS + 5, zRC - 700, 'L', '외벽 (슬레이트 레인스크린)', ['천연 슬레이트 ' + RS.panel + ' · 모듈 ' + RS.modV + ' · 오픈 줄눈 ' + RS.gap, '스테인리스 히든 클립', '통기층 ' + vent + ' · Al T 레일 ' + RS.rail + '×' + vent, 'Al L 브라켓 @' + RS.brk + ' · 열교 패드 ' + RS.pad, '앵커 M10 STS (매입 ' + RS.anch + ')', '미네랄울 ' + ins + ' · RC ' + st], 'wall');
  tag(xV + 30, wb.h + W.box.h / 2, 'L', '외부 블라인드', ['전동 ' + W.slat + ' 슬랫 · 적층 ≈ ' + W.stack, 'Al 박스 ' + W.box.w + '×' + W.box.h + ' (슬레이트 뒤)', '가이드 레일 (옆) · 내림 위치 점선', '박스 밑 솔 · 실란트 + 백업재'], 'blind');
  tag(gm, wb.h - 130, 'R', '창호 (모든 파사드 창 공용)', ['단열 Al 75 계열 (예: Schüco AWS 75.SI+ 류)', '폴리아미드 단열바 24 × 2 (틀 · 문짝)', '3중 유리 ' + gT + ' = 4 Low-E + 16 Ar + 4 + 16 Ar + 4 Low-E', '웜엣지 간봉 ' + W.igu[1] + ' · 흡습제 · 1차 부틸', '2차 실리콘 ' + W.sec + ' · 유리 홈 ' + W.edge, 'EPDM 개스킷 밖 · 안 · 글레이징 비드'], 'win');
  tag(xb + 20, wb.h + 3, 'R', '창 설치 · 접합부', ['강재 앵글 브라켓 ' + W.brk, 'PU 폼 충전 (틀 ↔ RC)', '안 기밀 테이프 (RC · 석고보드에 붙임)', '밖 투습 방수 테이프 (단열 면)'], 'inst');
  tag(sxOf(), wb.s - 40, 'L', '창대 (밖)', ['Al 창대 2.0t · 물매 ' + W.slope + '° · 끝막이 캡', '내밂 ' + W.sillOut + ' · 물끊기 ' + W.drip, '하부 프로파일 30 · XPS 받침', '세팅 블록 ' + W.setting + ' (유리 밑)'], 'sill');
  tag(xb + 60, wb.s - 10, 'R', '창대판 · 실내 벽', ['인조대리석 창대판 ' + W.board, '석고보드 ' + IN.gb + ' GL 본드 붙임 (공간 ' + IN.bond + ')', '퍼티 · 수성 도장'], 'board');
  tag(1200, wb.f.z + IN.ceil + 10, 'R', '반자', ['석고보드 9.5 × 2 · 경량 반자틀', '반자 높이 ' + IN.ceil.toLocaleString(), '행거 @900 (슬래브 매입 앵커)'], 'ceil');
  tag(800, wb.f.z - fin + 60, 'R', '바닥 (주거층)', FLOOR.slice().reverse().map(x => x.n + ' ' + x.d).concat(['RC 슬래브 ' + o.slab, '측면 완충재 10']), 'floor');
  tag(TR.bw / 2, bB + 300, 'R', '전이보 (2F 천장)', ['RC 전이보 ' + TR.bw + ' × ' + TR.beam + ' (위 벽식 내력벽 받음)', '기둥 ' + TR.col + ' × ' + TR.col + ' (단면 뒤, 아래 공공층)', '주근 · 스터럽은 구조 계산 뒤 (자리표시)', '외부: 미네랄울 · 슬레이트로 전이보 덮음'], 'tr');
  if (pf) tag(xS + 5, pubTopUnder(pf) + 200, 'L', '전이보 앞 외장', ['슬레이트 · 레일이 주거층에서 그대로 내려옴', '2F 상가 창 머리 = 블라인드 박스'], 'trf');
  if (pf) tag(gm, pf.z + 800, 'R', '상가 창 (1F · 2F)', ['주거 창과 같은 프레임 · 유리 · 블라인드', 'RC 턱 150 위 · 테두리보 / 전이보 밑', '기둥 800 뒤로 물림 (단면 뒤)'], 'shop');
  tag(xS - 15, GL + 100, 'L', '기단', ['프리캐스트 콘크리트 패널 60', '(GL − 200 ~ 1F 창대)', 'XPS 100 (GL − 1,200 ~ 창대)'], 'plinth');
  tag(xS - 180, GL - 150, 'L', '배수 띠', ['자갈 300 · 입경 20–40', '되메우기 흙'], 'strip');
  tag(-40, (matTop + GL) / 2, 'L', '지하 외벽', ['RC ' + BF.wall + ' (수밀 콘크리트)', '시트방수 (기초 옆 · 바닥까지 이어짐)', '보호판 XPS 50 · 딤플 배수판'], 'bw');
  tag(-BF.toe - 210, matTop - 120, 'L', '유공관 배수', ['유공관 Ø150 · 자갈 · 부직포 감쌈', '집수정으로 (물매 1/100)'], 'drain');
  tag(1100, (matTop + matBot) / 2, 'R', '매트기초 · B1 바닥', ['무근 콘크리트 ' + BF.topping + ' (물매 · 트렌치) + 에폭시', 'RC 매트기초 ' + BF.mat, '보호 몰탈 ' + BF.prot + ' · 시트방수', '버림 콘크리트 ' + BF.lean + ' · 잡석 ' + BF.gravel, '원지반 다짐'], 'mat');
  function sxOf() { return xS - W.sillOut + 5; }
  return { P, T, LV, o, C, FL, zR, zTop, zRC, wins, GL, Zmin, xS, X1, fin, bB, SLT, pub, matTop, matBot, B1FL };
}

/* ---------- 다섯 상세 (모델 구간) ---------- */
function views(M) { const w = M.wins[Math.min(1, M.wins.length - 1)], f = w.f, nx = M.FL.find(x => x.no === f.no + 1), SLn = (nx ? nx.z : M.zR + M.fin) - M.fin, SL = f.z - M.fin, w0 = M.wins[0];
  const x = [-1100, 1500];
  return [
    { id: 'D-01', name: '파라펫 · 평지붕', x, zones: [[M.zR - 450, M.zTop + 200]] },
    { id: 'D-02', name: '기준층 창 · 블라인드', x, zones: [[SL - 300, SLn + 120]] },
    { id: 'D-03', name: '전이층 (전이보 · 상가 창)', x, zones: [[M.bB - 900, (w0 ? w0.s : M.SLT + 700) + 250]] },
    { id: 'D-04', name: '기단 · 1F', x, zones: [[M.GL - 700, 1300]] },
    { id: 'D-05', name: '지하 외벽 · 매트기초', x, zones: [[M.matBot - 500, M.B1FL + 900]] }
  ]; }

/* ---------- 그리기 ---------- */
const PAT = `<pattern id="hC" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1.2" r="0.28"/><circle cx="4" cy="3.6" r="0.2"/><path d="M2.6 0.6 l0.7 1 h-1.4z M0.8 3.6 l0.6 0.9 h-1.2z M4.6 4.9 l0.6 0.8 h-1.2z" fill="none" stroke="#000" stroke-width="0.12"/></pattern>
<pattern id="hM" width="1.6" height="1.6" patternUnits="userSpaceOnUse"><circle cx="0.4" cy="0.4" r="0.14"/><circle cx="1.2" cy="1.1" r="0.14"/></pattern>
<pattern id="hX" width="2.4" height="2.4" patternUnits="userSpaceOnUse"><path d="M0 2.4 L2.4 0 M0 0 L2.4 2.4" stroke="#000" stroke-width="0.1"/></pattern>
<pattern id="hW" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0 C2.7 0,2.7 1.5,1.5 1.5 S0.3 3,3 3" fill="none" stroke="#000" stroke-width="0.12"/></pattern>
<pattern id="hW2" width="2" height="1" patternUnits="userSpaceOnUse"><path d="M0 0.5 Q0.5 0 1 0.5 T2 0.5" fill="none" stroke="#000" stroke-width="0.1"/></pattern>
<pattern id="hP" width="4" height="1.6" patternUnits="userSpaceOnUse"><path d="M0 0.4 Q1 0 2 0.4 T4 0.4 M0 1.2 Q1 0.8 2 1.2 T4 1.2" fill="none" stroke="#000" stroke-width="0.08"/></pattern>
<pattern id="hE" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5 L5 0 M-1 1 L1 -1 M4 6 L6 4" stroke="#000" stroke-width="0.12"/><circle cx="1.5" cy="1.5" r="0.25"/></pattern>
<pattern id="hF" width="2" height="2" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.5" fill="none" stroke="#000" stroke-width="0.06"/></pattern><pattern id="hE2" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 L6 0" stroke="#000" stroke-width="0.12"/><path d="M0 3 L3 0 M3 6 L6 3" stroke="#000" stroke-width="0.06"/></pattern><pattern id="hG" width="2.4" height="2.4" patternUnits="userSpaceOnUse"><circle cx="0.8" cy="0.8" r="0.55" fill="none" stroke="#000" stroke-width="0.1"/><circle cx="2" cy="1.9" r="0.4" fill="none" stroke="#000" stroke-width="0.1"/></pattern>`;
const fillOf = f => !f ? 'none' : /^h/.test(f) ? `url(#${f})` : f, swOf = s => s === 0 ? 0 : LW[s] || LW.view, f2 = p => p[0].toFixed(2) + ',' + p[1].toFixed(2);

function drawView(M, V, cell, uid, colW, fixS) {
  const gapP = 7, titleH = 10, availW = cell.w - 2 * colW - 4, availH = cell.h - titleH - 4, mw = V.x[1] - V.x[0], mh = V.zones.reduce((a, z) => a + z[1] - z[0], 0), nG = V.zones.length - 1;
  const s = fixS || SCALES.find(k => mw / k <= availW && mh / k + nG * gapP <= availH) || SCALES[SCALES.length - 1];
  const dw = mw / s, dh = mh / s + nG * gapP, ox = cell.x + colW + 2 + (availW - dw) / 2, oy = cell.y + titleH + (availH - dh) / 2;
  const zs = V.zones.slice().sort((a, b) => b[1] - a[1]); let cy = oy; const Z = zs.map(z => { const r = { a: z[0], b: z[1], y: cy }; cy += (z[1] - z[0]) / s + gapP; return r; });
  const X = x => ox + (x - V.x[0]) / s, toP = (x, z) => { const k = Z.find(q => z >= q.a - 1e-6 && z <= q.b + 1e-6); return k ? [X(x), k.y + (k.b - z) / s] : null; };
  let out = '', defs = '';
  Z.forEach((k, i) => { const cid = uid + 'z' + i; defs += `<clipPath id="${cid}"><rect x="${ox}" y="${k.y}" width="${dw}" height="${(k.b - k.a) / s}"/></clipPath>`; let g = '';
    const pp = (x, z) => [X(x), k.y + (k.b - z) / s];
    M.P.forEach(e => { const pts = (e.pts || []).map(p => f2(pp(p[0], p[1]))).join(' ');
      if (e.t === 'p') g += `<polygon points="${pts}" fill="${fillOf(e.f)}" stroke="#000" stroke-width="${swOf(e.sw)}"/>`;
      else if (e.t === 'l') g += `<polyline points="${pts}" fill="none" stroke="#000" stroke-width="${swOf(e.sw)}"${e.dash ? ` stroke-dasharray="${e.dash}"` : ''}/>`;
      else if (e.t === 'c') { const c = pp(e.x, e.z); g += `<circle cx="${c[0].toFixed(2)}" cy="${c[1].toFixed(2)}" r="${Math.max(0.15, e.r / s).toFixed(2)}" fill="${e.r > 20 ? 'none' : '#000'}" stroke="#000" stroke-width="${LW.hair}"/>`; }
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

function frameSVG(W, H, ix, iy, iw, ih, tbH, o, scTxt) {
  const ty = iy + ih - tbH, col = [0, 0.42, 0.64, 0.82].map(t => ix + iw * t);
  let b = `<rect x="${ix}" y="${iy}" width="${iw}" height="${ih}" fill="none" stroke="#000" stroke-width="${LW.frame}"/><line x1="${ix}" y1="${ty}" x2="${ix + iw}" y2="${ty}" stroke="#000" stroke-width="${LW.view}"/>`;
  col.slice(1).forEach(x => { b += `<line x1="${x}" y1="${ty}" x2="${x}" y2="${iy + ih}" stroke="#000" stroke-width="${LW.thin}"/>`; });
  const lab = (x, l, v, sz) => `<text x="${x + 2}" y="${ty + 4.5}" font-size="${FT.small}">${l}</text><text x="${x + 2}" y="${ty + 12}" font-size="${sz}" font-weight="700">${v}</text>`;
  b += lab(col[0], '도면명', o.title, 4.2) + `<text x="${col[0] + 2}" y="${ty + 18.5}" font-size="${FT.small}">${o.proj}</text>`;
  b += lab(col[1], '축척', scTxt, 3.2) + lab(col[2], '용지', o.paper + (o.orient === 'P' ? ' 세로 ' : ' 가로 ') + W + ' × ' + H, 2.6) + `<text x="${col[2] + 2}" y="${ty + 18.5}" font-size="${FT.small}">치수 mm · ai-draft (제조사 · 법규 대조 전)</text>`;
  b += lab(col[3], '도면 번호', o.no, 5) + `<text x="${col[3] + 2}" y="${ty + 18.5}" font-size="${FT.small}">${o.date || ''}</text>`;
  return b;
}
/* 출력 (D-724): o.mode 'each' = 상세 하나 (o.view 0–4)를 한 장 · 'tall' = 다섯 구간을 세로로 쌓은 전체 단면 한 장. 축척 o.scale (기본 20). 용지 기본: each = A3 세로 · tall = A1 세로 (o.paper · o.orient로 바꿈) */
function sheet(o) {
  o = Object.assign({ mode: 'tall', view: 0, scale: 20, title: null, no: null, proj: '26-2 설계스튜디오 8 · 후평동 904 주거동', date: '' }, o || {});
  if (!o.paper) o.paper = o.mode === 'each' ? 'A3' : 'A1'; if (!o.orient) o.orient = 'P';
  const M = model(o), VS = views(M); let [W, H] = PAPER[o.paper] || PAPER.A1; if (o.orient === 'P') [W, H] = [H, W];
  const ix = 20, iy = 10, iw = W - 30, ih = H - 20, tbH = 22, colW = 58;
  let V; if (o.mode === 'each') { V = VS[Math.max(0, Math.min(VS.length - 1, o.view | 0))]; o.title = o.title || V.id + '  ' + V.name; o.no = o.no || 'A-51' + ((o.view | 0) + 1); }
  else { V = { id: 'S-01', name: '외벽 전체 단면 (파라펫 → 기준층 창 → 전이층 → 기단 → 기초)', x: VS[0].x, zones: VS.map(v => v.zones[0]) }; o.title = o.title || '외벽 전체 단면'; o.no = o.no || 'A-510'; }
  const r = drawView(M, V, { x: ix + 3, y: iy + 3, w: iw - 6, h: ih - tbH - 6 }, 'v', colW, o.scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm" font-family="Pretendard, 'Noto Sans KR', sans-serif" style="background:#fff"><defs>${PAT}${r.defs}</defs><rect width="${W}" height="${H}" fill="#fff"/>${r.svg}${frameSVG(W, H, ix, iy, iw, ih, tbH, o, '1 : ' + r.s)}</svg>`;
}
/* 다섯 장 모두 (each) */
function sheets(o) { return views(model(o)).map((v, i) => ({ id: v.id, name: v.name, svg: sheet(Object.assign({}, o, { mode: 'each', view: i })) })); }
function svg(o) { return sheet(o); }
const api = { sheet, sheets, svg, model, views, PAPER, ROOF, FLOOR, RS, WIN, IN, TR, BF, version: 'D3' };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ROOFDETAIL = api;
})(typeof self !== 'undefined' ? self : this);
