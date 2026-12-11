/**
 * detail-gen.js — ③ 디테일 모드 엔진 (1:50 · 1:5 상세도 + Red/Yellow 선 + 춘천 U/g-value + 코어 1:50)
 * 소유권: Gemini (tools/core-planner/portfolio/detail-gen.js)
 * 계약: SPEC-MODES.md §2-3 · §3 (mine 2026-12-09 확정)
 * 의존성 0 순수 JS (Node CommonJS + 브라우저 window.UHP_DETAIL 공용)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UHP_DETAIL = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------------- 1. SSOT 상수 & 재료 사전 (SPEC-MODES §3) ---------------- */
  const CHUNCHEON_LIMIT = {
    regionKo: '강원 춘천 (중부1지역)',
    wall: null,   // W15-5a K5 (D-687): 자기 상수 0.15 지움 — 기준값 원문 미확인
    roof: null,   // W15-5a K5: 자기 상수 0.12 지움 — 기준값 원문 미확인
    window: 0.90  // W/m²K (공동주택 외기 직접 창호)
  };
  /* W15-5a K5 (D-687): 벽 · 지붕 겹 · 창 높이 = E0 DB (본체 w15facade.js RES · FAC_SSOT, 표 ① · FFL · W15-R R2). 본체 없이 따로 열면 같은 값의 대체값 */
  function dbVals() {
    const R = typeof RES !== 'undefined' ? RES : null, F = typeof FAC_SSOT !== 'undefined' ? FAC_SSOT : null;
    const wl = R && R.ASM && R.ASM.wall, pf = wl && wl.find((l) => l.id === 'pf'), rp = R && R.ASM && R.ASM.roof && R.ASM.roof.pitched;
    const rIns = rp ? Math.max(...rp.filter((l) => l[0] === 'insul').map((l) => l[1])) : 150, WP = R && R.DEF && R.DEF.win && R.DEF.win.P;
    return { live: !!R, wallInsulMm: pf ? pf.t : 210, roofInsulMm: rIns, wallT: (R && R.ASM.wallT) || 455, roofT: rp ? rp.reduce((a, l) => a + l[1], 0) : 450,
      Uwall: (F && F.t1 && F.t1.Uc) || 0.147, Uset: R && R.SET ? ['T1', 'T2', 'T5', 'T6'].map((k) => k + ' ' + R.SET[k].U).join(' · ') : '', sill: (WP && WP.sill) || 900, head: (WP && WP.head) || 2200, ref: 'FFL' };
  }

  const INSUL_MATS = {
    pf:  { id: 'pf',  nameKo: '고성능 PF보드 (페놀폼, KS)', nameEn: 'Phenolic Foam (PF)', lambda: 0.019 },
    xps: { id: 'xps', nameKo: '압출법 보온판 (특호)',   nameEn: 'XPS Rigid Board',    lambda: 0.027 },
    eps: { id: 'eps', nameKo: '비드법 2종 1호 (가등급)', nameEn: 'EPS Type-2',         lambda: 0.031 },
    mw:  { id: 'mw',  nameKo: '준불연 미네랄울',        nameEn: 'Mineral Wool',       lambda: 0.034 }
  };

  const THEME_PRESETS = {
    T2_BOX_BAFFLE: {
      id: 'T2_BOX_BAFFLE',
      nameKo: 'T2 슬레이트 + U_WIN(200mm 박스창) & U_BAFFLE 차양 (기본)',
      extFinishKo: '천연 슬레이트 건식 패널 (20mm)',
      battenKo: '알루미늄 하지 + 통기중공 (30mm)',
      boxOutMm: 200,
      hasBaffle: true,
      orielDeg: 0,
      finishColor: '#4A5056',
      accentColor: '#B68A5A',
      shgcFactor: 0.42, // U_BAFFLE 외부 수직 루버 차양계수
      shadingNoteKo: 'U_BAFFLE 외부 수직 루버(40×60 @150) + 200mm 박스창 차양'
    },
    T1_SLATE_OAK: {
      id: 'T1_SLATE_OAK',
      nameKo: 'T1 슬레이트 + 깊은 오크 리빌(250mm)',
      extFinishKo: '천연 슬레이트 단일 외피 (20mm)',
      battenKo: '방부목 각재 + 통기중공 (30mm)',
      boxOutMm: 0,
      hasBaffle: false,
      orielDeg: 0,
      finishColor: '#545B61',
      accentColor: '#C29563',
      shgcFactor: 0.74,
      shadingNoteKo: '250mm 깊은 오크 리빌 자체 음영'
    },
    T2_ORIEL_30: {
      id: 'T2_ORIEL_30',
      nameKo: 'T2 슬레이트 + U_ORIEL 사선 조망창(30°)',
      extFinishKo: '천연 슬레이트 건식 패널 (20mm)',
      battenKo: '알루미늄 하지 + 통기중공 (30mm)',
      boxOutMm: 300,
      hasBaffle: false,
      orielDeg: 30,
      finishColor: '#3E444A',
      accentColor: '#A67C52',
      shgcFactor: 0.55,
      shadingNoteKo: 'U_ORIEL 30° 사선 측창 (직사일사 회피 + 간접 채광)'
    },
    T3_BRICK: {
      id: 'T3_BRICK',
      nameKo: 'T3 적벽돌 모놀리스 + 펀치창',
      extFinishKo: '적벽돌 치장쌓기 (90→표기 20mm 치환)',
      battenKo: '통기중공 + 스테인리스 긴결철물 (30mm)',
      boxOutMm: 0,
      hasBaffle: false,
      orielDeg: 0,
      finishColor: '#9B523E',
      accentColor: '#8C6239',
      shgcFactor: 0.78,
      shadingNoteKo: '180mm 벽돌 리빌 음영 + 내부 전동 블라인드'
    }
  };

  /* ---------------- 2. 열성능 계산기 (U-value · g-value, ISO 6946 정식) ---------------- */
  function calcThermal(opts) {
    const o = Object.assign({
      preset: 'T2_BOX_BAFFLE',
      wallInsulMat: 'pf',
      wallInsulMm: dbVals().wallInsulMm,   // K5: E0 DB 표 ① (PF 210)
      roofInsulMat: 'pf',
      roofInsulMm: dbVals().roofInsulMm,   // K5: E0 DB RES.ASM.roof.pitched (W15-R R2)
      winUw: 0.78,          // 삼중 로이 아르곤 43mm + 목재-알루미늄 단열프레임
      winG0: 0.52           // 유리 기본 SHGC
    }, opts || {});

    const preset = THEME_PRESETS[o.preset] || THEME_PRESETS.T2_BOX_BAFFLE;
    const wMat = INSUL_MATS[o.wallInsulMat] || INSUL_MATS.pf;
    const rMat = INSUL_MATS[o.roofInsulMat] || INSUL_MATS.pf;
    const wallVentMm = Math.max(30, 220 - o.wallInsulMm); // 외벽 390mm SSOT 유지 (160PF→60, 190→30)
    const roofVentMm = Math.max(30, 195 - o.roofInsulMm); // 지붕 450mm SSOT 유지 (160PF→35, 150→45)

    // 외벽 (KS / ISO 6946 강통기 외피 기준: 통기중공층 및 외피 R 제외, 외단열 표면에서 Rse=0.043)
    const wallLayers = [
      { nameKo: '실내 표면열전달저항 (Rsi)', mm: 0,   lambda: null, R: 0.110 },
      { nameKo: '내부 마감 (석고보드+도장)', mm: 15,  lambda: 0.18, R: 0.015 / 0.18 },
      { nameKo: '철근콘크리트 구조벽 (RC)',  mm: 150, lambda: 1.60, R: 0.150 / 1.60 },
      { nameKo: '외단열재 — ' + wMat.nameKo, mm: o.wallInsulMm, lambda: wMat.lambda, R: (o.wallInsulMm / 1000) / wMat.lambda },
      { nameKo: '통기중공층 + 알루미늄 하지 (ISO 6946 R 제외)', mm: wallVentMm, lambda: null, R: 0, excluded: true },
      { nameKo: preset.extFinishKo + ' (통기 외피 R 제외)',     mm: 20,         lambda: null, R: 0, excluded: true },
      { nameKo: '실외 표면열전달저항 (Rse, 외단열면)',          mm: 0,          lambda: null, R: 0.043 }
    ];
    const wallR = wallLayers.reduce((s, l) => s + l.R, 0);
    const wallU = 1 / wallR;
    const wallThick = 150 + o.wallInsulMm + wallVentMm + 20;

    // 경사지붕 (Rsi=0.086, Rse=0.043, ROOF_ASM 450mm — 통기 외피 R 제외 정식 계산)
    const roofLayers = [
      { nameKo: '실내 표면열전달저항 (Rsi)', mm: 0,   lambda: null, R: 0.086 },
      { nameKo: '내부 마감 (석고보드 2P)',   mm: 20,  lambda: 0.18, R: 0.020 / 0.18 },
      { nameKo: '경사 RC 구조 슬래브',       mm: 200, lambda: 1.60, R: 0.200 / 1.60 },
      { nameKo: '방습층 (PE 필름/시트)',     mm: 5,   lambda: 0.30, R: 0.005 / 0.30 },
      { nameKo: '외단열재 — ' + rMat.nameKo, mm: o.roofInsulMm, lambda: rMat.lambda, R: (o.roofInsulMm / 1000) / rMat.lambda },
      { nameKo: '방수투습시트 + 통기중공층 (ISO 6946 R 제외)', mm: roofVentMm, lambda: null, R: 0, excluded: true },
      { nameKo: '슬레이트 지붕 외피 (통기 외피 R 제외)',       mm: 30,         lambda: null, R: 0, excluded: true },
      { nameKo: '실외 표면열전달저항 (Rse, 외단열면)',         mm: 0,          lambda: null, R: 0.043 }
    ];
    const roofR = roofLayers.reduce((s, l) => s + l.R, 0);
    const roofU = 1 / roofR;
    const roofThick = 20 + 200 + 5 + o.roofInsulMm + roofVentMm + 30;

    // 창호 & g-value (SHGC)
    const gBare = o.winG0;
    const gEff = +(gBare * preset.shgcFactor).toFixed(3);
    const gTable = [
      { caseKo: '삼중 로이유리 기본 (차양 없음)',          fc: 1.00, g: +gBare.toFixed(2), reductionPct: 0 },
      { caseKo: 'U_WIN 200mm 돌출 박스창 자체 음영',       fc: 0.78, g: +(gBare * 0.78).toFixed(2), reductionPct: 22 },
      { caseKo: 'U_ORIEL 30° 사선 조망창',                 fc: 0.55, g: +(gBare * 0.55).toFixed(2), reductionPct: 45 },
      { caseKo: 'U_BAFFLE 외부 수직 루버 (40×60 @150)',    fc: 0.42, g: +(gBare * 0.42).toFixed(2), reductionPct: 58 },
      { caseKo: 'WIN-SKY 천창 + 내부 전동 블라인드',       fc: 0.50, g: +(0.48 * 0.50).toFixed(2),  reductionPct: 50 }
    ];

    return {
      region: CHUNCHEON_LIMIT.regionKo,
      preset,
      wall: {
        layers: wallLayers,
        totalR: +wallR.toFixed(3),
        U: +wallU.toFixed(3),
        limit: CHUNCHEON_LIMIT.wall,
        pass: CHUNCHEON_LIMIT.wall == null ? null : wallU <= CHUNCHEON_LIMIT.wall,
        thickMm: wallThick,
        ventMm: wallVentMm
      },
      roof: {
        layers: roofLayers,
        totalR: +roofR.toFixed(3),
        U: +roofU.toFixed(3),
        limit: CHUNCHEON_LIMIT.roof,
        pass: CHUNCHEON_LIMIT.roof == null ? null : roofU <= CHUNCHEON_LIMIT.roof,
        thickMm: roofThick
      },
      window: {
        specKo: '삼중 로이유리 43mm (6LE+12Ar+6+12Ar+6LE) · 목재-알루미늄 단열프레임',
        Uw: o.winUw,
        limit: CHUNCHEON_LIMIT.window,
        pass: o.winUw <= CHUNCHEON_LIMIT.window,
        gBare,
        gEff,
        shgcFactor: preset.shgcFactor,
        shadingNoteKo: preset.shadingNoteKo,
        gTable
      }
    };
  }

  /* ---------------- 3. 공통 벡터(SVG + DXF) 드로잉 추상화 (lineweights.json 6단계 SSOT) ---------------- */
  const LAYERS = {
    'A-DET-STRUCT':      { color: '#0f172a', aci: 7, lw: 0.35, dxfLw: 35, dash: '' },       // L1_CUT_HEAVY
    'A-DET-FIN':         { color: '#0f172a', aci: 7, lw: 0.25, dxfLw: 25, dash: '' },       // L2_WALL_EARTH
    'A-DET-FRAME':       { color: '#1e293b', aci: 7, lw: 0.18, dxfLw: 18, dash: '' },       // L3_CUT_MEDIUM
    'A-DET-INSUL':       { color: '#334155', aci: 8, lw: 0.13, dxfLw: 13, dash: '' },       // L4_ELEV_NEAR
    'A-DET-ANNO':        { color: '#0f172a', aci: 7, lw: 0.13, dxfLw: 13, dash: '' },       // L4_ELEV_NEAR
    'A-DET-DIM':         { color: '#64748b', aci: 8, lw: 0.09, dxfLw: 9,  dash: '' },       // L5_DETAIL_GUIDE
    'A-DET-CALLOUT':     { color: '#2563eb', aci: 5, lw: 0.09, dxfLw: 9,  dash: '4,2.5' },  // L5_DETAIL_GUIDE
    'A-DET-GLASS':       { color: '#1e6e8c', aci: 4, lw: 0.05, dxfLw: 5,  dash: '' },       // L6_FINE_GLASS_HATCH
    'A-DET-HATCH':       { color: '#64748b', aci: 9, lw: 0.05, dxfLw: 5,  dash: '' },       // L6_FINE_GLASS_HATCH
    'RED_WATERPROOF':    { color: '#dc2626', aci: 1, lw: 0.35, dxfLw: 35, dash: '' },       // L1 강조
    'YELLOW_INSULATION': { color: '#eab308', aci: 2, lw: 0.35, dxfLw: 35, dash: '' }        // L1 강조
  };

  function createCanvas2D() {
    const items = []; // {kind:'line'|'poly'|'rect'|'text'|'circle', layer, ...}
    return {
      items,
      line(layer, x1, y1, x2, y2, opt) {
        items.push(Object.assign({ kind: 'line', layer, x1, y1, x2, y2 }, opt || {}));
      },
      rect(layer, x, y, w, h, opt) {
        items.push(Object.assign({ kind: 'rect', layer, x, y, w, h }, opt || {}));
      },
      poly(layer, pts, closed, opt) {
        items.push(Object.assign({ kind: 'poly', layer, pts, closed: !!closed }, opt || {}));
      },
      text(layer, x, y, str, sizeMm, opt) {
        items.push(Object.assign({ kind: 'text', layer, x, y, str: String(str), size: sizeMm || 40 }, opt || {}));
      },
      circle(layer, cx, cy, r, opt) {
        items.push(Object.assign({ kind: 'circle', layer, cx, cy, r }, opt || {}));
      },
      // 사선 45° RC 해치
      rcHatch(x, y, w, h, step) {
        const s = step || 35;
        for (let d = -h; d < w + h; d += s) {
          let x1 = x + d, y1 = y, x2 = x + d - h, y2 = y + h;
          // 간단 클리핑
          if (x1 > x + w) { y1 += (x1 - (x + w)); x1 = x + w; }
          if (x2 < x)     { y2 -= (x - x2);       x2 = x; }
          if (x1 >= x && x2 <= x + w && y1 <= y + h && y2 >= y) {
            this.line('A-DET-HATCH', x1, y1, x2, y2);
          }
        }
      },
      // 단열재 지그재그 해치 (수직 띠)
      insulZigzagV(x, y, w, h, pitch) {
        const p = pitch || 40;
        const pts = [];
        let flip = false;
        for (let cy = y; cy <= y + h; cy += p / 2) {
          pts.push([flip ? x + w - 4 : x + 4, Math.min(cy, y + h)]);
          flip = !flip;
        }
        if (pts.length > 1) this.poly('A-DET-INSUL', pts, false);
      },
      // 단열재 지그재그 해치 (수평 띠)
      insulZigzagH(x, y, w, h, pitch) {
        const p = pitch || 40;
        const pts = [];
        let flip = false;
        for (let cx = x; cx <= x + w; cx += p / 2) {
          pts.push([Math.min(cx, x + w), flip ? y + h - 4 : y + 4]);
          flip = !flip;
        }
        if (pts.length > 1) this.poly('A-DET-INSUL', pts, false);
      },
      // 치수선 (수직)
      dimV(x, y1, y2, label, textSize) {
        const ts = textSize || 28;
        this.line('A-DET-DIM', x, y1, x, y2);
        this.line('A-DET-DIM', x - ts * 0.6, y1, x + ts * 0.6, y1);
        this.line('A-DET-DIM', x - ts * 0.6, y2, x + ts * 0.6, y2);
        this.text('A-DET-DIM', x - ts * 0.5, (y1 + y2) / 2, label, ts, { anchor: 'end' });
      },
      // 치수선 (수평)
      dimH(x1, x2, y, label, textSize) {
        const ts = textSize || 28;
        this.line('A-DET-DIM', x1, y, x2, y);
        this.line('A-DET-DIM', x1, y - ts * 0.6, x1, y + ts * 0.6);
        this.line('A-DET-DIM', x2, y - ts * 0.6, x2, y + ts * 0.6);
        this.text('A-DET-DIM', (x1 + x2) / 2, y + ts * 0.7, label, ts, { anchor: 'middle' });
      },
      // 지시선 + 콜아웃 텍스트
      callout(x0, y0, x1, y1, label, textSize) {
        const ts = textSize || 24;
        const dx = x1 >= x0 ? ts * 1.4 : -ts * 1.4;
        this.circle('A-DET-ANNO', x0, y0, ts * 0.22, { fill: '#111111' });
        this.poly('A-DET-ANNO', [[x0, y0], [x1, y1], [x1 + dx, y1]], false);
        this.text('A-DET-ANNO', x1 + dx + (dx > 0 ? ts * 0.3 : -ts * 0.3), y1 + ts * 0.25, label, ts, {
          anchor: dx > 0 ? 'start' : 'end'
        });
      }
    };
  }

  function escXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* 캔버스(수학 좌표: Y 위쪽 양수, mm) → SVG 문자열 */
  function toSVG(c2d, bbox, opt) {
    const o = Object.assign({ widthPx: 920, heightPx: 660, showRed: true, showYellow: true, showAnno: true, title: '', scaleLabel: '' }, opt || {});
    const pad = bbox.pad || 120;
    const minX = bbox.minX - pad, maxX = bbox.maxX + pad;
    const minY = bbox.minY - pad, maxY = bbox.maxY + pad;
    const vw = maxX - minX, vh = maxY - minY;
    const tx = (x) => (x - minX).toFixed(1);
    const ty = (y) => (maxY - y).toFixed(1); // Y-up → SVG Y-down
    const lwScale = Math.max(vw, vh) / 900;  // 화면에서 선 굵기가 깔끔하게 보이도록 보정

    const groups = {};
    Object.keys(LAYERS).forEach((k) => { groups[k] = []; });

    c2d.items.forEach((it) => {
      if (it.layer === 'RED_WATERPROOF' && !o.showRed) return;
      if (it.layer === 'YELLOW_INSULATION' && !o.showYellow) return;
      if ((it.layer === 'A-DET-ANNO' || it.layer === 'A-DET-DIM') && !o.showAnno) return;

      const st = LAYERS[it.layer] || LAYERS['A-DET-FIN'];
      const sw = ((it.lw || st.lw) * lwScale * 2.1).toFixed(2);
      const dash = it.dash || st.dash;
      const dashAttr = dash ? ` stroke-dasharray="${dash}"` : '';
      const stroke = it.stroke || st.color;
      const fill = it.fill || 'none';
      const fillOp = it.fillOpacity !== undefined ? ` fill-opacity="${it.fillOpacity}"` : '';
      const arr = groups[it.layer] || (groups[it.layer] = []);

      if (it.kind === 'line') {
        arr.push(`<line x1="${tx(it.x1)}" y1="${ty(it.y1)}" x2="${tx(it.x2)}" y2="${ty(it.y2)}" stroke="${stroke}" stroke-width="${sw}"${dashAttr} stroke-linecap="round"/>`);
      } else if (it.kind === 'rect') {
        arr.push(`<rect x="${tx(it.x)}" y="${ty(it.y + it.h)}" width="${it.w.toFixed(1)}" height="${it.h.toFixed(1)}" fill="${fill}"${fillOp} stroke="${stroke}" stroke-width="${sw}"${dashAttr}/>`);
      } else if (it.kind === 'poly') {
        const pts = it.pts.map((p) => `${tx(p[0])},${ty(p[1])}`).join(' ');
        const tag = it.closed ? 'polygon' : 'polyline';
        arr.push(`<${tag} points="${pts}" fill="${fill}"${fillOp} stroke="${stroke}" stroke-width="${sw}"${dashAttr} stroke-linejoin="round" stroke-linecap="round"/>`);
      } else if (it.kind === 'circle') {
        arr.push(`<circle cx="${tx(it.cx)}" cy="${ty(it.cy)}" r="${it.r.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
      } else if (it.kind === 'text') {
        const anchor = it.anchor || 'start';
        const weight = it.bold ? ' font-weight="700"' : '';
        arr.push(`<text x="${tx(it.x)}" y="${ty(it.y)}" font-size="${it.size.toFixed(1)}" font-family="ui-sans-serif, -apple-system, 'Noto Sans KR', sans-serif" fill="${stroke}" text-anchor="${anchor}"${weight}>${escXml(it.str)}</text>`);
      }
    });

    const body = Object.keys(groups)
      .filter((k) => groups[k].length > 0)
      .map((k) => `  <g id="${k}">\n    ${groups[k].join('\n    ')}\n  </g>`)
      .join('\n');

    const titleY = (vh * 0.045).toFixed(1);
    const titleFs = (vh * 0.026).toFixed(1);
    const subFs = (vh * 0.017).toFixed(1);
    const header = o.title ? `  <g id="A-TITLEBLOCK">\n    <text x="${(vw * 0.025).toFixed(1)}" y="${titleY}" font-size="${titleFs}" font-weight="700" font-family="ui-sans-serif, 'Noto Sans KR', sans-serif" fill="#111">${escXml(o.title)}</text>\n    <text x="${(vw * 0.975).toFixed(1)}" y="${titleY}" font-size="${subFs}" font-family="ui-monospace, monospace" fill="#555" text-anchor="end">${escXml(o.scaleLabel)}</text>\n  </g>\n` : '';

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw.toFixed(1)} ${vh.toFixed(1)}" width="${o.widthPx}" height="${o.heightPx}" style="background:#ffffff;display:block;max-width:100%;height:auto;">\n${header}${body}\n</svg>`;
  }

  /* 캔버스(mm) → AutoCAD R2013 호환 DXF 문자열 (레이어 분리) */
  function toDXF(c2d, opt) {
    const o = Object.assign({ showRed: true, showYellow: true, showAnno: true }, opt || {});
    const out = [];
    const p = (c, v) => { out.push(String(c), String(v)); };

    p(0, 'SECTION'); p(2, 'HEADER');
    p(9, '$INSUNITS'); p(70, 4); // mm
    p(0, 'ENDSEC');

    // LAYER TABLE
    p(0, 'SECTION'); p(2, 'TABLES');
    p(0, 'TABLE'); p(2, 'LAYER'); p(70, Object.keys(LAYERS).length);
    Object.keys(LAYERS).forEach((name) => {
      const st = LAYERS[name];
      p(0, 'LAYER'); p(2, name); p(70, 0); p(62, st.aci); p(6, st.dash ? 'DASHED' : 'CONTINUOUS'); p(370, st.dxfLw);
    });
    p(0, 'ENDTAB');
    p(0, 'ENDSEC');

    // ENTITIES
    p(0, 'SECTION'); p(2, 'ENTITIES');
    c2d.items.forEach((it) => {
      if (it.layer === 'RED_WATERPROOF' && !o.showRed) return;
      if (it.layer === 'YELLOW_INSULATION' && !o.showYellow) return;
      if ((it.layer === 'A-DET-ANNO' || it.layer === 'A-DET-DIM') && !o.showAnno) return;

      if (it.kind === 'line') {
        p(0, 'LINE'); p(8, it.layer);
        p(10, it.x1.toFixed(2)); p(20, it.y1.toFixed(2)); p(30, 0);
        p(11, it.x2.toFixed(2)); p(21, it.y2.toFixed(2)); p(31, 0);
      } else if (it.kind === 'rect') {
        const pts = [[it.x, it.y], [it.x + it.w, it.y], [it.x + it.w, it.y + it.h], [it.x, it.y + it.h]];
        p(0, 'LWPOLYLINE'); p(8, it.layer); p(90, 4); p(70, 1);
        pts.forEach((pt) => { p(10, pt[0].toFixed(2)); p(20, pt[1].toFixed(2)); });
      } else if (it.kind === 'poly' && it.pts.length >= 2) {
        p(0, 'LWPOLYLINE'); p(8, it.layer); p(90, it.pts.length); p(70, it.closed ? 1 : 0);
        it.pts.forEach((pt) => { p(10, pt[0].toFixed(2)); p(20, pt[1].toFixed(2)); });
      } else if (it.kind === 'circle') {
        p(0, 'CIRCLE'); p(8, it.layer);
        p(10, it.cx.toFixed(2)); p(20, it.cy.toFixed(2)); p(30, 0); p(40, it.r.toFixed(2));
      } else if (it.kind === 'text') {
        p(0, 'TEXT'); p(8, it.layer);
        p(10, it.x.toFixed(2)); p(20, it.y.toFixed(2)); p(30, 0);
        p(40, (it.size * 0.8).toFixed(2)); p(1, it.str);
      }
    });
    p(0, 'ENDSEC');
    p(0, 'EOF');
    return out.join('\n');
  }

  /* ---------------- 4. 1:50 전체 & 1:5 핵심 3부위 상세도 생성기 ---------------- */
  function buildFacadeRoofDetail(opts) {
    const o = Object.assign({
      view: 'all_1_50', // 'all_1_50' | 'z1_eave' | 'z2_window' | 'z3_slab' | 'z4_skylight' | 'z5_terrace'
      preset: 'T2_BOX_BAFFLE',
      wallInsulMm: dbVals().wallInsulMm,
      roofInsulMm: dbVals().roofInsulMm,
      roofSlopeDeg: 22,
      floorH: 3000,
      balcOut: 1150
    }, opts || {});

    const preset = THEME_PRESETS[o.preset] || THEME_PRESETS.T2_BOX_BAFFLE;
    const c = createCanvas2D();

    // 좌표계 (실측 mm):
    // X = 0 : RC 외벽 바깥면 (안쪽 = 양수 +X, 바깥 = 음수 -X)
    // 외벽 구성 (총 390mm SSOT):
    //   x ∈ [0, 150] : RC 구조벽 150
    //   x ∈ [-insW, 0] : 외단열 (두께 = E0 DB PF, K5)
    //   x ∈ [-insW-ventW, -insW] : 알루미늄 하지 + 통기중공 (기본 60)
    //   x ∈ [-insW-ventW-20, -insW-ventW] : 슬레이트/벽돌 외피 20
    const rcW = 150;
    const insW = o.wallInsulMm;
    const ventW = Math.max(30, 220 - insW);
    const finW = 20;
    const extX = -(insW + ventW + finW); // -240 (총 390)
    const fh = o.floorH;                 // 3000
    const slabT = 210;                   // RC 슬래브 (w8.js DIM.resSlab)
    const flrT = 110;                    // 온돌 바닥 마감 (w8.js DIM.resFin)
    const ceilT = 150;                   // 천장 플레넘 (w8.js DIM.resCeil)

    // 기준층 SSL = y = 0 (FFL = +110), 최상층 SSL = y = fh (3000), 처마 RC 기준 상단 = y = 2*fh (6000)
    const y0 = 0;
    const y1 = fh;
    const yEaveRC = fh * 2;              // 6000
    const eaveStep = 100;                // 처마 끝 RC 100mm 다운 (선홈통 하부 PF ≥100mm 연속 확보)
    const slope = Math.tan((o.roofSlopeDeg * Math.PI) / 180);
    const roofSpan = 2600;               // 경사지붕 구간 끝 (x = 2600에서 테라스 보이드와 접합)
    const terSpan = 1200;                // 테라스 보이드 평지붕 구간 (x ∈ [2600, 3800])
    const roofY = (x) => yEaveRC + Math.max(0, x) * slope;

    // 1) 기준층 슬래브 (y = 0 아래 210) + 발코니/테라스 캔틸레버
    const balcOut = o.balcOut || 1150;
    c.rect('A-DET-STRUCT', 0, y0 - slabT, roofSpan, slabT, { fill: '#e5e7eb' });
    c.rcHatch(0, y0 - slabT, roofSpan, slabT, 45);
    // 열교차단재(Isokorb) 80mm 구간
    c.rect('A-DET-INSUL', -80, y0 - slabT, 80, slabT, { fill: '#fef9c3' });
    c.insulZigzagV(-80, y0 - slabT, 80, slabT, 35);
    // 발코니 슬래브 + 150mm 방수턱
    c.rect('A-DET-STRUCT', -balcOut, y0 - slabT, balcOut - 80, slabT, { fill: '#e5e7eb' });
    c.rcHatch(-balcOut, y0 - slabT, balcOut - 80, slabT, 45);
    c.rect('A-DET-STRUCT', -balcOut, y0, 120, 180, { fill: '#e5e7eb' }); // 외측 방수턱
    // 발코니 데크/페데스탈 (구배 + 우드데크)
    c.rect('A-DET-FIN', -balcOut + 120, y0 + 20, balcOut - 200, 55, { fill: '#d6b892', fillOpacity: 0.5 });
    // 발코니 난간 (H=1200, w8.js DIM.rail)
    c.line('A-DET-FRAME', -balcOut + 60, y0 + 180, -balcOut + 60, y0 + 1200);
    c.line('A-DET-FRAME', -balcOut + 40, y0 + 1200, -balcOut + 80, y0 + 1200);

    // 실내 온돌 마감 (110mm) + 하부 천장 (150mm)
    c.rect('A-DET-FIN', rcW, y0, roofSpan - rcW, flrT, { fill: '#f3f4f6' });
    c.rect('A-DET-FIN', rcW, y1 - slabT - ceilT, roofSpan - rcW, 20, { fill: '#ffffff' });

    // 2) 최상층 슬래브 (y = fh = 3000)
    c.rect('A-DET-STRUCT', 0, y1 - slabT, roofSpan, slabT, { fill: '#e5e7eb' });
    c.rcHatch(0, y1 - slabT, roofSpan, slabT, 45);
    c.rect('A-DET-FIN', rcW, y1, roofSpan - rcW, flrT, { fill: '#f3f4f6' });

    // 3) RC 외벽 스팬드럴 (w8.js SSOT: SSL 기준 sill=900, head=2200)
    const DBV = dbVals(), sill1 = y0 + DBV.sill, head1 = y0 + DBV.head;   // K5: 창대 · 머리 = E0 DB (FFL 기준)
    const sill2 = y1 + DBV.sill, head2 = y1 + DBV.head;
    // 기준층 하부/상부 RC
    c.rect('A-DET-STRUCT', 0, y0, rcW, sill1 - y0, { fill: '#e5e7eb' });
    c.rcHatch(0, y0, rcW, sill1 - y0, 40);
    c.rect('A-DET-STRUCT', 0, head1, rcW, y1 - slabT - head1, { fill: '#e5e7eb' });
    c.rcHatch(0, head1, rcW, y1 - slabT - head1, 40);
    // 최상층 하부/상부 RC (처마 끝 RC 100mm 다운 반영)
    c.rect('A-DET-STRUCT', 0, y1, rcW, sill2 - y1, { fill: '#e5e7eb' });
    c.rcHatch(0, y1, rcW, sill2 - y1, 40);
    c.rect('A-DET-STRUCT', 0, head2, rcW, (yEaveRC - 200 - eaveStep) - head2, { fill: '#e5e7eb' });
    c.rcHatch(0, head2, rcW, (yEaveRC - 200 - eaveStep) - head2, 40);

    // 4) 외벽 외단열(E0 DB PF, K5) + 통기/하지(60) + 슬레이트 외피(20) — 창 개구부 제외 구간
    const wallSpans = [
      [y0 - slabT, sill1],
      [head1, sill2],
      [head2, yEaveRC + 40]
    ];
    wallSpans.forEach(([ya, yb]) => {
      c.rect('A-DET-INSUL', -insW, ya, insW, yb - ya, { fill: '#fefce8' });
      c.insulZigzagV(-insW, ya, insW, yb - ya, 50);
      c.rect('A-DET-HATCH', -insW - ventW, ya, ventW, yb - ya);
      c.rect('A-DET-FIN', extX, ya, finW, yb - ya, { fill: preset.finishColor, fillOpacity: 0.85 });
    });

    // 5) 대표창문 2개층 (기준층 + 최상층) — 삼중 로이유리 + 목재-알루미늄 단열프레임 + L-브라켓 + 물끊기 홈
    [[sill1, head1], [sill2, head2]].forEach(([sill, head]) => {
      // 창틀 상/하 프레임 (목재-알루미늄 단열프레임 110×75)
      c.rect('A-DET-FRAME', -60, sill, 110, 75, { fill: preset.accentColor, fillOpacity: 0.7 });
      c.rect('A-DET-FRAME', -60, head - 75, 110, 75, { fill: preset.accentColor, fillOpacity: 0.7 });
      // 삼중 로이유리 43mm (3줄 유리선)
      [-22, -6, 10].forEach((gx) => {
        c.line('A-DET-GLASS', gx, sill + 75, gx, head - 75);
      });
      // 창대 알루미늄 후레싱 (5° 구배 + 15×15 물끊기 홈)
      c.poly('A-DET-FRAME', [
        [-55, sill + 5],
        [extX - 35, sill - 18],
        [extX - 35, sill - 36],
        [extX - 20, sill - 36],
        [extX - 20, sill - 24]
      ], false);
      // 인방 후레싱 (물끊기 15×15) + 단열 블라인드 포켓
      c.rect('A-DET-INSUL', -insW, head, insW - 50, 90, { fill: '#fefce8' });
      c.poly('A-DET-FRAME', [
        [-55, head],
        [extX - 25, head],
        [extX - 25, head - 15],
        [extX - 12, head - 15]
      ], false);

      // 열교차단 L-브라켓 (RC 외벽 x=0 + GFRP 열교차단 패드 20mm + 스테인리스 브라켓)
      if (preset.boxOutMm > 0 || preset.hasBaffle) {
        [head + 20, sill - 45].forEach((by) => {
          // GFRP 열교차단 패드 (20×50)
          c.rect('A-DET-INSUL', -20, by, 20, 48, { fill: '#fde047' });
          // 스테인리스 L-브라켓 (RC 앵커 → 외피/박스창 지지)
          c.poly('A-DET-FRAME', [[18, by + 24], [-20, by + 24], [-20, by + 12], [extX - 15, by + 12]], false);
        });
      }

      // 박스창 돌출 (U_WIN 200mm 또는 U_ORIEL)
      if (preset.boxOutMm > 0) {
        const bx = extX - preset.boxOutMm;
        c.poly('A-DET-FRAME', [[extX, head], [bx, head], [bx, head - 35], [extX, head - 35]], true, { fill: '#cbd5e1' });
        c.poly('A-DET-FRAME', [[extX, sill], [bx, sill - 12], [bx, sill - 40], [extX, sill - 28]], true, { fill: '#cbd5e1' });
        // 박스창 상단 물끊기 홈 (15×15)
        c.poly('A-DET-FRAME', [[bx, head - 35], [bx + 15, head - 35], [bx + 15, head - 22]], false);
      }
      // 외부 수직 차양 루버 (U_BAFFLE)
      if (preset.hasBaffle) {
        const lx = extX - (preset.boxOutMm || 40) - 70;
        c.rect('A-DET-FRAME', lx, sill + 20, 45, head - sill - 40, { fill: preset.accentColor, fillOpacity: 0.45 });
        for (let ly = sill + 120; ly < head - 60; ly += 150) {
          c.line('A-DET-FRAME', lx, ly, lx + 45, ly - 18);
        }
      }
    });

    // 6) 경사지붕 ROOF_ASM (450mm: 내부 20 + RC 200 + 방습 5 + PF단열 150 + 방수/통기 45 + 슬레이트 30)
    const rIns = o.roofInsulMm;
    const xStart = extX;
    const xEnd = roofSpan;
    const mkSlopePoly = (zBot, zTop, xa, xb) => [
      [xa, roofY(xa) + zBot], [xb, roofY(xb) + zBot],
      [xb, roofY(xb) + zTop], [xa, roofY(xa) + zTop]
    ];
    // 내부마감 20 (-220..-200)
    c.poly('A-DET-FIN', mkSlopePoly(-220, -200, rcW, xEnd), true, { fill: '#ffffff' });
    // 경사 RC 구조 200 (처마 끝 x∈[0,240]은 100mm 다운하여 매입 선홈통 하부 PF ≥100mm 확보)
    c.poly('A-DET-STRUCT', [
      [0, yEaveRC - 200 - eaveStep],
      [240, yEaveRC - 200 - eaveStep],
      [240, roofY(240) - 200],
      [xEnd, roofY(xEnd) - 200],
      [xEnd, roofY(xEnd)],
      [240, roofY(240)],
      [240, yEaveRC - eaveStep],
      [0, yEaveRC - eaveStep]
    ], true, { fill: '#e5e7eb' });
    // 처마 선홈통 하부 연속 PF 단열 110mm (yEaveRC - 100 .. yEaveRC + 10)
    c.rect('A-DET-INSUL', -insW, yEaveRC - eaveStep, insW + 240, eaveStep + 15, { fill: '#fefce8' });
    c.insulZigzagH(-insW, yEaveRC - eaveStep, insW + 240, eaveStep + 15, 36);
    // 방습 5 (0..5) + 경사 PF 외단열 150 (5..155) — 처마 하부 단열과 연속 접합
    c.poly('A-DET-INSUL', mkSlopePoly(5, 5 + rIns, 240, xEnd), true, { fill: '#fefce8' });
    // 통기중공 45 (155..200)
    c.poly('A-DET-HATCH', mkSlopePoly(5 + rIns, 5 + rIns + 45, 220, xEnd), true);
    // 슬레이트 외피 30 (200..230)
    c.poly('A-DET-FIN', mkSlopePoly(5 + rIns + 45, 5 + rIns + 75, 195, xEnd), true, { fill: preset.finishColor, fillOpacity: 0.9 });

    // 처마 매입 선홈통 (120×120mm, 하부 PF 단열 ≥110mm 위 안착)
    const gx0 = -insW + 30, gy0 = yEaveRC + 15;
    c.rect('A-DET-FRAME', gx0, gy0, 120, 120, { fill: '#dbeafe', fillOpacity: 0.7 });
    // 처마 알루미늄 후레싱 + 15×15 물끊기 홈
    c.poly('A-DET-FRAME', [
      [gx0, gy0 + 120],
      [extX - 30, gy0 + 120],
      [extX - 30, gy0 + 105],
      [extX - 15, gy0 + 105]
    ], false);

    // Flush 천창 WIN-SKY (900mm, x ∈ [1100, 2000]) + 상부 우회 후레싱 + 하부 물끊기 + 전동 블라인드 레일
    const sx0 = 1100, sx1 = 2000;
    // 단열 연석 프레임 (60×450)
    c.poly('A-DET-FRAME', mkSlopePoly(-220, 5 + rIns + 75, sx0, sx0 + 60), true, { fill: '#334155' });
    c.poly('A-DET-FRAME', mkSlopePoly(-220, 5 + rIns + 75, sx1 - 60, sx1), true, { fill: '#334155' });
    // 연석 내 열교차단 단열 코어 (30mm)
    c.poly('A-DET-INSUL', mkSlopePoly(5, 5 + rIns + 20, sx0 + 15, sx0 + 45), true, { fill: '#fefce8' });
    c.poly('A-DET-INSUL', mkSlopePoly(5, 5 + rIns + 20, sx1 - 45, sx1 - 15), true, { fill: '#fefce8' });
    // Flush 삼중 로이유리 (+30mm 경사 밀착)
    c.poly('A-DET-GLASS', mkSlopePoly(5 + rIns + 45, 5 + rIns + 88, sx0 + 45, sx1 - 45), true, { fill: '#bae6fd', fillOpacity: 0.65 });
    // 상부 우회 후레싱 (Apron/Step Flashing, sx1..sx1+140)
    c.poly('A-DET-FRAME', [
      [sx1 - 45, roofY(sx1 - 45) + 5 + rIns + 88],
      [sx1 + 140, roofY(sx1 + 140) + 5 + rIns + 55],
      [sx1 + 140, roofY(sx1 + 140) + 5 + rIns + 42]
    ], false);
    // 하부 물끊기 후레싱 (sx0-110..sx0+45)
    c.poly('A-DET-FRAME', [
      [sx0 + 45, roofY(sx0 + 45) + 5 + rIns + 45],
      [sx0 - 110, roofY(sx0 - 110) + 5 + rIns + 78],
      [sx0 - 110, roofY(sx0 - 110) + 5 + rIns + 63]
    ], false);
    // 내부 전동 블라인드 레일 (천창 하부 -180)
    c.rect('A-DET-FRAME', sx0 + 60, roofY(sx0 + 60) - 180, 55, 35, { fill: '#94a3b8' });

    // 6-B) 경사지붕(450) ↔ 복층 테라스 보이드 평지붕(ROOF_ASM.flat 550mm, x ∈ [xEnd, xEnd + terSpan])
    const yTerTop = roofY(xEnd); // 평지붕 RC 슬래브 상단 기준
    const terX0 = xEnd, terX1 = xEnd + terSpan;
    // Isokorb 열교차단 80mm + RC 방수턱 150×240 (경사지붕과 테라스 경계)
    c.rect('A-DET-INSUL', terX0, yTerTop - 210, 80, 210, { fill: '#fef9c3' });
    c.insulZigzagV(terX0, yTerTop - 210, 80, 210, 35);
    c.rect('A-DET-STRUCT', terX0 - 120, yTerTop, 150, 240, { fill: '#e5e7eb' }); // 경계 RC 방수턱
    c.rcHatch(terX0 - 120, yTerTop, 150, 240, 35);
    // 테라스 RC 슬래브 210 + PF 외단열 150 + 배수판/보호몰탈 80 + 우드데크 100 (= 550mm, w8.js ROOF_ASM.flat)
    c.rect('A-DET-STRUCT', terX0 + 80, yTerTop - 210, terSpan - 80, 210, { fill: '#e5e7eb' });
    c.rcHatch(terX0 + 80, yTerTop - 210, terSpan - 80, 210, 45);
    c.rect('A-DET-INSUL', terX0 + 30, yTerTop + 10, terSpan - 30, 150, { fill: '#fefce8' });
    c.insulZigzagH(terX0 + 30, yTerTop + 10, terSpan - 30, 150, 45);
    c.rect('A-DET-HATCH', terX0 + 30, yTerTop + 160, terSpan - 30, 80); // 배수판·보호몰탈 80
    c.rect('A-DET-FIN', terX0 + 30, yTerTop + 240, terSpan - 30, 100, { fill: '#d6b892', fillOpacity: 0.65 }); // 우드데크 100
    // 테라스 안전 난간 (H=1200, w8.js DIM.rail)
    c.line('A-DET-FRAME', terX0 - 45, yTerTop + 240, terX0 - 45, yTerTop + 1200);
    c.line('A-DET-FRAME', terX0 - 65, yTerTop + 1200, terX0 - 25, yTerTop + 1200);

    // 7) RED LINE (방수선 — 테라스·천창·선홈통·창호·발코니 전체 연속, 끊김 0)
    c.poly('RED_WATERPROOF', [
      [terX1, yTerTop + 10],
      [terX0 + 30, yTerTop + 10],
      [terX0 + 30, yTerTop + 240],
      [terX0 - 120, yTerTop + 240],
      [terX0 - 120, roofY(terX0 - 120) + 5 + rIns + 5],
      [sx1, roofY(sx1) + 5 + rIns + 5],
      [sx1 - 45, roofY(sx1 - 45) + 5 + rIns + 88],
      [sx0 + 45, roofY(sx0 + 45) + 5 + rIns + 88],
      [sx0, roofY(sx0) + 5 + rIns + 5],
      [220, roofY(220) + 5 + rIns + 5],
      [gx0 + 120, gy0 + 10],
      [gx0, gy0 + 10],
      [gx0, gy0 + 120],
      [extX - 8, yEaveRC + 40],
      [extX - 8, head2],
      [-55, head2],
      [-55, sill2],
      [extX - 8, sill2 - 15],
      [extX - 8, head1],
      [-55, head1],
      [-55, sill1],
      [extX - 8, sill1 - 15],
      [extX - 8, y0 + 150],
      [-balcOut + 120, y0 + 150],
      [-balcOut + 120, y0 + 10],
      [-80, y0 + 10]
    ], false);

    // 8) YELLOW LINE (단열선 — 테라스·천창·처마 하부·창호·발코니 열교 차단 연속)
    c.poly('YELLOW_INSULATION', [
      [terX1, yTerTop + 85],
      [terX0 + 40, yTerTop + 85],
      [terX0 + 40, roofY(terX0) + 5 + rIns / 2],
      [sx1 - 30, roofY(sx1 - 30) + 5 + rIns / 2],
      [sx1 - 30, roofY(sx1 - 30) + 5 + rIns + 66],
      [sx0 + 30, roofY(sx0 + 30) + 5 + rIns + 66],
      [sx0 + 30, roofY(sx0 + 30) + 5 + rIns / 2],
      [240, roofY(240) + 5 + rIns / 2],
      [240, yEaveRC - eaveStep / 2],
      [-insW / 2, yEaveRC - eaveStep / 2],
      [-insW / 2, head2],
      [-15, head2],
      [-15, sill2],
      [-insW / 2, sill2],
      [-insW / 2, head1],
      [-15, head1],
      [-15, sill1],
      [-insW / 2, sill1],
      [-insW / 2, y0 - slabT]
    ], false);
    // 발코니 & 테라스 Isokorb 열교차단 연결점 강조
    c.line('YELLOW_INSULATION', -40, y0, -40, y0 - slabT);
    c.line('YELLOW_INSULATION', terX0 + 40, yTerTop, terX0 + 40, yTerTop - 210);

    // SSL / FFL / CH 레벨 마커 (기준층 & 최상층)
    const drawLevel = (x, y, txt, ts) => {
      c.line('A-DET-DIM', x, y, x + 280, y);
      c.text('A-DET-ANNO', x + 290, y + ts * 0.3, txt, ts);
    };
    const effCh = fh - slabT - ceilT - flrT; // 2530mm (3000 - 210 - 150 - 110)

    // 9) 뷰별 콜아웃 & 바운딩 박스
    let bbox, title, scaleLabel;
    if (o.view === 'z1_eave') {
      bbox = { minX: -540, maxX: 960, minY: yEaveRC - 540, maxY: yEaveRC + 680, pad: 90 };
      title = '1:5 DETAIL ① — 경사지붕 처마 · RC 100mm 다운 · 매입 선홈통 · 외벽 단열 접합부';
      scaleLabel = `SCALE 1:5 | ROOF ${dbVals().roofT} + WALL ${dbVals().wallT} (PF ${dbVals().wallInsulMm}) · E0 DB`;
      c.callout(340, roofY(340) + 5 + rIns + 60, 480, yEaveRC + 540, '슬레이트 지붕 외피 30mm + 통기중공 45mm', 24);
      c.callout(280, roofY(280) + 5 + rIns / 2, 480, yEaveRC + 440, `고성능 PF보드 외단열 ${rIns}mm (λ=0.019, KS)`, 24);
      c.callout(200, yEaveRC - eaveStep - 80, 480, yEaveRC + 340, '처마 끝 RC 100mm 다운 → 선홈통 하부 PF 115mm 연속', 24);
      c.callout(gx0 + 60, gy0 + 60, -480, yEaveRC + 340, '매입 선홈통 120×120 (SUS) + 15×15 물끊기 후레싱', 24);
      c.callout(-insW / 2, yEaveRC - 180, -480, yEaveRC - 220, `외벽 준불연 PF ${insW}mm + 통기 ${ventW}mm (열교 0)`, 24);
      c.callout(extX + 10, yEaveRC - 340, -480, yEaveRC - 380, preset.extFinishKo, 24);
      c.dimH(extX, rcW, yEaveRC - 460, `외벽 ${rcW + insW + ventW + finW}mm`, 22);
    } else if (o.view === 'z2_window') {
      bbox = { minX: -780, maxX: 740, minY: sill1 - 280, maxY: head1 + 280, pad: 90 };
      title = '1:5 DETAIL ② — 대표창문 인방 · GFRP 열교차단 L-브라켓 · 외부 차양 · 물끊기';
      scaleLabel = `SCALE 1:5 | ${preset.id} | FFL SILL ${dbVals().sill} / HEAD ${dbVals().head}`;
      c.callout(-10, head1 - 35, 320, head1 + 150, '목재-알루미늄 단열프레임 + EPDM 가스켓', 24);
      c.callout(-6, (sill1 + head1) / 2, 320, (sill1 + head1) / 2 + 120, '삼중 로이유리 43mm (Uw=0.78, g0=0.52)', 24);
      c.callout(-10, head1 + 40, 320, head1 + 230, 'GFRP 20mm 열교차단 패드 + SUS L-브라켓', 24);
      c.callout(-insW / 2, head1 + 50, -660, head1 + 170, '인방 PF 외단열 연속 + 단열 블라인드 포켓', 24);
      if (preset.hasBaffle) {
        c.callout(extX - (preset.boxOutMm || 40) - 50, (sill1 + head1) / 2, -660, (sill1 + head1) / 2, 'U_BAFFLE 외부 수직 루버 (g 0.52→0.22)', 24);
      } else if (preset.boxOutMm > 0) {
        c.callout(extX - preset.boxOutMm, head1 - 15, -660, head1 - 40, `돌출 박스창 프레임 (${preset.boxOutMm}mm + 15×15 물끊기)`, 24);
      }
      c.callout(extX - 25, sill1 - 24, -660, sill1 - 150, '알루미늄 창대 후레싱 (5° 구배 + 15×15 물끊기 홈)', 24);
      c.dimV(240, sill1, head1, `창 높이 ${head1 - sill1}mm (FFL ${dbVals().sill}–${dbVals().head})`, 22);
    } else if (o.view === 'z3_slab') {
      bbox = { minX: -1280, maxX: 880, minY: y0 - 460, maxY: y0 + 540, pad: 90 };
      title = '1:5 DETAIL ③ — 바닥 슬래브 · 발코니 열교차단 · 방수턱 접합부 (SSL/FFL)';
      scaleLabel = `SCALE 1:5 | SLAB 210 + ONDOL 110 (유효 CH ${effCh})`;
      drawLevel(160, y0, 'SSL ±0', 22);
      drawLevel(160, y0 + flrT, `FFL +${flrT}`, 22);
      c.callout(-40, y0 - 105, -520, y0 - 330, 'Isokorb 구조 열교차단 커넥터 (80mm)', 24);
      c.callout(-balcOut + 60, y0 + 120, -960, y0 + 360, '발코니 외측 RC 방수턱 150mm + 난간 정착', 24);
      c.callout(-520, y0 + 45, -520, y0 + 260, '복합방수층 + 배수판 + 우드데크 페데스탈', 24);
      c.callout(420, y0 + 55, 480, y0 + 300, '실내 온돌 바닥 마감 110mm (차음+기포+방통)', 24);
      c.callout(420, y0 - 105, 480, y0 - 240, 'RC 바닥 슬래브 210mm', 24);
      c.dimH(-balcOut, 0, y0 - 390, `발코니 돌출 ${balcOut}mm`, 22);
    } else if (o.view === 'z4_skylight') {
      const yMidSky = roofY((sx0 + sx1) / 2);
      bbox = { minX: sx0 - 320, maxX: sx1 + 360, minY: yMidSky - 520, maxY: yMidSky + 620, pad: 90 };
      title = '1:5 DETAIL ④ — 경사지붕 WIN-SKY Flush 천창 · 우회 후레싱 · 전동 블라인드 접합부';
      scaleLabel = `SCALE 1:5 | WIN-SKY 900×900 | ROOF_ASM 450 (${o.roofSlopeDeg}°)`;
      c.callout(sx1 + 70, roofY(sx1 + 70) + 5 + rIns + 60, sx1 + 40, yMidSky + 470, '상부 우회 후레싱 (Apron/Step Flashing, 방수 연속)', 24);
      c.callout((sx0 + sx1) / 2, yMidSky + 5 + rIns + 70, sx0 + 40, yMidSky + 470, 'WIN-SKY Flush 삼중 로이유리 (+30mm 경사 밀착)', 24);
      c.callout(sx0 + 30, roofY(sx0 + 30) + 5 + rIns / 2, sx0 - 280, yMidSky + 220, '단열 연석 60×450 (PF 열교차단 코어 30mm)', 24);
      c.callout(sx0 - 60, roofY(sx0 - 60) + 5 + rIns + 70, sx0 - 280, yMidSky + 80, '하부 물끊기 후레싱 (슬레이트 겹침 110mm)', 24);
      c.callout(sx0 + 85, roofY(sx0 + 85) - 165, sx0 + 260, yMidSky - 340, '내부 전동 블라인드 레일 (하절기 g 0.48→0.24)', 24);
      c.dimH(sx0, sx1, yMidSky - 440, `WIN-SKY 개구부 ${sx1 - sx0}mm`, 22);
    } else if (o.view === 'z5_terrace') {
      bbox = { minX: terX0 - 520, maxX: terX1 + 120, minY: yTerTop - 480, maxY: yTerTop + 820, pad: 90 };
      title = '1:5 DETAIL ⑤ — 경사지붕(450) ↔ 복층 테라스 보이드 평지붕(550) 접합부';
      scaleLabel = 'SCALE 1:5 | PITCHED 450 ↔ FLAT 550 (w8.js SSOT)';
      c.callout(terX0 - 45, yTerTop + 620, terX0 - 460, yTerTop + 680, '테라스 안전 난간 H=1200 (w8.js DIM.rail)', 24);
      c.callout(terX0 - 45, yTerTop + 140, terX0 - 460, yTerTop + 420, '경계 RC 방수턱 150×240 + 방수 말아올림', 24);
      c.callout(terX0 + 40, yTerTop - 105, terX0 - 460, yTerTop - 280, 'Isokorb 80mm 열교차단 + 단열 연속', 24);
      c.callout(terX0 + 520, yTerTop + 290, terX0 + 420, yTerTop + 620, '우드데크 100 + 배수판·보호몰탈 80', 24);
      c.callout(terX0 + 520, yTerTop + 85, terX0 + 420, yTerTop + 480, 'PF 외단열 150 + 복합방수 10 (총 평지붕 550mm)', 24);
      c.callout(terX0 + 520, yTerTop - 105, terX0 + 420, yTerTop - 280, 'RC 슬래브 210mm (경사 RC 200과 연속)', 24);
      c.dimV(terX1 - 60, yTerTop - 210, yTerTop + 340, '평지붕 550mm', 22);
    } else {
      // 1:50 전체 2개층 + 지붕 + 테라스 보이드 + 확대 5부위 점선 박스
      bbox = { minX: -1350, maxX: terX1 + 260, minY: -450, maxY: Math.max(roofY(roofSpan), yTerTop + 1250) + 320, pad: 180 };
      title = '1:50 FACADE & PITCHED ROOF SECTION — 기준층 · 최상층 · 경사지붕 · 테라스 통합 단면';
      scaleLabel = `SCALE 1:50 | WALL 390 (PF ${insW}) / ROOF 450 / TERRACE 550`;
      // 레벨 마커
      drawLevel(rcW + 120, y0, 'SSL ±0', 55);
      drawLevel(rcW + 120, y0 + flrT, `FFL +${flrT}`, 55);
      drawLevel(rcW + 120, y1 - slabT - ceilT, `CH +${y1 - slabT - ceilT} (유효 ${effCh})`, 55);
      drawLevel(rcW + 120, y1, `최상층 SSL +${y1}`, 55);
      // 1:5 확대 위치 표기 점선 박스 5개
      c.rect('A-DET-CALLOUT', -380, yEaveRC - 360, 760, 680);
      c.text('A-DET-CALLOUT', -360, yEaveRC + 350, '① 1:5 처마·홈통', 70, { bold: true });
      c.rect('A-DET-CALLOUT', -560, sill1 - 160, 780, head1 - sill1 + 320);
      c.text('A-DET-CALLOUT', -540, head1 + 190, '② 1:5 창호·브라켓', 70, { bold: true });
      c.rect('A-DET-CALLOUT', -1220, y0 - 280, 1520, 560);
      c.text('A-DET-CALLOUT', -1200, y0 + 310, '③ 1:5 슬래브·방수턱', 70, { bold: true });
      c.rect('A-DET-CALLOUT', sx0 - 140, roofY(sx0) - 260, (sx1 - sx0) + 300, 820);
      c.text('A-DET-CALLOUT', sx0 - 120, roofY(sx0) + 590, '④ 1:5 WIN-SKY 천창', 70, { bold: true });
      c.rect('A-DET-CALLOUT', terX0 - 220, yTerTop - 260, 1180, 780);
      c.text('A-DET-CALLOUT', terX0 - 200, yTerTop + 550, '⑤ 1:5 테라스 보이드', 70, { bold: true });

      c.dimV(terX1 + 110, y0, y1, `기준층 층고 ${fh}`, 65);
      c.dimV(terX1 + 110, y1, yEaveRC, `최상층 처마 ${fh}`, 65);
    }

    return { canvas: c, bbox, title, scaleLabel, preset };
  }

  /* ---------------- 5. 코어 1:50 상세 평면 생성기 (T-A3 · D-695: W12 A-601~ 1:1 실기하 직결, 폴백 0) ---------------- */
  function corePolyArea(P) {
    let a = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }

  function coreOffsetIn(P, t) {
    const n = P.length, sg = corePolyArea(P) > 0 ? 1 : -1;
    const L = P.map((a, i) => {
      const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const nI = [-e[1] * sg, e[0] * sg];
      return { p: [a[0] + nI[0] * t, a[1] + nI[1] * t], e, nI };
    });
    return L.map((l, i) => {
      const m = L[(i - 1 + n) % n];
      const den = m.e[0] * l.e[1] - m.e[1] * l.e[0];
      if (Math.abs(den) < 1e-9) return l.p;
      const w = [l.p[0] - m.p[0], l.p[1] - m.p[1]];
      const s = (w[0] * l.e[1] - w[1] * l.e[0]) / den;
      return [m.p[0] + m.e[0] * s, m.p[1] + m.e[1] * s];
    });
  }

  function coreCutLoop(Q, gaps) {
    const out = [];
    let cur = null;
    const n = Q.length;
    for (let i = 0; i < n; i++) {
      const a = Q[i], b = Q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-6) continue;
      const e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const T = (p) => (p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1];
      const D = (p) => Math.abs((p[0] - a[0]) * e[1] - (p[1] - a[1]) * e[0]);
      const cuts = gaps
        .filter((g) => D(g.a) < 2 && D(g.b) < 2)
        .map((g) => [Math.max(0, Math.min(T(g.a), T(g.b))), Math.min(l, Math.max(T(g.a), T(g.b)))])
        .filter((c) => c[1] > c[0])
        .sort((x, y) => x[0] - y[0]);
      let s = 0;
      const P = (tv) => [a[0] + e[0] * tv, a[1] + e[1] * tv];
      if (!cur) cur = [P(0)];
      cuts.forEach(([c0, c1]) => {
        if (c0 > s) cur.push(P(c0));
        if (cur.length > 1) out.push(cur);
        cur = [P(c1)];
        s = c1;
      });
      cur.push(P(l));
    }
    if (cur && cur.length > 1) {
      if (out.length && Math.hypot(out[0][0][0] - cur[cur.length - 1][0], out[0][0][1] - cur[cur.length - 1][1]) < 1e-6) {
        out[0] = cur.concat(out[0].slice(1));
      } else {
        out.push(cur);
      }
    }
    if (!gaps.length && out.length === 1) out[0].closed = true;
    return out;
  }

  function coreBBox(pts) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pts.forEach((p) => {
      const x = Array.isArray(p) ? p[0] : p.x;
      const y = Array.isArray(p) ? p[1] : p.y;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    });
    return { x0: minX, y0: minY, x1: maxX, y1: maxY };
  }

  function mapW12Layer(lay) {
    if (!lay) return 'A-DET-FIN';
    if (/W35_SEC_STR|STRUCT/i.test(lay)) return 'A-DET-STRUCT';
    if (/HATCH/i.test(lay)) return 'A-DET-HATCH';
    if (/DIM/i.test(lay)) return 'A-DET-DIM';
    if (/ANNO|TAG|ROOM|ARROW/i.test(lay)) return 'A-DET-ANNO';
    if (/DOOR|EV|STAIR|FRAME/i.test(lay)) return 'A-DET-FRAME';
    return 'A-DET-FIN';
  }

  function buildCoreDetail(coreSpec, api, coreIdx) {
    const c = createCanvas2D();
    const resName = (typeof RES !== 'undefined' && RES && RES.NAME) ? RES.NAME : null;

    // 1. api.getCoreModel?.(ci) 우선 사용
    if (api && typeof api.getCoreModel === 'function' && coreIdx != null) {
      try {
        const wm = api.getCoreModel(coreIdx);
        if (wm && Array.isArray(wm.ents) && wm.ents.length) {
          const allPts = [];
          wm.ents.forEach((e) => {
            const lay = mapW12Layer(e.lay);
            if (e.k === 'pl' && Array.isArray(e.pts) && e.pts.length >= 2) {
              const pts = e.pts.map((p) => [p.x, p.y]);
              pts.forEach((p) => allPts.push(p));
              c.poly(lay, pts, !!e.closed);
            } else if (e.k === 'circle' && e.c && e.r > 0) {
              const pts = [];
              for (let i = 0; i < 24; i++) {
                const a = (i / 24) * Math.PI * 2;
                pts.push([e.c.x + Math.cos(a) * e.r, e.c.y + Math.sin(a) * e.r]);
              }
              pts.forEach((p) => allPts.push(p));
              c.poly(lay, pts, true);
            } else if (e.k === 'text' && e.p) {
              allPts.push([e.p.x, e.p.y]);
              c.text(lay, e.p.x, e.p.y, e.t || '', e.h || 90, { anchor: e.al === 'center' ? 'middle' : (e.al === 'right' ? 'end' : 'start') });
            }
          });
          const B = allPts.length ? coreBBox(allPts) : { x0: 0, y0: 0, x1: 4000, y1: 4000 };
          const label = (coreSpec && coreSpec.id) || (wm.K && wm.K.name) || `CORE-${coreIdx + 1}`;
          return {
            canvas: c,
            bbox: { minX: B.x0 - 300, maxX: B.x1 + 300, minY: B.y0 - 300, maxY: B.y1 + 300, pad: 120 },
            title: `1:50 CORE DETAIL — ${label}`,
            scaleLabel: 'SCALE 1:50 | W12 A-601~ 1:1 MODEL',
            approx: !!(wm.K && wm.K.approx),
            geom: wm.K || null,
            empty: false
          };
        }
      } catch (e) {}
    }

    // 2. api.getCores()[i].geom + RES.NAME으로 W12 A-601~ 1:1 동일 기하 생성
    const K = (coreSpec && coreSpec.geom) ? coreSpec.geom : (coreSpec && Array.isArray(coreSpec.outline) ? coreSpec : null);
    if (!K || !Array.isArray(K.outline) || K.outline.length < 3) {
      return {
        canvas: c,
        bbox: { minX: 0, maxX: 600, minY: 0, maxY: 200, pad: 20 },
        title: '1:50 CORE DETAIL — 데이터 없음',
        scaleLabel: 'SCALE 1:50',
        approx: false,
        empty: true,
        message: '코어 실기하(getCores()[i].geom)가 없습니다. 중심선을 닫고 코어를 배치한 뒤 다시 여세요.'
      };
    }

    const S = 50;
    const h2 = 1.8 * S, h3 = 1.5 * S;
    const fmt = (v) => Math.round(v).toLocaleString('en-US');
    const O0 = K.outline;
    const t = K.wall || 200;
    const O = (Array.isArray(K.wallOut) && K.wallOut.length >= 3) ? K.wallOut : O0;
    const I = (Array.isArray(K.wallIn) && K.wallIn.length >= 3) ? K.wallIn : coreOffsetIn(O0, t);
    const sg = corePolyArea(O0) > 0 ? 1 : -1;

    // 현관 900 끊기 + 문설주 + 문짝 + 스윙 호
    const DW = 900;
    const gO = [], gI = [], leaf = [], mk = [];
    (K.doors || []).forEach((dr) => {
      const p = [dr.x, dr.y];
      let best = null;
      O0.forEach((a, i) => {
        const b = O0[(i + 1) % O0.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < DW + 1) return;
        const e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        const tt = (p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1];
        const dd = Math.abs((p[0] - a[0]) * e[1] - (p[1] - a[1]) * e[0]);
        if (tt < 0 || tt > l || dd > 5) return;
        if (!best || dd < best.dd) best = { dd, e, a, tt: Math.max(DW / 2, Math.min(l - DW / 2, tt)) };
      });
      if (!best) { mk.push(dr); return; }
      const e = best.e, nI = [-e[1] * sg, e[0] * sg];
      const ws = dr.wall ? dr.wall.s : 0, wt = dr.wall ? dr.wall.t : t;
      const m = [best.a[0] + e[0] * best.tt + nI[0] * ws, best.a[1] + e[1] * best.tt + nI[1] * ws];
      const P0 = [m[0] - e[0] * DW / 2, m[1] - e[1] * DW / 2];
      const P1 = [m[0] + e[0] * DW / 2, m[1] + e[1] * DW / 2];
      const In = (q) => [q[0] + nI[0] * wt, q[1] + nI[1] * wt];
      gO.push({ a: P0, b: P1 });
      gI.push({ a: In(P0), b: In(P1) });
      leaf.push({ P0, P1, nI, e, label: dr.label, t: wt });
    });

    coreCutLoop(O, gO).forEach((L) => c.poly('A-DET-STRUCT', L, !!L.closed));
    coreCutLoop(I, gI).forEach((L) => c.poly('A-DET-STRUCT', L, !!L.closed));

    leaf.forEach((L) => {
      const wt = L.t;
      c.line('A-DET-STRUCT', L.P0[0], L.P0[1], L.P0[0] + L.nI[0] * wt, L.P0[1] + L.nI[1] * wt);
      c.line('A-DET-STRUCT', L.P1[0], L.P1[1], L.P1[0] + L.nI[0] * wt, L.P1[1] + L.nI[1] * wt);
      const h = [L.P0[0] + L.nI[0] * wt, L.P0[1] + L.nI[1] * wt];
      const tip = [h[0] + L.nI[0] * DW, h[1] + L.nI[1] * DW];
      c.line('A-DET-FRAME', h[0], h[1], tip[0], tip[1]);
      const a0 = Math.atan2(L.e[1], L.e[0]), a1 = Math.atan2(L.nI[1], L.nI[0]);
      let da = a1 - a0;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      const arcPts = [];
      for (let i = 0; i <= 12; i++) {
        const a = a0 + da * (i / 12);
        arcPts.push([h[0] + DW * Math.cos(a), h[1] + DW * Math.sin(a)]);
      }
      c.poly('A-DET-DIM', arcPts, false);
      c.text('A-DET-ANNO', h[0] + L.nI[0] * (DW + 3 * S) + L.e[0] * DW / 2, h[1] + L.nI[1] * (DW + 3 * S) + L.e[1] * DW / 2, `현관 D${DW}${L.label ? ' (' + L.label + ')' : ''}`, h3, { anchor: 'middle' });
    });

    // 부품: 나선계단, EV X, 코어 홀, 계단/난간
    let st0 = null;
    (K.parts || []).forEach((q) => {
      if (q.k === 'spiral' && q.c && q.r) {
        const cx = Array.isArray(q.c) ? q.c[0] : q.c.x;
        const cy = Array.isArray(q.c) ? q.c[1] : q.c.y;
        const rIn = Math.max(100, q.r * 0.15);
        const outerC = [], innerC = [];
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          outerC.push([cx + Math.cos(a) * q.r, cy + Math.sin(a) * q.r]);
          innerC.push([cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn]);
        }
        c.poly('A-DET-FRAME', outerC, true);
        c.poly('A-DET-FRAME', innerC, true);
        for (let j = 0; j < 16; j++) {
          const a = j * Math.PI / 8;
          c.line('A-DET-FIN', cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn, cx + Math.cos(a) * q.r, cy + Math.sin(a) * q.r);
        }
        c.text('A-DET-ANNO', cx, cy - q.r - 3 * S, '나선 계단 (2직통 보조)', h2, { anchor: 'middle' });
        return;
      }
      if (!Array.isArray(q.p) || q.p.length < 3) return;
      const B = coreBBox(q.p);
      if (q.k === 'ev') {
        c.poly('A-DET-FRAME', q.p, true);
        c.line('A-DET-HATCH', B.x0, B.y0, B.x1, B.y1);
        c.line('A-DET-HATCH', B.x1, B.y0, B.x0, B.y1);
        c.text('A-DET-ANNO', (B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2 + h2 * 0.6, 'EV 승강로', h2, { anchor: 'middle', bold: true });
        c.text('A-DET-ANNO', (B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2 - h2 * 0.9, `${fmt(B.x1 - B.x0)} × ${fmt(B.y1 - B.y0)}`, h3, { anchor: 'middle' });
        return;
      }
      if (q.k === 'hall') {
        const A = Math.abs(corePolyArea(q.p)) / 1e6;
        c.text('A-DET-ANNO', (B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2, `코어 홀 ${A.toFixed(1)}㎡`, h2, { anchor: 'middle' });
        return;
      }
      if (q.k === 'ustair' || q.k === 'stair') st0 = st0 || { q, B };
    });

    const sb = K.base;
    if (st0 && sb) {
      const { q, B } = st0;
      const alongX = (q.dir || 'u') !== 'v' && (B.x1 - B.x0) >= (B.y1 - B.y0) || (q.dir === 'u');
      const P = (a, b) => alongX ? [a, b] : [b, a];
      const a0 = alongX ? B.x0 : B.y0, a1 = alongX ? B.x1 : B.y1;
      const b0 = alongX ? B.y0 : B.x0, b1 = alongX ? B.y1 : B.x1;
      const fw = Math.min(K.flightW || 1200, (b1 - b0 - 100) / 2);
      const nPer = Math.max(2, Math.round(sb.n));
      const tr = K.tread || 260;
      const land = K.land || 1200;
      const run = (nPer - 1) * tr;
      const xs = a0 + land, xe = Math.min(a1 - 200, xs + run);

      c.poly('A-DET-FRAME', [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)], true);
      const wm = (b0 + b1) / 2;
      c.poly('A-DET-FRAME', [P(xs, wm - 50), P(xe, wm - 50), P(xe, wm + 50), P(xs, wm + 50)], true);
      [[b0, b0 + fw], [b1 - fw, b1]].forEach(([c0, c1]) => {
        for (let j = 0; j < nPer; j++) {
          const a = xs + j * tr;
          if (a > xe + 1) break;
          const p0 = P(a, c0), p1 = P(a, c1);
          c.line('A-DET-FIN', p0[0], p0[1], p1[0], p1[1]);
        }
      });
      [wm - 50 - 60, wm + 50 + 60].forEach((r) => {
        const p0 = P(xs - 150, r), p1 = P(xe + 150, r);
        c.line('A-DET-DIM', p0[0], p0[1], p1[0], p1[1]);
      });
      const cm = xs + run * 0.55;
      const cut0 = P(cm - 250, b0), cut1 = P(cm + 250, b0 + fw);
      c.line('A-DET-DIM', cut0[0], cut0[1], cut1[0], cut1[1]);

      const yA = b0 + fw / 2, yB = b1 - fw / 2;
      const tp = (a, b, s) => { const pt = P(a, b); c.text('A-DET-ANNO', pt[0], pt[1], s, h3, { anchor: 'middle' }); };
      tp(xe + (a1 - xe) / 2, yA, `UP ${nPer}R`);
      tp(xe + (a1 - xe) / 2, yB, `DN ${nPer}R`);
      tp(a0 + land / 2, wm, '참 ' + fmt(land));
      c.text('A-DET-ANNO', (B.x0 + B.x1) / 2, B.y0 - 3.2 * S, `계단 ${sb.flights}플라이트 × ${nPer}단 · 단높이 ${sb.riser} · 단너비 ${tr} · 유효폭 ${fmt(fw)}`, h3, { anchor: 'middle' });
    }

    // 2중 외곽 치수선
    const OB = coreBBox(O);
    c.dimH(OB.x0, OB.x1, OB.y0 - 420, `${fmt(OB.x1 - OB.x0)}`, 105);
    c.dimV(OB.x0 - 340, OB.y0, OB.y1, `${fmt(OB.y1 - OB.y0)}`, 105);

    const coreTitle = (resName && K.t && resName[K.t]) || (coreSpec && coreSpec.id) || K.name || `CORE-${K.t || ''}`;
    return {
      canvas: c,
      bbox: { minX: OB.x0 - 560, maxX: OB.x1 + 360, minY: OB.y0 - 620, maxY: OB.y1 + 320, pad: 120 },
      title: `1:50 CORE DETAIL — ${coreTitle}${K.approx ? ' [approx]' : ''}`,
      scaleLabel: `SCALE 1:50 | WALL ${t}mm${sb ? ` · ${sb.flights}F×${sb.n}R (H=${sb.riser})` : ''}${K.approx ? ' · 모서리 근사' : ''}`,
      approx: !!K.approx,
      geom: K,
      empty: false
    };
  }

  /* ---------------- 6. 브라우저 다운로드 헬퍼 ---------------- */
  function downloadText(filename, content, mime) {
    if (typeof document === 'undefined') return;
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }

  /* ---------------- 6-B. 위젯 실데이터 직결 추출 (SPEC-MODES §2-3 · §6 P1) ---------------- */
  function extractLiveParams(api) {
    const out = { live: false, floorH: 3000, roofSlopeDeg: 22, preset: 'T2_BOX_BAFFLE', balcOut: 1150, sourceNote: '기본 예시값' };
    if (!api || typeof api !== 'object') return out;
    const notes = [];
    try {
      const doc = api.getDoc ? api.getDoc() : null;
      if (doc && doc.P) {
        if (isFinite(doc.P.floorH) && doc.P.floorH >= 2400 && doc.P.floorH <= 4500) {
          out.floorH = Math.round(doc.P.floorH);
          out.live = true;
          notes.push(`층고 ${out.floorH}`);
        }
        if (doc.P.balcCorner === 'C_OUT') {
          out.balcOut = 1500;
          out.live = true;
        }
        // 대표 테마 (doc.fth) 매핑
        const fth = doc.fth && typeof doc.fth === 'object' ? doc.fth : null;
        if (fth) {
          const vals = Object.values(fth).map((v) => (typeof v === 'string' ? v : (v && v.th) || ''));
          if (vals.some((t) => t === 'T3')) { out.preset = 'T3_BRICK'; out.live = true; notes.push('테마 T3'); }
          else if (vals.some((t) => t === 'T1')) { out.preset = 'T1_SLATE_OAK'; out.live = true; notes.push('테마 T1'); }
          else if (vals.some((t) => t === 'T2')) { out.preset = 'T2_BOX_BAFFLE'; out.live = true; notes.push('테마 T2'); }
        }
      }
    } catch (e) {}
    try {
      const rv2 = api.getRoofV2 ? api.getRoofV2() : null;
      const roofs = rv2 && Array.isArray(rv2.roofs) ? rv2.roofs : (Array.isArray(rv2) ? rv2 : null);
      if (roofs && roofs.length) {
        for (const r of roofs) {
          const pts = r && (r.pts || r.poly || r.verts);
          if (Array.isArray(pts) && pts.length >= 3) {
            let zMin = Infinity, zMax = -Infinity, pMin = null, pMax = null;
            for (const p of pts) {
              const x = Array.isArray(p) ? p[0] : p.x;
              const y = Array.isArray(p) ? p[1] : p.y;
              const z = Array.isArray(p) ? p[2] : (p.z != null ? p.z : r.zf);
              if (!isFinite(z)) continue;
              if (z < zMin) { zMin = z; pMin = [x, y, z]; }
              if (z > zMax) { zMax = z; pMax = [x, y, z]; }
            }
            if (pMin && pMax && zMax - zMin > 50) {
              const dxy = Math.hypot(pMax[0] - pMin[0], pMax[1] - pMin[1]);
              if (dxy > 500) {
                const deg = Math.round((Math.atan2(zMax - zMin, dxy) * 180) / Math.PI);
                out.roofSlopeDeg = Math.max(12, Math.min(35, deg));
                out.live = true;
                notes.push(`지붕 ${out.roofSlopeDeg}°`);
                break;
              }
            }
          }
        }
      }
    } catch (e) {}
    if (notes.length) out.sourceNote = '실데이터 연동 (' + notes.join(' · ') + ')';
    return out;
  }

  /* ---------------- 6b. 파사드 모듈 4뷰 일람표 (D-630) — window-schedule.js generateScheduleSVG 그대로 (새 렌더러 없음) ---------------- */
  function getWS(ws) { return ws || (typeof window !== 'undefined' ? window.WINDOW_SCHEDULE : (typeof globalThis !== 'undefined' ? globalThis.WINDOW_SCHEDULE : null)) || null; }
  /* 프로젝트 인스턴스: ① api.getWindowScheduleRows (출력 A-401과 같은 집계) → ② api.getFacadeBays (베이 서브-모듈 개수) → ③ null = WINDOW_SCHEDULE 예시 (SAMPLE_PROJECT_INSTANCES) */
  function facade4vInstances(api) {
    try {
      const rows = api && api.getWindowScheduleRows ? api.getWindowScheduleRows() : null;
      if (Array.isArray(rows) && rows.length) {
        return { src: 'rows', instances: rows.map((r) => ({ type: /^U_/.test(r.type) ? r.type : 'U_WIN', W: r.w, H: r.h, theme: (r.themes && r.themes[0]) || 'T1', count: r.n || 1 })) };
      }
    } catch (e) {}
    try {
      const F = api && api.getFacadeBays ? api.getFacadeBays() : null, bays = F && (Array.isArray(F) ? F : F.bays);
      if (Array.isArray(bays) && bays.length) {
        const m = new Map();
        bays.forEach((b) => (b.units || []).forEach((u, i) => {
          if (!/^U_/.test(u) || u === 'U_WALL') return;
          const W = Math.round((b.ws && b.ws[i]) || b.W || 1800), k = u + '|' + W + '|' + (b.theme || 'T1');
          const o = m.get(k) || { type: u, W, H: 2200, theme: b.theme || 'T1', count: 0 }; o.count++; m.set(k, o);
        }));
        if (m.size) return { src: 'bays', instances: [...m.values()] };
      }
    } catch (e) {}
    return { src: 'sample', instances: null };
  }
  function buildFacade4v(api, opt, ws) {
    const WS = getWS(ws); opt = opt || {};
    if (!WS || typeof WS.generateScheduleSVG !== 'function') return null;
    const cat = opt.scope === 'catalog', I = cat ? { src: 'catalog', instances: null } : facade4vInstances(api);
    const g = WS.generateScheduleSVG({ mode: cat ? 'catalog' : 'project', instances: I.instances, expandOriel: cat && !!opt.expandOriel, lang: 'ko' });
    return { svg: g.svg, stats: g.stats, src: I.src };
  }

  /* ---------------- 7. UI 마운트 (SPEC-MODES §2-3 계약) ---------------- */
  function mount(container, api) {
    if (!container) return;
    const el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return;

    const live0 = extractLiveParams(api);
    const state = {
      tab: 'section', // 'section' | 'thermal' | 'core' | 'facade4v'
      f4Scope: 'project', f4Oriel: false, f4Lay: 'sheet', f4Sets: null, f4S: 50, f4Paper: 'A3', f4Page: 0,   // K5: 탭 4 '파사드 모듈' (기본 A3 · 1:50 · 표, K2)
      view: 'all_1_50',
      preset: live0.preset,
      floorH: live0.floorH,
      roofSlopeDeg: live0.roofSlopeDeg,
      balcOut: live0.balcOut,
      wallInsulMat: 'pf',
      wallInsulMm: dbVals().wallInsulMm,   // K5: E0 DB (입력칸 없음)
      roofInsulMat: 'pf',
      roofInsulMm: dbVals().roofInsulMm,
      showRed: true,
      showYellow: true,
      showAnno: true,
      coreIdx: 0,
      liveNote: live0.sourceNote,
      isLive: live0.live
    };

    const getCores = () => {
      try {
        const live = api && api.getCores ? api.getCores() : null;
        if (Array.isArray(live) && live.length) return live;
      } catch (e) {}
      return [];
    };

    function syncLive() {
      const lv = extractLiveParams(api);
      state.floorH = lv.floorH;
      state.roofSlopeDeg = lv.roofSlopeDeg;
      state.balcOut = lv.balcOut;
      state.liveNote = lv.sourceNote;
      state.isLive = lv.live;
      if (lv.live) state.preset = lv.preset;
    }

    function render() {
      const th = calcThermal(state);
      const cores = getCores();

      const tabBtn = (id, label) => {
        const active = state.tab === id;
        return `<button data-dtab="${id}" style="padding:7px 14px;border:1px solid var(--line,#cbd5e1);border-radius:6px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:${active ? '700' : '500'};background:${active ? 'var(--ink,#0f172a)' : 'var(--panel,#fff)'};color:${active ? 'var(--bg,#fff)' : 'var(--ink,#334155)'};">${label}</button>`;
      };

      let mainHtml = '';
      if (state.tab === 'section') {
        const det = buildFacadeRoofDetail(state);
        const svg = toSVG(det.canvas, det.bbox, {
          widthPx: 980, heightPx: 640,
          showRed: state.showRed, showYellow: state.showYellow, showAnno: state.showAnno,
          title: det.title, scaleLabel: det.scaleLabel
        });
        const viewBtn = (v, label) =>
          `<button data-dview="${v}" style="padding:5px 10px;border:1px solid #cbd5e1;border-radius:5px;cursor:pointer;font-size:12px;background:${state.view === v ? '#2563eb' : '#fff'};color:${state.view === v ? '#fff' : '#1e293b'};">${label}</button>`;

        mainHtml = `
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:10px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
            <span style="font-size:12px;font-weight:700;color:#475569;">뷰 선택:</span>
            ${viewBtn('all_1_50', '1:50 전체 단면')}
            ${viewBtn('z1_eave', '1:5 ① 처마·홈통')}
            ${viewBtn('z2_window', '1:5 ② 창호·브라켓')}
            ${viewBtn('z3_slab', '1:5 ③ 슬래브·방수턱')}
            ${viewBtn('z4_skylight', '1:5 ④ WIN-SKY 천창')}
            ${viewBtn('z5_terrace', '1:5 ⑤ 테라스 보이드')}
            <select data-dctrl="preset" style="margin-left:auto;padding:5px 8px;border:1px solid #cbd5e1;border-radius:5px;font-size:12px;">
              ${Object.values(THEME_PRESETS).map((p) => `<option value="${p.id}"${p.id === state.preset ? ' selected' : ''}>${p.nameKo}</option>`).join('')}
            </select>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:10px;font-size:12px;">
            <label style="cursor:pointer;"><input type="checkbox" data-dchk="showRed"${state.showRed ? ' checked' : ''}> <span style="color:#dc2626;font-weight:700;">■ Red 방수선</span></label>
            <label style="cursor:pointer;"><input type="checkbox" data-dchk="showYellow"${state.showYellow ? ' checked' : ''}> <span style="color:#ca8a04;font-weight:700;">■ Yellow 단열선</span></label>
            <label style="cursor:pointer;"><input type="checkbox" data-dchk="showAnno"${state.showAnno ? ' checked' : ''}> 치수 · 콜아웃</label>
            <span style="padding:2px 8px;border-radius:999px;font-size:11px;background:${state.isLive ? '#dcfce7' : '#f1f5f9'};color:${state.isLive ? '#166534' : '#475569'};">${state.liveNote}</span>
            <span style="margin-left:auto;display:flex;gap:6px;">
              <button data-dexp="svg" style="padding:5px 12px;border:1px solid #0f172a;border-radius:5px;background:#fff;cursor:pointer;font-size:12px;font-weight:600;">SVG 다운로드</button>
              <button data-dexp="dxf" style="padding:5px 12px;border:none;border-radius:5px;background:#0f172a;color:#fff;cursor:pointer;font-size:12px;font-weight:600;">DXF 다운로드 (Red/Yellow 레이어 분리)</button>
            </span>
          </div>
          <div style="border:1px solid #cbd5e1;border-radius:8px;overflow:auto;background:#fff;padding:8px;">${svg}</div>
        `;
      } else if (state.tab === 'thermal') {
        const badge = (ok) => `<span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${ok ? '#dcfce7' : '#fee2e2'};color:${ok ? '#166534' : '#991b1b'};">${ok ? 'PASS' : 'FAIL'}</span>`;
        const matOpts = (cur) => Object.values(INSUL_MATS).map((m) => `<option value="${m.id}"${m.id === cur ? ' selected' : ''}>${m.nameKo} (λ=${m.lambda})</option>`).join('');
        const layerRows = (ls) => ls.map((l) => `<tr style="${l.excluded ? 'color:#64748b;font-style:italic;' : ''}"><td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;">${l.nameKo}</td><td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${l.mm || '—'}</td><td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${l.lambda || '—'}</td><td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace;">${l.excluded ? '제외' : l.R.toFixed(3)}</td></tr>`).join('');

        mainHtml = `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:14px;">
            <div data-uline="1" style="padding:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;grid-column:span 2;">
              <div style="font-size:12px;color:#64748b;">열관류율 (읽기 전용 · E0 DB, D-679 'U_c는 근거로만')</div>
              <div style="font-size:18px;font-weight:800;margin:4px 0;">벽 U ${dbVals().Uwall}${dbVals().Uset ? ' <span style="font-size:12px;font-weight:500;">(세트 ' + dbVals().Uset + ', D-712)</span>' : ''} · 지붕 U ${th.roof.U} <span style="font-size:12px;font-weight:500;">W/m²·K</span></div>
              <div style="font-size:11px;color:#475569;">벽 ${dbVals().wallT}mm (PF ${dbVals().wallInsulMm}) · 지붕 ${th.roof.thickMm}mm · 기준값 원문 미확인</div>
            </div>
            <div style="padding:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">
              <div style="font-size:12px;color:#64748b;">대표창호 Uw & 차양 적용 g-value</div>
              <div style="font-size:24px;font-weight:800;margin:4px 0;">Uw ${th.window.Uw} ${badge(th.window.pass)} · g ${th.window.gEff}</div>
              <div style="font-size:11px;color:#475569;">${th.window.shadingNoteKo} (기본 g0=${th.window.gBare})</div>
              <div style="margin-top:8px;"><button data-dexp="csv" style="padding:5px 10px;border:none;border-radius:5px;background:#0f172a;color:#fff;font-size:11px;cursor:pointer;">열성능 계산서 CSV 다운로드</button></div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
            <div>
              <h4 style="margin:0 0 6px;font-size:13px;">외벽 층별 열저항 (R_total = ${th.wall.totalR} m²·K/W)</h4>
              <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:#f1f5f9;"><th style="text-align:left;padding:5px 8px;">레이어</th><th style="text-align:right;padding:5px 8px;">mm</th><th style="text-align:right;padding:5px 8px;">λ</th><th style="text-align:right;padding:5px 8px;">R</th></tr></thead><tbody>${layerRows(th.wall.layers)}</tbody></table>
            </div>
            <div>
              <h4 style="margin:0 0 6px;font-size:13px;">경사지붕 층별 열저항 (R_total = ${th.roof.totalR} m²·K/W)</h4>
              <table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:#f1f5f9;"><th style="text-align:left;padding:5px 8px;">레이어</th><th style="text-align:right;padding:5px 8px;">mm</th><th style="text-align:right;padding:5px 8px;">λ</th><th style="text-align:right;padding:5px 8px;">R</th></tr></thead><tbody>${layerRows(th.roof.layers)}</tbody></table>
            </div>
          </div>
          <div style="margin-top:14px;">
            <h4 style="margin:0 0 6px;font-size:13px;">차양/파사드 모듈별 g-value (SHGC) 비교</h4>
            <table style="width:100%;border-collapse:collapse;font-size:12px;">
              <thead><tr style="background:#f1f5f9;"><th style="text-align:left;padding:5px 8px;">파사드 모듈 / 차양 조건</th><th style="text-align:right;padding:5px 8px;">차양계수 Fc</th><th style="text-align:right;padding:5px 8px;">유효 g-value</th><th style="text-align:right;padding:5px 8px;">하절기 일사 저감</th></tr></thead>
              <tbody>${th.window.gTable.map((r) => `<tr><td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;">${r.caseKo}</td><td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${r.fc.toFixed(2)}</td><td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">${r.g.toFixed(2)}</td><td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;text-align:right;color:#166534;">-${r.reductionPct}%</td></tr>`).join('')}</tbody>
            </table>
          </div>
        `;
      } else if (state.tab === 'facade4v') {
        /* W15-5a K5 (D-687): '파사드 모듈' = 본체 K1 엔진 (api.schedSheet) 미리보기 + [출력 시트로 보내기]. window-schedule.js generateScheduleSVG 안 부름 */
        const o4 = { scope: state.f4Scope, lay: state.f4Lay, sets: state.f4Sets, S: state.f4S, paper: state.f4Paper, orient: 'land', page: state.f4Page };
        const P = api && api.schedSheet ? api.schedSheet(o4) : null;
        const btn = (attr, v, l, on) => `<button ${attr}="${v}" style="padding:5px 10px;border:1px solid #cbd5e1;border-radius:5px;cursor:pointer;font-size:12px;background:${on ? '#2563eb' : '#fff'};color:${on ? '#fff' : '#1e293b'};">${l}</button>`;
        const sel = P ? (state.f4Sets || P.sets) : [];
        mainHtml = `
          <div data-f4="1" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
            <span style="font-size:12px;font-weight:700;color:#475569;">범위</span>${btn('data-f4scope', 'project', '프로젝트', state.f4Scope === 'project')}${btn('data-f4scope', 'catalog', '카탈로그', state.f4Scope === 'catalog')}
            <span style="font-size:12px;font-weight:700;color:#475569;margin-left:8px;">레이아웃</span>${btn('data-f4lay', 'sheet', '표', state.f4Lay === 'sheet')}${btn('data-f4lay', 'grid', 'BLANK', state.f4Lay === 'grid')}
            <span style="font-size:12px;font-weight:700;color:#475569;margin-left:8px;">축척</span>${[20, 25, 50, 75, 100].map((v) => btn('data-f4s', v, '1:' + v, state.f4S === v)).join('')}
            <span style="font-size:12px;font-weight:700;color:#475569;margin-left:8px;">용지</span>${['A3', 'A2', 'A1'].map((v) => btn('data-f4paper', v, v, state.f4Paper === v)).join('')}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px;font-size:12px;">
            <span style="font-weight:700;color:#475569;">외피 세트</span>${P ? P.sets.map((t) => `<label><input type="checkbox" data-f4set="${t}"${sel.includes(t) ? ' checked' : ''}> ${t}</label>`).join('') : ''}
            <button data-f4all="1" style="padding:3px 8px;border:1px solid #cbd5e1;border-radius:5px;background:#fff;font-size:11px;cursor:pointer;">전체 선택</button><button data-f4all="0" style="padding:3px 8px;border:1px solid #cbd5e1;border-radius:5px;background:#fff;font-size:11px;cursor:pointer;">전체 해제</button>
            <span data-f4info style="margin-left:8px;color:#475569;">${P ? `${P.code} · 1:${P.S} · ${P.pages}쪽 · 쪽당 ${P.perPage.join(' / ')}모듈${P.over ? ' · ⚠ 유효 높이 초과 → 1:' + P.fitS + ' 추천' : ''}` : '본체 시트 엔진 (api.schedSheet) 없음 · 계산 전'}</span>
            ${P && P.pages > 1 ? `<span>${Array.from({ length: P.pages }, (_, i) => btn('data-f4page', i, String.fromCharCode(97 + i), (state.f4Page | 0) === i)).join('')}</span>` : ''}
            <span style="margin-left:auto;"><button data-dexp="f4_send" style="padding:5px 12px;border:none;border-radius:5px;background:#0f172a;color:#fff;cursor:pointer;font-size:12px;font-weight:600;"${api && api.schedSend ? '' : ' disabled'}>출력 시트로 보내기</button></span>
          </div>
          <div data-f4svg style="border:1px solid #cbd5e1;border-radius:8px;overflow:auto;background:#fff;padding:8px;">${P ? P.svg : ''}</div>
        `;
      } else {
        const ci = Math.min(Math.max(0, Number(state.coreIdx) || 0), Math.max(0, cores.length - 1));
        const coreSpec = cores[ci] || null;
        const cdet = buildCoreDetail(coreSpec, api, ci);
        const svg = cdet.empty
          ? `<div style="padding:36px 16px;text-align:center;color:var(--ink,#475569);opacity:0.75;font-size:13px;">${cdet.message || '코어 실기하 데이터가 없습니다.'}</div>`
          : toSVG(cdet.canvas, cdet.bbox, { widthPx: 880, heightPx: 620, title: cdet.title, scaleLabel: cdet.scaleLabel });
        const approxBadge = cdet.approx
          ? `<span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;">approx · 모서리(K) 근사 외곽</span>`
          : '';
        mainHtml = `
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;padding:10px;background:var(--panel,#f8fafc);border:1px solid var(--line,#e2e8f0);border-radius:8px;">
            <span style="font-size:12px;font-weight:700;opacity:0.8;">코어 선택:</span>
            <select data-dctrl="coreIdx" style="padding:5px 8px;border:1px solid var(--line,#cbd5e1);border-radius:5px;font-size:12px;font-family:inherit;background:var(--bg,#fff);color:var(--ink,#0f172a);"${cores.length ? '' : ' disabled'}>
              ${cores.length ? cores.map((cr, idx) => `<option value="${idx}"${idx === ci ? ' selected' : ''}>${cr.id || ('CORE-' + (idx + 1))}</option>`).join('') : '<option value="0">배치된 코어 없음</option>'}
            </select>
            ${approxBadge}
            <span style="margin-left:auto;display:flex;gap:6px;">
              <button data-dexp="core_svg" style="padding:5px 12px;border:1px solid var(--ink,#0f172a);border-radius:5px;background:var(--panel,#fff);color:var(--ink,#0f172a);cursor:pointer;font-family:inherit;font-size:12px;font-weight:600;"${cdet.empty ? ' disabled' : ''}>코어 SVG</button>
              <button data-dexp="core_dxf" style="padding:5px 12px;border:none;border-radius:5px;background:var(--ink,#0f172a);color:var(--bg,#fff);cursor:pointer;font-family:inherit;font-size:12px;font-weight:600;"${cdet.empty ? ' disabled' : ''}>코어 1:50 DXF</button>
            </span>
          </div>
          <div style="border:1px solid var(--line,#cbd5e1);border-radius:8px;overflow:auto;background:#fff;padding:8px;">${svg}</div>
        `;
      }

      el.innerHTML = `
        <div style="font-family:inherit;padding:16px;max-width:1180px;margin:0 auto;color:var(--ink,#0f172a);background:var(--bg,transparent);">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px;border-bottom:1px solid var(--line,#e2e8f0);padding-bottom:12px;">
            <div style="font-size:16px;font-weight:800;margin-right:12px;">③ 디테일 모드 <span style="font-size:12px;font-weight:500;opacity:0.7;">1:50 & 1:5 상세 · U/g-value</span></div>
            ${tabBtn('section', '1. 파사드·지붕 단면 (1:50 / 1:5)')}
            ${tabBtn('thermal', '2. 열성능 U (읽기 전용)')}
            ${tabBtn('core', '3. 코어 1:50 상세도 (W12 직결)')}
            ${tabBtn('facade4v', '4. 파사드 모듈')}
          </div>
          ${mainHtml}
        </div>
      `;

      // 이벤트 바인딩
      el.querySelectorAll('[data-dtab]').forEach((b) => b.addEventListener('click', () => { state.tab = b.dataset.dtab; render(); }));
      el.querySelectorAll('[data-f4scope]').forEach((b) => b.addEventListener('click', () => { state.f4Scope = b.dataset.f4scope; render(); }));
      el.querySelectorAll('[data-f4oriel]').forEach((c) => c.addEventListener('change', () => { state.f4Oriel = c.checked; render(); }));
      el.querySelectorAll('[data-f4lay]').forEach((b) => b.addEventListener('click', () => { state.f4Lay = b.dataset.f4lay; state.f4Page = 0; render(); }));
      el.querySelectorAll('[data-f4s]').forEach((b) => b.addEventListener('click', () => { state.f4S = +b.dataset.f4s; state.f4Page = 0; render(); }));
      el.querySelectorAll('[data-f4paper]').forEach((b) => b.addEventListener('click', () => { state.f4Paper = b.dataset.f4paper; state.f4Page = 0; render(); }));
      el.querySelectorAll('[data-f4page]').forEach((b) => b.addEventListener('click', () => { state.f4Page = +b.dataset.f4page; render(); }));
      el.querySelectorAll('[data-f4all]').forEach((b) => b.addEventListener('click', () => { state.f4Sets = b.dataset.f4all === '1' ? null : []; state.f4Page = 0; render(); }));
      el.querySelectorAll('[data-f4set]').forEach((c) => c.addEventListener('change', () => { state.f4Sets = [...el.querySelectorAll('[data-f4set]')].filter((x) => x.checked).map((x) => x.dataset.f4set); state.f4Page = 0; render(); }));
      el.querySelectorAll('[data-dview]').forEach((b) => b.addEventListener('click', () => { state.view = b.dataset.dview; render(); }));
      el.querySelectorAll('[data-dctrl]').forEach((s) => s.addEventListener('change', () => {
        state[s.dataset.dctrl] = s.dataset.dctrl === 'coreIdx' ? Number(s.value) : s.value;
        render();
      }));
      el.querySelectorAll('[data-dnum]').forEach((inp) => inp.addEventListener('change', () => {
        state[inp.dataset.dnum] = Math.max(50, Math.min(400, Number(inp.value) || 150));
        render();
      }));
      el.querySelectorAll('[data-dchk]').forEach((chk) => chk.addEventListener('change', () => {
        state[chk.dataset.dchk] = chk.checked;
        render();
      }));
      el.querySelectorAll('[data-dexp]').forEach((btn) => btn.addEventListener('click', () => {
        const kind = btn.dataset.dexp;
        if (kind === 'svg' || kind === 'dxf') {
          const det = buildFacadeRoofDetail(state);
          if (kind === 'svg') {
            downloadText(`detail_${state.view}_${state.preset}.svg`, toSVG(det.canvas, det.bbox, {
              widthPx: 1400, heightPx: 980, showRed: state.showRed, showYellow: state.showYellow, showAnno: state.showAnno,
              title: det.title, scaleLabel: det.scaleLabel
            }), 'image/svg+xml');
          } else {
            downloadText(`detail_${state.view}_${state.preset}.dxf`, toDXF(det.canvas, {
              showRed: state.showRed, showYellow: state.showYellow, showAnno: state.showAnno
            }), 'application/dxf');
          }
        } else if (kind === 'csv') {
          const t = calcThermal(state);
          const rows = [
            ['구분', '항목', '두께(mm)', 'λ(W/mK)', 'R(m²K/W)', 'U(W/m²K)', '법정기준', '판정'],
            ...t.wall.layers.map((l) => ['외벽', l.nameKo, l.mm, l.lambda || '', l.excluded ? '제외' : l.R.toFixed(3), '', '', '']),
            ['외벽합계', t.preset.nameKo, t.wall.thickMm, '', t.wall.totalR, t.wall.U, t.wall.limit, t.wall.pass ? 'PASS' : 'FAIL'],
            ...t.roof.layers.map((l) => ['경사지붕', l.nameKo, l.mm, l.lambda || '', l.excluded ? '제외' : l.R.toFixed(3), '', '', '']),
            ['지붕합계', 'ROOF_ASM_PITCHED', t.roof.thickMm, '', t.roof.totalR, t.roof.U, t.roof.limit, t.roof.pass ? 'PASS' : 'FAIL'],
            ['창호', t.window.specKo, 43, '', '', t.window.Uw, t.window.limit, t.window.pass ? 'PASS' : 'FAIL'],
            ['g-value', t.window.shadingNoteKo, '', '', '', t.window.gEff, 'g0=' + t.window.gBare, '']
          ];
          downloadText('thermal_u_g_value_chuncheon.csv', '\uFEFF' + rows.map((r) => r.join(',')).join('\n'), 'text/csv;charset=utf-8');
        } else if (kind === 'f4_send') {
          if (api && api.schedSend) api.schedSend({ scope: state.f4Scope, lay: state.f4Lay, sets: state.f4Sets, S: state.f4S, paper: state.f4Paper, orient: 'land', page: state.f4Page });
        } else if (kind === 'f4_svg') {
          const F = buildFacade4v(api, { scope: state.f4Scope, expandOriel: state.f4Oriel });
          if (F) downloadText(`A-401_facade4v_${state.f4Scope}${state.f4Scope === 'catalog' && state.f4Oriel ? '_oriel6' : ''}.svg`, F.svg, 'image/svg+xml');
        } else if (kind === 'f4_dxf') {
          if (api && api.exportWindowGridDXF) api.exportWindowGridDXF({ scope: state.f4Scope, expandOriel: state.f4Scope === 'catalog' && state.f4Oriel });
        } else if (kind === 'core_svg' || kind === 'core_dxf') {
          const ci = Math.min(Math.max(0, Number(state.coreIdx) || 0), Math.max(0, cores.length - 1));
          const cdet = buildCoreDetail(cores[ci] || null, api, ci);
          if (cdet.empty) return;
          if (kind === 'core_svg') {
            downloadText('core_1_50_detail.svg', toSVG(cdet.canvas, cdet.bbox, { widthPx: 1200, heightPx: 900, title: cdet.title, scaleLabel: cdet.scaleLabel }), 'image/svg+xml');
          } else {
            downloadText('core_1_50_detail.dxf', toDXF(cdet.canvas), 'application/dxf');
          }
        }
      }));
    }

    render();
    return {
      refresh: () => { syncLive(); render(); },
      getState: () => Object.assign({}, state)
    };
  }

  return {
    version: '1.1.0',
    CHUNCHEON_LIMIT,
    INSUL_MATS,
    THEME_PRESETS,
    calcThermal,
    extractLiveParams,
    buildFacadeRoofDetail,
    buildCoreDetail,
    toSVG,
    toDXF,
    buildFacade4v,
    facade4vInstances,
    mount
  };
});
