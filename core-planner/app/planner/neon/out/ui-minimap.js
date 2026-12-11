/**
 * ui-minimap.js — W8 이후 UI 전면 개편 와이드 직사각 전체 배치도 인터랙티브 미니맵 모듈
 * 상태: ai-draft (neon), 2026-12-08
 * 근거: tools/core-planner/neon/out/ui-overhaul-plan.md §3-1
 *
 * 의존성 0 순수 JS 모듈 (Node CommonJS + 브라우저 window.UI_MINIMAP 공용).
 * - 와이드 직사각 프레임(기본 340×78px)에 대지+주변 맥락(context ↔ site fit) 렌더링
 * - 좌상단 북향 N↗(2시), 빨간 단면선(A-A'/B-B'), 현재 뷰포트 파란 박스(클릭/드래그 패닝)
 * - 우측 모서리 반투명 18×18px 플로팅 아이콘 3종: [✂ 단면선] [▢ 뷰포트] [⤢ 미니맵 ZE]
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./ui-i18n.js'));
  } else {
    root.UI_MINIMAP = factory(root.UI_I18N || null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (I18N) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function tk(key, lang) {
    return I18N ? I18N.t(key, lang) : key;
  }

  const MINI_ICONS = Object.freeze({
    sec: 'M2 8 L14 8 M4 5 L4 8 M12 5 L12 8 M3 4 L5 4 M11 4 L13 4',
    vp: 'M2.5 3.5 L13.5 3.5 L13.5 12.5 L2.5 12.5 Z M6 8 L10 8 M8 6 L8 10',
    ze: 'M2 6 L2 2 L6 2 M10 2 L14 2 L14 6 M14 10 L14 14 L10 14 M6 14 L2 14 L2 10'
  });

  function miniIconSVG(id) {
    return (
      '<svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" ' +
      'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="' + (MINI_ICONS[id] || MINI_ICONS.ze) + '"/></svg>'
    );
  }

  /* =========================================================================
   * 1. 순수 좌표 변환 (Node 테스트 가능)
   *    - zoomMode === 'context': ze보다 더 축소 (주변 대지·도로·녹지 패딩 1.65배)
   *    - zoomMode === 'site': 대지 본체 타이트 맞춤 (패딩 1.12배)
   * ========================================================================= */
  function boundsOfPolys(polys) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    (polys || []).forEach(function (poly) {
      (poly || []).forEach(function (p) {
        const x = Array.isArray(p) ? p[0] : p.x;
        const y = Array.isArray(p) ? p[1] : p.y;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      });
    });
    if (!isFinite(minX)) return { minX: -50000, minY: -30000, maxX: 50000, maxY: 30000 };
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
  }

  function computeMinimapTransform(bounds, width, height, zoomMode) {
    const w = Math.max(40, width || 340);
    const h = Math.max(30, height || 78);
    const b = bounds || { minX: -50000, minY: -30000, maxX: 50000, maxY: 30000 };
    const bw = Math.max(1000, b.maxX - b.minX);
    const bh = Math.max(1000, b.maxY - b.minY);
    const factor = zoomMode === 'site' ? 1.15 : 1.75;
    const padX = 6, padY = 5;
    const scale = Math.min((w - padX * 2) / (bw * factor), (h - padY * 2) / (bh * factor));
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    return { scale: scale, cx: cx, cy: cy, w: w, h: h, zoomMode: zoomMode || 'context' };
  }

  function worldToCanvas(tr, wx, wy) {
    return {
      x: tr.w / 2 + (wx - tr.cx) * tr.scale,
      y: tr.h / 2 - (wy - tr.cy) * tr.scale
    };
  }

  function canvasToWorld(tr, px, py) {
    return {
      x: tr.cx + (px - tr.w / 2) / tr.scale,
      y: tr.cy - (py - tr.h / 2) / tr.scale
    };
  }

  /* =========================================================================
   * 2. 미니맵 껍데기 HTML (N↗ + 3종 반투명 플로팅 아이콘)
   * ========================================================================= */
  function renderMinimapShellHTML(state, lang) {
    const st = Object.assign({ showSec: true, showVp: true, zoomMode: 'context', northDeg: 60 }, state || {});
    const l = lang || (I18N ? I18N.getLang() : 'ko');
    return (
      '<div class="mm-wrap" data-mm-zoom="' + esc(st.zoomMode) + '">' +
      '<canvas class="mm-cv" aria-label="Site Context Minimap"></canvas>' +
      '<span class="mm-north" title="North (2 o\'clock)">N↗</span>' +
      '<span class="mm-tag">' + esc(tk(st.zoomMode === 'site' ? 'mini.site' : 'mini.ctx', l)) + '</span>' +
      '<div class="mm-float-tr">' +
      '<button type="button" class="mm-ico' + (st.showSec ? ' on' : '') + '" data-mm-act="sec" title="' + esc(tk('mini.sec', l)) + '">' + miniIconSVG('sec') + '</button>' +
      '<button type="button" class="mm-ico' + (st.showVp ? ' on' : '') + '" data-mm-act="vp" title="' + esc(tk('mini.vp', l)) + '">' + miniIconSVG('vp') + '</button>' +
      '</div>' +
      '<div class="mm-float-br">' +
      '<button type="button" class="mm-ico' + (st.zoomMode === 'context' ? ' on' : '') + '" data-mm-act="ze" title="' + esc(tk('mini.ze', l)) + '">' + miniIconSVG('ze') + '</button>' +
      '</div>' +
      '</div>'
    );
  }

  /* =========================================================================
   * 3. Canvas 2D 렌더러 (주변 맥락 · 도로 · 녹지 · 대지 · 링 · 단면선 · 뷰포트)
   * ========================================================================= */
  function drawPoly(ctx, tr, pts, fill, stroke, lw, dash) {
    if (!pts || pts.length < 2) return;
    ctx.save();
    ctx.beginPath();
    pts.forEach(function (p, i) {
      const x = Array.isArray(p) ? p[0] : p.x;
      const y = Array.isArray(p) ? p[1] : p.y;
      const c = worldToCanvas(tr, x, y);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    if (pts.length >= 3) ctx.closePath();
    if (dash) ctx.setLineDash(dash);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
    ctx.restore();
  }

  function drawMinimapCanvas(ctx, model, state, theme) {
    if (!ctx) return null;
    const st = Object.assign({ showSec: true, showVp: true, zoomMode: 'context' }, state || {});
    const th = Object.assign({
      bg: '#f5f6f8', road: '#e2e6ec', park: 'rgba(56,161,105,0.18)', bldg: 'rgba(120,130,145,0.22)',
      siteFill: 'rgba(37,99,235,0.08)', siteStroke: '#2563EB', ringFill: 'rgba(37,99,235,0.26)',
      ringStroke: '#1E40AF', secStroke: '#E11D48', vpFill: 'rgba(37,99,235,0.12)', vpStroke: '#2563EB'
    }, theme || {});

    const w = ctx.canvas.clientWidth || ctx.canvas.width || 340;
    const h = ctx.canvas.clientHeight || ctx.canvas.height || 78;
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    if (ctx.canvas.width !== Math.round(w * dpr) || ctx.canvas.height !== Math.round(h * dpr)) {
      ctx.canvas.width = Math.round(w * dpr);
      ctx.canvas.height = Math.round(h * dpr);
    }
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, w, h);

    const m = model || {};
    const siteBounds = boundsOfPolys(m.site ? [m.site] : []);
    const tr = computeMinimapTransform(siteBounds, w, h, st.zoomMode);

    /* 주변 녹지/공원 */
    (m.parks || []).forEach(function (p) { drawPoly(ctx, tr, p, th.park, null); });
    /* 주변 도로 */
    (m.roads || []).forEach(function (r) { drawPoly(ctx, tr, r, th.road, null); });
    /* 주변 건물 */
    (m.bldgs || []).forEach(function (b) { drawPoly(ctx, tr, b, th.bldg, 'rgba(100,116,139,0.25)', 0.6); });
    /* 대지 경계 */
    if (m.site) drawPoly(ctx, tr, m.site, th.siteFill, th.siteStroke, 1.3, [4, 2]);
    /* 건물 외곽/중정 링 */
    if (m.outer) drawPoly(ctx, tr, m.outer, th.ringFill, th.ringStroke, 1.1);
    if (m.inner) drawPoly(ctx, tr, m.inner, th.bg, th.ringStroke, 0.9);

    /* 단면선 (A-A', B-B') */
    if (st.showSec && m.sections && m.sections.length) {
      m.sections.forEach(function (s) {
        const a = worldToCanvas(tr, s.a.x, s.a.y);
        const b = worldToCanvas(tr, s.b.x, s.b.y);
        ctx.save();
        ctx.strokeStyle = th.secStroke;
        ctx.lineWidth = s.active ? 1.6 : 0.9;
        ctx.setLineDash([5, 2, 1.5, 2]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = th.secStroke;
        ctx.font = '600 8px ui-monospace, monospace';
        ctx.fillText(s.id || "A-A'", b.x + 2, b.y + 3);
        ctx.restore();
      });
    }

    /* 현재 메인 캔버스 뷰포트 박스 */
    if (st.showVp && m.viewport) {
      const vp = m.viewport;
      const p0 = worldToCanvas(tr, vp.minX, vp.maxY);
      const p1 = worldToCanvas(tr, vp.maxX, vp.minY);
      ctx.save();
      ctx.fillStyle = th.vpFill;
      ctx.strokeStyle = th.vpStroke;
      ctx.lineWidth = 1.2;
      ctx.fillRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
      ctx.strokeRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y);
      ctx.restore();
    }

    ctx.restore();
    return tr;
  }

  return Object.freeze({
    MINI_ICONS: MINI_ICONS,
    boundsOfPolys: boundsOfPolys,
    computeMinimapTransform: computeMinimapTransform,
    worldToCanvas: worldToCanvas,
    canvasToWorld: canvasToWorld,
    renderMinimapShellHTML: renderMinimapShellHTML,
    drawMinimapCanvas: drawMinimapCanvas
  });
});
