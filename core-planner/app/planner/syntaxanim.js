/* syntaxanim.js — 스페이스 신택스 애니메이션 (기준층 평면 뷰포트 안, 읽기 전용 연출).
   mine 2026-12-17 시퀀스: 주호벽 숨김(코어만) → 코어마다 주호 덩어리 → 주호 경계벽이 끝점에서 반대 끝점으로 그려짐 → 멈춤
   → 경계 안에 조닝 버블 + 정당화 그래프 → 버블 터짐 + 주호 내부 벽이 그려짐 → 원래 평면 (잠금 유지).
   '잠금' = 재생 중 · 모드 중 캔버스 입력(선택 · 이동 · 삭제 · 키)을 막음. 객체는 건드리지 않음. 확대 · 이동(휠)은 허용.
   그림은 core-planner.html의 전역 (ctx, w2s, svToW, view, UNITS, roomsNow, col)을 그대로 써서 PNG · SVG 내보내기 (imgRender)에도 같이 찍힘.
   단계 6 (퍼짐): 외부 입구 → 코어 → 코어 현관 → 방 (깊이 순). 코어 출입구 = 계단 중심 (ai-draft), 코어 홀을 따라 현관 문까지 (mine 2026-12-17 "벽을 뚫지 않고 복도 영역을 따라 현관을 통하도록"). */
var SYNA = (function () {
  var T = { s0: 0, s1: 500, s1e: 2300, pause: 3000, s3: 3000, s3e: 4800, hold: 5600, s4: 5600, end: 7200, step: 550 };   /* ms */
  var S = { on: false, t: 0, t0: 0, raf: 0, D: null, bound: false, bar: null, playing: false };
  var ease = function (x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
  var clamp = function (x) { return Math.max(0, Math.min(1, x)); };
  var back = function (x) { x = clamp(x); var c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  var hash = function (n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ---------- 기하 ---------- */
  function area2(P) { var a = 0; for (var i = 0; i < P.length; i++) { var q = P[(i + 1) % P.length]; a += P[i].x * q.y - q.x * P[i].y; } return a / 2; }
  function simplify(P) { var out = P.filter(function (p, i) { var q = P[(i + P.length - 1) % P.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 1; }), ch = true;
    while (ch && out.length > 3) { ch = false; for (var i = 0; i < out.length; i++) { var a = out[(i + out.length - 1) % out.length], b = out[i], c = out[(i + 1) % out.length], cr = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x); if (Math.abs(cr) < 1e-3 * Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y)) { out.splice(i, 1); ch = true; break; } } }
    return out; }
  function inset(P, d) {   /* 변마다 안쪽으로 d 밀고 이웃 변끼리 교점 (닫힌 단순 다각형) */
    var n = P.length, sg = area2(P) > 0 ? 1 : -1, L = [];
    for (var i = 0; i < n; i++) { var a = P[i], b = P[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * sg, ny = dx / l * sg; L.push({ x: a.x + nx * d, y: a.y + ny * d, dx: dx, dy: dy }); }
    var R = [];
    for (var j = 0; j < n; j++) { var A = L[(j + n - 1) % n], B = L[j], den = A.dx * B.dy - A.dy * B.dx;
      if (Math.abs(den) < 1e-6) { R.push({ x: B.x, y: B.y }); continue; }
      var t = ((B.x - A.x) * B.dy - (B.y - A.y) * B.dx) / den; R.push({ x: A.x + A.dx * t, y: A.y + A.dy * t }); }
    return R; }
  function chaikin(P, it) { for (var k = 0; k < it; k++) { var Q = []; for (var i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length]; Q.push({ x: .75 * a.x + .25 * b.x, y: .75 * a.y + .25 * b.y }, { x: .25 * a.x + .75 * b.x, y: .25 * a.y + .75 * b.y }); } P = Q; } return P; }
  function cen(P) { var x = 0, y = 0; P.forEach(function (p) { x += p.x; y += p.y; }); return { x: x / P.length, y: y / P.length }; }
  function blobOf(P) {   /* 안쪽 오프셋 + 모서리 둥글리기 (체이킨) = 덩어리 */
    var Q = simplify(P); if (Q.length < 3) return null; var A = Math.abs(area2(Q)), d = Math.min(0.09 * Math.sqrt(A), 700), B;
    try { B = inset(Q, d); } catch (e) { B = null; }
    if (!B || B.some(function (p) { return !isFinite(p.x) || !isFinite(p.y); }) || Math.abs(area2(B)) < 0.2 * A || area2(B) * area2(Q) < 0) { var c = cen(Q); B = Q.map(function (p) { return { x: c.x + (p.x - c.x) * .84, y: c.y + (p.y - c.y) * .84 }; }); }
    return chaikin(B, 3); }

  /* ---------- 데이터 모으기 (계산 끝난 ROOMS · UNITS만 읽음) ---------- */
  function polyPts(sg, fl) {   /* 링 좌표 벽 한 줄 → 월드 점들 (링이 꺾이는 곳 때문에 600mm마다 찍음) */
    var n = Math.max(1, Math.ceil((sg.hi - sg.lo) / 600)), P = [];
    for (var i = 0; i <= n; i++) { var u = sg.lo + (sg.hi - sg.lo) * i / n; P.push(sg.ax === "v" ? svToW(u, sg.at, fl) : svToW(sg.at, u, fl)); }
    return P; }
  function solids(w) {   /* 문 · 트임 구멍을 뺀 벽 구간 */
    var cuts = (w.cuts || []).slice().sort(function (a, b) { return a[0] - b[0]; }), out = [], cur = w.lo;
    cuts.forEach(function (c) { if (c[0] > cur + 5) out.push({ ax: w.ax, at: w.at, lo: cur, hi: c[0] }); cur = Math.max(cur, c[1]); });
    if (w.hi > cur + 5) out.push({ ax: w.ax, at: w.at, lo: cur, hi: w.hi }); return out; }
  function groupOf(k) { return k === "entry" || k === "hall" ? "c" : k === "living" || k === "kitchen" ? "p" : /^bath/.test(k) ? "w" : "b"; }
  function build() {
    var R = roomsNow(); if (!R || !R.units || !R.units.some(function (x) { return x.op; })) return null;
    var byKey = {}; R.units.forEach(function (x) { byKey[x.key] = x; });
    var D = { fl: R.fl, units: [], nW: 0 };
    UNITS.units.forEach(function (u, ui) {
      var Ps = unitPolys(u).map(simplify).filter(function (P) { return P.length >= 3; }); if (!Ps.length) return;
      var U = { key: u.key, core: u.core || 0, ui: ui, polys: Ps, blobs: Ps.map(blobOf).filter(Boolean), edges: [], walls: [], rooms: [], links: [] };
      Ps.forEach(function (P) { P.forEach(function (p, i) { U.edges.push({ a: p, b: P[(i + 1) % P.length], k: i / P.length }); }); });
      var x = byKey[u.key];
      if (x && x.op) {
        (x.rooms || []).forEach(function (r, ri) { var pc = r.pcs && r.pcs.length ? r.pcs : [{ s0: r.s0, s1: r.s1, v0: r.v0, v1: r.v1 }], A = 0, cs = 0, cv2 = 0;
          pc.forEach(function (q) { var a = (q.s1 - q.s0) * (q.v1 - q.v0); A += a; cs += a * (q.s0 + q.s1) / 2; cv2 += a * (q.v0 + q.v1) / 2; });
          if (A <= 0) return; var c = svToW(cs / A, cv2 / A, R.fl);
          U.rooms.push({ name: r.name, kind: r.kind, g: groupOf(r.kind), x: c.x, y: c.y, r: Math.sqrt(A / Math.PI) * 0.62, d: 0, i: ri }); });
        var byN = {}; U.rooms.forEach(function (r) { byN[r.name] = r; });
        (x.op.doors || []).forEach(function (d) { if (byN[d.a] && byN[d.b]) U.links.push({ a: byN[d.a], b: byN[d.b], type: d.type }); });
        var root = U.rooms.filter(function (r) { return r.kind === "entry"; })[0] || U.rooms[0], seen = {}, q2 = []; if (root) { seen[root.name] = 1; q2.push(root); }
        while (q2.length) { var c0 = q2.shift(); U.links.forEach(function (l) { var o = l.a === c0 ? l.b : l.b === c0 ? l.a : null; if (o && !seen[o.name]) { seen[o.name] = 1; o.d = c0.d + 1; q2.push(o); } }); }
        ((x.op.iw && x.op.iw.segs) || []).forEach(function (w) { solids(w).forEach(function (s) { U.walls.push({ pts: polyPts(s, R.fl), th: w.kind === "inlb" ? 150 : 100 }); }); });
      }
      U.off = hash(ui + 1) * 0.35; D.units.push(U); });
    D.units.forEach(function (U) { D.nW += U.walls.length; });
    /* 단계 6 데이터: 외부 입구 · 코어 중심 · 주호 현관 (깊이 0 · 1 · 2, 방은 2 + 현관에서의 단계) */
    var ents = []; (doc.ents || []).forEach(function (e) { try { var q = entGeom(e); if (q && q.mid) ents.push({ x: q.mid.x, y: q.mid.y }); } catch (er) {} });
    var cores = (doc.cores || []).map(function (c, k) { try { var gm = coreGeom(c), o = gm && gm.outline; if (!o || o.length < 3) return null; var cc = cen(o), best = -1, bd = 1e18; ents.forEach(function (e, i) { var d = Math.hypot(e.x - cc.x, e.y - cc.y); if (d < bd) { bd = d; best = i; } }); return { k: k, x: cc.x, y: cc.y, ent: best }; } catch (er) { return null; } });
    D.ents = ents; D.cores = cores; var maxD = 0;
    D.units.forEach(function (U) { var C = cores[U.core]; U.C = C || null; var en = U.rooms.filter(function (r) { return r.kind === "entry"; })[0] || U.rooms[0], c0 = cen(U.polys[0]); U.entry = en ? { x: en.x, y: en.y } : c0;
      var un = UNITS.units[U.ui], rt = null; try { if (un && un.doorW && doc.cores[U.core]) rt = coreRoute(doc.cores[U.core], un.doorW); } catch (er) { rt = null; }
      if (rt && un.doorW) { U.route = rt.path.concat([{ x: un.doorW.x, y: un.doorW.y }]).filter(function (p, i, A) { return !i || Math.hypot(p.x - A[i - 1].x, p.y - A[i - 1].y) > 1; }); U.route.push({ x: U.entry.x, y: U.entry.y }); U.rLen = polyLen(U.route) / 1000; if (C) { C.ax = rt.origin.x; C.ay = rt.origin.y; } } else { U.route = null; U.rLen = null; } U.rooms.forEach(function (r) { r.D = 2 + r.d; maxD = Math.max(maxD, r.D); }); maxD = Math.max(maxD, 2); });
    D.maxD = maxD;
    D.fin = T.end + (maxD + 1) * T.step + 900; return D.units.length ? D : null; }

  /* ---------- 그리기 도구 ---------- */
  function sp(p) { return w2s(p); }
  function pathPts(P, close) { ctx.beginPath(); P.forEach(function (p, i) { var s = sp(p); i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); }); if (close) ctx.closePath(); }
  function polyLen(P) { var L = 0; for (var i = 1; i < P.length; i++) L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); return L; }
  function grow(P, e) {   /* 화면 좌표 점들, 앞 e (0~1) 만큼만 그림 */
    if (!(e > 0)) return; var tot = polyLen(P) * Math.min(1, e), out = [P[0]], acc = 0;
    for (var i = 1; i < P.length; i++) { var l = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); if (acc + l >= tot) { var f = l ? (tot - acc) / l : 0; out.push({ x: P[i - 1].x + (P[i].x - P[i - 1].x) * f, y: P[i - 1].y + (P[i].y - P[i - 1].y) * f }); break; } out.push(P[i]); acc += l; }
    ctx.beginPath(); out.forEach(function (q, i) { i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); ctx.stroke(); }
  var GC = { c: "#1f9d8f", p: "#e08a2b", b: "#4a7bd0", w: "#8a8f98" };

  function frame(t) {
    var D = S.D, ink = col("--ink") || "#222", cv0 = col("--canvas") || "#fff";
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    var stage = t < T.s1 ? 0 : t < T.pause ? 1 : t < T.s3 ? 2 : t < T.hold ? 3 : t < T.end ? 4 : 5, lab = ["① 코어만", "② 코어마다 주호 덩어리 · 경계벽", "② 경계벽 완성 (잠깐 멈춤)", "③ 조닝 버블 · 정당화 관계도", "④ 버블이 터지며 주호 내부 벽", "완료"][stage];
    D.units.forEach(function (U) {
      /* ② 덩어리 */
      var tb = (t - T.s1 - U.core * 90 - U.off * 400) / 650, bl = ease(tb), fade = 1 - 0.78 * ease((t - T.s1e + 400 - U.off * 200) / 600);
      if (tb > 0 && t < T.s3 + 1500) { var cc = cen(U.polys[0]); U.blobs.forEach(function (B) { var k = 0.35 + 0.65 * bl; pathPts(B.map(function (p) { return { x: cc.x + (p.x - cc.x) * k, y: cc.y + (p.y - cc.y) * k }; }), true); ctx.globalAlpha = (0.16 + 0.1 * (1 - fade)) * bl * (t > T.s3 ? 1 - ease((t - T.s3 - 1200) / 300) : 1); ctx.fillStyle = "#3a8f86"; ctx.fill(); ctx.globalAlpha = 1; }); }
      /* ② 경계벽 */
      var n = U.edges.length, te0 = T.s1 + 500 + U.core * 90;
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.6, 150 * view.s);
      U.edges.forEach(function (E, i) { var e = ease((t - te0 - U.off * 300 - E.k * 700) / 450); if (e > 0) grow([sp(E.a), sp(E.b)], e); });
      /* ③ 버블 · 관계도 */
      if (t >= T.s3 && t < T.end) {
        var bs = function (r) { return T.s3 + U.off * 500 + r.d * 160 + hash(r.i + U.ui * 7) * 260; }, bu = function (r) { return T.hold + hash(r.i * 3 + U.ui) * 350; };
        U.links.forEach(function (l) { var s0 = Math.max(bs(l.a), bs(l.b)) + 300, e = ease((t - s0) / 350), f = 1 - ease((t - T.hold) / 250); if (e <= 0 || f <= 0) return;
          ctx.globalAlpha = .75 * f; ctx.strokeStyle = ink; ctx.lineWidth = l.type === "open" ? 1 : 1.6; ctx.setLineDash(l.type === "open" ? [4, 3] : []); grow([sp(l.a), sp(l.b)], e); ctx.setLineDash([]); ctx.globalAlpha = 1; });
        U.rooms.forEach(function (r) { var s = sp(r), pop = back((t - bs(r)) / 380), bu0 = (t - bu(r)) / 450; if (pop <= 0) return;
          var R0 = Math.max(4, r.r * view.s) * pop, al = 1, rr = R0;
          if (bu0 > 0) { var e = ease(bu0); rr = R0 * (1 + .3 * e); al = 1 - e; if (al <= 0) return; ctx.globalAlpha = al * .9; ctx.fillStyle = GC[r.g]; for (var k = 0; k < 9; k++) { var an = k / 9 * 6.283 + hash(r.i + k) * .6, dd = R0 * (1 + 1.3 * e); ctx.beginPath(); ctx.arc(s.x + Math.cos(an) * dd, s.y + Math.sin(an) * dd, Math.max(1.2, 3 * (1 - e)), 0, 6.283); ctx.fill(); } }
          ctx.globalAlpha = .28 * al; ctx.fillStyle = GC[r.g]; ctx.beginPath(); ctx.arc(s.x, s.y, rr, 0, 6.283); ctx.fill();
          ctx.globalAlpha = .95 * al; ctx.strokeStyle = GC[r.g]; ctx.lineWidth = 1.6; ctx.stroke();
          if (bu0 <= 0 && rr > 11) { ctx.globalAlpha = al; ctx.fillStyle = ink; ctx.font = Math.max(8, Math.min(12, rr * .5)) + "px " + getComputedStyle(document.body).fontFamily; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(r.name, s.x, s.y); }
          ctx.globalAlpha = 1; }); }
      /* ④ 내부 벽 */
      if (t >= T.s4) { ctx.strokeStyle = ink; U.walls.forEach(function (w, i) { var e = ease((t - T.s4 - U.off * 300 - hash(i + U.ui * 13) * 500) / 500); if (e > 0) { ctx.lineWidth = Math.max(1.2, w.th * view.s); grow(w.pts.map(sp), e); } }); }
    });
    ctx.restore(); hud(lab, stage); }
  /* ---------- 복도 경로 (벽을 뚫지 않음): 코어 parts 중 EV 샤프트를 뺀 걸을 수 있는 영역 (계단 · 홀 ...)의 합집합 안에서 최단 경로 (가시 그래프).
     틈 190mm 이하 (벽 두께 안 문)는 이어진 것으로 봄. 출발 = 계단 중심 (코어 출입구, ai-draft) → 도착 = 주호 현관 문 ---------- */
  function segDist(p, a, b) { var dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0; return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); }
  function inPoly(p, P) { var c = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > p.y) !== (P[j].y > p.y) && p.x < (P[j].x - P[i].x) * (p.y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; }
  function walkable(p, Q, tol) { for (var k = 0; k < Q.length; k++) { var P = Q[k]; if (inPoly(p, P)) return true; for (var i = 0; i < P.length; i++) if (segDist(p, P[i], P[(i + 1) % P.length]) <= tol) return true; } return false; }
  function sees(a, b, Q) { var n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 80)); for (var i = 1; i < n; i++) if (!walkable({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n }, Q, 190)) return false; return true; }
  function coreRoute(core, doorW) {   /* → { origin, path } 또는 null */
    var g; try { g = coreGeom(core); } catch (e) { return null; } if (!g || !g.sh || !g.T || !g.sh.parts || !doorW) return null;
    var parts = g.sh.parts.filter(function (q) { return q.p && q.p.length >= 3; }), toW = function (q) { return q.p.map(function (z) { return (q.T || g.T)([z[0], z[1]]); }); },
      org = parts.filter(function (q) { return /stair/.test(q.k); })[0], Q = parts.filter(function (q) { return q.k !== "ev"; }).map(toW);
    if (!org || !Q.length) return null;
    var S = cen(toW(org)), E = { x: doorW.x, y: doorW.y }; if (!walkable(E, Q, 400)) return null;
    var N = [S, E]; Q.forEach(function (P) { P.forEach(function (p) { N.push(p); }); });
    var n = N.length, dist = N.map(function () { return 1e18; }), prev = N.map(function () { return -1; }), done = N.map(function () { return false; }); dist[0] = 0;
    for (var it = 0; it < n; it++) { var u = -1; for (var i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i; if (u < 0 || dist[u] >= 1e18) break; done[u] = true; if (u === 1) break;
      for (var v = 0; v < n; v++) { if (done[v]) continue; var d = Math.hypot(N[u].x - N[v].x, N[u].y - N[v].y); if (dist[u] + d < dist[v] && sees(N[u], N[v], Q)) { dist[v] = dist[u] + d; prev[v] = u; } } }
    if (prev[1] < 0) return null; var path = [], c = 1; while (c >= 0) { path.unshift({ x: N[c].x, y: N[c].y }); c = prev[c]; }
    return { origin: S, path: path }; }
  /* ---------- 단계 6: 퍼짐 ---------- */
  function ramp(k, m) { var f = m > 0 ? clamp(k / m) : 0, a = [31, 157, 143], b = [224, 138, 43], c = a.map(function (v, i) { return Math.round(v + (b[i] - v) * f); }); return "rgb(" + c.join(",") + ")"; }
  function ripple(s, t0, t, col2) { var e = (t - t0) / 650; if (e <= 0 || e >= 1) return; ctx.globalAlpha = .7 * (1 - e); ctx.strokeStyle = col2; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 6 + 30 * ease(e), 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
  function spread(t) {
    var D = S.D, ts = t - T.end, st = T.step, M = D.maxD, ink = col("--ink") || "#222", lit = function (k) { return ts >= k * st; }, edge = function (a, b, k, c2, w) { var e = ease((ts - k * st) / 500); if (e <= 0) return; ctx.globalAlpha = .85; ctx.strokeStyle = c2; ctx.lineWidth = w; grow([sp(a), sp(b)], e); ctx.globalAlpha = 1; };
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    var nRt = 0, nU = 0, sumA = 0, maxA = 0, nIn = 0, sumIn = 0, maxIn = 0, iso = 0, nR = 0;
    D.ents.forEach(function (e) { var s = sp(e); ctx.fillStyle = ramp(0, M); ctx.beginPath(); ctx.arc(s.x, s.y, 7, 0, 6.283); ctx.fill(); ripple(s, 0, ts, ramp(0, M)); });
    D.cores.forEach(function (C) { if (!C) return; var s = sp({ x: C.ax != null ? C.ax : C.x, y: C.ay != null ? C.ay : C.y }); if (lit(1)) { ctx.fillStyle = ramp(1, M); ctx.beginPath(); ctx.arc(s.x, s.y, 8, 0, 6.283); ctx.fill(); ripple(s, st, ts, ramp(1, M)); } });
    D.units.forEach(function (U) {
      var C = U.C; if (!lit(1)) return;
      if (U.route) { var e1 = ease((ts - st) / 500); if (e1 > 0) { ctx.globalAlpha = .9; ctx.strokeStyle = ramp(2, M); ctx.lineWidth = 2.2; grow(U.route.map(sp), e1); ctx.globalAlpha = 1; } } else if (C) edge({ x: C.x, y: C.y }, U.entry, 1, ramp(2, M), 1.2);
      if (lit(2)) { var f = ease((ts - 2 * st) / 500); U.blobs.forEach(function (B) { pathPts(B, true); ctx.globalAlpha = .13 * f; ctx.fillStyle = ramp(2, M); ctx.fill(); ctx.globalAlpha = 1; });
        nU++; if (U.rLen != null) { nRt++; sumA += U.rLen; maxA = Math.max(maxA, U.rLen); } }
      U.links.forEach(function (l) { var a = l.a.d <= l.b.d ? l.a : l.b, b = a === l.a ? l.b : l.a; if (a.d === b.d) return; edge(a, b, a.D, ramp(b.D, M), 1.4); });
      U.rooms.forEach(function (r) { if (!lit(r.D)) return; var s = sp(r), R0 = Math.max(5, r.r * view.s * .7); ctx.globalAlpha = .55; ctx.fillStyle = ramp(r.D, M); ctx.beginPath(); ctx.arc(s.x, s.y, R0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = ramp(r.D, M); ctx.lineWidth = 1.4; ctx.stroke();
        if (R0 > 8) { ctx.fillStyle = ink; ctx.font = Math.max(8, Math.min(12, R0 * .8)) + "px " + getComputedStyle(document.body).fontFamily; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(r.d), s.x, s.y); }
        ripple(s, r.D * st, ts, ramp(r.D, M)); nR++; if (r.d > 0) { nIn++; sumIn += r.d; maxIn = Math.max(maxIn, r.d); } });
      if (lit(2) && U.rooms.length) { var reach = {}; U.links.forEach(function (l) { reach[l.a.name] = reach[l.b.name] = 1; }); U.rooms.forEach(function (r) { if (!reach[r.name] && U.rooms.length > 1) iso++; }); }
    });
    ctx.restore();
    var k = Math.min(M + 1, Math.floor(ts / st)), nm = ["외부 입구", "코어 중심", "주호 현관", "방 (현관에서 1단계)", "방 (2단계)", "방 (3단계)", "방 (4단계~)"];
    hudLines(["스페이스 신택스 · ⑤ 퍼짐 — 깊이 " + Math.min(k, M) + " · " + (nm[Math.min(k, 6)] || "")].concat([
      "도달 주호 " + nU + " / " + D.units.length + " · 방 " + nR + " / " + D.units.reduce(function (a, U) { return a + U.rooms.length; }, 0),
      "코어 출입구 → 현관 문 (홀을 따라, 벽 안 지남): " + (nRt ? "평균 " + (sumA / nRt).toFixed(1) + "m · 최대 " + maxA.toFixed(1) + "m" : "—") + (nU > nRt ? " · 경로 못 구한 주호 " + (nU - nRt) + " (직선 표시)" : ""),
      "현관 → 방 깊이 (정당화 그래프 단계): " + (nIn ? "평균 " + (sumIn / nIn).toFixed(1) + " · 최대 " + maxIn : "—") + (iso ? " · 문으로 안 이어진 방 " + iso : "")])); }
  function hudLines(L) { ctx.save(); ctx.fillStyle = col("--ink") || "#222"; ctx.globalAlpha = .88; ctx.font = "12px " + getComputedStyle(document.body).fontFamily; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; L.forEach(function (s, i) { ctx.fillText(s, 16, H - 56 - (L.length - 1 - i) * 16); }); ctx.restore(); }
  function hud(lab, stage) {   /* 배경 없는 글자 */
    var D = S.D, nR = 0, nL = 0; D.units.forEach(function (U) { nR += U.rooms.length; nL += U.links.length; });
    ctx.save(); ctx.fillStyle = col("--ink") || "#222"; ctx.globalAlpha = .85; ctx.font = "12px " + getComputedStyle(document.body).fontFamily; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    var x = 16, y = H - 56, L = ["스페이스 신택스 · " + lab, "주호 " + D.units.length + " · 방 " + nR + " · 문 · 트임 연결 " + nL];
    L.forEach(function (s, i) { ctx.fillText(s, x, y - (L.length - 1 - i) * 16); }); ctx.restore(); }

  /* ---------- 흐름 ---------- */
  function loop(ts) { if (!S.on) return; S.t = performance.now() - S.t0; if (S.t >= S.D.fin) { S.t = S.D.fin; S.playing = false; S.raf = 0; draw(); sync(); return; } draw(); S.raf = requestAnimationFrame(loop); }
  function block(e) { if (!S.on) return; var cvEl = document.getElementById("cv"); if (e.target === cvEl) { e.stopImmediatePropagation(); e.preventDefault(); } }
  function keyBlock(e) { if (!S.on) return; var el = e.target, tag = el && el.tagName; if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return; if (e.key === "Escape") { SYNA.stop(); } e.stopImmediatePropagation(); e.preventDefault(); }
  function ui() {
    if (S.bar) return S.bar; var host = document.getElementById("pane1"); if (!host) return null;
    var b = document.createElement("div"); b.id = "synaBar"; b.style.cssText = "position:absolute;top:8px;right:8px;z-index:20;display:flex;gap:6px;font:12px system-ui,sans-serif";
    b.innerHTML = '<button data-sy="start" title="기준층 평면에서 주호 생성 · 조닝 과정을 애니메이션으로 봄 (입력 잠김)">신택스</button><button data-sy="replay" hidden>다시 재생</button><button data-sy="png" hidden>PNG</button><button data-sy="svg" hidden>SVG</button><button data-sy="stop" hidden>종료</button>';
    b.querySelectorAll("button").forEach(function (x) { x.style.cssText = "padding:4px 9px;border:1px solid var(--line,#888);background:var(--panel,#fff);color:var(--ink,#222);border-radius:4px;cursor:pointer"; });
    b.addEventListener("click", function (e) { var k = e.target.getAttribute && e.target.getAttribute("data-sy"); if (!k) return; e.stopPropagation(); if (k === "start" || k === "replay") SYNA.start(); else if (k === "stop") SYNA.stop(); else if (k === "png") exportPNG(); else if (k === "svg") exportSVG(); });
    b.addEventListener("pointerdown", function (e) { e.stopPropagation(); }); host.appendChild(b); S.bar = b; return b; }
  function sync() { var b = ui(); if (!b) return; var q = function (k) { return b.querySelector('[data-sy="' + k + '"]'); }; q("start").hidden = S.on; ["replay", "stop"].forEach(function (k) { q(k).hidden = !S.on; }); ["png", "svg"].forEach(function (k) { q(k).hidden = !(S.on && !S.playing); }); q("replay").disabled = false; }
  window.addEventListener("load", function () { try { sync(); } catch (e) { console.error(e); } });
  return {
    on: function () { return S.on; },
    hold: function () { return S.on && S.t < T.end && S.D && (PFLOOR == null || PFLOOR === floorList(doc.P).base); },
    draw: function () { if (S.D) frame(S.t); },
    drawFinal: function () { if (S.on && S.D && S.t >= T.end) spread(S.t); },
    start: function () {
      if (!G || !G.closed || !UNITS) { log("대지 · 코어 · 주호가 있어야 합니다", "err"); return; }
      if (!editOK()) { log("기준층 평면 (왼쪽 칸)에서 눌러 주세요", "err"); return; }
      var D = build(); if (!D) { log("칸막이 계산이 끝난 뒤에 눌러 주세요 (평면 계산시작)", "err"); return; }
      if (!S.bound) { ["pointerdown", "pointermove", "pointerup", "click", "dblclick"].forEach(function (n) { document.addEventListener(n, block, true); }); document.addEventListener("keydown", keyBlock, true); S.bound = true; }
      cancelAnimationFrame(S.raf); S.D = D; S.on = true; S.playing = true; S.t = 0; S.t0 = performance.now(); sel = null; hover = null; sync(); S.raf = requestAnimationFrame(loop); },
    stop: function () { cancelAnimationFrame(S.raf); S.on = false; S.playing = false; S.D = null; S.t = 0; sync(); draw(); },
    _S: S, _T: T, _build: build, _route: coreRoute };
})();
