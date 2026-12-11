/**
 * window-schedule.js — 테크니컬 포트폴리오용 창호(파사드 모듈) 일람표 SVG 생성기 (N14)
 * 상태: ai-draft (neon), 2026-12-07 (mine 확정 스펙 100% 반영)
 *
 * - 대상 범위(A안): Layer D 8종(U_WALL, U_BAFFLE, U_ORIEL, U_VENT, U_WIN 기본/T2 박스창, U_WIN_BL, U_BALC, U_LOG) + 천창 WIN-SKY(600/900mm)
 * - 4단 행렬: 1행 Isometric(30°/60°) · 2행 Plan(투라인) · 3행 정면 입면 + 측단면 페어 · 4행 미니 캡션
 * - 1:50 공통 축척 통일 (A3 가로 420×297mm = 1680×1188px, 1000mm 실치수 = 20mm 도면 = 80px), 발코니/로지아 비례 가변폭 + 2단 자동 줄바꿈
 * - 2종 모드(프로젝트 자동 집계 ↔ 전체 마스터 카탈로그) + U_ORIEL 6종 전개 토글 + EN/KO/EN(KO) 토글 + proposed 재료색 토글
 * - 공통 Fine-Line SSOT(lineweights.json: 0.35/0.25/0.18/0.13/0.09/0.05mm) + 일러스트레이터 편집용 SVG 레이어 그룹 분리
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    let lw = null, fac = null;
    try { lw = require('./lineweights.js'); } catch (e) { lw = null; }
    try { fac = require('../../w15facade.js'); } catch (e) { fac = null; }
    module.exports = factory(lw, fac);
  } else {
    root.WINDOW_SCHEDULE = factory(root.LINEWEIGHTS || null, root.FAC_SSOT || null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (LW, FAC) {
  'use strict';

  // Paper scale: A3 Landscape 420x297mm -> 1680x1188 SVG units (4 units = 1mm paper)
  // At 1:50 architectural scale: 1000mm real = 20mm paper = 80 SVG units (PX_PER_MM_REAL = 0.08)
  const A3_W = 1680;
  const A3_H = 1188;
  const PX_PER_MM = 0.08; // exact 1:50 scale on A3!

  const THEME_COLORS_PROPOSED = {
    /* D-624: 창틀 = 목재 (주거층 · 최상층), 벽 = 주거층 주 재료 (색 = 자리표시) */
    T1: { wall: '#50565b', frame: '#8a6a45', accent: '#b68a5a', name: { en: 'T1 Slate body', ko: 'T1 슬레이트 몸통' } },
    T2: { wall: '#4a4d50', frame: '#8a6a45', accent: '#b68a5a', name: { en: 'T2 Clay panel + box window', ko: 'T2 점토 패널 + 박스창' } },
    T3: { wall: '#50565b', frame: '#8a6a45', accent: '#b68a5a', name: { en: 'T3 Horizontal bands', ko: 'T3 가로 띠 (슬레이트 ↔ 점토)' } },
    T4: { wall: '#4a4d50', frame: '#8a6a45', accent: '#b68a5a', name: { en: 'T4 Vertical bands', ko: 'T4 세로 띠 (점토 ↔ 슬레이트)' } }
  };

  function strokeStyle(subLayer) {
    if (LW && typeof LW.getSubLayerStyle === 'function') {
      const st = LW.getSubLayerStyle(subLayer);
      return {
        width: LW.svgStrokeWidth(st.plotWeightMm, 4.0),
        mm: st.plotWeightMm,
        color: st.strokeHex,
        dash: st.svgDasharray || ''
      };
    }
    const fb = {
      Solid: { width: 1.0, mm: 0.25, color: '#0f172a', dash: '' },
      Frames: { width: 0.72, mm: 0.18, color: '#1e293b', dash: '' },
      Doors: { width: 0.52, mm: 0.13, color: '#334155', dash: '' },
      Blind: { width: 0.36, mm: 0.09, color: '#64748b', dash: '4,2.5' },
      Swing: { width: 0.36, mm: 0.09, color: '#64748b', dash: '4,2.5' },
      Glass: { width: 0.25, mm: 0.05, color: '#475569', dash: '' },
      Hatch: { width: 0.22, mm: 0.05, color: '#94a3b8', dash: '' },
      Dim: { width: 0.36, mm: 0.09, color: '#64748b', dash: '' }
    };
    return fb[subLayer] || fb.Frames;
  }

  function calcOrielMetrics(W, alphaDeg, setbackRem) {
    const rad = (alphaDeg * Math.PI) / 180;
    const L_glass = Math.round(W * Math.sin(rad));
    const L_wall = Math.round(W * Math.cos(rad));
    const D_out = Math.round((W / 2) * Math.sin(2 * rad));
    const sbk = typeof setbackRem === 'number' ? setbackRem : 1000;
    const inwardShift = Math.max(0, D_out - Math.min(300, sbk));
    return { L_glass, L_wall, D_out, inwardShift };
  }

  // Master Catalog Definitions (N3 block-defs.json + N4 facade-v2.json grounded)
  const MASTER_MODULES = [
    {
      slot: 'M-01', type: 'U_WALL', code: 'SUBWIN-WALL-900x300x2200',
      name: { en: 'Solid Cladding Panel', ko: '테마 외피 벽체' },
      W: 900, H: 2200, sill: 0, head: 2200, wallT: 300, daylight: false,
      themes: ['T1', 'T2', 'T3', 'T4'], note: { en: '455mm insulated wall module', ko: '455mm 외단열 벽체 모듈' }
    },
    {
      slot: 'M-02', type: 'U_BAFFLE', code: 'SUBWIN-BAFFLE-900x300x2200',
      name: { en: 'Acoustic Vent Baffle', ko: '블룸버그형 흡음 환기 배플' },
      W: 900, H: 2200, sill: 0, head: 2200, wallT: 300, slitW: 180, flapDepth: 120, daylight: false,
      themes: ['T1', 'T3', 'T4'], note: { en: 'Side 180mm vent slit + 120mm flap', ko: '측면 180mm 환기슬릿 + 120mm 흡음플랩' }
    },
    {
      slot: 'M-03', type: 'U_ORIEL', code: 'WIN-ORIEL-1800-A30R',
      name: { en: 'Angled Solar/View Oriel', ko: '사선 방향성 조망·채광창' },
      W: 1800, H: 2200, sill: 0, head: 2200, wallT: 300, alpha: 30, flip: 'R', daylight: true,
      themes: ['T1', 'T3', 'T4'], note: { en: 'α=30°R · L_gl=900 · D_out=779mm', ko: 'α=30°R · 유리폭 900 · 돌출 779mm' }
    },
    {
      slot: 'M-04', type: 'U_VENT', code: 'SUBWIN-VENT-600x300x2200',
      name: { en: 'Slim Tilt-Turn Vent', ko: '얇은 수직 환기창' },
      W: 600, H: 2200, sill: 0, head: 2200, wallT: 300, daylight: true,
      themes: ['T1', 'T2', 'T3', 'T4'], note: { en: '600mm vertical operable slit', ko: '600mm 수직 틸트/턴 환기창' }
    },
    {
      slot: 'M-05', type: 'U_WIN', code: 'SUBWIN-WIN-1800x300x1500',
      name: { en: 'Standard Double Glazing', ko: '기본 이중창' },
      W: 1800, H: 1500, sill: 700, head: 2200, wallT: 300, boxOut: 0, daylight: true,
      themes: ['T1', 'T3', 'T4'], note: { en: 'Flush frame · head 2,200 / sill 900', ko: '매입 프레임 · 상단 2,200 / 하단 900' }
    },
    {
      slot: 'M-06', type: 'U_WIN', code: 'SUBWIN-WIN-BOX-1800x500x1500',
      name: { en: 'Projecting Box Window', ko: 'T2 돌출 박스창 (시팅실)' },
      W: 1800, H: 1500, sill: 700, head: 2200, wallT: 300, boxOut: 200, daylight: true,
      themes: ['T2'], note: { en: 'Walden 48 · +200mm box + seating sill', ko: '발덴 48 · 200mm 돌출 + 시팅실' }
    },
    {
      slot: 'M-07', type: 'U_WIN_BL', code: 'SUBWIN-WIN_BL-1800x300x1500',
      name: { en: 'Integral Blind Glazing', ko: '블라인드 내장 이중창' },
      W: 1800, H: 1500, sill: 700, head: 2200, wallT: 300, foldingShutter: true, daylight: true,
      themes: ['T1', 'T2', 'T4'], note: { en: 'Inter-pane blind + folding shutter', ko: '이중유리 내장 블라인드 + 접이셔터' }
    },
    {
      slot: 'M-08', type: 'U_BALC', code: 'SUBWIN-BALC-3000x1500x2200',
      name: { en: 'Projected Balcony Unit', ko: '돌출 발코니 연동 유닛' },
      W: 3000, H: 2200, sill: 0, head: 2200, wallT: 300, D_out: 1500, daylight: true,
      themes: ['T1', 'T3'], note: { en: '1,135mm cantilever (1500 − t_out) + rail 1,200', ko: '1,135mm 돌출 슬래브 (1500 − t_out) + 난간 1,200' }
    },
    {
      slot: 'M-09', type: 'U_LOG', code: 'SUBWIN-LOG-3600x1800x2200',
      name: { en: 'Recessed Loggia Unit', ko: '매입 로지아 연동 유닛' },
      W: 3600, H: 2200, sill: 0, head: 2200, wallT: 300, D_in: 1800, daylight: true,
      themes: ['T2', 'T3', 'T4'], note: { en: '1,135mm recessed timber loggia', ko: '1,135mm 매입 목재 로지아' }
    },
    {
      slot: 'M-10', type: 'WIN-SKY', code: 'WIN-SKY-900x900',
      name: { en: 'Flush Roof Skylight', ko: '정사각 Flush 천창' },
      W: 900, D: 900, H: 450, sill: 0, head: 450, wallT: 450, motorizedBlind: true, daylight: true,
      themes: ['T1', 'T2', 'T3', 'T4'], note: { en: '600/900mm · 450mm roof · blind ON', ko: '600/900mm · 450mm 지붕 · 전동블라인드' }
    }
  ];

  /* W15-3 Q1 (D-696): 벽 두께 · 창대 · 머리 · 발코니 / 로지아 깊이 = FAC_SSOT (w15facade.js) 한 곳 — 위 값은 FAC 없을 때만 (옛 값).
     코드 = 한 형식 FAC.F.modCode (B8), 채광 = 유리 면적 계산 (B9: 바닥 ≤ 10 × A_glass일 때만 채광) */
  function applyDef(m) {
    if (!FAC || !FAC.F || !FAC.F.modDef) return m;
    const d = FAC.F.modDef(m.type);
    if (m.type !== 'WIN-SKY') Object.assign(m, { wallT: d.wallT, sill: d.sill, head: d.head, H: d.H });
    if (m.type === 'U_BALC') m.D_out = d.D_out;
    if (m.type === 'U_LOG') m.D_in = d.D_in;
    m.code = FAC.F.modCode(m);
    m.aGlass = m.type === 'WIN-SKY' ? Math.round(((m.W - 120) * ((m.D || m.W) - 120)) / 1e4) / 100 : Math.round(FAC.F.glassA(m.type, m.W, m.alpha) * 100) / 100;
    m.daylight = m.aGlass > 0;
    return m;
  }
  MASTER_MODULES.forEach(applyDef);

  // Sample Hupyeong-dong 904 project instance aggregation (used when no custom scene JSON is loaded)
  const SAMPLE_PROJECT_INSTANCES = [
    { type: 'U_WALL', W: 900, H: 2200, theme: 'T1', count: 38 },
    { type: 'U_BAFFLE', W: 900, H: 2200, slitW: 180, theme: 'T3', count: 24 },
    { type: 'U_ORIEL', W: 1800, H: 2200, alpha: 15, flip: 'R', theme: 'T4', count: 8 },
    { type: 'U_ORIEL', W: 1800, H: 2200, alpha: 30, flip: 'R', theme: 'T3', count: 14 },
    { type: 'U_ORIEL', W: 1800, H: 2200, alpha: 30, flip: 'L', theme: 'T1', count: 10 },
    { type: 'U_ORIEL', W: 1800, H: 2200, alpha: 45, flip: 'L', theme: 'T4', count: 6 },
    { type: 'U_VENT', W: 600, H: 2200, theme: 'T1', count: 32 },
    { type: 'U_WIN', W: 1800, H: 1500, boxOut: 0, theme: 'T1', count: 44 },
    { type: 'U_WIN', W: 1800, H: 1500, boxOut: 200, theme: 'T2', count: 26 },
    { type: 'U_WIN_BL', W: 1800, H: 1500, foldingShutter: true, theme: 'T2', count: 22 },
    { type: 'U_BALC', W: 3000, H: 2200, D_out: 1500, theme: 'T1', count: 16 },
    { type: 'U_LOG', W: 3600, H: 2200, D_in: 1800, theme: 'T4', count: 18 },
    { type: 'WIN-SKY', W: 900, D: 900, theme: 'T1', count: 18 },
    { type: 'WIN-SKY', W: 600, D: 600, theme: 'T2', count: 10 }
  ];

  function buildOrielExpandedCatalog() {
    const out = [];
    let idx = 1;
    for (const m of MASTER_MODULES) {
      if (m.type === 'U_ORIEL') {
        for (const alpha of [15, 30, 45]) {
          for (const flip of ['L', 'R']) {
            const met = calcOrielMetrics(1800, alpha);
            out.push(applyDef(Object.assign({}, m, {
              slot: 'M-' + String(idx++).padStart(2, '0'),
              code: `WIN-ORIEL-1800-A${alpha}${flip}`,
              alpha,
              flip,
              note: {
                en: `α=${alpha}°${flip} · L_gl=${met.L_glass} · D_out=${met.D_out}mm`,
                ko: `α=${alpha}°${flip} · 유리폭 ${met.L_glass} · 돌출 ${met.D_out}mm`
              }
            })));
          }
        }
      } else if (m.type === 'WIN-SKY') {
        out.push(applyDef(Object.assign({}, m, {
          slot: 'M-' + String(idx++).padStart(2, '0'),
          code: 'WIN-SKY-600x600',
          W: 600, D: 600,
          note: { en: '600×600 Bath/Kit · motorized blind', ko: '600×600 욕실/주방 · 전동블라인드' }
        })));
        out.push(Object.assign({}, m, { slot: 'M-' + String(idx++).padStart(2, '0') }));
      } else {
        out.push(Object.assign({}, m, { slot: 'M-' + String(idx++).padStart(2, '0') }));
      }
    }
    return out;
  }

  /**
   * Project instances (either array of {type, W, H, ...} or scene3d.json blockInstances) -> aggregated schedule rows
   */
  function aggregateProjectInstances(instances) {
    const src = Array.isArray(instances) && instances.length > 0 ? instances : SAMPLE_PROJECT_INSTANCES;
    const map = new Map();

    for (const raw of src) {
      let item = raw;
      // Parse N6 scene3d blockInstance defName if needed
      if (!raw.type && raw.defName) {
        const dn = String(raw.defName);
        if (dn.indexOf('WIN-ORIEL') === 0) {
          const m = dn.match(/WIN-ORIEL-(\d+)-A(\d+)([LR])/);
          item = { type: 'U_ORIEL', W: m ? +m[1] : 1800, H: 2200, alpha: m ? +m[2] : 30, flip: m ? m[3] : 'R', theme: raw.theme || 'T3', count: 1 };
        } else if (dn.indexOf('WIN-SKY') === 0) {
          const m = dn.match(/WIN-SKY-(\d+)x(\d+)/);
          item = { type: 'WIN-SKY', W: m ? +m[1] : 900, D: m ? +m[2] : 900, theme: raw.theme || 'T1', count: 1 };
        } else if (dn.indexOf('SUBWIN-') === 0) {
          const parts = dn.split('-');
          const tKey = 'U_' + (parts[1] || 'WIN');
          item = { type: tKey, W: 1800, H: 1500, theme: raw.theme || 'T1', count: 1 };
        } else {
          continue; // skip non-A-scope blocks (e.g., EV/DOOR)
        }
      }

      const base = MASTER_MODULES.find((m) => m.type === item.type && (item.type !== 'U_WIN' || (Boolean(item.boxOut) === Boolean(m.boxOut))))
        || MASTER_MODULES.find((m) => m.type === item.type);
      if (!base) continue;

      const W = item.W || base.W;
      const fixed = FAC && base.type !== 'WIN-SKY';   /* A4: 창대 · 머리 = 본체 정의 (옛 장면의 H 1500 · 창대 700 무시) */
      const H = fixed ? base.H : (item.H || base.H);
      const D = item.D || base.D || 0;
      const alpha = item.alpha || base.alpha || 0;
      const flip = item.flip || base.flip || '';
      const boxOut = item.boxOut || base.boxOut || 0;

      let code = base.code;
      if (item.type === 'U_ORIEL') code = `WIN-ORIEL-${W}-A${alpha}${flip}`;
      else if (item.type === 'WIN-SKY') code = `WIN-SKY-${W}x${D || W}`;
      else if (item.type === 'U_WIN' && boxOut > 0) code = `SUBWIN-WIN-BOX-${W}x${300 + boxOut}x${H}`;
      else code = `SUBWIN-${item.type.replace('U_', '')}-${W}x${base.wallT || 300}x${H}`;
      if (FAC && FAC.F.modCode) code = FAC.F.modCode({ type: item.type, W, H, D, alpha, flip, boxOut, sill: base.sill, wallT: base.wallT });

      const qty = typeof item.count === 'number' ? item.count : 1;
      if (!map.has(code)) {
        let note = base.note;
        if (item.type === 'U_ORIEL') {
          const met = calcOrielMetrics(W, alpha);
          note = {
            en: `α=${alpha}°${flip} · L_gl=${met.L_glass} · D_out=${met.D_out}mm`,
            ko: `α=${alpha}°${flip} · 유리폭 ${met.L_glass} · 돌출 ${met.D_out}mm`
          };
        } else if (item.type === 'WIN-SKY') {
          note = { en: `${W}×${D || W}mm · 450mm roof · blind ON`, ko: `${W}×${D || W}mm · 450mm 지붕 · 전동블라인드` };
        }
        const row = Object.assign({}, base, {
          code, W, H, D, alpha, flip, boxOut, note,
          count: qty,
          themes: item.theme ? [item.theme] : base.themes.slice()
        });
        if (FAC) { applyDef(row); row.code = code; }
        map.set(code, row);
      } else {
        const cur = map.get(code);
        cur.count += qty;
        if (item.theme && !cur.themes.includes(item.theme)) cur.themes.push(item.theme);
      }
    }

    const list = Array.from(map.values());
    list.forEach((m, i) => { m.slot = 'M-' + String(i + 1).padStart(2, '0'); });
    return list;
  }

  function txt(obj, lang) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    if (lang === 'en') return obj.en;
    if (lang === 'ko') return obj.ko;
    return `${obj.en} · ${obj.ko}`;
  }

  // Isometric 30°/60° projection helper
  function isoPt(ox, oy, x, y, z) {
    const c = 0.8660254; // cos 30°
    const s = 0.5;       // sin 30°
    return [
      Math.round((ox + (x - y) * c) * 10) / 10,
      Math.round((oy + (x + y) * s - z) * 10) / 10
    ];
  }
  function polyStr(pts) {
    return pts.map((p) => p[0] + ',' + p[1]).join(' ');
  }

  function drawIsoBox(layers, ox, oy, x0, y0, z0, dx, dy, dz, fillTop, fillLeft, fillRight, subLayer) {
    const st = strokeStyle(subLayer || 'Solid');
    const p000 = isoPt(ox, oy, x0, y0, z0);
    const p100 = isoPt(ox, oy, x0 + dx, y0, z0);
    const p110 = isoPt(ox, oy, x0 + dx, y0 + dy, z0);
    const p010 = isoPt(ox, oy, x0, y0 + dy, z0);
    const p001 = isoPt(ox, oy, x0, y0, z0 + dz);
    const p101 = isoPt(ox, oy, x0 + dx, y0, z0 + dz);
    const p111 = isoPt(ox, oy, x0 + dx, y0 + dy, z0 + dz);
    const p011 = isoPt(ox, oy, x0, y0 + dy, z0 + dz);
    const attrs = `stroke="${st.color}" stroke-width="${st.width}" stroke-linejoin="round"`;
    const bucket = layers[subLayer] || layers.Solid;
    bucket.push(`<polygon points="${polyStr([p001, p101, p111, p011])}" fill="${fillTop}" ${attrs}/>`);
    bucket.push(`<polygon points="${polyStr([p010, p110, p111, p011])}" fill="${fillLeft}" ${attrs}/>`);
    bucket.push(`<polygon points="${polyStr([p100, p110, p111, p101])}" fill="${fillRight}" ${attrs}/>`);
  }

  function renderModuleColumn(layers, mod, colX, colW, rowY, opts) {
    const lang = opts.lang || 'both';
    const useColor = Boolean(opts.proposedColors);
    const th = THEME_COLORS_PROPOSED[(mod.themes && mod.themes[0]) || 'T1'] || THEME_COLORS_PROPOSED.T1;

    const wallFill = useColor ? th.wall : '#e2e8f0';
    const wallTop = useColor ? '#f1f5f9' : '#f8fafc';
    const wallSide = useColor ? th.frame : '#cbd5e1';
    const glassFill = useColor ? '#bae6fd' : '#e0f2fe';
    const accentFill = useColor ? th.accent : '#f1f5f9';

    const stSolid = strokeStyle('Solid');
    const stFrame = strokeStyle('Frames');
    const stDoor = strokeStyle('Doors');
    const stBlind = strokeStyle('Blind');
    const stGlass = strokeStyle('Glass');
    const stDim = strokeStyle('Dim');

    const cx = colX + colW / 2;
    const wPx = mod.W * PX_PER_MM;
    const hPx = (mod.type === 'WIN-SKY' ? (mod.D || 900) : mod.H) * PX_PER_MM;
    const tPx = (mod.wallT || 300) * PX_PER_MM;

    // Subtle column boundary guide
    layers.Guides.push(`<rect x="${colX}" y="${rowY.top}" width="${colW}" height="${rowY.totalH}" fill="none" stroke="#e2e8f0" stroke-width="0.6"/>`);

    // -----------------------------------------------------------------
    // ROW 1: ISOMETRIC (30°/60° Vector Axonometric at ~0.58x visual fit)
    // -----------------------------------------------------------------
    const isoScale = 0.036;
    const iw = Math.min(mod.W * isoScale, colW * 0.56);
    const ih = (mod.type === 'WIN-SKY' ? 18 : mod.H * isoScale);
    const id = (mod.wallT || 300) * isoScale;
    const iox = cx - iw * 0.32;
    const ioy = rowY.isoMid + ih * 0.42;

    if (mod.type === 'WIN-SKY') {
      // Pitched roof slab slice + recessed flush skylight
      const rw = iw * 1.45;
      drawIsoBox(layers, iox - 10, ioy - 10, 0, 0, 0, rw, rw * 0.85, 16, wallTop, wallFill, wallSide, 'Solid');
      drawIsoBox(layers, iox - 10, ioy - 10, rw * 0.22, rw * 0.18, 15, iw * 0.85, iw * 0.72, 4, glassFill, '#94a3b8', '#64748b', 'Glass');
    } else if (mod.type === 'U_ORIEL') {
      const met = calcOrielMetrics(mod.W, mod.alpha || 30);
      const proj = Math.min(met.D_out * isoScale, 34);
      // Base wall backing
      drawIsoBox(layers, iox, ioy, 0, 0, 0, iw, id, ih, wallTop, wallFill, wallSide, 'Solid');
      // Triangular angled Oriel prism protruding forward (+y)
      const isR = (mod.flip || 'R') === 'R';
      const apexX = isR ? iw * 0.25 : iw * 0.75;
      const b0 = isoPt(iox, ioy, 0, id, 0), b1 = isoPt(iox, ioy, iw, id, 0), bA = isoPt(iox, ioy, apexX, id + proj, 0);
      const t0 = isoPt(iox, ioy, 0, id, ih), t1 = isoPt(iox, ioy, iw, id, ih), tA = isoPt(iox, ioy, apexX, id + proj, ih);
      layers.Solid.push(`<polygon points="${polyStr([t0, t1, tA])}" fill="${wallTop}" stroke="${stSolid.color}" stroke-width="${stSolid.width}"/>`);
      if (isR) {
        // Left short glass face, right long opaque wall face
        layers.Glass.push(`<polygon points="${polyStr([b0, bA, tA, t0])}" fill="${glassFill}" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
        layers.Solid.push(`<polygon points="${polyStr([bA, b1, t1, tA])}" fill="${wallFill}" stroke="${stSolid.color}" stroke-width="${stSolid.width}"/>`);
      } else {
        layers.Solid.push(`<polygon points="${polyStr([b0, bA, tA, t0])}" fill="${wallFill}" stroke="${stSolid.color}" stroke-width="${stSolid.width}"/>`);
        layers.Glass.push(`<polygon points="${polyStr([bA, b1, t1, tA])}" fill="${glassFill}" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      }
    } else if (mod.type === 'U_BAFFLE') {
      drawIsoBox(layers, iox, ioy, 0, 0, 0, iw, id, ih, wallTop, wallFill, wallSide, 'Solid');
      // Opaque front baffle panel + dark recessed side vent slit
      drawIsoBox(layers, iox, ioy, 0, id, 0, iw * 0.76, 8, ih, wallTop, accentFill, wallSide, 'Frames');
      drawIsoBox(layers, iox, ioy, iw * 0.76, id - 2, 2, iw * 0.22, 6, ih - 4, '#334155', '#1e293b', '#0f172a', 'Frames');
    } else if (mod.type === 'U_BALC') {
      const bout = Math.min((mod.D_out || 1500) * isoScale, 42);
      drawIsoBox(layers, iox, ioy, 0, 0, 0, iw, id, ih, wallTop, wallFill, wallSide, 'Solid');
      // Glazed balcony door
      drawIsoBox(layers, iox, ioy, iw * 0.14, id, 2, iw * 0.72, 2, ih * 0.88, glassFill, glassFill, glassFill, 'Glass');
      // Cantilever slab + glass railing
      drawIsoBox(layers, iox, ioy, 0, id, 0, iw, bout, 8, accentFill, wallFill, wallSide, 'Solid');
      drawIsoBox(layers, iox, ioy, 0, id + bout - 2, 8, iw, 2, ih * 0.46, glassFill, glassFill, '#94a3b8', 'Glass');
    } else if (mod.type === 'U_LOG') {
      const din = Math.min((mod.D_in || 1800) * isoScale, 44);
      // Outer recessed frame box
      drawIsoBox(layers, iox, ioy, 0, 0, 0, iw, din, 7, accentFill, wallFill, wallSide, 'Solid');
      drawIsoBox(layers, iox, ioy, 0, 0, 7, 7, din, ih - 7, wallTop, wallFill, wallSide, 'Solid');
      drawIsoBox(layers, iox, ioy, iw - 7, 0, 7, 7, din, ih - 7, wallTop, wallFill, wallSide, 'Solid');
      drawIsoBox(layers, iox, ioy, 0, 0, ih - 7, iw, din, 7, wallTop, wallFill, wallSide, 'Solid');
      // Inner glazed wall + front railing
      drawIsoBox(layers, iox, ioy, 7, 5, 7, iw - 14, 3, ih - 14, glassFill, glassFill, glassFill, 'Glass');
      drawIsoBox(layers, iox, ioy, 7, din - 2, 7, iw - 14, 2, ih * 0.44, glassFill, glassFill, '#94a3b8', 'Glass');
    } else {
      // U_WALL / U_VENT / U_WIN / U_WIN_BOX / U_WIN_BL
      drawIsoBox(layers, iox, ioy, 0, 0, 0, iw, id, ih, wallTop, wallFill, wallSide, 'Solid');
      if (mod.type !== 'U_WALL') {
        const sillZ = (mod.sill || 0) * isoScale;
        const winH = (mod.H || 1500) * isoScale;
        const proj = (mod.boxOut || 0) * isoScale;
        if (proj > 0) {
          drawIsoBox(layers, iox, ioy, iw * 0.08, id, sillZ, iw * 0.84, proj + 3, winH, accentFill, wallSide, wallFill, 'Frames');
        }
        drawIsoBox(layers, iox, ioy, iw * 0.12, id + proj, sillZ + 2, iw * 0.76, 3, winH - 4, glassFill, glassFill, glassFill, 'Glass');
      }
    }

    // -----------------------------------------------------------------
    // ROW 2: PLAN CUT (EXACT 1:50 SCALE, N3 TWO-LINE CONVENTION!)
    // -----------------------------------------------------------------
    const px0 = cx - wPx / 2;
    const py0 = rowY.planMid - tPx / 2;

    if (mod.type === 'WIN-SKY') {
      const sd = (mod.D || mod.W) * PX_PER_MM;
      const sy0 = rowY.planMid - sd / 2;
      layers.Frames.push(`<rect x="${px0}" y="${sy0}" width="${wPx}" height="${sd}" fill="${glassFill}" fill-opacity="0.55" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      layers.Glass.push(`<rect x="${px0 + 4}" y="${sy0 + 4}" width="${wPx - 8}" height="${sd - 8}" fill="none" stroke="${stGlass.color}" stroke-width="${stGlass.width}"/>`);
      // Top-hung opening V + motorized blind lines
      layers.Blind.push(`<polyline points="${px0 + 4},${sy0 + sd - 4} ${cx},${sy0 + 4} ${px0 + wPx - 4},${sy0 + sd - 4}" fill="none" stroke="${stBlind.color}" stroke-width="${stBlind.width}" stroke-dasharray="${stBlind.dash}"/>`);
      for (let bi = 1; bi <= 3; bi++) {
        const by = sy0 + (sd * bi) / 4;
        layers.Blind.push(`<line x1="${px0 + 5}" y1="${by}" x2="${px0 + wPx - 5}" y2="${by}" stroke="${stBlind.color}" stroke-width="${stBlind.width}" stroke-dasharray="2,2"/>`);
      }
    } else if (mod.type === 'U_WALL') {
      layers.Solid.push(`<rect x="${px0}" y="${py0}" width="${wPx}" height="${tPx}" fill="${wallFill}" stroke="${stSolid.color}" stroke-width="${stSolid.width}"/>`);
    } else if (mod.type === 'U_BAFFLE') {
      const slitPx = (mod.slitW || 180) * PX_PER_MM;
      // Opaque baffle front + recessed acoustic flap + right side slit
      layers.Solid.push(`<rect x="${px0}" y="${py0}" width="${wPx - slitPx}" height="${tPx}" fill="${wallFill}" stroke="${stSolid.color}" stroke-width="${stSolid.width}"/>`);
      layers.Frames.push(`<rect x="${px0 + wPx - slitPx}" y="${py0}" width="${slitPx}" height="${tPx}" fill="#ffffff" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      layers.Glass.push(`<line x1="${px0 + wPx - slitPx / 2}" y1="${py0 + 2}" x2="${px0 + wPx - slitPx / 2}" y2="${py0 + tPx - 2}" stroke="${stGlass.color}" stroke-width="${stGlass.width}"/>`);
      layers.Doors.push(`<line x1="${px0 + wPx - slitPx}" y1="${py0 + tPx}" x2="${px0 + wPx - 2}" y2="${py0 + tPx + 9}" stroke="${stDoor.color}" stroke-width="${stDoor.width}"/>`);
    } else if (mod.type === 'U_ORIEL') {
      const met = calcOrielMetrics(mod.W, mod.alpha || 30);
      const dOutPx = met.D_out * PX_PER_MM;
      const isR = (mod.flip || 'R') === 'R';
      const apexX = px0 + (isR ? wPx * Math.sin(((mod.alpha || 30) * Math.PI) / 180) ** 2 : wPx * (1 - Math.sin(((mod.alpha || 30) * Math.PI) / 180) ** 2));
      const apexY = py0 - dOutPx;
      // Wall line guide
      layers.Guides.push(`<line x1="${px0}" y1="${py0}" x2="${px0 + wPx}" y2="${py0}" stroke="#94a3b8" stroke-width="0.5" stroke-dasharray="3,2"/>`);
      if (isR) {
        layers.Glass.push(`<line x1="${px0}" y1="${py0}" x2="${apexX}" y2="${apexY}" stroke="#0284c7" stroke-width="${stFrame.width * 1.4}"/>`);
        layers.Solid.push(`<line x1="${apexX}" y1="${apexY}" x2="${px0 + wPx}" y2="${py0}" stroke="${stSolid.color}" stroke-width="${stSolid.width * 2.2}"/>`);
      } else {
        layers.Solid.push(`<line x1="${px0}" y1="${py0}" x2="${apexX}" y2="${apexY}" stroke="${stSolid.color}" stroke-width="${stSolid.width * 2.2}"/>`);
        layers.Glass.push(`<line x1="${apexX}" y1="${apexY}" x2="${px0 + wPx}" y2="${py0}" stroke="#0284c7" stroke-width="${stFrame.width * 1.4}"/>`);
      }
      layers.Frames.push(`<rect x="${px0}" y="${py0}" width="5" height="${tPx}" fill="${wallFill}" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      layers.Frames.push(`<rect x="${px0 + wPx - 5}" y="${py0}" width="5" height="${tPx}" fill="${wallFill}" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
    } else if (mod.type === 'U_BALC') {
      const dOutPx = Math.min((mod.D_out || 1500) * PX_PER_MM, 72);
      // Base wall + sliding glass door
      layers.Solid.push(`<rect x="${px0}" y="${py0 + 18}" width="${wPx * 0.15}" height="${tPx}" fill="${wallFill}" stroke="${stSolid.color}" stroke-width="${stSolid.width}"/>`);
      layers.Solid.push(`<rect x="${px0 + wPx * 0.85}" y="${py0 + 18}" width="${wPx * 0.15}" height="${tPx}" fill="${wallFill}" stroke="${stSolid.color}" stroke-width="${stSolid.width}"/>`);
      layers.Glass.push(`<rect x="${px0 + wPx * 0.15}" y="${py0 + 18 + tPx * 0.35}" width="${wPx * 0.7}" height="${tPx * 0.3}" fill="${glassFill}" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      // Cantilever balcony deck + railing
      layers.Frames.push(`<rect x="${px0}" y="${py0 + 18 - dOutPx}" width="${wPx}" height="${dOutPx}" fill="${accentFill}" fill-opacity="0.4" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      for (let hx = px0 + 12; hx < px0 + wPx; hx += 12) {
        layers.Hatch.push(`<line x1="${hx}" y1="${py0 + 18 - dOutPx}" x2="${hx}" y2="${py0 + 18}" stroke="${strokeStyle('Hatch').color}" stroke-width="${strokeStyle('Hatch').width}"/>`);
      }
    } else if (mod.type === 'U_LOG') {
      const dInPx = Math.min((mod.D_in || 1800) * PX_PER_MM, 76);
      const topY = rowY.planMid - dInPx / 2;
      layers.Frames.push(`<rect x="${px0}" y="${topY}" width="${wPx}" height="${dInPx}" fill="${accentFill}" fill-opacity="0.4" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      layers.Solid.push(`<rect x="${px0}" y="${topY}" width="${tPx * 0.7}" height="${dInPx}" fill="${wallFill}" stroke="${stSolid.color}" stroke-width="${stSolid.width}"/>`);
      layers.Solid.push(`<rect x="${px0 + wPx - tPx * 0.7}" y="${topY}" width="${tPx * 0.7}" height="${dInPx}" fill="${wallFill}" stroke="${stSolid.color}" stroke-width="${stSolid.width}"/>`);
      layers.Glass.push(`<rect x="${px0 + tPx * 0.7}" y="${topY + dInPx - tPx * 0.6}" width="${wPx - tPx * 1.4}" height="${tPx * 0.35}" fill="${glassFill}" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
    } else {
      // U_VENT / U_WIN / U_WIN_BOX / U_WIN_BL
      const boxPx = (mod.boxOut || 0) * PX_PER_MM;
      layers.Frames.push(`<rect x="${px0}" y="${py0 - boxPx}" width="5" height="${tPx + boxPx}" fill="${wallFill}" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      layers.Frames.push(`<rect x="${px0 + wPx - 5}" y="${py0 - boxPx}" width="5" height="${tPx + boxPx}" fill="${wallFill}" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      if (boxPx > 0) {
        layers.Frames.push(`<rect x="${px0}" y="${py0 - boxPx}" width="${wPx}" height="${boxPx}" fill="${accentFill}" fill-opacity="0.5" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      }
      layers.Glass.push(`<rect x="${px0 + 5}" y="${py0 - boxPx + tPx * 0.35}" width="${wPx - 10}" height="${tPx * 0.3}" fill="${glassFill}" stroke="${stGlass.color}" stroke-width="${stGlass.width}"/>`);
      layers.Glass.push(`<line x1="${px0 + 5}" y1="${py0 - boxPx + tPx * 0.5}" x2="${px0 + wPx - 5}" y2="${py0 - boxPx + tPx * 0.5}" stroke="${stGlass.color}" stroke-width="${stGlass.width}"/>`);
      if (mod.type === 'U_WIN_BL') {
        layers.Blind.push(`<line x1="${px0 + 6}" y1="${py0 + tPx * 0.5}" x2="${px0 + wPx - 6}" y2="${py0 + tPx * 0.5}" stroke="${stBlind.color}" stroke-width="${stBlind.width}" stroke-dasharray="${stBlind.dash}"/>`);
      }
    }

    // -----------------------------------------------------------------
    // ROW 3: ELEVATION (W15-3 C7 · B6 · B7) — 다른 칸. 입면 = 평면 · 단면에서 계산 (FAC.F.elev20), 1:50 → lod 50만
    // ROW 4: SECTION (W15-3 C1–C6) — 모듈 가운데 수직 자름 (FAC.F.sec20), FFL −320 (발코니 −450) … 위층 FFL 3000
    // -----------------------------------------------------------------
    const P = PX_PER_MM;
    const elvFFL = rowY.elvFFL, secFFL = rowY.secFFL;
    const ex0 = cx - wPx / 2;
    layers.Guides.push(`<line x1="${colX + 10}" y1="${elvFFL}" x2="${colX + colW - 10}" y2="${elvFFL}" stroke="#94a3b8" stroke-width="0.6"/>`);
    layers.Guides.push(`<line x1="${colX + 10}" y1="${secFFL}" x2="${colX + colW - 10}" y2="${secFFL}" stroke="#94a3b8" stroke-width="0.6"/>`);
    const bucketOf = (sl) => (sl === 'Insul' ? 'Hatch' : layers[sl] ? sl : 'Guides');
    const styleOf = (sl) => strokeStyle(sl === 'Insul' ? 'Hatch' : sl === 'Guides' ? 'Dim' : sl);
    const pts = (L, fx, fz) => L.map((q) => `${Math.round(fx(q[0]) * 10) / 10},${Math.round(fz(q[1]) * 10) / 10}`).join(' ');
    const FILL = { RC: '#cbd5e1', PF: '#fef9c3', MW: '#fde68a', DECK: '#e7e5e4', '': 'none' };
    if (mod.type === 'WIN-SKY') {
      // B7: 입면 줄에 지붕 평면 없음 (천창 평면 = PLAN 칸) — 지붕 단면만 SEC 칸 (지붕 겹 450 = W15-R)
      layers.Text.push(`<text x="${cx}" y="${elvFFL - 60}" font-size="8" text-anchor="middle" fill="#94a3b8" class="mono">— (ROOF)</text>`);
      const sy = secFFL - 120;
      layers.Solid.push(`<polygon points="${cx - 44},${sy + 20} ${cx + 44},${sy - 4} ${cx + 44},${sy - 40} ${cx - 44},${sy - 16}" fill="${wallFill}" stroke="${stSolid.color}" stroke-width="${stSolid.width}"/>`);
      layers.Glass.push(`<line x1="${cx - 22}" y1="${sy - 20}" x2="${cx + 22}" y2="${sy - 32}" stroke="#0284c7" stroke-width="2.2"/>`);
    } else if (FAC && FAC.F && FAC.F.sec20) {
      const F = FAC.F;
      // ELV: 모듈 칸 (W × FFL … 3000, 흐린 선) + 개구 · 시야폭 · 멀리언 · 물끊기
      const H = 3000;
      layers.Guides.push(`<rect x="${ex0}" y="${elvFFL - H * P}" width="${wPx}" height="${H * P}" fill="${wallFill}" fill-opacity="0.18" stroke="#cbd5e1" stroke-width="0.6"/>`);
      const ev = F.elev20(mod.type, mod.W, { H });
      ev.lines.filter((q) => q.lod === 50).forEach((q) => {
        const st = styleOf(q.subLayer);
        layers[bucketOf(q.subLayer)].push(`<polyline points="${pts(q.pts, (x) => ex0 + x * P, (z) => elvFFL - z * P)}" fill="none" stroke="${st.color}" stroke-width="${st.width}"/>`);
      });
      if (mod.type === 'U_BAFFLE') {
        const slitPx = (mod.slitW || 180) * P;
        layers.Frames.push(`<rect x="${ex0 + wPx - slitPx}" y="${elvFFL - mod.head * P}" width="${slitPx}" height="${mod.head * P}" fill="#1e293b" fill-opacity="0.75" stroke="${stFrame.color}" stroke-width="${stFrame.width}"/>`);
      }
      // SEC: 1:50 거르기 (겹 2 + 창틀 선 하나), 바깥 = 오른쪽
      const g = F.atScale(F.sec20(mod.type, { H, W: mod.W, alpha: mod.alpha || 30, box: mod.boxOut || 0 }), 50);
      const yMid = (g.y[0] + g.y[1]) / 2, fx = (y) => cx + (y - yMid) * P, fz = (z) => secFFL - z * P;
      g.rects.forEach((q) => {
        const st = styleOf(q.subLayer);
        layers[q.hatch === 'RC' || q.hatch === 'DECK' ? 'Solid' : bucketOf(q.subLayer)].push(`<rect x="${Math.round(fx(q.y0) * 10) / 10}" y="${Math.round(fz(q.z1) * 10) / 10}" width="${Math.round((q.y1 - q.y0) * P * 10) / 10}" height="${Math.round((q.z1 - q.z0) * P * 10) / 10}" fill="${FILL[q.hatch] || 'none'}" stroke="${st.color}" stroke-width="${st.width}" data-role="${q.role}"/>`);
      });
      g.polys.forEach((q) => { const st = styleOf(q.subLayer); layers[bucketOf(q.subLayer)].push(`<polygon points="${pts(q.pts, fx, fz)}" fill="${FILL[q.hatch] || 'none'}" stroke="${st.color}" stroke-width="${st.width}" data-role="${q.role}"/>`); });
      g.lines.forEach((q) => { const st = styleOf(q.subLayer); layers[bucketOf(q.subLayer)].push(`<polyline points="${pts(q.pts, fx, fz)}" fill="none" stroke="${st.color}" stroke-width="${st.width}"${q.dash ? ` stroke-dasharray="${q.dash}"` : ''} data-role="${q.role}"/>`); });
      // 머리 2200 눈금
      layers.Guides.push(`<line x1="${fx(g.y[1]) + 2}" y1="${fz(mod.head)}" x2="${fx(g.y[1]) + 8}" y2="${fz(mod.head)}" stroke="${stDim.color}" stroke-width="${stDim.width}"/>`);
    }

    // -----------------------------------------------------------------
    // ROW 4: TECHNICAL MINI CAPTION (EN / KO / EN(KO))
    // -----------------------------------------------------------------
    const capY = rowY.capTop;
    layers.Text.push(`<text x="${colX + 8}" y="${capY + 13}" font-size="8.5" font-weight="700" fill="#1d4ed8" class="mono">${mod.slot} · ${mod.code}</text>`);
    layers.Text.push(`<text x="${colX + 8}" y="${capY + 28}" font-size="9.5" font-weight="700" fill="#0f172a">${txt(mod.name, lang).slice(0, Math.floor(colW / 6.2))}</text>`);
    const dimLine = mod.type === 'WIN-SKY'
      ? `W×D ${mod.W}×${mod.D || mod.W}mm · Roof 450mm`
      : `W×H ${mod.W}×${mod.H}mm · Sill ${mod.sill || 0} / Head ${mod.head || 2200}`;
    layers.Text.push(`<text x="${colX + 8}" y="${capY + 42}" font-size="8" fill="#334155" class="mono">${dimLine}</text>`);
    layers.Text.push(`<text x="${colX + 8}" y="${capY + 55}" font-size="7.8" fill="#64748b">${txt(mod.note, lang).slice(0, Math.floor(colW / 5.4))}</text>`);

    // Bottom badge row: Themes + Daylight + Auto Count!
    const themeTag = (mod.themes || []).join('·');
    /* B9: '채광' = 계산 결과 (유리 A_glass → 바닥 ≤ 10 × A_glass까지, 피난방화규칙 17조 ①) */
    const dlTag = mod.aGlass > 0
      ? (lang === 'ko' ? `채광 바닥 ≤ ${Math.round(mod.aGlass * 100) / 10}㎡` : `Daylight ≤ ${Math.round(mod.aGlass * 100) / 10}㎡ floor`)
      : mod.daylight ? (lang === 'ko' ? '채광 O' : 'Daylight ✓') : (lang === 'ko' ? '비채광' : 'Opaque');
    layers.Text.push(`<text x="${colX + 8}" y="${capY + 70}" font-size="8" fill="${mod.daylight ? '#15803d' : '#64748b'}" class="mono">${themeTag} │ ${dlTag}</text>`);
    if (typeof mod.count === 'number') {
      layers.Text.push(`<text x="${colX + colW - 8}" y="${capY + 70}" font-size="9.5" font-weight="700" text-anchor="end" fill="#0f172a" class="mono">× ${mod.count} ea</text>`);
    }
  }

  /**
   * Main SVG generator: returns { svg, modules, stats, pages }
   */
  function generateScheduleSVG(options) {
    const opts = Object.assign({
      mode: 'project', // 'project' | 'catalog'
      expandOriel: false,
      lang: 'both', // 'en' | 'ko' | 'both'
      proposedColors: false,
      instances: null,
      projectTitle: { en: 'Hupyeong-dong 904 Housing Block — Fenestration & Facade Module Schedule', ko: '춘천 후평동 904 주거동 — 창호 · 파사드 모듈 일람표' }
    }, options || {});

    const modules = opts.mode === 'project'
      ? aggregateProjectInstances(opts.instances)
      : (opts.expandOriel ? buildOrielExpandedCatalog() : MASTER_MODULES.map((m) => Object.assign({}, m)));

    // Compute proportional column widths at 1:50 scale (wider for U_BALC / U_LOG!)
    const padX = 28;
    const rowLabelW = 54;
    const availW = A3_W - padX * 2 - rowLabelW;
    const colWidths = modules.map((m) => Math.max(210, Math.round(m.W * PX_PER_MM + 92)));

    // Pack into 2 horizontal bands on A3 Landscape (or auto-wrap bands if > 2 rows)
    const bands = [];
    let cur = [], curW = 0;
    for (let i = 0; i < modules.length; i++) {
      if (cur.length > 0 && curW + colWidths[i] > availW) {
        bands.push(cur);
        cur = [];
        curW = 0;
      }
      cur.push({ mod: modules[i], w: colWidths[i] });
      curW += colWidths[i];
    }
    if (cur.length > 0) bands.push(cur);

    /* W15-3 B6 (D-696): ELV · SEC 다른 칸, SEC 칸 ≥ 3320 × 1/50 = 66.4mm (4 단위 = 1mm) — 1:20 쪽 나누기는 W15-5 */
    const ROW = { iso: 118, plan: 98, elv: 300, sec: 300, spec: 80 };
    const bandH = ROW.iso + ROW.plan + ROW.elv + ROW.sec + ROW.spec;
    const headerH = 68;
    const footerH = 44;
    const totalH = Math.max(A3_H, headerH + bands.length * (bandH + 14) + footerH + 16);

    const layers = { Guides: [], Hatch: [], Solid: [], Frames: [], Doors: [], Blind: [], Swing: [], Glass: [], Text: [] };

    // Sheet outer border & title bar
    layers.Guides.push(`<rect x="14" y="14" width="${A3_W - 28}" height="${totalH - 28}" fill="#ffffff" stroke="#0f172a" stroke-width="1.2"/>`);
    layers.Guides.push(`<rect x="14" y="14" width="${A3_W - 28}" height="${headerH - 14}" fill="#f8fafc" stroke="#0f172a" stroke-width="0.9"/>`);

    const totalQty = modules.reduce((acc, m) => acc + (m.count || 0), 0);
    const dlCount = modules.filter((m) => m.daylight).length;
    const modeLabel = opts.mode === 'project'
      ? txt({ en: `PROJECT AUTO-COUNT (${totalQty} EA)`, ko: `프로젝트 자동 집계 (${totalQty}개소)` }, opts.lang)
      : txt({ en: `MASTER CATALOG (${modules.length} TYPES)`, ko: `전체 마스터 카탈로그 (${modules.length}종)` }, opts.lang);

    layers.Text.push(`<text x="28" y="38" font-size="14" font-weight="700" fill="#0f172a">${txt(opts.projectTitle, opts.lang)}</text>`);
    layers.Text.push(`<text x="28" y="57" font-size="9.5" fill="#475569" class="mono">N14 TECHNICAL SCHEDULE · ${modeLabel} · DAYLIGHT MODULES ${dlCount}/${modules.length} · ${opts.proposedColors ? 'PROPOSED MATERIAL TINT' : 'MONO ARCHITECTURAL LINEWORK'}</text>`);

    // 1:50 Graphic Scale Bar (1000mm = 80px)
    const sbX = A3_W - 220;
    layers.Solid.push(`<rect x="${sbX}" y="30" width="80" height="6" fill="#0f172a" stroke="#0f172a" stroke-width="0.6"/>`);
    layers.Solid.push(`<rect x="${sbX + 80}" y="30" width="80" height="6" fill="#ffffff" stroke="#0f172a" stroke-width="0.6"/>`);
    layers.Text.push(`<text x="${sbX}" y="26" font-size="8.5" font-weight="700" fill="#0f172a" class="mono">SCALE 1:50 (A3 LANDSCAPE)</text>`);
    layers.Text.push(`<text x="${sbX}" y="47" font-size="8" fill="#475569" class="mono">0</text>`);
    layers.Text.push(`<text x="${sbX + 80}" y="47" font-size="8" text-anchor="middle" fill="#475569" class="mono">1m</text>`);
    layers.Text.push(`<text x="${sbX + 160}" y="47" font-size="8" text-anchor="end" fill="#475569" class="mono">2m</text>`);

    // Render each band
    bands.forEach((row, bi) => {
      const top = headerH + 10 + bi * (bandH + 14);
      const yE = top + ROW.iso + ROW.plan, yS = yE + ROW.elv, yC = yS + ROW.sec;
      const rowY = {
        top,
        totalH: bandH,
        isoMid: top + 64,
        planMid: top + 168,
        elvTop: yE, elvFFL: yE + 20 + 3000 * PX_PER_MM,
        secTop: yS, secFFL: yS + 14 + 3000 * PX_PER_MM,
        capTop: yC
      };

      // Left row header strip (ISO / PLAN / ELEV+SEC / INFO)
      const lx = padX;
      layers.Guides.push(`<rect x="${lx}" y="${top}" width="${rowLabelW}" height="${bandH}" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.8"/>`);
      const rLabels = [
        { y: rowY.isoMid, t: '01 ISO' },
        { y: rowY.planMid, t: '02 PLAN' },
        { y: yE + ROW.elv / 2, t: '03 ELV' },
        { y: yS + ROW.sec / 2, t: '04 SEC' },
        { y: rowY.capTop + 38, t: '05 SPEC' }
      ];
      rLabels.forEach((rl) => {
        layers.Text.push(`<text x="${lx + rowLabelW / 2}" y="${rl.y}" font-size="8.5" font-weight="700" text-anchor="middle" fill="#334155" class="mono">${rl.t}</text>`);
      });

      // Row divider horizontal guides
      [top + ROW.iso, yE, yS, yC].forEach((gy) => {
        layers.Guides.push(`<line x1="${lx}" y1="${gy}" x2="${A3_W - padX}" y2="${gy}" stroke="#e2e8f0" stroke-width="0.7" stroke-dasharray="3,2"/>`);
      });

      // Distribute remaining band width proportionally so columns fill neatly
      const sumW = row.reduce((s, r) => s + r.w, 0);
      const extraPer = row.length > 0 ? Math.min(24, (availW - sumW) / row.length) : 0;
      let cursorX = lx + rowLabelW;
      for (const item of row) {
        const w = Math.round(item.w + extraPer);
        renderModuleColumn(layers, item.mod, cursorX, w, rowY, opts);
        cursorX += w;
      }
    });

    // Bottom 1-Line System Rule Legend
    const fy = totalH - footerH + 6;
    layers.Guides.push(`<line x1="24" y1="${fy - 10}" x2="${A3_W - 24}" y2="${fy - 10}" stroke="#0f172a" stroke-width="0.8"/>`);
    const legendTxt = opts.lang === 'ko'
      ? '시스템 규칙: 600/900mm 모듈 잠금 │ 분할비 1 · 2/3+1/3 · 1/2+1/2 │ 창 상단 head = 2,200mm 통일 │ 주채광 베이 채광면적 ≥ 바닥/10 하드 보장 │ U_ORIEL 최대 6종 양자화 │ Fine-Line 0.35–0.05mm SSOT'
      : 'SYSTEM RULES: 600/900mm Module Lock │ Splits 1 · 2/3+1/3 · 1/2+1/2 │ Unified Head = 2,200mm │ Daylight ≥ Floor/10 Hard Gate │ U_ORIEL Quantized ≤6 Types │ Fine-Line 0.35–0.05mm SSOT';
    layers.Text.push(`<text x="28" y="${fy + 8}" font-size="8.8" font-weight="600" fill="#1e293b" class="mono">${legendTxt}</text>`);
    layers.Text.push(`<text x="${A3_W - 28}" y="${fy + 8}" font-size="8.5" text-anchor="end" fill="#64748b" class="mono">ai-draft (neon) · N14</text>`);

    const svg = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${A3_W} ${totalH}" width="${A3_W}" height="${totalH}">`,
      `<style>text{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI","Noto Sans KR",sans-serif}.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}</style>`,
      `<g id="layer-guides">${layers.Guides.join('')}</g>`,
      `<g id="layer-hatch">${layers.Hatch.join('')}</g>`,
      `<g id="layer-solid">${layers.Solid.join('')}</g>`,
      `<g id="layer-frames">${layers.Frames.join('')}</g>`,
      `<g id="layer-doors">${layers.Doors.join('')}</g>`,
      `<g id="layer-blind">${layers.Blind.join('')}</g>`,
      `<g id="layer-swing">${layers.Swing.join('')}</g>`,
      `<g id="layer-glass">${layers.Glass.join('')}</g>`,
      `<g id="layer-text">${layers.Text.join('')}</g>`,
      `</svg>`
    ].join('\n');

    return {
      svg,
      modules,
      stats: {
        moduleTypes: modules.length,
        totalInstances: totalQty,
        daylightTypes: dlCount,
        bandCount: bands.length,
        rowsPx: ROW,
        secCellMm: ROW.sec / 4,
        elvCellMm: ROW.elv / 4,
        scale: '1:50',
        paper: 'A3 Landscape'
      }
    };
  }

  return {
    A3_W,
    A3_H,
    PX_PER_MM,
    MASTER_MODULES,
    SAMPLE_PROJECT_INSTANCES,
    calcOrielMetrics,
    aggregateProjectInstances,
    buildOrielExpandedCatalog,
    generateScheduleSVG
  };
});
