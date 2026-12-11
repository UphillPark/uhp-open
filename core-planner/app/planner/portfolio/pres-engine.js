/**
 * pres-engine.js — ⑤ 발표 모드 엔진 (5-Act 138s 타임라인 · 스페이스 신택스 J-graph · 28s 파사드 시드 · WebM 녹화)
 * 소유권: Gemini (tools/core-planner/portfolio/pres-engine.js)
 * 계약: SPEC-MODES.md §2-3 · §5 (mine 2026-12-09 확정)
 * 의존성 0 순수 JS (Node CommonJS + 브라우저 window.UHP_PRES 공용)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UHP_PRES = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ============================================================================
   * 1. 스페이스 신택스 엔진 (juho-unit-plan Hillier & Hanson 공식 이식)
   *    본체 unitfill.js 무수정 — ROOMS.units[].rooms + op.doors 직접 입력
   * ========================================================================== */

  function dValue(k) {
    if (k <= 2) return null;
    return (2.0 * (k * (Math.log2((k + 2.0) / 3.0) - 1.0) + 1.0)) / ((k - 1.0) * (k - 2.0));
  }

  function integrationHH(td, n) {
    if (n < 2) return { md: null, ra: null, rra: null, hh: null, isMaxHub: false };
    const md = td / (n - 1);
    if (n <= 2) return { md: +md.toFixed(3), ra: null, rra: null, hh: null, isMaxHub: md <= 1.0 };
    if (md <= 1.0 + 1e-12) {
      // 스타 그래프 허브 (모든 방과 직접 연결): RA=0, RRA=0 → Infinity 대신 isMaxHub=true 가드
      return { md: 1.0, ra: 0, rra: 0, hh: null, isMaxHub: true };
    }
    const ra = (2.0 * (md - 1.0)) / (n - 2);
    const dk = dValue(n);
    const rra = dk ? ra / dk : null;
    const hh = rra && rra > 0 ? 1.0 / rra : null;
    return {
      md: +md.toFixed(3),
      ra: +ra.toFixed(3),
      rra: rra != null ? +rra.toFixed(3) : null,
      hh: hh != null ? +hh.toFixed(3) : null,
      isMaxHub: false
    };
  }

  function bfsFrom(start, adj) {
    const dist = {};
    if (!adj[start]) return dist;
    dist[start] = 0;
    const q = [start];
    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      const nbs = adj[cur] || [];
      for (let i = 0; i < nbs.length; i++) {
        const nx = nbs[i];
        if (dist[nx] == null) {
          dist[nx] = dist[cur] + 1;
          q.push(nx);
        }
      }
    }
    return dist;
  }

  /**
   * 주호 단위 스페이스 신택스 계산
   * @param {Object} unit - { key, type, rooms:[{name, kind, net}], op:{doors:[{a,b,type}]} }
   */
  function computeSpaceSyntax(unit) {
    const rooms = Array.isArray(unit && unit.rooms) ? unit.rooms : [];
    const rawDoors = (unit && unit.op && Array.isArray(unit.op.doors))
      ? unit.op.doors
      : (Array.isArray(unit && unit.doors) ? unit.doors : []);

    const byName = {};
    const names = [];
    rooms.forEach((r) => {
      const nm = String(r.name || r.id || '');
      if (!nm || byName[nm]) return;
      byName[nm] = { name: nm, kind: r.kind || 'room', net: Number(r.net || r.area || 0) };
      names.push(nm);
    });

    // 무방향 단순 그래프 정규화 (Set 중복 간선 제거)
    const adj = {};
    names.forEach((n) => { adj[n] = []; });
    const edgeSet = new Set();
    const edges = [];
    rawDoors.forEach((d) => {
      const a = String(d.a || '');
      const b = String(d.b || '');
      if (!a || !b || a === b || !adj[a] || !adj[b]) return;
      const key = a < b ? `${a}||${b}` : `${b}||${a}`;
      if (edgeSet.has(key)) return;
      edgeSet.add(key);
      adj[a].push(b);
      adj[b].push(a);
      edges.push({ a, b, type: d.type || 'swing' });
    });

    // 연결 성분 수 C (rings = E - V + C)
    const seen = new Set();
    let components = 0;
    names.forEach((n) => {
      if (seen.has(n)) return;
      components++;
      const d = bfsFrom(n, adj);
      Object.keys(d).forEach((m) => seen.add(m));
    });
    const rings = Math.max(0, edges.length - names.length + components);

    // 현관(entry) 루트 탐색 → J-graph depth_from_entrance
    const rootRoom = rooms.find((r) => r.kind === 'entry' || /현관/.test(String(r.name || '')))
      || rooms.find((r) => r.kind === 'hall' || /복도|홀/.test(String(r.name || '')))
      || rooms[0];
    const rootName = rootRoom ? String(rootRoom.name || rootRoom.id) : null;
    const depthFromEntrance = rootName ? bfsFrom(rootName, adj) : {};

    // 각 노드 지표: Connectivity(CN), Control Value(CV), MD, RA, RRA, Integration[HH]
    const nodes = names.map((n) => {
      const dist = bfsFrom(n, adj);
      const reachable = Object.keys(dist);
      const td = reachable.reduce((s, m) => s + dist[m], 0);
      const m = integrationHH(td, reachable.length);
      const deg = adj[n].length;
      const cv = adj[n].reduce((s, nb) => s + (adj[nb].length ? 1.0 / adj[nb].length : 0), 0);
      return {
        name: n,
        kind: byName[n].kind,
        net: byName[n].net,
        depth: depthFromEntrance[n] != null ? depthFromEntrance[n] : null,
        cn: deg,
        cv: +cv.toFixed(3),
        md: m.md,
        ra: m.ra,
        rra: m.rra,
        hh: m.hh,
        isMaxHub: m.isMaxHub
      };
    });

    // 통합도 최고(가장 낮은 RA 또는 isMaxHub) / 최저 노드
    const ranked = nodes.filter((x) => x.ra != null).slice().sort((a, b) => {
      if (a.isMaxHub !== b.isMaxHub) return a.isMaxHub ? -1 : 1;
      return a.ra - b.ra;
    });
    const mostIntegrated = ranked[0] || null;
    const mostSegregated = ranked[ranked.length - 1] || null;
    const lkIsPeak = !!(mostIntegrated && (
      mostIntegrated.kind === 'living' || mostIntegrated.kind === 'kitchen' ||
      /거실|주방|LDK/.test(mostIntegrated.name)
    ));
    const maxDepth = nodes.reduce((mx, x) => (x.depth != null && x.depth > mx ? x.depth : mx), 0);

    return {
      unitKey: (unit && unit.key) || 'SAMPLE-85',
      unitType: (unit && unit.type) || 85,
      root: rootName,
      k: names.length,
      edgeCount: edges.length,
      components,
      rings,
      maxDepth,
      mostIntegrated: mostIntegrated ? mostIntegrated.name : null,
      mostSegregated: mostSegregated ? mostSegregated.name : null,
      lkIsPeak,
      nodes,
      edges
    };
  }

  // depthmapX 등간격 컬러 램프 (blue → cyan → green → yellow → red)
  function hhColor(t) {
    const v = Math.max(0, Math.min(1, t));
    const stops = [
      [37, 99, 235],   // 0.0 blue (segregated)
      [6, 182, 212],   // 0.25 cyan
      [34, 197, 94],   // 0.50 green
      [234, 179, 8],   // 0.75 yellow
      [220, 38, 38]    // 1.00 red (most integrated)
    ];
    const scaled = v * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(scaled));
    const f = scaled - i;
    const r = Math.round(stops[i][0] + (stops[i + 1][0] - stops[i][0]) * f);
    const g = Math.round(stops[i][1] + (stops[i + 1][1] - stops[i][1]) * f);
    const b = Math.round(stops[i][2] + (stops[i + 1][2] - stops[i][2]) * f);
    return `rgb(${r},${g},${b})`;
  }

  function renderJGraphSVG(syn, opt) {
    const o = Object.assign({ width: 520, height: 380, revealDepth: 99 }, opt || {});
    const W = o.width, H = o.height;
    const padX = 56, padTop = 44, padBot = 52;
    const maxD = Math.max(1, syn.maxDepth || 1);

    // 깊이별 그룹화 (아래=깊이 0 현관 → 위=깊이 maxD)
    const levels = {};
    syn.nodes.forEach((nd) => {
      const d = nd.depth != null ? nd.depth : maxD;
      if (!levels[d]) levels[d] = [];
      levels[d].push(nd);
    });

    const hhVals = syn.nodes.map((n) => (n.isMaxHub ? null : n.hh)).filter((v) => v != null);
    const hhMin = hhVals.length ? Math.min(...hhVals) : 0.5;
    const hhMax = hhVals.length ? Math.max(...hhVals) : 2.0;
    const normHH = (nd) => {
      if (nd.isMaxHub) return 1.0;
      if (nd.hh == null || hhMax <= hhMin + 1e-6) return 0.5;
      return (nd.hh - hhMin) / (hhMax - hhMin);
    };

    const pos = {};
    Object.keys(levels).forEach((dk) => {
      const d = Number(dk);
      const arr = levels[d];
      const y = H - padBot - (d / maxD) * (H - padTop - padBot);
      arr.forEach((nd, i) => {
        const x = padX + ((i + 1) / (arr.length + 1)) * (W - 2 * padX);
        pos[nd.name] = { x, y, d };
      });
    });

    const lines = [];
    // 깊이 가이드 수평선
    for (let d = 0; d <= maxD; d++) {
      const y = H - padBot - (d / maxD) * (H - padTop - padBot);
      lines.push(`<line x1="28" y1="${y.toFixed(1)}" x2="${W - 16}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="4,3"/>`);
      lines.push(`<text x="12" y="${(y + 4).toFixed(1)}" font-size="11" fill="#64748b" font-family="ui-monospace,monospace">D${d}</text>`);
    }
    // 간선
    syn.edges.forEach((e) => {
      const a = pos[e.a], b = pos[e.b];
      if (!a || !b) return;
      if (a.d > o.revealDepth || b.d > o.revealDepth) return;
      const dash = e.type === 'open' ? ' stroke-dasharray="5,3"' : '';
      lines.push(`<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="#475569" stroke-width="${e.type === 'open' ? 2.4 : 1.5}"${dash}/>`);
    });
    // 노드
    syn.nodes.forEach((nd) => {
      const p = pos[nd.name];
      if (!p || p.d > o.revealDepth) return;
      const fill = hhColor(normHH(nd));
      const isPeak = nd.name === syn.mostIntegrated;
      const r = isPeak ? 20 : 16;
      const hhStr = nd.isMaxHub ? 'MAX' : (nd.hh != null ? nd.hh.toFixed(2) : '—');
      lines.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${isPeak ? '#0f172a' : '#fff'}" stroke-width="${isPeak ? 3 : 2}"/>`);
      lines.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">${nd.name}</text>`);
      lines.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + r + 13).toFixed(1)}" text-anchor="middle" font-size="10" fill="#334155" font-family="ui-monospace,monospace">[HH] ${hhStr}</text>`);
    });

    const header = `<text x="16" y="22" font-size="13" font-weight="800" fill="#0f172a">J-Graph · ${syn.unitKey} (${syn.unitType}㎡) — Peak: ${syn.mostIntegrated || '—'} · Rings: ${syn.rings}</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:#fff;border-radius:8px;display:block;">${header}${lines.join('')}</svg>`;
  }

  const FALLBACK_UNIT_85 = {
    key: 'U-85-SAMPLE',
    type: 85,
    rooms: [
      { name: '현관', kind: 'entry', net: 4.2 },
      { name: '복도', kind: 'hall', net: 5.1 },
      { name: '거실', kind: 'living', net: 22.4 },
      { name: '주방', kind: 'kitchen', net: 12.6 },
      { name: '안방', kind: 'master', net: 15.8 },
      { name: '침실2', kind: 'bed', net: 10.5 },
      { name: '침실3', kind: 'bed', net: 9.2 },
      { name: '공용욕실', kind: 'bath', net: 4.1 },
      { name: '부부욕실', kind: 'bath_en', net: 3.6 }
    ],
    op: {
      doors: [
        { a: '현관', b: '복도', type: 'open' },
        { a: '복도', b: '거실', type: 'open' },
        { a: '거실', b: '주방', type: 'open' },
        { a: '복도', b: '공용욕실', type: 'swing' },
        { a: '복도', b: '침실2', type: 'swing' },
        { a: '거실', b: '침실3', type: 'swing' },
        { a: '거실', b: '안방', type: 'swing' },
        { a: '안방', b: '부부욕실', type: 'swing' }
      ]
    }
  };

  /* ============================================================================
   * 2. 전체 5-Act 138초 정량 키프레임 타임라인 (SPEC-MODES.md §5-1)
   * ========================================================================== */

  const TOTAL_DURATION = 138;

  const ACTS = [
    { id: 1, nameKo: 'ACT 1 · 대지·중심선·법규',        t0: 0,  t1: 20,  holdAt: 20 },
    { id: 2, nameKo: 'ACT 2 · 골격·구조·코어·주차',     t0: 20, t1: 42,  holdAt: 42 },
    { id: 3, nameKo: 'ACT 3 · 주호 조닝 + 스페이스 신택스', t0: 42, t1: 72,  holdAt: 72 },
    { id: 4, nameKo: 'ACT 4 · 매스 일조 + 경사지붕 v2', t0: 72, t1: 98,  holdAt: 98 },
    { id: 5, nameKo: 'ACT 5 · 파사드 시드 28s + 단면 피날레', t0: 98, t1: 138, holdAt: 138 }
  ];

  const KEYFRAMES = [
    // ACT 1 (0–20s)
    { act: 1, t0: 0,   t1: 5,   stageMask: 0, layout: '2d_site',       subtitleKo: '대지 경계(3,916㎡) & 200mm 계단형 콘타 GL 0→+4.0m 형성', cam: { yaw: 0,  pitch: 90, zoom: 1.0 } },
    { act: 1, t0: 5,   t1: 11,  stageMask: 0, layout: '2d_site',       subtitleKo: '이격선·높이제한(27.6m) 스캔 → 중심선 doc.cl & ±d/2 링 오프셋', cam: { yaw: 0,  pitch: 90, zoom: 1.05 } },
    { act: 1, t0: 11,  t1: 16,  stageMask: 0, layout: 'split_algo',    subtitleKo: '변별 용도(공원·광장·도로·상업) 할당 & Stage 0–1 게이트 PASS', cam: { yaw: 0,  pitch: 90, zoom: 1.05 } },
    { act: 1, t0: 16,  t1: 20,  stageMask: 0, layout: '3d_iso',        subtitleKo: '2D 배치 → 3D ISO 전환 (HOLD #1)', cam: { yaw: 38, pitch: 32, zoom: 1.0 } },
    // ACT 2 (20–42s)
    { act: 2, t0: 20,  t1: 26,  stageMask: 1, layout: 'split_plan_3d', subtitleKo: '코어 배치 팝인 + 피난거리 ≤40m 반경 검증 PASS', cam: { yaw: 38, pitch: 32, zoom: 1.0 } },
    { act: 2, t0: 26,  t1: 33,  stageMask: 1, layout: '3d_xray',       subtitleKo: 'W1 2D 구조 그리드 (600×600 2열 기둥 · 8.1/7.2/5.8m · 전이보)', cam: { yaw: 44, pitch: 28, zoom: 1.08 } },
    { act: 2, t0: 33,  t1: 38,  stageMask: 1, layout: 'b1_parking',    subtitleKo: 'W2 램프 베이 비움 → W3 6.0m 순환 차로 & 주차 도미노 채움', cam: { yaw: 50, pitch: 34, zoom: 1.1 } },
    { act: 2, t0: 38,  t1: 42,  stageMask: 1, layout: '3d_plinth',     subtitleKo: '1F–2F 공공 기단 (P1–P3 아케이드 · 포럼 · 상가 띠) 정착 (HOLD #2)', cam: { yaw: 38, pitch: 26, zoom: 1.05 } },
    // ACT 3 (42–72s)
    { act: 3, t0: 42,  t1: 48,  stageMask: 2, layout: 'plan_base',     subtitleKo: '코어+경계벽 원형 → 45/60/85/100㎡ 할당 → roomsNow() 칸막이 생성', cam: { yaw: 0,  pitch: 90, zoom: 1.1 } },
    { act: 3, t0: 48,  t1: 57,  stageMask: 3, layout: 'plan_walk',     subtitleKo: '전체 링 최단 보행 파동 (가로·중정 → 코어 → 현관 → 거실)', cam: { yaw: 0,  pitch: 90, zoom: 1.1 } },
    { act: 3, t0: 57,  t1: 64,  stageMask: 3, layout: 'plan_air',      subtitleKo: '실제 창·개구부 통과 맞통풍 바람길 & 시선 흐름 검증', cam: { yaw: 0,  pitch: 90, zoom: 1.15 } },
    { act: 3, t0: 64,  t1: 72,  stageMask: 3, layout: 'split_jgraph',  subtitleKo: '대표 주호 J-Graph 전개 — Hillier & Hanson [HH] 최고점 = 거실·주방 (HOLD #3)', cam: { yaw: 0,  pitch: 90, zoom: 1.35 } },
    // ACT 4 (72–98s)
    { act: 4, t0: 72,  t1: 78,  stageMask: 4, layout: '3d_sun',        subtitleKo: '라인별 최고층(5F–7F) Extrude + 동지(37.88°N, 29°) 중정 일조 계산', cam: { yaw: 38, pitch: 32, zoom: 1.0 } },
    { act: 4, t0: 78,  t1: 84,  stageMask: 4, layout: '3d_balc',       subtitleKo: '코너 발코니 (C_IN 3.6×2.4 / C_OUT) 매스 절삭 정착', cam: { yaw: 42, pitch: 30, zoom: 1.05 } },
    { act: 4, t0: 84,  t1: 93,  stageMask: 5, layout: '3d_roofv2',     subtitleKo: '경사지붕 v2 (대각 접힘 JOIN 전단 0mm · 테라스 보이드 · WIN-SKY · 옥탑 0)', cam: { yaw: 48, pitch: 36, zoom: 1.12 } },
    { act: 4, t0: 93,  t1: 98,  stageMask: 5, layout: '3d_orbit',      subtitleKo: '3D 궤도 회전(+25°) — 3단 입면(기단–몸통–경사지붕) 실루엣 (HOLD #4)', cam: { yaw: 63, pitch: 30, zoom: 1.0 } },
    // ACT 5 (98–138s)
    { act: 5, t0: 98,  t1: 126, stageMask: 6, layout: 'facade_seed_28s', subtitleKo: '파사드 베이 경우의 수 × T1–T4 재료 시드 애니메이션 (28s · 1920×1080)', cam: { yaw: 38, pitch: 28, zoom: 1.0 } },
    { act: 5, t0: 126, t1: 132, stageMask: 7, layout: '3d_final',      subtitleKo: '8등분 매트릭스 수렴 → 최종 마감 3D 완성본 복귀', cam: { yaw: 38, pitch: 30, zoom: 1.0 } },
    { act: 5, t0: 132, t1: 138, stageMask: 7, layout: '3d_section',    subtitleKo: 'A-A\' 실시간 단면 슬라이스 (콘타·기초·전이보·지붕 450mm 노출, HOLD #5)', cam: { yaw: 45, pitch: 24, zoom: 1.08 } }
  ];

  function evalTimeline(tSec) {
    const t = Math.max(0, Math.min(TOTAL_DURATION, Number(tSec) || 0));
    let kf = KEYFRAMES[KEYFRAMES.length - 1];
    for (let i = 0; i < KEYFRAMES.length; i++) {
      if (t >= KEYFRAMES[i].t0 && t < KEYFRAMES[i].t1) {
        kf = KEYFRAMES[i];
        break;
      }
    }
    const act = ACTS.find((a) => a.id === kf.act) || ACTS[0];
    const kfProgress = Math.max(0, Math.min(1, (t - kf.t0) / Math.max(0.001, kf.t1 - kf.t0)));
    const isFacadeSeed = kf.layout === 'facade_seed_28s';
    const facadeLocalT = isFacadeSeed ? (t - 98) : null;
    const sectionT = kf.layout === '3d_section' ? kfProgress : (t >= 138 ? 1 : 0);
    return {
      t: +t.toFixed(3),
      total: TOTAL_DURATION,
      actId: act.id,
      actNameKo: act.nameKo,
      holdAt: act.holdAt,
      stageMask: kf.stageMask,
      layout: kf.layout,
      subtitleKo: kf.subtitleKo,
      kfProgress: +kfProgress.toFixed(4),
      cam: kf.cam,
      isFacadeSeed,
      facadeLocalT,
      sectionT: +sectionT.toFixed(4)
    };
  }

  /* ============================================================================
   * 3. ACT 5 상세 — 28초 파사드 베이 경우의 수 + T1–T4 재료 시드 (1920×1080)
   *    SPEC-MODES.md §5-2 · §5-3 결정론적 mulberry32 PRNG
   * ========================================================================== */

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const CATALOG_8 = [
    { id: 'U_WALL',   label: 'U_WALL',   ko: '솔리드 벽',    accent: '#94a3b8' },
    { id: 'U_WIN',    label: 'U_WIN',    ko: '200 박스창',   accent: '#38bdf8' },
    { id: 'U_WIN_BL', label: 'U_WIN_BL', ko: '블라인드창',   accent: '#0284c7' },
    { id: 'U_BAFFLE', label: 'U_BAFFLE', ko: '수직 루버',    accent: '#d97706' },
    { id: 'U_ORIEL',  label: 'U_ORIEL',  ko: '30° 조망창',   accent: '#0ea5e9' },
    { id: 'U_VENT',   label: 'U_VENT',   ko: '환기 루버',    accent: '#64748b' },
    { id: 'U_BALC',   label: 'U_BALC',   ko: '돌출 발코니',  accent: '#10b981' },
    { id: 'U_LOG',    label: 'U_LOG',    ko: '로지아 창',    accent: '#14b8a6' }
  ];

  const THEMES_4 = [
    { id: 'T1', nameKo: 'T1 슬레이트+오크',  wall: '#545B61', trim: '#C29563', bg: '#f1f5f9' },
    { id: 'T2', nameKo: 'T2 슬레이트+루버',  wall: '#3E444A', trim: '#B68A5A', bg: '#e2e8f0' },
    { id: 'T3', nameKo: 'T3 적벽돌 모놀리스', wall: '#9B523E', trim: '#8C6239', bg: '#fef2f2' },
    { id: 'T4', nameKo: 'T4 실버 스터코',    wall: '#CBD5E1', trim: '#475569', bg: '#f8fafc' }
  ];

  // 최종 채택 시드 (28.0s 정지 시 수렴할 프로젝트 대표 조합 6유닛 × 4테마)
  const ADOPTED_SEED_6 = [
    [1, 3, 1, 6, 4, 2], // T1
    [3, 1, 3, 4, 1, 7], // T2
    [1, 0, 1, 2, 7, 1], // T3
    [4, 1, 3, 6, 1, 2]  // T4
  ];

  function pick6(prng) {
    const out = [];
    for (let i = 0; i < 6; i++) out.push(Math.floor(prng() * 8));
    return out;
  }

  /**
   * 28초 파사드 시드 시퀀스의 정량 프레임 상태 계산 (1920×1080 기준 0px 오차)
   */
  function evalFacadeSeed28s(localT, seed0) {
    const t = Math.max(0, Math.min(28, Number(localT) || 0));
    const baseSeed = Number(seed0) || 20261209;
    let phase = 1;
    let phaseProgress = 0;
    let mode = 'isolate_3bays';
    let colsVisible = 1; // 1 (T1만) → 4 (T1–T4 8열)
    let catalogLayout = 'hidden'; // 'hidden' | 'bar_1x8' | 'grid_2x4'
    let tick = 0;

    // 4개 테마 각각의 6유닛 (베이1: 1유닛[0], 베이2: 2유닛[1,2], 베이3: 3유닛[3,4,5])
    let picks = ADOPTED_SEED_6.map((arr) => arr.slice());

    if (t < 4) {
      phase = 1; phaseProgress = t / 4; mode = 'isolate_3bays'; catalogLayout = 'hidden';
    } else if (t < 8) {
      phase = 2; phaseProgress = (t - 4) / 4; mode = 'split_lines_bar'; catalogLayout = 'bar_1x8';
    } else if (t < 12) {
      phase = 3; phaseProgress = (t - 8) / 4; mode = 'seed_4hz_single'; catalogLayout = 'bar_1x8';
      tick = Math.min(15, Math.floor((t - 8) * 4)); // 4초 × 4Hz = 16회
      const prng = mulberry32(baseSeed + tick * 7919);
      picks[0] = pick6(prng);
    } else if (t < 15) {
      phase = 4; phaseProgress = (t - 12) / 3; mode = 'morph_vertical'; catalogLayout = 'grid_2x4';
      const prng = mulberry32(baseSeed + 15 * 7919);
      picks[0] = pick6(prng);
    } else if (t < 20) {
      phase = 5; phaseProgress = (t - 15) / 5; mode = 'clone_4themes'; catalogLayout = 'grid_2x4';
      colsVisible = Math.min(4, 1 + Math.floor(phaseProgress * 3.99) + 1);
      if (phaseProgress < 0.1) colsVisible = 1;
    } else if (t < 28) {
      phase = 6; phaseProgress = (t - 20) / 8; mode = 'seed_4hz_matrix'; catalogLayout = 'grid_2x4';
      colsVisible = 4;
      tick = Math.min(31, Math.floor((t - 20) * 4)); // 8초 × 4Hz = 32회
      for (let th = 0; th < 4; th++) {
        const prng = mulberry32(baseSeed + 99991 + tick * 104729 + th * 3571);
        picks[th] = pick6(prng);
      }
    } else {
      phase = 7; phaseProgress = 1; mode = 'adopted_hold'; catalogLayout = 'grid_2x4';
      colsVisible = 4;
      picks = ADOPTED_SEED_6.map((arr) => arr.slice());
    }

    // 1920×1080 정량 레이아웃 박스 (1px 오차 없음)
    const layout1920 = {
      width: 1920,
      height: 1080,
      barCellW: 240,    // 240 × 8 = 1920
      themeColW: 480,   // 480 × 4 = 1920 (베이 열 240 + 카탈로그 열 240)
      bayColW: 240,
      catColW: 240,
      catGridCell: 120  // 2×4 그리드 (240/2 = 120px)
    };

    return { t, phase, phaseProgress: +phaseProgress.toFixed(4), mode, colsVisible, catalogLayout, tick, picks, layout1920 };
  }

  function drawBayUnit(ctx, x, y, w, h, catIdx, theme) {
    const cat = CATALOG_8[catIdx] || CATALOG_8[0];
    ctx.fillStyle = theme.wall;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    if (cat.id !== 'U_WALL') {
      const mx = w * 0.14, my = h * 0.16;
      ctx.fillStyle = cat.id === 'U_BALC' || cat.id === 'U_LOG' ? '#bae6fd' : '#e0f2fe';
      ctx.fillRect(x + mx, y + my, w - 2 * mx, h - 2 * my);
      ctx.strokeStyle = theme.trim;
      ctx.lineWidth = cat.id === 'U_WIN' ? 3.5 : 2;
      ctx.strokeRect(x + mx, y + my, w - 2 * mx, h - 2 * my);
      if (cat.id === 'U_BAFFLE') {
        ctx.strokeStyle = theme.trim;
        ctx.lineWidth = 2;
        for (let lx = x + mx + 8; lx < x + w - mx; lx += 10) {
          ctx.beginPath(); ctx.moveTo(lx, y + my); ctx.lineTo(lx, y + h - my); ctx.stroke();
        }
      } else if (cat.id === 'U_ORIEL') {
        ctx.beginPath();
        ctx.moveTo(x + mx, y + my);
        ctx.lineTo(x + mx + (w - 2 * mx) * 0.3, y + my + 8);
        ctx.lineTo(x + mx + (w - 2 * mx) * 0.3, y + h - my - 8);
        ctx.lineTo(x + mx, y + h - my);
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();
      }
    }
  }

  function drawFacadeSeedFrame(ctx, W, H, st) {
    const sx = W / 1920, sy = H / 1080;
    ctx.save();
    ctx.scale(sx, sy);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1920, 1080);

    if (st.phase <= 3) {
      // 가로 3개 베이 (상단 중앙) + 하단 1×8 카탈로그 바 (240×8 = 1920)
      const th = THEMES_4[1];
      const bayW = 460, bayH = 380, gap = 60;
      const startX = (1920 - (bayW * 3 + gap * 2)) / 2;
      const startY = 170;
      const splits = [[1], [0.5, 0.5], [1 / 3, 1 / 3, 1 / 3]];
      let uCursor = 0;
      splits.forEach((sp, bi) => {
        const bx = startX + bi * (bayW + gap);
        let ox = bx;
        sp.forEach((frac) => {
          const uw = bayW * frac;
          drawBayUnit(ctx, ox, startY, uw, bayH, st.picks[0][uCursor], th);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 20px ui-monospace, monospace';
          ctx.fillText(String(uCursor + 1), ox + 10, startY + 28);
          ox += uw;
          uCursor++;
        });
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 18px ui-sans-serif, sans-serif';
        ctx.fillText(`BAY ${bi + 1} (${sp.length}분할)`, bx, startY - 14);
      });

      if (st.catalogLayout === 'bar_1x8') {
        const barY = 740, cellW = 240, cellH = 220;
        CATALOG_8.forEach((cat, idx) => {
          const cx = idx * cellW;
          const badges = [];
          st.picks[0].forEach((p, bi) => { if (p === idx) badges.push(bi + 1); });
          ctx.fillStyle = badges.length ? '#1e293b' : '#111827';
          ctx.fillRect(cx + 4, barY, cellW - 8, cellH);
          ctx.strokeStyle = badges.length ? '#38bdf8' : '#334155';
          ctx.lineWidth = badges.length ? 4 : 1.5;
          ctx.strokeRect(cx + 4, barY, cellW - 8, cellH);
          drawBayUnit(ctx, cx + 48, barY + 26, 144, 118, idx, th);
          ctx.fillStyle = '#f8fafc';
          ctx.font = '700 16px ui-monospace, monospace';
          ctx.fillText(cat.label, cx + 16, barY + 174);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '14px ui-sans-serif, sans-serif';
          ctx.fillText(cat.ko, cx + 16, barY + 198);
          if (badges.length) {
            ctx.fillStyle = '#38bdf8';
            ctx.font = '800 16px ui-monospace, monospace';
            ctx.fillText('#' + badges.join(','), cx + cellW - 66, barY + 26);
          }
        });
      }
    } else {
      // 8등분 세로 매트릭스: 4개 테마 × 480px (1열 베이 3개 240px + 2열 카탈로그 2×4 240px)
      for (let ti = 0; ti < st.colsVisible; ti++) {
        const th = THEMES_4[ti];
        const x0 = ti * 480;
        ctx.fillStyle = '#111827';
        ctx.fillRect(x0 + 2, 76, 476, 940);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        ctx.strokeRect(x0 + 2, 76, 476, 940);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 20px ui-sans-serif, sans-serif';
        ctx.fillText(th.nameKo, x0 + 16, 112);

        // 1열: 베이 3개 세로 (240px)
        const splits = [[1], [0.5, 0.5], [1 / 3, 1 / 3, 1 / 3]];
        let uCursor = 0;
        splits.forEach((sp, bi) => {
          const by = 140 + bi * 280;
          let ox = x0 + 14;
          const bw = 212, bh = 240;
          sp.forEach((frac) => {
            const uw = bw * frac;
            drawBayUnit(ctx, ox, by, uw, bh, st.picks[ti][uCursor], th);
            ox += uw;
            uCursor++;
          });
        });

        // 2열: 카탈로그 2×4 그리드 (240px, 셀 110×195)
        CATALOG_8.forEach((cat, idx) => {
          const col = idx % 2, row = Math.floor(idx / 2);
          const cx = x0 + 244 + col * 114;
          const cy = 140 + row * 212;
          const hit = st.picks[ti].includes(idx);
          ctx.fillStyle = hit ? '#1e293b' : '#0b1120';
          ctx.fillRect(cx, cy, 108, 198);
          ctx.strokeStyle = hit ? '#38bdf8' : '#334155';
          ctx.lineWidth = hit ? 3 : 1;
          ctx.strokeRect(cx, cy, 108, 198);
          drawBayUnit(ctx, cx + 14, cy + 16, 80, 116, idx, th);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '700 12px ui-monospace, monospace';
          ctx.fillText(cat.label, cx + 8, cy + 158);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '11px ui-sans-serif, sans-serif';
          ctx.fillText(cat.ko, cx + 8, cy + 178);
        });
      }
    }

    // 상단 시드 메타 헤더
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px ui-monospace, monospace';
    ctx.fillText(`ACT 5 · FACADE SEED ${st.t.toFixed(1)}s / 28.0s · PHASE ${st.phase} · TICK #${st.tick}`, 28, 44);
    ctx.restore();
  }

  /* ============================================================================
   * 4. UI 마운트 + 5-Act 재생기 + WebM 녹화 (SPEC-MODES §2-3 · §5)
   * ========================================================================== */

  function mount(container, api) {
    if (!container) return;
    const el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return;

    const state = {
      t: 0,
      playing: false,
      holdMode: true,  // true = 각 Act 끝 HOLD 정지(크리틱 라이브) · false = 138s 연속 재생
      showSub: true,
      recording: false,
      lastTs: 0,
      rafId: 0,
      recorder: null,
      chunks: []
    };

    const getSampleUnit = () => {
      try {
        const R = api && api.getRooms ? api.getRooms() : null;
        if (R && Array.isArray(R.units) && R.units.length) {
          return R.units.find((u) => u.rooms && u.rooms.length >= 4) || R.units[0];
        }
      } catch (e) {}
      return FALLBACK_UNIT_85;
    };

    const syn = () => computeSpaceSyntax(getSampleUnit());

    el.innerHTML = `
      <div style="font-family:inherit;background:var(--bg,#f8fafc);color:var(--ink,#0f172a);min-height:100%;padding:14px;">
        <div style="max-width:1280px;margin:0 auto;">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;">
            <strong style="font-size:15px;">⑤ 발표 모드</strong>
            <span style="font-size:12px;opacity:0.7;">5-Act 138s · stageMask(0..7) 무재계산 · Space Syntax</span>
            <div style="margin-left:auto;display:flex;flex-wrap:wrap;gap:6px;">
              ${ACTS.map((a) => `<button data-pact="${a.id}" style="padding:4px 10px;border:1px solid var(--line,#cbd5e1);border-radius:5px;background:var(--panel,#fff);color:var(--ink,#0f172a);cursor:pointer;font-family:inherit;font-size:12px;">ACT ${a.id}</button>`).join('')}
              <button data-pbtn="seed28" style="padding:4px 10px;border:1px solid #0284c7;border-radius:5px;background:#0c4a6e;color:#e0f2fe;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;">28s 파사드 시드</button>
              <button data-pbtn="play" style="padding:4px 12px;border:none;border-radius:5px;background:#2563eb;color:#fff;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;">▶ 재생</button>
              <button data-pbtn="hold" style="padding:4px 10px;border:1px solid var(--line,#cbd5e1);border-radius:5px;background:var(--panel,#fff);color:var(--ink,#0f172a);cursor:pointer;font-family:inherit;font-size:12px;">HOLD: 켬</button>
              <button data-pbtn="rec" style="padding:4px 10px;border:1px solid #dc2626;border-radius:5px;background:#7f1d1d;color:#fecaca;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;">● WebM 녹화</button>
            </div>
          </div>
          <div style="position:relative;width:100%;aspect-ratio:16/9;background:#fff;color:#0f172a;border:1px solid var(--line,#cbd5e1);border-radius:10px;overflow:hidden;">
            <canvas data-pcanvas="1" width="1280" height="720" style="width:100%;height:100%;display:block;"></canvas>
            <div data-pbar="1" style="position:absolute;top:0;left:0;right:0;height:28px;background:rgba(2,6,23,0.78);color:#f8fafc;display:flex;align-items:center;padding:0 12px;gap:8px;font-size:11px;font-family:inherit;"></div>
            <div data-pjgraph="1" style="position:absolute;top:38px;right:14px;width:38%;max-width:460px;display:none;box-shadow:0 10px 30px rgba(0,0,0,0.45);border-radius:8px;overflow:hidden;"></div>
            <div data-pkpi="1" style="position:absolute;right:14px;bottom:14px;background:rgba(2,6,23,0.82);color:#f8fafc;border:1px solid #334155;border-radius:8px;padding:8px 12px;font-size:11px;font-family:inherit;"></div>
            <div data-psub="1" style="position:absolute;left:50%;bottom:16px;transform:translateX(-50%);background:rgba(2,6,23,0.85);color:#f8fafc;padding:6px 16px;border-radius:999px;font-size:13px;font-weight:600;max-width:74%;text-align:center;"></div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;margin-top:8px;">
            <input data-pscrub="1" type="range" min="0" max="${TOTAL_DURATION}" step="0.1" value="0" style="flex:1;">
            <span data-ptime="1" style="font-size:12px;font-family:inherit;color:var(--ink,#0f172a);opacity:0.8;min-width:96px;text-align:right;">00:00 / 02:18</span>
          </div>
        </div>
      </div>
    `;

    const canvas = el.querySelector('[data-pcanvas]');
    const ctx = canvas.getContext('2d');
    const barEl = el.querySelector('[data-pbar]');
    const jgEl = el.querySelector('[data-pjgraph]');
    const kpiEl = el.querySelector('[data-pkpi]');
    const subEl = el.querySelector('[data-psub]');
    const scrub = el.querySelector('[data-pscrub]');
    const timeEl = el.querySelector('[data-ptime]');
    const playBtn = el.querySelector('[data-pbtn="play"]');
    const holdBtn = el.querySelector('[data-pbtn="hold"]');
    const recBtn = el.querySelector('[data-pbtn="rec"]');

    const fmtT = (s) => {
      const m = Math.floor(s / 60);
      const r = Math.floor(s % 60);
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    };

    function drawFrame() {
      const ev = evalTimeline(state.t);
      try { if (api && api.setStageMask) api.setStageMask(ev.stageMask); } catch (e) {}
      try { if (api && api.setSectionT) api.setSectionT(ev.sectionT); } catch (e) {}

      if (ev.isFacadeSeed) {
        const fs = evalFacadeSeed28s(ev.facadeLocalT, 20261209);
        drawFacadeSeedFrame(ctx, canvas.width, canvas.height, fs);
        jgEl.style.display = 'none';
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // 0–7 단계 시각화 스테이지 (본체 캔버스 미연결 시에도 정량 상태 시각화)
        ctx.strokeStyle = '#1e293b';
        for (let gx = 0; gx < canvas.width; gx += 64) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, canvas.height); ctx.stroke(); }
        for (let gy = 0; gy < canvas.height; gy += 64) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(canvas.width, gy); ctx.stroke(); }
        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 22px ui-monospace, monospace';
        ctx.fillText(`${ev.actNameKo}  |  stageMask = ${ev.stageMask}  |  layout = ${ev.layout}`, 36, 86);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px ui-monospace, monospace';
        ctx.fillText(`CAM yaw ${ev.cam.yaw}° · pitch ${ev.cam.pitch}° · zoom ${ev.cam.zoom}x · sectionT ${ev.sectionT}`, 36, 118);

        if (ev.layout === 'split_jgraph') {
          const s = syn();
          const rev = Math.min(s.maxDepth, Math.floor(ev.kfProgress * (s.maxDepth + 1)));
          jgEl.innerHTML = renderJGraphSVG(s, { width: 460, height: 340, revealDepth: rev });
          jgEl.style.display = 'block';
        } else {
          jgEl.style.display = 'none';
        }
      }

      // 상단 0–7 진행 바
      barEl.innerHTML = [0, 1, 2, 3, 4, 5, 6, 7].map((m) =>
        `<span style="padding:1px 7px;border-radius:4px;background:${m === ev.stageMask ? '#2563eb' : (m < ev.stageMask ? '#1e3a8a' : '#1e293b')};color:${m <= ev.stageMask ? '#fff' : '#64748b'};">S${m}</span>`
      ).join('') + `<span style="margin-left:auto;color:#38bdf8;">${ev.actNameKo}</span>`;

      const s = syn();
      kpiEl.innerHTML = `STAGE ${ev.stageMask}/7 · [HH] Peak: <b>${s.mostIntegrated || '—'}</b> · Rings: ${s.rings} · Hold: ${ev.holdAt}s`;
      subEl.textContent = ev.subtitleKo;
      subEl.style.display = state.showSub ? 'block' : 'none';
      scrub.value = String(state.t);
      timeEl.textContent = `${fmtT(state.t)} / ${fmtT(TOTAL_DURATION)}`;
      playBtn.textContent = state.playing ? '⏸ 정지' : '▶ 재생';
      holdBtn.textContent = state.holdMode ? 'HOLD: 켬' : '연속 138s';
    }

    function loop(ts) {
      if (!state.playing) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.1, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      const prev = evalTimeline(state.t);
      state.t = Math.min(TOTAL_DURATION, state.t + dt);
      if (state.holdMode && state.t >= prev.holdAt) {
        state.t = prev.holdAt;
        state.playing = false;
      }
      if (state.t >= TOTAL_DURATION) state.playing = false;
      drawFrame();
      if (state.playing) state.rafId = requestAnimationFrame(loop);
    }

    function togglePlay() {
      if (state.t >= TOTAL_DURATION) state.t = 0;
      state.playing = !state.playing;
      state.lastTs = 0;
      drawFrame();
      if (state.playing) state.rafId = requestAnimationFrame(loop);
    }

    function toggleRecord() {
      if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) return;
      if (state.recording && state.recorder) {
        state.recorder.stop();
        state.recording = false;
        recBtn.textContent = '● WebM 녹화';
        return;
      }
      state.chunks = [];
      const stream = canvas.captureStream(30);
      const mr = new MediaRecorder(stream, { mimeType: 'video/webm' });
      mr.ondataavailable = (e) => { if (e.data && e.data.size) state.chunks.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(state.chunks, { type: 'video/webm' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'uphill_presentation_138s.webm';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      };
      mr.start();
      state.recorder = mr;
      state.recording = true;
      recBtn.textContent = '■ 녹화 종료';
    }

    el.querySelectorAll('[data-pact]').forEach((b) => b.addEventListener('click', () => {
      const a = ACTS.find((x) => x.id === Number(b.dataset.pact));
      if (a) { state.t = a.t0; state.playing = false; drawFrame(); }
    }));
    el.querySelector('[data-pbtn="seed28"]').addEventListener('click', () => { state.t = 98; state.playing = true; state.lastTs = 0; drawFrame(); state.rafId = requestAnimationFrame(loop); });
    playBtn.addEventListener('click', togglePlay);
    holdBtn.addEventListener('click', () => { state.holdMode = !state.holdMode; drawFrame(); });
    recBtn.addEventListener('click', toggleRecord);
    scrub.addEventListener('input', () => { state.t = Number(scrub.value); state.playing = false; drawFrame(); });

    drawFrame();
    return {
      refresh: drawFrame,
      seek: (sec) => { state.t = Math.max(0, Math.min(TOTAL_DURATION, Number(sec) || 0)); drawFrame(); },
      getState: () => Object.assign({}, state)
    };
  }

  return {
    version: '1.0.0',
    TOTAL_DURATION,
    ACTS,
    KEYFRAMES,
    CATALOG_8,
    THEMES_4,
    ADOPTED_SEED_6,
    FALLBACK_UNIT_85,
    dValue,
    integrationHH,
    computeSpaceSyntax,
    renderJGraphSVG,
    evalTimeline,
    mulberry32,
    evalFacadeSeed28s,
    drawFacadeSeedFrame,
    mount
  };
});
