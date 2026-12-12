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
var KEY = 'uhp-process-board-v2';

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

/* ---------------- 그룹 (색은 머리 · 아이콘 · 포스트잇 · 선에만 연하게) ---------------- */
// 엔진 색 체계 (회의 W-A §2)를 따름: 대지 · 골격 = 슬레이트, 주거 · 외피 = 파랑, 저층 · 지하 = 청록, 외부 = 초록, 출력 = 먹
var GROUPS = {
  A: { ko: '대지 · 골격', c: '#475569', steps: [0, 1] },
  B: { ko: '주거 · 외피 (상부)', c: '#2563EB', steps: [2, 3, 6] },
  C: { ko: '저층 · 지하', c: '#0F766E', steps: [4, 5] },
  D: { ko: '외부 · 조경', c: '#15803D', steps: [8] },
  E: { ko: '출력', c: '#111111', steps: [7] }
};
function groupOf(step) { for (var k in GROUPS) if (GROUPS[k].steps.indexOf(step) >= 0) return k; return 'E'; }
function gc(g) { return (GROUPS[g] || GROUPS.E).c; }
function tint(hex, a) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; function m(v) { return Math.round(255 - (255 - v) * a); } return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')'; }

function t(k) { return I ? I.t(k, 'ko') : k; }
function stepDef(n) { return S.STEPS_0_7.filter(function (s) { return s.step === n; })[0]; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function f2(v) { return (+v).toFixed(2); }
function tw(s, fs) { var w = 0; s = String(s); for (var i = 0; i < s.length; i++) w += MM.charW(s[i]); return w * fs; }
function txt(x, y, s, fs, o) {
  o = o || {};
  return "<text x='" + f2(x) + "' y='" + f2(y) + "' font-size='" + f2(fs) + "'" + (o.a ? " text-anchor='" + o.a + "'" : '') + (o.w ? " font-weight='" + o.w + "'" : '') + (o.h ? " paint-order='stroke' stroke='#fff' stroke-width='" + o.h + "' stroke-linejoin='round'" : '') + " fill='" + (o.c || '#111') + "'>" + esc(s) + '</text>';
}
function ico(id, x, y, sz, col) {
  var d = S.ICONS[id] || S.ICONS.help;
  return "<path d='" + d + "' transform='translate(" + f2(x) + ' ' + f2(y) + ') scale(' + (sz / 16).toFixed(4) + ")' fill='none' stroke='" + (col || '#111') + "' stroke-width='" + (0.28 * 16 / sz).toFixed(3) + "' stroke-linecap='round' stroke-linejoin='round'/>";
}

/* ---------------- 상태 ---------------- */
function build(preset) {
  preset = preset || 1;
  var N = {}, W = [];
  Object.keys(FX).forEach(function (k) {
    var n = +k, s = stepDef(n), f = FX[k];
    var chips = n === 0 ? LBL[0].chips : s.chips.map(function (c) { return [c.icon, t(c.labelKey)]; });
    N['fx' + n] = { kind: 'fx', step: n, g: groupOf(n), num: S.dispNum(n), title: t(s.titleKey), icon: s.icon, chips: chips, ins: f.ins.slice(), outs: f.outs.slice(), x: f.x, y: f.y };
  });
  N.m2 = { kind: 'merge', g: 'E', label: '2D', sub: '도면 묶음', out: 'D', x: 0, y: 0 };
  N.m3 = { kind: 'merge', g: 'E', label: '3D', sub: '모델 묶음', out: 'V', x: 0, y: 0 };
  N.o1 = { kind: 'term', g: 'E', label: '2D 도면', sub: '.dxf 층별 평면 · 입면 · 배치도 (+ 면적표 csv · 이미지 png)', x: 0, y: 0 };
  N.o2 = { kind: 'term', g: 'E', label: '3D 모델', sub: '.3dm (w8 scene)', x: 0, y: 0 };
  N.o3 = { kind: 'term', g: 'E', label: 'SVG', sub: '다이어그램 · 순서도 · 근거 시트', x: 0, y: 0 };
  PILLS.forEach(function (p, i) { var id = 'x' + i; N[id] = { kind: 'pill', g: groupOf(p[0]), t: p[1], text: p[2], x: 0, y: 0 }; W.push({ a: id, ap: 'o', b: 'fx' + p[0], bp: p[0] === 7 ? 'I' : p[1], st: 'e' }); });
  PARAMS.forEach(function (p, i) { var id = 'p' + i; N[id] = { kind: p[1], g: groupOf(p[0]), label: p[2], v: p[3], min: p[4], max: p[5], x: 0, y: 0 }; W.push({ a: id, ap: 'o', b: 'fx' + p[0], bp: 'p', st: 'p' }); });
  EDGES.forEach(function (e) { W.push({ a: 'fx' + e[0], ap: e[1], b: 'fx' + e[2], bp: e[3], st: e[4] || 's' }); });
  TO2D.forEach(function (e) { W.push({ a: 'fx' + e[0], ap: e[1], b: 'm2', bp: 'i', st: 's' }); });
  TO3D.forEach(function (e) { W.push({ a: 'fx' + e[0], ap: e[1], b: 'm3', bp: 'i', st: 's' }); });
  W.push({ a: 'm2', ap: 'D', b: 'fx7', bp: 'D', st: 's' }, { a: 'm3', ap: 'V', b: 'fx7', bp: 'V', st: 's' });
  W.push({ a: 'fx7', ap: 'D', b: 'o1', bp: 'i', st: 's' }, { a: 'fx7', ap: 'V', b: 'o2', bp: 'i', st: 's' }, { a: 'fx7', ap: 'I', b: 'o3', bp: 'i', st: 's' });
  N.leg = { kind: 'legend', x: 0, y: 0 };
  N.sub = { kind: 'note', text: '단계 = 이펙터 박스 · 왼쪽 = 입력 · 오른쪽 = 출력 · 핀 글자 = 자원 · 포스트잇 = 레퍼런스 · 이론 · 법규 · 기준 계산 · 회색 칸 = 설정값\n연결 = 코드에서 읽은 데이터 흐름 (PROCESS-IO.md, 2026-12-12) · 번호 = 화면 번호 · 색 = 단계 묶음 (범례)', x: 12, y: 21.5, w: 300 };
  var st = { v: 2, style: preset === 1 ? 'v1' : 'v2', title: '설계 프로세스 0 – 8 · 데이터 흐름 보드', N: N, W: W, GP: null };
  if (preset === 1) {   // 기본 1 = 1차 손 배치 (D-745 좌표)
    PILLS.forEach(function (p, i) { N['x' + i].x = p[3]; N['x' + i].y = p[4]; });
    PARAMS.forEach(function (p, i) { N['p' + i].x = p[6]; N['p' + i].y = p[7]; });
    var F1 = { m2: [306, 112], m3: [306, 148], o1: [386, 118], o2: [386, 142], o3: [386, 166], leg: [336, 226] };
    Object.keys(F1).forEach(function (k) { N[k].x = F1[k][0]; N[k].y = F1[k][1]; });
    N.sub.w = 230; N.sub.text = N.sub.text.replace('포스트잇 =', '색 둥근 칸 =');
  } else autoLayout(st);
  return st;
}
function load() { try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.v === 2 && s.N ? s : null; } catch (e) { return null; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }

/* ---------------- 개체 크기 · 핀 ---------------- */
var PIN = 4.2, FXW = 42, PRW = 30, PITW = 36;
function noteLines(n) { return MM.wrap(n.text, PITW - 4.2, FS).slice(0, 4); }
function size(n) {
  if (ST && ST.style === 'v1') return size1(n);
  if (n.kind === 'fx') {
    var rows = Math.ceil(n.chips.length / 2), body = 10 + rows * 5.4 + 2.5, pins = Math.max(n.ins.length, n.outs.length) * PIN + 4;
    return { w: FXW, h: Math.max(body, pins) };
  }
  if (n.kind === 'pill') return { w: PITW, h: noteLines(n).length * 2.75 + 2.6 };
  if (n.kind === 's' || n.kind === 'v' || n.kind === 'b') return { w: PRW, h: 4.6 };
  if (n.kind === 'n') return { w: PRW, h: 8.4 };
  if (n.kind === 'merge') return { w: 18, h: 18 };
  if (n.kind === 'term') return { w: 24, h: 17 };
  if (n.kind === 'note') { var L = MM.wrapML(n.text, n.w || 60, FS); return { w: n.w || 60, h: L.length * FS * 1.35 + 1.5 }; }
  if (n.kind === 'legend') return { w: 74, h: 62 };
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
  if (n.kind === 'pill' && ST.style !== 'v1') return { x: n.x + z.w, y: n.y + z.h - 2 };
  return { x: n.x + z.w, y: n.y + z.h / 2 };
}

/* ---------------- 자동 정리 (기본 배치 규칙) ----------------
   1. 열 = 데이터 순서 (왼쪽 → 오른쪽). 0 · 1 · 조경은 같은 열 (조경은 0 · 1만 읽음), 3 ∥ 2, 6 ∥ 4, 2D · 3D · 5, 8 · 출력.
   2. 단계마다 한 덩어리: 포스트잇 = 박스 위 (두 줄씩), 설정값 = 박스 왼쪽 (핀 p 높이에서 아래로). 덩어리 안 선은 짧고 안 꼬임.
   3. 열 안 위아래 = 입력을 주는 단계들의 높이 평균 (바리센터) → 겹치면 순서 유지하며 밀어냄 → 넘치면 열 통째로 올림. */
var COLS = [['fx0', 'fx1', 'fx8'], ['fx3', 'fx2'], ['fx6', 'fx4'], ['m2', 'm3', 'fx5'], ['fx7', 'o1', 'o2', 'o3', 'leg']];
var TOP = 30, BOT = 287, LEFT = 11, RIGHT = 409;
function members(st, id) {
  var P = [], R = [];
  st.W.forEach(function (w) { if (w.b !== id) return; var n = st.N[w.a]; if (!n) return; if (n.kind === 'pill') R.push(w.a); else if (/^[svbn]$/.test(n.kind)) P.push(w.a); });
  return { P: P, R: R };
}
function autoLayout(st) {
  var keep = ST; ST = st;   // size()가 ST를 읽음
  var cl = {}, colW = [], gapX;
  COLS.forEach(function (col, ci) {
    var w = 0;
    col.forEach(function (id) {
      var n = st.N[id]; if (!n) return; var z = size(n), m = n.kind === 'fx' ? members(st, id) : { P: [], R: [] };
      var pw = m.P.length ? PRW + 3 : 0, rr = Math.ceil(m.R.length / 2), rh = 0, rowH = [];
      for (var r = 0; r < rr; r++) { var hh = Math.max.apply(null, m.R.slice(r * 2, r * 2 + 2).map(function (x) { return size(st.N[x]).h; })); rowH.push(hh); rh += hh + 2; }
      var ph = m.P.reduce(function (a, x) { return a + size(st.N[x]).h + 0.9; }, 0), bodyH = Math.max(z.h, ph + (m.P.length ? 5 : 0));
      var cw = Math.max(pw + z.w + (n.kind === 'fx' && m.P.length ? 0 : 0), m.R.length ? Math.min(2, m.R.length) * PITW + 2 : 0);
      cl[id] = { m: m, pw: pw, rowH: rowH, rh: rh + (rr ? 1 : 0), bodyH: bodyH, w: cw, h: rh + (rr ? 1 : 0) + bodyH };
      w = Math.max(w, cw);
    });
    colW.push(w);
  });
  gapX = Math.max(3, (RIGHT - LEFT - colW.reduce(function (a, b) { return a + b; }, 0)) / (COLS.length - 1));
  var x = LEFT, cy = {};
  COLS.forEach(function (col, ci) {
    // 바리센터
    var items = col.filter(function (id) { return st.N[id]; }).map(function (id, k) {
      var src = st.W.filter(function (w) { return w.b === id && cy[w.a] != null; }).map(function (w) { return cy[w.a]; });
      var want = src.length ? src.reduce(function (a, b) { return a + b; }, 0) / src.length : TOP;
      return { id: id, k: k, want: want };
    });
    var yy = TOP, pos = [];
    items.forEach(function (it) { var c = cl[it.id], top = Math.max(yy, it.want - c.rh - size(st.N[it.id]).h / 2); pos.push(top); yy = top + c.h + 5; });
    var hs = items.map(function (it) { return cl[it.id].h; }), L = pos.length;
    if (L && pos[L - 1] + hs[L - 1] > BOT) {   // 넘치면 아래에서부터 위로 밀고, 다시 위에서부터 겹침 풀기
      pos[L - 1] = BOT - hs[L - 1];
      for (var i = L - 2; i >= 0; i--) pos[i] = Math.min(pos[i], pos[i + 1] - hs[i] - 5);
      pos[0] = Math.max(pos[0], TOP);
      for (var j = 1; j < L; j++) pos[j] = Math.max(pos[j], pos[j - 1] + hs[j - 1] + 5);
    }
    items.forEach(function (it, i) {
      var c = cl[it.id], n = st.N[it.id], z = size(n), top = pos[i];
      // 포스트잇
      c.m.R.forEach(function (rid, j) { var r = Math.floor(j / 2), ry = top + c.rowH.slice(0, r).reduce(function (a, b) { return a + b + 2; }, 0); st.N[rid].x = x + (j % 2) * (PITW + 2); st.N[rid].y = ry; });
      var by = top + c.rh;
      n.x = x + c.pw; n.y = by;
      // 설정값 (p 핀 높이부터)
      var py = by + 2; c.m.P.forEach(function (pid) { var pn = st.N[pid]; pn.x = x; pn.y = py; py += size(pn).h + 0.9; });
      cy[it.id] = by + z.h / 2;
    });
    x += colW[ci] + gapX;
  });
  ST = keep;
}

/* ---------------- 그리기 (보드) ---------------- */
function nub(x, y, fill, stroke) { return "<circle cx='" + f2(x) + "' cy='" + f2(y) + "' r='0.95' fill='" + (fill || '#fff') + "' stroke='" + (stroke || '#111') + "' stroke-width='0.3'/>"; }
function fit(s, w, fs) { s = String(s); if (tw(s, fs) <= w) return s; while (s.length > 1 && tw(s + '…', fs) > w) s = s.slice(0, -1); return s + '…'; }
function hit(id, side, key, p) { return "<circle data-pin='" + id + '|' + side + '|' + key + "' cx='" + f2(p.x) + "' cy='" + f2(p.y) + "' r='1.9' fill='#000' fill-opacity='0' style='cursor:crosshair'/>"; }
function drawFx(id, n) {
  var z = size(n), o = '', x = n.x, y = n.y, sel = SEL && SEL.n === id, c = gc(n.g);
  o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + f2(z.h) + "' rx='2.2' fill='#fff' stroke='#111' stroke-width='" + (sel ? 0.8 : 0.4) + "'/>";
  // 머리 띠 (연한 그룹색) + 번호 · 아이콘 (그룹색)
  o += "<path d='M" + f2(x + 2.2) + ' ' + f2(y + 0.2) + ' H' + f2(x + z.w - 2.2) + ' A2 2 0 0 1 ' + f2(x + z.w - 0.2) + ' ' + f2(y + 2.2) + ' V' + f2(y + 9) + ' H' + f2(x + 0.2) + ' V' + f2(y + 2.2) + ' A2 2 0 0 1 ' + f2(x + 2.2) + ' ' + f2(y + 0.2) + " Z' fill='" + tint(c, 0.16) + "'/>";
  o += txt(x + 5.6, y + 7.6, n.num, 6.4, { w: 700, c: c });
  var nw = tw(String(n.num), 6.4);
  o += ico(n.icon, x + 5.6 + nw + 1.2, y + 2.6, 3.6, c);
  var tx = x + 5.6 + nw + 5.6, tl = MM.wrap(n.title, x + z.w - 3 - tx, 2.7);
  tl.slice(0, 2).forEach(function (l, i) { o += txt(tx, y + 5.4 + i * 3.1 - (tl.length > 1 ? 0.8 : -0.6), l, 2.7, { w: 700 }); });
  var gx = x + 5.2, gw = z.w - 10.4, cw = gw / 2, gy = y + 10.4, rows = Math.ceil(n.chips.length / 2);
  o += "<rect x='" + f2(gx) + "' y='" + f2(gy) + "' width='" + f2(gw) + "' height='" + f2(rows * 5.4) + "' fill='none' stroke='#111' stroke-width='0.3'/>";
  o += "<line x1='" + f2(gx + cw) + "' x2='" + f2(gx + cw) + "' y1='" + f2(gy) + "' y2='" + f2(gy + rows * 5.4) + "' stroke='#111' stroke-width='0.25'/>";
  for (var r = 1; r < rows; r++) o += "<line x1='" + f2(gx) + "' x2='" + f2(gx + gw) + "' y1='" + f2(gy + r * 5.4) + "' y2='" + f2(gy + r * 5.4) + "' stroke='#111' stroke-width='0.25'/>";
  n.chips.forEach(function (ch, i) {
    var cx = gx + (i % 2) * cw, cy = gy + Math.floor(i / 2) * 5.4;
    o += ico(ch[0], cx + 0.8, cy + 1.2, 3, c) + txt(cx + 4.2, cy + 3.6, fit(ch[1], cw - 4.6, FS), FS);
  });
  n.ins.forEach(function (k) { var p = pinPos(id, 'i', k); o += nub(p.x, p.y, /[a-z]/.test(k) ? '#fff' : '#111') + txt(p.x + 1.6, p.y + 0.75, k, FS, { w: 700 }) + hit(id, 'i', k, p); });
  n.outs.forEach(function (k) { var p = pinPos(id, 'o', k); o += nub(p.x, p.y, '#111') + txt(p.x - 1.6, p.y + 0.75, k, FS, { w: 700, a: 'end' }) + hit(id, 'o', k, p); });
  return o;
}
function drawPostit(id, n, sel) {   // 얇고 긴 포스트잇 · 오른쪽 위 모서리 접힘
  var z = size(n), x = n.x, y = n.y, c = gc(n.g), f = 2.4, o = '';
  o += "<path d='M" + f2(x) + ' ' + f2(y) + ' H' + f2(x + z.w - f) + ' L' + f2(x + z.w) + ' ' + f2(y + f) + ' V' + f2(y + z.h) + ' H' + f2(x) + " Z' fill='" + tint(c, 0.12) + "' stroke='" + tint(c, 0.75) + "' stroke-width='" + (sel ? 0.7 : 0.25) + "'/>";
  o += "<path d='M" + f2(x + z.w - f) + ' ' + f2(y) + ' V' + f2(y + f) + ' H' + f2(x + z.w) + "' fill='" + tint(c, 0.32) + "' stroke='" + tint(c, 0.75) + "' stroke-width='0.25'/>";
  o += txt(x + 1.2, y + 2.85, n.t, FS, { w: 700, c: c });
  noteLines(n).forEach(function (l, i) { o += txt(x + 3.6, y + 2.85 + i * 2.75, l, FS); });
  var p = pinPos(id, 'o'); o += nub(p.x, p.y, '#fff', c) + hit(id, 'o', 'o', p);
  return o;
}
function drawNode(id) {
  var n = ST.N[id], z = size(n), o = '', x = n.x, y = n.y, sel = SEL && SEL.n === id, sw = sel ? 0.7 : 0.3, c = gc(n.g);
  if (n.kind === 'fx') o = drawFx(id, n);
  else if (n.kind === 'pill') o = drawPostit(id, n, sel);
  else if (n.kind === 's' || n.kind === 'v' || n.kind === 'b') {
    var lw = 14;
    o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + z.h + "' rx='1.2' fill='#fff' stroke='#111' stroke-width='" + sw + "'/>";
    o += "<path d='M" + f2(x + 1.2) + ' ' + f2(y) + ' H' + f2(x + lw) + ' V' + f2(y + z.h) + ' H' + f2(x + 1.2) + ' A1.2 1.2 0 0 1 ' + f2(x) + ' ' + f2(y + z.h - 1.2) + ' V' + f2(y + 1.2) + ' A1.2 1.2 0 0 1 ' + f2(x + 1.2) + ' ' + f2(y) + " Z' fill='#e2e2e2' stroke='#111' stroke-width='0.25'/>";
    o += txt(x + 0.9, y + 3.15, fit(n.label, lw - 1.4, FS), FS);
    var vx = x + lw + 1, vw = z.w - lw - 2.2;
    if (n.kind === 's') {
      var tt = Math.max(0, Math.min(1, (n.v - n.min) / ((n.max - n.min) || 1)));
      o += "<line x1='" + f2(vx) + "' x2='" + f2(vx + vw) + "' y1='" + f2(y + z.h - 1.1) + "' y2='" + f2(y + z.h - 1.1) + "' stroke='#999' stroke-width='0.2'/>";
      o += "<circle cx='" + f2(vx + tt * vw) + "' cy='" + f2(y + z.h - 1.1) + "' r='0.7' fill='#fff' stroke='#111' stroke-width='0.25'/>";
      o += txt(vx + vw, y + 2.75, Number(n.v).toLocaleString('en-US'), FS, { a: 'end' });
    } else if (n.kind === 'v') o += txt(vx, y + 3.15, '▾ ' + fit(n.v, vw - 3, FS), FS);
    else o += txt(vx, y + 3.15, n.v ? 'True' : 'False', FS, { w: 700 });
    var q = pinPos(id, 'o'); o += nub(q.x, q.y, '#fff', c) + hit(id, 'o', 'o', q);
  } else if (n.kind === 'n') {
    o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + z.h + "' fill='#ececec' stroke='#111' stroke-width='" + sw + "'/>";
    MM.wrap(n.label, z.w - 2, FS).slice(0, 3).forEach(function (l, i) { o += txt(x + 1, y + 2.8 + i * 2.7, l, FS); });
    var q2 = pinPos(id, 'o'); o += nub(q2.x, q2.y, '#fff', c) + hit(id, 'o', 'o', q2);
  } else if (n.kind === 'merge') {
    var cx = x + z.w / 2, cyy = y + z.h / 2;
    o += "<path d='M" + f2(cx) + ' ' + f2(y) + ' L' + f2(x + z.w) + ' ' + f2(cyy) + ' L' + f2(cx) + ' ' + f2(y + z.h) + ' L' + f2(x) + ' ' + f2(cyy) + " Z' fill='#fff' stroke='#111' stroke-width='" + (sel ? 0.9 : 0.5) + "'/>";
    o += txt(cx, cyy + 1.6, n.label, 4.6, { a: 'middle', w: 700 }) + txt(cx, y + z.h + 3, n.sub, FS, { a: 'middle', c: '#555' });
    var pi = pinPos(id, 'i'), po = pinPos(id, 'o');
    o += nub(pi.x, pi.y) + hit(id, 'i', 'i', pi) + nub(po.x, po.y, '#111') + txt(po.x - 1.8, po.y - 1.4, n.out, FS, { w: 700, a: 'end' }) + hit(id, 'o', n.out, po);
  } else if (n.kind === 'term') {
    o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + z.h + "' rx='5' fill='#fff' stroke='#111' stroke-width='" + (sel ? 1 : 0.6) + "'/>";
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
  o += txt(x + 2, y + 4, '범례', 2.6, { w: 700 });
  var yy = y + 7.2;
  Object.keys(GROUPS).forEach(function (k, i) { var G = GROUPS[k], cx = x + 2 + (i % 2) * 36, cy = yy + Math.floor(i / 2) * 3.2; o += "<rect x='" + f2(cx) + "' y='" + f2(cy - 2) + "' width='2.4' height='2.4' fill='" + tint(G.c, 0.35) + "' stroke='" + G.c + "' stroke-width='0.25'/>" + txt(cx + 3.4, cy, G.ko + ' · ' + G.steps.map(S.dispNum).join(' · '), FS); });
  yy += 3 * 3.2 + 0.8;
  var ks = ['S', 'C', 'K', 'U', 'M', 'B', 'F', 'Z', 'R', 'P', 'G', 'E', 'T', 'D', 'V', 'I'];
  ks.forEach(function (k, i) { var cx = x + 2 + (i % 2) * 36, cy = yy + Math.floor(i / 2) * 3.0; o += txt(cx, cy, k, FS, { w: 700 }) + txt(cx + 3, cy, fit(RES[k], 32, FS), FS); });
  yy += 8 * 3.0 + 0.8;
  ['p', 'l', 'r', 't', 'f', 'a'].forEach(function (k, i) { var cx = x + 2 + (i % 2) * 36, cy = yy + Math.floor(i / 2) * 3.0; o += txt(cx, cy, k, FS, { w: 700 }) + txt(cx + 3, cy, fit(RES[k], 32, FS), FS); });
  yy += 3 * 3.0 + 0.8;
  [['s', '데이터'], ['d', '있으면 씀'], ['o', '순서만']].forEach(function (s, i) { var cx = x + 2 + i * 24; o += wirePath(cx, yy - 0.7, cx + 6, yy - 0.7, s[0], false, '#111') + txt(cx + 7, yy, s[1], FS); });
  return o;
}
function wirePath(x1, y1, x2, y2, st, sel, col) {
  var dx = Math.max(6, Math.abs(x2 - x1) * 0.45), d = 'M' + f2(x1) + ' ' + f2(y1) + ' C' + f2(x1 + dx) + ' ' + f2(y1) + ' ' + f2(x2 - dx) + ' ' + f2(y2) + ' ' + f2(x2) + ' ' + f2(y2);
  var c = col || '#111', w = st === 'p' || st === 'e' ? 0.2 : 0.32;
  if (st === 'p' || st === 'e') c = tint(c, 0.55);
  var dash = st === 'd' ? " stroke-dasharray='1.2 0.8'" : st === 'o' ? " stroke-dasharray='0.2 0.8' stroke-linecap='round'" : '';
  return "<path d='" + d + "' fill='none' stroke='" + c + "' stroke-width='" + (sel ? 0.8 : st === 'o' ? 0.5 : w) + "'" + dash + '/>';
}
function renderBoard(W, H, M) {
  var s = Math.min(W / BW, H / BH), o = "<g font-family=\"" + MM.FONT + "\" transform='scale(" + s.toFixed(5) + ")'>";
  var ws = '';
  ST.W.forEach(function (w, i) {
    var a = pinPos(w.a, 'o', w.ap), b = pinPos(w.b, 'i', w.bp); if (!a || !b) return;
    var sel = SEL && SEL.w === i, src = ST.N[w.a];
    ws += ST.style === 'v1' ? wirePath1(a.x + 0.95, a.y, b.x - 0.95, b.y, w.st, sel, gc(src && src.g)) : wirePath(a.x + 0.95, a.y, b.x - 0.95, b.y, w.st, sel, gc(src && src.g));
    var dx = Math.max(6, Math.abs(b.x - a.x) * 0.45);
    ws += "<path data-w='" + i + "' d='M" + f2(a.x) + ' ' + f2(a.y) + ' C' + f2(a.x + dx) + ' ' + f2(a.y) + ' ' + f2(b.x - dx) + ' ' + f2(b.y) + ' ' + f2(b.x) + ' ' + f2(b.y) + "' fill='none' stroke='#000' stroke-opacity='0' stroke-width='2.2' style='cursor:pointer'/>";
  });
  if (TEMP) ws += wirePath(TEMP.x1, TEMP.y1, TEMP.x2, TEMP.y2, 'd', true);
  o += ws;
  var order = { note: 0, legend: 0, pill: 1, s: 1, v: 1, b: 1, n: 1, merge: 2, term: 2, fx: 3 };
  Object.keys(ST.N).sort(function (a, b) { return order[ST.N[a].kind] - order[ST.N[b].kind]; }).forEach(function (id) { o += ST.style === 'v1' ? drawNode1(id) : drawNode(id); });
  o += '</g>';
  return { pages: [o], f: FS * s, info: '화풍 ' + (ST.style === 'v1' ? '1 (손 배치 · 그룹색)' : '2 (포스트잇 · 그룹색)') + ' · 개체 ' + Object.keys(ST.N).length + ' · 선 ' + ST.W.length + ' · 겹침 ' + overlaps() + ' · 보드 A3 기준 × ' + s.toFixed(2) + '<br>끌기 = 이동 · 두 번 누르기 = 글 고치기 · 핀 끌기 = 새 선 · Delete = 지우기 · 선 누르고 1/2/3 = 선 종류' };
}
function overlaps() {   // 개체 사각형 겹침 수 (메모 제외)
  var ids = Object.keys(ST.N).filter(function (id) { return ST.N[id].kind !== 'note'; }), b = ids.map(function (id) { var n = ST.N[id], z = size(n); return [n.x, n.y, n.x + z.w, n.y + z.h + (n.kind === 'merge' ? 4 : 0)]; }), c = 0;
  for (var i = 0; i < b.length; i++) for (var j = i + 1; j < b.length; j++) if (b[i][0] < b[j][2] - 0.2 && b[j][0] < b[i][2] - 0.2 && b[i][1] < b[j][3] - 0.2 && b[j][1] < b[i][3] - 0.2) c++;
  return c;
}

/* ---------------- 화풍 1 (1차 손 배치 · 단색, D-745) ---------------- */
function size1(n) {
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
  if (n.kind === 'legend') return { w: 74, h: 62 };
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
function drawFx1(id, n) {
  var z = size(n), o = '', x = n.x, y = n.y, sel = SEL && SEL.n === id, c = gc(n.g);
  o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + f2(z.h) + "' rx='2.2' fill='#fff' stroke='#111' stroke-width='" + (sel ? 0.8 : 0.4) + "'/>";
  o += "<path d='M" + f2(x + 2.2) + ' ' + f2(y + 0.2) + ' H' + f2(x + z.w - 2.2) + ' A2 2 0 0 1 ' + f2(x + z.w - 0.2) + ' ' + f2(y + 2.2) + ' V' + f2(y + 9.2) + ' H' + f2(x + 0.2) + ' V' + f2(y + 2.2) + ' A2 2 0 0 1 ' + f2(x + 2.2) + ' ' + f2(y + 0.2) + " Z' fill='" + tint(c, 0.16) + "'/>";
  // 머리: 큰 번호 + 빗금 자리 = 아이콘 + 이름
  o += txt(x + 6.2, y + 7.6, n.num, 6.4, { w: 700, c: c });
  o += ico(n.icon, x + 6.2 + tw(String(n.num), 6.4) + 1.4, y + 2.6, 3.6, c);
  var tx = x + 6.2 + tw(String(n.num), 6.4) + 5.8, tl = MM.wrap(n.title, x + z.w - 5.5 - tx, 2.7);
  tl.slice(0, 2).forEach(function (l, i) { o += txt(tx, y + 5.4 + i * 3.1 - (tl.length > 1 ? 0.8 : -0.6), l, 2.7, { w: 700 }); });
  // 버튼 격자
  var gx = x + 5.2, gw = z.w - 10.4, cw = gw / 2, gy = y + 10, rows = Math.ceil(n.chips.length / 2);
  o += "<rect x='" + f2(gx) + "' y='" + f2(gy) + "' width='" + f2(gw) + "' height='" + f2(rows * 5.4) + "' fill='none' stroke='#111' stroke-width='0.3'/>";
  o += "<line x1='" + f2(gx + cw) + "' x2='" + f2(gx + cw) + "' y1='" + f2(gy) + "' y2='" + f2(gy + rows * 5.4) + "' stroke='#111' stroke-width='0.25'/>";
  for (var r = 1; r < rows; r++) o += "<line x1='" + f2(gx) + "' x2='" + f2(gx + gw) + "' y1='" + f2(gy + r * 5.4) + "' y2='" + f2(gy + r * 5.4) + "' stroke='#111' stroke-width='0.25'/>";
  n.chips.forEach(function (ch, i) {
    var cx = gx + (i % 2) * cw, cy = gy + Math.floor(i / 2) * 5.4;
    o += ico(ch[0], cx + 0.9, cy + 1.2, 3, c) + txt(cx + 4.4, cy + 3.6, fit(ch[1], cw - 5, FS), FS);
  });
  // 핀 + 글자 (박스 안쪽)
  n.ins.forEach(function (k) { var p = pinPos(id, 'i', k); o += nub(p.x, p.y, /[a-z]/.test(k) ? '#fff' : '#111') + txt(p.x + 1.6, p.y + 0.75, k, FS, { w: 700 }) + hit(id, 'i', k, p); });
  n.outs.forEach(function (k) { var p = pinPos(id, 'o', k); o += nub(p.x, p.y, '#111') + txt(p.x - 1.6, p.y + 0.75, k, FS, { w: 700, a: 'end' }) + hit(id, 'o', k, p); });
  return o;
}
function drawNode1(id) {
  var n = ST.N[id], z = size(n), o = '', x = n.x, y = n.y, sel = SEL && SEL.n === id, sw = sel ? 0.7 : 0.3, c = gc(n.g);
  if (n.kind === 'fx') o = drawFx1(id, n);
  else if (n.kind === 'pill') {
    o += "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + f2(z.w) + "' height='" + z.h + "' rx='2.5' fill='" + tint(c, 0.1) + "' stroke='" + tint(c, 0.8) + "' stroke-width='" + sw + "'/>";
    o += txt(x + 2.4, y + 3.35, n.t, FS, { w: 700, c: c }) + "<line x1='" + f2(x + 4.6) + "' x2='" + f2(x + 4.6) + "' y1='" + f2(y + 0.9) + "' y2='" + f2(y + z.h - 0.9) + "' stroke='" + tint(c, 0.8) + "' stroke-width='0.2'/>";
    o += txt(x + 5.6, y + 3.35, fit(n.text, z.w - 8, FS), FS);
    var p = pinPos(id, 'o'); o += nub(p.x, p.y, '#fff', c) + hit(id, 'o', 'o', p);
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
  } else if (n.kind === 'legend') o += drawLegend(x, y, size(n), sel);
  return "<g data-n='" + id + "' style='cursor:move'>" + o + '</g>';
}
function drawLegend1(x, y, z, sel) {
  var o = "<rect x='" + f2(x) + "' y='" + f2(y) + "' width='" + z.w + "' height='" + z.h + "' fill='#fff' stroke='#111' stroke-width='" + (sel ? 0.7 : 0.3) + "'/>";
  o += txt(x + 2, y + 4, '범례 · 핀 글자', 2.6, { w: 700 });
  var ks = ['S', 'C', 'K', 'U', 'M', 'B', 'F', 'Z', 'R', 'P', 'G', 'E', 'T', 'D', 'V', 'I'], yy = y + 7.5;
  ks.forEach(function (k, i) { var cx = x + 2 + (i % 2) * 35, cy = yy + Math.floor(i / 2) * 3.2; o += txt(cx, cy, k, FS, { w: 700 }) + txt(cx + 3, cy, RES[k], FS); });
  yy += 8 * 3.2 + 1;
  ['p', 'l', 'r', 't', 'f', 'a'].forEach(function (k, i) { var cx = x + 2 + (i % 2) * 35, cy = yy + Math.floor(i / 2) * 3.2; o += txt(cx, cy, k, FS, { w: 700 }) + txt(cx + 3, cy, RES[k], FS); });
  yy += 3 * 3.2 + 1;
  [['s', '데이터 (반드시)'], ['d', '있으면 씀'], ['o', '실행 순서만']].forEach(function (s, i) { var cx = x + 2 + i * 23.5; o += wirePath1(cx, yy - 0.7, cx + 6, yy - 0.7, s[0], false) + txt(cx + 7, yy, s[1], FS); });
  return o;
}
function wirePath1(x1, y1, x2, y2, st, sel, col) {
  var dx = Math.max(6, Math.abs(x2 - x1) * 0.45), d = 'M' + f2(x1) + ' ' + f2(y1) + ' C' + f2(x1 + dx) + ' ' + f2(y1) + ' ' + f2(x2 - dx) + ' ' + f2(y2) + ' ' + f2(x2) + ' ' + f2(y2);
  var c = col ? (st === 'p' || st === 'e' ? tint(col, 0.55) : col) : st === 'p' ? '#8a8a8a' : st === 'e' ? '#555' : '#111', w = st === 'p' || st === 'e' ? 0.22 : 0.32;
  var dash = st === 'd' ? " stroke-dasharray='1.2 0.8'" : st === 'o' ? " stroke-dasharray='0.2 0.8' stroke-linecap='round'" : '';
  return "<path d='" + d + "' fill='none' stroke='" + c + "' stroke-width='" + (sel ? 0.8 : st === 'o' ? 0.5 : w) + "'" + dash + '/>';
}

/* ---------------- 관계 그래프 (옵시디언 꼴, mine 2026-12-12 2차 의견) ----------------
   같은 데이터 (ST.N · ST.W) + 단계 버튼을 따로 '페이지' 점으로. 글자 · 도형 = 보드의 약 1.5배, 종이 가장자리까지 씀.
   기호: 단계 = 원 (안에 번호 + 아이콘, 연결 수만큼 큼) · 2D / 3D = 마름모 · 출력 = 둥근 칸 · 버튼 = 그 아이콘 자체 (글자가 레퍼런스보다 큼)
         · 레퍼런스 · 이론 · 법규 · 계산 = @ · 설정값 = 사각형. 선 글자 = 자원. 위치 = ST.GP (보드와 따로). */
var GOPT = { params: true, labels: true, chips: true }, GK = 1.5, GFS = FS * GK;
var GB = { x0: 14, x1: 406, y0: 27, y1: 289 };
function gGraph() {
  var ids = [], info = {}, E = [];
  Object.keys(ST.N).forEach(function (id) {
    var n = ST.N[id], k = n.kind;
    if (k === 'fx' || k === 'merge' || k === 'term' || k === 'pill' || (GOPT.params && /^[svbn]$/.test(k))) { ids.push(id); info[id] = { n: n, id: id, real: id }; }
  });
  ST.W.forEach(function (w) { if (info[w.a] && info[w.b]) E.push({ a: w.a, b: w.b, st: w.st, ap: w.ap }); });
  if (GOPT.chips) Object.keys(ST.N).forEach(function (id) {
    var n = ST.N[id]; if (n.kind !== 'fx') return;
    n.chips.forEach(function (c, i) { var cid = 'c:' + id + ':' + i; ids.push(cid); info[cid] = { chip: c, g: n.g, id: cid, real: id }; E.push({ a: id, b: cid, st: 'c' }); });
  });
  var dg = {}; E.forEach(function (e) { dg[e.a] = (dg[e.a] || 0) + 1; dg[e.b] = (dg[e.b] || 0) + 1; });
  ids.forEach(function (id) { info[id].deg = dg[id] || 0; });
  return { ids: ids, info: info, E: E };
}
function gR(I) {   // 충돌 반경 (mm)
  if (I.chip) return 2.6 * GK;
  var k = I.n.kind;
  if (k === 'fx') return (3.4 + Math.sqrt(I.deg) * 0.95) * GK;
  if (k === 'merge') return 5 * GK; if (k === 'term') return 4.2 * GK;
  return k === 'pill' ? 1.6 * GK : 1.3 * GK;
}
function gRelax(iter, pin, rnd) {
  var GG = gGraph(), ids = GG.ids, I = GG.info, P = ST.GP, cx = (GB.x0 + GB.x1) / 2, cy = (GB.y0 + GB.y1) / 2;
  ids.forEach(function (id, i) {
    if (P[id]) return;
    if (rnd) { P[id] = { x: GB.x0 + Math.random() * (GB.x1 - GB.x0), y: GB.y0 + Math.random() * (GB.y1 - GB.y0) }; return; }
    var base = ST.N[I[id].real] || {}, q;
    if (I[id].chip) {   // 버튼 = 부모 단계 둘레에 각도를 나눠서
      var par = P[I[id].real] || { x: base.x || cx, y: base.y || cy }, ci = +id.split(':')[2], ang = ci * Math.PI / 2 + 0.6 + (i % 3) * 0.2;
      q = { x: par.x + Math.cos(ang) * 16, y: par.y + Math.sin(ang) * 12 };
    } else q = { x: (base.x || cx) + (i % 7) - 3, y: (base.y || cy) + (i % 5) - 2 };
    P[id] = { x: Math.max(GB.x0, Math.min(GB.x1, q.x)), y: Math.max(GB.y0, Math.min(GB.y1, q.y)) };
  });
  for (var it = 0; it < iter; it++) {
    var F = {}, cool = 1 - it / (iter + 30);
    ids.forEach(function (id) { F[id] = { x: (cx - P[id].x) * 0.0009, y: (cy - P[id].y) * 0.0022 }; });
    for (var a = 0; a < ids.length; a++) for (var b = a + 1; b < ids.length; b++) {
      var A = P[ids[a]], B = P[ids[b]], dx = A.x - B.x || ((a * 7 + b) % 5 - 2) * 0.05, dy = (A.y - B.y) * 1.25 || ((a + b * 3) % 5 - 2) * 0.05, d2 = dx * dx + dy * dy + 0.01, d = Math.sqrt(d2), rr = gR(I[ids[a]]) + gR(I[ids[b]]) + 7;
      var f = 520 / d2 + (d < rr ? (rr - d) * 0.6 : 0);
      F[ids[a]].x += dx / d * f; F[ids[a]].y += dy / d * f; F[ids[b]].x -= dx / d * f; F[ids[b]].y -= dy / d * f;
    }
    GG.E.forEach(function (e) {
      var A = P[e.a], B = P[e.b], ia = I[e.a], ib = I[e.b];
      var L = ib.chip ? 17 : ia.n.kind === 'pill' ? 24 : /^[svbn]$/.test(ia.n.kind) ? 17 : 62;
      var dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy) + 0.01, f = (d - L) * 0.05;
      F[e.a].x += dx / d * f; F[e.a].y += dy / d * f; F[e.b].x -= dx / d * f; F[e.b].y -= dy / d * f;
    });
    ids.forEach(function (id) { if (id === pin) return; var f = F[id], m = Math.sqrt(f.x * f.x + f.y * f.y), lim = 5 * cool; if (m > lim) { f.x *= lim / m; f.y *= lim / m; } P[id].x = Math.max(GB.x0, Math.min(GB.x1, P[id].x + f.x)); P[id].y = Math.max(GB.y0, Math.min(GB.y1, P[id].y + f.y)); });
  }
  // 종이 가장자리까지 늘이기 (여백 거의 없게)
  if (iter > 50) {
    var xs = ids.map(function (id) { return P[id].x; }), ys = ids.map(function (id) { return P[id].y; }), mx = Math.min.apply(null, xs), Mx = Math.max.apply(null, xs), my = Math.min.apply(null, ys), My = Math.max.apply(null, ys);
    var pad = 9;
    ids.forEach(function (id) { P[id].x = GB.x0 + pad + (P[id].x - mx) / ((Mx - mx) || 1) * (GB.x1 - GB.x0 - 2 * pad - 20); P[id].y = GB.y0 + pad + (P[id].y - my) / ((My - my) || 1) * (GB.y1 - GB.y0 - 2 * pad); });
  }
  if (iter > 0) gSeparate(GG, iter > 50 ? 400 : 12, pin);
}
/* 글자 + 도형 테두리 상자 (점 기준 상대 mm). 상자끼리 GGAP 이상 띄움 (mine 2026-12-12) */
var GGAP = 2;
function gBox(I) {
  var r = gR(I), lab = GOPT.labels, w;
  if (I.chip) { var sz = 5.2 * GK * 0.8, rr = sz * 0.62; w = lab ? tw(I.chip[1], FS * 1.7) : 0; return { l: -rr, r: lab ? sz * 0.7 + w : rr, t: -rr, b: rr }; }
  var n = I.n, k = n.kind;
  if (k === 'fx') { w = tw(n.title, 4.2) / 2; return { l: -Math.max(r, w), r: Math.max(r, w), t: -r, b: r + 5.8 }; }
  if (k === 'merge') { w = tw(n.sub, GFS) / 2; return { l: -Math.max(r, w), r: Math.max(r, w), t: -r, b: r + 4.6 }; }
  if (k === 'term') return { l: -r * 1.5, r: r * 1.5, t: -r * 0.75, b: r * 0.75 };
  if (k === 'pill') { w = lab ? tw(fit(n.text, 46, GFS), GFS) : 0; return { l: -2.2, r: lab ? 2.8 + w : 2.2, t: -2.8, b: 2 }; }
  var h = r * 1.5; w = lab ? tw(fit(n.label + (k === 's' || k === 'v' ? ' = ' + (k === 's' ? Number(n.v).toLocaleString('en-US') : n.v) : ''), 40, GFS), GFS) : 0;
  return { l: -h / 2, r: lab ? h / 2 + 1 + w : h / 2, t: -Math.max(h / 2, 2.6), b: Math.max(h / 2, 1.6) };
}
function gSeparate(GG, iter, pin) {
  var ids = GG.ids, P = ST.GP, B = {};
  ids.forEach(function (id) { B[id] = gBox(GG.info[id]); });
  function clamp(id) { var b = B[id], p = P[id]; p.x = Math.max(GB.x0 - b.l, Math.min(GB.x1 - b.r, p.x)); p.y = Math.max(GB.y0 - b.t, Math.min(GB.y1 - b.b, p.y)); }
  ids.forEach(clamp);
  for (var it = 0; it < iter; it++) {
    var moved = 0;
    for (var a = 0; a < ids.length; a++) for (var c = a + 1; c < ids.length; c++) {
      var ia = ids[a], ic = ids[c], pa = P[ia], pc = P[ic], ba = B[ia], bc = B[ic];
      var ox = Math.min(pa.x + ba.r, pc.x + bc.r) - Math.max(pa.x + ba.l, pc.x + bc.l) + GGAP, oy = Math.min(pa.y + ba.b, pc.y + bc.b) - Math.max(pa.y + ba.t, pc.y + bc.t) + GGAP;
      if (ox <= 0 || oy <= 0) continue;
      moved++;
      var wa = ia === pin ? 0 : ic === pin ? 1 : 0.5, wc = 1 - wa;
      if (ox < oy * 1.6) { var sx = (pa.x + (ba.l + ba.r) / 2) < (pc.x + (bc.l + bc.r) / 2) ? -1 : 1, mx = Math.min(ox, 3) * 0.55; pa.x += sx * mx * wa; pc.x -= sx * mx * wc; }
      else { var sy = (pa.y + (ba.t + ba.b) / 2) < (pc.y + (bc.t + bc.b) / 2) ? -1 : 1, my = Math.min(oy, 3) * 0.55; pa.y += sy * my * wa; pc.y -= sy * my * wc; }
      clamp(ia); clamp(ic);
    }
    if (!moved) break;
  }
}
function gOverlaps(GG) {
  var ids = GG.ids, P = ST.GP, n = 0, B = {};
  ids.forEach(function (id) { B[id] = gBox(GG.info[id]); });
  for (var a = 0; a < ids.length; a++) for (var c = a + 1; c < ids.length; c++) {
    var pa = P[ids[a]], pc = P[ids[c]], ba = B[ids[a]], bc = B[ids[c]];
    if (Math.min(pa.x + ba.r, pc.x + bc.r) > Math.max(pa.x + ba.l, pc.x + bc.l) && Math.min(pa.y + ba.b, pc.y + bc.b) > Math.max(pa.y + ba.t, pc.y + bc.t)) n++;
  }
  return n;
}
function gShape(I, p, sel) {
  var o = '', r = gR(I), c = gc(I.chip ? I.g : I.n.g), sw = sel ? 0.9 : 0.4;
  if (I.chip) {
    var sz = 5.2 * GK * 0.8;
    o += "<circle cx='" + f2(p.x) + "' cy='" + f2(p.y) + "' r='" + f2(sz * 0.62) + "' fill='#fff' stroke='" + tint(c, sel ? 1 : 0.35) + "' stroke-width='0.25'/>" + ico(I.chip[0], p.x - sz / 2, p.y - sz / 2, sz, c);
    if (GOPT.labels) o += txt(p.x + sz * 0.7, p.y + 1.1, I.chip[1], FS * 1.7, { h: 1 });
    return o;
  }
  var n = I.n, k = n.kind;
  if (k === 'fx') {
    o += "<circle cx='" + f2(p.x) + "' cy='" + f2(p.y) + "' r='" + f2(r) + "' fill='" + tint(c, 0.18) + "' stroke='" + c + "' stroke-width='" + (sel ? 1 : 0.55) + "'/>";
    var isz = r * 0.62;
    o += ico(n.icon, p.x - isz / 2, p.y - r * 0.72, isz, c) + txt(p.x, p.y + r * 0.62, n.num, r * 0.72, { a: 'middle', w: 700, c: c });
    o += txt(p.x, p.y + r + 4.6, n.title, 4.2, { a: 'middle', w: 700, h: 1.2 });
  } else if (k === 'merge') {
    o += "<path d='M" + f2(p.x) + ' ' + f2(p.y - r) + ' L' + f2(p.x + r) + ' ' + f2(p.y) + ' L' + f2(p.x) + ' ' + f2(p.y + r) + ' L' + f2(p.x - r) + ' ' + f2(p.y) + " Z' fill='#fff' stroke='#111' stroke-width='" + (sel ? 1 : 0.6) + "'/>" + txt(p.x, p.y + 1.9, n.label, 5.2, { a: 'middle', w: 700 });
    o += txt(p.x, p.y + r + 3.6, n.sub, GFS, { a: 'middle', c: '#555', h: 0.9 });
  } else if (k === 'term') {
    o += "<rect x='" + f2(p.x - r * 1.5) + "' y='" + f2(p.y - r * 0.75) + "' width='" + f2(r * 3) + "' height='" + f2(r * 1.5) + "' rx='" + f2(r * 0.6) + "' fill='#fff' stroke='#111' stroke-width='" + (sel ? 1 : 0.6) + "'/>" + txt(p.x, p.y + 1.4, n.label, 3.8, { a: 'middle', w: 700 });
  } else if (k === 'pill') {
    o += txt(p.x, p.y + 1.45, '@', 4.4, { a: 'middle', w: 700, c: c });
    if (GOPT.labels) o += txt(p.x + 2.8, p.y + 1, fit(n.text, 46, GFS), GFS, { c: '#444', h: 0.9 });
  } else {
    var h = r * 1.5;
    o += "<rect x='" + f2(p.x - h / 2) + "' y='" + f2(p.y - h / 2) + "' width='" + f2(h) + "' height='" + f2(h) + "' fill='#fff' stroke='" + c + "' stroke-width='" + sw + "'/>";
    if (GOPT.labels) o += txt(p.x + h / 2 + 1, p.y + 1, fit(n.label + (k === 's' || k === 'v' ? ' = ' + (k === 's' ? Number(n.v).toLocaleString('en-US') : n.v) : ''), 40, GFS), GFS, { c: '#666', h: 0.9 });
  }
  return o;
}
function renderGraph(W, H, M) {
  if (!ST.GP) { ST.GP = {}; gRelax(520); save(); }
  gRelax(0);
  var GG = gGraph(), P = ST.GP, s = Math.min(W / BW, H / BH), o = "<g font-family=\"" + MM.FONT + "\" transform='scale(" + s.toFixed(5) + ")'>";
  GG.E.forEach(function (e) {
    var a = P[e.a], b = P[e.b]; if (!a || !b) return;
    var ia = GG.info[e.a], c = gc(ia.chip ? ia.g : ia.n.g), main = e.st === 's' || e.st === 'd' || e.st === 'o';
    o += "<line data-ga='" + e.a + "' data-gb='" + e.b + "' x1='" + f2(a.x) + "' y1='" + f2(a.y) + "' x2='" + f2(b.x) + "' y2='" + f2(b.y) + "' stroke='" + (main ? c : tint(c, e.st === 'c' ? 0.6 : 0.45)) + "' stroke-width='" + (main ? 0.5 : 0.25) + "'" + (e.st === 'd' ? " stroke-dasharray='1.6 1'" : e.st === 'o' ? " stroke-dasharray='0.3 1' stroke-linecap='round'" : '') + '/>';
    if (main && GOPT.labels && GG.info[e.b].n && GG.info[e.b].n.kind === 'fx') o += "<text data-ga='" + e.a + "' data-gb='" + e.b + "' x='" + f2((a.x + b.x) / 2) + "' y='" + f2((a.y + b.y) / 2 + 1) + "' font-size='" + f2(GFS) + "' text-anchor='middle' fill='" + c + "' font-weight='700' paint-order='stroke' stroke='#fff' stroke-width='0.9'>" + esc(e.ap) + '</text>';
  });
  GG.ids.slice().sort(function (a, b) { return gR(GG.info[a]) - gR(GG.info[b]); }).forEach(function (id) {
    var I = GG.info[id];
    o += "<g data-gn='" + id + "' data-n='" + I.real + "' style='cursor:move'>" + gShape(I, P[id], SEL && (SEL.n === id || SEL.g === id)) + '</g>';
  });
  o += txt(14, 293, '관계 그래프 · ○ 단계 (번호 · 아이콘, 연결 수만큼 큼) · ◇ 2D / 3D · 아이콘 = 단계 버튼 · @ = 레퍼런스 · 이론 · 법규 · 계산 · □ = 설정값 · 선 글자 = 자원 · 마우스 = 이웃만 진하게', FS, { c: '#555' });
  o += '</g>';
  return { pages: [o], f: FS * s, info: '그래프 점 ' + GG.ids.length + ' · 선 ' + GG.E.length + ' · 글자 상자 겹침 ' + gOverlaps(GG) + ' · 끌면 주변이 따라 풀림 · 위치는 보드와 따로 저장' };
}

/* ---------------- 편집 (mm-sheet onRender) ---------------- */
var API = null, VIEW = null, DRAG = null, RAF = 0, MODE = 'board', HIST = [], FUT = [];
/* 되돌리기: 바꾸기 직전 상태를 쌓음 (Ctrl+Z 되돌리기 · Ctrl+Y / Ctrl+Shift+Z 다시) */
function snap() { HIST.push(JSON.stringify(ST)); if (HIST.length > 100) HIST.shift(); FUT = []; }
function undo() { if (!HIST.length) return; FUT.push(JSON.stringify(ST)); ST = JSON.parse(HIST.pop()); SEL = null; save(); syncTitle(); rerender(); }
function redo() { if (!FUT.length) return; HIST.push(JSON.stringify(ST)); ST = JSON.parse(FUT.pop()); SEL = null; save(); syncTitle(); rerender(); }
function rerender() { if (RAF) return; RAF = requestAnimationFrame(function () { RAF = 0; API && API.rerender(); }); }
function toBoard(e) {
  var svg = VIEW && VIEW.svg; if (!svg) return { x: 0, y: 0 };
  var r = svg.getBoundingClientRect(), s = Math.min(VIEW.W / BW, VIEW.H / BH), k = r.width / VIEW.W;
  return { x: (e.clientX - r.left) / k / s, y: (e.clientY - r.top) / k / s };
}
function onRender(cur, stage, info) {
  var svg = stage.querySelector('.pg svg'); if (!svg) return;
  MODE = cur.key; VIEW = { svg: svg, W: info.W, H: info.H };
  svg.style.touchAction = 'none';
  svg.addEventListener('pointerdown', down);
  svg.addEventListener('dblclick', dbl);
  if (MODE === 'graph') {
    svg.addEventListener('pointerover', function (e) {
      var g = e.target.closest('[data-gn]'); if (!g || DRAG) return; var id = g.getAttribute('data-gn'), nb = { }; nb[id] = 1;
      svg.querySelectorAll('[data-ga]').forEach(function (l) { var on = l.getAttribute('data-ga') === id || l.getAttribute('data-gb') === id; if (on) { nb[l.getAttribute('data-ga')] = 1; nb[l.getAttribute('data-gb')] = 1; } l.style.opacity = on ? 1 : 0.08; });
      svg.querySelectorAll('[data-gn]').forEach(function (x) { x.style.opacity = nb[x.getAttribute('data-gn')] ? 1 : 0.15; });
    });
    svg.addEventListener('pointerout', function (e) { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('[data-gn]')) svg.querySelectorAll('[data-ga],[data-gn]').forEach(function (x) { x.style.opacity = ''; }); });
  }
}
function down(e) {
  var p = toBoard(e), pin = e.target.closest('[data-pin]'), g = e.target.closest('[data-n]'), w = e.target.closest('[data-w]');
  if (MODE === 'graph') {
    if (g) { var gid = g.getAttribute('data-gn'), gp = ST.GP[gid]; SEL = { n: g.getAttribute('data-n'), g: gid }; DRAG = { mode: 'gmove', id: gid, ox: p.x - gp.x, oy: p.y - gp.y }; e.preventDefault(); rerender(); }
    else { SEL = null; rerender(); }
    return;
  }
  if (pin) {
    var a = pin.getAttribute('data-pin').split('|');
    if (a[1] === 'o') { var q = pinPos(a[0], 'o', a[2]); DRAG = { mode: 'wire', id: a[0], key: a[2] }; TEMP = { x1: q.x, y1: q.y, x2: p.x, y2: p.y }; }
    else {
      var idx = -1; ST.W.forEach(function (x, i) { if (x.b === a[0] && x.bp === a[2]) idx = i; });
      if (idx >= 0) { snap(); var ow = ST.W.splice(idx, 1)[0], q2 = pinPos(ow.a, 'o', ow.ap); DRAG = { mode: 'wire', id: ow.a, key: ow.ap, st: ow.st }; TEMP = { x1: q2.x, y1: q2.y, x2: p.x, y2: p.y }; }
    }
    e.preventDefault(); rerender(); return;
  }
  if (g) { var id = g.getAttribute('data-n'), n = ST.N[id]; SEL = { n: id }; DRAG = { mode: 'move', id: id, ox: p.x - n.x, oy: p.y - n.y }; e.preventDefault(); rerender(); return; }
  if (w) { SEL = { w: +w.getAttribute('data-w') }; rerender(); return; }
  SEL = null; rerender();
}
function move(e) {
  if (!DRAG) return; var p = toBoard(e);
  if ((DRAG.mode === 'move' || DRAG.mode === 'gmove') && !DRAG.snapped) { snap(); DRAG.snapped = true; }
  if (DRAG.mode === 'move') { var n = ST.N[DRAG.id]; n.x = Math.round((p.x - DRAG.ox) * 2) / 2; n.y = Math.round((p.y - DRAG.oy) * 2) / 2; }
  else if (DRAG.mode === 'gmove') { ST.GP[DRAG.id] = { x: p.x - DRAG.ox, y: p.y - DRAG.oy }; gRelax(6, DRAG.id); }
  else if (TEMP) { TEMP.x2 = p.x; TEMP.y2 = p.y; }
  rerender();
}
function up(e) {
  if (!DRAG) return;
  if (DRAG.mode === 'wire') {
    var el = document.elementFromPoint(e.clientX, e.clientY), pin = el && el.closest && el.closest('[data-pin]');
    if (pin) { var a = pin.getAttribute('data-pin').split('|'); if (a[1] === 'i' && a[0] !== DRAG.id) { if (!DRAG.st) snap(); } if (a[1] === 'i' && a[0] !== DRAG.id) ST.W.push({ a: DRAG.id, ap: DRAG.key, b: a[0], bp: a[2], st: DRAG.st || 's' }); }
    TEMP = null;
  }
  DRAG = null; save(); rerender();
}
function key(e) {
  if (/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    var k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { undo(); e.preventDefault(); return; }
    if (k === 'y' || (k === 'z' && e.shiftKey)) { redo(); e.preventDefault(); return; }
  }
  if (!SEL) return;
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (MODE === 'graph' && SEL.g && SEL.g.indexOf('c:') === 0) return;   // 버튼 점은 단계 박스에서 고침
    snap();
    if (SEL.w != null) ST.W.splice(SEL.w, 1);
    else if (SEL.n) { var id = SEL.n; delete ST.N[id]; if (ST.GP) delete ST.GP[id]; ST.W = ST.W.filter(function (w) { return w.a !== id && w.b !== id; }); }
    SEL = null; save(); rerender(); e.preventDefault();
  } else if (SEL.w != null && /^[123]$/.test(e.key)) { snap(); ST.W[SEL.w].st = { 1: 's', 2: 'd', 3: 'o' }[e.key]; save(); rerender(); }
}
function fieldsOf(n) {
  if (n.kind === 'fx') return [['num', '번호'], ['title', '단계 이름'], ['chips', '버튼 (한 줄에 아이콘id|이름)'], ['ins', '입력 핀 글자 (쉼표)'], ['outs', '출력 핀 글자 (쉼표)'], ['g', '묶음 (A 대지·골격 · B 주거·외피 · C 저층·지하 · D 외부 · E 출력)']];
  if (n.kind === 'pill') return [['t', '종류 글자 (l 법규 · r 사례 · t 이론 · f 파일 · a 계산)'], ['text', '글'], ['g', '묶음 색 (A–E)']];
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
  box.style.left = Math.min(window.innerWidth - 300, e.clientX + 10) + 'px'; box.style.top = Math.min(window.innerHeight - 340, e.clientY + 10) + 'px'; box.hidden = false;
  box.onclick = function (ev) {
    var a = ev.target.getAttribute('data-a'); if (!a) return;
    if (a === 'ok') snap();
    if (a === 'ok') box.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k'), v = el.value;
      if (k === 'chips') n.chips = v.split('\n').filter(Boolean).map(function (l) { var p = l.split('|'); return p.length > 1 ? [p[0].trim(), p.slice(1).join('|').trim()] : ['help', p[0].trim()]; });
      else if (k === 'ins' || k === 'outs') n[k] = v.split(/[,\s]+/).filter(Boolean);
      else if (k === 'min' || k === 'max' || k === 'w' || (k === 'v' && (n.kind === 's' || n.kind === 'b'))) n[k] = +v;
      else if (k === 'g') n.g = GROUPS[v.trim().toUpperCase()] ? v.trim().toUpperCase() : n.g;
      else n[k] = v;
    });
    box.hidden = true; save(); rerender();
  };
  var first = box.querySelector('[data-k]'); if (first) first.focus();
}
function addNode(kind) {
  snap();
  var c = { x: 200 + Math.random() * 20, y: 140 + Math.random() * 20 }, id = kind + Date.now().toString(36);
  if (kind === 'note') ST.N[id] = { kind: 'note', text: '메모', w: 50, x: c.x, y: c.y };
  if (kind === 'pill') ST.N[id] = { kind: 'pill', g: 'E', t: 'r', text: '새 레퍼런스', x: c.x, y: c.y };
  if (kind === 's') ST.N[id] = { kind: 's', g: 'E', label: '새 값', v: 5, min: 0, max: 10, x: c.x, y: c.y };
  if (kind === 'v') ST.N[id] = { kind: 'v', g: 'E', label: '새 목록', v: 'A', x: c.x, y: c.y };
  SEL = { n: id }; save(); rerender();
}
function exportJSON() { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(ST, null, 1)], { type: 'application/json' })); a.download = 'process-board.json'; a.click(); }
function importJSON(file) { file.text().then(function (s) { var o = JSON.parse(s); if (o && o.N && o.W) { snap(); ST = o; ST.v = 2; save(); syncTitle(); rerender(); } }).catch(function (e) { alert('읽지 못함: ' + e.message); }); }
function reset(preset) {   // 기본 1 = 1차 손 배치 (그룹색) · 기본 2 = 자동 정리 (포스트잇 · 그룹색). 글 고친 것까지 처음으로 (Ctrl+Z로 되돌림)
  snap(); var gp = ST.GP; ST = build(preset); ST.GP = gp; SEL = null; save(); syncTitle(); rerender();
}
function tidy() { snap(); if (MODE === 'graph') { ST.GP = {}; gRelax(520); } else autoLayout(ST); save(); rerender(); }
function randomize() {   // 랜덤 배치: 보드 = 겹치지 않게 흩뿌림 · 그래프 = 무작위 시작점에서 다시 풀기
  snap();
  if (MODE === 'graph') { ST.GP = {}; gRelax(0, null, true); gRelax(520); save(); rerender(); return; }
  var placed = [], ids = Object.keys(ST.N).sort(function (a, b) { var za = size(ST.N[a]), zb = size(ST.N[b]); return zb.w * zb.h - za.w * za.h; });
  ids.forEach(function (id) {
    var n = ST.N[id], z = size(n), best = null;
    for (var t = 0; t < 80; t++) {
      var x = LEFT + Math.random() * (RIGHT - LEFT - z.w), y = TOP + Math.random() * (BOT - TOP - z.h), ok = placed.every(function (b) { return x + z.w + 2 < b[0] || b[2] + 2 < x || y + z.h + 2 < b[1] || b[3] + 2 < y; });
      best = [x, y]; if (ok) break;
    }
    n.x = Math.round(best[0] * 2) / 2; n.y = Math.round(best[1] * 2) / 2; placed.push([n.x, n.y, n.x + z.w, n.y + z.h]);
  });
  save(); rerender();
}
function syncTitle() { var el = document.getElementById('pb-title'); if (el) el.value = ST.title; }
var ST = load() || build(), SEL = null, TEMP = null;

var CSS = '#pb-ed{position:fixed;z-index:50;width:280px;background:#fff;border:1px solid #111;padding:10px;font:12px/1.4 Pretendard,"Noto Sans KR",system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.25)}' +
  '#pb-ed label{display:block;font-size:11px;color:#555;margin-top:6px}#pb-ed input,#pb-ed textarea{width:100%;font:inherit;border:1px solid #111;padding:4px;border-radius:0;box-sizing:border-box}' +
  '#pb-ed .row2{display:flex;gap:6px;margin-top:8px}#pb-ed button{flex:1;font:inherit;padding:6px;border:1px solid #111;background:#fff;cursor:pointer}#pb-ed button:first-child{background:#111;color:#fff}' +
  '.pbtools{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px}.pbtools button{width:100%}';

root.PROCESS_BOARD = {
  start: function () {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('keydown', key);
    API = MM.mount({
      title: '설계 프로세스 보드 0–8', sub: '그래스호퍼 · 미로보드 꼴 + 관계 그래프 · 연결 = 코드 기준 (PROCESS-IO.md)', filePrefix: 'process-board',
      controls: '<label>보드 제목</label><input id="pb-title" type="text">' +
        '<label>개체 추가 · 배치</label><div class="pbtools"><button type="button" data-pb="note">메모</button><button type="button" data-pb="pill">포스트잇</button>' +
        '<button type="button" data-pb="s">슬라이더</button><button type="button" data-pb="v">값 목록</button>' +
        '<button type="button" data-pb="tidy">자동 정리</button><button type="button" data-pb="rand">랜덤 배치</button>' +
        '<button type="button" data-pb="undo">되돌리기 Ctrl+Z</button><button type="button" data-pb="redo">다시 Ctrl+Y</button>' +
        '<button type="button" data-pb="save">배치 저장 (JSON)</button><button type="button" data-pb="load">불러오기</button></div><input id="pb-file" type="file" accept=".json" hidden>' +
        '<label>보드 기본값 (글까지 처음으로)</label><div class="pbtools"><button type="button" data-pb="p1">기본 1 · 손 배치 (색)</button><button type="button" data-pb="p2">기본 2 · 자동 정리 (색)</button></div>' +
        '<label>관계 그래프</label><label class="chk"><input type="checkbox" id="pb-gp" checked> 설정값 점 보이기</label><label class="chk"><input type="checkbox" id="pb-gl" checked> 작은 점 글자 · 선 글자</label><label class="chk"><input type="checkbox" id="pb-gc" checked> 단계 버튼 점 보이기</label>',
      note: '도면 고르기: 프로세스 보드 = 순서 · 입력 읽기용, 관계 그래프 = 누가 누구에게 영향을 주는지 (허브) 보기용. 같은 데이터라 한쪽에서 글을 고치면 둘 다 바뀐다. 배치는 따로. 브라우저에 자동 저장 (이 기기만) · 다른 곳은 JSON 저장 → 불러오기.',
      sheets: [
        { key: 'board', label: '프로세스 보드 (A3 가로)', kind: 'custom', get: function () { return { title: ST.title, render: renderBoard }; } },
        { key: 'graph', label: '관계 그래프 · 옵시디언 꼴 (A3 가로)', kind: 'custom', get: function () { GOPT.params = !!(document.getElementById('pb-gp') || {}).checked; GOPT.labels = !!(document.getElementById('pb-gl') || {}).checked; GOPT.chips = !!(document.getElementById('pb-gc') || {}).checked; return { title: ST.title.replace('데이터 흐름 보드', '관계 그래프'), render: renderGraph }; } }
      ],
      onRender: onRender,
      onReady: function (api) {
        API = api; syncTitle();
        document.getElementById('pb-title').addEventListener('focus', snap); document.getElementById('pb-title').addEventListener('input', function (e) { ST.title = e.target.value; save(); });
        document.querySelector('aside').addEventListener('click', function (e) {
          var b = e.target.closest('[data-pb]'); if (!b) return; var k = b.getAttribute('data-pb');
          if (k === 'save') exportJSON(); else if (k === 'load') document.getElementById('pb-file').click(); else if (k === 'p1') reset(1); else if (k === 'p2') reset(2); else if (k === 'tidy') tidy(); else if (k === 'rand') randomize(); else if (k === 'undo') undo(); else if (k === 'redo') redo(); else addNode(k);
        });
        document.getElementById('pb-file').addEventListener('change', function (e) { if (e.target.files[0]) importJSON(e.target.files[0]); });
      }
    });
  },
  state: function () { return ST; }, build: build, overlaps: overlaps, tidy: function () { autoLayout(ST); }
};
})(typeof window !== 'undefined' ? window : this);
