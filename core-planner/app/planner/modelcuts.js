/* modelcuts.js — 모형 재단 목록 (D-730, ai-draft). 평면 엔진이 읽은 라인 치수 (X 가로 · Y 세로, mm) + 층 목록 → 부재별 모형 치수 · 두께 조합 (5T+3T) · 판재 장수 (꽉 채움 + 여유 1장).
   순수 JS (node · 브라우저 공용: window.MODELCUTS). 1:50 주호 모형 구성 (mine 2026-12-12): 바닥판 (가로 · 라인 · 중정 = X × 3Y) · 가로 박스 (+가로 레벨, 면만) · 1F · 2F = 기둥 · 벽 · 창만 · 3F = 주호 전체 (구조 · 단열 · 칸막이 · 마감 · 창) · 슬라브 · 조경 종이 · 출력.
   두께는 정수 mm로 반올림 (판 1 · 2 · 3 · 5 · 10T). 판재 크기 · 비율은 opt로 바꿈. */
(function (root) {
'use strict';
const SIZES = [1, 2, 3, 5, 10];
const STOCK = { 우드락: [900, 600], 폼보드: [900, 600], 라이싱: [545, 394], 아크릴: [400, 300], 출력A3: [420, 297], 아이소핑크: [1800, 900] };   /* 판 가로 × 세로 mm (가게마다 다름) */
const DEF = { N: 50, X: 18400, Y: 11900, slabT: 250, st: 150, ins: 210, part: 100, colW: 500, colSp: 6000, winR: 0.3, partF: 1.5, roof: false, floors: null, base: 3 };
const best = (() => { const b = { 0: { n: 0, c: [0, 0, 0, 0, 0] } }; for (let t = 1; t <= 80; t++) { let c = null; SIZES.forEach((s, k) => { if (t - s >= 0 && b[t - s]) { const q = b[t - s].c.slice(); q[k]++; const n = b[t - s].n + 1; if (!c || n < c.n || (n === c.n && q[4] + q[3] > c.c[4] + c.c[3])) c = { n, c: q }; } }); b[t] = c; } return b; })();
const combo = c => [4, 3, 2, 1, 0].filter(k => c[k]).map(k => SIZES[k] + 'T' + (c[k] > 1 ? '×' + c[k] : '')).join(' + ');
function compute(o) {
  o = Object.assign({}, DEF, o || {}); const N = o.N, X = o.X, Y = o.Y, sl = o.slabT, FL = (o.floors || [{ no: 1, z: 0, H: 4000 }, { no: 2, z: 4000, H: 4000 }, { no: 3, z: 8000, H: 3000 }]).slice().sort((a, b) => a.no - b.no);
  const f1 = FL.find(f => f.no === 1) || FL[0], f2 = FL.find(f => f.no === 2) || FL[1], f3 = FL.find(f => f.no === o.base) || FL[2], zS = f2.z, Lx = 2 * X, P = [];
  const add = (name, mat, thkReal, W, D, qty, note) => P.push({ name, mat, thkReal, W, D, qty, note: note || '' });
  const T5 = 5 * N;   /* 판 5T (폼보드 5mm) = 실치수 5N */
  add('바닥판 (가로 + 라인 + 중정, 0레벨)', '폼보드', T5, X, 3 * Y, 1);
  add('가로 박스 윗면 (+' + zS + ' 대지)', '폼보드', T5, X, Y, 1);
  add('가로 박스 앞 · 뒷면', '폼보드', T5, X, zS - T5, 2);
  add('가로 박스 양끝면 (흙 단면 출력 부착)', '폼보드', T5, Y - 2 * T5, zS - T5, 2);
  add('슬라브 2F (평면대로 오림)', '폼보드', T5, X, Y, 1, '바운딩 면적');
  add('슬라브 3F', '폼보드', T5, X, Y, 1); if (o.roof) add('지붕 슬라브', '폼보드', T5, X, Y, 1);   /* 기본 = 안 만듦 (mine 2026-12-12: 3F 평면 벽을 보여 줌) */
  const nCol = 2 * (Math.floor(X / o.colSp) + 1);
  add('1F 외벽 (구조)', '우드락', o.st, Lx, f1.H - sl, 1); add('1F 기둥 (' + o.colW + ' 각)', '우드락', o.colW, o.colW, f1.H - sl, nCol, '띠로 자름');
  add('2F 외벽 (구조)', '우드락', o.st, Lx, f2.H - sl, 1); add('2F 기둥', '우드락', o.colW, o.colW, f2.H - sl, nCol);
  const h3 = f3.H - sl;
  add('3F 외벽 구조체', '우드락', o.st, Lx, h3, 1); add('3F 단열재 (분홍칠)', '우드락', o.ins, Lx, h3, 1); add('3F 내부 칸막이', '우드락', o.part, Lx * o.partF, h3, 1, '외벽 길이의 ' + o.partF + '배 가정');
  add('3F 바닥 마감', '라이싱', null, X, Y, 1); add('3F 외피 마감 (출력 부착)', '라이싱', null, Lx, h3, 1); add('3F 외피 출력', '출력A3', null, Lx, h3, 1);
  add('가로 박스 윗면 조경 (종이)', '라이싱', null, X, Y, 1); add('중정면 조경 (종이)', '라이싱', null, X, Y, 1); add('박스 양끝 흙 단면 출력', '출력A3', null, Y - 2 * T5, zS - T5, 2);
  add('창 3F', '아크릴', null, Lx * o.winR, h3, 1, '창 비율 ' + o.winR * 100 + '%'); add('창 2F', '아크릴', null, Lx * o.winR, f2.H - sl, 1); add('창 1F', '아크릴', null, Lx * o.winR, f1.H - sl, 1);
  const SH = p => p.mat === '라이싱' ? STOCK.라이싱 : STOCK[p.mat], lg = Math.max(...[0]);   /* 판에 한 조각으로 들어가는지 */
  P.forEach(p => { const sh = SH(p), L = Math.max(sh[0], sh[1]), Sd = Math.min(sh[0], sh[1]), a = Math.max(p.W, p.D) / N, b = Math.min(p.W, p.D) / N; p.fit = a <= L && b <= Sd; if (!p.fit) p.note = (p.note ? p.note + ' · ' : '') + '판보다 김 → 이음 조각 (' + Math.ceil(a / L) + '조각)'; });
  const stock = {}; const need = (key, cm2) => { stock[key] = (stock[key] || 0) + cm2; };
  P.forEach(p => { p.w = p.W / N; p.d = p.D / N; p.area = p.w * p.d * p.qty / 100;   /* 모형 mm · cm² */
    if (p.thkReal != null) { const tr = Math.max(1, Math.round(p.thkReal / N)), b = best[Math.min(80, tr)]; p.thk = tr; p.err = tr - p.thkReal / N; p.combo = combo(b.c); SIZES.forEach((s, k) => { if (b.c[k]) need(p.mat + ' ' + s + 'T', p.area * b.c[k]); }); }
    else { p.thk = null; p.combo = p.mat === '라이싱' ? '라이싱 1합' : p.mat === '아크릴' ? '아크릴 1T' : '출력 A3'; need(p.mat === '라이싱' ? '라이싱보드 1합' : p.mat === '아크릴' ? '아크릴 1T' : '출력 A3', p.area); } });
  const sheetOf = k => /^(우드락|폼보드)/.test(k) ? STOCK[k.split(' ')[0]] : /라이싱/.test(k) ? STOCK.라이싱 : /아크릴/.test(k) ? STOCK.아크릴 : STOCK.출력A3;
  const S = Object.keys(stock).sort().map(k => { const [a, b] = sheetOf(k), sh = a * b / 100, min = Math.ceil(stock[k] / sh - 1e-9); return { item: k, area: stock[k], sheet: sh, min, buy: min + 1 }; });
  return { opt: o, pieces: P, stock: S, dims: { X, Y, zS, f1H: f1.H, f2H: f2.H, f3H: f3.H, modelH: (f1.H + f2.H + f3.H) / N + 5 * 2 } };
}
function csv(R) { const q = s => '"' + String(s).replace(/"/g, '""') + '"', L = ['부재,재료,실제 두께(mm),모형 두께(mm),두께 조합,모형 가로(mm),모형 세로(mm),개수,비고'];
  R.pieces.forEach(p => L.push([p.name, p.mat, p.thkReal == null ? '' : p.thkReal, p.thk == null ? '' : p.thk, p.combo, p.w.toFixed(1), p.d.toFixed(1), p.qty, p.note].map(q).join(','))); L.push('', '품목,필요 면적(cm²),판 1장(cm²),최소 장수(꽉 채움),구매 장수(+1)');
  R.stock.forEach(s => L.push([s.item, s.area.toFixed(0), s.sheet.toFixed(0), s.min, s.buy].map(q).join(','))); return '﻿' + L.join('\n'); }
const api = { compute, csv, STOCK, SIZES, version: 'D730' };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MODELCUTS = api;
})(typeof self !== 'undefined' ? self : this);
