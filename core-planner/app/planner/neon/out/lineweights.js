/**
 * lineweights.js — 6단계 Fine-Line 공통 선가중치 펜 테이블 (SSOT)
 * 상태: ai-draft (neon), 2026-12-07 (mine 확정: 0.35 / 0.25 / 0.18 / 0.13 / 0.09 / 0.05 mm)
 *
 * 의존성 0 순수 JS 모듈 (Node CommonJS + 브라우저 window.LINEWEIGHTS 공용).
 * 창호 일람표(N14) · 알고리즘/레퍼런스/민감도 시트(N15/N17/N18) · DXF(370) · .3dm(N6 Layer.PlotWeight) 공용.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const fs = require('fs');
    const path = require('path');
    const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'lineweights.json'), 'utf8'));
    module.exports = factory(data);
  } else {
    root.LINEWEIGHTS = factory(root.LINEWEIGHTS_DATA || null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (embeddedData) {
  'use strict';

  const FALLBACK_TIERS = {
    L1_CUT_HEAVY: { id: 'L1_CUT_HEAVY', plotWeightMm: 0.35, plotWeightMm20: 0.50, dxfLw370_20: 50, dxfLw370: 35, linetype: 'Continuous', svgDasharray: '', plotRgb: [15, 23, 42], strokeHex: '#0f172a' },
    L2_WALL_EARTH: { id: 'L2_WALL_EARTH', plotWeightMm: 0.25, plotWeightMm20: 0.35, dxfLw370_20: 35, dxfLw370: 25, linetype: 'Continuous', svgDasharray: '', plotRgb: [15, 23, 42], strokeHex: '#0f172a' },
    L3_CUT_MEDIUM: { id: 'L3_CUT_MEDIUM', plotWeightMm: 0.18, plotWeightMm20: 0.25, dxfLw370_20: 25, dxfLw370: 18, linetype: 'Continuous', svgDasharray: '', plotRgb: [30, 41, 59], strokeHex: '#1e293b' },
    L4_ELEV_NEAR: { id: 'L4_ELEV_NEAR', plotWeightMm: 0.13, plotWeightMm20: 0.18, dxfLw370_20: 18, dxfLw370: 13, linetype: 'Continuous', svgDasharray: '', plotRgb: [51, 65, 85], strokeHex: '#334155' },
    L5_DETAIL_GUIDE: { id: 'L5_DETAIL_GUIDE', plotWeightMm: 0.09, plotWeightMm20: 0.13, dxfLw370_20: 13, dxfLw370: 9, linetype: 'Dashed', svgDasharray: '4,2.5', plotRgb: [100, 116, 139], strokeHex: '#64748b' },
    L6_FINE_GLASS_HATCH: { id: 'L6_FINE_GLASS_HATCH', plotWeightMm: 0.05, plotWeightMm20: 0.09, dxfLw370_20: 9, dxfLw370: 5, linetype: 'Continuous', svgDasharray: '', plotRgb: [148, 163, 184], strokeHex: '#64748b' }
  };

  const DATA = embeddedData || { tiers: FALLBACK_TIERS, subLayers: {}, rhinoLayers: {}, dxfLayers: {} };
  const TIERS = DATA.tiers || FALLBACK_TIERS;

  function resolveEntry(entry, defaultTierId) {
    const tierId = (entry && entry.tier) || defaultTierId || 'L3_CUT_MEDIUM';
    const base = TIERS[tierId] || TIERS.L3_CUT_MEDIUM;
    return {
      tier: base.id,
      plotWeightMm: base.plotWeightMm,
      plotWeightMm20: base.plotWeightMm20 != null ? base.plotWeightMm20 : base.plotWeightMm,   /* W15-3 C8 (D-678): 1:20 열 = 한 단계씩 올림 */
      dxfLw370_20: base.dxfLw370_20 != null ? base.dxfLw370_20 : base.dxfLw370,
      dxfLw370: base.dxfLw370,
      linetype: (entry && entry.linetype) || base.linetype || 'Continuous',
      svgDasharray: (entry && typeof entry.svgDasharray === 'string') ? entry.svgDasharray : (base.svgDasharray || ''),
      plotRgb: (entry && entry.plotRgb) || base.plotRgb || [15, 23, 42],
      strokeHex: (entry && entry.strokeHex) || base.strokeHex || '#0f172a'
    };
  }

  function getTier(tierId) {
    return resolveEntry({ tier: tierId });
  }

  function getSubLayerStyle(subLayer) {
    const map = DATA.subLayers || {};
    if (map[subLayer]) return resolveEntry(map[subLayer]);
    if (subLayer === 'Solid') return getTier('L2_WALL_EARTH');
    if (subLayer === 'Frames') return getTier('L3_CUT_MEDIUM');
    if (subLayer === 'Doors') return getTier('L4_ELEV_NEAR');
    if (subLayer === 'Glass' || subLayer === 'Hatch') return getTier('L6_FINE_GLASS_HATCH');
    return getTier('L5_DETAIL_GUIDE');
  }

  function getRhinoLayerStyle(layerPath) {
    const map = DATA.rhinoLayers || {};
    if (map[layerPath]) return resolveEntry(map[layerPath]);
    const p = String(layerPath || '');
    if (p.indexOf('01_Structure::') === 0 || p.indexOf('P01_') === 0 || p.indexOf('M01_') === 0) return getTier('L1_CUT_HEAVY');
    if (p.indexOf('Terrain') >= 0 || p.indexOf('Finish_Wall') >= 0 || p.indexOf('P05_') === 0) return getTier('L2_WALL_EARTH');
    if (p.indexOf('Glass') >= 0 || p.indexOf('M07_') === 0 || p.indexOf('M08_') === 0 || p.indexOf('P04_') === 0 || p.indexOf('Parking') >= 0) return getTier('L6_FINE_GLASS_HATCH');
    if (p.indexOf('Doors') >= 0 || p.indexOf('05_Circulation') === 0 || p.indexOf('Railings') >= 0 || p.indexOf('P03_') === 0) return getTier('L4_ELEV_NEAR');
    if (p.indexOf('Grid') >= 0) return getTier('L5_DETAIL_GUIDE');
    return getTier('L3_CUT_MEDIUM');
  }

  function getDxfLayerStyle(dxfLayer) {
    const map = DATA.dxfLayers || {};
    if (map[dxfLayer]) return resolveEntry(map[dxfLayer]);
    const n = String(dxfLayer || '');
    if (/RC-RET|STR-|E-CORE/.test(n)) return getTier('L1_CUT_HEAVY');
    if (/WALL-(EXT|PARTY|PUB)/.test(n)) return getTier('L2_WALL_EARTH');
    if (/GLASS|SKY|HATCH|PARK/.test(n)) return getTier('L6_FINE_GLASS_HATCH');
    if (/DOOR|STAIR|RAMP|RAIL/.test(n)) return getTier('L4_ELEV_NEAR');
    if (/GRID|DIM|OVERHEAD/.test(n)) return getTier('L5_DETAIL_GUIDE');
    return getTier('L3_CUT_MEDIUM');
  }

  /**
   * SVG stroke width (px at 96dpi ≈ 3.78 px/mm, or custom pxPerMm scale)
   */
  function svgStrokeWidth(plotWeightMm, pxPerMm) {
    const k = typeof pxPerMm === 'number' ? pxPerMm : 4.2;
    return Math.round(plotWeightMm * k * 100) / 100;
  }

  function buildRhinoLayerStyleMap(layerPaths) {
    const out = {};
    for (let i = 0; i < layerPaths.length; i++) {
      out[layerPaths[i]] = getRhinoLayerStyle(layerPaths[i]);
    }
    return out;
  }

  return {
    DATA,
    TIERS,
    getTier,
    getSubLayerStyle,
    getRhinoLayerStyle,
    getDxfLayerStyle,
    svgStrokeWidth,
    buildRhinoLayerStyleMap
  };
});
