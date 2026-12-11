/* unitfill — 주호 채우기 엔진 (S7, LEDGER D-110 · D-123 · D-141). ⑦a: 조각 분해 · 역할별 실 배정(위상) · 구조선 · 다리·몸통 검사.
   입력은 core-planner가 링 좌표 (s, v)로 펼쳐서 넘긴다 (D-110 ②): s = 링 방향 길이(mm), v = 가로 선에서 잰 깊이 (0 = 가로, d = 중정).
   데이터: ../juho-unit-plan/engine.js (window.JUHO)의 PROGRAM (J12)만 읽는다. engine.js는 고치지 않는다 (D-123).
   값의 근거 (unitfill-spec.md §0): 아래 V 표에 값마다 src를 단다. obs·ai 값은 감점·보고에만 쓰고 hard로 쓰지 않는다.
   ⑦a decompose = '어느 방이 어느 조각에 가나' (위상). ⑦b partition = 칸막이 위치 (s, v)와 방 사각형 · 방마다 여유 치수 (D-150 · D-151, 보고 모드 K3).
   문·통로·신택스·가구 블록 배치는 ⑦c (D-145).
   브라우저: window.UNITFILL, node: module.exports. core-planner.html이 <script src>로 읽고, build.sh가 게시본 한 파일로 묶는다. */
(function (root) {
"use strict";
var VERSION = "2.7";   /* 2.7 D-332: 위계 1단 안방 ≥ 침실 + 1㎡ · LDK ≥ 안방 × 1.5를 칸막이 탐색 비용에 (hierPen, wt.hier, Q-150 ①) */ var VERSION_26 = "2.6";   /* 2.6 D-330: 모서리 칸 두 팔 좌표 비교 u.alt (B ①) */ var VERSION_25 = "2.5";   /* 2.5 D-329: 외벽 선분 입력 u.ext (모서리 칸 다리 좌표, s 방향 면도 외벽, 방 수는 예전 외벽 길이 · whatIf.extProg) · 있으면 합집합 슬랩 · 주방 창 없으면 한 줄 물러남 oneRow (상태가 나을 때만) */ var VERSION_24 = "2.4";   /* 2.4 D-325: 세 줄 함께 다듬기 비용에 구조선 (5.4m 넘음 + 선 위 트인 길이) · 2.3 D-324: doorCheap · doorCands 내보냄 */ var VERSION_22 = "2.2";   /* 2.2 D-319: 구조선 방 뒤 (트인 경계 피함) */ var VERSION_21 = "2.1";   /* 2.1 D-316: 구조선 격자 원점 u.org */ var VERSION_20 = "2.0";   /* 2.0 D-307: 방 수 표 progType · 위계 hierOf · 서재 */ var VERSION_19 = "1.9";   /* 1.8 D-285: 꺾임 거실 u.bend (둔각 모서리 두 팔 주호, 바깥 쐐기를 거실에 합침) */
/* (1.7.1) */   /* 1.7.1 D-273: stripDP 기억 키 정수화 · 방 비용표 (답 같음) */
/* 1.7 (D-241 S4c ④a): 주호마다 가로 면 v (u.e0, 기본 0)와 중정 면 v (u.e1, 기본 d). 가로 패턴 평행 이동 · 중정 깊이 δ로 띠 선을 벗어난 외벽도 외벽으로 봄 (창 · 빛 구역 · 외벽 두께 · 통행 격자). 값이 없으면 1.6과 같음 */
var E0 = 0, E1 = null, EXT = null; function setE(u, d) { E0 = u && u.e0 != null ? +u.e0 : 0; E1 = u && u.e1 != null ? +u.e1 : d; EXT = u && u.ext && u.ext.length && !V.whatIf.noExt ? u.ext : null; }
/* 2.5 D-329: 외벽 선분 (위젯이 넘김, {ax: "v"|"s", at, lo, hi, side}). 있으면 외벽 판정은 이것만 씀 (없으면 예전 E0 · E1 선). extIv = 그 면 [lo, hi] 중 외벽 구간들 */
function extIv(ax, at, lo, hi) { var out = []; if (!EXT) return out; EXT.forEach(function (e) { if (e.ax !== ax || Math.abs(e.at - at) > 30) return; var a = Math.max(lo, e.lo), b = Math.min(hi, e.hi); if (b - a > 5) out.push([a, b, e.side]); }); return out; }
function extFaces(x) { var o = []; [["v", x.v0, x.s0, x.s1, "v0"], ["v", x.v1, x.s0, x.s1, "v1"], ["s", x.s0, x.v0, x.v1, "s0"], ["s", x.s1, x.v0, x.v1, "s1"]].forEach(function (f) { extIv(f[0], f[1], f[2], f[3]).forEach(function (q) { o.push({ ax: f[0], at: f[1], k: f[4], lo: q[0], hi: q[1], side: q[2] }); }); }); return o; }
function runMax(L) { var g = {}; L.forEach(function (f) { var k = f.ax + Math.round(f.at); (g[k] = g[k] || []).push([f.lo, f.hi]); }); var tot = 0, mx = 0; Object.keys(g).forEach(function (k) { var A = g[k].sort(function (a, b) { return a[0] - b[0]; }), c = null; A.forEach(function (q) { tot += q[1] - q[0]; if (c && q[0] <= c[1] + 5) c[1] = Math.max(c[1], q[1]); else c = q.slice(); if (c[1] - c[0] > mx) mx = c[1] - c[0]; }); }); return { len: tot, run: mx }; }
function engine() { return (typeof root !== "undefined" && root.JUHO) || (typeof require === "function" ? require("../juho-unit-plan/engine.js") : null); }
function status() { var J = engine(); return { version: VERSION, juho: J ? J.VERSION : null, ready: !!J }; }

/* 값과 근거. 길이 mm */
var V = {
  bodyMin:   { v: 2700, src: "mine D-142 (값 = J16 침실 폭 하한, obs D-139). 2.7–3.15m는 감점 body_liv (D-147)" },
  legEntry:  { v: 1500, src: "obs D-131 (현관만)" },
  legBath:   { v: 4500, src: "obs D-131 (현관 + 욕실)" },
  legW:      { v: 2700, src: "obs J16 침실 하한 (D-141 ②, 감점 보고)" },
  span:      { v: 5400, src: "D-128 (법 14조의2 슬래브 210 + 2차 출처 l/28, 감점)" },
  bay:       { living: 3150, master: 3000, bed: 2700, src: "obs J16 하한 (D-139)" },
  minA:      { bed: 7.0, master: 11.6, living: { 45: 8.6, 60: 9.7, 85: 11.7, 100: 11.7 }, kitchen: { 45: 13.1, 60: 14.7, 85: 15.9, 100: 15.9 }, bath: 3.2, entry: 1.7, src: "obs D-130 (사례 최소, ㎡ 전용). 부부욕실·드레스룸·알파룸은 근거 없음 → 0" },
  fullDepth: { v: 0.7, src: "ai (몸통 판정: 깊이 ≥ 0.7d, D-142 구현과 같음)" },
  rect:      { v: 0.97, src: "ai (직사각형 판정: 면적 ÷ 상자 면적, 표시만)" },
  orth:      { v: 50, src: "ai (직교 판정 허용 오차 mm: 모든 변이 s 또는 v 방향)" },
  /* ⑦b (D-150 · D-151) */
  box:       { master: [3000, 3350], bed: [1600, 2940], bath1: [1450, 1500], bath2: [700, 1050], shower: [900, 1600],
               src: "D-149 가구 + 사용 공간 (K1). 안방 = 퀸 1.5 + 협탁 0.45×2 + 옆 0.6 (한쪽, D-150 ⑤) × 길이 2.0 + 발치 1.35 · 침실 = 싱글 1.0 + 0.6 × 2.0 + 0.94 · 욕실1 = 욕조 1.5 × (욕조 0.75 + 변기 0.70) · 욕실2 = (세면대 0.6 + 변기 0.45) × 0.70. 90° 회전 허용. 욕실 사용 공간은 D-149에 없음 → 몸체만 (ai-draft 조합) · shower = 샤워 욕실 (D-158 ③ 가정 실험만, 위젯에서는 안 씀): 샤워 0.9 (juho) × (샤워 0.9 + 변기 0.70)" },
  minA2:     { bath_en: 2.8, dress: 2.0, alpha: 5.0, alphaW: 2000, src: "juho MIN_AREA · FURN (ai-draft, G8 관행): 부부욕실 · 드레스룸 · 알파룸은 D-130에 값 없음 → 감점만" },
  bayMax:    { living: 4500, master: 3900, bed: 3500, src: "obs J16 상한 (D-139), 감점" },
  rowObs:    { front: [2950, 3300], rear: [2450, 3050], src: "obs 판상 치수 인쇄 H 4평면 줄 깊이 (44a · 59-2 · 84A · 82, 중심선 추정), 감점 · 사례 전체 깊이 7.3–7.8m라 우리 d 10m에서는 거의 늘 밖" },
  kitDepth:  { v: 3070, src: "D-149 조합 (ai): 조리대 0.7 + 조리대–의자 1.07 + 의자 0.25 + 식탁 0.8 + 의자 0.25, 감점만 (주방 가구는 hard 아님)" },
  kitExt:    { v: 2400, src: "critic J2 주방 외벽 2.4m → D-156 (mine)부터 감점: 모자라면 배기설비 (주택건설기준 44조 ①). 남의 반 교수님 지침이라 절대 기준 아님 (mine)" },
  entryBox:  { reach: 1500, side: 1500, src: "D-156 현관 먼저 고정: 문에서 안쪽 1.5m (D-131 obs) × 문 따라 1.5m (문 1.0 + 양옆 150 = 1.3 이상, ai 반올림)" },
  winMin:    { v: 600, src: "juho WIN_MIN (ai-draft, G9 관행). 창이 있어야 한다는 것은 L1 (law), 길이 0.6은 관행" },
  ldkMin:    { 45: 22, 60: 24, 85: 28, 100: 28, src: "D-176 D (mine 추천안): LDK (TV 거실 + 주방/식당) 전용 하한 = 사례 거실 + 주방 하한 합 (G6, n 5: 45 8.6 + 13.1 · 60 9.7 + 14.7 · 85 11.7 + 15.9). 미달 = 감점 (wt.ldk/㎡), 침실을 줄이거나 앞방으로 (침실 하한 밑으로는 안 감)" },
  extMin:    { v: 1200, src: "D-171 ③ (mine): ⑦b 외벽 hard = 창이 들어가는 길이 = 창 최소 0.6 + 기둥 0.3 × 2 (⑦c 창 규칙과 같음). 거실 · 안방 · 침실. 한 면에서 이어진 길이로 잼 (창 하나가 들어가야 함, ai)" },
  alphaUse:  { ext: 1200, src: "D-171 ② (mine): 알파룸 = 놓인 자리로. 외벽 1.2m 이상 (창이 들어감) = 소침실 (서재), 법정 거실 · 침실 수에는 안 셈. 없으면 팬트리 (수납), 비거실" },
  store:     { v: 600, src: "D-151 K4 · K5 (장 깊이 0.6, D-149)" },
  doorHalf:  { v: 650, src: "mine door_fit (현관문 1,000 + 양옆 150) ÷ 2" },
  entryLen:  { v: 1500, src: "obs D-131 (현관 줄 1.5m)" },
  bathLen:   { v: 3000, src: "obs D-131 (욕실 줄 3.0m = 4.5 − 1.5)" },
  wall:      { ext: 315, party: 75, nonlb: 50, src: "core-planner netT 기본 (D-103 · D-121): 외벽 안쪽 면 = 구조 150/2 + 단열 220 + 마감 20 · 경계벽 150/2 · 칸막이 100/2. 코어 벽도 경계벽 값으로 (보수, ai)" },
  step:      { coarse: 100, fine: 50, src: "D-150 ⑦ 10cm → 5cm (L6 안목 5cm)" },
  whatIf:    { src: "시험용 가정 (s7b.js WHATIF). 위젯에서는 비어 있음" },
  hall:      { w: 1200, max: 1500, share: 0.5, src: "mine D-154 ②: 사례 가운데 줄 깊이 1.2 (82) – 1.5m (59-2 · 84A), obs n 3. share = 방 수 셈에서 뼈대 면적 = 1.2 × 주호 길이 × 0.5 (ai 추정)" },
  doorIn:    { room: 900, bath: 800, open: 1000, src: "open (D-176 Q-60 ②, mine): 허브 (현관 · 복도 · 거실 · 주방)끼리 트인 연결 = 안목 0.9m = 중심선 1.0m (칸막이 100). juho DOOR_W 방 0.9 · 욕실·드레스 0.8 (ai-draft, D-132 관행). 뼈대에 닿는 길이 하한" },
  progArea:  { rows: [ { from: 0, master: 0, bed: 2, bath: 1, dress: 0, alpha: 0 }, { from: 52e6, master: 1, bed: 2, bath: 2, dress: 0, alpha: 0 }, { from: 82e6, master: 1, bed: 2, bath: 2, dress: 1, alpha: 0 }, { from: 95e6, master: 1, bed: 2, bath: 2, dress: 1, alpha: 1 } ],
               src: "D-153 · obs (Drive 평면 34, juho-img.digest §2·§3): 전용 < 52㎡ 침실 2 · 욕실 1 (44a·45·45타입) · 52㎡부터 안방 + 침실 2 · 욕실 2 (52a·b, 59…) · 82㎡부터 드레스룸 · 95㎡부터 알파룸 (97a·100·C2–C8). 40–44㎡는 사례 없음. 외벽 길이 (창이 필요한 방 폭 하한 합)·면적이 모자라면 침실을 줄임 (안방은 남김)" },
  shower:    { 45: 1, src: "mine D-160 ①: 45형 욕실 = 샤워 (상자 0.9 × 1.6). 주택건설기준 등에 관한 규정에 욕조 조문 없음 (raw/web G8 · G12 스냅샷, 미러 검색, law.go.kr 원문 미대조)" },
  legLdk:    { v: 4500, src: "D-182 B (ai-draft): 전 깊이 다리가 이보다 좁은 L자 주호는 LDK 축이 안 들어감 (P3 측정, 다리 3.2–3.9m). 위젯 leg_ldk 감점 · ldk.narrow" },
  progType:  { 45: { master: 0, bed: 1, open: 1, bath: 1, dress: 0, alpha: 0 }, 60: { master: 1, bed: 1, bath: 2, bathMin: 1, dress: 0, alpha: 0 }, 85: { master: 1, bed: 2, bath: 2, dress: 0, alpha: 0 }, 100: { master: 1, bed: 2, bath: 2, dress: 1, alpha: 1 },
               src: "D-307 ③ (mine 2026-12-01): 침실 수 (안방 포함) 45 = 1 + 앞방 · 욕실 1 / 60 = 2 · 욕실 1 (면적 남으면 2) / 85 = 3 · 2 / 100 = 3 · 2 + 드레스 · 서재. 우리 발코니는 확장 없는 노대라 국내 59㎡ 3룸을 그대로 쓰지 않음 (Q-133). 예전 면적 표 = whatIf.progArea" },
  hier:      { ldkK: 1.5, masterD: 1.0, src: "D-307 ① (mine): 1단 LDK ≥ 안방 × 1.5 · 안방 ≥ 다른 침실 + 1㎡ · 침실 > 현관, 2단 거실 단독 ≥ 안방. ② 45형 앞방은 거실 쪽. 면적 = 칸막이 칸 (방 조각 합). 1단 미달이면 fit → below (끄기 whatIf.noHier)" },
  bedMin:    { 60: 2, 85: 3, 100: 3, src: "mine D-158 ①: 들어감 = hard 통과 + 침실 (안방 포함) 하한. 45형은 하한 없음" },
  openRoom:  { w: 1700, minA: 4.7, max: 1, wHi: 2700, frontStore: true, src: "frontStore (mine D-162 ②): 앞방 옆 앞 줄 수납 칸 허용. wHi (D-160 ③, ai-draft): 앞방 폭이 2.7m (J16 침실 폭 하한)를 넘으면 m당 감점 → 남는 폭은 거실 (4.5m까지 감점 없음) → 수납이 받음 (K5). D-158 ② 미닫이로 거실과 트인 앞방 (obs 45a/b · C4 가변형벽체). 법 L3 (피난방화규칙 17조: 미닫이로 나뉜 두 방 = 한 방) → 제 창 없이 거실 창을 나눠 씀 (ext 검사 없음) · J16 침실 폭 2.7 대신 침대 상자 (싱글 1.6 + 칸막이 0.05×2 = 1.7m) · 접근은 거실로만 · 앞 줄 거실 바로 옆 · 거실 제 폭 3.15 하한은 그대로 · 면적 하한 = 침대 상자 1.6 × 2.94 (D-130 7.0㎡는 닫힌 방 값, ai) · 한 주호에 하나 (사례 1)" },
  /* ⑦c (D-169) */
  hab:       { kinds: ["living", "kitchen", "master", "bed", "alpha"], src: "law 건축법 2조 ① 6호 '거실' = 거주·집무·작업·집회·오락 등에 쓰는 방 (원문 2026-11-24) → 법정 거실 = 사람이 머무는 방 전체 (mine D-169). TV 거실 (kind living)과 다름. 주방은 조문에 없음 → 트인 주방은 TV 거실 빛 구역에 넣음 (D-169, 원문 해석례 미확인)" },
  door:      { w: { bed: 900, master: 900, alpha: 900, bath: 800, bath_en: 800, dress: 800, store: 800 }, pier: 300, jamb: 100, front: 900, src: "juho DOOR_W · PIER 0.3 · JAMB 0.1 (ai-draft, D-132 관행). front = 문 앞 0.9m 예약 (D-169 ③, ai)" },
  win:       { kind: { living: [0.85, 0, 2200], kitchen: [0.5, 1000, 2100], bed: [0.6, 900, 2200], master: [0.6, 900, 2200], alpha: [0.6, 900, 2200], bath: [0.4, 1500, 2100], bath_en: [0.4, 1500, 2100] }, pier: 300, open: 0.5, rail: 1100,
               src: "juho WIN [폭 비율, 창턱 mm, 창 머리 mm] · WIN_MIN 0.6 · PIER 0.3 (ai-draft, D-133). open = 여닫는 부분 비율 (미닫이 창 반, ai) → L2. rail = L5 창대 1.1m (주택건설기준 18조 ③, law)" },
  light:     { l1: 0.1, l2: 0.05, src: "law L1 채광 창 ≥ 거실 바닥 1/10 · L2 환기 ≥ 1/20 (피난방화규칙 17조). 미달 = 채우기 실패 (D-133). 검사 단위 = 빛 구역 (D-169, ai): 트였거나 미닫이로 나뉜 방은 한 구역 (17조 ③). L2에서 주방 바닥은 뺌 (배기설비 44조, ai)" },
  syn:       { ra: { hall: [0.09, 0.14], living: [0.14, 0.44], kitchen: [0.20, 0.40], bed: [0.20, 0.60], master: [0.20, 0.60], bath: [0.29, 0.60], bath_en: [0.29, 0.60], entry: [0.29, 0.53] }, segr: ["store", "dress", "bath_en"], w: 5,
               src: "D-138 사례 그래프 5개 RA 범위 (obs, ai-draft 판독) · 유전형: 가장 통합 = 복도 (없으면 거실·주방), 가장 분리 = 수납·드레스룸·부부욕실 중 하나. 감점만 (보고, 칸막이 탐색은 안 바꿈). w = RA 0.1 벗어남당 0.5 (ai)" },
  doorAlt:   { edge: 725, step: 300, min: 600, gain: 500, legLo: 3600, legHi: 6000, legPen: 2500, src: "D-321 (Q-129 · Q-130, ai-draft): edge = door_fit 경계벽 접점 725 (mine D-119) · 후보 간격 0.3m · 0.6m 넘게 옮긴 후보만 · 싼 평가가 0.5m 넘게 나을 때만 칸막이 · 다리 3.6–6.0m 끝 현관 벌점 2.5m (Q-130 ③ 식, 측정 전)" },
  pd:        { len: 600, dep: 300, src: "D-140 위치 (욕실 옆 5/5 · 현관 홈 3/3, obs n 3) · 크기는 표시만 (ai-draft 0.6 × 0.3m, 근거 없음)" },
  sliver:    { v: 1000, src: "ai: 줄과 겹치는 깊이가 1.0m 미만인 조각은 방에 넣지 않고 자투리로 감점 (K5 ④)" },
  boxDoor:   { on: false, v: 900, w: 0.05, src: "D-189 Q1 — 기본 끔: 켜면 안방 겹침 11 → 14 · 침실 5개가 앞방으로 (⑦b는 문 위치를 모름, 측정). (mine 추천안): 안방 상자 (퀸 + 협탁 + 옆 0.6 × 발치 1.35)에 문 열림 0.9m가 폭 또는 깊이로 더 들어감, 모자란 mm × w 감점 (ai-draft). 가구 측정 (D-188) 안방 겹침 11 = 폭 3.1m" },
  enBox:     { len: 1950, dep: 1300, w: 0.05, src: "D-188 Q2 (mine 추천안): 부부욕실 기구 상자 = 샤워 0.9 + 변기 0.45 + 세면대 0.6 (D-149 juho 값) × 변기 깊이 0.7 + 앞 0.6 (ai-draft). 모자란 mm × w 감점 (wt.hard 0.1의 절반, ai)" },
  kitBox:    { len: 1800, dep: 1740, w: 10, src: "D-187 ② (mine 추천안): 주방 조각 하나에 조리대 최소 1.8m (FURN.counter.min, ai) × 깊이 0.7 + 작업 통로 1.04 (D-149). 모자란 m당 감점 w (ai-draft). 가구 측정 (D-185) 조리대 못 놓음 9 · 통로 막힘 = 얇은 LDK 가운데 줄" },
  ldkSpill:  { max: 3600, src: "D-180 Q2 (mine 추천안): 주방/식당이 거실 폭을 넘어 옆 칸으로 꺾여 나가는 길이 상한 = 한 모듈 3.6m (ai). 거실 뒤 몫은 hard로 덮고, 넘친 길이는 wt.spill 감점" },
  lvW:       { v: 3600, from: 60, src: "D-180 Q4 (mine 추천안): 60형 이상 TV 거실 폭 목표 3.6m (3,600 모듈 한 칸, ai-draft). 미달 m당 wt.lvW 감점. 하한 3.15m (J16)는 hard 그대로" },
  seqCase:   { src: "D-180 Q1 (mine 추천안): L자 주호에서 거실을 줄 끝 (전 깊이 다리 쪽)에 두는 순서도 풀어 봄. 사례 순서 규칙 (안방 = 현관 반대쪽 끝 9/9 · 거실 = 안방 바로 옆 9/9 · 현관 칸 앞 줄 = 침실 10/10)을 어기면 규칙마다 wt.seq 감점 (hard → 감점으로 내림)" },
  wt:        { residue: 1, hall: 0.2, hard: 0.1, area: 1, over: 1, row: 0.2, kit: 0.3, grow: 0.1, store: 0.05, span: 0.5, span2: 20, hier: 5, ldk: 1, spill: 0.5, lvW: 2, seq: 2, lbOpen: 0.5,
               src: "ai 가중치 (⑦b 보고 모드에서 1등을 고르는 데만 씀): hard 1mm당 0.1 · 면적 ㎡당 1 · J16 상한 넘음 m당 1 · 줄 깊이 사례 밖 m당 0.2 · 주방 깊이 m당 0.3 · 범위 없는 방 늘림 m당 0.1 · 수납 m당 0.05 · 구조선 5.4m 넘음 m당 0.5" }
};

/* ---------- 기하: (s, v) 다각형 ---------- */
function area(P) { var a = 0; for (var i = 0; i < P.length; i++) { var p = P[i], q = P[(i + 1) % P.length]; a += p.s * q.v - q.s * p.v; } return Math.abs(a) / 2; }
function box(P) { var b = { s0: 1e18, s1: -1e18, v0: 1e18, v1: -1e18 }; P.forEach(function (p) { b.s0 = Math.min(b.s0, p.s); b.s1 = Math.max(b.s1, p.s); b.v0 = Math.min(b.v0, p.v); b.v1 = Math.max(b.v1, p.v); }); return b; }
/* 링 이음매(s = 0)를 넘는 다각형은 기준 s 근처로 펼친다 */
function unwrap(P, ref, L) { return P.map(function (p) { var s = p.s; if (L) { while (s - ref > L / 2) s -= L; while (ref - s > L / 2) s += L; } return { s: s, v: p.v }; }); }

/* 조각 하나: 역할 · 상자 · 직사각형 여부 */
function partInfo(P, role) {
  var b = box(P), A = area(P), BA = (b.s1 - b.s0) * (b.v1 - b.v0);
  var orth = P.every(function (p, i) { var q = P[(i + 1) % P.length]; return Math.abs(q.s - p.s) < V.orth.v || Math.abs(q.v - p.v) < V.orth.v; });
  return { role: role, s0: b.s0, s1: b.s1, v0: b.v0, v1: b.v1, w: b.s1 - b.s0, dep: b.v1 - b.v0, area: A, rect: BA > 0 && A / BA >= V.rect.v, orth: orth, n: P.length };
}

/* 현관에서 다리 안쪽으로 재는 길이 (D-141 ②): 현관에 가장 가까운 상자 변의 반대 방향 길이 */
function legReach(p, door) {
  var dd = [["s0", Math.abs(door.s - p.s0), p.w, p.dep], ["s1", Math.abs(door.s - p.s1), p.w, p.dep], ["v0", Math.abs(door.v - p.v0), p.dep, p.w], ["v1", Math.abs(door.v - p.v1), p.dep, p.w]];
  dd.sort(function (a, b) { return a[1] - b[1]; });
  return { from: dd[0][0], len: dd[0][2], width: dd[0][3], gap: dd[0][1] };
}

/* 구조선 (G4 · D-128 · D-141 ⑤): 몸통 [s0, s1] 안에 링 s 기준 반 모듈 격자선 중 최소 개수로 골라 칸 ≤ span.
   같은 수면 3.6m 모듈선이 많은 쪽, 그다음 가장 큰 칸이 작은 쪽. 칸 폭이 bay 하한(2.7m)보다 작아지는 선은 쓰지 않는다 */
function structLines(s0, s1, mod, L, org) {
  var hm = mod / 2, span = V.span.v, minBay = V.bay.bed, cand = [], o = org ? ((org % mod) + mod) % mod : 0; /* 2.1 D-316: 격자 원점 org (둔각 직각 벽 P, 없으면 링 s 0) */
  for (var g = Math.ceil((s0 + minBay - o) / hm) * hm + o; g <= s1 - minBay + 1; g += hm) cand.push(g);
  var pts = [s0].concat(cand).concat([s1]), n = pts.length, best = [];
  /* 최단 경로: 노드 = 점, 간선 = 칸 ≤ span. 비용 = (선 수, 반 모듈 선 수, 최대 칸) 사전순 */
  var cost = new Array(n), prev = new Array(n);
  var better = function (a, b) { if (!b) return true; for (var k = 0; k < 3; k++) { if (a[k] !== b[k]) return a[k] < b[k]; } return false; };
  cost[0] = [0, 0, 0];
  for (var i = 1; i < n; i++) for (var j = 0; j < i; j++) {
    if (!cost[j] || pts[i] - pts[j] > span + 1 || pts[i] - pts[j] < minBay - 1) continue;
    var isLine = i < n - 1, onMod = isLine && Math.abs((((pts[i] - o) % mod) + mod) % mod) < 1;
    var c = [cost[j][0] + (isLine ? 1 : 0), cost[j][1] + (isLine && !onMod ? 1 : 0), Math.max(cost[j][2], pts[i] - pts[j])];
    if (better(c, cost[i])) { cost[i] = c; prev[i] = j; }
  }
  var spans = [];
  if (cost[n - 1]) { var k = n - 1; while (k > 0) { var j2 = prev[k]; if (k < n - 1) best.unshift(pts[k]); spans.unshift(pts[k] - pts[j2]); k = j2; } }
  else { /* 5.4m 안으로 못 나눔: 3.6m 모듈선만으로 나누고 넘는 칸을 보고 */
    var last = s0; cand.filter(function (x) { return Math.abs((((x - o) % mod) + mod) % mod) < 1; }).forEach(function (x) { best.push(x); spans.push(x - last); last = x; }); spans.push(s1 - last);
  }
  var over = spans.filter(function (x) { return x > span + 1; });
  return { lines: best, spans: spans, over: over.length, ok: !over.length };
}

/* ---------- 실 프로그램 (J12 PROGRAM) ---------- */
function programOf(type) {
  var J = engine(), P = V.whatIf.program && V.whatIf.program[type] ? V.whatIf.program[type] : J && J.PROGRAM ? J.PROGRAM[type] : null;
  if (!P) return null;
  var beds = (P.bed || 0) - (P.master || 0);
  return { master: P.master || 0, bed: Math.max(0, beds), bath: P.bath || 0, dress: P.dress || 0, alpha: P.alpha || 0 };
}

/* 주호 하나 분해 + 배정 (D-124 역할 규칙, 위상만).
   u = {key, type, kind, parts:[[{s,v}]], roles:[], door:{s,v}, balc:'street'|'court'|'step'|null}, ctx = {d, module, L} */
function decompose(u, ctx) {
  var d = ctx.d, mod = ctx.module || 3600, out = { key: u.key, type: u.type, kind: u.kind, status: "assigned", reasons: [], checks: [], rooms: [], parts: [], struct: [] };
  var fail = function (why) { out.status = "fail"; out.reasons.push(why); };
  var norule = function (why) { if (out.status !== "fail") out.status = "norule"; out.reasons.push(why); };
  var chk = function (id, ok, val, need, src, kind) { out.checks.push({ id: id, ok: ok, val: Math.round(val), need: need, src: src, kind: kind || "score" }); };
  if (!u.parts || !u.parts.length) { fail("조각 없음"); return out; }
  if (!u.roles || u.roles.length !== u.parts.length) { fail("역할 이름표 없음 (조각 수와 다름)"); return out; }
  var ref = u.door ? u.door.s : u.parts[0][0].s;
  var door = u.door ? { s: ref, v: u.door.v } : null;
  out.parts = u.parts.map(function (P, k) { return partInfo(unwrap(P, ref, ctx.L), u.roles[k]); });
  var bodies = out.parts.filter(function (p) { return p.role === "body"; }), legs = out.parts.filter(function (p) { return p.role === "leg"; });
  if (u.kind === "cn" || out.parts.some(function (p) { return p.role === "corner"; })) norule("모서리 칸 (모서리 모듈 ⑪ 전, D-116)");
  if (out.parts.some(function (p) { return !p.orth; })) norule("사선 변이 있는 조각 (쐐기, ⑪ 전)");
  if (out.status !== "assigned") return out;
  if (!bodies.length) { var big = out.parts.slice().sort(function (a, b) { return b.area - a.area; })[0]; big.role = "body"; bodies = [big]; legs = out.parts.filter(function (p) { return p !== big; });
    out.reasons.push("몸통 조각 없음 (코어 안쪽 띠만): 가장 큰 조각을 몸통으로 봄 (ai-draft)"); }

  /* 몸통: 전 깊이 몸통이 있으면 그것, 없으면 (안쪽 주호, D-141 ③) 반 깊이 조각 */
  var full = bodies.filter(function (p) { return p.dep >= V.fullDepth.v * d; });
  var body = (full.length ? full : bodies).slice().sort(function (a, b) { return b.area - a.area; })[0];
  var twoRow = body.dep >= V.fullDepth.v * d;
  chk("body_w", body.w >= V.bodyMin.v - 1, body.w, V.bodyMin.v, V.bodyMin.src, "info");
  if (!full.length) out.reasons.push("전 깊이 몸통 없음: 반 깊이 조각을 몸통으로 봄 (D-141 ③, ai-draft)");

  /* 다리 = 현관이 닿는 비몸통 조각 (D-141 ②) */
  var leg = null, reach = null;
  if (door && legs.length) { legs.forEach(function (p) { var r = legReach(p, door); if (!reach || r.gap < reach.gap) { reach = r; leg = p; } }); }
  if (leg) {
    chk("leg_len", reach.len >= V.legEntry.v - 1, reach.len, V.legEntry.v, V.legEntry.src);
    chk("leg_w", reach.width >= V.legW.v - 1, reach.width, V.legW.v, V.legW.src);
  } else out.reasons.push("다리 없음: 현관은 몸통에 (ai-draft)");
  var bathInLeg = !!(leg && reach.len >= V.legBath.v - 1);

  /* 앞 줄 = 발코니 면 (G2 · D-125). 몸통이 한 줄이면 앞 줄 하나 */
  var front = u.balc === "court" ? "court" : "street";
  if (u.balc !== "street" && u.balc !== "court") out.reasons.push("발코니 면 미정: 가로 쪽을 앞으로 봄");
  var P = programOf(u.type);
  if (!P) { fail("타입 " + u.type + " 실 프로그램 없음 (J12)"); return out; }
  /* 필요조건 (근거 있는 것만으로 실패 판정): ① 방 면적 하한 합 ≤ 전용 (D-130) ② 거실 폭 ≤ 몸통 앞 줄 (J16). 칸막이 위치는 ⑦b */
  var t = u.type, MA = V.minA, need = { living: MA.living[t] || MA.living[85], kitchen: MA.kitchen[t] || MA.kitchen[85], entry: MA.entry, bath: MA.bath, master: MA.master, bed: MA.bed, bath_en: 0, dress: 0, alpha: 0 };
  var sumNeed = need.living + need.kitchen + need.entry + need.bath * (P.bath > 0 ? 1 : 0) + need.master * P.master + need.bed * P.bed;
  var net = (u.net || 0) / 1e6, ratio = u.area ? u.net / u.area : 0.9;
  chk("area_sum", sumNeed <= net + 0.05, sumNeed * 1e6, Math.round(net * 1e6), MA.src, "info");
  if (sumNeed > net + 0.05) fail("방 면적 하한 합 " + sumNeed.toFixed(1) + "㎡ > 전용 " + net.toFixed(1) + "㎡ (D-130)");
  if (body.w + 1 < V.bay.living) fail("몸통 앞 줄 " + Math.round(body.w) + " < 거실 폭 하한 " + V.bay.living + " (J16)");
  if (out.status !== "assigned") return out;
  /* 배정: 조각마다 남은 면적(전용 근사 = 조각 면적 × 주호 전용/중심선 비)과 몸통 줄 폭을 함께 센다 */
  out.parts.forEach(function (p) { p.rem = p.area * ratio / 1e6; });
  var room = function (name, kind, part, row, why) { part.rem -= need[kind] || 0; out.rooms.push({ name: name, kind: kind, part: out.parts.indexOf(part), role: part.role, row: row, why: why }); };
  var frontW = body.w, rearW = twoRow ? body.w : 0;
  /* 거실 앞 줄, 주방 거실 바로 뒤 반대편 외벽까지 (D-124 a·b, J2 주방 외벽) */
  room("거실", "living", body, "front", "D-124 a"); frontW -= V.bay.living;
  if (twoRow) { room("주방/식당", "kitchen", body, "rear", "D-124 b"); rearW -= V.bay.living; }
  else room("주방/식당", "kitchen", body, "front", "한 줄 몸통: 거실과 같은 칸 (ai-draft)");
  /* 현관 · 욕실 (D-124 d·g, D-131) */
  room("현관", "entry", leg || body, leg ? "leg" : "rear", leg ? "D-124 d" : "다리 없음");
  var baths = P.bath;
  if (baths > 0) { if (bathInLeg) room("욕실", "bath", leg, "leg", "다리 ≥ 4.5m (D-131)"); else room("욕실", "bath", body, twoRow ? "rear" : "front", leg ? "다리 < 4.5m → 바로 옆 칸 (D-131)" : "다리 없음"); baths--; }
  /* 침실: 앞 줄 남은 칸 → 뒤 줄 남은 칸 → 남은 면적이 하한 이상이고 짧은 변 ≥ 침실 폭인 조각 (D-124 h). 안방 먼저 */
  var place = function (name, kind, w) {
    if (frontW + 1 >= w) { frontW -= w; room(name, kind, body, "front", "앞 줄 (D-124 h)"); return; }
    if (rearW + 1 >= w) { rearW -= w; room(name, kind, body, "rear", "뒤 줄 (D-124 h)"); return; }
    var c = out.parts.filter(function (p) { return Math.min(p.w, p.dep) + 1 >= w && p.rem + 0.05 >= need[kind]; }).sort(function (a, b) { return b.rem - a.rem; })[0];
    if (c) { room(name, kind, c, c.role === "leg" ? "leg" : "rear", "남은 면적 (칸 나누기는 ⑦b에서 확인)"); return; }
    var any = out.parts.slice().sort(function (a, b) { return b.rem - a.rem; })[0];
    room(name, kind, any, any.role === "leg" ? "leg" : "rear", "자리 부족 추정 (⑦b에서 확인)"); out.reasons.push(name + " 자리 부족 추정 (⑦b 확인)");
  };
  if (P.master) place("안방", "master", V.bay.master);
  for (var b = 0; b < P.bed; b++) place("침실" + (b + 2 - (P.master ? 0 : 1)), "bed", V.bay.bed);
  /* 나머지 습식·수납은 폭·면적 근거가 없어 (G8 ai) 자리만 표시: 부부욕실·드레스룸 = 안방 옆, 알파룸 = 주방 옆 (J14) */
  var master = out.rooms.filter(function (r) { return r.kind === "master"; })[0], mp = master ? out.parts[master.part] : body;
  for (; baths > 0; baths--) room("부부욕실", "bath_en", mp, master ? master.row : "rear", "J14 안방에 붙음");
  if (P.dress) room("드레스룸", "dress", mp, master ? master.row : "rear", "J14 안방–부부욕실 사이");
  if (P.alpha) room("알파룸", "alpha", body, "rear", "J14 주방 옆");
  if (out.reasons.some(function (w) { return w.indexOf("자리 부족") >= 0; })) out.status = "tight";

  /* 구조선: 몸통마다 */
  bodies.forEach(function (p) { var st = structLines(p.s0, p.s1, mod, ctx.L, u.org); st.part = out.parts.indexOf(p); st.v0 = p.v0; st.v1 = p.v1; out.struct.push(st); chk("span", st.ok, Math.max.apply(null, st.spans.concat([0])), V.span.v, V.span.src); });
  return out;
}

function decomposeAll(units, ctx) {
  var R = units.map(function (u) { return decompose(u, ctx); }), sum = { assigned: 0, tight: 0, fail: 0, norule: 0, why: {} };
  R.forEach(function (r) { sum[r.status]++; if (r.status !== "assigned") r.reasons.forEach(function (w) { var k = w.replace(/ [0-9.]+/g, " #").replace(/\([0-9]+\//g, "(#/"); var o = sum.why[k] = sum.why[k] || { n: 0, ex: w }; o.n++; }); });
  return { units: R, sum: sum };
}

/* ==================== ⑦b 칸막이 위치 (D-150 · D-151) ====================
   모델 (ai-draft): 방 = 사각형 칸. 몸통은 링 방향(s) 띠 세 줄 — 앞 줄 F (발코니 면) · 가운데 줄 H (욕실 · 드레스룸 · 현관, D-150 ③) · 뒤 줄 R.
   줄 경계 v = 탐색 변수 (D-150 ②, 20cm → 5cm). 몸통 아닌 조각 (다리 등)은 한 줄 띠. 띠 안 칸막이는 동적계획으로 격자 위 최적 (10cm → 5cm, 결정적).
   방 배정 (어느 방이 어느 띠): ⑦a 위상은 1차원 폭만 세어 넘치는 띠가 많음 → ⑦b가 다시 찾음. 시작 배정에서 방 하나 옮기기 · 두 방 바꾸기를 비용이 줄 때만 받아들이는 결정적 언덕 오르기.
   고정 (사례 세기): 거실 = 앞 줄 (13/13) · 주방 = 거실 바로 뒤 뒤 줄 (13/13, 칸이 어긋나면 감점) · 욕실·드레스룸은 앞 줄에 없음 (13/13 · 'M+/de') ·
   앞 줄 순서 (D-150 ⑥, 판상 13 열 코드): 안방 있는 타입 = 현관 쪽부터 침실 … 거실 · 안방 (안방 맨 끝 9/9 · 거실이 안방 옆 9/9 · 현관 칸 앞 = 침실 10/10), 45형 = 거실이 현관 쪽 (3/3).
   현관: 문이 닿는 조각·변을 ⑦b가 다시 찾음 (문이 몸통–다리 이음매의 코어 옆면이면 현관은 몸통 안, 사례 'hE'). 다리 긴 변에 문이 있으면 현관 칸 = 깊이 방향 현관 1.5 + (욕실 3.0) + 남는 깊이 (D-151 K4). */
function slabsOf(P) {
  var xs = []; P.forEach(function (p) { var x = Math.round(p.s); if (xs.indexOf(x) < 0) xs.push(x); }); xs.sort(function (a, b) { return a - b; });
  var out = [];
  for (var i = 0; i + 1 < xs.length; i++) {
    var a = xs[i], b = xs[i + 1]; if (b - a < 5) continue; var m = (a + b) / 2, cr = [];
    for (var k = 0; k < P.length; k++) { var p = P[k], q = P[(k + 1) % P.length]; if ((p.s - m) * (q.s - m) < 0) cr.push(p.v + (q.v - p.v) * (m - p.s) / (q.s - p.s)); }
    cr.sort(function (x, y) { return x - y; });
    var best = null; for (var j = 0; j + 1 < cr.length; j += 2) if (!best || cr[j + 1] - cr[j] > best[1] - best[0]) best = [cr[j], cr[j + 1]];
    if (best) out.push({ s0: a, s1: b, v0: Math.round(best[0]), v1: Math.round(best[1]) });
  }
  var m2 = []; out.forEach(function (x) { var l = m2[m2.length - 1]; if (l && Math.abs(l.s1 - x.s0) < 5 && Math.abs(l.v0 - x.v0) < 5 && Math.abs(l.v1 - x.v1) < 5) l.s1 = x.s1; else m2.push({ s0: x.s0, s1: x.s1, v0: x.v0, v1: x.v1 }); });
  return m2;
}
function slabUnion(sl) {   /* D-328: s 경계마다 잘라 같은 s 구간의 v 구간을 이어 붙임 (맞닿음 5mm 안). 이어진 묶음이 여럿이면 가장 긴 것 + 나머지도 슬랩으로 */
  var xs = []; sl.forEach(function (x) { [x.s0, x.s1].forEach(function (e) { if (!xs.some(function (y) { return Math.abs(y - e) < 5; })) xs.push(e); }); }); xs.sort(function (a, b) { return a - b; });
  var out = [];
  for (var i = 0; i + 1 < xs.length; i++) { var a = xs[i], b = xs[i + 1], m = (a + b) / 2; if (b - a < 5) continue;
    var iv = sl.filter(function (x) { return x.s0 < m && x.s1 > m; }).map(function (x) { return [x.v0, x.v1]; }).sort(function (p, q) { return p[0] - q[0]; }), runs = [];
    iv.forEach(function (q) { var l = runs[runs.length - 1]; if (l && q[0] <= l[1] + 5) l[1] = Math.max(l[1], q[1]); else runs.push(q.slice()); });
    runs.forEach(function (q) { out.push({ s0: a, s1: b, v0: q[0], v1: q[1] }); }); }
  var m2 = []; out.sort(function (p, q) { return p.v0 - q.v0 || p.s0 - q.s0; }).forEach(function (x) { var l = m2.filter(function (y) { return Math.abs(y.s1 - x.s0) < 5 && Math.abs(y.v0 - x.v0) < 5 && Math.abs(y.v1 - x.v1) < 5; })[0]; if (l) l.s1 = x.s1; else m2.push({ s0: x.s0, s1: x.s1, v0: x.v0, v1: x.v1 }); });
  return m2.sort(function (p, q) { return p.s0 - q.s0 || p.v0 - q.v0; });
}
function clipSlabs(sl, v0, v1) { return sl.map(function (x) { return { s0: x.s0, s1: x.s1, v0: Math.max(x.v0, v0), v1: Math.min(x.v1, v1) }; }).filter(function (x) { return x.v1 - x.v0 > 5; }); }
var BAYK = { living: 1, master: 1, bed: 1 };
var GROW0 = { entry: 2000, bath: 2500, bath_en: 2500, dress: 3000, alpha: 3600 };
/* 방 하나를 띠 st의 [a, b]에 놓았을 때 비용 (wantDetail이면 검사 목록도) */
function roomEval(r, a, b, st, wantDetail) {
  var pinC = 0; if (r.pinA != null) pinC += V.wt.hard * Math.abs(a - r.pinA); if (r.pinB != null) pinC += V.wt.hard * Math.abs(b - r.pinB);
  if (r.bendS != null) { var bdd = r.bendS < a ? a - r.bendS : r.bendS > b ? r.bendS - b : 0; pinC += V.wt.hard * bdd; }   /* D-285: 거실이 꺾임 s를 덮음 (바깥 쐐기가 거실에 붙어 오각형) */
  var Wl = st.W, wt = V.wt, cost = pinC, ck = wantDetail ? [] : null, sl = st.slabs, w = b - a;
  if (r.cov) { var cv = r.cov, spl = Math.max(0, cv.a - a) + Math.max(0, b - cv.b);   /* D-180 Q2 · Q3: 주방 몫 = 거실 뒤를 덮고 (hard) 옆으로 넘침 허용 */
    if (cv.hard) cost += wt.hard * (Math.max(0, a - cv.a) + Math.max(0, cv.b - b));
    if (cv.ovMin) { var ovk = Math.min(b, cv.ovB) - Math.max(a, cv.ovA); if (ovk < cv.ovMin) cost += wt.hard * (cv.ovMin - ovk); }
    var smax = cv.max != null ? cv.max : V.ldkSpill.max; if (spl > smax) cost += wt.hard * (spl - smax);
    cost += wt.spill * spl / 1000; if (cv.gain > 0) cost -= wt.ldk * Math.min(cv.gain, spl * (st.v1 - st.v0) / 1e6);   /* LDK 미달 추정만큼은 넘친 면적이 이득 */
    if (ck && spl > 5) ck.push({ id: "ldk_spill", ok: spl <= smax, slack: Math.round(-spl), kind: "score" }); }
  if (r.wTgt && w < r.wTgt) { cost += wt.lvW * (r.wTgt - w) / 1000; if (ck) ck.push({ id: "lv_w", ok: false, slack: Math.round(w - r.wTgt), kind: "score" }); }   /* D-180 Q4 */
  var wa = Math.abs(a - st.S0) < 5 ? Wl.party : Wl.nonlb, wb = Math.abs(b - st.S1) < 5 ? Wl.party : Wl.nonlb;
  var bestD = -1e18, cov = 0, areaC = 0, depth = 1e18, best = -1e18, rectsN = 0, maxCd = 0, extLen = 0, extRun = 0, maxDep = 0, runs = [], xr = [], xe = [];
  var bx = r.kind === "master" ? V.box.master : r.kind === "bed" ? V.box.bed : r.kind === "bath" ? (r.shower ? V.box.shower : r.first ? V.box.bath1 : V.box.bath2) : r.kind === "bath_en" ? V.box.bath2 : null;
  for (var i = 0; i < sl.length; i++) { var x = sl[i], s0 = x.s0 > a ? x.s0 : a, s1 = x.s1 < b ? x.s1 : b; if (s1 - s0 <= 1) continue; cov += s1 - s0; areaC += (s1 - s0) * (x.v1 - x.v0); if (x.v1 - x.v0 < depth) depth = x.v1 - x.v0; if (x.v1 - x.v0 > maxDep) maxDep = x.v1 - x.v0;
    if (st.xx) { var XF = x.__xf || (x.__xf = extFaces(x)); for (var fi = 0; fi < XF.length; fi++) { var f = XF[fi]; if (f.ax === "s") { if ((f.k === "s0" && Math.abs(s0 - x.s0) > 5) || (f.k === "s1" && Math.abs(s1 - x.s1) > 5)) continue; xe.push(f); } else { var fa = Math.max(f.lo, s0), fb = Math.min(f.hi, s1); if (fb - fa > 5) xe.push({ ax: "v", at: f.at, k: f.k, lo: fa, hi: fb, side: f.side }); } } } else
    if (st.extV0 && Math.abs(x.v0 - st.v0) < 5) xr.push([0, s0, s1]); if (st.extV1 && Math.abs(x.v1 - st.v1) < 5) xr.push([1, s0, s1]);
    /* 이 슬랩에서 시작하는 이어진 묶음의 안목 상자 */
    var lo = -1e18, hi = 1e18;
    for (var j = i; j < sl.length; j++) { var y = sl[j], t0 = y.s0 > a ? y.s0 : a, t1 = y.s1 < b ? y.s1 : b; if (t1 - t0 <= 1) break; if (j > i && Math.abs(y.s0 - sl[j - 1].s1) > 5) break;
      lo = Math.max(lo, y.v0); hi = Math.min(hi, y.v1); if (hi - lo < 10) break;
      var cw = t1 - s0 - (Math.abs(s0 - a) < 2 ? wa : Wl.nonlb) - (Math.abs(t1 - b) < 2 ? wb : Wl.nonlb);
      var cd = hi - lo - (Math.abs(lo - st.v0) < 2 ? st.wallV0 : Wl.party) - (Math.abs(hi - st.v1) < 2 ? st.wallV1 : Wl.party);
      rectsN++; if (cd > maxCd) maxCd = cd; runs.push([t1 - s0, hi - lo]);
      if (bx) { var f = Math.max(Math.min(cw - bx[0], cd - bx[1]), Math.min(cw - bx[1], cd - bx[0])); if (f > best) best = f;
        if (r.kind === "master") { var DW = V.boxDoor.v, fd = Math.max(Math.min(cw - bx[0] - DW, cd - bx[1]), Math.min(cw - bx[0], cd - bx[1] - DW), Math.min(cw - bx[1] - DW, cd - bx[0]), Math.min(cw - bx[1], cd - bx[0] - DW)); if (fd > bestD) bestD = fd; } } } }   /* D-189 Q1: 안방 상자 + 문 자리 0.9m (폭 또는 깊이) */
  if (depth > 1e17) depth = 0;
  /* D-176 ③: 방 조각끼리 s로 이어지는 곳은 v로 0.9m 이상 겹쳐야 함 (모서리 점으로만 닿으면 한 방이 아님) */
  var pj = 1e9; if (!r.allowGap) { var prev = null; for (var pi2 = 0; pi2 < sl.length; pi2++) { var px = sl[pi2], ps0 = px.s0 > a ? px.s0 : a, ps1 = px.s1 < b ? px.s1 : b; if (ps1 - ps0 <= 1) continue; if (prev && Math.abs(prev.s1 - ps0) < 5) pj = Math.min(pj, Math.min(prev.v1, px.v1) - Math.max(prev.v0, px.v0)); prev = { s1: ps1, v0: px.v0, v1: px.v1 }; } }
  /* 외벽 길이: extLen = 합 (주방 2.4 감점), extRun = 한 면에서 이어진 가장 긴 길이 (창 하나, D-171 ③) */
  if (st.xx) { var rmx = runMax(xe); extLen = rmx.len; extRun = rmx.run; } else {
  xr.sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; }); var xc = null; xr.forEach(function (z) { extLen += z[2] - z[1]; if (xc && xc[0] === z[0] && Math.abs(xc[2] - z[1]) < 5) xc[2] = z[2]; else xc = z.slice(); if (xc[2] - xc[1] > extRun) extRun = xc[2] - xc[1]; }); }
  var add = function (id, slack, kind, wgt, unit) { if (V.whatIf.off && (V.whatIf.off[r.kind + "." + id] || V.whatIf.off["*." + id])) slack = Math.max(slack, 0); if (slack < 0) cost += (kind === "hard" ? wt.hard : wgt) * -slack; if (ck) ck.push({ id: id, ok: slack >= 0, slack: unit ? Math.round(slack * 100) / 100 : Math.round(slack), kind: kind }); };
  if (cov < w - 5 && !r.allowGap) add("gap", cov - w, "hard");
  if (pj < 1e8) add("piece", pj - V.doorIn.room, "hard");
  if (r.allowGap && r.door && r.doorEdge === "v") { /* 현관은 ㄱ자여도 됨: 문 앞 ±650만 깊이가 있으면 됨 */ var okS = 0; for (var g = 0; g < sl.length; g++) { var gx = sl[g]; okS += Math.max(0, Math.min(gx.s1, r.door.s + V.doorHalf.v) - Math.max(gx.s0, r.door.s - V.doorHalf.v)); } add("door_depth", okS - 2 * V.doorHalf.v, "hard"); }
  var net = (areaC - (wa + wb) * depth - (st.wallV0 + st.wallV1) * cov) / 1e6; if (net < 0) net = 0;
  if (bx) add("box", rectsN ? best : -bx[0], "hard");
  if (r.kind === "master" && V.boxDoor.on && !V.whatIf.noBoxDoor) add("box_door", rectsN ? bestD : -V.boxDoor.v, "score", V.boxDoor.w);
  /* 폭 = 깊이가 방에서 가장 깊은 곳의 3/4 이상인 이어진 구간의 길이 (다리 위 얕은 조각은 폭에 안 셈, ai) */
  var effW = 0; for (var ri = 0; ri < runs.length; ri++) if (runs[ri][1] >= 0.75 * maxDep - 1 && runs[ri][0] > effW) effW = runs[ri][0];
  /* 외기에 닿는 길이: 거실·안방·침실·주방은 창이 있어야 함 (L1 채광 law · J2 주방 critic). 0.6m = juho WIN_MIN (ai) */
  if ((r.kind === "living" || r.kind === "master" || r.kind === "bed") && !r.open) add("ext", extRun - V.extMin.v, "hard");   /* 앞방은 거실 창을 나눠 씀 (L3, D-158) */
  if (BAYK[r.kind] && !r.open) { add("bay_lo", effW - V.bay[r.kind], V.whatIf.bayScore && V.whatIf.bayScore[r.kind] ? "score" : "hard", wt.hard); var up = V.bayMax[r.kind]; if (w > up) { cost += wt.over * (w - up) / 1000; if (ck) ck.push({ id: "bay_hi", ok: false, slack: Math.round(up - w), kind: "score" }); } }
  else if (r.open) { var oh = V.whatIf.openHi != null ? V.whatIf.openHi : V.openRoom.wHi; if (w > oh) { cost += wt.over * (w - oh) / 1000; if (ck) ck.push({ id: "bay_hi", ok: false, slack: Math.round(oh - w), kind: "score" }); } }   /* D-160 ③ */
  else if (GROW0[r.kind] && w > GROW0[r.kind]) cost += wt.grow * (w - GROW0[r.kind]) / 1000;
  if (r.kind === "kitchen" && !r.part) { if (!V.whatIf.noKitWin) add("kit_win", extLen - V.extMin.v, "hard");   /* D-298 (mine 2026-12-01): 주방 외벽 창 필수 = 자기 외벽 이어진 길이 ≥ 1.2m (창 0.6 + 기둥 0.3 × 2) */ add("kit_ext", extLen - V.kitExt.v, "score", wt.over / 1000);   /* D-156: 감점 (창이 모자라면 배기설비, 법 44조 ①) */ add("kit_dep", maxCd - V.kitDepth.v, "score", wt.kit / 1000);
    if (r.alignA != null) { var ovl = Math.max(0, Math.min(b, r.alignB) - Math.max(a, r.alignA)), mis = (w - ovl) + Math.max(0, (r.alignB - r.alignA) - ovl) * 0.5; cost += wt.over * mis / 1000; if (ck) ck.push({ id: "kit_align", ok: mis < 5, slack: -Math.round(mis), kind: "score" }); } }
  if (r.kind === "store") { add("store_w", w - V.store.v, "hard"); cost += wt.store * w / 1000; }
  /* 복도 (D-154 ②): 폭 = 가운데 줄 깊이, 1.2 미만 hard · 1.5 넘으면 감점. 길이는 조금 비싸게 (남는 길이는 수납·습식이 먼저 받음, K5) */
  if (r.kind === "hall" && r.touchEB) { var hp2 = []; for (var hq = 0; hq < sl.length; hq++) { var hx = sl[hq], h0 = Math.max(a, hx.s0), h1 = Math.min(b, hx.s1); if (h1 - h0 > 1) hp2.push({ s0: h0, s1: h1, v0: hx.v0, v1: hx.v1 }); }
    add("hall_start", touchMax(hp2, r.touchEB) - V.doorIn.open, r.viaLDK && !V.whatIf.noHallLDK ? "score" : "hard", wt.hard * 0.25); }   /* D-182 A: LDK 축이면 칸막이 안에서는 감점, hard 검사는 accessOf (현관 → LDK → 복도 길도 인정) */   /* D-171 ① (가): 복도는 현관 상자에 0.9m 맞닿아 시작 (칸막이 탐색 안에서) */
  if (r.kind === "hall" && r.reach) add("hall_reach", r.reachAdj ? 5 - Math.min(Math.abs(b - r.reach[0]), Math.abs(a - r.reach[1])) : Math.min(b, r.reach[1]) - Math.max(a, r.reach[0]) - V.doorIn.open, "hard");   /* LDK 축이면 복도는 LDK 칸 (거실 뒤 주방 몫)에 맞닿아 끝남 */   /* free 안: 복도가 거실 칸과 0.9m 겹침 (핀 대신) */
  if (r.tgt) { var tg = r.tgt; if (a >= tg.Lb - 5 && tg.R != null) add("hall2_reach", b - tg.R, "hard"); else if (b <= tg.La + 5 && tg.L != null) add("hall2_reach", tg.L - a, "hard"); }   /* D-176 A: 복도2가 먼 침실까지 */
  if (r.kind === "hall") { add("hall_w", (st.v1 - st.v0) - V.hall.w, "hard"); add("hall_len", w - V.hall.w, "hard"); if (st.v1 - st.v0 > V.hall.max) { cost += wt.over * (st.v1 - st.v0 - V.hall.max) / 1000 * (w / 1000); if (ck) ck.push({ id: "hall_max", ok: false, slack: Math.round(V.hall.max - (st.v1 - st.v0)), kind: "score" }); } cost += wt.hall * w / 1000; }
  if (r.kind === "entry" && r.door) { var dsl;
    if (r.doorEdge === "v") { dsl = Math.min(r.door.s - a, b - r.door.s) - V.doorHalf.v;   /* 문이 띠의 긴 변 (v 면): 문 앞 슬랩의 끝이 문 v에 닿고, 현관 깊이 ≥ 1.5m */
      var hitV = 1e9, reachV = 0; for (var g2 = 0; g2 < sl.length; g2++) { var gx2 = sl[g2]; if (gx2.s0 <= r.door.s + 1 && gx2.s1 >= r.door.s - 1) { var dv = Math.min(Math.abs(gx2.v1 - r.door.v), Math.abs(gx2.v0 - r.door.v)); if (dv < hitV) { hitV = dv; reachV = gx2.v1 - gx2.v0; } } }
      dsl = Math.min(dsl, hitV < 60 ? 0 : -hitV); add("entry_len", reachV - V.entryLen.v, "hard"); }
    else { var dS = Math.min(Math.abs(r.door.s - a), Math.abs(r.door.s - b)); dsl = Math.min(dS < 60 ? 0 : -dS, Math.min(r.door.v - st.v0, st.v1 - r.door.v) - V.doorHalf.v);
      add("entry_len", w - V.entryLen.v, "hard"); }   /* 문이 띠 끝 변: 현관에서 안쪽 길이 = 칸 폭 ≥ 1.5m (D-131 · D-150 ⑦ 다리 길이) */
    add("door", dsl, "hard"); }
  if (r.kind === "dress") add("dress_w", w - V.store.v, "score", wt.hard);   /* 장 깊이 0.6보다 좁으면 방이 아님 (ai) */
  if (r.kind === "bath_en" && !V.whatIf.noEnBox) { var eb = V.enBox, eL = Math.max(w, depth), eS = Math.min(w, depth); add("en_box", Math.min(eL - eb.len, eS - eb.dep), "score", eb.w); }   /* D-188 Q2 (mine 추천안): 부부욕실 = 샤워 0.9 + 변기 0.45 + 세면대 0.6 한 벽 × (깊이 0.7 + 앞 0.6), 감점 */
  if (r.kind === "alpha") add("alpha_w", Math.min(w, depth) - V.minA2.alphaW, "score", wt.hard);   /* juho FURN 알파룸 2.0 × 2.0 (ai) */
  if (r.minA) add("area", net - r.minA, "score", wt.area, 1);
  return { cost: cost, ck: ck, w: w, net: net, depth: depth };
}
var RID = 0, SCR = {};
function kk(r) { return r.kind + (r.first ? "1" : "") + (r.open ? "o" : ""); }   /* 같은 종류 방 바꿔 넣기는 같은 답 (앞방은 다른 종류) */
function stripDP(rooms, st, h) {
  var S0 = st.S0, S1 = st.S1, n = rooms.length; if (!n) return { cost: 0, cuts: [S0, S1] };
  var P = Math.max(1, Math.round((S1 - S0) / h)), pos = []; for (var i = 0; i <= P; i++) pos.push(i === P ? S1 : S0 + i * h);
  /* D-176: 고정점 (주방 두 몫 · 복도 끝의 핀)을 칸막이 후보 위치에 넣음 (줄마다 격자 시작점이 달라 격자만으로는 못 밟음) */
  var pinX = []; rooms.forEach(function (r) { [r.pinA, r.pinB].concat(r.cov ? [r.cov.a, r.cov.b, r.cov.ovA, r.cov.ovB] : []).forEach(function (x) { if (x != null && x > S0 + 1 && x < S1 - 1 && pos.indexOf(x) < 0) { pos.push(x); pinX.push(x); } }); });
  pos.sort(function (a, b) { return a - b; }); P = pos.length - 1;
  var CAPW = Math.ceil(9000 / h);   /* 방 하나 폭 ≤ 9m (탐색 시간, ai) */
  var INF = 1e18, MM = st.memo || (st.memo = {}), memo = MM[h] || (MM[h] = new Map());   /* D-173: 띠를 다시 쓰므로 간격마다 따로 기억 */
  rooms.forEach(function (r) { if (r.__id == null) r.__id = ++RID; });
  /* D-273: DP 표를 호출마다 새로 만들지 않고 큰 배열 하나 (SD · SB, 줄 k = k·W1부터)를 다시 씀 (호출 수십만 번 → GC) */var W1 = P + 1, NP = (n + 1) * W1; if (!SCR.D || SCR.D.length < NP) { SCR.D = new Float64Array(Math.max(NP, 4096)); SCR.B = new Int32Array(Math.max(NP, 4096)); }
  var SD = SCR.D, SB = SCR.B; SD.fill(INF, 0, NP); SB.fill(-1, 0, NP); SD[0] = 0;
  /* D-273: 같은 칸막이 후보 위치 (pos = 띠 · 간격 · 핀 값으로 정해짐, 서명은 핀 값만)에서는 방 순서가 바뀌어도 방 비용이 같음 → 방마다 (끝 j, 폭 j−i) 비용표 (Float64Array, NaN = 아직)를 띠 기억에 둠. 순열마다 Map을 찾지 않음 */
  var TS = MM.__T || (MM.__T = new Map()), sig = h + ":" + n + ":" + pinX.sort(function (a, b) { return a - b; }).join(","), TT = TS.get(sig); if (!TT) { TT = new Map(); TS.set(sig, TT); } var TW = n === 1 ? 1 : CAPW + 1;
  for (var k2 = 1; k2 <= n; k2++) { var r = rooms[k2 - 1], last = k2 === n, al = 0, mem = memo, hvK = "";   /* 주방 맞춤은 기억하지 않음 */
    if (r.kind === "hall" || r.pinA != null || r.pinB != null || r.alignA != null || r.cov || r.wTgt || r.bendS != null) { var hv = h + "|" + r.pinA + "," + r.pinB + (r.bendS != null ? "|bd" + r.bendS : "") + (r.cov ? "|cv" + [r.cov.a, r.cov.b, r.cov.hard ? 1 : 0, r.cov.ovMin || 0, r.cov.ovA, r.cov.ovB, Math.round((r.cov.gain || 0) * 10)].join(",") : "") + (r.wTgt ? "|w" + r.wTgt : "") + "," + (r.reach ? r.reach.join(",") : "") + (r.tgt ? "|" + r.tgt.La + "," + r.tgt.Lb + "," + r.tgt.L + "," + r.tgt.R : "") + (r.alignA != null ? "|al" + r.alignA + "," + r.alignB : "");   /* 핀 · 맞춤이 있는 방은 그 값마다 따로 기억 (D-177 시간) */ mem = MM[hv] || (MM[hv] = new Map()); hvK = hv; }   /* 복도는 핀 · 거실 겹침마다 따로 기억 */
    var tk = hvK + "|" + r.__id, tab = TT.get(tk); if (!tab) { tab = new Float64Array((P + 1) * TW).fill(NaN); TT.set(tk, tab); }
    var op = (k2 - 1) * W1, oc = k2 * W1, one = n === 1;
    for (var j = last ? P : 1; j <= P; j++) { var bj = pos[j], jb = j * TW;
      for (var i3 = one ? 0 : Math.max(0, j - CAPW); i3 < j; i3++) { var dp = SD[op + i3]; if (dp >= INF) continue;
        var ti = one ? jb : jb + j - i3, tv = tab[ti]; if (tv === tv) { var c0 = dp + tv; if (c0 < SD[oc + j] - 1e-9) { SD[oc + j] = c0; SB[oc + j] = i3; } continue; }
        var ka = Math.round(pos[i3] - S0), kb = Math.round(bj - S0), ce, mr = null, key;
        if (ka < 32768 && kb < 32768) { mr = mem.get(r.__id); if (!mr) { mr = new Map(); mem.set(r.__id, mr); } key = ka * 32768 + kb; ce = mr.get(key); } else { key = "x" + r.__id + "," + ka + "," + kb; ce = mem.get(key); }   /* D-273: 방마다 작은 정수 키 (SMI, 시작 · 끝 mm < 32.768m) — 예전 큰 실수 키는 Map 해시가 느리고 힙 숫자 (GC). 같은 값을 기억하므로 답은 같음 */
        if (ce === undefined) { ce = roomEval(r, pos[i3], bj, st, false).cost; if (mr) mr.set(key, ce); else mem.set(key, ce); } tab[ti] = ce;
        var c = dp + ce; if (c < SD[oc + j] - 1e-9) { SD[oc + j] = c; SB[oc + j] = i3; } } } }
  var fin = SD[n * W1 + P]; if (fin >= INF) return { cost: INF, cuts: null };
  var cuts = [S1], jj = P; for (var k3 = n; k3 > 0; k3--) { jj = SB[k3 * W1 + jj]; cuts.unshift(pos[jj]); }
  return { cost: fin, cuts: cuts };
}
function stripSolve(orders, st, h, nAlt) {
  var best = null, seen = {}, all = nAlt ? [] : null;
  orders.forEach(function (rooms) { var ks = rooms.map(kk).join(","); if (seen[ks]) return; seen[ks] = 1;   /* 같은 종류 방 바꿔 넣기는 같은 답 */
    var R = stripDP(rooms, st, h || V.step.coarse); if (R.cuts && rooms.pen) R = { cost: R.cost + rooms.pen, cuts: R.cuts }; if (R.cuts && all) all.push({ cost: R.cost, cuts: R.cuts, rooms: rooms }); if (R.cuts && (!best || R.cost < best.cost - 1e-9)) best = { cost: R.cost, cuts: R.cuts, rooms: rooms }; });
  if (best && all) best.alts = all.sort(function (a, b) { return a.cost - b.cost; }).slice(0, nAlt);   /* D-171 ①: 줄 비용 상위 몇 안 (접근 비용은 바깥에서 더해 고름) */
  return best;
}
function refine(rooms, cuts, st) {
  var h = V.step.fine, c = cuts.slice(), tot = function (cc) { var t = 0; for (var i = 0; i < rooms.length; i++) t += roomEval(rooms[i], cc[i], cc[i + 1], st, false).cost; return t; }, cur = tot(c), moved = true, it = 0;
  while (moved && it++ < 60) { moved = false;
    for (var i = 1; i < c.length - 1; i++) for (var dlt = -2; dlt <= 2; dlt++) { if (!dlt) continue; var t = c.slice(); t[i] += dlt * h; if (t[i] <= t[i - 1] + 10 || t[i] >= t[i + 1] - 10) continue; var v = tot(t); if (v < cur - 1e-9) { cur = v; c = t; moved = true; } } }
  return { cost: cur, cuts: c };
}
function perms(a) { if (a.length <= 1) return [a.slice()]; var out = []; a.forEach(function (x, i) { perms(a.slice(0, i).concat(a.slice(i + 1))).forEach(function (p) { out.push([x].concat(p)); }); }); return out; }
/* J14: 같은 띠에 안방이 있으면 드레스룸은 안방 옆, 부부욕실은 안방 옆 또는 드레스룸 건너 (안방–드레스룸–부부욕실) · 알파룸은 주방 옆 */
function j14ok(o) { var ix = function (k) { for (var i = 0; i < o.length; i++) if (o[i].kind === k) return i; return -1; }, m = ix("master"), e = ix("bath_en"), dr = ix("dress"), al = ix("alpha"), K = ix("kitchen");
  if (al >= 0 && K >= 0 && Math.abs(al - K) !== 1) return false;
  if (m < 0) return true; if (dr >= 0 && Math.abs(dr - m) !== 1) return false; if (e >= 0) { if (dr >= 0) { if (Math.abs(e - dr) !== 1 || Math.abs(e - m) !== 2) return false; } else if (Math.abs(e - m) !== 1) return false; } return true; }
function structPick(s0, s1, cand, openAt) {   /* 2.2 D-319 (Q-125 구조선 방 뒤): openAt(x) = 그 선 위 트인 경계 길이 (허브끼리 · 앞방 미닫이). 비용 = (5.4m 넘음, 트인 길이, 선 수) 사전순 */
  var pts = [s0].concat(cand.filter(function (x) { return x > s0 + 10 && x < s1 - 10; })).concat([s1]), n = pts.length, cost = new Array(n), prev = new Array(n); cost[0] = [0, 0, 0];
  var oc = pts.map(function (x, i) { return openAt && i > 0 && i < n - 1 ? openAt(x) : 0; });
  for (var i = 1; i < n; i++) for (var j = 0; j < i; j++) { if (!cost[j]) continue; var sp = pts[i] - pts[j], over = Math.max(0, sp - V.span.v), c = [cost[j][0] + over, cost[j][1] + oc[i], cost[j][2] + (i < n - 1 ? 1 : 0)];
    if (!cost[i] || c[0] < cost[i][0] - 1 || (Math.abs(c[0] - cost[i][0]) <= 1 && (c[1] < cost[i][1] - 1 || (Math.abs(c[1] - cost[i][1]) <= 1 && c[2] < cost[i][2])))) { cost[i] = c; prev[i] = j; } }
  var lines = [], spans = [], k = n - 1; while (k > 0) { var j2 = prev[k]; if (k < n - 1) lines.unshift(pts[k]); spans.unshift(pts[k] - pts[j2]); k = j2; }
  return { lines: lines, spans: spans, over: spans.filter(function (x) { return x > V.span.v + 1; }).length, ok: !spans.some(function (x) { return x > V.span.v + 1; }) };
}
/* 문이 닿는 조각과 변: s 끝 변 (문 v가 조각 깊이 안) 우선, 아니면 v 변 */
function doorHome(parts, door) {
  var hit = null;
  parts.forEach(function (p, i) { if (hit && hit.edge === "s") return;
    if ((Math.abs(door.s - p.s0) < 60 || Math.abs(door.s - p.s1) < 60) && door.v > p.v0 + 60 && door.v < p.v1 - 60) hit = { part: i, edge: "s" };
    else if (!hit && (Math.abs(door.v - p.v0) < 60 || Math.abs(door.v - p.v1) < 60) && door.s > p.s0 - 1 && door.s < p.s1 + 1) hit = { part: i, edge: "v" }; });
  return hit;
}

/* ---------- 방 수 (D-153): 사례 면적표에서 시작, 외벽 길이·면적이 모자라면 침실을 줄인다 ---------- */
function programFor(net, E, len, type, open) {
  var T = V.progArea, p = null;
  for (var i = 0; i < T.rows.length; i++) if (net >= T.rows[i].from) p = T.rows[i];
  var q = !V.whatIf.progArea && V.progType[type];   /* D-307 ③: 타입별 방 수 표 */ if (q) p = q;
  p = { master: p.master, bed: p.bed, bath: p.bath, bathMin: p.bathMin || p.bath, dress: p.dress, alpha: p.alpha, base: p.bed + p.master + (p.open || 0), open: p.open || 0, why: [] };
  /* D-158 ②: 앞방 하나 = 침실 하나를 미닫이 앞방으로 (창이 필요한 폭에서 빠지고 침대 상자 폭만) */
  if (open && p.bed > 0) { p.bed--; p.open = 1; }
  var MA = V.minA, t = type;
  var needE = function () { return V.bay.living + V.kitExt.v + (p.master ? V.box.master[0] + 2 * V.wall.nonlb : 0) + V.bay.bed * p.bed + V.openRoom.w * p.open; };
  var needA = function () { return (MA.living[t] || MA.living[85]) + (MA.kitchen[t] || MA.kitchen[85]) + MA.entry + MA.bath * p.bath + MA.master * p.master + MA.bed * p.bed + V.openRoom.minA * p.open + V.hall.w / 1000 * len / 1000 * V.hall.share; };
  if (p.open && p.bed > 0 && needE() > E + 1) { p.open = 0; p.why.push("외벽 " + (E / 1000).toFixed(1) + "m → 앞방 뺌, 닫힌 침실 먼저 (D-307 · D-305: 침실 → 앞방은 물러남일 때만)"); }
  while (p.bed > 0 && p.bed + p.master + p.open > 1 && needE() > E + 1) { p.bed--; p.why.push("외벽 " + (E / 1000).toFixed(1) + "m < 창이 필요한 방 폭 합"); }
  while (p.bath > p.bathMin && needA() > net / 1e6 + 0.05) { p.bath--; p.why.push("전용 " + (net / 1e6).toFixed(1) + "㎡ → 욕실 " + p.bath + " (D-307: 면적 남으면 2)"); }
  while (p.bed > 0 && p.bed + p.master + p.open > 1 && needA() > net / 1e6 + 0.05) { p.bed--; p.why.push("전용 " + (net / 1e6).toFixed(1) + "㎡ < 방 면적 하한 합 + 뼈대"); }
  if (p.bed + p.master <= 1 && p.bath > 1) p.bath = 1;
  return p;
}
/* 방이 뼈대에 닿는가 (D-154): 이웃 후보와 맞닿은 변 길이 ≥ 문 폭 */
var ACCESS = { bed: ["hall", "living", "kitchen"], master: ["hall", "living", "kitchen"], bath: ["hall", "entry", "living", "kitchen"], bath_en: ["master", "dress"], dress: ["master", "hall", "bath_en"],
  alpha: ["kitchen", "living", "hall"], store: ["hall", "entry", "living", "kitchen", "master", "bed", "dress", "alpha"], living: ["entry", "hall", "kitchen"], kitchen: ["entry", "hall", "living", "kitchen"], hall: ["entry", "living", "kitchen", "hall"] };
/* D-299 ① (Q-124): 부부욕실 문 = 안방 · 드레스룸만 (예전 복도 허용은 whatIf.enHall) */
function accOf(k) { return k === "bath_en" && V.whatIf.enHall ? ["master", "dress", "hall"] : ACCESS[k]; }
function touchLen(A, B) { var t = 0;
  A.forEach(function (a) { B.forEach(function (b) {
    if (Math.abs(a.s1 - b.s0) < 5 || Math.abs(a.s0 - b.s1) < 5) t += Math.max(0, Math.min(a.v1, b.v1) - Math.max(a.v0, b.v0));
    else if (Math.abs(a.v1 - b.v0) < 5 || Math.abs(a.v0 - b.v1) < 5) t += Math.max(0, Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0)); }); }); return t; }
/* 맞닿은 한 조각 길이의 최대 (문 · 트인 연결은 이어진 한 변이 있어야 함, ⑦c segsOf와 같은 셈) */
function touchMax(A, B) { var t = 0;
  A.forEach(function (a) { B.forEach(function (b) { var x = 0;
    if (Math.abs(a.s1 - b.s0) < 5 || Math.abs(a.s0 - b.s1) < 5) x = Math.min(a.v1, b.v1) - Math.max(a.v0, b.v0);
    if (Math.abs(a.v1 - b.v0) < 5 || Math.abs(a.v0 - b.v1) < 5) x = Math.max(x, Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0)); if (x > t) t = x; }); }); return t; }
function needIn(k) { return k === "bath" || k === "bath_en" || k === "dress" || k === "store" ? V.doorIn.bath : V.doorIn.room; }
var HUBK0 = { entry: 1, hall: 1, living: 1, kitchen: 1 };
function needPair(r, h) { return HUBK0[r.kind] && HUBK0[h.kind] && !r.open && !h.open ? V.doorIn.open : needIn(r.kind); }   /* D-176 ②: 허브끼리는 트인 연결 → 안목 0.9 */
/* D-171 ① (나): 현관에서 넓이 우선 탐색. 방은 이미 이어진 방 중 ACCESS에 있는 방과 한 변으로 need 이상 맞닿으면 이어짐
   (통로: 허브 = 현관 · 복도 · 거실 · 주방은 서로, 안방 → 부부욕실 · 드레스룸, 드레스룸 → 부부욕실, 방 → 수납. 욕실은 아무 데도 안 이어 줌).
   못 닿는 방마다 hard = 이어진 방과의 가장 긴 맞닿음이 need에 모자란 길이 (하나도 없으면 need 전부). ⑦c openings의 나무와 같은 닫힘 */
function accessOf(G, wantDetail) {
  var cost = 0, out = wantDetail ? [] : null, off = V.whatIf.off || {};
  var nbOf = function (g) { return g.r.open ? ["living"] : accOf(g.r.kind); };
  var en = G.filter(function (g) { return g.r.kind === "entry"; })[0], on = [], via = [], n = G.length, TM = [];
  /* 맞닿음은 한 번만 잼: TM[i][j] = i가 j를 거쳐 들어갈 수 있을 때 (ACCESS) 맞닿은 길이, 아니면 -1 */
  for (var i0 = 0; i0 < n; i0++) { TM.push([]); var nb0 = nbOf(G[i0]); for (var j0 = 0; j0 < n; j0++) TM[i0].push(i0 !== j0 && nb0 && nb0.indexOf(G[j0].r.kind) >= 0 ? touchMax(G[i0].pcs, G[j0].pcs) : -1); }
  G.forEach(function (g, i) { on[i] = g === en; via[i] = null; });
  if (en) { var grow = true; while (grow) { grow = false;
    G.forEach(function (g, i) { if (on[i] || !nbOf(g)) return;
      for (var j = 0; j < n; j++) { if (on[j] && TM[i][j] >= needPair(g.r, G[j].r) - 1) { on[i] = true; via[i] = G[j].r.name; grow = true; return; } } }); } }
  G.forEach(function (g, i) { var k = g.r.kind, nb = nbOf(g); if (!nb || g === en) return; var best = -1e9, bv = via[i];
    G.forEach(function (h, j) { if (TM[i][j] < 0 || (en && !on[j])) return; var tl = TM[i][j] - needPair(g.r, h.r); if (tl > best) { best = tl; if (!bv) bv = h.r.name; } });
    if (best < -1e8) best = -needIn(k);
    var sl = on[i] || !en ? best : Math.min(-1, best); if (on[i]) sl = Math.max(sl, 0);
    if (off[k + ".access"] || off["*.access"]) sl = Math.max(sl, 0); if (sl < 0) cost += V.wt.hard * -sl;
    if (out) out.push({ g: g, ck: { id: "access", ok: sl >= 0, slack: Math.round(sl), kind: "hard", via: on[i] ? via[i] : null } }); });
  /* D-171 ① (가): 복도는 현관 상자에 한 변으로 0.9m 이상 맞닿아 시작 */
  var hl = G.filter(function (g) { return g.r.kind === "hall" && g.r.name === "복도"; })[0];
  if (en && hl) { var s3 = touchMax(hl.pcs, en.pcs) - V.doorIn.open, s3v = null; if (hl.r.viaLDK && !V.whatIf.noHallLDK) { var hubL = G.filter(function (g) { return g.r.ldkHub; }), te = 0, th = 0; hubL.forEach(function (g) { te = Math.max(te, touchMax(g.pcs, en.pcs)); th = Math.max(th, touchMax(g.pcs, hl.pcs)); }); var s3L = Math.min(te, th) - V.doorIn.open; if (s3L > s3) { s3 = s3L; s3v = "LDK"; } }   /* D-182 A (mine 추천안): 현관 상자가 LDK로 0.9m 열리고 복도도 LDK에 0.9m 닿으면 복도가 LDK에서 시작 */ if (off["*.access"] || off["*.hall_start"]) s3 = Math.max(s3, 0); if (s3 < 0) cost += V.wt.hard * -s3; if (out) out.push({ g: hl, ck: { id: "hall_start", ok: s3 >= 0, slack: Math.round(s3), kind: "hard", via: s3v } }); }
  /* 뼈대가 이어짐: 거실·주방 중 하나는 현관 또는 복도에 닿음 (D-154, 넓이 우선 탐색이 이것도 덮지만 기록용으로 남김) */
  var hub = G.filter(function (g) { return g.r.kind === "living" || g.r.kind === "kitchen"; }), sp = G.filter(function (g) { return g.r.kind === "entry" || g.r.kind === "hall"; });
  if (hub.length && sp.length) { var bt = 0; hub.forEach(function (a) { sp.forEach(function (b) { bt = Math.max(bt, touchMax(a.pcs, b.pcs)); }); }); var s2 = bt - V.doorIn.open; if (off["*.access"] || off["*.spine"]) s2 = Math.max(s2, 0); if (s2 < 0) cost += V.wt.hard * -s2; if (out) out.push({ g: hub[0], ck: { id: "spine", ok: s2 >= 0, slack: Math.round(s2), kind: "hard" } }); }
  /* D-299 ① (Q-126, ai-draft 식): 거실–주방 = 맞닿음 ≥ 1.0m (트임) 또는 같은 복도에 둘 다 1.0m 닿음 (복도 건너 ≤ 1.5m). 거실·주방 한 방이면 검사 없음 */
  var lvA = G.filter(function (g) { return g.r.kind === "living"; }), kA = G.filter(function (g) { return g.r.kind === "kitchen"; });
  if (lvA.length && kA.length && !V.whatIf.noLdkAdj) { var lp = [].concat.apply([], lvA.map(function (g) { return g.pcs; })), kp = [].concat.apply([], kA.map(function (g) { return g.pcs; })), s4 = touchMax(lp, kp) - V.doorIn.open;
    if (s4 < 0) G.forEach(function (g) { if (g.r.kind !== "hall") return; var x = Math.min(touchMax(g.pcs, lp), touchMax(g.pcs, kp)) - V.doorIn.open; if (x >= 0) s4 = Math.max(s4, 0); });
    if (off["*.access"]) s4 = Math.max(s4, 0); if (s4 < 0) cost += V.wt.hard * -s4; if (out) out.push({ g: kA[0], ck: { id: "ldk_adj", ok: s4 >= 0, slack: Math.round(s4), kind: "hard" } }); }
  return { cost: cost, list: out, reached: en ? G.filter(function (g, i) { return on[i]; }).length : null, unreached: en ? G.filter(function (g, i) { return !on[i] && nbOf(g); }).map(function (g) { return g.r.name; }) : [] };
}
function geomOf(S, st) { if (!S || !S.rooms.length) return []; return S.rooms.map(function (r, i) { var a = S.cuts[i], b = S.cuts[i + 1];
  return { r: r, a: a, b: b, st: st, pcs: st.slabs.map(function (x) { return { s0: Math.max(a, x.s0), s1: Math.min(b, x.s1), v0: x.v0, v1: x.v1 }; }).filter(function (x) { return x.s1 - x.s0 > 1; }) }; }); }

/* 주호 하나 ⑦b (D-152 · D-153 · D-154). 순서: 현관 → 뼈대 (현관 + 복도 + 거실·주방 허브) → 방 수 → 뼈대에 방 매달기 → 칸막이.
   줄은 주호 전체 공통: 앞 줄 F (발코니 면) · 가운데 줄 H (복도 줄: 현관 · 복도 · 습식 · 수납) · 뒤 줄 R. 깊이 < 0.7d 주호는 줄 하나 (거실·주방 한 칸 허브).
   탐색: 줄 경계 (vF, vH) × 방 배정 (언덕 오르기) × 띠 안 칸막이 (동적계획). 뼈대에 닿지 않는 방은 hard 'access' (모자란 길이). 마지막에 모든 띠 칸막이를 함께 다듬음 */
/* D-157: 칸막이가 모자라면 침실을 하나 줄여 다시 (방 수 = 들어가는 만큼, D-153의 연장). 안방은 남김 */
/* D-158: 들어감 = hard 통과 + 침실 하한 (V.bedMin). 시도 순서 = 침실 수 많은 것부터, 같은 수면 앞방 없는 것 먼저.
   침실 수 = 안방 + 침실 + 앞방. 하한을 채운 들어감이 없으면 hard만 통과한 것 중 침실이 가장 많은 것 → 'below' */
function bedsOf(p) { return p ? p.bed + p.master + (p.open || 0) : 0; }
/* D-160 ②: 닫힌 침실 없이 앞방만 있는 주호 (45형) = 들어감으로 받되 따로 표시 */
/* D-162 ① (mine): 첫 욕실에 욕조가 안 들어가 모자라면 샤워로 다시 (모든 타입, 법에 욕조 조문 없음 D-161) */
var SHOWER_TRY = false, FRONT_ST = false;
/* D-162 ② 앞 줄 수납은 따로 시도: 앞방이 들어간 해에서 앞방 폭이 wHi를 넘을 때만 수납 칸 순서를 더해 다시 풀고, 들어가고 더 쌀 때만 바꿈 (한꺼번에 넣으면 거친 단계가 수납 순서를 골랐다가 고운 단계에서 hard에 걸려 앞방 해를 잃음, 첫 측정 S7b-D162a) */
function p1(u, ctx, dec, k, op) { var y = partition1(u, ctx, dec, k, op);
  if (!op || y.status !== "fit" || !V.openRoom.frontStore || V.whatIf.noFrontStore) return y;
  var wide = y.rooms.some(function (rm) { return rm.name === "앞방" && rm.w > V.openRoom.wHi + 1; }); if (!wide) return y;
  FRONT_ST = true; var y2; try { y2 = partition1(u, ctx, dec, k, op); } finally { FRONT_ST = false; }
  return y2.status === "fit" && y2.cost < y.cost && bedsOf(y2.prog) >= bedsOf(y.prog) ? y2 : y; }
function tubFail(z) { return z.status === "short" && z.rooms.some(function (rm) { return rm.kind === "bath" && rm.name === "욕실" && rm.checks.some(function (c) { return c.id === "box" && !c.ok; }); }); }
/* D-177 (mine "추천안으로"): LDK 축은 가능하면 hard. LDK로 들어가면 (fit) 그대로, 아니면 예전 방식도 풀어 더 나은 쪽 (ldkOff 표시) */
var LDK_TRY = false;
function partitionL(u, ctx, dec) { var z; LDK_TRY = V.ldk !== false; try { z = partitionB(u, ctx, dec); } finally { LDK_TRY = false; }
  var hz = function (y) { return y.rooms && y.rooms.length ? hierOf(y).t1.length : 9; }, hOn = !V.whatIf.noHierDP && !V.whatIf.noHier;   /* 2.7 D-332: LDK 축이 들어가도 위계 1단 미달이면 예전 방식도 풀어, 들어가고 1단 미달이 적으면 그쪽 */
  if (z.status === "fit" && (!hOn || !hz(z)) || z.status === "skip" || V.ldk === false) return z;
  var sv = V.ldk, z2; V.ldk = false; try { z2 = partitionB(u, ctx, dec); } finally { V.ldk = sv; }
  if (z.status === "fit") { if (z2.status === "fit" && hz(z2) < hz(z)) { z2.ldkOff = true; z2.notes.push("LDK 축은 들어가나 위계 1단 미달이라 예전 방식 (D-332)"); return z2; } return z; }
  var rank = { fit: 0, below: 1, short: 2, fail: 3, skip: 4 }; if (rank[z2.status] < rank[z.status] || rank[z2.status] === rank[z.status] && z2.ldk && z.ldk && z2.ldk.area > z.ldk.area + 0.5 && !V.whatIf.noQ5) { z2.ldkOff = true; z2.notes.push("LDK 축이 안 들어가 (" + z.status + ") 예전 방식 (D-177)"); return z2; } return z; }
var RANK7 = { fit: 0, below: 1, short: 2, fail: 3, skip: 4 };
function ckBad(z, id) { return (z.rooms || []).some(function (r) { return (r.checks || []).some(function (c) { return c.id === id && !c.ok; }); }); }
/* D-299 ① 물러남: 주방 외벽 창이 안 되면 주방을 앞 줄 후보에도 (LDK 축 끔) · 부부욕실이 안방에서 안 열리면 두 번째 욕실을 공용으로 */
function partitionF(u, ctx, dec) { var z = partitionLW(u, ctx, dec), alt = function (flag, note, strict) { var z2, sv = V.whatIf[flag]; V.whatIf[flag] = true; try { z2 = partitionLW(u, ctx, dec); } finally { if (sv === undefined) delete V.whatIf[flag]; else V.whatIf[flag] = sv; }
    if (RANK7[z2.status] < RANK7[z.status] || !strict && RANK7[z2.status] === RANK7[z.status] && z2.status !== "fit" && z2.cost < z.cost) { z2[flag] = true; z2.notes.push(note); z = z2; } };
  if (z.status === "skip" || z.status === "fail") return z;
  if (ckBad(z, "kit_win") && !V.whatIf.kitFront) alt("kitFront", "주방 외벽 창이 뒤 줄에 없어 앞 줄 후보 (D-299)");
  if (ckBad(z, "kit_win") && !V.whatIf.oneRow && !V.whatIf.noOneRow) alt("oneRow", "주방 창 자리가 없어 거실·주방 한 칸 (한 줄) 후보 (D-329 C)", true);   /* 2.5 D-329 C: 안쪽 45형 한 면 주호 — 거실·주방이 외벽 하나를 나눠 씀 (주방 창 = 그 방 창) */
  if (ckBad(z, "access") && (z.rooms || []).some(function (r) { return r.kind === "bath_en"; }) && !V.whatIf.enOff) alt("enOff", "부부욕실이 안방에 안 닿아 공용 욕실로 (D-299)");
  return z; }
/* D-307 ① 위계: 방 면적 (칸막이 칸, ㎡). LDK = 거실 + 앞방 (②) + 주방/식당. 1단 미달 = t1, 2단 = t2 */
/* 2.7 D-332 (Q-150 ①, ai-draft): 위계 1단을 칸막이 탐색 비용에 넣음 — 줄 배정 언덕 오르기 · 줄 경계 (evalAssign)와 세 줄 다듬기 (total). 예전에는 hierOf가 칸막이 뒤에서만 재서 below.
   겨냥 = '안방 ≥ 다른 침실 + 1㎡' (V.hier.masterD). 안방만 키우면 'LDK ≥ 안방 × 1.5'를 어겨 (첫 측정 둔각 150 링 892:1 fit → below) 둘을 함께 셈. 면적 = hierOf와 같은 칸 조각 합 (앞방은 LDK 쪽).
   모자란 ㎡ (+0.05 여유) × wt.hier. 끄기 whatIf.noHierDP */
function hierPen(G) { if (!HIER_DP || V.whatIf.noHierDP || V.whatIf.noHier) return 0; var A = function (g) { return (g.pcs || []).reduce(function (t, p) { return t + Math.max(0, (p.s1 - p.s0) * (p.v1 - p.v0)); }, 0) / 1e6; }, ma = null, bx = null, ldk = 0;
  G.forEach(function (g) { var r = g.r; if (!r) return; if (r.kind === "master") ma = (ma || 0) + A(g); else if (r.kind === "bed" && !r.open) bx = Math.max(bx == null ? 0 : bx, A(g)); else if (r.open || r.kind === "living" || r.kind === "kitchen") ldk += A(g); });
  if (ma == null) return 0; var H = V.hier, dft = (bx == null ? 0 : Math.max(0, bx + H.masterD + 0.05 - ma)) + (ldk > 0 ? Math.max(0, H.ldkK * ma + 0.05 - ldk) : 0); return dft > 0 ? V.wt.hier * dft : 0; }
function hierOf(z) { var R = z.rooms || [], A = function (r) { var P = r.pcs && r.pcs.length ? r.pcs : [r]; return P.reduce(function (t, p) { return t + Math.max(0, (p.s1 - p.s0) * ((p.v1 || 0) - (p.v0 || 0))); }, 0) / 1e6; },
    S = function (f) { return R.filter(f).reduce(function (t, r) { return t + A(r); }, 0); }, H = V.hier;
  var lv = S(function (r) { return r.kind === "living"; }), op = S(function (r) { return r.open; }), kit = S(function (r) { return r.kind === "kitchen"; }), ldk = lv + op + kit;
  var M = R.filter(function (r) { return r.kind === "master"; }), B = R.filter(function (r) { return r.kind === "bed" && !r.open; }), ma = M.length ? A(M[0]) : null, bA = B.map(A), bmax = bA.length ? Math.max.apply(null, bA) : null, bmin = bA.concat(ma != null ? [ma] : []), en = S(function (r) { return r.kind === "entry"; });
  var t1 = [], t2 = [], r1 = function (x) { return Math.round(x * 10) / 10; };
  if (ma != null && ldk < H.ldkK * ma - 0.05) t1.push("LDK " + r1(ldk) + " < 안방 " + r1(ma) + " × " + H.ldkK);
  if (ma != null && bmax != null && ma < bmax + H.masterD - 0.05) t1.push("안방 " + r1(ma) + " < 침실 " + r1(bmax) + " + " + H.masterD);
  if (bmin.length && en > 0 && Math.min.apply(null, bmin) <= en) t1.push("침실 " + r1(Math.min.apply(null, bmin)) + " ≤ 현관 " + r1(en));
  if (ma != null && lv + op < ma - 0.05) t2.push("거실 " + r1(lv + op) + " < 안방 " + r1(ma));
  return { ldk: r1(ldk), living: r1(lv + op), master: ma != null ? r1(ma) : null, bed: bmax != null ? r1(bmax) : null, entry: r1(en), t1: t1, t2: t2 }; }
/* 2.2 D-321 (Q-128 · Q-129 · Q-130 세션 3, ai-draft): 현관 경우의 수. u.doorSeg = 코어 홀 변 중 이 주호와 맞닿은 구간 (위젯 doorSegOf).
   후보 = 구간 양 끝에서 725mm (door_fit 경계벽 접점) 안쪽, 300mm 간격 + 지금 자리. 싼 앞 평가 doorCheap (팔 분해 = 조각 역할 몸통 · 다리):
   척추 = 현관에서 주호 가장 먼 꼭짓점까지 직교 거리 (짧을수록) + L자 짧은 다리 끝 현관 벌점 (Q-130 ③: 현관이 다리 조각에 있고 다리 안쪽 길이 3.6–6.0m면 얇은 방이 강제됨).
   지금 자리보다 0.5m 넘게 싼 후보 하나만 칸막이까지 풀어 (시간), 상태 → 1단 위계 → ⑦b 비용 순으로 나은 쪽. 결과 z.doorPick (위젯은 제안만, 적용은 버튼 → c.dpos) */
function doorCheap(u, door, L) {
  var P = u.parts.map(function (Q) { return unwrap(Q, door.s, L); }), far = 0, leg = 0;
  P.forEach(function (Q, i) { Q.forEach(function (q) { far = Math.max(far, Math.abs(q.s - door.s) + Math.abs(q.v - door.v)); });
    if ((u.roles || [])[i] !== "leg") return; var inf = partInfo(Q, "leg"); if (door.s < inf.s0 - 60 || door.s > inf.s1 + 60 || door.v < inf.v0 - 60 || door.v > inf.v1 + 60) return;
    var r = legReach(inf, door).len; if (r > V.doorAlt.legLo && r < V.doorAlt.legHi) leg += V.doorAlt.legPen; });
  return { far: Math.round(far), leg: leg, c: Math.round(far + leg) }; }
function doorCands(u, L) {
  var g = u.doorSeg, a = g[0], b = { s: unwrap([g[1]], g[0].s, L)[0].s, v: g[1].v }, len = Math.hypot(b.s - a.s, b.v - a.v), m = V.doorAlt.edge, out = [];
  if (len < 2 * m) return out; for (var t = m; t <= len - m + 1; t += V.doorAlt.step) out.push({ s: Math.round(a.s + (b.s - a.s) * t / len), v: Math.round(a.v + (b.v - a.v) * t / len) });
  if (len - m - (out.length ? (out.length - 1) * V.doorAlt.step + m : m) > 50) out.push({ s: Math.round(a.s + (b.s - a.s) * (len - m) / len), v: Math.round(a.v + (b.v - a.v) * (len - m) / len) });
  return out; }
/* 2.6 D-330 (B ①, 팔마다 좌표 첫 단계): 모서리 칸 주호는 위젯이 두 팔 좌표 (frameA · frameB)를 함께 넘김 (u.alt = 다른 팔 바깥 면을 가로 선 v = 0으로 본 같은 주호). 둘 다 풀어 상태 → 1단 위계 수 → 칸막이 비용으로 고름 (Q-143 · D-328 방식). 다른 팔을 고르면 z.frameAlt = true (가구 · 시선은 u.alt로). 끄기 whatIf.noFrameAlt */
function partition(u, ctx, dec) { var z0 = partitionD(u, ctx, dec); if (!u.alt || V.whatIf.noFrameAlt) return z0;
  var a = u.alt, z1; try { z1 = partitionD(a, ctx, decompose(a, ctx)); } catch (e) { z0.notes = (z0.notes || []).concat(["다른 팔 좌표 오류 " + e.message]); setE(u, ctx.d); return z0; }
  var rank = { fit: 0, below: 1, short: 2, fail: 3, skip: 4 }, key = function (z) { return [rank[z.status] != null ? rank[z.status] : 5, z.hier ? z.hier.t1.length : 9, z.cost != null ? z.cost : 1e9]; }, k0 = key(z0), k1 = key(z1);
  var better = k1[0] < k0[0] || (k1[0] === k0[0] && (k1[1] < k0[1] || (k1[1] === k0[1] && k1[2] < k0[2] - 1e-6)));
  var pk = { cur: u.cnMode || null, alt: a.cnMode || null, curStatus: z0.status, altStatus: z1.status, curCost: z0.cost, altCost: z1.cost };
  if (!better) { setE(u, ctx.d); z0.framePick = pk; return z0; }
  z1.frameAlt = true; z1.framePick = pk; z1.notes = (z1.notes || []).concat(["다른 팔 좌표 (D-330): " + (u.cnMode || "") + " " + z0.status + " → " + (a.cnMode || "") + " " + z1.status]); return z1; }
function partitionD(u, ctx, dec) {
  if (!u.door || !u.doorSeg || V.whatIf.noDoorAlt) return partitionOne(u, ctx, dec);
  var L = ctx.L, d0 = u.door, ch0 = doorCheap(u, d0, L), C = doorCands(u, L).map(function (p) { return { p: p, ch: doorCheap(u, p, L) }; }), z0 = partitionOne(u, ctx, dec);
  var alt = C.filter(function (x) { return Math.abs(x.p.s - d0.s) + Math.abs(x.p.v - d0.v) >= V.doorAlt.min; }).sort(function (x, y) { return x.ch.c - y.ch.c; })[0];
  var pick = { cur: { s: d0.s, v: d0.v, cheap: ch0 }, n: C.length, alt: alt ? { s: alt.p.s, v: alt.p.v, cheap: alt.ch } : null, moved: false };
  z0.doorPick = pick; if (!alt || alt.ch.c > ch0.c - V.doorAlt.gain) return z0;
  var u2 = {}; for (var k in u) u2[k] = u[k]; u2.door = { s: alt.p.s, v: alt.p.v }; delete u2.doorSeg; var z1;
  try { z1 = partitionOne(u2, ctx, decompose(u2, ctx)); } catch (e) { pick.err = e.message; return z0; } setE(u, ctx.d);
  var rank = { fit: 0, below: 1, short: 2, fail: 3, skip: 4 }, key = function (z) { return [rank[z.status] != null ? rank[z.status] : 5, z.hier ? z.hier.t1.length : 9, z.cost != null ? z.cost : 1e9]; }, k0 = key(z0), k1 = key(z1);
  var better = k1[0] < k0[0] || (k1[0] === k0[0] && (k1[1] < k0[1] || (k1[1] === k0[1] && k1[2] < k0[2] - 1e-6)));
  pick.altStatus = z1.status; pick.altCost = z1.cost; pick.curStatus = z0.status; pick.curCost = z0.cost;
  if (!better) return z0; z1.doorPick = pick; pick.moved = true; z1.door = u2.door; z1.notes = (z1.notes || []).concat(["현관 옮김 제안 (D-321): 척추 " + (ch0.c / 1000).toFixed(1) + " → " + (alt.ch.c / 1000).toFixed(1) + "m"]); return z1; }
function partitionOne(u, ctx, dec) { setE(u, ctx.d); var z = partitionF(u, ctx, dec);
  if (z.rooms && z.rooms.length && z.status !== "skip" && z.status !== "fail") { z.hier = hierOf(z); if (z.status === "fit" && z.hier.t1.length && !V.whatIf.noHier) { z.status = "below"; z.hierBelow = true; z.notes.push("위계 1단 미달 (D-307): " + z.hier.t1.join(" · ")); } } if (z.status !== "skip" && z.status !== "fail" && !V.whatIf.noOpen) { try { z.op = openings(z, u, ctx); } catch (e) { z.notes.push("⑦c 오류 " + e.message); } } return z; }
/* D-184 (mine 2026-11-26 "추천안으로", Q-62 ②): 60형 이상이 fit인데 LDK 미달이고 거실 폭이 목표 3.6m (±50)에 걸리면 거실 폭 목표 (D-180 Q4)를 끈 안도 풀어, fit이고 LDK가 0.5㎡ 넘게 크면 그쪽 (lvWOff 표시) */
function partitionLW(u, ctx, dec) { var z = partitionL(u, ctx, dec); if (z.status !== "fit" || !z.ldk || z.ldk.area >= z.ldk.need || u.type < V.lvW.from || V.whatIf.noLvW || V.whatIf.noLvWOff) return z;
  var lv = (z.rooms || []).filter(function (r) { return r.kind === "living"; })[0]; if (!lv || Math.abs((lv.s1 - lv.s0) - V.lvW.v) > 50) return z;   /* 거실 폭이 목표에 걸린 주호만 (시간) */
  var z2; V.whatIf.noLvW = true; try { z2 = partitionL(u, ctx, dec); } finally { delete V.whatIf.noLvW; } if (z2.status === "fit" && z2.ldk && z2.ldk.area > z.ldk.area + 0.5) { z2.lvWOff = true; z2.notes.push("LDK 미달이라 거실 폭 목표 3.6m를 끈 안 (D-184)"); return z2; } return z; }
function partitionB(u, ctx, dec) { var z = partition0(u, ctx, dec);
  if (tubFail(z) && !(V.shower[u.type]) && !V.whatIf.noShowerTry) { SHOWER_TRY = true; var z2; try { z2 = partition0(u, ctx, dec); } finally { SHOWER_TRY = false; }
    var rank = { fit: 0, below: 1, short: 2, fail: 3, skip: 4 }; if (rank[z2.status] < rank[z.status]) { z = z2; z.shower = true; z.notes.push("욕조가 안 들어가 샤워 (D-162 ①)"); } } if (z.prog && z.prog.open && z.prog.bed + z.prog.master === 0 && z.status !== "skip") { z.openOnly = true; z.notes.push("앞방만 (닫힌 침실 없음, D-160 ②)"); } return z; }
function partition0(u, ctx, dec) {
  var floor = V.bedMin[u.type] || 0, x0 = partition1(u, ctx, dec, 0, 0);
  if (x0.status === "skip" || !x0.prog) return x0;
  if (LDK_TRY && x0.status !== "fit" && !V.whatIf.ldkFull && !(x0.lsh && !V.whatIf.noLshFull)) return x0;   /* D-182 Q2: L자 주호는 건너뛰지 않음 */   /* D-179 ②: LDK 시도의 첫 풀이가 안 들어가면 침실 줄이기 · 앞방 안은 건너뛰고 예전 방식으로 (시간) */
  if (x0.status === "fit" && bedsOf(x0.prog) >= floor) {
    /* D-176 D: LDK가 하한에 못 미치면 침실 하나 줄인 안 · 앞방 안도 풀어, 침실 하한을 지키며 LDK가 더 큰 것을 고름 */
    if (x0.ldk && x0.ldk.area < x0.ldk.need && !V.whatIf.noLdkTry) { var alt = [];
      if (x0.prog.bed >= 1 && bedsOf(x0.prog) - 1 >= floor) alt.push(p1(u, ctx, dec, 1, 0));
      if (V.openRoom.max && x0.prog.bed >= 1) { var xo = p1(u, ctx, dec, 0, 1); if (xo.prog && xo.prog.open) alt.push(xo); }
      alt = alt.filter(function (y) { return y.status === "fit" && bedsOf(y.prog) >= floor && y.ldk && y.ldk.area > x0.ldk.area + 1; }).sort(function (a, b) { return b.ldk.area - a.ldk.area; });
      if (alt.length) { alt[0].notes.push("LDK " + x0.ldk.area + " < " + x0.ldk.need + "㎡ → 침실 " + bedsOf(x0.prog) + " → " + bedsOf(alt[0].prog) + (alt[0].prog.open ? " (앞방)" : "") + " (D-176 D)"); x0 = alt[0]; } }
    /* 2.7 D-332: LDK는 되는데 위계 1단 미달이면 (안방을 키우면 LDK × 1.5가 깨지는 침실 수) 침실 하나 줄인 안 · 앞방 안도 풀어, 침실 하한을 지키며 1단 미달이 적은 것 (같으면 LDK 큰 것). 끄기 whatIf.noHierDP */
    var h1 = function (y) { return y.rooms && y.rooms.length ? hierOf(y).t1.length : 9; }, hx = V.whatIf.noHierDP || V.whatIf.noHier ? 0 : h1(x0);
    if (hx && !V.whatIf.noLdkTry) { var alh = [];
      if (x0.prog.bed >= 1 && bedsOf(x0.prog) - 1 >= floor) alh.push(p1(u, ctx, dec, 1, 0));
      if (V.openRoom.max && x0.prog.bed >= 1 && !x0.prog.open) { var xh = p1(u, ctx, dec, 0, 1); if (xh.prog && xh.prog.open) alh.push(xh); }
      alh = alh.filter(function (y) { return y.status === "fit" && bedsOf(y.prog) >= floor && h1(y) < hx; }).sort(function (a, b) { return h1(a) - h1(b) || (b.ldk ? b.ldk.area : 0) - (a.ldk ? a.ldk.area : 0); });
      if (alh.length) { alh[0].notes.push("위계 1단 미달 " + hx + " → " + h1(alh[0]) + ": 침실 " + bedsOf(x0.prog) + " → " + bedsOf(alh[0].prog) + (alh[0].prog.open ? " (앞방)" : "") + " (D-332)"); x0 = alh[0]; } }
    if (floor) x0.checks.push({ id: "bed_min", ok: true, slack: bedsOf(x0.prog) - floor, kind: "hard" }); return x0; }   /* 앞방은 하한·들어감을 채우는 수단일 때만 (D-158 ②) */
  var cfg = [], add = function (op, x) { cfg.push({ op: op, k: 0, n: bedsOf(x.prog), x: x }); for (var k = 1; k <= 2 && x.prog.bed - k >= 0 && bedsOf(x.prog) - k >= 1; k++) cfg.push({ op: op, k: k, n: bedsOf(x.prog) - k, x: null }); };
  add(0, x0);
  if (V.openRoom.max) { var x1 = p1(u, ctx, dec, 0, 1); if (x1.prog && x1.prog.open) add(1, x1); }
  cfg.sort(function (a, b) { return b.n - a.n || a.op - b.op || a.k - b.k; });
  var below = null;
  for (var i = 0; i < cfg.length; i++) { var c = cfg[i], y = c.x || p1(u, ctx, dec, c.k, c.op);
    if (y.status !== "fit") continue;
    if (c.k) y.notes.push("칸막이 모자람 → 침실 " + c.k + "개 줄임");
    if (bedsOf(y.prog) >= floor) { if (floor) y.checks.push({ id: "bed_min", ok: true, slack: bedsOf(y.prog) - floor, kind: "hard" }); return y; }
    below = y; break; }
  var z = below || x0;
  if (floor) z.checks.push({ id: "bed_min", ok: bedsOf(z.prog) >= floor, slack: bedsOf(z.prog) - floor, kind: "hard" });
  if (z.status === "fit" && bedsOf(z.prog) < floor) { z.status = "below"; z.notes.push("침실 " + bedsOf(z.prog) + " < 하한 " + floor + " (D-158)"); }
  return z;
}
/* 2.7 D-332: 위계 비용은 두 번째 풀이에만. 먼저 예전대로 풀고 (HIER_DP 끔), 들어감인데 위계 1단 미달이면 hierPen을 켜 다시 풀어 (상태 → 1단 수 → 비용) 나은 쪽.
   처음부터 켜면 언덕 오르기 길이 바뀌어 다른 hard에 걸리는 주호가 생김 (첫 측정 둔각 150 링 892:1 앞방 안 침실 access −900) */
var HIER_DP = false;
function partition1(u, ctx, dec, dropBeds, open) { HIER_DP = false; var x = partition1H(u, ctx, dec, dropBeds, open);
  if (V.whatIf.noHierDP || V.whatIf.noHier || x.status !== "fit" || !x.rooms || !x.rooms.length || !hierOf(x).t1.length) return x;
  var y; HIER_DP = true; try { y = partition1H(u, ctx, dec, dropBeds, open); } finally { HIER_DP = false; }
  var kx = [RANK7[x.status], hierOf(x).t1.length], ky = [RANK7[y.status], y.rooms && y.rooms.length ? hierOf(y).t1.length : 9];
  if (ky[0] < kx[0] || ky[0] === kx[0] && ky[1] < kx[1]) { y.hierDP = true; y.notes.push("위계 1단을 칸막이 비용에 넣어 다시 풂 (D-332)"); return y; } return x; }
function partition1H(u, ctx, dec, dropBeds, open) {
  var d = ctx.d, Wl = u.wall || ctx.wall || V.wall, out = { key: u.key, type: u.type, status: "fit", rooms: [], strips: [], checks: [], vF: null, vH: null, struct: null, cost: 0, notes: [], moves: 0, prog: null };
  if (!dec || (dec.status !== "assigned" && dec.status !== "tight")) { out.status = "skip"; return out; }
  var ref = u.door ? u.door.s : u.parts[0][0].s, polys = u.parts.map(function (P) { return unwrap(P, ref, ctx.L); }), door = u.door ? { s: ref, v: u.door.v } : null;
  var t = u.type, MA = V.minA;
  var bodyIx = dec.rooms.filter(function (r) { return r.kind === "living"; })[0].part, bp = dec.parts[bodyIx];
  var slabs = []; polys.forEach(function (P) { slabsOf(P).forEach(function (x) { slabs.push(x); }); }); slabs.sort(function (a, b) { return a.s0 - b.s0 || a.v0 - b.v0; });
  if (V.whatIf.slabUnion || (EXT && !V.whatIf.noSlabUnion)) slabs = slabUnion(slabs);   /* D-328 ⓪ 시험: 조각마다 슬랩 → 합집합 슬랩 (같은 s 구간에서 v로 맞닿은 조각을 한 슬랩으로) */
  var uv0 = Math.min.apply(null, slabs.map(function (x) { return x.v0; })), uv1 = Math.max.apply(null, slabs.map(function (x) { return x.v1; })), UH = uv1 - uv0;
  var US0 = Math.min.apply(null, slabs.map(function (x) { return x.s0; })), US1 = Math.max.apply(null, slabs.map(function (x) { return x.s1; }));
  /* 외벽 길이 (가로 선 v = 0 · 중정 선 v = d에 닿는 슬랩 길이) */
  var E = 0; if (EXT && V.whatIf.extProg) slabs.forEach(function (x) { extFaces(x).forEach(function (f) { E += f.hi - f.lo; }); }); else slabs.forEach(function (x) { if (Math.abs(x.v0 - E0) < 5) E += x.s1 - x.s0; if (Math.abs(x.v1 - E1) < 5) E += x.s1 - x.s0; });
  var threeRow = UH >= V.fullDepth.v * d && !V.whatIf.oneRow, frontHigh = u.balc === "court";
  /* ---- 방 수 (D-153) ---- */
  var P = programFor(u.net || 0, E, US1 - US0, t, open); if (dropBeds) { P.bed -= dropBeds; P.why.push("칸막이 모자람 → 침실 " + dropBeds + "개 줄임"); if (P.bed + P.master <= 1 && P.bath > 1) P.bath = 1; } out.prog = { master: P.master, bed: P.bed, open: P.open, bath: P.bath, dress: P.dress, alpha: P.alpha, base: P.base, ext: Math.round(E), why: P.why };
  if (P.why.length) out.notes.push("방 수 " + P.base + " → " + bedsOf(P) + " (" + P.why[0] + ")");
  var rooms = [], R0 = function (name, kind, minA, first) { var r = { name: name, kind: kind, minA: minA }; if (first) r.first = true; rooms.push(r); return r; };
  var Lr = R0(threeRow ? "거실" : "거실·주방", "living", (MA.living[t] || MA.living[85]) + (threeRow ? 0 : (MA.kitchen[t] || MA.kitchen[85])));
  if (u.bend != null) Lr.bendS = unwrap([{ s: u.bend, v: 0 }], ref, ctx.L)[0].s;
  var Kr = threeRow ? R0("주방/식당", "kitchen", MA.kitchen[t] || MA.kitchen[85]) : null;
  if (threeRow && t >= V.lvW.from && !V.whatIf.noLvW) Lr.wTgt = V.lvW.v;   /* D-180 Q4 */
  var needT = V.ldkMin[t] || V.ldkMin[85], Lsh = slabs.some(function (x) { return x.v1 - x.v0 < V.fullDepth.v * d - 5; });   /* D-180 Q1: L자 주호 (얕은 몸통이 있음) */
  out.lsh = Lsh; var legW = Lsh ? Math.max.apply(null, [0].concat(slabs.filter(function (x) { return x.v1 - x.v0 >= V.fullDepth.v * d - 5; }).map(function (x) { return x.s1 - x.s0; }))) : null;   /* D-182 B: 전 깊이 다리 폭 */
  /* D-176 A (hard, mine): LDK 축. 거실 바로 뒤 가운데 줄 + 뒤 줄 = 주방/식당 (거실과 같은 베이, 트임). 가운데 줄 몫 Kh와 뒤 줄 몫 Kr을 거실 양 끝 (La, Lb)에 고정하고 출력에서 한 방으로 합침 */
  var LDK = !!Kr && V.ldk !== false && !V.whatIf.kitFront, Kh = null;
  if (LDK) { Lr.ldkHub = Kr.ldkHub = true; Kh = R0("주방/식당", "kitchen", 0); Kh.ldkHub = true; Kh.part = true; Kh.allowGap = true; Kr.minA = 0; Kr.allowGap = true; }   /* 현관 상자가 주방 자리에 걸리면 현관이 LDK로 바로 열림 */
  var entry = R0("현관", "entry", MA.entry);
  var B1 = R0("욕실", "bath", MA.bath, true); if ((V.shower[t] || (V.whatIf.shower && V.whatIf.shower[t])) && !(V.whatIf.tub && V.whatIf.tub[t]) || SHOWER_TRY) B1.shower = true;   /* D-162 ①: 욕조가 안 들어가면 샤워로 다시 */   /* D-160 ①: 45형 샤워 기본 (whatIf.tub = 욕조로 되돌린 비교) */
  if (P.master) R0("안방", "master", MA.master);
  for (var bi = 0; bi < P.bed; bi++) R0("침실" + (bi + (P.master ? 2 : 1)), "bed", MA.bed);
  var OR = P.open ? R0("앞방", "bed", V.openRoom.minA) : null; if (OR) { OR.open = true; out.notes.push("앞방 (미닫이로 거실과 트임, D-158)"); }
  if (P.bath > 1) R0(V.whatIf.enOff ? "욕실2" : "부부욕실", V.whatIf.enOff ? "bath" : "bath_en", V.minA2.bath_en);
  if (P.dress) R0("드레스룸", "dress", V.minA2.dress);
  if (P.alpha) R0("알파룸", "alpha", V.minA2.alpha);
  if (!threeRow) out.notes.push("얕은 주호: 줄 하나 · 거실·주방 한 칸 (허브)");
  var home = door ? doorHome(dec.parts, door) : null;
  if (door) { entry.door = door; entry.doorEdge = home ? home.edge : "v"; }
  /* ---- 현관 먼저 (D-156): 문 자리에 현관 상자를 놓고, 줄은 그 둘레로 자른다 ---- */
  var EB = null;
  if (door && home) { var hp = dec.parts[home.part], EBr = V.entryBox.reach, EBs = V.entryBox.side, fitIn = function (c, lo, hi, half) { var a = Math.max(lo, c - half), b = Math.min(hi, a + 2 * half); a = Math.max(lo, b - 2 * half); return [a, b]; };
    if (home.edge === "s") { var inS = Math.abs(door.s - hp.s0) < Math.abs(door.s - hp.s1), vv2 = fitIn(door.v, hp.v0, hp.v1, EBs / 2);
      EB = { s0: inS ? door.s : door.s - EBr, s1: inS ? door.s + EBr : door.s, v0: vv2[0], v1: vv2[1] }; }
    else { var inV = Math.abs(door.v - hp.v0) < Math.abs(door.v - hp.v1), ss2 = fitIn(door.s, hp.s0, hp.s1, EBs / 2);
      EB = { s0: ss2[0], s1: ss2[1], v0: inV ? door.v : door.v - EBr, v1: inV ? door.v + EBr : door.v }; } }
  if (EB) { var cut = []; slabs.forEach(function (x) { var a = Math.max(x.s0, EB.s0), b = Math.min(x.s1, EB.s1);
      if (b - a < 5 || Math.min(x.v1, EB.v1) - Math.max(x.v0, EB.v0) < 5) { cut.push(x); return; }
      if (a > x.s0 + 5) cut.push({ s0: x.s0, s1: a, v0: x.v0, v1: x.v1 }); if (b < x.s1 - 5) cut.push({ s0: b, s1: x.s1, v0: x.v0, v1: x.v1 });
      if (EB.v0 > x.v0 + 5) cut.push({ s0: a, s1: b, v0: x.v0, v1: EB.v0 }); if (EB.v1 < x.v1 - 5) cut.push({ s0: a, s1: b, v0: EB.v1, v1: x.v1 }); });
    slabs = cut.sort(function (a, b) { return a.s0 - b.s0 || a.v0 - b.v0; }); entry.fixed = true; entry.zone = "X"; entry.zones = ["X"]; }
  var entrySideHi = door ? door.s > (bp.s0 + bp.s1) / 2 : false;
  var sideWall = function (v) { return (Math.abs(v - uv0) < 5 || Math.abs(v - uv1) < 5) && (Math.abs(v - E0) < 5 || Math.abs(v - E1) < 5) ? Wl.ext : Wl.party; };
  var BANDC = new Map(), band = function (v0, v1, row) { var bk = v0 + "," + v1 + "," + row; if (BANDC.has(bk)) return BANDC.get(bk); var bb = band0(v0, v1, row); BANDC.set(bk, bb); return bb; };   /* D-173: 같은 줄 범위 = 같은 띠 (계산 기억을 이어 씀) */
  var band0 = function (v0, v1, row) { var all = clipSlabs(slabs, v0, v1), lost = 0;
    /* 현관 상자가 줄 가운데를 자르면 같은 s 구간에 조각이 둘 → 깊은 쪽만 띠에, 나머지는 자투리 */
    var keep = []; all.forEach(function (x) { var o = keep.filter(function (y) { return Math.min(x.s1, y.s1) - Math.max(x.s0, y.s0) > 5; })[0];
      if (!o) keep.push(x); else if (x.v1 - x.v0 > o.v1 - o.v0) { lost += (o.s1 - o.s0) * (o.v1 - o.v0) / 1e6; keep[keep.indexOf(o)] = x; } else lost += (x.s1 - x.s0) * (x.v1 - x.v0) / 1e6; });
    var sl = keep.filter(function (x) { return x.v1 - x.v0 >= V.sliver.v; }).sort(function (a, b) { return a.s0 - b.s0; });
    keep.forEach(function (x) { if (x.v1 - x.v0 < V.sliver.v) lost += (x.s1 - x.s0) * (x.v1 - x.v0) / 1e6; }); if (!sl.length) return null;
    return { slabs: sl, S0: Math.min.apply(null, sl.map(function (x) { return x.s0; })), S1: Math.max.apply(null, sl.map(function (x) { return x.s1; })), v0: v0, v1: v1,
      wallV0: (Math.abs(v0 - uv0) < 5) ? sideWall(v0) : Wl.nonlb, wallV1: (Math.abs(v1 - uv1) < 5) ? sideWall(v1) : Wl.nonlb,
      xx: !!EXT, extV0: Math.abs(v0 - uv0) < 5 && (Math.abs(v0 - E0) < 5 || Math.abs(v0 - E1) < 5), extV1: Math.abs(v1 - uv1) < 5 && (Math.abs(v1 - E0) < 5 || Math.abs(v1 - E1) < 5), row: row, W: Wl, lost: lost }; };
  var bands = function (vF, vH) { if (!threeRow) return { F: band(uv0, uv1, "F") };
    var f0 = frontHigh ? uv1 - vF : uv0, f1 = frontHigh ? uv1 : uv0 + vF, h0 = frontHigh ? f0 - vH : f1, h1 = frontHigh ? f0 : f1 + vH, r0 = frontHigh ? uv0 : h1, r1 = frontHigh ? h0 : uv1;
    return { F: band(f0, f1, "F"), H: vH > 0 ? band(h0, h1, "H") : null, R: band(r0, r1, "R") }; };
  rooms.forEach(function (r) { var k = r.kind; if (r.fixed) return; if (r === Kh) { r.zones = ["H"]; return; }
    r.zones = !threeRow || r.open ? ["F"] : k === "living" ? ["F"] : k === "kitchen" ? (V.whatIf.kitFront ? ["R", "F"] : ["R"]) : k === "entry" ? ["H", "R"] : (k === "master" || k === "bed") ? ["F", "R"] : (k === "bath" || k === "bath_en" || k === "dress") ? ["H", "R"] : k === "alpha" ? ["R", "H"] : ["F"]; });
  /* 시작 배정 (ai): 앞 줄에 거실 + 안방 + 침실 (몸통 폭만큼) · 나머지 침실 뒤 줄 · 현관·습식·드레스룸 가운데 줄 */
  var fLeft = (bp.s1 - bp.s0) - V.bay.living;
  rooms.forEach(function (r) { if (r.fixed) return; var k = r.kind, z = r.zones[0];
    if (r.open) { z = "F"; fLeft -= V.openRoom.w; }
    else if (threeRow && (k === "master" || k === "bed")) { var need = V.bay[k]; if (fLeft >= need) { z = "F"; fLeft -= need; } else z = "R"; }
    if (threeRow && (k === "bath" || k === "bath_en" || k === "dress" || k === "entry")) z = "H";
    if (r === Kh) z = "H";
    r.zone = z; });
  var cache = new Map(), Q = true, qBest = null, edgesV = [], fixedOrd = null;
  slabs.forEach(function (x) { [x.v0, x.v1].forEach(function (e) { if (e > uv0 + 1500 && e < uv1 - 1500 && edgesV.indexOf(e) < 0) edgesV.push(e); }); }); if (door && door.v > uv0 + 1500 && door.v < uv1 - 1500 && edgesV.indexOf(Math.round(door.v)) < 0) edgesV.push(Math.round(door.v));
  rooms.forEach(function (r) { r.__id = ++RID; });
  /* 복도 (뼈대, D-154 ②) · 수납 (K5 ①): 가운데 줄이 있으면 복도는 늘 있음, 수납은 있어도 되고 없어도 됨 */
  var HALL = { name: "복도", kind: "hall", minA: 0, __id: ++RID }, HALLF = { name: "복도", kind: "hall", minA: 0, __id: ++RID }, STORE = { name: "수납", kind: "store", minA: 0, __id: ++RID }, FSTORE = { name: "수납", kind: "store", minA: 0, front: true, __id: ++RID }, UTIL = { name: "다용도실", kind: "store", minA: 0, __id: ++RID }, HALL2 = { name: "복도2", kind: "hall", minA: 0, __id: ++RID };   /* HALL2: D-176 A, LDK 반대쪽 침실 동으로 가는 복도 (LDK 주방 몫에 붙음) */   /* UTIL: D-176 A 뒤 줄 채움 (LDK 축이면 뒤 줄이 주방 양옆으로 나뉨) */   /* FSTORE: 앞 줄 수납 (D-162 ②) */
  var sig = function (list) { return list.map(function (r) { return r.__id; }).join(","); };
  var ordF = function (list) { var M = list.filter(function (r) { return r.kind === "master"; }), B = list.filter(function (r) { return r.kind === "bed" && !r.open; }), Op = list.filter(function (r) { return r.open; }), L = list.filter(function (r) { return r.kind === "living"; }), O = list.filter(function (r) { return ["master", "bed", "living"].indexOf(r.kind) < 0; });
    var nextL = function (q) { if (!Op.length) return true; var i = q.indexOf(Op[0]), j = q.indexOf(Lr); return i < 0 || j < 0 || Math.abs(i - j) === 1; };   /* 앞방은 거실 바로 옆 (D-158) */
    if (!threeRow) { var o2 = [], seen = {}, hasE = list.indexOf(entry) >= 0; perms(B.concat(Op).concat(O).concat(M).filter(function (r) { return r !== entry; })).forEach(function (p) { for (var e = 0; e <= (hasE ? p.length : 0); e++) for (var li = 0; li <= p.length; li++) { var q = p.slice(); q.splice(li, 0, Lr); if (hasE) q.splice(e + (e > li ? 1 : 0), 0, entry); var k = q.map(kk).join(","); if (!seen[k] && j14ok(q) && nextL(q)) { seen[k] = 1; o2.push(q); } } }); return o2; }
    var K2 = O.filter(function (r) { return r.kind === "kitchen"; }), O2 = O.filter(function (r) { return r.kind !== "kitchen"; });
    if (K2.length) { /* 시험 (kitFront): 주방이 앞 줄이면 거실 바로 옆 */ return [[K2[0]].concat(L), L.concat([K2[0]])].map(function (LL) { var q = M.length ? B.concat(Op).concat(LL).concat(M).concat(O2) : LL.concat(Op).concat(B).concat(O2); return entrySideHi ? q.slice().reverse() : q; }); }
    var seqs = M.length ? [B.concat(Op).concat(L).concat(M).concat(O)] : Op.length ? [Op.concat(L).concat(B).concat(O), L.concat(Op).concat(B).concat(O)] : [L.concat(B).concat(O)];
    /* D-162 ② (mine): 앞방이 있으면 앞방의 거실 반대쪽에 앞 줄 수납 칸을 둔 순서도 (앞방 폭 2.7m 넘는 몫을 받음, K5 ①). 비용으로 고름 */
    if (Op.length && FRONT_ST) seqs.slice().forEach(function (q) { var i = q.indexOf(Op[0]), j = q.indexOf(Lr); if (i < 0 || j < 0) return; var q2 = q.slice(); q2.splice(i < j ? i : i + 1, 0, FSTORE); seqs.push(q2); });
    /* D-180 Q1: LDK · L자 주호면 거실 (+ 앞방)을 줄 양 끝에 둔 순서도 (사례 순서 규칙을 어긴 수만큼 wt.seq 감점). 0번 = 현관 쪽 */
    if (LDK && Lsh && !V.whatIf.noSeqVar) seqs.slice().forEach(function (q) { var Sm = q.filter(function (r) { return BAYK[r.kind] || r.open; }), Ot = q.filter(function (r) { return !(BAYK[r.kind] || r.open); }), rest = Sm.filter(function (r) { return r !== Lr && !r.open; });
      [Op.concat(L), L.concat(Op)].forEach(function (blk, bi) { var q2 = bi ? blk.concat(rest).concat(Ot) : rest.concat(blk).concat(Ot), S2 = q2.filter(function (r) { return BAYK[r.kind] || r.open; }), im = S2.indexOf(M[0]), il = S2.indexOf(Lr), br = 0;
        if (M.length && im !== S2.length - 1) br++; if (M.length && Math.abs(im - il) !== 1) br++; if (S2.length >= 3 && S2[0] === Lr) br++; if (!br) return; q2.pen = V.wt.seq * br; seqs.push(q2); }); });
    return seqs.map(function (seq) { if (!entrySideHi) return seq; var rv = seq.slice().reverse(); if (seq.pen) rv.pen = seq.pen; return rv; }); };
  var ordGen = function (list) { var o = [], seen = {}, ks = function (p) { return p.map(kk).join(","); };
    perms(list).forEach(function (p) { var k = ks(p); if (seen[k] || !j14ok(p)) return; seen[k] = 1; o.push(p); }); if (!o.length) o = perms(list).slice(0, 12);
    return o; };
  /* 가운데 줄 순서 (D-154 뼈대): 현관 쪽부터 [현관] 복도 … 나머지 … [수납]. 복도 끝은 거실 칸에 900 걸치게 고정 (pin) */
  var withHall = false;
  var ordH = function (list, hall, anyPos) { var E = list.filter(function (r) { return r === entry; }), rest = list.filter(function (r) { return r !== entry; }), o = [], seen = {};
    if (anyPos && hall) { /* D-171 ① free: 복도를 줄 안 아무 자리에 (현관이 주호 가운데 깊이 · 가운데 길이에 있을 때 현관 쪽 끝이 따로 없음). 수납은 양 끝 중 하나 */
      perms(rest).forEach(function (p) { for (var hi = 0; hi <= p.length; hi++) [0, 1, 2].forEach(function (st2) { var q = p.slice(); q.splice(hi, 0, HALLF); q = E.concat(q); if (st2 === 1) q.push(STORE); if (st2 === 2) q.unshift(STORE); var k = q.map(kk).join(","); if (seen[k] || !j14ok(q)) return; seen[k] = 1; o.push(q); }); });
      return LDK ? addHall2(o).slice(0, 160) : o.slice(0, 96); }
    [false, true].forEach(function (st2) { perms(rest).forEach(function (p) { var q = E.concat(hall ? [HALL] : []).concat(p).concat(st2 ? [STORE] : []); if (!q.length) return; var k = q.map(kk).join(","); if (seen[k] || !j14ok(q)) return; seen[k] = 1; o.push(entrySideHi ? q.slice().reverse() : q); }); });
    return LDK ? addHall2(o).slice(0, 96) : o.slice(0, 48); };
  /* D-176 A: 복도2 = LDK 주방 몫 바로 옆 (현관 반대쪽 침실 동으로) */
  var addHall2 = function (o) { if (!HALL2.tgt || (HALL2.tgt.L == null && HALL2.tgt.R == null)) return o;   /* 거실에서 먼 침실이 없으면 복도2 안 만듦 (시간) */
    var out2 = [], sn = {}; o.forEach(function (q) { out2.push(q); var ki = q.indexOf(Kh); if (ki < 0) return; [ki, ki + 1].forEach(function (pos2) { var q2 = q.slice(); q2.splice(pos2, 0, HALL2); var k2 = q2.map(function (r) { return r.__id; }).join(","); if (!sn[k2]) { sn[k2] = 1; out2.push(q2); } }); }); return out2; };
  var solveZone = function (z, list, st, extraKey) { if (!list.length) return { cost: 0, cuts: st ? [st.S0, st.S1] : null, rooms: [] }; if (!st) return null;
    var key = (Q ? "q" : "f") + z + "|" + sig(list) + "|" + st.v0 + "," + st.v1 + "|" + (extraKey || ""); if (cache.has(key)) return cache.get(key);
    var ords;
    if (!Q && fixedOrd && fixedOrd[z]) ords = [fixedOrd[z]];
    else if (z === "H") { ords = ordH(list, withHall, String(extraKey).indexOf("free") === 0); }
    else if (z === "R" && LDK) { var oR = [], seenR = {}; ordGen(list).forEach(function (p) { var kx = p.indexOf(Kr), cand = [-1, 0, p.length].concat(kx >= 0 ? [kx, kx + 1] : []).filter(function (x, i, A) { return A.indexOf(x) === i; });   /* 다용도실 = 줄 양 끝 또는 주방 바로 옆 (시간) */
    cand.forEach(function (ui) { var q = p.slice(); if (ui >= 0) q.splice(ui, 0, UTIL); var kq = q.map(kk).join(","); if (!seenR[kq]) { seenR[kq] = 1; oR.push(q); } }); }); ords = oR.slice(0, 64); }
    else ords = (z === "F" ? ordF(list) : ordGen(list)).slice(0, 24);
    var S = stripSolve(ords, st, Q ? 3 * V.step.coarse : V.step.coarse, z === "H" && String(extraKey).indexOf("free") === 0 ? 8 : 0); cache.set(key, S || null); return S || null; };
  var rowPen = function (dep, rg) { return dep < rg[0] ? rg[0] - dep : dep > rg[1] ? dep - rg[1] : 0; };
  HALL.viaLDK = HALLF.viaLDK = !!LDK; if (EB) HALL.touchEB = HALLF.touchEB = [{ s0: EB.s0, s1: EB.s1, v0: EB.v0, v1: EB.v1 }];
  var EG = EB ? [{ r: entry, a: EB.s0, b: EB.s1, st: null, pcs: [{ s0: EB.s0, s1: EB.s1, v0: EB.v0, v1: EB.v1 }] }] : [];
  var evalAssign = function () {
    var by = { F: [], H: [], R: [] }; rooms.forEach(function (r) { if (!r.fixed) by[r.zone].push(r); });
    var best = null;
    var tryD = function (vF, vH) { if (threeRow && (vF < 2000 || UH - vF - vH < 2000)) return; if (vH === 0 && by.H.length) return; var B = bands(vF, vH); tryD1(vF, vH, false, B); if (threeRow && vH > 0 && V.hallFree !== false) tryD1(vF, vH, true, B); };   /* 두 안이 띠 (계산 기억)를 같이 씀, 복도는 HALL · HALLF 따로 */
    var tryD1 = function (vF, vH, free, B) { var F = solveZone("F", by.F, B.F); if (!F) return;
      /* D-187 ② (mine 추천안): 주방 상자 = 주방 조각 하나에 조리대 1.8m + 작업 통로 (조리대 0.7 + 앞 1.04 = 1.74m)가 주방 안에 들어감 (트인 거실로 넘기지 않음, 통로 막힘 측정). 모자란 길이 합 (mm, 가장 나은 조각 · 방향), 감점 */
      var kitBoxShort = function (Rz) { var best = 1e9, need = V.kitBox; [[H, B.H, Kh], [Rz, B.R, Kr], [F, B.F, Kr]].forEach(function (q) { if (!q[0] || !q[1] || !q[2]) return; var i3 = q[0].rooms.indexOf(q[2]); if (i3 < 0) return; var L = q[0].cuts[i3 + 1] - q[0].cuts[i3] - 100, Dp = q[1].v1 - q[1].v0 - 150;
          best = Math.min(best, Math.max(0, need.len - L) + Math.max(0, need.dep - Dp), Math.max(0, need.len - Dp) + Math.max(0, need.dep - L)); }); return best >= 1e9 ? 0 : best; };
      var ldkShort = function (Rz) { var Li3 = F.rooms.indexOf(Lr), a3 = roomEval(Lr, F.cuts[Li3], F.cuts[Li3 + 1], B.F, false).net;   /* LDK 넓이 추정 = 거실 + 주방 몫 (안목) */
        [[H, B.H, Kh], [Rz, B.R, Kr]].forEach(function (q) { if (!q[0] || !q[1]) return; var i3 = q[0].rooms.indexOf(q[2]); if (i3 >= 0) a3 += roomEval(q[2], q[0].cuts[i3], q[0].cuts[i3 + 1], q[1], false).net; }); return Math.max(0, needT - a3); };
      var c = F.cost, H = null, R = null; ["F", "H", "R"].forEach(function (k) { if (B[k]) c += V.wt.residue * B[k].lost; });
      if (threeRow) { c += V.wt.row * rowPen(vF, V.rowObs.front) / 1000;
        var Li = F.rooms.indexOf(Lr), La = F.cuts[Li], Lb = F.cuts[Li + 1]; if (Kr && !LDK) { Kr.alignA = Kr.zone === "R" ? La : null; Kr.alignB = Kr.zone === "R" ? Lb : null; }
        if (LDK) { /* 복도2 목표: 거실 양옆 앞 줄 방 중 거실에 안 붙은 가장 먼 방에 1.0m 맞닿을 때까지 */ var fr2 = F.rooms.map(function (r, i) { return { r: r, a: F.cuts[i], b: F.cuts[i + 1], i: i }; }), lo2 = fr2.filter(function (q) { return q.i < Li - 1; }), hi2 = fr2.filter(function (q) { return q.i > Li + 1; });
          HALL2.tgt = { La: La, Lb: Lb, L: lo2.length ? lo2[0].b - V.doorIn.open : null, R: hi2.length ? hi2[hi2.length - 1].a + V.doorIn.open : null };
          /* D-180 Q2: 주방 몫은 거실 뒤를 덮고 (hard) 옆 칸으로 넘쳐도 됨 (감점, LDK 미달 추정만큼은 이득). 예전 핀 (D-176 A)은 쓰지 않음 */
          var khA = B.H ? Math.max(La, B.H.S0) : La, khB = B.H ? Math.min(Lb, B.H.S1) : Lb, rbA = B.R ? Math.max(La, B.R.S0) : 0, rbB = B.R ? Math.min(Lb, B.R.S1) : 0, rbL = B.R ? rbB - rbA : 0;
          var lvNet = roomEval(Lr, La, Lb, B.F, false).net, est = lvNet + Math.max(0, khB - khA) * (B.H ? B.H.v1 - B.H.v0 : 0) / 1e6 * 0.9 + (rbL >= 1500 ? rbL * (B.R.v1 - B.R.v0) / 1e6 * 0.9 : 0), gain = V.whatIf.noSpill ? 0 : Math.max(0, needT - est);
          Kh.pinA = Kh.pinB = Kr.pinA = Kr.pinB = null; Kh.cov = { a: khA, b: khB, hard: true, gain: gain, max: V.whatIf.noSpill ? 0 : null }; Kr.cov = rbL >= 1500 ? { a: rbA, b: rbB, hard: true, gain: gain } : null; }   /* 주방 두 몫을 거실 양 끝에 고정 (hard). 그 줄이 거실 폭을 다 못 덮으면 (코어가 들어온 L자 주호) 덮는 만큼만 */
        if (vH > 0) { if (!B.H) return;
          /* 뼈대: 복도는 현관 쪽 끝에서 거실 칸까지 (거실과 900 겹침). 거실이 현관 쪽 끝이면 복도 없음 (거실·주방 허브) */
          HALL.pinA = HALL.pinB = null; var hEnd = LDK ? (entrySideHi ? Lb : La) : entrySideHi ? Math.min(Lb - V.doorIn.room, (La + Lb) / 2) : Math.max(La + V.doorIn.room, (La + Lb) / 2), hLen = entrySideHi ? B.H.S1 - hEnd : hEnd - B.H.S0;
          withHall = hLen >= V.hall.w + (by.H.indexOf(entry) >= 0 ? 1500 : 0) + (EB && EB.v1 > B.H.v0 + 5 && EB.v0 < B.H.v1 - 5 ? EB.s1 - EB.s0 : 0); if (withHall) { if (entrySideHi) HALL.pinA = hEnd; else HALL.pinB = hEnd; }
          /* D-171 ①: free = 복도 끝을 거실에 묶지 않은 안 (이어짐은 넓이 우선 탐색이 봄). 두 안을 끝까지 따로 평가 */
          if (free) { if (B.H.S1 - B.H.S0 < V.hall.w + 300) return; withHall = true; HALLF.reach = [La, Lb]; HALLF.reachAdj = LDK; }
          H = solveZone("H", by.H, B.H, (free ? "free:" + La + "," + Lb : withHall + ":" + hEnd + ":" + La + "," + Lb) + (LDK ? "|" + HALL2.tgt.L + "," + HALL2.tgt.R : "")); if (!H) return; c += H.cost; }
        var listR = by.R, noKr = by.R.filter(function (r) { return r !== Kr; }), khS = null;
        if (LDK) { var kix = H ? H.rooms.indexOf(Kh) : -1; khS = kix >= 0 ? [H.cuts[kix], H.cuts[kix + 1]] : null;
          var khSp = khS ? (Math.max(0, Kh.cov.a - khS[0]) + Math.max(0, khS[1] - Kh.cov.b)) * (B.H.v1 - B.H.v0) / 1e6 : 0, rem = Math.max(0, Kh.cov.gain - khSp);
          if (Kr.cov) Kr.cov.gain = rem;
          else if (B.R && khS && !V.whatIf.noKrSide) Kr.cov = { a: La, b: Lb, hard: false, ovMin: V.doorIn.open, ovA: khS[0], ovB: khS[1], gain: rem };   /* D-180 Q3 (가): 거실 뒤 뒤 줄이 막히면 (현관 상자 · 코어) 주방 뒤 몫은 옆 칸 뒤 줄로, 가운데 줄 몫과 1.0m 이상 트임 */
          else listR = noKr; }
        var rk = function (lst) { var Rz = solveZone("R", lst, B.R, La + "," + Lb + (Kr.cov ? "|" + [Kr.cov.a, Kr.cov.b, Kr.cov.ovA, Kr.cov.ovB, Math.round((Kr.cov.gain || 0) * 10)].join(",") : "")); return Rz; };
        R = rk(listR); if (LDK && Kr.cov && !Kr.cov.hard) { var R2 = rk(noKr), tq = function (Rz) { return Rz ? Rz.cost + V.wt.ldk * ldkShort(Rz) : 1e18; }; if (R2 && tq(R2) < tq(R) - 1e-9) { R = R2; listR = noKr; } }   /* 옆 칸 뒤 몫이 비싸면 예전처럼 가운데 줄 몫만 */
        if (!R) return; c += R.cost + V.wt.row * rowPen(UH - vF - vH, V.rowObs.rear) / 1000;
        if (Kr && !V.whatIf.noLdkSearch) c += V.wt.ldk * ldkShort(R);
        if (Kr && !V.whatIf.noKitBox) c += V.kitBox.w * kitBoxShort(R) / 1000; }   /* D-180 Q1: 탐색 비용에 LDK 미달 (추정). 예전 방식도 (거실 폭 목표와 함께 쓰면 앞방 안이 LDK를 못 키움, 측정) */
      var G = geomOf(F, B.F).concat(geomOf(H, B.H)).concat(geomOf(R, B.R)).concat(EG), ac = accessOf(G, false).cost;
      if (H && H.alts && H.alts.length > 1) { var GFR = geomOf(F, B.F).concat(geomOf(R, B.R)).concat(EG), bestH = H, bestT = H.cost + ac;
        H.alts.forEach(function (A) { if (A === H) return; var t2 = A.cost + accessOf(GFR.concat(geomOf(A, B.H)), false).cost; if (t2 < bestT - 1e-9) { bestT = t2; bestH = A; } });
        if (bestH !== H) { c += bestH.cost - H.cost; H = bestH; G = GFR.concat(geomOf(H, B.H)); ac = bestT - bestH.cost; } }
      c += ac; var acRet = ac; c += hierPen(G);   /* 2.7 D-332: 위계 1단 안방 ≥ 침실 + 1㎡ (줄 배정 · 줄 경계) */
      /* D-176 Q-60 ①: 몸통 내력벽 사이 > 5.4m = 큰 감점 (탐색 안). 내력선 = 모든 줄 칸막이가 맞는 s (50mm 안) */
      if (threeRow && V.wt.span2) { var SSt = [[F, B.F], [H, B.H], [R, B.R]].filter(function (x) { return x[0] && x[0].cuts; }), crs = F.cuts.slice(1, -1).filter(function (x) { return x > bp.s0 + 10 && x < bp.s1 - 10 && SSt.every(function (q) { return x < q[1].S0 + 10 || x > q[1].S1 - 10 || q[0].cuts.some(function (y) { return Math.abs(x - y) <= 50; }); }); });
        var spk = structPick(bp.s0, bp.s1, crs); spk.spans.forEach(function (x) { if (x > V.span.v) c += V.wt.span2 * (x - V.span.v) / 1000; }); }
      if (!best || c < best.cost - 1e-9) best = { cost: c, vF: vF, vH: vH, F: F, H: H, R: R, B: B, pin: [HALL.pinA, HALL.pinB], wh: withHall, reach: HALLF.reach, kp: Kh ? [Kh.cov, Kr.cov, R && R.rooms.indexOf(Kr) >= 0] : null, h2: HALL2.tgt }; return acRet; };
    if (!threeRow) tryD(UH, 0);
    else { var hs = Q || !qBest ? [0, 1200, 1500, 2400] : (qBest.vH ? [qBest.vH - 300, qBest.vH, qBest.vH + 300].filter(function (x) { return x >= 1200 && x <= 3000; }) : [0]);
      hs.forEach(function (vH) { if (Q || !qBest) { for (var vF = 2000; vF <= UH - 2000 - vH + 1; vF += 6 * V.step.coarse) tryD(vF, vH);
          edgesV.forEach(function (e) { var f = frontHigh ? uv1 - e : e - uv0; tryD(Math.round(f), vH); tryD(Math.round(f - vH), vH); }); }
        else for (var vF2 = qBest.vF - 600; vF2 <= qBest.vF + 600; vF2 += V.step.coarse) tryD(vF2, vH); });
      if (best && !Q) { var f0 = best.vF, h0 = best.vH; for (var df = -150; df <= 150; df += V.step.fine) for (var dh = h0 ? -150 : 0; dh <= (h0 ? 150 : 0); dh += V.step.fine) if ((df || dh) && (!h0 || h0 + dh >= 1200)) tryD(f0 + df, h0 + dh); } }
    if (best) { HALL.pinA = best.pin[0]; HALL.pinB = best.pin[1]; withHall = best.wh; HALLF.reach = best.reach; HALL2.tgt = best.h2; if (best.kp) { Kh.cov = best.kp[0]; Kr.cov = best.kp[1]; } }   /* 마지막으로 잰 안이 아닌 고른 안의 핀 (다듬기 · 출력이 씀) */
    return best; };
  /* 결정적 언덕 오르기: 방 하나 다른 줄로 · 두 방 줄 바꾸기 */
  var cur = evalAssign(), curC = cur ? cur.cost : 1e18, free = rooms.filter(function (r) { return r.zones.length > 1; });
  for (var pass = 0; pass < 6; pass++) { var moved = false;
    free.forEach(function (r) { r.zones.forEach(function (z) { if (z === r.zone) return; var o = r.zone; r.zone = z; var e = evalAssign(); if (e && e.cost < curC - 1e-6) { cur = e; curC = e.cost; moved = true; out.moves++; } else r.zone = o; }); });
    for (var a1 = 0; a1 < free.length; a1++) for (var a2 = a1 + 1; a2 < free.length; a2++) { var x = free[a1], y = free[a2]; if (x.zone === y.zone || x.zones.indexOf(y.zone) < 0 || y.zones.indexOf(x.zone) < 0) continue;
      var zx = x.zone; x.zone = y.zone; y.zone = zx; var e2 = evalAssign(); if (e2 && e2.cost < curC - 1e-6) { cur = e2; curC = e2.cost; moved = true; out.moves++; } else { y.zone = x.zone; x.zone = zx; } }
    if (!moved) break; }
  if (!cur) { out.status = "fail"; out.notes.push("배정 해 없음"); return out; }
  qBest = { vF: cur.vF, vH: cur.vH }; fixedOrd = { F: cur.F && cur.F.rooms, H: cur.H && cur.H.rooms, R: cur.R && cur.R.rooms }; Q = false;
  cur = evalAssign(); if (!cur) { out.status = "fail"; out.notes.push("정밀 평가 해 없음"); return out; }
  if (Kr && cur.F && !LDK) { var Li2 = cur.F.rooms.indexOf(Lr); Kr.alignA = cur.F.cuts[Li2]; Kr.alignB = cur.F.cuts[Li2 + 1]; }
  /* 모든 띠 칸막이를 함께 다듬기 (5cm, 접근 비용 포함) */
  var SS = [["F", cur.F, cur.B.F], ["H", cur.H, cur.B.H], ["R", cur.R, cur.B.R]].filter(function (x) { return x[1] && x[1].rooms.length; });
  var cuts = SS.map(function (x) { return x[1].cuts.slice(); });
  /* 2.4 D-325 (세션 4 ④, ai-draft): 세 줄 함께 다듬기 비용에 구조선 — 줄 칸막이가 맞는 자리 (구조선 후보) 중 structPick이 고른 선의 5.4m 넘음 (wt.span) + 선 위 트인 경계 길이 (wt.lbOpen, 허브끼리 · 앞방 미닫이). 줄 DP는 띠마다 따로라 줄끼리 맞음을 못 봄 → 여기서. 끄기 whatIf.noLbDP */
  var lbCost = function () { if (V.whatIf.noLbDP || V.whatIf.structOld || !cuts.length) return 0; var c0 = cuts[0].slice(1, -1).filter(function (x) { return x > bp.s0 + 10 && x < bp.s1 - 10 && cuts.every(function (cc, si) { var st = SS[si][2]; return x < st.S0 + 10 || x > st.S1 - 10 || cc.some(function (y) { return Math.abs(x - y) <= 50; }); }); });
    var GR = []; SS.forEach(function (x, si) { geomOf({ rooms: x[1].rooms, cuts: cuts[si] }, x[2]).forEach(function (g) { GR.push(g); }); });
    var oa = function (x) { var t = 0; GR.forEach(function (a, i) { GR.forEach(function (b, j) { if (j <= i) return; var ra = a.r, rb = b.r, op = (HUBK0[ra.kind] && HUBK0[rb.kind] && !ra.open && !rb.open) || (ra.open && rb.kind === "living") || (rb.open && ra.kind === "living"); if (!op) return;
      a.pcs.forEach(function (p) { b.pcs.forEach(function (q) { if (!((Math.abs(p.s1 - x) < 30 && Math.abs(q.s0 - x) < 30) || (Math.abs(p.s0 - x) < 30 && Math.abs(q.s1 - x) < 30))) return; t += Math.max(0, Math.min(p.v1, q.v1) - Math.max(p.v0, q.v0)); }); }); }); }); return t; };
    var sp = structPick(bp.s0, bp.s1, c0, oa), ov = sp.spans.reduce(function (t, x) { return t + Math.max(0, x - V.span.v); }, 0), op = sp.lines.reduce(function (t, x) { return t + oa(x); }, 0); return V.wt.span * ov / 1000 + V.wt.lbOpen * op / 1000; };
  var total = function () { var c = 0, G = []; SS.forEach(function (x, si) { var S = { rooms: x[1].rooms, cuts: cuts[si] }; for (var i = 0; i < S.rooms.length; i++) c += roomEval(S.rooms[i], S.cuts[i], S.cuts[i + 1], x[2], false).cost; G = G.concat(geomOf(S, x[2])); }); return c + accessOf(G.concat(EG), false).cost + lbCost() + hierPen(G.concat(EG)); };
  var curT = total(), it = 0, mv = true;
  while (mv && it++ < 40) { mv = false; for (var si = 0; si < cuts.length; si++) for (var ci = 1; ci < cuts[si].length - 1; ci++) for (var dl = -2; dl <= 2; dl++) { if (!dl) continue; var old = cuts[si][ci], nv = old + dl * V.step.fine; if (nv <= cuts[si][ci - 1] + 10 || nv >= cuts[si][ci + 1] - 10) continue; cuts[si][ci] = nv; var tv = total(); if (tv < curT - 1e-9) { curT = tv; mv = true; } else cuts[si][ci] = old; } }
  /* 출력 */
  var GG = [];
  SS.forEach(function (x, si) { var S = { rooms: x[1].rooms, cuts: cuts[si] }, st = x[2]; geomOf(S, st).forEach(function (g) { GG.push(g); });
    out.strips.push({ row: st.row, S0: st.S0, S1: st.S1, v0: st.v0, v1: st.v1, cuts: cuts[si] }); });
  GG = GG.concat(EG); var acc = accessOf(GG, true).list;
  GG.forEach(function (g) { var e = g.st ? roomEval(g.r, g.a, g.b, g.st, true) : { ck: [{ id: "area", ok: (EB.s1 - EB.s0 - 2 * Wl.nonlb) * (EB.v1 - EB.v0 - 2 * Wl.nonlb) / 1e6 >= g.r.minA, slack: Math.round(((EB.s1 - EB.s0 - 2 * Wl.nonlb) * (EB.v1 - EB.v0 - 2 * Wl.nonlb) / 1e6 - g.r.minA) * 100) / 100, kind: "score" }], net: (EB.s1 - EB.s0 - 2 * Wl.nonlb) * (EB.v1 - EB.v0 - 2 * Wl.nonlb) / 1e6, depth: EB.v1 - EB.v0 }, ck = e.ck.concat(acc.filter(function (z) { return z.g === g; }).map(function (z) { return z.ck; }));
    out.rooms.push({ name: g.r.name, kind: g.r.kind, open: g.r.open ? true : undefined, row: g.st ? g.st.row : "E", s0: g.a, s1: g.b, v0: g.st ? g.st.v0 : EB.v0, v1: g.st ? g.st.v1 : EB.v1, pcs: g.pcs, w: g.b - g.a, dep: e.depth, net: Math.round(e.net * 100) / 100, checks: ck,
      via: (acc.filter(function (z) { return z.g === g && z.ck.id === "access"; })[0] || { ck: {} }).ck.via || null }); });
  /* D-176 A: 주방 두 몫 (가운데 줄 · 뒤 줄)을 한 방으로 */
  var ksR = out.rooms.filter(function (r) { return r.kind === "kitchen"; });
  if (LDK) { var lv0 = out.rooms.filter(function (r) { return r.kind === "living"; })[0], stOf = function (row) { return out.strips.filter(function (x) { return x.row === row; })[0]; },
      kH = ksR.filter(function (k) { return k.row === "H"; })[0], axd = !ksR.length || !lv0 ? 9999 : Math.max.apply(null, ksR.map(function (k) { var sx = stOf(k.row), a0 = sx ? Math.max(lv0.s0, sx.S0) : lv0.s0, b0 = sx ? Math.min(lv0.s1, sx.S1) : lv0.s1, cvk = k.row === "R" ? Kr.cov : Kh.cov;
        if (cvk && !cvk.hard && kH) return Math.max(0, cvk.ovMin - (Math.min(k.s1, kH.s1) - Math.max(k.s0, kH.s0)));   /* D-180 Q3: 옆 칸 뒤 몫 = 가운데 줄 몫과 1.0m 트임 */
        return Math.max(0, k.s0 - a0, b0 - k.s1); })), sideK = !!(Kr.cov && !Kr.cov.hard && ksR.some(function (k) { return k.row === "R"; })), spillL = ksR.reduce(function (tt, k) { return tt + Math.max(0, lv0 ? lv0.s0 - k.s0 : 0) + Math.max(0, lv0 ? k.s1 - lv0.s1 : 0); }, 0);   /* D-180 Q2: 거실 뒤를 덮으면 됨 (넘침은 감점) */
    (ksR[0] || lv0).checks.push({ id: "ldk_axis", ok: axd <= 50, slack: -Math.round(Math.max(0, axd - 50)), kind: "hard" }); }   /* D-176 A hard: 주방 두 몫이 거실과 같은 베이 (50mm 안) */
  if (ksR.length > 1) { var k0 = ksR[0]; ksR.slice(1).forEach(function (k1) { k0.pcs = k0.pcs.concat(k1.pcs); k0.s0 = Math.min(k0.s0, k1.s0); k0.s1 = Math.max(k0.s1, k1.s1); k0.v0 = Math.min(k0.v0, k1.v0); k0.v1 = Math.max(k0.v1, k1.v1); k0.net = Math.round((k0.net + k1.net) * 100) / 100; k0.checks = k0.checks.concat(k1.checks); out.rooms.splice(out.rooms.indexOf(k1), 1); });
    k0.w = k0.s1 - k0.s0; k0.dep = k0.v1 - k0.v0; var kmin = MA.kitchen[t] || MA.kitchen[85]; k0.checks = k0.checks.filter(function (c) { return c.id !== "area"; }); k0.checks.push({ id: "area", ok: k0.net >= kmin, slack: Math.round((k0.net - kmin) * 100) / 100, kind: "score" }); k0.ldk = true; }
  /* D-176 D: LDK 면적 (거실 + 주방) */
  var lvR = out.rooms.filter(function (r) { return r.kind === "living"; })[0], kR = out.rooms.filter(function (r) { return r.kind === "kitchen"; })[0], ldkA = (lvR ? lvR.net : 0) + (kR ? kR.net : 0), ldkN = V.ldkMin[t] || V.ldkMin[85];
  out.ldk = { area: Math.round(ldkA * 10) / 10, need: ldkN, axis: LDK, spill: LDK && typeof spillL !== "undefined" ? Math.round(spillL) : 0, side: LDK && typeof sideK !== "undefined" ? sideK : false, leg: legW == null ? null : Math.round(legW), narrow: !LDK && Lsh && ldkA < ldkN && legW != null && legW < V.legLdk.v };   /* D-182 B (나): 다리가 좁은 L자 주호의 예전 방식 LDK 미달은 따로 셈 */ out.checks.push({ id: "ldk", ok: ldkA >= ldkN, slack: Math.round((ldkA - ldkN) * 10) / 10, kind: "score" }); if (ldkA < ldkN) curT += V.wt.ldk * (ldkN - ldkA);
  out.cost = Math.round(curT * 100) / 100;
  if (threeRow) { out.vF = cur.vF; out.vH = cur.vH; var rf = cur.vF, rr2 = UH - cur.vF - cur.vH, sl = function (x, g) { return x > g[1] ? g[1] - x : x - g[0]; };
    out.checks.push({ id: "row_front", ok: !rowPen(rf, V.rowObs.front), slack: Math.round(sl(rf, V.rowObs.front)), kind: "score" });
    out.checks.push({ id: "row_rear", ok: !rowPen(rr2, V.rowObs.rear), slack: Math.round(sl(rr2, V.rowObs.rear)), kind: "score" }); }
  var cross = out.strips.length ? out.strips[0].cuts.slice(1, -1).filter(function (x) { return x > bp.s0 + 10 && x < bp.s1 - 10 && out.strips.every(function (s2) { return x < s2.S0 + 10 || x > s2.S1 - 10 || s2.cuts.some(function (y) { return Math.abs(x - y) <= 50; }); }); }) : [];
  var openAt = V.whatIf.structOld ? null : function (x) { var t = 0, R = out.rooms; R.forEach(function (a, i) { R.forEach(function (b, j) { if (j <= i) return; var op = (HUBK0[a.kind] && HUBK0[b.kind] && !a.open && !b.open) || (a.open && b.kind === "living") || (b.open && a.kind === "living"); if (!op) return;
      (a.pcs || []).forEach(function (p) { (b.pcs || []).forEach(function (q) { if (!((Math.abs(p.s1 - x) < 30 && Math.abs(q.s0 - x) < 30) || (Math.abs(p.s0 - x) < 30 && Math.abs(q.s1 - x) < 30))) return; t += Math.max(0, Math.min(p.v1, q.v1) - Math.max(p.v0, q.v0)); }); }); }); }); return t; };
  out.struct = structPick(bp.s0, bp.s1, cross, openAt); out.struct.open = Math.round(out.struct.lines.reduce(function (t, x) { return t + (openAt ? openAt(x) : 0); }, 0)); out.checks.push({ id: "span", ok: out.struct.ok, slack: Math.round(V.span.v - Math.max.apply(null, out.struct.spans.concat([0]))), kind: "score" });
  /* D-171 ②: 알파룸 = 놓인 자리로. 한 면에서 이어진 외벽 ≥ 1.2m = 소침실 (서재, 법정 거실), 아니면 팬트리 (비거실) */
  out.rooms.forEach(function (rm) { if (rm.kind !== "alpha") return; var xs = [];
    if (EXT) { var rmA = runMax([].concat.apply([], rm.pcs.map(extFaces))); rm.ext = Math.round(rmA.run); rm.use = rmA.run >= V.alphaUse.ext - 1 ? "study" : "pantry"; rm.name = rm.use === "study" ? "서재" : "팬트리"; rm.alias = "알파룸"; return; }
    rm.pcs.forEach(function (x) { if (Math.abs(x.v0 - E0) < 5) xs.push([0, x.s0, x.s1]); if (Math.abs(x.v1 - E1) < 5) xs.push([1, x.s0, x.s1]); });
    xs.sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; }); var run = 0, c = null; xs.forEach(function (z) { if (c && c[0] === z[0] && Math.abs(c[2] - z[1]) < 5) c[2] = z[2]; else c = z.slice(); run = Math.max(run, c[2] - c[1]); });
    rm.ext = Math.round(run); rm.use = run >= V.alphaUse.ext - 1 ? "study" : "pantry"; rm.name = rm.use === "study" ? "서재" : "팬트리";   /* D-306 ②: 창 있는 알파룸 = 서재 (예전 소침실) */ rm.alias = "알파룸"; });
  var A0 = accessOf(GG, false); out.reached = A0.reached; out.unreached = A0.unreached;
  if (out.rooms.some(function (r) { return r.checks.some(function (c) { return c.kind === "hard" && !c.ok; }); })) out.status = "short";
  return out;
}
/* ---------- ⑦c 문 · 창 · 빛 구역 · 신택스 (D-169) ---------- */
function segsOf(A, B) { var out = [];
  A.pcs.forEach(function (a) { B.pcs.forEach(function (b) { var lo, hi;
    [[a.s1, b.s0, 1], [a.s0, b.s1, -1]].forEach(function (q) { if (Math.abs(q[0] - q[1]) < 5) { lo = Math.max(a.v0, b.v0); hi = Math.min(a.v1, b.v1); if (hi - lo > 5) out.push({ ax: "s", at: q[0], lo: lo, hi: hi, side: -q[2], pa: a }); } });
    [[a.v1, b.v0, 1], [a.v0, b.v1, -1]].forEach(function (q) { if (Math.abs(q[0] - q[1]) < 5) { lo = Math.max(a.s0, b.s0); hi = Math.min(a.s1, b.s1); if (hi - lo > 5) out.push({ ax: "v", at: q[0], lo: lo, hi: hi, side: -q[2], pa: a }); } }); }); });
  return out.sort(function (x, y) { return (y.hi - y.lo) - (x.hi - x.lo); }); }
/* side = A 방이 있는 쪽 (+1: 축 값이 커지는 쪽). pa = A의 조각 */
function rectIn(r, pcs) { var pts = [[r.s0 + 5, r.v0 + 5], [r.s1 - 5, r.v0 + 5], [r.s0 + 5, r.v1 - 5], [r.s1 - 5, r.v1 - 5], [(r.s0 + r.s1) / 2, (r.v0 + r.v1) / 2]];
  return pts.every(function (p) { return pcs.some(function (x) { return p[0] >= x.s0 - 1 && p[0] <= x.s1 + 1 && p[1] >= x.v0 - 1 && p[1] <= x.v1 + 1; }); }); }
function ovl(a, b) { return Math.max(0, Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0)) * Math.max(0, Math.min(a.v1, b.v1) - Math.max(a.v0, b.v0)); }
function openings(out, u, ctx) {
  var rooms = (out.rooms || []).filter(function (r) { return r.pcs && r.pcs.length; }); if (!rooms.length) return null;
  var d = ctx.d, Dv = V.door, front = u.balc === "court" ? "court" : "street", op = { doors: [], wins: [], zones: [], rails: 0, clash: 0, swingOut: 0, doorFail: 0, notes: [] };
  var byN = {}; rooms.forEach(function (r) { byN[r.name] = r; });
  var isHab = function (r) { return V.hab.kinds.indexOf(r.kind) >= 0 && r.use !== "pantry"; };   /* D-171 ②: 팬트리는 비거실 */
  var HUB = { entry: 1, hall: 1, living: 1, kitchen: 1 }, link = function (a, b, type, sg) { op.doors.push({ a: a.name, b: b.name, type: type, seg: sg || null }); };
  /* 1)–2) 현관에서 나무 키우기: 이미 이어진 방에만 붙인다. 허브 (복도 · TV 거실 · 주방 · 현관)끼리는 트인 연결 (맞닿음 ≥ 0.9m),
     나머지 방은 접근 후보 (ACCESS, 앞방 = TV 거실 미닫이) 중 이어진 방에 문 하나. 허브 먼저, 같으면 가장 길게 맞닿은 방. 끝까지 못 붙은 방 = 끊김 */
  var entry = rooms.filter(function (r) { return r.kind === "entry"; })[0], on = {}, par = {};
  if (entry) on[entry.name] = 1;
  var need = function (r, h) { return h ? needPair(r, h) : needIn(r.kind); };
  var grow = true; while (grow) { grow = false;
    rooms.forEach(function (r) { if (on[r.name]) return; var nb = HUB[r.kind] && !r.open ? ["entry", "hall", "living", "kitchen"] : r.open ? ["living"] : accOf(r.kind); if (!nb) return; var best = null, bp = null;
      rooms.forEach(function (h) { if (!on[h.name] || nb.indexOf(h.kind) < 0) return; var sg = segsOf(r, h)[0]; if (!sg || sg.hi - sg.lo < need(r, h) - 1) return; var sc = (HUB[h.kind] ? 1e6 : 0) + (sg.hi - sg.lo); if (!best || sc > best.sc) { best = { sc: sc, sg: sg }; bp = h; } });
      if (best) { on[r.name] = 1; par[r.name] = { h: bp, sg: best.sg }; grow = true; } }); }
  rooms.forEach(function (r) { if (!on[r.name]) op.notes.push(r.name + " 현관에서 안 이어짐"); });
  /* D-299 ① (Q-126, mine "거실은 현관 · 복도와 벽과 별도의 문 없이 연결"): 허브끼리 맞닿은 변은 나무 부모가 아니어도 모두 트임 (벽 없음, 구조선이면 보 + 기둥) */
  if (!V.whatIf.hubTree) rooms.forEach(function (r, i) { if (!HUB[r.kind] || r.open || !on[r.name]) return; rooms.forEach(function (h, j) { if (j <= i || !HUB[h.kind] || h.open || !on[h.name]) return; if ((par[r.name] && par[r.name].h === h) || (par[h.name] && par[h.name].h === r)) return; segsOf(r, h).forEach(function (sg) { if (sg.hi - sg.lo >= 300) link(r, h, "open", sg); }); }); });
  op.cut = rooms.filter(function (r) { return !on[r.name]; }).map(function (r) { return r.name; });
  rooms.forEach(function (r) { var pp = par[r.name]; if (!pp) return; var best = pp.sg, h = pp.h;
    if (HUB[r.kind] && !r.open) { link(r, h, "open", best); return; }
    if (r.open) { link(r, h, "slide", best); return; }
    var W = Dv.w[r.kind] || 900;
    /* D-175 ③: 문 자리 후보 = 이 방과 부모 방이 맞닿은 모든 변 × 양 끝 (방 모서리 쪽 먼저). 열림 상자가 방 안에 들고 문 앞 0.9m가 부모 방 안에 드는 첫 후보 (없으면 열림만 방 안 → 맨 처음 후보) */
    var cands = []; segsOf(r, h).forEach(function (sg) { var L2 = sg.hi - sg.lo; if (L2 < W + Dv.jamb - 1 && cands.length) return; var pa = sg.pa, e0 = sg.ax === "s" ? pa.v0 : pa.s0, e1 = sg.ax === "s" ? pa.v1 : pa.s1, pref = (sg.lo - e0) <= (e1 - sg.hi);
      [pref, !pref].forEach(function (atLo) { var pier = Math.max(0, Math.min(Dv.pier, L2 - W)), a = atLo ? sg.lo + pier : sg.hi - pier - W, b = a + W, sd = sg.side;
        var swing = sg.ax === "s" ? { s0: Math.min(sg.at, sg.at + sd * W), s1: Math.max(sg.at, sg.at + sd * W), v0: a, v1: b } : { s0: a, s1: b, v0: Math.min(sg.at, sg.at + sd * W), v1: Math.max(sg.at, sg.at + sd * W) };
        var fz = sg.ax === "s" ? { s0: Math.min(sg.at, sg.at - sd * Dv.front), s1: Math.max(sg.at, sg.at - sd * Dv.front), v0: a, v1: b } : { s0: a, s1: b, v0: Math.min(sg.at, sg.at - sd * Dv.front), v1: Math.max(sg.at, sg.at - sd * Dv.front) };
        cands.push({ sg: sg, a: a, b: b, hinge: atLo ? a : b, sd: sd, swing: swing, fz: fz, din: rectIn(swing, r.pcs), fin: rectIn(fz, h.pcs), fit: L2 >= W + Dv.jamb - 1 }); }); });
    var pick = cands.filter(function (c) { return c.fit && c.din && c.fin; })[0] || cands.filter(function (c) { return c.fit && c.din; })[0] || cands.filter(function (c) { return c.fit; })[0] || cands[0];
    /* D-176 ④: 열림이 방 안에 안 드는 수납 · 드레스룸 = 미닫이 */
    if (!pick.din && (r.kind === "store" || r.kind === "dress")) { link(r, h, "slide", pick.sg); op.slideFix = (op.slideFix || 0) + 1; return; }
    if (!pick.fit) { op.doorFail++; op.notes.push(r.name + " 문 폭 모자람 " + Math.round(pick.sg.hi - pick.sg.lo) + " < " + (W + Dv.jamb)); }
    if (pick !== cands[0]) op.doorMoved = (op.doorMoved || 0) + 1;
    var din = pick.din; if (!din) op.swingOut++; if (!pick.fin) op.frontOut = (op.frontOut || 0) + 1;
    op.doors.push({ a: r.name, b: h.name, type: "swing", ax: pick.sg.ax, at: pick.sg.at, lo: pick.a, hi: pick.b, hinge: pick.hinge, side: pick.sd, w: W, swing: pick.swing, front: pick.fz, swingIn: din, frontIn: pick.fin }); });
  var sw = op.doors.filter(function (x) { return x.swing; }); for (var i = 0; i < sw.length; i++) for (var j = i + 1; j < sw.length; j++) if (ovl(sw[i].swing, sw[j].swing) > 1e4 || ovl(sw[i].swing, sw[j].front) > 1e4 || ovl(sw[j].swing, sw[i].front) > 1e4) op.clash++;
  /* W15-2b (D-690): 창 폭 = 300 격자 내림 (FAC_SSOT.F.winW, 하한 winMin) — 창 데이터 한 곳이라 평면 · 입면 · 3D · 일람표가 같은 폭을 읽음 */
  var winSnap = function (w) { return typeof FAC_SSOT !== "undefined" ? FAC_SSOT.F.winW(w, V.winMin.v) : Math.max(Math.min(w, V.winMin.v), 300 * Math.floor((w + 1e-6) / 300)); };
  /* 3) 창: 외벽 (v = 0 가로 · v = d 중정) 칸마다 */
  rooms.forEach(function (r) { var wk = V.win.kind[r.open ? "bed" : r.kind]; if (!wk || r.use === "pantry") return; var runs = [];
    if (EXT) { var fz = [].concat.apply([], r.pcs.map(extFaces)), g2 = {}; fz.forEach(function (f) { var k = f.ax + Math.round(f.at); (g2[k] = g2[k] || { f: f, iv: [] }).iv.push([f.lo, f.hi]); });
      Object.keys(g2).forEach(function (k) { var f = g2[k].f, c = null; g2[k].iv.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (q) { if (c && q[0] <= c[1] + 5) c[1] = Math.max(c[1], q[1]); else { c = q.slice(); runs.push(c); c.f = f; } }); });
      runs.forEach(function (c) { var f = c.f, L = c[1] - c[0], av = L - 2 * V.win.pier; if (av < V.winMin.v) return; var w = winSnap(Math.max(V.winMin.v, Math.min(av, wk[0] * L))), m0 = (c[0] + c[1]) / 2, h = wk[2] - wk[1], face = f.side || (f.ax === "v" && Math.abs(f.at - E1) < 30 ? "court" : "street"), fr = face === front, rail = !fr && wk[1] < V.win.rail; if (rail) op.rails++;
        var wn = { room: r.name, face: face, front: fr, w: Math.round(w), sill: wk[1], head: wk[2], area: Math.round(w * h / 1e4) / 100, rail: rail }; if (f.ax === "v") { wn.v = f.at; wn.s0 = m0 - w / 2; wn.s1 = m0 + w / 2; } else { wn.ax = "s"; wn.s = f.at; wn.v0 = m0 - w / 2; wn.v1 = m0 + w / 2; } op.wins.push(wn); }); return; }
    r.pcs.forEach(function (x) { if (Math.abs(x.v0 - E0) < 5) runs.push({ face: "street", v: E0, s0: x.s0, s1: x.s1 }); if (Math.abs(x.v1 - E1) < 5) runs.push({ face: "court", v: E1, s0: x.s0, s1: x.s1 }); });
    runs.sort(function (a, b) { return a.face < b.face ? -1 : a.face > b.face ? 1 : a.s0 - b.s0; }); var m = [];
    runs.forEach(function (x) { var l = m[m.length - 1]; if (l && l.face === x.face && Math.abs(l.s1 - x.s0) < 5) l.s1 = x.s1; else m.push({ face: x.face, v: x.v, s0: x.s0, s1: x.s1 }); });
    m.forEach(function (x) { var L = x.s1 - x.s0, av = L - 2 * V.win.pier; if (av < V.winMin.v) return; var w = winSnap(Math.max(V.winMin.v, Math.min(av, wk[0] * L))), c = (x.s0 + x.s1) / 2, h = wk[2] - wk[1], fr = x.face === front, rail = !fr && wk[1] < V.win.rail;
      if (rail) op.rails++; op.wins.push({ room: r.name, face: x.face, front: fr, v: x.v, s0: c - w / 2, s1: c + w / 2, w: Math.round(w), sill: wk[1], head: wk[2], area: Math.round(w * h / 1e4) / 100, rail: rail }); }); });
  /* 4) 빛 구역 (D-169): TV 거실 + 앞방 (미닫이) + 트인 주방 = 한 구역, 나머지 법정 거실은 방마다 */
  /* 빛 구역 = 트인 연결 · 미닫이로 이어진 덩어리 (복도 · 현관은 바닥에서 빼고 창은 셈, ai-draft). 덩어리에 법정 거실이 없으면 검사 안 함. 문으로만 이어진 법정 거실은 방마다 */
  var comp = {}, cid = 0; rooms.forEach(function (r) { if (comp[r.name] != null) return; var st2 = [r]; comp[r.name] = cid; while (st2.length) { var c = st2.pop(); op.doors.forEach(function (x) { if (x.type === "swing") return; var o = x.a === c.name ? x.b : x.b === c.name ? x.a : null; if (o && comp[o] == null) { comp[o] = cid; st2.push(byN[o]); } }); } cid++; });
  var Z = []; for (var ci = 0; ci < cid; ci++) { var mem = rooms.filter(function (r) { return comp[r.name] === ci; }); if (mem.some(isHab)) Z.push(mem); }
  Z.forEach(function (z) { var names = z.map(function (r) { return r.name; }), habF = isHab, fl = z.reduce(function (t, r) { return t + (habF(r) ? r.net || 0 : 0); }, 0), fl2 = z.reduce(function (t, r) { return t + (habF(r) && r.kind !== "kitchen" ? r.net || 0 : 0); }, 0),
      wa = op.wins.filter(function (w) { return names.indexOf(w.room) >= 0; }).reduce(function (t, w) { return t + w.area; }, 0), n1 = fl * V.light.l1, n2 = fl2 * V.light.l2, o2 = wa * V.win.open;
    op.zones.push({ rooms: names.filter(function (n) { return habF(byN[n]); }), with: names.filter(function (n) { return !habF(byN[n]); }), floor: Math.round(fl * 100) / 100, win: Math.round(wa * 100) / 100, need1: Math.round(n1 * 100) / 100, open: Math.round(o2 * 100) / 100, need2: Math.round(n2 * 100) / 100, ok1: wa >= n1 - 1e-6, ok2: o2 >= n2 - 1e-6 }); });
  /* 5) 신택스 (D-138): 문 · 트인 연결 · 미닫이 = 간선 */
  var nm = rooms.map(function (r) { return r.name; }), adj = {}; nm.forEach(function (n) { adj[n] = []; }); op.doors.forEach(function (x) { if (adj[x.a] && adj[x.b]) { adj[x.a].push(x.b); adj[x.b].push(x.a); } });
  var k = nm.length, ra = {}, pen = 0, iso = 0;
  nm.forEach(function (n) { var dist = {}; dist[n] = 0; var qq = [n]; while (qq.length) { var c = qq.shift(); adj[c].forEach(function (m2) { if (dist[m2] == null) { dist[m2] = dist[c] + 1; qq.push(m2); } }); }
    var tot = 0, cnt = 0; nm.forEach(function (m2) { if (m2 !== n && dist[m2] != null) { tot += dist[m2]; cnt++; } }); if (cnt < k - 1) iso++;
    ra[n] = k > 2 && cnt ? Math.round(2 * (tot / cnt - 1) / (k - 2) * 1000) / 1000 : null; });
  var raOut = []; rooms.forEach(function (r) { var g = V.syn.ra[r.open ? "bed" : r.kind], x = ra[r.name]; if (!g || x == null) return; var o = x < g[0] ? g[0] - x : x > g[1] ? x - g[1] : 0; if (o > 0) { pen += o; raOut.push(r.name); } });
  var vals = rooms.filter(function (r) { return ra[r.name] != null; }), mn = vals.slice().sort(function (a, b) { return ra[a.name] - ra[b.name]; })[0], mx = vals.slice().sort(function (a, b) { return ra[b.name] - ra[a.name]; })[0];
  var hasHall = rooms.some(function (r) { return r.kind === "hall"; }), gI = mn ? (hasHall ? mn.kind === "hall" : (mn.kind === "living" || mn.kind === "kitchen")) : false, gS = mx ? V.syn.segr.indexOf(mx.kind) >= 0 : false, hasSeg = rooms.some(function (r) { return V.syn.segr.indexOf(r.kind) >= 0; });
  op.syn = { ra: ra, pen: Math.round(pen * 1000) / 1000, out: raOut, cut: op.cut.length, integ: mn ? mn.name : null, segr: mx ? mx.name : null, genoI: gI, genoS: hasSeg ? gS : null, iso: iso, loops: op.doors.length - (k - 1) };
  /* 결과: L1 · L2 미달 = 채우기 실패 (D-133) */
  var bad1 = op.zones.filter(function (z) { return !z.ok1; }), bad2 = op.zones.filter(function (z) { return !z.ok2; });
  out.checks.push({ id: "l1", ok: !bad1.length, slack: bad1.length ? -Math.round(bad1.reduce(function (t, z) { return t + z.need1 - z.win; }, 0) * 100) / 100 : 0, kind: "hard" });
  out.checks.push({ id: "l2", ok: !bad2.length, slack: bad2.length ? -Math.round(bad2.reduce(function (t, z) { return t + z.need2 - z.open; }, 0) * 100) / 100 : 0, kind: "hard" });
  out.status7b = out.status; if ((bad1.length || bad2.length) && (out.status === "fit" || out.status === "below")) { out.status = "short"; out.notes.push("채광·환기 미달 " + bad1.concat(bad2).map(function (z) { return z.rooms.join("+"); }).join(", ") + " (D-133)"); }
  out.cost = Math.round((out.cost + V.syn.w * pen / 10 * 1) * 100) / 100;
  /* D-175: 내부 벽 · 통행 영역 */
  try { var Wl = u.wall || ctx.wall || V.wall; op.iw = innerWalls(rooms, op, out, Wl); op.pass = passOf(rooms, op, out, u, ctx, Wl); } catch (e) { op.notes.push("내부 벽 오류 " + e.message); }
  try { op.pd = V.whatIf.noPD ? [] : pdOf(rooms, op); } catch (e) { op.pd = []; op.notes.push("PD 오류 " + e.message); }
  return op; }
/* 2.2 D-320 (D-140 · Q-125 세션 3): 설비 벽 PD = 욕실마다 하나, 욕실 안 모서리. 변 고르기 (ai-draft 순서): ① 주호 윤곽 중 외벽이 아닌 변 (세대 경계벽 · 코어 벽) ② 복도 · 현관과 맞닿은 변 (점검구를 복도에서) ③ 그 밖 칸막이 변. 외벽 · 창 있는 변은 안 씀.
   같은 변에서는 욕실 문에서 먼 끝. 크기 V.pd (표시만, D-140). 모든 주거층이 기준층 평면이라 위아래 정렬은 구조로 보장 (D-295) */
function pdOf(rooms, op) {
  var res = [], L = V.pd.len, D = V.pd.dep;
  rooms.forEach(function (r) { if (r.kind !== "bath" && r.kind !== "bath_en") return;
    var p = r.pcs.slice().sort(function (a, b) { return (b.s1 - b.s0) * (b.v1 - b.v0) - (a.s1 - a.s0) * (a.v1 - a.v0); })[0]; if (!p) return;
    var sides = [{ k: "s0", ax: "s", at: p.s0, lo: p.v0, hi: p.v1 }, { k: "s1", ax: "s", at: p.s1, lo: p.v0, hi: p.v1 }, { k: "v0", ax: "v", at: p.v0, lo: p.s0, hi: p.s1 }, { k: "v1", ax: "v", at: p.v1, lo: p.s0, hi: p.s1 }];
    var best = null;
    sides.forEach(function (sd) { if (sd.hi - sd.lo < L + 10) return; var nb = {}, cov = 0;
      rooms.forEach(function (o) { if (o === r) return; (o.pcs || []).forEach(function (q) { var touch = sd.ax === "s" ? ((sd.k === "s0" && Math.abs(q.s1 - sd.at) < 30) || (sd.k === "s1" && Math.abs(q.s0 - sd.at) < 30)) : ((sd.k === "v0" && Math.abs(q.v1 - sd.at) < 30) || (sd.k === "v1" && Math.abs(q.v0 - sd.at) < 30));
        if (!touch) return; var ov = sd.ax === "s" ? Math.min(q.v1, sd.hi) - Math.max(q.v0, sd.lo) : Math.min(q.s1, sd.hi) - Math.max(q.s0, sd.lo); if (ov > 50) { nb[o.kind] = (nb[o.kind] || 0) + ov; cov += ov; } }); });
      var ext = EXT ? extIv(sd.ax, sd.at, sd.lo, sd.hi).length > 0 : sd.ax === "v" && (Math.abs(sd.at - E0) < 30 || Math.abs(sd.at - E1) < 30), win = (op.wins || []).some(function (w) { return w.room === r.name; }) && ext;
      if (ext || win) return; var outer = sd.hi - sd.lo - cov, sc = outer >= L ? 3 : (nb.hall || 0) + (nb.entry || 0) >= L ? 2 : 1;
      var dr = (op.doors || []).filter(function (o) { return (o.a === r.name || o.b === r.name) && o.at != null; })[0], dm = dr ? (dr.ax === sd.ax && Math.abs(dr.at - sd.at) < 30 ? (dr.lo + dr.hi) / 2 : dr.ax === "s" ? dr.at : (dr.lo + dr.hi) / 2) : null;
      var exE = function (x) { return sd.ax === "s" && (Math.abs(x - E0) < 30 || Math.abs(x - E1) < 30); }, bad = function (hiEnd) { var e = hiEnd ? sd.hi : sd.lo; return (exE(e) ? 2 : 0) + (dm != null && Math.abs(e - dm) < Math.abs((hiEnd ? sd.lo : sd.hi) - dm) ? 1 : 0); };   /* 외벽 닿는 끝 피함 (결로, ai-draft) → 문에서 먼 끝 */
      var endHi = bad(true) <= bad(false), a0 = endHi ? sd.hi - L : sd.lo, a1 = a0 + L, sg = (sd.k === "s0" || sd.k === "v0") ? 1 : -1, b0 = sd.at, b1 = sd.at + sg * D;
      var rc = sd.ax === "s" ? { s0: Math.min(b0, b1), s1: Math.max(b0, b1), v0: a0, v1: a1 } : { s0: a0, s1: a1, v0: Math.min(b0, b1), v1: Math.max(b0, b1) };
      var why = sc === 3 ? "경계벽 · 코어 쪽" : sc === 2 ? "복도 · 현관 쪽" : "칸막이 쪽";
      if (!best || sc > best.sc) best = { sc: sc, room: r.name, kind: r.kind, side: sd.k, why: why, s0: rc.s0, s1: rc.s1, v0: rc.v0, v1: rc.v1 }; });
    if (best) res.push(best); else res.push({ room: r.name, kind: r.kind, fail: "외벽 · 짧은 변뿐" }); });
  return res; }
/* ---------- D-175 내부 벽 (링 좌표) ----------
   방 조각의 변을 모아 같은 선끼리 쪼갬 → 양쪽 40mm에 서로 다른 방이 있으면 내부 벽 (한쪽이 비면 주호 윤곽 = 벽 그래프가 이미 그림).
   종류: 구조선 (out.struct.lines, s 고정 변) 위 = 내력 'inlb' (150), 나머지 = 비내력 'nonlb' (100). 벽 가운데 = 방 경계 (⑦b가 안목을 경계 ± 두께 절반으로 잼).
   개구부: 여닫이 문 = 문 폭 · 미닫이 = 맞닿은 변 − 기둥 0.3 × 2 · 트인 연결 = 비내력이면 벽 없음, 내력이면 양 끝 기둥 0.3 남기고 뚫음 */
/* ---- D-185 가구 배치 (D-163 ④, mine 2026-11-26: Q1 (가)+(나) 레이어 둘 · Q2 (가) 후보 전수 · Q3 방별 규칙 · Q4 측정만 · Q5 문 자리 함께 · Q6 통로 다시 재기)
   크기 mm. base = D-149 표 (가구 (기본) 레이어), add = 출처 없는 관행값 ai-draft (가구 (추가) 레이어). w = 벽 따라 길이, d = 벽에서 깊이 */
var FURN = {
  queen: { id: "bed-queen", name: "퀸 침대", w: 1500, d: 2000, layer: "base" }, night: { id: "nightstand", name: "협탁", w: 450, d: 450, layer: "base" },
  single: { id: "bed-single", name: "싱글 침대", w: 1000, d: 2000, layer: "base" }, ward: { id: "wardrobe", name: "붙박이장", d: 600, min: 900, front: 740, layer: "base", fixed: true },
  sofa3: { id: "sofa-3", name: "3인 소파", w: 2600, d: 850, layer: "base" }, sofa2: { id: "sofa-2", name: "2인 소파", w: 1400, d: 750, layer: "base" },
  tvGap: 1200, table: { id: "living-table", name: "거실 테이블", w: 1000, d: 650, gap: 280, layer: "base" }, tv: { id: "tv-unit", name: "TV장", w: 1500, d: 450, layer: "base" },
  dine4: { id: "dining-4", name: "식탁 4인", w: 1200, d: 800, layer: "base" }, dine6: { id: "dining-6", name: "식탁 6인", w: 1550, d: 750, layer: "base" }, chair: 250,
  counter: { id: "counter", name: "조리대", d: 700, min: 1800, front: 1040, toChair: 1070, layer: "base", fixed: true }, fridge: { id: "fridge-2", name: "냉장고 2대", w: 1900, d: 700, layer: "base", fixed: true },
  tub: { id: "bathtub", name: "욕조", w: 1500, d: 750, layer: "base", fixed: true }, basin: { id: "basin", name: "세면대", w: 600, d: 450, front: 0, layer: "base", fixed: true },
  toilet: { id: "toilet", name: "변기", w: 450, d: 700, front: 0, layer: "base", fixed: true }, shower: { id: "shower", name: "샤워", w: 900, d: 900, layer: "base", fixed: true },
  shoe: { id: "shoe-cabinet", name: "신발장", d: 350, min: 600, max: 1500, layer: "add", fixed: true }, washer: { id: "washer", name: "세탁기·건조기", w: 650, d: 650, front: 600, layer: "add", fixed: true },
  hanger: { id: "hanger", name: "행거", d: 600, min: 900, front: 600, layer: "add" },
  src: "base = D-149 (교재·사례 실측, mine 확정) · add = 신발장 깊이 0.35 · 세탁기 0.65 · 행거 0.6 관행값 (ai-draft, 출처 없음, D-185 Q1 나) · 거실 소파–TV 1.2m 이상 (D-189, ai-draft) · 욕실 기구 앞 비움 없음 = ⑦b 상자 (D-149)와 같은 기준 (D-189)" };
function fxIn(a, R) { return a.s0 >= R.s0 - 1 && a.s1 <= R.s1 + 1 && a.v0 >= R.v0 - 1 && a.v1 <= R.v1 + 1; }
function fxHit(a, b) { return Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0) > 5 && Math.min(a.v1, b.v1) - Math.max(a.v0, b.v0) > 5; }
/* 벽 쪽 side ("v0" · "v1" · "s0" · "s1")에 붙인 w × d 상자, 벽을 따라 at에서 시작. 앞 사용 공간 f (깊이 쪽) */
function fxBox(R, side, at, w, d) { return side === "v0" ? { s0: at, s1: at + w, v0: R.v0, v1: R.v0 + d } : side === "v1" ? { s0: at, s1: at + w, v0: R.v1 - d, v1: R.v1 } : side === "s0" ? { s0: R.s0, s1: R.s0 + d, v0: at, v1: at + w } : { s0: R.s1 - d, s1: R.s1, v0: at, v1: at + w }; }
function fxFront(b, side, f) { return side === "v0" ? { s0: b.s0, s1: b.s1, v0: b.v1, v1: b.v1 + f } : side === "v1" ? { s0: b.s0, s1: b.s1, v0: b.v0 - f, v1: b.v0 } : side === "s0" ? { s0: b.s1, s1: b.s1 + f, v0: b.v0, v1: b.v1 } : { s0: b.s0 - f, s1: b.s0, v0: b.v0, v1: b.v1 }; }
function fxSpan(R, side) { return side === "v0" || side === "v1" ? [R.s0, R.s1] : [R.v0, R.v1]; }
function fxOpp(side) { return { v0: "v1", v1: "v0", s0: "s1", s1: "s0" }[side]; }
/* 방의 가구 자리 = 가장 큰 조각을 벽 안쪽 면까지 줄인 사각형 (외벽 · 경계벽 · 칸막이 두께 절반, V.wall) */
/* 자리 후보 = 조각들이 꼭 맞는 바깥 사각형 · 이웃 두 조각을 합친 사각형 · 조각 하나 (큰 순) */
function fxRegions(r) { var A = function (x) { return (x.s1 - x.s0) * (x.v1 - x.v0); }, bb = function (L) { return { s0: Math.min.apply(null, L.map(function (x) { return x.s0; })), s1: Math.max.apply(null, L.map(function (x) { return x.s1; })), v0: Math.min.apply(null, L.map(function (x) { return x.v0; })), v1: Math.max.apply(null, L.map(function (x) { return x.v1; })) }; }, out = [], P = r.pcs, tot = P.reduce(function (t, x) { return t + A(x); }, 0), B0 = bb(P);
  if (Math.abs(A(B0) - tot) < 1e4) out.push(B0); for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) { var B2 = bb([P[i], P[j]]); if (Math.abs(A(B2) - A(P[i]) - A(P[j])) < 1e4) out.push(B2); } P.forEach(function (x) { out.push(x); }); return out.sort(function (a, b) { return A(b) - A(a); }).slice(0, 6); }
function fxClear(P, all, ctx, Wl) { var d = ctx.d;
  var t = function (s, v, onV) { var o = roomAt(all, s, v); if (o) return Wl.nonlb; return onV && (Math.abs(v - E0) < 60 || Math.abs(v - E1) < 60) ? Wl.ext : Wl.party; }, ms = (P.s0 + P.s1) / 2, mv = (P.v0 + P.v1) / 2;
  return { s0: P.s0 + t(P.s0 - 30, mv, false), s1: P.s1 - t(P.s1 + 30, mv, false), v0: P.v0 + (P.v0 < E0 + 60 ? Wl.ext : t(ms, P.v0 - 30, true)), v1: P.v1 - (P.v1 > E1 - 60 ? Wl.ext : t(ms, P.v1 + 30, true)) }; }
/* 문 · 트인 연결 자리 (이 방 쪽): 여닫이 = 열림 상자 + 앞 0.9m, 트임 · 미닫이 = 선 앞 0.9m. 벽 위 선 구간도 돌려줌 (침대 머리 · 소파 등 금지) */
var LDKK = { living: 1, kitchen: 1 };
function fxDoors(r, op, R, rooms) { var ob = [], lines = [], F = V.door && V.door.front ? V.door.front : 900, kOf = function (n) { var x = (rooms || []).filter(function (q) { return q.name === n; })[0]; return x ? x.kind : null; };
  (op.doors || []).forEach(function (dr) { if (dr.a !== r.name && dr.b !== r.name) return; var g = dr.type === "swing" ? dr : dr.seg; if (!g) return;
    if (dr.type === "swing") { ob.push(dr.swing, dr.front); } else if (dr.type === "open" && LDKK[kOf(dr.a)] && LDKK[kOf(dr.b)]) { /* 거실–주방 트임 = LDK 한 공간, 앞 자리 안 비움 */ } else { var lo = g.lo, hi = g.hi, Fi = dr.type === "slide" && r.open ? 600 : F; ob.push(g.ax === "v" ? { s0: lo, s1: hi, v0: g.at - Fi, v1: g.at + Fi } : { s0: g.at - Fi, s1: g.at + Fi, v0: lo, v1: hi }); }   /* D-187: 미닫이 앞방 쪽 비움 0.6m (열림 없음, ai-draft) */
    lines.push({ ax: g.ax, at: g.at, lo: g.lo, hi: g.hi }); });
  return { ob: ob.filter(function (x) { return x && fxHit(x, { s0: R.s0 - 200, s1: R.s1 + 200, v0: R.v0 - 200, v1: R.v1 + 200 }); }), lines: lines, open: [] }; }
/* 벽 side의 [a, b] 구간에 문 · 트임 선 또는 창이 걸리는가 */
function fxWallHas(R, side, a, b, D, wins, room) { var onV = side === "v0" || side === "v1", at = side === "v0" ? R.v0 : side === "v1" ? R.v1 : side === "s0" ? R.s0 : R.s1, tol = 400;
  var hit = D.lines.some(function (l) { return (l.ax === "v") === onV && Math.abs(l.at - at) < tol && Math.min(b, l.hi) - Math.max(a, l.lo) > 5; });
  var win = wins.some(function (w) { if (w.room !== room) return false; if (w.ax === "s") return !onV && Math.abs(w.s - at) < tol + 400 && Math.min(b, w.v1) - Math.max(a, w.v0) > 5; return onV && Math.abs(w.v - at) < tol + 400 && Math.min(b, w.s1) - Math.max(a, w.s0) > 5; });
  return { door: hit, win: win }; }
function fxPositions(R, side, w) { var sp = fxSpan(R, side), out = [], n = sp[1] - sp[0] - w; if (n < -1) return out; for (var x = 0; x <= n; x += 50) out.push(sp[0] + x); if (n - Math.floor(n / 50) * 50 > 1) out.push(sp[1] - w); return out; }
var FX_SIDES = ["v0", "v1", "s0", "s1"];
function furnishRoom(r, R, D, wins, z, u, ord) { var items = [], P = [], Z = [], t = u.type, ok = true, miss = [], k = r.kind;
  var free = function (b, extra) { if (!fxIn(b, R)) return false; for (var i = 0; i < D.ob.length; i++) if (fxHit(b, D.ob[i])) return false; for (var j = 0; j < P.length; j++) if (fxHit(b, P[j])) return false; for (var j2 = 0; j2 < Z.length; j2++) if (fxHit(b, Z[j2])) return false; if (extra) for (var e = 0; e < extra.length; e++) if (fxHit(b, extra[e])) return false; return true; };
  var UZ = (D.open || []).concat([R]), useOK = function (f) { return (fxIn(f, R) || k === "kitchen" && rectIn(f, UZ)) && P.every(function (p) { return !fxHit(f, p); }); };   /* 주방 작업 통로는 트인 이웃 방 (거실 등)으로 넘어가도 됨 */
  var put = function (spec, b, extra) { items.push({ id: spec.id, name: spec.name, layer: spec.layer, fixed: !!spec.fixed, room: r.name, s0: Math.round(b.s0), s1: Math.round(b.s1), v0: Math.round(b.v0), v1: Math.round(b.v1), rot: extra && extra.rot || 0 }); P.push(b); };
  /* 벽을 따라 놓는 긴 가구 (장 · 조리대 · 신발장 · 행거): 가장 긴 빈 구간 */
  var run = function (spec, maxL, sides, noWin) { var best = null, C = []; (sides || FX_SIDES).forEach(function (sd) { var sp = fxSpan(R, sd), a = sp[0];
      for (var x = sp[0]; x <= sp[1]; x += 50) { var b0 = fxBox(R, sd, a, Math.max(1, x - a), spec.d), wh = fxWallHas(R, sd, a, x, D, wins, r.name), bad = !free(b0) || wh.door || noWin && wh.win || spec.front && !useOK(fxFront(b0, sd, spec.front));
        if (bad) { a = x + 50; continue; } var L = Math.min(x - a, maxL || 1e9); if (L >= spec.min) C.push({ L: L, b: fxBox(R, sd, a, L, spec.d), sd: sd, a: a }); } });
    C.sort(function (p, q) { return q.L - p.L; }); var ac = ord && ord.accept; for (var ci = 0; ci < C.length && ci < 60; ci++) { var cc = C[ci]; if (!ac || ac(cc.b, P)) { best = cc; break; } } return best; };
  if (k === "master" || k === "bed" || r.open) {
    var Q = k === "master", spec = Q ? FURN.queen : FURN.single, gw = Q ? spec.w + 2 * FURN.night.w : spec.w, foot = Q ? 1350 : 940, side = r.open ? 0 : 600, best = null;
    FX_SIDES.forEach(function (sd) { fxPositions(R, sd, gw).forEach(function (a) { var g = fxBox(R, sd, a, gw, spec.d); if (!free(g)) return; var wh = fxWallHas(R, sd, a, a + gw, D, wins, r.name); if (wh.door || wh.win && !r.open) return;
      var ft = fxFront(g, sd, r.open ? 0 : foot); if (ft.s1 > ft.s0 && ft.v1 > ft.v0 && !useOK(ft)) return; var onV = sd === "v0" || sd === "v1";
      var sL = onV ? { s0: g.s0 - side, s1: g.s0, v0: g.v0, v1: g.v1 } : { s0: g.s0, s1: g.s1, v0: g.v0 - side, v1: g.v0 }, sR = onV ? { s0: g.s1, s1: g.s1 + side, v0: g.v0, v1: g.v1 } : { s0: g.s0, s1: g.s1, v0: g.v1, v1: g.v1 + side };
      if (side && !useOK(sL) && !useOK(sR)) return; var sp = fxSpan(R, sd), mid = Math.abs((a + gw / 2) - (sp[0] + sp[1]) / 2), sc = -mid / 1000 + (wh.win ? -1 : 0); if (!best || sc > best.sc) best = { sc: sc, g: g, sd: sd, a: a }; }); });
    if (!best) { ok = false; miss.push(spec.name); }
    else { var g = best.g, sd = best.sd, onV2 = sd === "v0" || sd === "v1";
      if (Q) { var nA = fxBox(R, sd, best.a, FURN.night.w, FURN.night.d), bB = fxBox(R, sd, best.a + FURN.night.w, spec.w, spec.d), nB = fxBox(R, sd, best.a + FURN.night.w + spec.w, FURN.night.w, FURN.night.d); put(FURN.night, nA); put(spec, bB, { rot: onV2 ? 0 : 90 }); put(FURN.night, nB); } else put(spec, g, { rot: onV2 ? 0 : 90 });
      Z.push(fxFront(g, sd, r.open ? 0 : foot));   /* 발치는 비워 둠 (사용 공간끼리는 겹쳐도 됨, 몸체와는 안 됨) */
      if (!r.open) { var wr = run(FURN.ward, 0, null, true); if (wr) put(FURN.ward, wr.b); else miss.push(FURN.ward.name); } } }
  else if (k === "living") { var bestL = null, LC = [], BIG = [FURN.sofa3, FURN.sofa2];
    BIG.forEach(function (sf, si) { FX_SIDES.forEach(function (sd) { fxPositions(R, sd, sf.w).forEach(function (a) { var s = fxBox(R, sd, a, sf.w, sf.d); if (!free(s)) return; var wh = fxWallHas(R, sd, a, a + sf.w, D, wins, r.name); if (wh.door || wh.win) return;
      var op2 = fxOpp(sd), onV = sd === "v0" || sd === "v1", dep = onV ? R.v1 - R.v0 : R.s1 - R.s0; if (dep < sf.d + FURN.tvGap + FURN.tv.d) return;
      var c = a + sf.w / 2, tvA = c - FURN.tv.w / 2, tv = fxBox(R, op2, tvA, FURN.tv.w, FURN.tv.d), tvOK = free(tv, [s]) && !fxWallHas(R, op2, tvA, tvA + FURN.tv.w, D, wins, r.name).win && !fxWallHas(R, op2, tvA, tvA + FURN.tv.w, D, wins, r.name).door;
      var tb = fxBox(R, sd, c - FURN.table.w / 2, FURN.table.w, sf.d + FURN.table.gap + FURN.table.d); tb = sd === "v0" ? { s0: tb.s0, s1: tb.s1, v0: tb.v1 - FURN.table.d, v1: tb.v1 } : sd === "v1" ? { s0: tb.s0, s1: tb.s1, v0: tb.v0, v1: tb.v0 + FURN.table.d } : sd === "s0" ? { s0: tb.s1 - FURN.table.d, s1: tb.s1, v0: tb.v0, v1: tb.v1 } : { s0: tb.s0, s1: tb.s0 + FURN.table.d, v0: tb.v0, v1: tb.v1 };
      var tbOK = free(tb, [s].concat(tvOK ? [tv] : [])) && dep >= sf.d + FURN.table.gap + FURN.table.d + 600 + FURN.tv.d;
      var perp = !onV ? 2 : 0, sc = perp + (si === 0 ? 1 : 0) + (tvOK ? 1.5 : 0) + (tbOK ? 0.5 : 0) - Math.abs(c - (fxSpan(R, sd)[0] + fxSpan(R, sd)[1]) / 2) / 4000;
      LC.push({ sc: sc, s: s, sf: sf, tv: tvOK ? tv : null, tb: tbOK ? tb : null }); }); }); });
    LC.sort(function (p, q) { return q.sc - p.sc; }); var acL = ord && ord.accept; for (var li = 0; li < LC.length && li < 60; li++) { var lc = LC[li], bod = [lc.s].concat(lc.tv ? [lc.tv] : []).concat(lc.tb ? [lc.tb] : []); if (!acL || acL(lc.s, P.concat(bod))) { if (acL && lc.tb && !acL(lc.tb, P.concat(bod))) lc.tb = null; bestL = lc; break; } }
    if (!bestL) { ok = false; miss.push(FURN.sofa3.name); } else { put(bestL.sf, bestL.s); if (bestL.tv) put(FURN.tv, bestL.tv); else miss.push(FURN.tv.name); if (bestL.tb) put(FURN.table, bestL.tb); } }
  else if (k === "kitchen") { var EX = ord && ord.extra, cr = EX ? null : run(FURN.counter, 4200, null, false), acc = ord && ord.accept, placeFridge = function (skip) { var fr = null; FX_SIDES.forEach(function (sd) { if (fr || sd === skip) return; fxPositions(R, sd, FURN.fridge.w).some(function (a) { var b = fxBox(R, sd, a, FURN.fridge.w, FURN.fridge.d); if (free(b) && useOK(fxFront(b, sd, 900)) && !fxWallHas(R, sd, a, a + FURN.fridge.w, D, wins, r.name).door && (!acc || acc(b, P))) { fr = b; return true; } return false; }); }); if (fr) put(FURN.fridge, fr); else miss.push(FURN.fridge.name); };
    var placeTable = function () { var tbS = t >= 85 ? FURN.dine6 : FURN.dine4, cb = FURN.chair, bestT = null, TC = [];
      [false, true].forEach(function (rot) { var tw = rot ? tbS.d + 2 * cb : tbS.w, td = rot ? tbS.w : tbS.d + 2 * cb;   /* 의자 띠 포함 상자 */
        for (var s = R.s0; s + tw <= R.s1 + 1; s += 100) for (var v = R.v0; v + td <= R.v1 + 1; v += 100) { var bx = { s0: s, s1: s + tw, v0: v, v1: v + td }; if (!free(bx)) continue; var sc = -(Math.abs((s + tw / 2) - (R.s0 + R.s1) / 2) + Math.abs((v + td / 2) - (R.v0 + R.v1) / 2)) / 1000; TC.push({ sc: sc, bx: bx, rot: rot }); } });
      TC.sort(function (a, b) { return b.sc - a.sc; }); for (var ti = 0; ti < TC.length && ti < 40; ti++) if (!acc || acc(TC[ti].bx, P)) { bestT = TC[ti]; break; }
      if (bestT) { var bx2 = bestT.bx, tbl = bestT.rot ? { s0: bx2.s0 + cb, s1: bx2.s1 - cb, v0: bx2.v0, v1: bx2.v1 } : { s0: bx2.s0, s1: bx2.s1, v0: bx2.v0 + cb, v1: bx2.v1 - cb }; put(tbS, tbl, { rot: bestT.rot ? 90 : 0 }); P.push(bx2); } else miss.push(tbS.name); };
    if (EX) { if (EX.indexOf(FURN.fridge.name) >= 0) placeFridge(null); if (EX.indexOf(FURN.dine4.name) >= 0 || EX.indexOf(FURN.dine6.name) >= 0) placeTable(); }
    else if (!cr) { ok = false; miss.push(FURN.counter.name); }
    else { var L = cr.L, sd3 = cr.sd, a3 = sd3 === "v0" || sd3 === "v1" ? cr.b.s0 : cr.b.v0;
      if (L >= FURN.counter.min + FURN.fridge.w) { put(FURN.fridge, fxBox(R, sd3, a3 + L - FURN.fridge.w, FURN.fridge.w, FURN.fridge.d)); put(FURN.counter, fxBox(R, sd3, a3, L - FURN.fridge.w, FURN.counter.d)); }
      else { put(FURN.counter, cr.b); placeFridge(sd3); }
      Z.push(fxFront(cr.b, sd3, FURN.counter.front));   /* 작업 통로 */
      placeTable(); } }
  else if (k === "bath" || k === "bath_en") { var sh = k === "bath_en" || z.shower || V.shower[t], need = sh ? [FURN.shower, FURN.basin, FURN.toilet] : [FURN.tub, FURN.basin, FURN.toilet];
    if (ord) need = ord.map(function (i) { return need[i]; }); var rev = ord && ord.rev; need.forEach(function (spec) { var bb = null; FX_SIDES.forEach(function (sd) { if (bb) return; var ps = fxPositions(R, sd, spec.w); if (rev) ps.reverse(); ps.some(function (a) { var b = fxBox(R, sd, a, spec.w, spec.d); if (!free(b)) return false; if (fxWallHas(R, sd, a, a + spec.w, D, wins, r.name).door) return false; if (spec.front && !useOK(fxFront(b, sd, spec.front))) return false; bb = { b: b, sd: sd }; return true; }); });
      if (bb) { put(spec, bb.b); if (spec.front) Z.push(fxFront(bb.b, bb.sd, spec.front)); } else { ok = false; miss.push(spec.name); } }); }
  else if (k === "entry") { var sr = run(FURN.shoe, FURN.shoe.max, null, true); if (sr) put(FURN.shoe, sr.b); else miss.push(FURN.shoe.name); }
  else if (k === "utility") { var wb = null; FX_SIDES.forEach(function (sd) { if (wb) return; fxPositions(R, sd, FURN.washer.w).some(function (a) { var b = fxBox(R, sd, a, FURN.washer.w, FURN.washer.d); if (free(b) && !fxWallHas(R, sd, a, a + FURN.washer.w, D, wins, r.name).door) { wb = b; return true; } return false; }); }); if (wb) put(FURN.washer, wb); else miss.push(FURN.washer.name); }
  else if (k === "dress") { var hr = run(FURN.hanger, 0, null, false); if (hr) put(FURN.hanger, hr.b); else miss.push(FURN.hanger.name); }
  return { items: items, ok: ok, miss: miss }; }
/* 방마다 놓기. 필수 (침대 · 소파 · 조리대 · 욕실 기구)가 안 들어가면 문 · 트임을 빼고 다시 → 들어가면 '겹침' (문 자리 탓), 아니면 '못 놓음' */
var FX_NEED = { master: 1, bed: 1, living: 1, kitchen: 1, bath: 1, bath_en: 1 };
function furnish(z, u, ctx) { if (!z || !z.rooms || !z.op) return null; if (z.frameAlt && u.alt) u = u.alt;   /* D-330 */ if (z.door && u.door && (z.door.s !== u.door.s || z.door.v !== u.door.v)) { var u3 = {}; for (var k3 in u) u3[k3] = u[k3]; u3.door = z.door; u = u3; }   /* D-321: 옮긴 현관 */ setE(u, ctx.d); var Wl = u.wall || ctx.wall || V.wall, rooms = z.rooms.filter(function (r) { return r.pcs && r.pcs.length; }), op = z.op, out = { items: [], rooms: [], clash: 0, none: 0, moved: [], src: FURN.src };
  /* D-188 Q1 (mine 추천안): 가구 전에 현관 → 방 문 앞 길을 먼저 잡고 (가구 없는 통행 영역의 가장 넓은 길), 허브 방 (거실 · 주방 · 현관 · 복도) 가구가 그 길 ±0.45m를 피함 */
  var LANE = []; if (V.furnLane) {   /* 시험 (기본 끔): 길이 벽을 따라 붙어 소파 · 조리대 자리를 막음 (D-188 측정) */ try { var p00 = passOf(rooms, op, z, u, ctx, Wl, null, true); (p00 ? p00.doors : []).forEach(function (dq) { (dq.path || []).forEach(function (pt, ii) { if (ii % 3) return; LANE.push({ s0: pt[0] - 450, s1: pt[0] + 450, v0: pt[1] - 450, v1: pt[1] + 450 }); }); }); } catch (e) { LANE = []; } }
  var HUBF = { living: 1, kitchen: 1, entry: 1, hall: 1 };
  var ORD = [null, [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], ORDS = []; ORD.forEach(function (o) { ORDS.push(o); var q = (o || [0, 1, 2]).slice(); q.rev = true; ORDS.push(q); });
  /* D-188 Q1: 거실 · 주방은 다른 방 뒤에, 후보마다 '현관 → 방 문 앞 0.9m 길이 지금보다 나빠지지 않는가'를 보고 고름 (passOf, 가구 = 장애물) */
  var BASEF = function (L) { return L.filter(function (it) { return it.layer === "base" || it.id === FURN.shoe.id; }); }, pwF = function (L) { return passOf(rooms, op, z, u, ctx, Wl, BASEF(L)); }, PATHK = { living: 1, kitchen: 1 };
  var mkAcc = function (r) { if (!PATHK[r.kind] || V.whatIf.noPathAcc) return null; var pb = pwF(out.items), b0 = pb ? pb.bad : 0; return function (bx, Pc) { var L = out.items.concat((Pc || []).map(function (q) { return { layer: "base", s0: q.s0, s1: q.s1, v0: q.v0, v1: q.v1 }; })).concat([{ layer: "base", s0: bx.s0, s1: bx.s1, v0: bx.v0, v1: bx.v1 }]), q2 = pwF(L); return !q2 || q2.bad <= b0; }; };
  var one = function (r) { var best = null, any0 = false, isB = r.kind === "bath" || r.kind === "bath_en", acc0 = mkAcc(r);
    var opn = []; (op.doors || []).forEach(function (q) { if (q.type !== "open" || q.a !== r.name && q.b !== r.name) return; var nb = rooms.filter(function (x) { return x.name === (q.a === r.name ? q.b : q.a); })[0]; if (nb) opn = opn.concat(nb.pcs); }); opn = opn.concat(r.pcs);
    fxRegions(r).forEach(function (P) { var R = fxClear(P, rooms, ctx, Wl), D = fxDoors(r, op, R, rooms); D.open = opn; if (HUBF[r.kind] && r.kind !== "entry" && LANE.length) D.ob = D.ob.concat(LANE.filter(function (q) { return fxHit(q, R); })); var xT = r.kind === "kitchen" && !V.whatIf.kitAnyRegion && (Math.abs(P.v0 - E0) < 5 || Math.abs(P.v1 - E1) < 5) ? 50 : 0;   /* D-299 ① (Q-123 (b)): 주방 가구는 외벽 (창)에 닿은 조각 먼저 — LDK 축 가운데 줄 몫 (복도 줄)에 조리대가 놓이지 않게 */
      (isB ? ORDS : [acc0 ? (function () { var o0 = []; o0.accept = acc0; return o0; })() : null]).forEach(function (o) { if (best && best.f.ok && !best.f.miss.length && best.sc >= 100 + xT) return; var f = furnishRoom(r, R, D, op.wins || [], z, u, o), sc = (f.ok ? 100 : 0) - f.miss.length + (f.ok ? xT : 0); if (!best || sc > best.sc) best = { f: f, sc: sc }; if (!f.ok && !any0) any0 = furnishRoom(r, R, { ob: [], lines: [] }, op.wins || [], z, u, o).ok; }); });
    if (r.kind === "kitchen" && best.f.ok && best.f.miss.length) { var used = best.f.items.map(function (it) { return it; });   /* 냉장고 · 식탁이 남으면 같은 방의 다른 조각에 */
      fxRegions(r).forEach(function (P) { if (!best.f.miss.length) return; var R = fxClear(P, rooms, ctx, Wl), D = fxDoors(r, op, R, rooms); D.open = opn; D.ob = D.ob.concat(used); var ex = best.f.miss.slice(); ex.extra = ex; var o2 = []; o2.extra = ex; var f2 = furnishRoom(r, R, D, op.wins || [], z, u, o2);
        if (f2.items.length) { best.f.items = best.f.items.concat(f2.items); used = used.concat(f2.items); best.f.miss = best.f.miss.filter(function (m) { return f2.items.every(function (it) { return it.name !== m; }); }); } }); }
    var st = best.f.ok ? (best.f.miss.length ? "part" : "ok") : any0 ? "clash" : "none"; return { f: best.f, st: st }; };
  rooms.slice().sort(function (a, b) { return (PATHK[a.kind] ? 1 : 0) - (PATHK[b.kind] ? 1 : 0); }).forEach(function (r) { if (!FX_NEED[r.kind] && !r.open && ["entry", "utility", "dress"].indexOf(r.kind) < 0) return; var x = one(r);
    /* Q5: 겹치면 이 방 문을 같은 맞닿은 변의 다른 끝 · 반대 경첩으로 옮겨 봄 (열림이 방 안 · 문 앞이 이웃 방 안 · 다른 문과 안 겹칠 때만) */
    if (x.st === "clash" && !V.whatIf.noFurnDoor) { var dr = (op.doors || []).filter(function (q) { return q.type === "swing" && q.a === r.name; })[0], nb = dr && rooms.filter(function (q) { return q.name === dr.b; })[0];
      if (dr && nb) { /* D-187 ① (mine 추천안): 문 자리 후보 = 이 방과 0.9m 넘게 맞닿은 이웃 (원래 이웃 + 허브 방: 복도 · 거실 · 주방 · 현관)의 모든 맞닿은 변 × 100mm × 경첩 둘, 원래 자리에서 가까운 순 */
        var keep = JSON.stringify(dr), w = dr.w, F = 900, jb = V.door.jamb || 100, c0 = (dr.lo + dr.hi) / 2, tried = [], HUBN = { hall: 1, living: 1, kitchen: 1, entry: 1 };
        rooms.forEach(function (q) { if (q === r || q !== nb && !HUBN[q.kind]) return; segsOf(r, q).forEach(function (sg) { if (sg.hi - sg.lo < w + 2 * jb) return; for (var lo = sg.lo + jb; lo + w <= sg.hi - jb + 1; lo += 100) [lo, lo + w].forEach(function (hg) { tried.push({ nb: q, ax: sg.ax, at: sg.at, side: sg.side, lo: lo, hi: lo + w, hinge: hg, dd: (sg.ax === dr.ax && Math.abs(sg.at - dr.at) < 2 ? 0 : 3000) + Math.abs(lo + w / 2 - c0) }); }); }); });
        tried.sort(function (a, b) { return a.dd - b.dd; });
        tried.slice(0, 240).some(function (c) { var sd = c.side, at = c.at, sw = c.ax === "v" ? { s0: c.lo, s1: c.hi, v0: sd < 0 ? at - w : at, v1: sd < 0 ? at : at + w } : { s0: sd < 0 ? at - w : at, s1: sd < 0 ? at : at + w, v0: c.lo, v1: c.hi }, fr = c.ax === "v" ? { s0: c.lo, s1: c.hi, v0: sd < 0 ? at : at - F, v1: sd < 0 ? at + F : at } : { s0: sd < 0 ? at : at - F, s1: sd < 0 ? at + F : at, v0: c.lo, v1: c.hi };
          if (!rectIn(sw, r.pcs) || !rectIn(fr, c.nb.pcs)) return false; if ((op.doors || []).some(function (q) { return q !== dr && q.type === "swing" && (fxHit(q.swing, sw) || fxHit(q.swing, fr) || fxHit(q.front, sw)); })) return false;
          dr.b = c.nb.name; dr.ax = c.ax; dr.at = c.at; dr.side = sd; dr.lo = c.lo; dr.hi = c.hi; dr.hinge = c.hinge; dr.swing = sw; dr.front = fr; var y = one(r); if (y.st === "ok" || y.st === "part") { x = y; out.moved.push(r.name); return true; }
          var o = JSON.parse(keep); ["b", "ax", "at", "side", "lo", "hi", "hinge", "swing", "front"].forEach(function (k) { dr[k] = o[k]; }); return false; }); } }
    out.items = out.items.concat(x.f.items); out.rooms.push({ room: r.name, kind: r.kind, st: x.st, miss: x.f.miss }); if (x.st === "clash") out.clash++; if (x.st === "none") out.none++; });
  /* D-185 통로 지키기 (ai-draft): 가구를 넣은 뒤 현관 → 방 문 앞 길이 0.9m 아래로 좁아지면 막는 가구 (식탁 · 냉장고 · 거실 테이블 · TV장 · 소파 · 신발장 순)를 찾아 같은 방 다른 자리 (식탁 · 냉장고)로, 안 되면 뺌 (out.dropped) */
  out.dropped = []; out.relocated = [];
  try { if (out.moved.length) op.iw = innerWalls(rooms, op, z, Wl); var BASE = function (L) { return L.filter(function (it) { return it.layer === "base" || it.id === FURN.shoe.id; }); }, pw = function (L) { return passOf(rooms, op, z, u, ctx, Wl, BASE(L)); }, p0 = pw(out.items), HUBR = {}; rooms.forEach(function (q) { if (q.kind === "living" || q.kind === "kitchen" || q.kind === "entry" || q.kind === "hall") HUBR[q.name] = 1; });
    var ORDN = [FURN.dine6.name, FURN.dine4.name, FURN.fridge.name, FURN.table.name, FURN.tv.name, FURN.sofa2.name, FURN.sofa3.name, FURN.shoe.name, FURN.counter.name];
    if (p0 && p0.bad && !V.whatIf.noFurnPass) ORDN.forEach(function (nmx) { out.items.filter(function (it) { return it.name === nmx && HUBR[it.room]; }).forEach(function (it) { if (!p0.bad) return; var rest = out.items.filter(function (q) { return q !== it; }), p2 = pw(nmx === FURN.counter.name ? rest.filter(function (q) { return q.room !== it.room; }) : rest); if (!(p2.bad < p0.bad || p2.min > p0.min)) return;   /* 조리대는 주방 가구를 모두 걷었을 때로 판단 */
      var r = rooms.filter(function (q) { return q.name === it.room; })[0], re = null;
      if (r.kind === "kitchen" && nmx === FURN.counter.name) { /* 조리대가 막으면 주방 가구를 모두 걷고 통로를 지키는 자리로 다시 */ var restK = rest.filter(function (q) { return q.room !== r.name; }), pK = pw(restK), o3 = []; o3.accept = function (bx) { var cur = restK.concat(KACC).concat([{ layer: "base", s0: bx.s0, s1: bx.s1, v0: bx.v0, v1: bx.v1 }]); return pw(cur).bad <= pK.bad; }; var KACC = [], bestK = null;
        fxRegions(r).forEach(function (P) { var R = fxClear(P, rooms, ctx, Wl), D = fxDoors(r, op, R, rooms); D.open = r.pcs; var f3 = furnishRoom(r, R, D, op.wins || [], z, u, o3); if (f3.ok && (!bestK || f3.items.length > bestK.items.length)) bestK = f3; });
        if (bestK && pw(restK.concat(bestK.items)).bad < p0.bad) { out.items = restK.concat(bestK.items); p0 = pw(out.items); out.relocated.push(r.name + " 주방 가구"); var rk = out.rooms.filter(function (q) { return q.room === r.name; })[0]; if (rk) { rk.miss = bestK.miss.slice(); rk.st = bestK.miss.length ? "part" : "ok"; } } return; }
      if (r.kind === "kitchen" && (nmx === FURN.fridge.name || nmx === FURN.dine6.name || nmx === FURN.dine4.name)) { var ex = [nmx], o2 = []; o2.extra = ex; o2.accept = function (bx) { var q = pw(rest.concat([{ layer: "base", s0: bx.s0, s1: bx.s1, v0: bx.v0, v1: bx.v1 }])); return q.bad <= p2.bad; };
        fxRegions(r).some(function (P) { var R = fxClear(P, rooms, ctx, Wl), D = fxDoors(r, op, R, rooms); D.ob = D.ob.concat(rest.filter(function (q) { return q.room === r.name; })); var f2 = furnishRoom(r, R, D, op.wins || [], z, u, o2); if (f2.items.length) { re = f2.items; return true; } return false; }); }
      out.items = rest.concat(re || []); p0 = pw(out.items); (re ? out.relocated : out.dropped).push(it.room + " " + nmx); var rr = out.rooms.filter(function (q) { return q.room === it.room; })[0]; if (rr && !re) { rr.miss.push(nmx + " (통로)"); if (rr.st === "ok") rr.st = "part"; } }); });
    out.pass = p0; } catch (e) { out.err = e.message; }
  z.furn = out; return out; }
function roomAt(rooms, s, v) { for (var i = 0; i < rooms.length; i++) { var pc = rooms[i].pcs; for (var k = 0; k < pc.length; k++) { var x = pc[k]; if (s >= x.s0 && s <= x.s1 && v >= x.v0 && v <= x.v1) return rooms[i]; } } return null; }
/* D-375 E1a (D-374): 수동 주호 = 얼린 방 · 문 · 창은 그대로 두고 내부 벽 · 통행 · PD만 다시 셈 (엔진 탐색 없음) */
function reWalls(z, u, ctx) { var op = z && z.op; if (!op) return z; var rooms = (z.rooms || []).filter(function (r) { return r.pcs && r.pcs.length; }), Wl = u.wall || ctx.wall || V.wall;
  try { op.iw = innerWalls(rooms, op, z, Wl); op.pass = passOf(rooms, op, z, u, ctx, Wl); } catch (e) { op.notes = (op.notes || []).concat(["내부 벽 오류 " + e.message]); }
  try { op.pd = V.whatIf.noPD ? [] : pdOf(rooms, op); } catch (e) { op.pd = []; } return z; }
function innerWalls(rooms, op, out, Wl) {
  var E = {}; rooms.forEach(function (r) { r.pcs.forEach(function (x) {
    [["v", x.v0, x.s0, x.s1], ["v", x.v1, x.s0, x.s1], ["s", x.s0, x.v0, x.v1], ["s", x.s1, x.v0, x.v1]].forEach(function (e) { var k = e[0] + Math.round(e[1]); (E[k] = E[k] || { ax: e[0], at: e[1], pts: [] }).pts.push(e[2], e[3]); }); }); });
  var lines = (out.struct && out.struct.lines) || [], segs = [];
  Object.keys(E).forEach(function (k) { var g = E[k], P = g.pts.map(Math.round).sort(function (a, b) { return a - b; }).filter(function (x, i, A) { return !i || x - A[i - 1] > 2; }), cur = null;
    for (var i = 0; i + 1 < P.length; i++) { var m = (P[i] + P[i + 1]) / 2, A = g.ax === "s" ? roomAt(rooms, g.at - 40, m) : roomAt(rooms, m, g.at - 40), B = g.ax === "s" ? roomAt(rooms, g.at + 40, m) : roomAt(rooms, m, g.at + 40);
      if (!A || !B || A === B) { cur = null; continue; }
      var kind = g.ax === "s" && lines.some(function (L) { return Math.abs(L - g.at) < 5; }) ? "inlb" : "nonlb", pr = [A.name, B.name].sort().join("|");
      if (cur && cur.pr === pr && cur.kind === kind && Math.abs(cur.hi - P[i]) < 3) cur.hi = P[i + 1];
      else { cur = { ax: g.ax, at: g.at, lo: P[i], hi: P[i + 1], kind: kind, a: A.name, b: B.name, pr: pr, cuts: [], t: kind === "inlb" ? 2 * Wl.party : 2 * Wl.nonlb }; segs.push(cur); } } });
  var pier = V.door.pier, lbOpen = [];
  op.doors.forEach(function (o) { var pr = [o.a, o.b].sort().join("|");
    segs.forEach(function (w) { if (w.pr !== pr) return;
      if (o.type === "swing") { if (w.ax === o.ax && Math.abs(w.at - o.at) < 3 && o.lo >= w.lo - 3 && o.hi <= w.hi + 3) w.cuts.push([o.lo, o.hi, "door"]); return; }
      if (o.type === "slide") { var g = o.seg; if (!g || g.ax !== w.ax || Math.abs(g.at - w.at) > 3) return; var lo = Math.max(w.lo, g.lo) + pier, hi = Math.min(w.hi, g.hi) - pier; if (hi - lo > 300) w.cuts.push([lo, hi, "slide"]); return; }
      if (o.type === "open") { if (w.kind === "nonlb") { w.cuts.push([w.lo, w.hi, "open"]); w.open = true; } else { var hallX = /복도|현관/.test(w.a + "|" + w.b), lo2 = hallX ? w.lo : w.lo + pier, hi2 = hallX ? w.hi : w.hi - pier;   /* D-176 ①: 복도 · 현관을 가로지르면 복도 폭 그대로 (보 · 인방, ai) */
        if (hi2 - lo2 > 300) { w.cuts.push([lo2, hi2, "open"]); lbOpen.push(Math.round(hi2 - lo2)); } } } }); });
  segs.forEach(function (w) { w.cuts.sort(function (a, b) { return a[0] - b[0]; }); delete w.pr; });
  var len = { nonlb: 0, inlb: 0 }; segs.forEach(function (w) { var c = w.cuts.reduce(function (t, x) { return t + x[1] - x[0]; }, 0); len[w.kind] += (w.hi - w.lo - c) / 1000; });
  return { segs: segs, len: { nonlb: Math.round(len.nonlb * 100) / 100, inlb: Math.round(len.inlb * 100) / 100 }, lbOpen: lbOpen, lbOpenMax: lbOpen.length ? Math.max.apply(null, lbOpen) : 0 }; }
/* ---------- D-175 통행 영역 (mine: 문 공간과 복도 영역을 같이) ----------
   통행 영역 = 현관 · 복도 · TV 거실 · 주방 조각에서 벽 두께를 뺀 안목 바닥 (가구는 아직 없음 → ④ 뒤 다시). 100mm 격자.
   ① 복도 안목 폭 = 복도 줄 깊이 − 양쪽 벽 두께 절반 (보고, 기준 1.2m는 지금 중심선) ② 방 문마다 문 앞 0.9m 자리가 통행 영역 안인지
   ③ 현관 문 자리에서 방 문 앞마다 가장 넓은 길의 가장 좁은 안목 폭 (끝점 0.6m 안은 뺌, 참고값 0.9m). 측정만 */
function passOf(rooms, op, out, u, ctx, Wl, ob, wantPath) {
  var d = ctx.d, G0 = 100, HUBK = { entry: 1, hall: 1, living: 1, kitchen: 1 }, hub = rooms.filter(function (r) { return HUBK[r.kind]; }); if (!hub.length) return null;
  var all = []; rooms.forEach(function (r) { r.pcs.forEach(function (x) { all.push(x); }); });
  var s0 = Math.min.apply(null, all.map(function (x) { return x.s0; })) - G0, v0 = Math.min(0, E0) - G0, nx = Math.ceil((Math.max.apply(null, all.map(function (x) { return x.s1; })) - s0) / G0) + 2, ny = Math.ceil((Math.max(d, E1) - v0 + G0) / G0) + 1;
  /* 벽: 내부 벽 (개구부 뺀 부분) + 주호 윤곽 (방 조각 변 중 바깥이 빈 곳: v = 0 · d는 외벽 안쪽면 Wl.ext, 그 밖은 Wl.party) */
  var bars = []; (op.iw ? op.iw.segs : []).forEach(function (w) { var iv = [], c0 = w.lo; w.cuts.forEach(function (c) { if (c[0] > c0) iv.push([c0, c[0]]); c0 = Math.max(c0, c[1]); }); if (c0 < w.hi) iv.push([c0, w.hi]);
    iv.forEach(function (q) { bars.push(w.ax === "s" ? { s0: w.at - w.t / 2, s1: w.at + w.t / 2, v0: q[0], v1: q[1] } : { s0: q[0], s1: q[1], v0: w.at - w.t / 2, v1: w.at + w.t / 2 }); }); });
  var cell = new Uint8Array(nx * ny), cen = function (i, j) { return [s0 + (i + 0.5) * G0, v0 + (j + 0.5) * G0]; };
  for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) { var c = cen(i, j), r = roomAt(hub, c[0], c[1]); if (!r) continue;
    if (c[1] < Wl.ext || c[1] > d - Wl.ext) continue;
    var ok = true; for (var b = 0; b < bars.length && ok; b++) { var q = bars[b]; if (c[0] > q.s0 && c[0] < q.s1 && c[1] > q.v0 && c[1] < q.v1) ok = false; }
    if (ok) { /* 주호 윤곽 (다른 주호 · 코어 쪽) 두께 절반 */ var nb = [[c[0] - Wl.party, c[1]], [c[0] + Wl.party, c[1]], [c[0], c[1] - Wl.party], [c[0], c[1] + Wl.party]]; for (var k = 0; k < 4 && ok; k++) if (!roomAt(rooms, nb[k][0], nb[k][1])) ok = false; }
    if (ok && ob) for (var oi = 0; oi < ob.length && ok; oi++) { var q2 = ob[oi]; if (c[0] > q2.s0 && c[0] < q2.s1 && c[1] > q2.v0 && c[1] < q2.v1) ok = false; }   /* D-185 Q6: 가구 = 장애물 */
    if (ok) cell[j * nx + i] = 1; }
  var idx = function (sv) { var i = Math.floor((sv[0] - s0) / G0), j = Math.floor((sv[1] - v0) / G0); if (i < 0 || j < 0 || i >= nx || j >= ny) return -1; return j * nx + i; };
  var near = function (sv) { var bi = -1, bd = 1e18; for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) { if (!cell[j * nx + i]) continue; var c = cen(i, j), dd = Math.hypot(c[0] - sv[0], c[1] - sv[1]); if (dd < bd) { bd = dd; bi = j * nx + i; } } return bd < 700 ? bi : -1; };
  /* 장애물까지 거리 (8방향 두 번 훑기) */
  var N = nx * ny, clr = new Float64Array(N); for (var k2 = 0; k2 < N; k2++) clr[k2] = cell[k2] ? 1e9 : 0;
  for (var pass = 0; pass < 2; pass++) for (var jj = pass ? ny - 1 : 0; pass ? jj >= 0 : jj < ny; jj += pass ? -1 : 1) for (var ii = pass ? nx - 1 : 0; pass ? ii >= 0 : ii < nx; ii += pass ? -1 : 1) { var kk = jj * nx + ii; if (!cell[kk]) continue;
    [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.414], [1, -1, 1.414]].forEach(function (t) { var i2 = ii + (pass ? -t[0] : t[0]), j2 = jj + (pass ? -t[1] : t[1]), vv = (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= ny) ? 0 : clr[j2 * nx + i2]; if (vv + t[2] < clr[kk]) clr[kk] = vv + t[2]; }); }
  var widest = function (from, to) { if (from < 0 || to < 0) return 0; var P0 = cen(from % nx, Math.floor(from / nx)), P1 = cen(to % nx, Math.floor(to / nx)), bott = new Float64Array(N).fill(-1), prv = wantPath ? new Int32Array(N).fill(-1) : null, H = [from]; bott[from] = 1e9;
    while (H.length) { var bi = 0; for (var z = 1; z < H.length; z++) if (bott[H[z]] > bott[H[bi]]) bi = z; var k3 = H.splice(bi, 1)[0]; if (k3 === to) break; var i3 = k3 % nx, j3 = Math.floor(k3 / nx);
      for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) { if (!di && !dj) continue; var i4 = i3 + di, j4 = j3 + dj; if (i4 < 0 || j4 < 0 || i4 >= nx || j4 >= ny) continue; var m = j4 * nx + i4; if (!cell[m]) continue;
        var c = cen(i4, j4), sk = Math.hypot(c[0] - P0[0], c[1] - P0[1]) < 600 || Math.hypot(c[0] - P1[0], c[1] - P1[1]) < 600, bv = Math.min(bott[k3], sk ? 1e9 : (2 * clr[m] - 1) * G0); if (bv > bott[m]) { bott[m] = bv; if (prv) prv[m] = k3; H.push(m); } } }
    if (prv && bott[to] >= 0) { var pth = [], k5 = to, g5 = 0; while (k5 >= 0 && g5++ < N) { pth.push(cen(k5 % nx, Math.floor(k5 / nx))); if (k5 === from) break; k5 = prv[k5]; } widest.path = pth; } else widest.path = null;   /* D-188: 길 (칸 가운데 점) */
    return bott[to] < 0 ? 0 : Math.min(bott[to], 9999); };
  /* D-188: 가구 길 = 0.9m가 되는 칸 (벽까지 ≥ 0.45m, 양 끝 0.6m 안은 봐줌)으로 가는 가장 짧은 길 (4방향 넓이 우선, 벽을 따라 꺾임) */
  var lane = function (from, to) { if (from < 0 || to < 0) return null; var P0 = cen(from % nx, Math.floor(from / nx)), P1 = cen(to % nx, Math.floor(to / nx)), pv = new Int32Array(N).fill(-2), Q = [from]; pv[from] = -1;
    for (var qi = 0; qi < Q.length; qi++) { var k6 = Q[qi]; if (k6 === to) break; var i6 = k6 % nx, j6 = Math.floor(k6 / nx); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (dd) { var i7 = i6 + dd[0], j7 = j6 + dd[1]; if (i7 < 0 || j7 < 0 || i7 >= nx || j7 >= ny) return; var m = j7 * nx + i7; if (!cell[m] || pv[m] !== -2) return;
      var c = cen(i7, j7), sk = Math.hypot(c[0] - P0[0], c[1] - P0[1]) < 600 || Math.hypot(c[0] - P1[0], c[1] - P1[1]) < 600; if (!sk && clr[m] * G0 < 450) return; pv[m] = k6; Q.push(m); }); }
    if (pv[to] === -2) return widest(from, to) >= 0 ? widest.path : null; var pth = [], k8 = to; while (k8 >= 0) { pth.push(cen(k8 % nx, Math.floor(k8 / nx))); k8 = pv[k8]; } return pth; };
  /* 시작 = 현관 상자 가운데 (현관문 안쪽) */
  var en = rooms.filter(function (r) { return r.kind === "entry"; })[0]; if (!en) return null; var st = near([(en.s0 + en.s1) / 2, (en.v0 + en.v1) / 2]);
  var kindOf = {}; rooms.forEach(function (r) { kindOf[r.name] = r.kind; });
  var res = []; op.doors.forEach(function (o) { if (o.type !== "swing" || !HUBK[kindOf[o.b]]) return; var f = o.front, c = [(f.s0 + f.s1) / 2, (f.v0 + f.v1) / 2];   /* 통행 영역에 여는 문만 (방을 거쳐 들어가는 드레스룸 · 수납 · 부부욕실은 빼고) */
    /* 문 앞 자리가 통행 영역 안인지: 문 앞 0.9m 상자의 가운데 줄 점 5개 */
    var inN = 0; for (var t = 0; t < 5; t++) { var pt = o.ax === "s" ? [(f.s0 + f.s1) / 2, f.v0 + (f.v1 - f.v0) * (t + 0.5) / 5] : [f.s0 + (f.s1 - f.s0) * (t + 0.5) / 5, (f.v0 + f.v1) / 2]; var id = idx(pt); if (id >= 0 && cell[id]) inN++; }
    var w = widest(st, near(c)); res.push({ room: o.a, w: Math.round(w), front: inN >= 4, path: wantPath ? lane(st, near(c)) : undefined }); });
  var hl = rooms.filter(function (r) { return r.kind === "hall"; }), hc = hl.length ? Math.min.apply(null, hl.map(function (r) { return (r.v1 - r.v0) - 2 * Wl.nonlb; })) : null;
  return { doors: res, min: res.length ? Math.min.apply(null, res.map(function (x) { return x.w; })) : null, bad: res.filter(function (x) { return x.w < 900; }).length, frontOut: res.filter(function (x) { return !x.front; }).length, hallClear: hc != null ? Math.round(hc) : null };
}
/* ---------- D-176 B 현관 → 거실 시선 (juho engine.js Raster.los · gridNodes · visibilityBitsets를 옮김, 출처 Turner et al. 2001 · Benedikt 1979) ----------
   눈높이 래스터 (5cm): 방 바닥 = 보임, 벽 (내부 벽의 막힌 부분 · 주호 윤곽 두께) = 막힘, 문 · 미닫이 · 트인 연결 자리 = 보임 (juho처럼 문은 열린 것으로 봄). 가구는 아직 없음 (④ 뒤 다시).
   지점 = 0.3m 격자. 시선 = 두 지점 잇는 선분이 5cm마다 보이는 칸만 지남.
   (가) 현관 아이소비스트 중 LDK (TV 거실 + 주방/식당) 지점 수 × 0.09㎡ · LDK 대비 비율 (나) 시선 단계 = 현관 지점에서 거실 지점까지 시선 그래프 깊이 − 1 (0 = 바로 보임, 1 = 한 번 꺾임 …) (다) LDK 최장 시선 (서로 보이는 LDK 지점 사이 가장 먼 거리). 측정만, 칸막이 탐색에는 안 씀 */
function visOf(x, u, ctx) {
  if (x && x.frameAlt && u && u.alt) u = u.alt;   /* D-330 */
  if (!x || !x.op || !x.rooms || !x.rooms.length) return null;
  var d = ctx.d, Wl = u.wall || ctx.wall || V.wall, FINE = 50, GN = 300, rooms = x.rooms.filter(function (r) { return r.pcs && r.pcs.length; });
  var all = []; rooms.forEach(function (r) { r.pcs.forEach(function (p) { all.push(p); }); });
  var s0 = Math.min.apply(null, all.map(function (p) { return p.s0; })), s1 = Math.max.apply(null, all.map(function (p) { return p.s1; })), nx = Math.ceil((s1 - s0) / FINE) + 1, VB = Math.min(0, E0), ny = Math.ceil((Math.max(d, E1) - VB) / FINE) + 1, eye = new Uint8Array(nx * ny);
  var at = function (s, v) { var i = Math.floor((s - s0) / FINE), j = Math.floor((v - VB) / FINE); return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : j * nx + i; };
  var bars = []; (x.op.iw ? x.op.iw.segs : []).forEach(function (w) { var iv = [], c0 = w.lo; w.cuts.forEach(function (c) { if (c[0] > c0) iv.push([c0, c[0]]); c0 = Math.max(c0, c[1]); }); if (c0 < w.hi) iv.push([c0, w.hi]);
    iv.forEach(function (q) { bars.push(w.ax === "s" ? { s0: w.at - w.t / 2, s1: w.at + w.t / 2, v0: q[0], v1: q[1] } : { s0: q[0], s1: q[1], v0: w.at - w.t / 2, v1: w.at + w.t / 2 }); }); });
  for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) { var cs = s0 + (i + 0.5) * FINE, cv = VB + (j + 0.5) * FINE; if (cv < E0 + Wl.ext || cv > E1 - Wl.ext || !roomAt(rooms, cs, cv)) continue;
    var ok = true; for (var b = 0; b < bars.length && ok; b++) { var q = bars[b]; if (cs > q.s0 && cs < q.s1 && cv > q.v0 && cv < q.v1) ok = false; }
    if (ok && (!roomAt(rooms, cs - Wl.party, cv) || !roomAt(rooms, cs + Wl.party, cv) || !roomAt(rooms, cs, cv - Wl.party) || !roomAt(rooms, cs, cv + Wl.party))) ok = false;
    if (ok) eye[j * nx + i] = 1; }
  var free = function (s, v) { var k = at(s, v); return k >= 0 && eye[k] === 1; };
  var los = function (a, b2) { var L = Math.hypot(b2[0] - a[0], b2[1] - a[1]), n = Math.max(1, Math.ceil(L / FINE)); for (var t = 0; t <= n; t++) if (!free(a[0] + (b2[0] - a[0]) * t / n, a[1] + (b2[1] - a[1]) * t / n)) return false; return true; };
  var nodes = []; for (var gj = 0; gj * GN < d; gj++) for (var gi = 0; s0 + gi * GN < s1; gi++) { var p = [s0 + (gi + 0.5) * GN, (gj + 0.5) * GN]; if (free(p[0], p[1])) { var rm = roomAt(rooms, p[0], p[1]); nodes.push({ p: p, k: rm ? rm.kind : null, n: rm ? rm.name : null }); } }
  var en = rooms.filter(function (r) { return r.kind === "entry"; })[0]; if (!en || !nodes.length) return null;
  var dp = u.door ? [u.door.s, u.door.v] : [(en.s0 + en.s1) / 2, (en.v0 + en.v1) / 2]; if (u.door && x.rooms) { /* 현관 문 = 링 좌표가 칸막이와 같은 기준 (partition이 문 s를 기준점으로 펼침) */ dp = [en.s0 <= u.door.s && u.door.s <= en.s1 ? u.door.s : (en.s0 + en.s1) / 2, u.door.v]; }
  var st = -1, bd = 1e18; nodes.forEach(function (nd, k) { if (nd.n !== en.name) return; var dd = Math.hypot(nd.p[0] - dp[0], nd.p[1] - dp[1]); if (dd < bd) { bd = dd; st = k; } }); if (st < 0) return null;
  var LDKk = { living: 1, kitchen: 1 }, ldk = nodes.map(function (nd, k) { return LDKk[nd.k] ? k : -1; }).filter(function (k) { return k >= 0; });
  /* (가) 현관 아이소비스트 */
  var seen = nodes.map(function (nd, k) { return k === st || los(nodes[st].p, nd.p); }), visL = ldk.filter(function (k) { return seen[k]; }).length;
  /* (나) 시선 단계: 거실 지점까지 */
  var depth = nodes.map(function () { return -1; }); depth[st] = 0; var fr = [st], dep = 0, turns = null, hasLv = nodes.some(function (nd) { return nd.k === "living"; });
  while (fr.length && turns === null && dep < 6) { dep++; var nx2 = []; for (var k3 = 0; k3 < nodes.length; k3++) { if (depth[k3] >= 0) continue; for (var f = 0; f < fr.length; f++) if (dep === 1 ? seen[k3] : los(nodes[fr[f]].p, nodes[k3].p)) { depth[k3] = dep; nx2.push(k3); break; } }
    if (nx2.some(function (k) { return nodes[k].k === "living"; })) turns = dep - 1; fr = nx2; }
  /* (다) LDK 최장 시선 */
  var best = 0, bl = null; for (var a2 = 0; a2 < ldk.length; a2++) for (var b3 = a2 + 1; b3 < ldk.length; b3++) { var A = nodes[ldk[a2]].p, B2 = nodes[ldk[b3]].p, L2 = Math.hypot(A[0] - B2[0], A[1] - B2[1]); if (L2 <= best) continue; if (los(A, B2)) { best = L2; bl = [A, B2]; } }
  return { ldkSeen: Math.round(visL * GN * GN / 1e6 * 10) / 10, ldkAll: Math.round(ldk.length * GN * GN / 1e6 * 10) / 10, ratio: ldk.length ? Math.round(visL / ldk.length * 100) / 100 : 0, turns: hasLv ? turns : null, longest: Math.round(best), line: bl, entry: nodes[st].p, iso: nodes.filter(function (nd, k) { return seen[k]; }).map(function (nd) { return nd.p; }), n: nodes.length };
}
function partitionAll(units, ctx, decs) {
  decs = decs || units.map(function (u) { return decompose(u, ctx); });
  var R = units.map(function (u, i) { return partition(u, ctx, decs[i]); }), sum = { fit: 0, below: 0, short: 0, fail: 0, skip: 0, openOnly: 0 };
  R.forEach(function (r) { sum[r.status]++; if (r.openOnly) sum.openOnly++; });
  return { units: R, sum: sum };
}

var API = { VERSION: VERSION, furnish: furnish, FURN: FURN, openings: openings, vis: visOf, engine: engine, status: status, V: V, decompose: decompose, decomposeAll: decomposeAll, structLines: structLines, programOf: programOf, doorCheap: doorCheap, doorCands: doorCands, partition: partition, partitionAll: partitionAll, reWalls: reWalls, programFor: programFor, slabsOf: slabsOf };
if (typeof module !== "undefined" && module.exports) module.exports = API;
else root.UNITFILL = API;
})(this);
