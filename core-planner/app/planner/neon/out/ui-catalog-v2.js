/**
 * ui-catalog-v2.js — W8 이후 UI 전면 개편 통합 7종 카탈로그 (SVG 미리보기 + 테마 커스텀 색 연동 + 창호 4뷰 모달)
 * 상태: ai-draft (neon), 2026-12-08
 * 근거: tools/core-planner/neon/out/ui-overhaul-plan.md §4-3 · catalog-ui-map.json · catalog-svg.js · window-schedule.js
 *
 * 의존성 0 순수 JS 모듈 (Node CommonJS + 브라우저 window.UI_CATALOG_V2 공용).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./ui-i18n.js'),
      require('./catalog-svg.js'),
      require('./window-schedule.js')
    );
  } else {
    root.UI_CATALOG_V2 = factory(
      root.UI_I18N || null,
      root.CATALOG_SVG || null,
      root.WINDOW_SCHEDULE || null
    );
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (I18N, CAT_SVG, WIN_SCHED) {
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

  const SUB_TABS = Object.freeze([
    { id: 'core', labelKey: 'sub.cat.core', step: 1 },
    { id: 'balc', labelKey: 'sub.cat.balc', step: 2 },
    { id: 'room', labelKey: 'sub.cat.room', step: 3 },
    { id: 'plinth', labelKey: 'sub.cat.plinth', step: 4 },
    { id: 'roof', labelKey: 'sub.cat.roof', step: 6 },
    { id: 'theme', labelKey: 'sub.cat.theme', step: 6 },
    { id: 'window', labelKey: 'sub.cat.window', step: 6 },
    { id: 'site', labelKey: 'sub.cat.site', step: 8 }
  ]);

  const STEP_TO_SUB = Object.freeze({
    0: 'core', 1: 'core', 2: 'balc', 3: 'room', 4: 'plinth', 5: 'core', 6: 'theme', 7: 'window', 8: 'site'
  });

  const CORE_ITEMS = Object.freeze([
    { id: 'E', name: { ko: 'E 끝-EV형', en: 'E End-EV' }, dim: '5.4×6.0m' },
    { id: 'S', name: { ko: 'S 대칭-2호', en: 'S Sym-2U' }, dim: '5.4×6.0m' },
    { id: 'F', name: { ko: 'F 편심-3호', en: 'F Offset-3U' }, dim: '5.4×6.0m' },
    { id: 'K', name: { ko: 'K 모서리형', en: 'K Corner' }, dim: '6.0×6.0m' },
    { id: 'D', name: { ko: 'D 홀연장', en: 'D Ext-Hall' }, dim: '6.0×6.0m' },
    { id: 'B', name: { ko: 'B 채움형', en: 'B Infill' }, dim: '5.4×6.0m' }
  ]);

  const BALC_ITEMS = Object.freeze(['C_IN', 'C_OUT', 'R_LOG', 'R_PRJ', 'NONE']);
  const ROOM_ITEMS = Object.freeze([
    { id: 'LDK', ko: '거실·주방', en: 'LDK' },
    { id: 'M_BED', ko: '안방', en: 'Master Bed' },
    { id: 'BED', ko: '침실', en: 'Bedroom' },
    { id: 'BATH', ko: '욕실', en: 'Bath' },
    { id: 'DRESS', ko: '드레스룸', en: 'Dress' },
    { id: 'UTIL', ko: '다용도실', en: 'Utility' },
    { id: 'ALPHA', ko: '알파룸', en: 'Alpha' },
    { id: 'ENTRY', ko: '현관', en: 'Entry' }
  ]);
  const PLINTH_ITEMS = Object.freeze([
    { id: 'P1', ko: 'P1 아케이드·포럼 (Zollhaus)', en: 'P1 Arcade + Forum' },
    { id: 'P2', ko: 'P2 경사 데크·선큰 (Daikanyama)', en: 'P2 Slope Deck / Sunken' },
    { id: 'P3', ko: 'P3 필로티·조망 (Hegianwandweg)', en: 'P3 Piloti + Frame' }
  ]);
  const ROOF_ITEMS = Object.freeze(['ASYM', 'MONO', 'FLAT']);
  const THEME_DEFAULTS = Object.freeze({
    /* D-624 (mine 2026-12-09): T1–T4 = 주거층 점토 패널 · 슬레이트 섞기, 리빌 · 창 = 목재, 중정면 = 같은 재료 밝은 톤 (색 = 자리표시) */
    T1: { ext: '#50565B', crt: '#8E949A', rev: '#B68A5A', ko: 'T1 슬레이트 몸통', en: 'T1 Slate body' },
    T2: { ext: '#4A4D50', crt: '#8A8D8F', rev: '#B68A5A', ko: 'T2 점토 패널 몸통 + 박스창', en: 'T2 Clay panel + box window' },
    T3: { ext: '#50565B', crt: '#8E949A', rev: '#B68A5A', ext2: '#4A4D50', mix: 'h', ko: 'T3 가로 띠 (슬레이트 ↔ 점토)', en: 'T3 Horizontal bands (slate / clay)' },
    T4: { ext: '#4A4D50', crt: '#8A8D8F', rev: '#B68A5A', ext2: '#50565B', mix: 'v', ko: 'T4 세로 띠 (점토 ↔ 슬레이트) + 코너 로지아', en: 'T4 Vertical bands (clay / slate) + corner loggia' }
  });
  const WINDOW_ITEMS = Object.freeze([
    { id: 'U_WALL', ko: '솔리드 벽', en: 'Solid Wall' },
    { id: 'U_BAFFLE', ko: '배플 환기창', en: 'Baffle Slit' },
    { id: 'U_ORIEL', ko: '사선 오리엘', en: 'Oriel Bay' },
    { id: 'U_VENT', ko: '환기창', en: 'Vent Win' },
    { id: 'U_WIN', ko: '표준 창', en: 'Std Window' },
    { id: 'U_WIN_BL', ko: '블라인드 이중창', en: 'Blind Double' },
    { id: 'U_BALC', ko: '돌출 발코니', en: 'Proj Balcony' },
    { id: 'U_LOG', ko: '매입 로지아', en: 'Loggia' },
    { id: 'WIN-SKY', ko: '천창 (Flush)', en: 'Skylight' }
  ]);

  /* 코어 미니 SVG (호스트 shapeSVG 미제공 시 독립 프리뷰용) */
  function renderCoreMiniSVG(id) {
    const isK = id === 'K';
    return (
      '<svg viewBox="0 0 80 50" width="80" height="50" role="img" aria-label="Core ' + esc(id) + '">' +
      '<rect x="1" y="1" width="78" height="48" rx="3" fill="var(--bg,#fafafa)" stroke="var(--line,#ddd)" stroke-width="0.8"/>' +
      '<rect x="' + (isK ? 16 : 12) + '" y="9" width="' + (isK ? 48 : 56) + '" height="32" fill="rgba(220,38,38,0.08)" stroke="#DC2626" stroke-width="1.3"/>' +
      '<rect x="16" y="13" width="18" height="24" fill="none" stroke="#475569" stroke-width="1"/>' +
      '<path d="M16 18 L34 18 M16 23 L34 23 M16 28 L34 28 M16 33 L34 33" stroke="#94A3B8" stroke-width="0.8"/>' +
      '<rect x="42" y="13" width="18" height="14" fill="rgba(37,99,235,0.12)" stroke="#2563EB" stroke-width="1"/>' +
      '<path d="M42 13 L60 27 M60 13 L42 27" stroke="#2563EB" stroke-width="0.7"/>' +
      '<circle cx="51" cy="34" r="3" fill="#EAB308"/>' +
      '</svg>'
    );
  }

  /* 테마 입면 SVG — 사용자 커스텀 마감 색 실시간 오버라이드 지원 */
  function renderThemeElevSVGCustom(themeId, customCols) {
    const base = THEME_DEFAULTS[themeId] || THEME_DEFAULTS.T1;
    const ov = (customCols && customCols[themeId]) || {};
    const ext = ov.ext || base.ext;
    const crt = ov.crt || base.crt;
    const rev = ov.rev || base.rev;
    if (CAT_SVG && !ov.ext && !ov.crt && !ov.rev) {
      return CAT_SVG.renderThemeElevSVG(themeId);
    }
    const W = 132, H = 68;
    let body = '';
    body += '<rect x="2" y="2" width="62" height="52" fill="' + esc(ext) + '" stroke="#222" stroke-width="0.8"/>';
    body += '<rect x="68" y="2" width="62" height="52" fill="' + esc(crt) + '" stroke="#222" stroke-width="0.8"/>';
    if (base.mix === 'h') body += '<rect x="2" y="28" width="62" height="26" fill="' + esc(base.ext2) + '" stroke="#222" stroke-width="0.6"/>';
    if (base.mix === 'v') { body += '<rect x="17" y="2" width="15" height="52" fill="' + esc(base.ext2) + '"/>'; body += '<rect x="47" y="2" width="15" height="52" fill="' + esc(base.ext2) + '"/>'; }
    body += '<line x1="2" y1="28" x2="64" y2="28" stroke="rgba(255,255,255,0.45)" stroke-width="' + (themeId === 'T2' ? '2.2' : '0.8') + '"/>';
    body += '<line x1="68" y1="28" x2="130" y2="28" stroke="rgba(255,255,255,0.45)" stroke-width="0.8"/>';
    const extWins = themeId === 'T1'
      ? [[9, 7, 16, 15], [38, 7, 16, 15], [14, 33, 16, 15], [43, 33, 16, 15]]
      : [[10, 7, 18, 15], [38, 7, 18, 15], [10, 33, 18, 15], [38, 33, 18, 15]];
    extWins.forEach(function (w) {
      body += '<rect x="' + w[0] + '" y="' + w[1] + '" width="' + w[2] + '" height="' + w[3] +
        '" fill="#d7ebf8" stroke="' + esc(rev) + '" stroke-width="' + (themeId === 'T1' || themeId === 'T2' ? '2.2' : '1.2') + '"/>';
      if (themeId === 'T4') {
        body += '<polygon points="' + w[0] + ',' + w[1] + ' ' + (w[0] + 8) + ',' + w[1] + ' ' + (w[0] + 8) + ',' + (w[1] + w[3]) + ' ' + w[0] + ',' + (w[1] + w[3]) + '" fill="#8a9096"/>';
      }
    });
    [[74, 6, 23, 17], [102, 6, 23, 17], [74, 32, 23, 17], [102, 32, 23, 17]].forEach(function (w) {
      body += '<rect x="' + w[0] + '" y="' + w[1] + '" width="' + w[2] + '" height="' + w[3] +
        '" fill="#e3f2fc" stroke="' + esc(rev) + '" stroke-width="1.8"/>';
    });
    body += '<text x="33" y="64" font-size="8" text-anchor="middle" fill="#64748B">Street</text>';
    body += '<text x="99" y="64" font-size="8" text-anchor="middle" fill="#64748B">Court (+600)</text>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(themeId) + '">' + body + '</svg>';
  }

  /* 창호 4뷰(아이소·평면·입면·단면) 상세 모달 HTML — window-schedule.js 연동 */
  function renderWindowDetailModalHTML(code, opts, lang) {
    const l = lang || (I18N ? I18N.getLang() : 'ko');
    const item = WINDOW_ITEMS.find(function (x) { return x.id === code; }) || WINDOW_ITEMS[4];
    const planSvg = CAT_SVG ? CAT_SVG.renderSubModSVG(code, opts) : '';
    const hasWS = !!(WIN_SCHED && typeof WIN_SCHED.renderScheduleSVG === 'function');
    let detailSvg = '';
    if (hasWS) {
      try {
        const modDef = {
          code: code,
          width: code === 'WIN-SKY' ? 900 : (code === 'U_BALC' ? 3000 : (code === 'U_LOG' ? 3600 : 1800)),
          height: 2200,
          alpha: (opts && opts.alpha) || 30,
          flip: (opts && opts.flip) || 'R',
          count: 1,
          theme: (opts && opts.theme) || 'T1'
        };
        if (typeof WIN_SCHED.renderModuleColumnSVG === 'function') {
          detailSvg = WIN_SCHED.renderModuleColumnSVG(modDef, { lang: l, showColor: true });
        }
      } catch (e) {}
    }
    if (!detailSvg) {
      /* 4뷰 컴팩트 벡터 요약 (Iso / Plan / Elev / Section) */
      detailSvg =
        '<div class="cat-4v-grid">' +
        '<div class="cat-4v-cell"><small>1. Isometric (30°/60°)</small>' +
        '<svg viewBox="0 0 120 76" width="120" height="76"><polygon points="60,8 106,28 106,62 60,72 14,52 14,18" fill="rgba(37,99,235,0.08)" stroke="#334155" stroke-width="1.2"/>' +
        '<polygon points="34,20 84,36 84,60 34,44" fill="rgba(126,196,232,0.4)" stroke="#2563EB" stroke-width="1.2"/>' +
        '<line x1="60" y1="8" x2="60" y2="72" stroke="#94A3B8" stroke-width="0.7" stroke-dasharray="3 2"/></svg></div>' +
        '<div class="cat-4v-cell"><small>2. Plan (Two-Line 1:50)</small>' + planSvg + '</div>' +
        '<div class="cat-4v-cell"><small>3. Elevation (H=2,200mm)</small>' +
        '<svg viewBox="0 0 120 76" width="120" height="76"><rect x="18" y="8" width="84" height="60" fill="none" stroke="#1E293B" stroke-width="1.4"/>' +
        '<rect x="24" y="14" width="72" height="48" fill="rgba(126,196,232,0.32)" stroke="#2563EB" stroke-width="1"/>' +
        '<line x1="60" y1="14" x2="60" y2="62" stroke="#334155" stroke-width="1"/></svg></div>' +
        '<div class="cat-4v-cell"><small>4. Section (Wall 300mm)</small>' +
        '<svg viewBox="0 0 120 76" width="120" height="76"><rect x="44" y="4" width="22" height="14" fill="rgba(30,41,59,0.28)" stroke="#1E293B" stroke-width="1.3"/>' +
        '<rect x="44" y="54" width="22" height="18" fill="rgba(30,41,59,0.28)" stroke="#1E293B" stroke-width="1.3"/>' +
        '<line x1="53" y1="18" x2="53" y2="54" stroke="#2563EB" stroke-width="2"/><line x1="57" y1="18" x2="57" y2="54" stroke="#2563EB" stroke-width="1.2"/></svg></div>' +
        '</div>';
    }
    return (
      '<div class="cat-modal-box" role="dialog" aria-modal="true">' +
      '<div class="cat-modal-hd"><strong>' + esc(code) + ' · ' + esc(l === 'en' ? item.en : item.ko) + '</strong>' +
      '<button type="button" class="cat-modal-x" data-cat-close>' + esc(tk('cat.close', l)) + '</button></div>' +
      '<div class="cat-modal-bd">' + detailSvg + '</div>' +
      '<p class="note">Fine-Line SSOT 0.35–0.05mm · 600/900mm module lock · head 2,200mm</p>' +
      '</div>'
    );
  }

  /* =========================================================================
   * 통합 카탈로그 패널 렌더러 (7종 서브필 본문)
   * ========================================================================= */
  function renderCatalogPanelHTML(subTab, state, opts) {
    const o = opts || {};
    const l = o.lang || (I18N ? I18N.getLang() : 'ko');
    const st = state || {};
    const sub = subTab || 'core';

    if (sub === 'core') {
      return '<div class="cat-grid g2">' + CORE_ITEMS.map(function (c) {
        const svg = typeof o.coreSvgFn === 'function' ? o.coreSvgFn(c.id) : renderCoreMiniSVG(c.id);
        const on = st.core === c.id;
        return '<button type="button" class="cat-card' + (on ? ' on' : '') + '" data-cat-pick="core:' + c.id + '">' +
          svg + '<b>' + esc(l === 'en' ? c.name.en : c.name.ko) + '</b><small>' + esc(c.dim) + '</small></button>';
      }).join('') + '</div>';
    }

    if (sub === 'balc') {
      return '<div class="cat-grid g2">' + BALC_ITEMS.map(function (k) {
        const svg = CAT_SVG ? CAT_SVG.renderBalcSVG(k) : '';
        const on = (st.balc || 'C_IN') === k;
        return '<button type="button" class="cat-card' + (on ? ' on' : '') + '" data-cat-pick="balc:' + k + '">' +
          svg + '<b>' + esc(k) + '</b></button>';
      }).join('') + '</div>';
    }

    if (sub === 'room') {
      return '<div class="cat-chips">' + ROOM_ITEMS.map(function (r) {
        const on = st.room === r.id;
        return '<button type="button" class="cat-rchip' + (on ? ' on' : '') + '" data-cat-pick="room:' + r.id + '">' +
          '<b>' + esc(l === 'en' ? r.en : r.ko) + '</b><small>' + esc(r.id) + '</small></button>';
      }).join('') + '</div>';
    }

    if (sub === 'plinth') {
      return '<div class="cat-grid g1">' + PLINTH_ITEMS.map(function (p) {
        const svg = CAT_SVG ? CAT_SVG.renderPlinthSVG(p.id) : '';
        const on = (st.plinth || 'P1') === p.id;
        return '<button type="button" class="cat-card row' + (on ? ' on' : '') + '" data-cat-pick="plinth:' + p.id + '">' +
          svg + '<span><b>' + esc(l === 'en' ? p.en : p.ko) + '</b></span></button>';
      }).join('') + '</div>';
    }

    if (sub === 'roof') {
      return '<div class="cat-grid g3">' + ROOF_ITEMS.map(function (k) {
        const svg = CAT_SVG ? CAT_SVG.renderRoofSVG(k) : '';
        const on = (st.roof || 'ASYM') === k;
        return '<button type="button" class="cat-card' + (on ? ' on' : '') + '" data-cat-pick="roof:' + k + '">' +
          svg + '<b>' + esc(k) + '</b></button>';
      }).join('') + '</div>';
    }

    if (sub === 'theme') {
      const cust = st.themeColors || {};
      return '<div class="cat-grid g1">' + Object.keys(THEME_DEFAULTS).map(function (tid) {
        const d = THEME_DEFAULTS[tid];
        const ov = cust[tid] || {};
        const on = (st.theme || 'T1') === tid;
        return '<div class="cat-card theme' + (on ? ' on' : '') + '">' +
          '<button type="button" class="cat-th-pick" data-cat-pick="theme:' + tid + '">' +
          renderThemeElevSVGCustom(tid, cust) +
          '<b>' + esc(l === 'en' ? d.en : d.ko) + '</b></button>' +
          '<div class="cat-th-cols">' +
          '<label>Ext <input type="color" data-cat-thcol="' + tid + ':ext" value="' + esc(ov.ext || d.ext) + '"></label>' +
          '<label>Crt <input type="color" data-cat-thcol="' + tid + ':crt" value="' + esc(ov.crt || d.crt) + '"></label>' +
          '<label>Rev <input type="color" data-cat-thcol="' + tid + ':rev" value="' + esc(ov.rev || d.rev) + '"></label>' +
          '</div></div>';
      }).join('') + '</div>';
    }

    /* window (8종 서브-모듈 + WIN-SKY + 🔍 4뷰 상세 버튼) */
    return '<div class="cat-grid g2">' + WINDOW_ITEMS.map(function (w) {
      const svg = CAT_SVG ? CAT_SVG.renderSubModSVG(w.id) : '';
      const on = st.window === w.id;
      return '<div class="cat-card win' + (on ? ' on' : '') + '">' +
        '<button type="button" class="cat-win-pick" data-cat-pick="window:' + w.id + '">' +
        svg + '<b>' + esc(w.id) + '</b><small>' + esc(l === 'en' ? w.en : w.ko) + '</small></button>' +
        '<button type="button" class="cat-zoom" data-cat-4v="' + w.id + '" title="' + esc(tk('cat.detail4v', l)) + '">🔍</button>' +
        '</div>';
    }).join('') + '</div>';
  }

  return Object.freeze({
    SUB_TABS: SUB_TABS,
    STEP_TO_SUB: STEP_TO_SUB,
    CORE_ITEMS: CORE_ITEMS,
    BALC_ITEMS: BALC_ITEMS,
    ROOM_ITEMS: ROOM_ITEMS,
    PLINTH_ITEMS: PLINTH_ITEMS,
    ROOF_ITEMS: ROOF_ITEMS,
    THEME_DEFAULTS: THEME_DEFAULTS,
    WINDOW_ITEMS: WINDOW_ITEMS,
    renderCoreMiniSVG: renderCoreMiniSVG,
    renderThemeElevSVGCustom: renderThemeElevSVGCustom,
    renderWindowDetailModalHTML: renderWindowDetailModalHTML,
    renderCatalogPanelHTML: renderCatalogPanelHTML
  });
});
