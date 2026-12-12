/**
 * ui-stepper-v2.js — W8 이후 UI 전면 개편 0~7단계 통합 스테퍼 · 32종 선화 SVG · DAG 실행 · 1줄 명령/뷰 미니바
 * 상태: ai-draft (neon), 2026-12-08
 * 근거: tools/core-planner/neon/out/ui-overhaul-plan.md §2 · §3-2
 *
 * 의존성 0 순수 JS 모듈 (Node CommonJS + 브라우저 window.UI_STEPPER_V2 공용).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./ui-i18n.js'));
  } else {
    root.UI_STEPPER_V2 = factory(root.UI_I18N || null);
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

  /* =========================================================================
   * 1. 선화 SVG 아이콘 팩 (16x16 viewBox, stroke 1.4, currentColor)
   * ========================================================================= */
  const ICONS = Object.freeze({
    /* 0~7 단계 헤더 아이콘 */
    st0: 'M8 2 L14 5 L12 13 L3 12 L2 5 Z M8 5 L9.5 8 L8 11 L6.5 8 Z',
    st1: 'M2 13 L2 3 L14 13 Z M5 10 L5 7 L9 10 Z',
    st2: 'M3 13 L13 13 M4 10 L12 10 L12 13 L4 13 Z M5 7 L11 7 L11 10 L5 10 Z M6 4 L10 4 L10 7 L6 7 Z',
    st3: 'M2 3 L14 3 L14 13 L2 13 Z M7 3 L7 13 M7 8 L14 8 M2 8 L5 8',
    st4: 'M2 13 L14 13 M2 5 L14 5 M4 5 L4 13 M8 5 L8 13 M12 5 L12 13 M2 3 L14 3',
    st5: 'M4 13 L4 3 L9 3 C11 3 12 4.2 12 6 C12 7.8 11 9 9 9 L4 9 M2 14 L14 11',
    st6: 'M8 2 L14 5.5 L14 11.5 L8 14.5 L2 11.5 L2 5.5 Z M8 8 L14 5.5 M8 8 L2 5.5 M8 8 L8 14.5',
    st7: 'M3 10 L3 13 L13 13 L13 10 M8 10 L8 2 M5 5 L8 2 L11 5',
    st8: 'M8 14 L8 8 M8 10 L5 7 M8 9 L11 6 M8 2 A4.5 4 0 1 0 8.01 2 M3 14 L13 14',
    tree: 'M8 14 L8 8 M8 10 L5.5 7.5 M8 9 L10.5 6.5 M8 2.5 A3.8 3.3 0 1 0 8.01 2.5',
    lamp: 'M5 14 L5 3 L11 3 M11 3 L11 5 M9.5 5 L12.5 5 M3 14 L7 14',
    siteplan: 'M2 3 L14 3 L14 13 L2 13 Z M5 6 L10 6 L10 10 L5 10 Z M2 11 L5 10',
    guide: 'M2 3 L14 3 L14 13 L2 13 Z M2 6 L14 6 M5 3 L5 13 M8 9 L12 9 M8 11 L11 11',

    /* 32개 칩 + 공통 아이콘 */
    default: 'M8 2 L9.5 6.5 L14 8 L9.5 9.5 L8 14 L6.5 9.5 L2 8 L6.5 6.5 Z',
    import: 'M2 5 L6 5 L7.5 3.5 L14 3.5 L14 12.5 L2 12.5 Z M8 10.5 L8 6.5 M6 8.5 L8 6.5 L10 8.5',
    draw: 'M2 13 L6 4 L11 9 L14 3',
    saves: 'M4 2 L12 2 L12 14 L8 11 L4 14 Z',
    move: 'M8 2 L8 14 M2 8 L14 8 M6 4 L8 2 L10 4 M6 12 L8 14 L10 12 M4 6 L2 8 L4 10 M12 6 L14 8 L12 10',
    push: 'M3 4 L3 12 M6 8 L13 8 M10 5 L13 8 L10 11',
    gld: 'M2 12 L14 7 M2 4 L14 4 M2 2 L2 6 M14 2 L14 6',
    core: 'M3 3 L13 3 L13 13 L3 13 Z M3 8 L8 8 L8 13 M9 5 L12 5 L12 11 L9 11 Z',
    opt: 'M3 13 L3 9 M7 13 L7 6 M11 13 L11 3 M2 13 L14 13',
    floors: 'M3 12 L13 12 M3 9 L13 9 M3 6 L13 6 M3 3 L13 3',
    mix: 'M2 3 L14 3 L14 13 L2 13 Z M6 3 L6 13 M11 3 L11 13 M6 8 L11 8',
    balc: 'M2 4 L14 4 M4 4 L4 11 L12 11 L12 4 M6 7 L10 7',
    wall: 'M2 5 L14 5 M2 11 L14 11 M5 5 L5 11 M11 5 L11 11',
    win: 'M2 4 L14 4 L14 12 L2 12 Z M5 4 L5 12 M11 4 L11 12 M5 8 L11 8',
    room: 'M2 3 L14 3 L14 13 L2 13 Z M8 3 L8 13 M2 8 L8 8',
    edxf: 'M3 5 L13 5 M10 2.5 L13 5 L10 7.5 M13 11 L3 11 M6 8.5 L3 11 L6 13.5',
    ceil: 'M8 2 L8 14 M5 5 L8 2 L11 5 M5 11 L8 14 L11 11 M3 2 L13 2 M3 14 L13 14',
    shop: 'M2 8 L14 8 M5 5 L2 8 L5 11 M11 5 L14 8 L11 11 M2 3 L2 13 M14 3 L14 13',
    plinth: 'M2 13 L14 13 M3 13 L3 7 C3 5 5 4 8 4 C11 4 13 5 13 7 L13 13 M6 13 L6 9 C6 7.5 10 7.5 10 9 L10 13',
    pubv: 'M1.5 8 C3.5 4.5 6 3.5 8 3.5 C10 3.5 12.5 4.5 14.5 8 C12.5 11.5 10 12.5 8 12.5 C6 12.5 3.5 11.5 1.5 8 Z M8 6 A2 2 0 1 0 8 10 A2 2 0 1 0 8 6',
    b1b2: 'M2 5 L14 5 M2 10 L14 10 M8 2 L8 14 M6 12 L8 14 L10 12',
    ramp: 'M2 12 L13 5 M9 5 L13 5 L13 9 M2 13 L14 13',
    loop: 'M4 5 L12 5 C13.5 5 14 6 14 8 C14 10 13.5 11 12 11 L4 11 C2.5 11 2 10 2 8 C2 6 2.5 5 4 5 Z M9 3 L11 5 L9 7',
    parklaw: 'M3 3 L13 3 L13 13 L3 13 Z M5 7 L7 9 L11 5 M5 11 L11 11',
    sec: 'M2 8 L14 8 M4 5 L4 8 M12 5 L12 8 M3 4 L5 4 M11 4 L13 4',
    roof: 'M2 11 L8 4 L14 11 M4 9 L4 13 L12 13 L12 9',
    theme: 'M3 3 L13 3 L13 13 L3 13 Z M8 3 L8 13 M3 8 L13 8',
    submod: 'M2 3 L14 3 L14 13 L2 13 Z M6 3 L6 13 M10 3 L10 13 M2 8 L14 8',
    dxf: 'M3 2 L10 2 L13 5 L13 14 L3 14 Z M5 8 L11 8 M5 11 L9 11',
    '3dm': 'M8 2 L14 5 L14 11 L8 14 L2 11 L2 5 Z M8 8 L14 5 M8 8 L2 5 M8 8 L8 14',
    csv: 'M2 3 L14 3 L14 13 L2 13 Z M2 6.5 L14 6.5 M2 10 L14 10 M6 3 L6 13 M10 3 L10 13',
    img: 'M2 3 L14 3 L14 13 L2 13 Z M3 11 L6.5 7.5 L9.5 10.5 L11.5 8.5 L13 10.5 M5.5 6 A1 1 0 1 0 5.5 6.01',

    /* 공통 유틸 아이콘 */
    ds: 'M2 12 L14 4 M3 9 L5 13 M11 3 L13 7',
    area: 'M3 3 L13 3 L13 13 L3 13 Z M3 8 L13 8 M8 3 L8 13',
    ze: 'M2 6 L2 2 L6 2 M10 2 L14 2 L14 6 M14 10 L14 14 L10 14 M6 14 L2 14 L2 10',
    undo: 'M5 5 L2 8 L5 11 M2 8 L10 8 C12.5 8 14 9.5 14 11.5 C14 13 12.5 14 10.5 14',
    redo: 'M11 5 L14 8 L11 11 M14 8 L6 8 C3.5 8 2 9.5 2 11.5 C2 13 3.5 14 5.5 14',
    recalc: 'M13 8 A5 5 0 1 1 11.5 4.5 M11.5 2 L11.5 5 L8.5 5',
    play: 'M5 3.5 L12.5 8 L5 12.5 Z',
    stop: 'M4 4 L12 4 L12 12 L4 12 Z',
    lock: 'M4.5 7.5 L11.5 7.5 L11.5 13.5 L4.5 13.5 Z M6 7.5 L6 5.2 C6 3.8 7 3 8 3 C9 3 10 3.8 10 5.2 L10 7.5',
    unlock: 'M4.5 7.5 L11.5 7.5 L11.5 13.5 L4.5 13.5 Z M6 7.5 L6 5.2 C6 3.8 7 3 8 3 C9 3 9.8 3.6 10 4.5',
    edgeuse: 'M2 3 L14 3 L14 13 L2 13 Z M2 3 L6 7 M14 3 L10 7',
    cores: 'M3 3 L7 3 L7 7 L3 7 Z M9 3 L13 3 L13 7 L9 7 Z M3 9 L7 9 L7 13 L3 13 Z M9 9 L13 9 L13 13 L9 13 Z',
    fast: 'M9 2 L4 9 L8 9 L7 14 L12 7 L8 7 Z',
    furn: 'M3 8 L13 8 L13 12 L3 12 Z M4 8 L4 5 L12 5 L12 8 M4 12 L4 14 M12 12 L12 14',
    color: 'M8 2.5 C4.5 2.5 2.5 5 2.5 8 C2.5 11 4.5 13.5 8 13.5 C9.2 13.5 10 12.8 10 12 C10 11.2 9.4 10.7 10 10 C10.6 9.3 13.5 10 13.5 7.5 C13.5 4.5 11 2.5 8 2.5 Z',
    help: 'M6 6 C6 4.3 7.2 3.5 8.5 3.5 C9.8 3.5 11 4.3 11 5.6 C11 7 9 7.5 8.5 9 M8.5 12 L8.5 12.5'
  });

  function renderIconSVG(iconId, size) {
    const s = size || 12;
    const d = ICONS[iconId] || ICONS.help;
    return (
      '<svg viewBox="0 0 16 16" width="' + s + '" height="' + s +
      '" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="' + d + '"/></svg>'
    );
  }

  /* =========================================================================
   * 2. 0~7단계 스키마 (W-A: 중립 + 2색 그라데이션 · 4 지하주차 → 5 공공층 · 2x2 칩)
   * ========================================================================= */
  const STEPS_0_7 = Object.freeze([
    {
      step: 0, node: 'N0', role: 'start', lane: 'main', color: '#64748B', icon: 'st0',
      titleKey: 'step.0.title', shortKey: 'step.0.short', defaultView: 'site',
      chips: [
        { id: 'default', kind: 'cmd', icon: 'default', labelKey: 'chip.default', cmd: 'example', requires: [] },
        { id: 'import', kind: 'cmd', icon: 'import', labelKey: 'chip.import', cmd: 'openfile', requires: [] },
        { id: 'saves', kind: 'prop', icon: 'saves', labelKey: 'chip.saves', jump: { tab: 'review', sub: 'saves' }, requires: [] }
      ]
    },
    {
      step: 1, node: 'N1', role: 'core', lane: 'main', color: '#60A5FA', icon: 'st1',
      titleKey: 'step.1.title', shortKey: 'step.1.short', defaultView: 'plan:base',
      chips: [
        { id: 'edgeuse', kind: 'prop', icon: 'edgeuse', labelKey: 'chip.edgeuse', jump: { tab: 'step', sub: 'core', anchor: 's1_com0' }, requires: [] },
        { id: 'gld', kind: 'prop', icon: 'gld', labelKey: 'chip.gld', jump: { tab: 'step', sub: 'core', anchor: 's1_gl' }, requires: [] },
        { id: 'cores', kind: 'prop', icon: 'cores', labelKey: 'chip.cores', jump: { tab: 'step', sub: 'core', anchor: 's1_nc' }, requires: [] },
        { id: 'core', kind: 'cat', icon: 'core', labelKey: 'chip.core', jump: { tab: 'catalog', sub: 'core' }, requires: [] }
      ]
    },
    {
      step: 2, node: 'N2', role: 'core', lane: 'main', color: '#3B82F6', icon: 'st2',
      titleKey: 'step.2.title', shortKey: 'step.2.short', defaultView: 'plan:base',
      chips: [
        { id: 'floors', kind: 'prop', icon: 'floors', labelKey: 'chip.floors', jump: { tab: 'step', sub: 'core', anchor: 's2_maxF' }, requires: [] },
        { id: 'mix', kind: 'prop', icon: 'mix', labelKey: 'chip.mix', jump: { tab: 'step', sub: 'core', anchor: 's2_fit' }, requires: [] },
        { id: 'opt', kind: 'cmd', icon: 'opt', labelKey: 'chip.opt', cmd: 'massOptApply', requires: ['hasUnits'] },
        { id: 'balc', kind: 'cat', icon: 'balc', labelKey: 'chip.balc', jump: { tab: 'catalog', sub: 'balc' }, requires: [] }
      ]
    },
    {
      step: 3, node: 'N3', role: 'core', lane: 'top', color: '#2563EB', icon: 'st3',
      titleKey: 'step.3.title', shortKey: 'step.3.short', defaultView: 'plan:base',
      chips: [
        { id: 'fast', kind: 'prop', icon: 'fast', labelKey: 'chip.fast', jump: { tab: 'step', sub: 'core', anchor: 's3_fast' }, requires: [] },
        { id: 'furn', kind: 'prop', icon: 'furn', labelKey: 'chip.furn', jump: { tab: 'step', sub: 'core', anchor: 's3_furn' }, requires: [] },
        { id: 'room', kind: 'cat', icon: 'room', labelKey: 'chip.room', cmd: 'rk', jump: { tab: 'catalog', sub: 'room' }, requires: ['hasRooms'] }
      ]
    },
    {
      step: 4, node: 'N5', role: 'branch', lane: 'bot', color: '#14B8A6', icon: 'st5',
      titleKey: 'step.4.title', shortKey: 'step.4.short', defaultView: 'plan:b1',
      chips: [
        { id: 'ramp', kind: 'prop', icon: 'ramp', labelKey: 'chip.ramp', jump: { tab: 'step', sub: 'core', anchor: 's5_ramp' }, requires: [] },
        { id: 'loop', kind: 'prop', icon: 'loop', labelKey: 'chip.loop', jump: { tab: 'step', sub: 'core', anchor: 's5_loop' }, requires: [] },
        { id: 'b1b2', kind: 'cmd', icon: 'b1b2', labelKey: 'chip.b1b2', cmd: 'toggleB1B2', requires: [] },
        { id: 'parklaw', kind: 'prop', icon: 'parklaw', labelKey: 'chip.parklaw', jump: { tab: 'review', sub: 'rules', anchor: 'parking' }, requires: [] }
      ]
    },
    {
      step: 5, node: 'N4', role: 'branch', lane: 'bot', color: '#0F766E', icon: 'st4',
      titleKey: 'step.5.title', shortKey: 'step.5.short', defaultView: 'plan:1',
      chips: [
        { id: 'ceil', kind: 'prop', icon: 'ceil', labelKey: 'chip.ceil', jump: { tab: 'step', sub: 'core', anchor: 's4_ceil' }, requires: [] },
        { id: 'shop', kind: 'prop', icon: 'shop', labelKey: 'chip.shop', jump: { tab: 'step', sub: 'core', anchor: 's4_shopD' }, requires: [] },
        { id: 'plinth', kind: 'cat', icon: 'plinth', labelKey: 'chip.plinth', jump: { tab: 'catalog', sub: 'plinth' }, requires: [] },
        { id: 'pubv', kind: 'prop', icon: 'pubv', labelKey: 'chip.pubv', jump: { tab: 'layers', sub: '2d', anchor: '04_pub' }, requires: [] }
      ]
    },
    {
      step: 6, node: 'N6', role: 'core', lane: 'main', color: '#1D4ED8', icon: 'st6',
      titleKey: 'step.6.title', shortKey: 'step.6.short', defaultView: 'keep',
      chips: [
        { id: 'roof', kind: 'cat', icon: 'roof', labelKey: 'chip.roof', jump: { tab: 'catalog', sub: 'roof' }, requires: [] },
        { id: 'theme', kind: 'cat', icon: 'theme', labelKey: 'chip.theme', jump: { tab: 'catalog', sub: 'theme' }, requires: [] },
        { id: 'submod', kind: 'cat', icon: 'submod', labelKey: 'chip.submod', cmd: 'wk', jump: { tab: 'catalog', sub: 'window' }, requires: [] },
        { id: 'color', kind: 'prop', icon: 'color', labelKey: 'chip.color', jump: { tab: 'step', sub: 'core', anchor: 's6_theme' }, requires: [] }
      ]
    },
    {
      step: 7, node: 'N7', role: 'export', lane: 'main', color: '#475569', icon: 'st7',
      titleKey: 'step.7.title', shortKey: 'step.7.short', defaultView: 'keep',
      chips: [
        { id: 'dxf', kind: 'cmd', icon: 'dxf', labelKey: 'chip.dxf', cmd: 'dxfall', requires: ['hasClosedRing'] },
        { id: '3dm', kind: 'cmd', icon: '3dm', labelKey: 'chip.3dm', cmd: 'export3dm', requires: ['hasUnits'] },
        { id: 'csv', kind: 'cmd', icon: 'csv', labelKey: 'chip.csv', cmd: 'csv', requires: ['hasUnits'] },
        { id: 'img', kind: 'cmd', icon: 'img', labelKey: 'chip.img', cmd: 'png', requires: [] }
      ]
    },
    {
      /* D-734 (mine 2026-12-12): 조경 · 외부 = 내부 번호 8, 화면 번호 7 (파사드 뒤 · 내보내기 앞) */
      step: 8, node: 'N8', role: 'core', lane: 'main', color: '#15803D', icon: 'st8',
      titleKey: 'step.8.title', shortKey: 'step.8.short', defaultView: 'site',
      chips: [
        { id: 'tree', kind: 'prop', icon: 'tree', labelKey: 'chip.tree', jump: { tab: 'step', sub: 'core', anchor: 's8_tree' }, requires: [] },
        { id: 'lamp', kind: 'prop', icon: 'lamp', labelKey: 'chip.lamp', jump: { tab: 'step', sub: 'core', anchor: 's8_lamp' }, requires: [] },
        { id: 'siteplan', kind: 'cmd', icon: 'siteplan', labelKey: 'chip.siteplan', cmd: 'viewSite', requires: ['hasClosedRing'] },
        { id: 'guide', kind: 'cmd', icon: 'guide', labelKey: 'chip.guide', cmd: 'viewGuide', requires: ['hasClosedRing'] }
      ]
    }
  ]);

  /* D-734: 화면 번호 (내부 0–8 → 보이는 번호). 0 = 카드 없음 (시작 모드), 8 조경 → 7, 7 내보내기 → 8 */
  function dispNum(s) { return s === 8 ? 7 : s === 7 ? 8 : s; }
  function isCalcStep(s) { return (s >= 1 && s <= 6) || s === 8; }
  const DISPLAY_ORDER = Object.freeze([1, 2, 3, 4, 5, 6, 8, 7]);

  /* =========================================================================
   * 3. 병렬 DAG 무효화 & 실행 계획기 (W-A: 3 세대평면 ∥ 4 지하주차 → 5 공공층)
   * ========================================================================= */
  const DAG_DOWNSTREAM = Object.freeze({
    1: [1, 2, 3, 4, 5, 6, 8],
    2: [2, 3, 4, 5, 6],
    3: [3, 6],
    4: [4, 5, 6],
    5: [5, 6],
    6: [6],
    8: [8]
  });

  const DAG_PREREQ = Object.freeze({
    1: [],
    2: [1],
    3: [1, 2],
    4: [1, 2],
    5: [1, 2, 4],
    6: [1, 2, 3, 4, 5],
    8: [1]
  });

  function invalidateFromStep(dirtyMap, changedStep) {
    const next = Object.assign({}, dirtyMap);
    const affected = DAG_DOWNSTREAM[changedStep] || [];
    affected.forEach(function (s) { next[s] = true; });
    return next;
  }

  /**
   * 0~7단계 실행 버튼 클릭 시 수행할 액션 산출 (잠긴 선행 단계는 이미 계산된 경우 건너뜀)
   */
  function planStepAction(targetStep, st, opts) {
    const o = opts || {};
    const verdicts = (st && st.verdicts) || {};
    const dirty = (st && st.dirty) || {};
    const locked = (st && st.locked) || {};
    if (targetStep === 0) return { action: 'start', step: 0, chain: [] };
    if (targetStep === 7) {
      const missing = [1, 2, 3, 4, 5, 6].filter(function (s) { return !verdicts[s] || dirty[s]; });
      return { action: 'export', step: 7, chain: [], pendingUpstream: missing };
    }
    if (locked[targetStep] && verdicts[targetStep] && !dirty[targetStep]) {
      return { action: 'locked', step: targetStep, chain: [] };
    }
    const prereqs = DAG_PREREQ[targetStep] || [];
    const chain = [];
    prereqs.forEach(function (p) {
      if (locked[p] && verdicts[p]) return;
      if (!verdicts[p] || dirty[p]) chain.push(p);
    });
    const selfNeeds = !!o.force || !verdicts[targetStep] || !!dirty[targetStep];
    if (selfNeeds && !locked[targetStep]) chain.push(targetStep);

    if (chain.length === 0) {
      return { action: 'switch', step: targetStep, chain: [] };
    }
    return {
      action: o.force ? 'force_recalc' : 'compute_chain',
      step: targetStep,
      chain: chain
    };
  }

  function isChipEnabled(chip, appState) {
    const reqs = chip.requires || [];
    if (!reqs.length) return true;
    const s = appState || {};
    for (let i = 0; i < reqs.length; i++) {
      if (!s[reqs[i]]) return false;
    }
    return true;
  }

  /* =========================================================================
   * 4. 0~7 이펙터 페달보드 HTML 렌더러 (가로 페달 + 2×2 그리드 + 4상태 SVG 케이블)
   * ========================================================================= */
  function cableState(fromS, toS, st) {
    const verdicts = st.verdicts || {};
    const dirty = st.dirty || {};
    const running = st.runningStep || -1;
    if (running === toS || running === fromS) return 'run';
    if (isCalcStep(toS) && dirty[toS]) return 'broken';
    const fromDone = fromS === 0 ? !!(st.appState && st.appState.hasClosedRing) : !!verdicts[fromS];
    const toDone = toS === 7 ? [1, 2, 3, 4, 5, 6].every(function (k) { return !!verdicts[k] && !dirty[k]; }) : (!!verdicts[toS] && !dirty[toS]);
    if (fromDone && toDone) return 'done';
    if (fromDone) return 'ready';
    return 'idle';
  }

  function renderCableSVG(state, color) {
    const cls = 'stp-cable st-' + state;
    const col = color || 'var(--accent)';
    const xMark = state === 'broken'
      ? '<circle cx="10" cy="10" r="6" fill="var(--panel)" stroke="var(--err)" stroke-width="1.3"/><path d="M7.5 7.5 L12.5 12.5 M12.5 7.5 L7.5 12.5" stroke="var(--err)" stroke-width="1.5" stroke-linecap="round"/>'
      : '';
    return (
      '<div class="' + cls + '" style="--cc:' + col + '" aria-hidden="true">' +
      '<svg viewBox="0 0 20 20" preserveAspectRatio="none">' +
      '<line class="cb-bg" x1="0" y1="10" x2="20" y2="10"/>' +
      '<line class="cb-fg" x1="0" y1="10" x2="20" y2="10"/>' +
      xMark + '</svg></div>'
    );
  }

  function computeNextStep(st) {
    const verdicts = st.verdicts || {};
    const dirty = st.dirty || {};
    const app = st.appState || {};
    if (!app.hasClosedRing) return 0;
    if (!verdicts[1] || dirty[1]) return 1;
    if (!verdicts[2] || dirty[2]) return 2;
    const s3ok = !!verdicts[3] && !dirty[3];
    const s4ok = !!verdicts[4] && !dirty[4];
    const s5ok = !!verdicts[5] && !dirty[5];
    if (!s3ok) return 3;
    if (!s4ok) return 4;
    if (!s5ok) return 5;
    if (!verdicts[6] || dirty[6]) return 6;
    if (!verdicts[8] || dirty[8]) return 8;
    return 7;
  }

  function renderCard(S, st, o, lang, nextStep) {
    const active = st.activeStep != null ? st.activeStep : 1;
    const verdicts = st.verdicts || {};
    const dirty = st.dirty || {};
    const locked = st.locked || {};
    const warnHints = st.warnHints || {};
    const running = st.runningStep || -1;
    const progress = st.progress != null ? st.progress : 0;
    const appState = st.appState || {};
    const guideChipIdx = (st.guideChipIdx && st.guideChipIdx[S.step]) || 0;

    const isOn = active === S.step;
    const isRun = running === S.step;
    const isDirty = !!dirty[S.step] && isCalcStep(S.step);
    const isLock = !!locked[S.step] && isCalcStep(S.step);
    const isNext = nextStep === S.step && running < 0;
    const v = verdicts[S.step] || (S.step === 0 || S.step === 7 ? '' : 'IDLE');
    const title = tk(o.mode === 'mobile' ? S.shortKey : S.titleKey, lang);

    let badgeHtml = '';
    if (isRun) {
      badgeHtml = '<span class="stp-bdg run">' + Math.round(progress) + '%</span>';
    } else if (isDirty) {
      badgeHtml = '<span class="stp-bdg dirty" title="' + esc(tk('badge.dirty', lang)) + '">×</span>';
    } else if (v === 'PASS') {
      badgeHtml = '<span class="stp-bdg ok">PASS</span>';
    } else if (v === 'WARN') {
      const wh = warnHints[S.step] || tk('badge.warn', lang);
      badgeHtml = '<button type="button" class="stp-bdg warn" data-stp-warn="' + S.step + '" title="' + esc(wh) + '">WARN</button>';
    } else if (isCalcStep(S.step)) {
      badgeHtml = '<span class="stp-bdg idle">—</span>';
    }

    let barHtml = '';
    if (isCalcStep(S.step) && o.mode === '2x4') {
      const runHi = isNext && guideChipIdx >= S.chips.length ? ' next-hi' : '';
      const runBtn = isRun
        ? '<button type="button" class="stp-act stop" data-stp-stop="' + S.step + '" title="' + esc(tk('stepper.stop', lang)) + '">' + renderIconSVG('stop', 10) + '<span>' + esc(tk('stepper.stopShort', lang)) + '</span></button>'
        : (v === 'PASS' || v === 'WARN' || isDirty
          ? '<button type="button" class="stp-act recalc' + runHi + '" data-stp-recalc="' + S.step + '" title="' + esc(tk('stepper.recalc', lang)) + '">' + renderIconSVG('recalc', 10) + '<span>' + esc(tk('stepper.recalcShort', lang)) + '</span></button>'
          : '<button type="button" class="stp-act play' + runHi + '" data-stp-run="' + S.step + '" title="' + esc(tk('stepper.run', lang)) + '">' + renderIconSVG('play', 10) + '<span>' + esc(tk('stepper.runShort', lang)) + '</span></button>');
      const lockBtn =
        '<button type="button" class="stp-lock' + (isLock ? ' on' : '') + '" data-stp-lock="' + S.step + '" aria-pressed="' + (isLock ? 'true' : 'false') + '" title="' + esc(tk(isLock ? 'stepper.unlock' : 'stepper.lock', lang)) + '">' +
        renderIconSVG(isLock ? 'lock' : 'unlock', 10) + '</button>';
      barHtml = '<div class="stp-bar">' + runBtn + lockBtn + '</div>';
    } else if (isCalcStep(S.step)) {
      barHtml = isRun
        ? '<button type="button" class="stp-mini-act stop" data-stp-stop="' + S.step + '" title="' + esc(tk('stepper.stop', lang)) + '">' + renderIconSVG('stop', 10) + '</button>'
        : '<button type="button" class="stp-mini-act" data-stp-recalc="' + S.step + '" title="' + esc(tk('stepper.recalc', lang)) + '">' + renderIconSVG('recalc', 10) + '</button>';
    }

    const chipsHtml = (o.mode === '2x4')
      ? '<div class="stp-chips n' + S.chips.length + '">' + S.chips.map(function (c, idx) {
          const en = isChipEnabled(c, appState);
          const chipHi = isNext && idx === guideChipIdx && en ? ' next-hi' : '';
          return (
            '<button type="button" class="stp-chip' + chipHi + (en ? '' : ' dis') + '"' +
            ' data-stp-chip="' + S.step + ':' + c.id + '"' +
            (en ? '' : ' disabled') +
            ' title="' + esc(tk(c.labelKey, lang) + (c.cmd ? ' (' + c.cmd + ')' : '')) + '">' +
            renderIconSVG(c.icon, 10) + '<span>' + esc(tk(c.labelKey, lang)) + '</span></button>'
          );
        }).join('') + '</div>'
      : '';

    return (
      '<div class="stp-card pedal role-' + S.role + (isOn ? ' on' : '') + (isDirty ? ' dirty' : '') + (isRun ? ' running' : '') + (isLock ? ' locked' : '') + (isNext ? ' next-step' : '') + '"' +
      ' data-step-card="' + S.step + '" style="--sc:' + S.color + (isRun ? ';--prog:' + progress + '%' : '') + '">' +
      '<div class="stp-head" role="button" tabindex="0" data-stp-go="' + S.step + '" aria-current="' + (isOn ? 'step' : 'false') + '">' +
      '<span class="stp-num">' + dispNum(S.step) + '</span>' +
      '<span class="stp-ttl">' + esc(title) + '</span>' +
      badgeHtml + (o.mode === '2x4' ? '' : barHtml) +
      '</div>' + (o.mode === '2x4' ? barHtml : '') + chipsHtml + '</div>'
    );
  }

  function renderStepperHTML(state, opts) {
    const st = state || {};
    const o = Object.assign({ mode: '2x4', lang: null }, opts || {});
    const lang = o.lang || (I18N ? I18N.getLang() : 'ko');
    const nextStep = computeNextStep(st);

    if (o.mode !== '2x4') {
      const cls = 'stp-grid stp-' + o.mode;
      const cards = DISPLAY_ORDER.map(function (k) { return renderCard(STEPS_0_7[k], st, o, lang, nextStep); }).join('');
      return '<div class="' + cls + '" role="navigation" aria-label="1-8 Steps">' + cards + '</div>';
    }

    const c = function (i) { return renderCard(STEPS_0_7[i], st, o, lang, nextStep); };
    const cb = function (a, b, col) { return renderCableSVG(cableState(a, b, st), col); };

    return (
      '<div class="stp-board" role="navigation" aria-label="1-8 Effector Chain">' +
        c(1) + cb(1, 2, STEPS_0_7[2].color) +
        c(2) +
        '<div class="stp-fork">' +
          '<div class="stp-lane top">' + cb(2, 3, STEPS_0_7[3].color) + c(3) + cb(3, 6, STEPS_0_7[6].color) + '</div>' +
          '<div class="stp-lane bot">' + cb(2, 4, STEPS_0_7[4].color) + c(4) + cb(4, 5, STEPS_0_7[5].color) + c(5) + cb(5, 6, STEPS_0_7[6].color) + '</div>' +
        '</div>' +
        c(6) + cb(6, 8, STEPS_0_7[8].color) +
        c(8) + cb(8, 7, STEPS_0_7[7].color) +
        c(7) +
      '</div>'
    );
  }

  /* =========================================================================
   * 5. 캔버스 위 1줄 명령 · 공통 측정 · 뷰 전용 미니바 렌더러
   * ========================================================================= */
  function renderViewMiniBarHTML(viewType, viewOpts, lang) {
    const l = lang || (I18N ? I18N.getLang() : 'ko');
    const vo = viewOpts || {};
    if (viewType === 'sec') {
      const m = vo.secStyle || 'solid';
      return (
        '<span class="vmb-seg">' +
        ['solid', 'poche', 'line'].map(function (k) {
          return '<button type="button" class="vmb-b' + (m === k ? ' on' : '') + '" data-vmb="secStyle:' + k + '">' + esc(tk('vmin.sec.' + k, l)) + '</button>';
        }).join('') +
        '</span>' +
        '<button type="button" class="vmb-b' + (vo.secFlip ? ' on' : '') + '" data-vmb="secFlip">⇄ ' + esc(tk('vmin.sec.flip', l)) + '</button>' +
        '<button type="button" class="vmb-b' + (vo.secBack !== false ? ' on' : '') + '" data-vmb="secBack">' + esc(tk('vmin.sec.back', l)) + '</button>'
      );
    }
    if (viewType === '3d') {
      const m = vo.mode3d || 'theme';
      return (
        '<span class="vmb-seg">' +
        ['mass', 'theme', 'xray'].map(function (k) {
          return '<button type="button" class="vmb-b' + (m === k ? ' on' : '') + '" data-vmb="mode3d:' + k + '">' + esc(tk('vmin.3d.' + k, l)) + '</button>';
        }).join('') +
        '</span>' +
        '<button type="button" class="vmb-b' + (vo.secBox ? ' on' : '') + '" data-vmb="secBox">' + esc(tk('vmin.3d.secbox', l)) + '</button>' +
        '<button type="button" class="vmb-b" data-vmb="camPreset">' + esc(tk('vmin.3d.cam', l)) + ' ▾</button>'
      );
    }
    /* plan / site / elev */
    return (
      '<button type="button" class="vmb-b" data-vmb="outMode">' + esc(tk('vmin.plan.out', l)) + ' ▾</button>' +
      '<button type="button" class="vmb-b' + (vo.lwOn !== false ? ' on' : '') + '" data-vmb="lwOn">' + esc(tk('vmin.plan.lw', l)) + '</button>' +
      '<button type="button" class="vmb-b' + (vo.dimOn !== false ? ' on' : '') + '" data-vmb="dimOn">' + esc(tk('vmin.plan.dim', l)) + '</button>'
    );
  }

  return Object.freeze({
    ICONS: ICONS,
    STEPS_0_7: STEPS_0_7,
    DAG_DOWNSTREAM: DAG_DOWNSTREAM,
    DAG_PREREQ: DAG_PREREQ,
    DISPLAY_ORDER: DISPLAY_ORDER,
    dispNum: dispNum,
    isCalcStep: isCalcStep,
    renderIconSVG: renderIconSVG,
    invalidateFromStep: invalidateFromStep,
    planStepAction: planStepAction,
    isChipEnabled: isChipEnabled,
    renderStepperHTML: renderStepperHTML,
    renderViewMiniBarHTML: renderViewMiniBarHTML
  });
});
