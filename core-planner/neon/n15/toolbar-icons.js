/**
 * toolbar-icons.js — 중정형 코어 플래너 3차 개편 (N9: 컨텍스트 툴바 · 아이콘 팩 · 명령어 팔레트)
 * 상태: ai-draft (neon), 2026-12-07
 *
 * 의존성 0 순수 JS 모듈 (Node CommonJS + 브라우저 window.TOOLBAR_UI 공용).
 * - TB_ICO_EXT: core-planner.html TB_ICO와 동일한 16x16 stroke SVG path 사전
 * - evaluateToolbarState(commands, state): 각 명령의 enabled / highlighted / tooltip 산출
 * - searchCommands(commands, query, state): Ctrl+K / ? 명령어 팔레트 검색
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TOOLBAR_UI = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TB_ICO_EXT = Object.freeze({
    pl: 'M2 13 L6 4 L11 9 L14 3',
    example: 'M3 4 L13 4 L13 12 L3 12 Z M6 7 L10 7 L10 9 L6 9 Z',
    m: 'M8 2 L8 14 M2 8 L14 8 M6 4 L8 2 L10 4 M6 12 L8 14 L10 12 M4 6 L2 8 L4 10 M12 6 L14 8 L12 10',
    w: 'M2 5 L14 5 M2 11 L14 11 M5 5 L5 11 M11 5 L11 11',
    rk: 'M2 3 L14 3 L14 13 L2 13 Z M8 3 L8 13 M8 8 L14 8',
    wk: 'M2 4 L14 4 L14 12 L2 12 Z M5 4 L5 12 M11 4 L11 12 M5 8 L11 8',
    sec: 'M2 8 L14 8 M4 5 L4 8 M12 5 L12 8 M3 4 L5 4 M11 4 L13 4',
    ds: 'M2 12 L14 4 M3 9 L5 13 M11 3 L13 7',
    area: 'M3 3 L13 3 L13 13 L3 13 Z M3 8 L13 8 M8 3 L8 13',
    ze: 'M2 6 L2 2 L6 2 M10 2 L14 2 L14 6 M14 10 L14 14 L10 14 M6 14 L2 14 L2 10',
    edxf: 'M3 2 L10 2 L13 5 L13 14 L3 14 Z M8 7 L8 12 M6 10 L8 12 L10 10',
    edxfin: 'M3 2 L10 2 L13 5 L13 14 L3 14 Z M8 12 L8 7 M6 9 L8 7 L10 9',
    dxf: 'M2 3 L14 3 L14 13 L2 13 Z M5 7 L11 7 M5 10 L9 10',
    export3dm: 'M8 2 L14 5 L14 11 L8 14 L2 11 L2 5 Z M8 8 L14 5 M8 8 L2 5 M8 8 L8 14',
    csv: 'M2 3 L14 3 L14 13 L2 13 Z M2 6.5 L14 6.5 M2 10 L14 10 M6 3 L6 13 M10 3 L10 13',
    undo: 'M5 5 L2 8 L5 11 M2 8 L10 8 C12.5 8 14 9.5 14 11.5 C14 13 12.5 14 10.5 14',
    redo: 'M11 5 L14 8 L11 11 M14 8 L6 8 C3.5 8 2 9.5 2 11.5 C2 13 3.5 14 5.5 14',
    proc: 'M4 3 L13 8 L4 13 Z',
    help: 'M6 6 C6 4.3 7.2 3.5 8.5 3.5 C9.8 3.5 11 4.3 11 5.6 C11 7 9 7.5 8.5 9 M8.5 12 L8.5 12.5'
  });

  function renderIconSVG(cmd) {
    const d = TB_ICO_EXT[cmd] || TB_ICO_EXT.help;
    return (
      '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" ' +
      'stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="' + d + '"/></svg>'
    );
  }

  function evaluateToolbarState(commands, appState) {
    const st = Object.assign({
      step: 1,
      hasClosedRing: false,
      hasUnits: false,
      hasRooms: false,
      isBaseFloor: true,
      isResidentialFloor: true,
      isSiteView: false,
      canUndo: false,
      canRedo: false
    }, appState || {});

    return (commands || []).map(function (c) {
      const reqs = c.requires || [];
      const enabled = reqs.every(function (k) { return Boolean(st[k]); });
      const highlighted = enabled && Array.isArray(c.recommendedSteps) && c.recommendedSteps.indexOf(st.step) >= 0;
      const tooltip = enabled
        ? c.labelKo + (c.shortcut ? ' (' + c.shortcut + ')' : '')
        : c.labelKo + ' — [비활성] ' + (c.disabledReason || '현재 단계에서는 사용할 수 없습니다.');
      return {
        cmd: c.cmd,
        labelKo: c.labelKo,
        group: c.group,
        inToolbar: Boolean(c.inToolbar),
        shortcut: c.shortcut || '',
        enabled,
        highlighted,
        tooltip,
        svgIcon: renderIconSVG(c.cmd)
      };
    });
  }

  function searchCommands(commands, query, appState) {
    const q = String(query || '').trim().toLowerCase();
    const evaluated = evaluateToolbarState(commands, appState);
    if (!q) return evaluated;
    return evaluated.filter(function (item, idx) {
      const orig = commands[idx];
      const hay = [
        item.cmd,
        item.labelKo,
        item.shortcut,
        ...(orig.aliases || [])
      ].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  return {
    TB_ICO_EXT,
    renderIconSVG,
    evaluateToolbarState,
    searchCommands
  };
});
