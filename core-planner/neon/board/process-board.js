/* process-board.js — 설계 모드 0–8 프로세스 보드 (그래스호퍼 · 미로보드 꼴, A3 가로 기본)
   스케치: mine 2026-12-12 (스케치 2 + 범례): 이펙터 박스 = 큰 번호 + 아이콘 · 단계 이름, 안쪽 격자 = UI 버튼 (아이콘 + 이름),
   좌 = input · 우 = output, 핀마다 자원 글자 하나. 바깥 타원 = 레퍼런스 · 이론 · 법규 · 기준 계산 → input.
   설정값 = 그래스호퍼 슬라이더 · 값 목록 · 토글 → 박스 왼쪽 p 핀. 출력 = 2D · 3D · SVG.
   연결 · 입력 = PROCESS-IO.md (코드 읽기, 2026-12-12). 단계 이름 · 버튼 · 아이콘 = ui-stepper-v2.js · ui-i18n.js에서 읽음.
   출력 · 용지 = tools/shared/mm-sheet.js (MMSHEET, uhp-open 공통 엔진) custom 시트 + onRender로 편집 손잡이.
   편집: 끌기 = 이동 · 두 번 누르기 = 글 고치기 · 출력 핀 → 입력 핀 끌기 = 새 선 · 선/개체 누르고 Delete = 지우기 · 선 누르고 1/2/3 = 실선/점선/순서선.
   번호 = 화면 번호 (내부 8 조경 = 7, 내부 7 내보내기 = 8). voice: 연결 = verified (코드), 배치 · 글자 묶음 = ai-draft. */
(function (root) {
'use strict';
var S = root.UI_STEPPER_V2, I = root.UI_I18N, MM = root.MMSHEET;
var BW = 420, BH = 297;               // 보드 좌표 = A3 mm. 다른 용지면 통째로 비례
var FS = 2.12;                        // 6 pt = 가장 작은 글자
var KEY = 'uhp-process-board-v1';

/* ---------------- 자원 글자 (PROCESS-IO §1) ---------------- */
var RES = {
  S: '대지 · 도로 · 이웃 건물', C: '중심선 링', K: '코어', U: '주호', M: '라인별 층수', B: '발코니', F: '기둥 그리드 · 램프 골격',
  Z: '저층 조닝', R: '실 칸막이', P: '지하 주차', G: '공공층 1–2F', E: '외피 (지붕 · 파사드)', T: '조경',
  D: '2D 도면 묶음', V: '3D 모델 묶음', I: 'SVG 다이어그램 · 순서도', p: '설정값 (슬라이더 · 목록 · 토글)',
  l: '법규 · 기준', r: '레퍼런스 사례', t: '이론', f: '파일 · 데이터', a: '기준 계산 (알고리즘)'
};
var EXT = { l: '법규', r: '사례', t: '이론', f: '파일', a: '계산' };

/* ---------------- 단계 (내부 번호 → 박스) ---------------- */
var FX = {     // ins/outs = 자원 글자. 위치 = A3 보드 mm
  0: { x: 46, y: 120, ins: ['f'], outs: ['S', 'C'] },
  1: { x: 116, y: 116, ins: ['S', 'C', 'p', 'l', 'r', 'a'], outs: ['C', 'K', 'U'] },
  2: { x: 196, y: 112, ins: ['C', 'K', 'U', 'R', 'p', 'l', 'r', 'a'], outs: ['M', 'B', 'F', 'Z'] },
  3: { x: 196, y: 34, ins: ['U', 'p', 't', 'a'], outs: ['R'] },
  4: { x: 196, y: 204, ins: ['K', 'U', 'M', 'F', 'Z', 'R', 'p', 'l'], outs: ['P'] },
  5: { x: 262, y: 204, ins: ['Z', 'P', 'p', 'r'], outs: ['G'] },
  6: { x: 284, y: 44, ins: ['C', 'K', 'U', 'M', 'B', 'R', 'p', 'l', 'r'], outs: ['E'] },
  8: { x: 98, y: 226, ins: ['S', 'C', 'p', 'f', 'a'], outs: ['T'] },
  7: { x: 338, y: 132, ins: ['D', 'V', 'I', 'p'], outs: ['D', 'V', 'I'] }
};
var LBL = {   // 화면 번호 0 카드는 엔진 UI에 없음 → 여기서만 씀
  0: { chips: [['default', '예시 중심선'], ['import', '파일 열기'], ['draw', '중심선 그리기'], ['saves', '저장함']] }
};

/* ---------------- 바깥 타원 (PROCESS-IO §2) ---------------- */
var PILLS = [
  [0, 'f', '대지 DXF · 대지 · 도로 · 보조도로 · 이웃 건물 층수', 4, 98],
  [0, 'f', 'law.json · 법규 수치 사본 (원본 = LEDGER)', 4, 108],
  [1, 'r', 'BLK-01 솜파사리 블록 (헬싱키) · 중정형 링 원형', 60, 168],
  [1, 'l', '코어 법규 · 계단 폭 1200 · 단 180 · 디딤 260 · EV 6인승 · 복도 1.2 / 1.8m', 60, 176],
  [1, 'l', '라인 법규 · 계단 1개 라인 4세대 · 거실 300㎡', 60, 184],
  [1, 'l', '인동 · 정북일조 (중심선 밀기 · 골격 검사)', 60, 192],
  [1, 'a', '코어 후보 → 주호 분할 → ⑦b 칸막이로 후보 다시 고르기', 60, 200],
  [2, 'l', '일조 · 춘천 동지 정북일조 → 라인별 층수 상한', 150, 164],
  [2, 'l', 'law.json floors · 기준층 3000 · 최고 7층', 150, 172],
  [2, 'l', '발코니 · 노대 1.5m / 1.0m · 하향식 피난구', 150, 180],
  [2, 'l', 'law.json ground · 공용시설 · 도서', 150, 188],
  [2, 'r', 'REF-B1 쥐트파크 바젤 · C_IN 매입 코너 로지아', 236, 164],
  [2, 'r', 'REF-D1 반트쿤스텐 비스페비카 · C_OUT 돌출 발코니', 236, 172],
  [2, 'a', '일조 · 스카이라인 · 프라이버시 점수 층수 최적화', 236, 180],
  [3, 't', 'TH-01 앙리 시리아니 · 사선 공간 확장', 150, 30],
  [3, 't', 'TH-02 스페이스 신택스 · 통합도 · 깊이 · 맞통풍', 150, 38],
  [3, 'a', 'unitfill.js 칸막이 솔버 (UNITS만 읽음)', 150, 46],
  [4, 'l', 'LAW-03 주차장법 · 85㎡ 이하 95㎡당 1대 · 초과 75㎡당 1대 · 60㎡ 이하 0.7 · 상가 150㎡당 · 장애인 2% · EV 5%', 150, 262],
  [4, 'l', '±3 / 5 / 8m 클리어런스 · 어린이 램프 20m', 150, 270],
  [5, 'r', 'REF-A1 졸하우스 (취리히) · P1 아케이드 · 포럼', 228, 266],
  [5, 'r', 'REF-A2 다이칸야마 힐사이드 · P2 경사 접지', 228, 274],
  [5, 'r', 'REF-A3 헤기안반트베크 (취리히) · P3 차도 대응', 228, 282],
  [6, 'r', 'REF-C1 예기 코리빙 · 지붕 450 / 550 · 3×3 천창', 330, 28],
  [6, 'r', 'REF-D1–D4 비스페비카 · 발덴 48 · 크뢰이어스 · 블룸버그', 330, 36],
  [6, 'r', 'REF-B1 쥐트파크 · T4 실버 파사드', 330, 44],
  [6, 'l', '채광 1/10 · 일조 사선 지붕 깎기', 330, 52],
  [8, 'f', '조경 기본값 (D-735 · 관행 · ai, 확인 필요)', 20, 270],
  [8, 'f', '지구단위 안내 (district-guide)', 20, 278],
  [8, 'a', '재귀 나무 · 서클 패킹 (자코비) · 최소 외접원 (Welzl)', 20, 262],
  [7, 'f', '단계 스키마 · ui-stepper-v2 · ref-rules-matrix · algo-graph', 300, 192]
];

/* ---------------- 설정값 (그래스호퍼 파라미터, PROCESS-IO §2 · 코드 기본값) ---------------- */
// [step, kind, label, value, min, max, x, y]  kind: s = 슬라이더 · v = 값 목록 · b = 토글 · n = 패널 (읽기)
var PARAMS = [
  [1, 's', '동 깊이 d', 10000, 6000, 14000, 80, 34], [1, 's', '코어 수 (자동)', 6, 1, 7, 80, 40], [1, 's', '지하1층 바닥고', -4300, -6000, -3000, 80, 46],
  [1, 'b', '대지경계 램프 시작', 1, 0, 1, 80, 52], [1, 's', 'GL 동측 도로변', 0, -6000, 8000, 80, 58], [1, 's', 'GL 서측 사선변', 4000, -6000, 8000, 80, 64],
  [1, 's', 'GL 중정', 0, -6000, 8000, 80, 70], [1, 'v', '변 용도 상업', 'e0–e3 체크', 0, 0, 80, 76], [1, 'v', '코어 형 (고급)', '혼합', 0, 0, 80, 82],
  [2, 's', '최고 층수', 6, 4, 9, 120, 84], [2, 's', '공공층 수', 2, 1, 2, 120, 90], [2, 'v', '면적 맞춤', '+로지아', 0, 0, 120, 96],
  [2, 'b', '발코니 자동', 1, 0, 1, 156, 84], [2, 'v', '코너 발코니', 'C_IN 매입', 0, 0, 156, 90], [2, 'v', '층별 패턴', '수직 정렬', 0, 0, 156, 96],
  [3, 'b', '빠른 모드', 1, 0, 1, 156, 54], [3, 'b', '가구 자동', 0, 0, 1, 156, 60],
  [4, 'v', 'B1 / B2', 'B1', 0, 0, 156, 226], [4, 'n', '주차 대수 / 법정 · 장애인 · EV · 기계실 (읽기)', '', 0, 0, 156, 232],
  [4, 'n', '동선 고리 topo · r · 코어 B1 출입 (읽기)', '', 0, 0, 156, 242],
  [5, 's', '공공층 천장고', 3000, 2400, 4500, 262, 246], [5, 's', '상가 깊이', 6000, 3600, 8400, 262, 252], [5, 'v', '기단 e0–e3', 'P1 · P2 · P3', 0, 0, 262, 258],
  [6, 'v', '지붕 형식', '평지붕', 0, 0, 246, 76], [6, 'v', '태양 고정 비율', '1/5', 0, 0, 246, 82], [6, 'v', '외피 세트', 'T1', 0, 0, 246, 88],
  [6, 'v', '배치 규칙', 'S', 0, 0, 246, 94], [6, 'v', '서브-모듈 8종', 'U_WIN …', 0, 0, 246, 100], [6, 'v', '오리엘 각도', '15°', 0, 0, 246, 106],
  [6, 'b', '중정 창 +600', 1, 0, 1, 246, 112], [6, 'b', '중정면 다른 재료', 0, 0, 1, 246, 118],
  [8, 's', '가로수 간격', 8000, 3000, 15000, 62, 226], [8, 's', '중정 그루 수', 8, 0, 30, 62, 232], [8, 's', '가로등 간격', 25000, 10000, 40000, 62, 238],
  [8, 's', '관입 여유', 500, 0, 2000, 62, 244], [8, 'v', '종', '활엽 · 섞기', 0, 0, 62, 250],
  [7, 'v', '출력 모드 · 선 가중치', '도면', 0, 0, 338, 118], [7, 'b', 'DXF 원점 = 대지 좌표', 1, 0, 1, 338, 124]
];

/* ---------------- 선 (PROCESS-IO §3) ---------------- */
// [from step, out letter, to step, in letter, style]  style: s 실선 · d 점선 (있으면 씀) · o 순서 (데이터 아님)
var EDGES = [
  [0, 'S', 1, 'S'], [0, 'C', 1, 'C'], [0, 'S', 8, 'S'],
  [1, 'C', 2, 'C'], [1, 'K', 2, 'K'], [1, 'U', 2, 'U'], [1, 'U', 3, 'U'],
  [1, 'K', 4, 'K'], [1, 'U', 4, 'U'], [1, 'C', 6, 'C'], [1, 'K', 6, 'K'], [1, 'U', 6, 'U'], [1, 'C', 8, 'C'],
  [2, 'M', 4, 'M'], [2, 'F', 4, 'F'], [2, 'Z', 4, 'Z'], [2, 'Z', 5, 'Z'], [2, 'M', 6, 'M'], [2, 'B', 6, 'B'],
  [3, 'R', 2, 'R', 'd'], [3, 'R', 4, 'R', 'd'], [3, 'R', 6, 'R', 'd'],
  [4, 'P', 5, 'P', 'o']
];
var TO2D = [[1, 'U'], [2, 'B'], [3, 'R'], [4, 'P'], [5, 'G'], [6, 'E'], [8, 'T']];
var TO3D = [[1, 'U'], [2, 'B'], [2, 'F'], [3, 'R'], [4, 'P'], [5, 'G'], [6, 'E'], [8, 'T']];

function t(k) { return I ? I.t(k, 'ko') : k; }
function stepDef(n) { return S.STEPS_0_7.filter(function (s) { return s.step === n; })[0]; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function f2(v) { return (+v).toFixed(2); }
function tw(s, fs) { var w = 0; s = String(s); for (var i = 0; i < s.length; i++) w += MM.charW(s[i]); return w * fs; }
function txt(x, y, s, fs, o) {
  o = o || {};
  return "<text x='" + f2(x) + "' y='" + f2(y) + "' font-size='" + f2(fs) + "'" + (o.a ? " text-anchor='" + o.a + "'" : '') + (o.w ? " font-weight='" + o.w + "'" : '') + " fill='" + (o.c || '#111') + "'>" + esc(s) + '</text>';
}
function ico(id, x, y, sz) {
  var d = S.ICONS[id] || S.ICONS.help;
  return "<path d='" + d + "' transform='translate(" + f2(x) + ' ' + f2(y) + ') scale(' + (sz / 16).toFixed(4) + ")' fill='none' stroke='#111' stroke-width='" + (0.28 * 16 / sz).toFixed(3) + "' stroke-linecap='round' stroke-linejoin='round'/>";
}

/* ---------------- 상태 ---------------- */
function build() {
  var N = {}, W = [];
  Object.keys(FX).forEach(function (k) {
    var n = +k, s = stepDef(n), f = FX[k];
    var chips = n === 0 ? LBL[0].chips : s.chips.map(function (c) { return [c.icon, t(c.labelKey)]; });
    N['fx' + n] = { kind: 'fx', step: n, num: S.dispNum(n), title: t(s.titleKey), icon: s.icon, chips: chips, ins: f.ins.slice(), outs: f.outs.slice(), x: f.x, y: f.y };
  });
  N.m2 = { kind: 'merge', label: '2D', sub: '도면 묶음', out: 'D', x: 306, y: 112 };
  N.m3 = { kind: 'merge', label: '3D', sub: '모델 묶음', out: 'V', x: 306, y: 148 };
  N.o1 = { kind: 'term', label: '2D 도면', sub: '.dxf 층별 평면 · 입면 · 배치도 (+ 면적표 csv · 이미지 png)', x: 386, y: 118 };
  N.o2 = { kind: 'term', label: '3D 모델', sub: '.3dm (w8 scene)', x: 386, y: 142 };
  N.o3 = { kind: 'term', label: 'SVG', sub: '다이어그램 · 순서도 · 근거 시트', x: 386, y: 166 };
  PILLS.forEach(function (p, i) { var id = 'x' + i; N[id] = { kind: 'pill', t: p[1], text: p[2], x: p[3], y: p[4] }; W.push({ a: id, ap: 'o', b: 'fx' + p[0], bp: p[1], st: 'e' }); });
  PARAMS.forEach(function (p, i) { var id = 'p' + i; N[id] = { kind: p[1], label: p[2], v: p[3], min: p[4], max: p[5], x: p[6], y: p[7] }; if (p[1] !== 'n' || true) W.push({ a: id, ap: 'o', b: 'fx' + p[0], bp: 'p', st: 'p' }); });
  EDGES.forEach(function (e) { W.push({ a: 'fx' + e[0], ap: e[1], b: 'fx' + e[2], bp: e[3], st: e[4] || 's' }); });
  TO2D.forEach(function (e) { W.push({ a: 'fx' + e[0], ap: e[1], b: 'm2', bp: 'i', st: 's' }); });
  TO3D.forEach(function (e) { W.push({ a: 'fx' + e[0], ap: e[1], b: 'm3', bp: 'i', st: 's' }); });
  W.push({ a: 'm2', ap: 'D', b: 'fx7', bp: 'D', st: 's' }, { a: 'm3', ap: 'V', b: 'fx7', bp: 'V', st: 's' });
  W.push({ a: 'fx7', ap: 'D', b: 'o1', bp: 'i', st: 's' }, { a: 'fx7', ap: 'V', b: 'o2', bp: 'i', st: 's' }, { a: 'fx7', ap: 'I', b: 'o3', bp: 'i', st: 's' });
  // 스키마 타원은 I 핀으로
  W.forEach(function (w) { if (w.b === 'fx7' && w.bp === 'f') w.bp = 'I'; });
  N.leg = { kind: 'legend', x: 12, y: 230 - 0 };
  N.leg.x = 336; N.leg.y = 226;
  N.sub = { kind: 'note', text: '단계 = 이펙터 박스 · 왼쪽 = 입력 · 오른쪽 = 출력 · 핀 글자 = 자원 (범례)\n연결 = 코드에서 읽은 데이터 흐름 (PROCESS-IO.md, 2026-12-12) · 번호 = 화면 번호', x: 12, y: 21.5, w: 230 };
  return { v: 1, title: '설계 프로세스 0 – 8 · 데이터 흐름 보드', N: N, W: W };
}
var ST = load() || build(), SEL = null, TEMP = null;
function load() { try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.v === 1 && s.N ? s : null; } catch (e) { return null; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }

/* ---------------- 개체 크기 · 핀 ---------------- */
var PIN = 4.2;
function size(n) {
  if (n.kind === 'fx') {
    var rows = Math.ceil(n.chips.length / 2), body = 10 + rows * 5.4 + 2.5, pins = Math.max(n.ins.length, n.outs.length) * PIN + 4;
    return { w: 48, h: Math.max(body, pins) };
  }
  if (n.kind === 'pill') { var w = Math.min(70, Math.max(24, tw(n.text, FS) + 9)); return { w: w, h: 5 }; }
  if (n.kind === 's' || n.kind === 'v' || n.kind === 'b') return { w: 36, h: 4.6 };
  if (n.kind === 'n') return { w: 36, h: 8.4 };
  if (n.kind === 'merge') return { w: 18, h: 18 };
  if (n.kind === 'term') return { w: 24, h: 17 };
  if (n.kind === 'note') { var L = MM.wrapML(n.text, n.w || 60, FS); return { w: n.w || 60, h: L.length * FS * 1.35 + 1.5 }; }
  if (n.kind === 'legend') return { w: 72, h: 50 };
  return { w: 10, h: 10 };
}
function pinPos(id, side, key) {
  var n = ST.N[id]; if (!n) return null; var z = size(n);
  if (n.kind === 'fx') {
    var L = side === 'i' ? n.ins : n.outs, i = L.indexOf(key); if (i < 0) return null;
    var y0 = side === 'i' ? n.y + 5 : n.y + z.h / 2 - (L.length - 1) * PIN / 2;
    return { x: side === 'i' ? n.x : n.x + z.w, y: y0 + i * PIN };
  }
  if (n.kind === 'merge') return side === 'i' ? { x: n.x, y: n.y + z.h / 2 } : { x: n.x + z.w, y: n.y + z.h / 2 };
  if (n.kind === 'term') return { x: n.x, y: n.y + 4 };
  return { x: n.x + z.w, y: n.y + z.h / 2 };   // 타원 · 파라미터 = 오른쪽 출력
}
function sideOf(id, key) { var n = ST.N[id]; if (!n) return 'o'; if (n.kind === 'fx') return key && n.outs.indexOf(key) >= 0 && n.ins.indexOf(key) < 0 ? 'o' : 'i'; return n.kind === 'merge' || n.kind === 'term' ? 'i' : 'o'; }

/* ---------------- 그리기 ---------------- */
function nub(x, y, fill) { return "<circle cx='" + f2(x) + "' cy='" + f2(y) + "' r='0.95' fill='" + (fill || '#fff') + "' stroke='#111' stroke-width='0.3'/>"; }
function drawFx(id, n) {
  var z = size(n), o = '', x = n.x, y = n.y, sel = SEL && SEL.n === id;
  o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + f2(z.h) + "' rx='2.2' fill='#fff' stroke='#111' stroke-width='" + (sel ? 0.8 : 0.4) + "'/>";
  // 머리: 큰 번호 + 빗금 자리 = 아이콘 + 이름
  o += txt(x + 6.2, y + 7.6, n.num, 6.4, { w: 700 });
  o += ico(n.icon, x + 6.2 + tw(String(n.num), 6.4) + 1.4, y + 2.6, 3.6);
  var tx = x + 6.2 + tw(String(n.num), 6.4) + 5.8, tl = MM.wrap(n.title, x + z.w - 5.5 - tx, 2.7);
  tl.slice(0, 2).forEach(function (l, i) { o += txt(tx, y + 5.4 + i * 3.1 - (tl.length > 1 ? 0.8 : -0.6), l, 2.7, { w: 700 }); });
  // 버튼 격자
  var gx = x + 5.2, gw = z.w - 10.4, cw = gw / 2, gy = y + 10, rows = Math.ceil(n.chips.length / 2);
  o += "<rect x='" + f2(gx) + "' y='" + f2(gy) + "' width='" + f2(gw) + "' height='" + f2(rows * 5.4) + "' fill='none' stroke='#111' stroke-width='0.3'/>";
  o += "<line x1='" + f2(gx + cw) + "' x2='" + f2(gx + cw) + "' y1='" + f2(gy) + "' y2='" + f2(gy + rows * 5.4) + "' stroke='#111' stroke-width='0.25'/>";
  for (var r = 1; r < rows; r++) o += "<line x1='" + f2(gx) + "' x2='" + f2(gx + gw) + "' y1='" + f2(gy + r * 5.4) + "' y2='" + f2(gy + r * 5.4) + "' stroke='#111' stroke-width='0.25'/>";
  n.chips.forEach(function (c, i) {
    var cx = gx + (i % 2) * cw, cy = gy + Math.floor(i / 2) * 5.4;
    o += ico(c[0], cx + 0.9, cy + 1.2, 3) + txt(cx + 4.4, cy + 3.6, fit(c[1], cw - 5, FS), FS);
  });
  // 핀 + 글자 (박스 안쪽)
  n.ins.forEach(function (k) { var p = pinPos(id, 'i', k); o += nub(p.x, p.y, /[a-z]/.test(k) ? '#fff' : '#111') + txt(p.x + 1.6, p.y + 0.75, k, FS, { w: 700 }) + hit(id, 'i', k, p); });
  n.outs.forEach(function (k) { var p = pinPos(id, 'o', k); o += nub(p.x, p.y, '#111') + txt(p.x - 1.6, p.y + 0.75, k, FS, { w: 700, a: 'end' }) + hit(id, 'o', k, p); });
  return o;
}
function fit(s, w, fs) { s = String(s); if (tw(s, fs) <= w) return s; while (s.length > 1 && tw(s + '…', fs) > w) s = s.slice(0, -1); return s + '…'; }
function hit(id, side, key, p) { return "<circle data-pin='" + id + '|' + side + '|' + key + "' cx='" + f2(p.x) + "' cy='" + f2(p.y) + "' r='1.9' fill='#000' fill-opacity='0' style='cursor:crosshair'/>"; }
function drawNode(id) {
  var n = ST.N[id], z = size(n), o = '', x = n.x, y = n.y, sel = SEL && SEL.n === id, sw = sel ? 0.7 : 0.3;
  if (n.kind === 'fx') o = drawFx(id, n);
  else if (n.kind === 'pill') {
    o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + f2(z.w) + "' height='" + z.h + "' rx='2.5' fill='#fff' stroke='#111' stroke-width='" + sw + "'/>";
    o += txt(x + 2.4, y + 3.35, n.t, FS, { w: 700 }) + "<line x1='" + f2(x + 4.6) + "' x2='" + f2(x + 4.6) + "' y1='" + f2(y + 0.9) + "' y2='" + f2(y + z.h - 0.9) + "' stroke='#111' stroke-width='0.2'/>";
    o += txt(x + 5.6, y + 3.35, fit(n.text, z.w - 8, FS), FS);
    var p = pinPos(id, 'o'); o += nub(p.x, p.y) + hit(id, 'o', 'o', p);
  } else if (n.kind === 's' || n.kind === 'v' || n.kind === 'b') {
    var lw = 16;
    o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + z.h + "' rx='1.2' fill='#fff' stroke='#111' stroke-width='" + sw + "'/>";
    o += "<path d='M" + f2(x + 1.2) + ' ' + f2(y) + ' H' + f2(x + lw) + ' V' + f2(y + z.h) + ' H' + f2(x + 1.2) + ' A1.2 1.2 0 0 1 ' + f2(x) + ' ' + f2(y + z.h - 1.2) + ' V' + f2(y + 1.2) + ' A1.2 1.2 0 0 1 ' + f2(x + 1.2) + ' ' + f2(y) + " Z' fill='#e4e4e4' stroke='#111' stroke-width='0.25'/>";
    o += txt(x + 1, y + 3.15, fit(n.label, lw - 1.6, FS), FS);
    var vx = x + lw + 1.2, vw = z.w - lw - 2.4;
    if (n.kind === 's') {
      var tt = Math.max(0, Math.min(1, (n.v - n.min) / ((n.max - n.min) || 1)));
      o += "<line x1='" + f2(vx) + "' x2='" + f2(vx + vw) + "' y1='" + f2(y + z.h - 1.1) + "' y2='" + f2(y + z.h - 1.1) + "' stroke='#999' stroke-width='0.2'/>";
      o += "<circle cx='" + f2(vx + tt * vw) + "' cy='" + f2(y + z.h - 1.1) + "' r='0.7' fill='#fff' stroke='#111' stroke-width='0.25'/>";
      o += txt(vx + vw, y + 2.75, Number(n.v).toLocaleString('en-US'), FS, { a: 'end' });
    } else if (n.kind === 'v') o += txt(vx, y + 3.15, '▾ ' + fit(n.v, vw - 3, FS), FS);
    else o += txt(vx, y + 3.15, n.v ? 'True' : 'False', FS, { w: 700 });
    var q = pinPos(id, 'o'); o += nub(q.x, q.y) + hit(id, 'o', 'o', q);
  } else if (n.kind === 'n') {
    o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + z.h + "' fill='#f1f1f1' stroke='#111' stroke-width='" + sw + "' stroke-dasharray='0.8 0.5'/>";
    MM.wrap(n.label, z.w - 2, FS).slice(0, 3).forEach(function (l, i) { o += txt(x + 1, y + 2.8 + i * 2.7, l, FS); });
    var q2 = pinPos(id, 'o'); o += nub(q2.x, q2.y) + hit(id, 'o', 'o', q2);
  } else if (n.kind === 'merge') {
    var cx = x + z.w / 2, cy = y + z.h / 2;
    o += "<path d='M" + f2(cx) + ' ' + f2(y) + ' L' + f2(x + z.w) + ' ' + f2(cy) + ' L' + f2(cx) + ' ' + f2(y + z.h) + ' L' + f2(x) + ' ' + f2(cy) + " Z' fill='#fff' stroke='#111' stroke-width='" + (sel ? 0.9 : 0.5) + "'/>";
    o += txt(cx, cy + 1.6, n.label, 4.6, { a: 'middle', w: 700 }) + txt(cx, y + z.h + 3, n.sub, FS, { a: 'middle', c: '#555' });
    var pi = pinPos(id, 'i'), po = pinPos(id, 'o');
    o += nub(pi.x, pi.y) + hit(id, 'i', 'i', pi) + nub(po.x, po.y, '#111') + txt(po.x - 1.8, po.y - 1.4, n.out, FS, { w: 700, a: 'end' }) + hit(id, 'o', n.out, po);
  } else if (n.kind === 'term') {
    o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + z.h + "' rx='" + f2(z.w / 2 > 5 ? 5 : 2) + "' fill='#fff' stroke='#111' stroke-width='" + (sel ? 1 : 0.6) + "'/>";
    o += ico('push', x + 1.6, y + 1.8, 3.6) + txt(x + 6, y + 4.6, n.label, 2.9, { w: 700 });
    MM.wrap(n.sub, z.w - 3, FS).slice(0, 3).forEach(function (l, i) { o += txt(x + 1.6, y + 7.8 + i * 2.5, l, FS, { c: '#333' }); });
    var pt = pinPos(id, 'i'); o += nub(pt.x, pt.y) + hit(id, 'i', 'i', pt);
  } else if (n.kind === 'note') {
    if (sel) o += "<rect x='" + f2(x - 1) + "' y='" + f2(y - 1) + "' width='" + f2(z.w + 2) + "' height='" + f2(z.h + 2) + "' fill='none' stroke='#111' stroke-width='0.3' stroke-dasharray='0.8 0.6'/>";
    MM.wrapML(n.text, z.w, FS).forEach(function (l, i) { o += txt(x, y + FS * (1 + i * 1.35), l, FS, { c: '#333' }); });
    o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + f2(z.w) + "' height='" + f2(z.h) + "' fill='#000' fill-opacity='0'/>";
  } else if (n.kind === 'legend') o += drawLegend(x, y, z, sel);
  return "<g data-n='" + id + "' style='cursor:move'>" + o + '</g>';
}
function drawLegend(x, y, z, sel) {
  var o = "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + z.h + "' fill='#fff' stroke='#111' stroke-width='" + (sel ? 0.7 : 0.3) + "'/>";
  o += txt(x + 2, y + 4, '범례 · 핀 글자', 2.6, { w: 700 });
  var ks = ['S', 'C', 'K', 'U', 'M', 'B', 'F', 'Z', 'R', 'P', 'G', 'E', 'T', 'D', 'V', 'I'], yy = y + 7.5;
  ks.forEach(function (k, i) { var cx = x + 2 + (i % 2) * 35, cy = yy + Math.floor(i / 2) * 3.2; o += txt(cx, cy, k, FS, { w: 700 }) + txt(cx + 3, cy, RES[k], FS); });
  yy += 8 * 3.2 + 1;
  ['p', 'l', 'r', 't', 'f', 'a'].forEach(function (k, i) { var cx = x + 2 + (i % 2) * 35, cy = yy + Math.floor(i / 2) * 3.2; o += txt(cx, cy, k, FS, { w: 700 }) + txt(cx + 3, cy, RES[k], FS); });
  yy += 3 * 3.2 + 1;
  [['s', '데이터 (반드시)'], ['d', '있으면 씀'], ['o', '실행 순서만']].forEach(function (s, i) { var cx = x + 2 + i * 23.5; o += wirePath(cx, yy - 0.7, cx + 6, yy - 0.7, s[0], false) + txt(cx + 7, yy, s[1], FS); });
  return o;
}
function wirePath(x1, y1, x2, y2, st, sel) {
  var dx = Math.max(6, Math.abs(x2 - x1) * 0.45), d = 'M' + f2(x1) + ' ' + f2(y1) + ' C' + f2(x1 + dx) + ' ' + f2(y1) + ' ' + f2(x2 - dx) + ' ' + f2(y2) + ' ' + f2(x2) + ' ' + f2(y2);
  var c = st === 'p' ? '#8a8a8a' : st === 'e' ? '#555' : '#111', w = st === 'p' || st === 'e' ? 0.22 : 0.32;
  var dash = st === 'd' ? " stroke-dasharray='1.2 0.8'" : st === 'o' ? " stroke-dasharray='0.2 0.8' stroke-linecap='round'" : '';
  return "<path d='" + d + "' fill='none' stroke='" + c + "' stroke-width='" + (sel ? 0.8 : st === 'o' ? 0.5 : w) + "'" + dash + '/>';
}
function render(W, H, M) {
  var s = Math.min(W / BW, H / BH), o = "<g font-family=\"" + MM.FONT + "\" transform='scale(" + s.toFixed(5) + ")'>";
  var ws = '';
  ST.W.forEach(function (w, i) {
    var a = pinPos(w.a, 'o', w.ap), b = pinPos(w.b, 'i', w.bp); if (!a || !b) return;
    var sel = SEL && SEL.w === i;
    ws += wirePath(a.x + 0.95, a.y, b.x - 0.95, b.y, w.st, sel);
    var dx = Math.max(6, Math.abs(b.x - a.x) * 0.45);
    ws += "<path data-w='" + i + "' d='M" + f2(a.x) + ' ' + f2(a.y) + ' C' + f2(a.x + dx) + ' ' + f2(a.y) + ' ' + f2(b.x - dx) + ' ' + f2(b.y) + ' ' + f2(b.x) + ' ' + f2(b.y) + "' fill='none' stroke='#000' stroke-opacity='0' stroke-width='2.2' style='cursor:pointer'/>";
  });
  if (TEMP) ws += wirePath(TEMP.x1, TEMP.y1, TEMP.x2, TEMP.y2, 'd', true);
  o += ws;
  // 그리는 순서: 메모 → 타원 · 파라미터 → 박스 (선이 개체 밑으로)
  var order = { note: 0, legend: 0, pill: 1, s: 1, v: 1, b: 1, n: 1, merge: 2, term: 2, fx: 3 };
  Object.keys(ST.N).sort(function (a, b) { return order[ST.N[a].kind] - order[ST.N[b].kind]; }).forEach(function (id) { o += drawNode(id); });
  o += '</g>';
  return { pages: [o], f: FS * s, info: '개체 ' + Object.keys(ST.N).length + ' · 선 ' + ST.W.length + ' · 보드 A3 기준 × ' + s.toFixed(2) + '<br>끌기 = 이동 · 두 번 누르기 = 글 고치기 · 핀 끌기 = 새 선 · Delete = 지우기 · 선 누르고 1/2/3 = 선 종류' };
}

/* ---------------- 편집 (mm-sheet onRender) ---------------- */
var API = null, VIEW = null, DRAG = null, RAF = 0;
function rerender() { if (RAF) return; RAF = requestAnimationFrame(function () { RAF = 0; API && API.rerender(); }); }
function toBoard(e) {
  var svg = VIEW && VIEW.svg; if (!svg) return { x: 0, y: 0 };
  var r = svg.getBoundingClientRect(), s = Math.min(VIEW.W / BW, VIEW.H / BH), k = r.width / VIEW.W;
  return { x: (e.clientX - r.left) / k / s, y: (e.clientY - r.top) / k / s };
}
function onRender(cur, stage, info) {
  var svg = stage.querySelector('.pg svg'); if (!svg) return;
  VIEW = { svg: svg, W: info.W, H: info.H };
  svg.style.touchAction = 'none';
  svg.addEventListener('pointerdown', down);
  svg.addEventListener('dblclick', dbl);
}
function down(e) {
  var p = toBoard(e), pin = e.target.closest('[data-pin]'), g = e.target.closest('[data-n]'), w = e.target.closest('[data-w]');
  if (pin) {
    var a = pin.getAttribute('data-pin').split('|');
    if (a[1] === 'o') { var q = pinPos(a[0], 'o', a[2]); DRAG = { mode: 'wire', id: a[0], key: a[2] }; TEMP = { x1: q.x, y1: q.y, x2: p.x, y2: p.y }; }
    else { // 입력 핀을 끌면 그 핀에 들어온 마지막 선을 떼어 다시 꽂기
      var idx = -1; ST.W.forEach(function (x, i) { if (x.b === a[0] && x.bp === a[2]) idx = i; });
      if (idx >= 0) { var ow = ST.W.splice(idx, 1)[0], q2 = pinPos(ow.a, 'o', ow.ap); DRAG = { mode: 'wire', id: ow.a, key: ow.ap, st: ow.st }; TEMP = { x1: q2.x, y1: q2.y, x2: p.x, y2: p.y }; }
    }
    e.preventDefault(); rerender(); return;
  }
  if (g) { var id = g.getAttribute('data-n'), n = ST.N[id]; SEL = { n: id }; DRAG = { mode: 'move', id: id, ox: p.x - n.x, oy: p.y - n.y }; e.preventDefault(); rerender(); return; }
  if (w) { SEL = { w: +w.getAttribute('data-w') }; rerender(); return; }
  SEL = null; rerender();
}
function move(e) {
  if (!DRAG) return; var p = toBoard(e);
  if (DRAG.mode === 'move') { var n = ST.N[DRAG.id]; n.x = Math.round((p.x - DRAG.ox) * 2) / 2; n.y = Math.round((p.y - DRAG.oy) * 2) / 2; }
  else if (TEMP) { TEMP.x2 = p.x; TEMP.y2 = p.y; }
  rerender();
}
function up(e) {
  if (!DRAG) return;
  if (DRAG.mode === 'wire') {
    var el = document.elementFromPoint(e.clientX, e.clientY), pin = el && el.closest && el.closest('[data-pin]');
    if (pin) {
      var a = pin.getAttribute('data-pin').split('|');
      if (a[1] === 'i' && a[0] !== DRAG.id) ST.W.push({ a: DRAG.id, ap: DRAG.key, b: a[0], bp: a[2], st: DRAG.st || 's' });
    }
    TEMP = null;
  }
  DRAG = null; save(); rerender();
}
function key(e) {
  if (/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '') || !SEL) return;
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (SEL.w != null) ST.W.splice(SEL.w, 1);
    else if (SEL.n) { var id = SEL.n; delete ST.N[id]; ST.W = ST.W.filter(function (w) { return w.a !== id && w.b !== id; }); }
    SEL = null; save(); rerender(); e.preventDefault();
  } else if (SEL.w != null && /^[123]$/.test(e.key)) { ST.W[SEL.w].st = { 1: 's', 2: 'd', 3: 'o' }[e.key]; save(); rerender(); }
}
/* 글 고치기: 개체 종류마다 한 칸짜리 글상자 */
function fieldsOf(n) {
  if (n.kind === 'fx') return [['num', '번호'], ['title', '단계 이름'], ['chips', '버튼 (한 줄에 아이콘id|이름)'], ['ins', '입력 핀 글자 (쉼표)'], ['outs', '출력 핀 글자 (쉼표)']];
  if (n.kind === 'pill') return [['t', '종류 글자 (l 법규 · r 사례 · t 이론 · f 파일 · a 계산)'], ['text', '글']];
  if (n.kind === 's') return [['label', '이름'], ['v', '값'], ['min', '최소'], ['max', '최대']];
  if (n.kind === 'v' || n.kind === 'b') return [['label', '이름'], ['v', n.kind === 'b' ? '값 (1 = True · 0 = False)' : '값']];
  if (n.kind === 'n') return [['label', '글']];
  if (n.kind === 'merge') return [['label', '이름'], ['sub', '설명'], ['out', '출력 핀 글자']];
  if (n.kind === 'term') return [['label', '이름'], ['sub', '설명']];
  if (n.kind === 'note') return [['text', '글'], ['w', '폭 (mm)']];
  return [];
}
function dbl(e) {
  var g = e.target.closest('[data-n]'); if (!g) return;
  var id = g.getAttribute('data-n'), n = ST.N[id], F = fieldsOf(n); if (!F.length) return;
  var box = document.getElementById('pb-ed') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'pb-ed' }));
  var val = function (k) { var v = n[k]; if (k === 'chips') return v.map(function (c) { return c[0] + '|' + c[1]; }).join('\n'); if (k === 'ins' || k === 'outs') return v.join(','); return v == null ? '' : v; };
  box.innerHTML = '<b>개체 고치기</b>' + F.map(function (f) { var ml = f[0] === 'text' || f[0] === 'chips' || f[0] === 'sub' || (f[0] === 'label' && n.kind === 'n'); return '<label>' + esc(f[1]) + (ml ? '<textarea data-k="' + f[0] + '" rows="' + (f[0] === 'chips' ? 5 : 3) + '">' + esc(val(f[0])) + '</textarea>' : '<input data-k="' + f[0] + '" value="' + esc(val(f[0])) + '">') + '</label>'; }).join('') +
    '<div class="row2"><button data-a="ok">적용</button><button data-a="x">닫기</button></div>';
  box.style.left = Math.min(window.innerWidth - 300, e.clientX + 10) + 'px'; box.style.top = Math.min(window.innerHeight - 320, e.clientY + 10) + 'px'; box.hidden = false;
  box.onclick = function (ev) {
    var a = ev.target.getAttribute('data-a'); if (!a) return;
    if (a === 'ok') box.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k'), v = el.value;
      if (k === 'chips') n.chips = v.split('\n').filter(Boolean).map(function (l) { var p = l.split('|'); return p.length > 1 ? [p[0].trim(), p.slice(1).join('|').trim()] : ['help', p[0].trim()]; });
      else if (k === 'ins' || k === 'outs') n[k] = v.split(/[,\s]+/).filter(Boolean);
      else if (k === 'min' || k === 'max' || k === 'w' || (k === 'v' && (n.kind === 's' || n.kind === 'b'))) n[k] = +v;
      else n[k] = v;
    });
    box.hidden = true; save(); rerender();
  };
  var first = box.querySelector('[data-k]'); if (first) first.focus();
}
function addNode(kind) {
  var c = { x: 200 + Math.random() * 20, y: 140 + Math.random() * 20 }, id = kind + Date.now().toString(36);
  if (kind === 'note') ST.N[id] = { kind: 'note', text: '메모', w: 50, x: c.x, y: c.y };
  if (kind === 'pill') ST.N[id] = { kind: 'pill', t: 'r', text: '새 레퍼런스', x: c.x, y: c.y };
  if (kind === 's') ST.N[id] = { kind: 's', label: '새 값', v: 5, min: 0, max: 10, x: c.x, y: c.y };
  if (kind === 'v') ST.N[id] = { kind: 'v', label: '새 목록', v: 'A', x: c.x, y: c.y };
  SEL = { n: id }; save(); rerender();
}
function exportJSON() { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(ST, null, 1)], { type: 'application/json' })); a.download = 'process-board.json'; a.click(); }
function importJSON(file) { file.text().then(function (s) { var o = JSON.parse(s); if (o && o.N && o.W) { ST = o; ST.v = 1; save(); syncTitle(); rerender(); } }).catch(function (e) { alert('읽지 못함: ' + e.message); }); }
function reset() { if (!confirm('처음 배치로 돌릴까요? (지금 고친 것은 사라집니다)')) return; ST = build(); SEL = null; save(); syncTitle(); rerender(); }
function syncTitle() { var el = document.getElementById('pb-title'); if (el) el.value = ST.title; }

var CSS = '#pb-ed{position:fixed;z-index:50;width:280px;background:#fff;border:1px solid #111;padding:10px;font:12px/1.4 Pretendard,"Noto Sans KR",system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.25)}' +
  '#pb-ed label{display:block;font-size:11px;color:#555;margin-top:6px}#pb-ed input,#pb-ed textarea{width:100%;font:inherit;border:1px solid #111;padding:4px;border-radius:0;box-sizing:border-box}' +
  '#pb-ed .row2{display:flex;gap:6px;margin-top:8px}#pb-ed button{flex:1;font:inherit;padding:6px;border:1px solid #111;background:#fff;cursor:pointer}#pb-ed button:first-child{background:#111;color:#fff}' +
  '.pbtools{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px}.pbtools button{width:100%}';

root.PROCESS_BOARD = {
  start: function () {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('keydown', key);
    API = MM.mount({
      title: '설계 프로세스 보드 0–8', sub: '그래스호퍼 · 미로보드 꼴 · 연결 = 코드 기준 (PROCESS-IO.md)', filePrefix: 'process-board',
      controls: '<label>보드 제목</label><input id="pb-title" type="text">' +
        '<label>개체 추가 · 배치</label><div class="pbtools"><button type="button" data-pb="note">메모</button><button type="button" data-pb="pill">타원 입력</button>' +
        '<button type="button" data-pb="s">슬라이더</button><button type="button" data-pb="v">값 목록</button>' +
        '<button type="button" data-pb="save">배치 저장 (JSON)</button><button type="button" data-pb="load">불러오기</button>' +
        '<button type="button" data-pb="reset">처음 배치로</button></div><input id="pb-file" type="file" accept=".json" hidden>',
      note: '보드는 브라우저에 자동 저장된다 (이 기기만). 다른 곳에서 이어 고치려면 배치 저장 (JSON) → 불러오기. 연결 근거 = tools/core-planner/PROCESS-IO.md.',
      sheets: [{ key: 'board', label: '프로세스 보드 (A3 가로)', kind: 'custom', get: function () { return { title: ST.title, render: render }; } }],
      onRender: onRender,
      onReady: function (api) {
        API = api; syncTitle();
        document.getElementById('pb-title').addEventListener('input', function (e) { ST.title = e.target.value; save(); });
        document.querySelector('aside').addEventListener('click', function (e) {
          var b = e.target.closest('[data-pb]'); if (!b) return; var k = b.getAttribute('data-pb');
          if (k === 'save') exportJSON(); else if (k === 'load') document.getElementById('pb-file').click(); else if (k === 'reset') reset(); else addNode(k);
        });
        document.getElementById('pb-file').addEventListener('change', function (e) { if (e.target.files[0]) importJSON(e.target.files[0]); });
      }
    });
  },
  state: function () { return ST; }, build: build, render: render
};
})(typeof window !== 'undefined' ? window : this);
