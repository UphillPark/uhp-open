/* roofdetail.js — 파라펫 · 평지붕 마감 상세 시트 (D-722, ai-draft 치수 · 제조사 · 법규 대조 전). 위젯 · node 공용: window.ROOFDETAIL / module.exports.
   한 장 SVG (1:10, viewBox = 실제 mm, width = mm/10 → 그대로 인쇄 · 패널에 넣음).
   단면 (밖 → 안): 슬레이트 레인스크린 (패널 · 통기 · T 레일 · L 브라켓 + 열교 패드 · 앵커 · 미네랄울) · RC 벽 = RC 파라펫 (한 몸) · 지붕 = 외단열 보호형 (슬래브 → 물매 몰탈 → 시트방수 2겹 → XPS → 부직포 → 누름 콘크리트)
   치켜올림 = 몰탈 캔트 45° · 시트 ≥ 300 · 누름바 + 실란트 · 금속 후레싱 · 내측 XPS 50 (열교 끊기) · 두겁 = 금속 (ROOFFLAT.PARA_CAT).
   캡션 규칙 (한 시트 공통): 지시선 0.25mm 하나 · 끝 = 점 Ø1.2 · 어깨 수평 → 글 · 그룹 제목 (굵게 3.0mm) 아래 항목 (2.2mm) '재료 · 두께', 항목 순서 = 단면의 겹 순서 (위 → 아래 · 밖 → 안). */
(function (root) {
'use strict';
const ROOF = [   /* 지붕 겹 (아래 → 위), 합 = ROOFFLAT.P.asm 350 (물매 몰탈은 평균) */
  { k: 'mortar', t: 60, n: '물매 몰탈', d: '30–90 (1/50, 드레인 쪽 얇게)' },
  { k: 'membrane', t: 8, n: '개량 아스팔트 시트방수 2겹', d: '4 + 4 (프라이머 위)' },
  { k: 'xps', t: 200, n: '압출법 보온판 XPS 1호', d: '200 (λ 0.027 → U ≈ 0.13 W/㎡K)' },
  { k: 'fabric', t: 2, n: '분리 부직포', d: '2' },
  { k: 'conc', t: 80, n: '누름 콘크리트', d: '80 (와이어메시 #8 · 신축줄눈 @3,000)' }
];
const RS = { panel: 10, gap: 8, rail: 40, brk: 600, anch: 80, pad: 5, modV: 600 };   /* 슬레이트 레인스크린 (ai-draft) */

function svg(o) {
  o = Object.assign({ fin: 10, vent: 40, ins: 135, st: 200, asm: 350, pH: 1250, cat: null, slab: 200, title: 'D-01', scale: 10 }, o || {});
  const C = o.cat || { name: '징크 두겁', t: 0.8, over: 40, drip: { leg: 50, kick: 15, off: 25 }, in: { leg: 80, kick: 10 }, slope: 0.05, gap: 10, join: '거멀접기 이음 + 받침판 150', clip: 600 };
  const fin = RS.panel, vent = o.vent, ins = o.ins, st = o.st, xpsIn = 50, sub = 18, cop = 50;
  /* x: RC 바깥면 0 · 밖 −, z: 슬래브 윗면 0 */
  const xS = -(ins + vent + fin), xV = -(ins + vent), xI = -ins, xR = st, zTop = o.asm + o.pH, zRC = zTop - cop - sub, xIn = st + xpsIn, xCi = xIn + 30, zFall = zTop - Math.round((xCi - (xS - C.over)) * C.slope);
  const VB = { x0: -1500, x1: 2350, z0: -1150, z1: zTop + 520 }, W = VB.x1 - VB.x0, H = VB.z1 - VB.z0, Y = z => -z;
  let defs = '', g = '', cap = '';
  const LW = { cut: 5, view: 2.5, thin: 1.5, lead: 2.5 }, F = { title: 30, item: 22, small: 18 };
  const poly = (pts, f, s, sw, ex) => `<polygon points="${pts.map(p => p[0] + ',' + Y(p[1])).join(' ')}" fill="${f || 'none'}" stroke="${s || '#000'}" stroke-width="${sw == null ? LW.cut : sw}"${ex || ''}/>`;
  const rect = (x0, z0, x1, z1, f, sw) => poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], f, '#000', sw);
  const line = (pts, sw, s, ex) => `<polyline points="${pts.map(p => p[0] + ',' + Y(p[1])).join(' ')}" fill="none" stroke="${s || '#000'}" stroke-width="${sw || LW.view}"${ex || ''}/>`;
  const txt = (x, z, t, sz, a, w) => `<text x="${x}" y="${Y(z)}" font-size="${sz}" text-anchor="${a || 'start'}"${w ? ' font-weight="700"' : ''} fill="#000">${t}</text>`;
  /* 해치 (재료 표준 ai-draft): 콘크리트 = 점 + 작은 삼각 · 몰탈 = 고운 점 · XPS = 45° 겹 사선 · 미네랄울 = 고리 물결 · 방수 = 흑백 체스판 (얇은 직사각형 반복) · 합판 = 결 · 슬레이트 = 짙은 면 */
  defs += `<pattern id="hC" width="60" height="60" patternUnits="userSpaceOnUse"><circle cx="8" cy="10" r="2.2"/><circle cx="38" cy="22" r="1.6"/><circle cx="22" cy="44" r="2"/><circle cx="52" cy="50" r="1.4"/><path d="M30 6 l7 10 h-14z M10 30 l6 9 h-12z M46 36 l6 8 h-12z" fill="none" stroke="#000" stroke-width="1.4"/></pattern>`
    + `<pattern id="hM" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.1"/><circle cx="12" cy="11" r="1.1"/></pattern>`
    + `<pattern id="hX" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 24 L24 0 M-6 6 L6 -6 M18 30 L30 18 M0 0 L24 24" stroke="#000" stroke-width="1.2"/></pattern>`
    + `<pattern id="hW" width="${ins}" height="60" patternUnits="userSpaceOnUse"><path d="M0 0 C ${ins * 0.9} 0, ${ins * 0.9} 30, ${ins / 2} 30 S ${ins * 0.1} 60, ${ins} 60" fill="none" stroke="#000" stroke-width="1.4"/></pattern>`
    + `<pattern id="hP" width="40" height="18" patternUnits="userSpaceOnUse"><path d="M0 4 Q10 0 20 4 T40 4 M0 12 Q10 8 20 12 T40 12" fill="none" stroke="#000" stroke-width="1"/></pattern>`;
  /* 방수 체스판: 방수선 따라 길이 24 흑백 번갈음, 두께 = 2겹 8 → 그림은 16으로 키워 읽히게 (그림 두께 표기) */
  const memb = (pts, th) => { let s = ''; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-t[1], t[0]], m = Math.max(1, Math.round(L / 24));
      for (let j = 0; j < m; j++) { const p0 = [a[0] + t[0] * L * j / m, a[1] + t[1] * L * j / m], p1 = [a[0] + t[0] * L * (j + 1) / m, a[1] + t[1] * L * (j + 1) / m];
        s += poly([p0, p1, [p1[0] + n[0] * th, p1[1] + n[1] * th], [p0[0] + n[0] * th, p0[1] + n[1] * th]], j % 2 ? '#fff' : '#000', '#000', 0.8); } } return s; };
  /* ---- 구조체 ---- */
  g += poly([[0, -1150], [xR, -1150], [xR, -o.slab], [VB.x1 - 450, -o.slab], [VB.x1 - 450, 0], [xR, 0], [xR, zRC], [0, zRC]], 'url(#hC)');   /* RC 벽 · 슬래브 · 파라펫 한 몸 */
  g += line([[VB.x1 - 450, -o.slab - 40], [VB.x1 - 450, 40]], LW.thin, '#000', ' stroke-dasharray="20 10"');   /* 끊음선 */
  /* ---- 지붕 겹 ---- */
  const x1 = VB.x1 - 450, mz = x => 90 - (x - xR) / 50;   /* 몰탈 두께: 파라펫 쪽 90 → 1/50로 얇아짐 */
  const cant = 60; g += poly([[xR, 0], [x1, 0], [x1, mz(x1)], [xR + cant, mz(xR + cant)], [xR, mz(xR) + cant]], 'url(#hM)', '#000', LW.thin);
  const mTop = [[xR, zTop - 40], [xR, o.asm + 300], [xR, mz(xR) + cant], [xR + cant, mz(xR + cant)], [x1, mz(x1)]].map((p, i) => i === 0 ? p : p);
  const mLine = [[xR, o.asm + 300], [xR, mz(xR) + cant], [xR + cant, mz(xR + cant)], [x1, mz(x1)]];
  g += memb(mLine.map(p => [p[0] + (p[0] === xR ? 0 : 0), p[1]]), 16);
  const zM = x => mz(x) + 16, zX = x => o.asm - 82; /* XPS 윗면은 수평 (누름 콘크리트 밑) */
  g += poly([[xR + 16 + xpsIn, zM(xR + 16 + xpsIn + 40)], [x1, zM(x1)], [x1, o.asm - 82], [xR + 16 + xpsIn, o.asm - 82]], 'url(#hX)', '#000', LW.thin);   /* XPS 200 (평균) */
  g += line([[xR + 16 + xpsIn, o.asm - 81], [x1, o.asm - 81]], 3, '#000', ' stroke-dasharray="6 6"');   /* 부직포 */
  g += rect(xR + 16 + xpsIn, o.asm - 80, x1, o.asm, 'url(#hC)', LW.thin);   /* 누름 콘크리트 80 */
  g += poly([[xR + 16, o.asm - 80], [xR + 16 + xpsIn - 10, o.asm - 80], [xR + 16 + xpsIn - 10, o.asm], [xR + 16, o.asm]], '#fff', '#000', LW.thin) + line([[xR + 16 + 8, o.asm - 70], [xR + 16 + xpsIn - 18, o.asm - 10]], LW.thin);   /* 신축줄눈 (파라펫 앞) */
  /* ---- 파라펫 안쪽: 내측 XPS 50 (마감면 위 → 두겁 밑) · 누름바 · 금속 후레싱 ---- */
  g += rect(xR + 16, o.asm, xIn + 16, zRC, 'url(#hX)', LW.thin);
  g += rect(xR + 16, o.asm + 270, xR + 30, o.asm + 310, '#000', 0) + txt(0, 0, '', 1);   /* 누름바 */
  g += line([[xIn + 16 + 2, zFall - cop - sub - 10], [xIn + 16 + 2, o.asm + 220], [xIn + 16 - 30, o.asm + 180]], 4);   /* 금속 후레싱 (두겁 안쪽 다리 밑으로 겹침) */
  /* ---- 바깥: 미네랄울 · 레일 · 브라켓 · 앵커 · 슬레이트 ---- */
  g += rect(xI, -1150, 0, zRC, 'url(#hW)', LW.thin);
  const brZ = []; for (let z = zRC - 250; z > -1100; z -= RS.brk) brZ.push(z);
  brZ.forEach(z => { g += rect(-RS.pad, z - 60, 0, z + 60, '#000', 0);   /* 열교 차단 패드 5 */
    g += line([[-RS.pad, z + 50], [xV, z + 50]], 6) + line([[-RS.pad, z + 50], [-RS.pad, z - 60]], 6);   /* L 브라켓 */
    g += line([[-RS.pad - 20, z], [st * 0.4, z]], 7) + line([[st * 0.4 - 20, z - 9], [st * 0.4, z], [st * 0.4 - 20, z + 9]], 2);   /* 앵커 M10 · 매입 80 */ });
  g += rect(xV, -1150, xV + 6, zRC + 10, '#555', 1);   /* T 레일 (단면 웨브) */
  /* 슬레이트 패널: 세로 600 모듈 · 오픈 줄눈 8 · 히든 클립. 줄눈은 두겁 밑에서 아래로 셈 → 슬래브 선에 특별한 줄눈 없음 (최상층과 한 층) */
  const zPan = zTop - cop - C.drip.leg - 5; let zj = zPan; while (zj > -1150) { const z0 = Math.max(-1150, zj - RS.modV + RS.gap); g += rect(xS, z0, xV - 1, zj, '#3a3d40', 1.2); g += line([[xV - 1, zj - 30], [xV + 6, zj - 30]], 3); zj -= RS.modV; }
  /* ---- 두겁 ---- */
  g += rect(xS + 8, zRC, xIn + 16, zRC + sub, 'url(#hP)', LW.thin);
  const d = C.drip, cx0 = xS - C.over, cx1 = xIn + 16 + 30;
  g += line([[cx0 + d.kick, zTop - cop - d.leg - d.kick], [cx0, zTop - cop - d.leg], [cx0, zTop], [cx1, zFall], [cx1, zFall - cop - C.in.leg], [cx1 - C.in.kick, zFall - cop - C.in.leg - C.in.kick]], 5);
  g += line([[cx0 + 30, zTop - 10], [cx1 - 20, zFall - 10]], LW.thin, '#000', ' stroke-dasharray="4 8"');   /* 고정 클립 자리 */
  /* 물 떨어짐 화살표 */
  g += line([[cx0 - 40, zTop - cop - d.leg - 40], [cx0 - 40, zTop - cop - d.leg - 160]], LW.thin) + line([[cx0 - 52, zTop - cop - d.leg - 140], [cx0 - 40, zTop - cop - d.leg - 160], [cx0 - 28, zTop - cop - d.leg - 140]], LW.thin);
  /* ---- 치수선 ---- */
  const dim = (x, za, zb, t) => line([[x, za], [x, zb]], LW.thin) + [za, zb].map(z => line([[x - 15, z - 15], [x + 15, z + 15]], 3)).join('') + `<text x="${x - 14}" y="${Y((za + zb) / 2)}" font-size="${F.small}" text-anchor="middle" transform="rotate(-90 ${x - 14} ${Y((za + zb) / 2)})">${t}</text>`;
  g += dim(x1 + 60, o.asm, zTop, zTop - o.asm + ' (난간 ≥ 1,200)') + dim(x1 + 60, 0, o.asm, o.asm) + dim(x1 + 60, -o.slab, 0, o.slab);
  g += line([[xS - 80, 0], [x1 + 120, 0]], LW.thin, '#000', ' stroke-dasharray="40 10 6 10"') + txt(x1 + 130, -8, 'SL ±0 (슬래브 윗면)', F.small);
  g += line([[xR, o.asm], [x1 + 120, o.asm]], LW.thin, '#000', ' stroke-dasharray="40 10 6 10"') + txt(x1 + 130, o.asm - 8, 'FL +' + o.asm + ' (옥상 테라스 마감)', F.small);
  /* ---- 캡션 (공통 규칙) ---- */
  const callout = (side, top, title, items, tx, tz) => { const xT = side === 'R' ? VB.x1 - 880 : VB.x0 + 60, zT = top, lh = F.item * 1.45, sh = side === 'R' ? xT - 30 : xT + 640;
    let s = txt(xT, zT, title, F.title, 'start', 1); items.forEach((it, i) => { s += txt(xT, zT - F.title * 0.6 - lh * (i + 1), it, F.item); });
    const zL = zT + F.title * 0.3; s += line([[side === 'R' ? xT - 6 : xT + 600, zL], [sh, zL], [tx, tz]], LW.lead) + `<circle cx="${tx}" cy="${Y(tz)}" r="6" fill="#000"/>`; return s; };
  const R = (a, b) => ROOF.slice().reverse().map(x => x.n + ' ' + x.d);
  cap += callout('R', zTop + 380, '① 두겁 (' + C.name.split(' ')[0] + ')', [C.name + ' ' + C.t + 't', '물끊기 다리 ' + d.leg + ' + 꺾음 ' + d.kick + ' · 외장면 띄움 ' + d.off, '윗면 물매 ' + Math.round(C.slope * 100) + '% (지붕 쪽) · 안쪽 다리 ' + C.in.leg, '방부 합판 ' + sub + ' · 고정 클립 @' + C.clip, '이음 ' + C.gap + ' · ' + C.join], (cx0 + cx1) / 2, (zTop + zFall) / 2);
  cap += callout('R', o.asm + 520, '② 지붕 (외단열 · 보호형)', R().concat(['RC 슬래브 ' + o.slab]), 1000, o.asm - 40);
  cap += callout('R', -o.slab - 260, '③ 방수 치켜올림', ['몰탈 면처리 캔트 ' + cant + '×' + cant + ' (45°)', '시트방수 치켜올림 ≥ 300 (마감면 위)', '알루미늄 누름바 + 실란트', '금속 후레싱 0.8t (두겁 안쪽 다리 밑 겹침)', '내측 XPS ' + xpsIn + ' (파라펫 열교 끊기)'], xR + cant / 2, mz(xR) + cant / 2 + 8);
  cap += callout('L', zTop + 300, '④ 외벽 (슬레이트 레인스크린)', ['천연 슬레이트 패널 ' + fin + ' · 세로 모듈 ' + RS.modV + ' · 오픈 줄눈 ' + RS.gap, '스테인리스 히든 클립 (패널당 4)', '통기층 ' + vent + ' · 알루미늄 T 레일 ' + RS.rail + '×' + vent, '알루미늄 L 브라켓 @' + RS.brk + ' · 열교 차단 패드 ' + RS.pad, '스테인리스 앵커 M10 (RC 매입 ' + RS.anch + ')', '미네랄울 ' + ins + ' (고정핀) · RC 벽 · 파라펫 ' + st], xS + fin / 2, zRC - 700);
  cap += callout('L', -150, '⑤ 슬래브 선 (한 층)', ['외장 판 · 줄눈 · 겹을 슬래브 선에서 끊지 않고', '최상층 벽에서 두겁 밑까지 그대로 올림', '가로 줄눈 = 두겁 밑에서 아래로 ' + RS.modV + ' 간격'], xS + 3, -40);
  /* ---- 제목 · 축척 막대 ---- */
  const zB = VB.z0 + 110; cap += line([[VB.x0 + 60, zB + 70], [VB.x1 - 60, zB + 70]], LW.cut) + txt(VB.x0 + 60, zB, o.title + '  파라펫 · 평지붕 마감 상세', 40, 'start', 1) + txt(VB.x0 + 60, zB - 45, '치수 mm · ai-draft (제조사 표준 · 에너지 기준 · 법규 원문 대조 전)', F.small);
  const sb0 = VB.x1 - 560; [0, 100, 200, 300, 400, 500].forEach((v, i) => { if (i < 5) cap += rect(sb0 + v, zB - 10, sb0 + v + 100, zB + 10, i % 2 ? '#fff' : '#000', 1.5); cap += txt(sb0 + v, zB - 40, v, F.small, 'middle'); });
  cap += txt(VB.x1 - 60, zB + 20, '1 : ' + o.scale, 40, 'end', 1);
  const wmm = Math.round(W / o.scale), hmm = Math.round(H / o.scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VB.x0} ${Y(VB.z1)} ${W} ${H}" width="${wmm}mm" height="${hmm}mm" font-family="Pretendard, 'Noto Sans KR', sans-serif" style="background:#fff"><defs>${defs}<clipPath id="cD"><rect x="${VB.x0}" y="${Y(zTop + 300)}" width="${W}" height="${zTop + 300 - (VB.z0 + 230)}"/></clipPath></defs><g stroke-linejoin="round" clip-path="url(#cD)">${g}</g>${line([[xS - 120, VB.z0 + 230], [xR + 120, VB.z0 + 230]], LW.thin, '#000', ' stroke-dasharray="20 10"')}${cap}</svg>`;
}
const api = { svg, ROOF, RS, version: 'D1' };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ROOFDETAIL = api;
})(typeof self !== 'undefined' ? self : this);
