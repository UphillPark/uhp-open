/**
 * catalog-svg.js — 중정형 코어 플래너 3차 개편 (N8: W7 카탈로그 카드 SVG 미리보기 생성기)
 * 상태: ai-draft (neon), 2026-12-07
 * 근거: SPEC-REV3.md §REF · §W6 · §W7, LEDGER D-476 (색 자리표시 proposed)
 *
 * 의존성 0 순수 JS 모듈 (Node CommonJS + 브라우저 window.CATALOG_SVG 공용).
 * 외부 이미지(PNG/JPG) 없이 100% 인라인 벡터 SVG 문자열 반환 → 오프라인 단일 번들 호환.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CATALOG_SVG = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function svgWrap(w, h, label, body) {
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h +
      '" width="' + w + '" height="' + h + '" role="img" aria-label="' + esc(label) + '">' +
      body + '</svg>'
    );
  }

  /* =========================================================================
   * 1. N3 block-geom.js 기하 객체 → 투라인 평면 SVG 직렬화 (코드 중복 0)
   * ========================================================================= */
  function renderBlockGeomSVG(geom, opts) {
    const o = Object.assign({ width: 88, height: 56, pad: 6 }, opts || {});
    const b = geom.bbox || { minX: 0, minY: 0, maxX: 1800, maxY: 600 };
    const gw = Math.max(100, b.maxX - b.minX);
    const gh = Math.max(100, b.maxY - b.minY);
    const s = Math.min((o.width - 2 * o.pad) / gw, (o.height - 2 * o.pad) / gh);
    const ox = (o.width - gw * s) / 2 - b.minX * s;
    const oy = (o.height + gh * s) / 2 + b.minY * s; // +Y upward
    const X = function (x) { return (x * s + ox).toFixed(1); };
    const Y = function (y) { return (oy - y * s).toFixed(1); };

    const strokeBySub = {
      Solid: 'var(--ink,#222)',
      Frames: 'var(--ink,#333)',
      Glass: 'var(--accent,#2b7de9)',
      Doors: 'var(--core,#c84b31)'
    };
    const fillBySub = {
      Solid: 'rgba(120,120,120,0.18)',
      Frames: 'none',
      Glass: 'rgba(43,125,233,0.12)',
      Doors: 'none'
    };

    let body = '';
    (geom.rects || []).forEach(function (r) {
      const x = Math.min(r.x, r.x + r.w);
      const y = Math.max(r.y, r.y + r.h);
      const w = (Math.abs(r.w) * s).toFixed(1);
      const h = (Math.abs(r.h) * s).toFixed(1);
      const dash = r.dash ? ' stroke-dasharray="3 2"' : '';
      body += '<rect x="' + X(x) + '" y="' + Y(y) + '" width="' + w + '" height="' + h +
        '" fill="' + (fillBySub[r.subLayer] || 'none') +
        '" stroke="' + (strokeBySub[r.subLayer] || '#333') + '" stroke-width="1"' + dash + '/>';
    });
    (geom.lines || []).forEach(function (l) {
      const dash = l.dash ? ' stroke-dasharray="3 2"' : '';
      body += '<line x1="' + X(l.x1) + '" y1="' + Y(l.y1) + '" x2="' + X(l.x2) + '" y2="' + Y(l.y2) +
        '" stroke="' + (strokeBySub[l.subLayer] || '#333') + '" stroke-width="1.1"' + dash + '/>';
    });
    (geom.arcs || []).forEach(function (a) {
      const sr = (a.startDeg * Math.PI) / 180;
      const er = (a.endDeg * Math.PI) / 180;
      const x1 = X(a.cx + a.r * Math.cos(sr));
      const y1 = Y(a.cy + a.r * Math.sin(sr));
      const x2 = X(a.cx + a.r * Math.cos(er));
      const y2 = Y(a.cy + a.r * Math.sin(er));
      const rr = (a.r * s).toFixed(1);
      const large = Math.abs(a.endDeg - a.startDeg) > 180 ? 1 : 0;
      body += '<path d="M ' + x1 + ' ' + y1 + ' A ' + rr + ' ' + rr + ' 0 ' + large + ' 0 ' + x2 + ' ' + y2 +
        '" fill="none" stroke="' + (strokeBySub[a.subLayer] || '#c84b31') + '" stroke-width="0.9" stroke-dasharray="2 2"/>';
    });

    return svgWrap(o.width, o.height, geom.dxfName || geom.type || 'CAD 블록', body);
  }

  /* =========================================================================
   * 2. 서브-모듈 8종 + WIN-SKY + DOOR 5종 독립 미니 SVG (block-geom 없이도 동작)
   * ========================================================================= */
  function renderSubModSVG(code, opts) {
    const o = Object.assign({ width: 88, height: 56, alpha: 30, flip: 'R', boxOut: 0 }, opts || {});
    const c = String(code || 'U_WIN').toUpperCase();
    const W = o.width, H = o.height;
    const midY = 30;
    let body = '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" rx="3" fill="var(--bg,#fafafa)" stroke="var(--line,#ddd)" stroke-width="0.8"/>';

    if (c === 'U_WALL') {
      body += '<rect x="10" y="22" width="68" height="14" fill="rgba(110,110,110,0.28)" stroke="#333" stroke-width="1.3"/>';
      body += '<line x1="16" y1="36" x2="28" y2="22" stroke="#666" stroke-width="0.7"/><line x1="36" y1="36" x2="48" y2="22" stroke="#666" stroke-width="0.7"/><line x1="56" y1="36" x2="68" y2="22" stroke="#666" stroke-width="0.7"/>';
    } else if (c === 'U_BAFFLE') {
      // 앞면 불투명 패널 + 우측 150~200mm 환기 슬릿 + 내부 흡음 플랩
      body += '<rect x="10" y="20" width="52" height="7" fill="rgba(80,85,92,0.45)" stroke="#222" stroke-width="1.2"/>';
      body += '<rect x="10" y="33" width="52" height="5" fill="rgba(120,120,120,0.2)" stroke="#444" stroke-width="1"/>';
      body += '<rect x="62" y="20" width="16" height="18" fill="rgba(43,125,233,0.12)" stroke="#2b7de9" stroke-width="1.1"/>';
      body += '<line x1="16" y1="33" x2="58" y2="27" stroke="#666" stroke-width="0.9" stroke-dasharray="3 2"/>';
      body += '<line x1="70" y1="22" x2="70" y2="36" stroke="#2b7de9" stroke-width="1" stroke-dasharray="2 2"/>';
    } else if (c === 'U_ORIEL') {
      const isR = o.flip !== 'L';
      const ax = isR ? 56 : 32;
      const ay = 10;
      const wallX = isR ? 12 : 76;
      const glassX = isR ? 76 : 12;
      // 긴 사선 불투명 벽 + 짧은 사선 유리
      body += '<line x1="' + wallX + '" y1="32" x2="' + ax + '" y2="' + ay + '" stroke="#222" stroke-width="3.2"/>';
      body += '<line x1="' + ax + '" y1="' + ay + '" x2="' + glassX + '" y2="32" stroke="#2b7de9" stroke-width="2.2"/>';
      body += '<line x1="12" y1="34" x2="76" y2="34" stroke="#888" stroke-width="0.9" stroke-dasharray="3 2"/>';
      body += '<text x="44" y="49" font-size="8" text-anchor="middle" fill="#555">A' + o.alpha + (isR ? 'R' : 'L') + '</text>';
    } else if (c === 'U_VENT') {
      body += '<rect x="28" y="22" width="32" height="14" fill="none" stroke="#333" stroke-width="1.1"/>';
      body += '<line x1="32" y1="27" x2="56" y2="27" stroke="#2b7de9" stroke-width="1.2"/><line x1="32" y1="31" x2="56" y2="31" stroke="#2b7de9" stroke-width="1.2"/>';
      body += '<line x1="32" y1="36" x2="56" y2="48" stroke="#666" stroke-width="0.9" stroke-dasharray="2 2"/>';
    } else if (c === 'U_WIN') {
      const bo = o.boxOut > 0 ? 8 : 0;
      if (bo > 0) {
        body += '<rect x="12" y="' + (22 - bo) + '" width="64" height="' + bo + '" fill="rgba(70,75,82,0.22)" stroke="#222" stroke-width="1.1"/>';
      }
      body += '<rect x="12" y="22" width="6" height="14" fill="#444"/><rect x="70" y="22" width="6" height="14" fill="#444"/>';
      body += '<line x1="18" y1="' + (27 - bo) + '" x2="70" y2="' + (27 - bo) + '" stroke="#2b7de9" stroke-width="1.2"/>';
      body += '<line x1="18" y1="' + (31 - bo) + '" x2="70" y2="' + (31 - bo) + '" stroke="#2b7de9" stroke-width="1.2"/>';
    } else if (c === 'U_WIN_BL') {
      body += '<rect x="12" y="22" width="6" height="14" fill="#444"/><rect x="70" y="22" width="6" height="14" fill="#444"/>';
      body += '<line x1="18" y1="25" x2="70" y2="25" stroke="#2b7de9" stroke-width="1.1"/>';
      body += '<line x1="18" y1="33" x2="70" y2="33" stroke="#2b7de9" stroke-width="1.1"/>';
      body += '<line x1="19" y1="29" x2="69" y2="29" stroke="#b36b00" stroke-width="1.1" stroke-dasharray="3 2"/>';
    } else if (c === 'U_BALC') {
      body += '<rect x="10" y="28" width="14" height="10" fill="rgba(110,110,110,0.3)" stroke="#333"/>';
      body += '<rect x="64" y="28" width="14" height="10" fill="rgba(110,110,110,0.3)" stroke="#333"/>';
      body += '<rect x="10" y="10" width="68" height="18" fill="rgba(182,138,90,0.18)" stroke="#2b7de9" stroke-width="1.2"/>';
      body += '<line x1="24" y1="33" x2="64" y2="33" stroke="#c84b31" stroke-width="1.4"/>';
    } else if (c === 'U_LOG') {
      body += '<line x1="10" y1="16" x2="78" y2="16" stroke="#2b7de9" stroke-width="1.4"/>';
      body += '<rect x="10" y="16" width="10" height="24" fill="rgba(110,110,110,0.3)" stroke="#333"/>';
      body += '<rect x="68" y="16" width="10" height="24" fill="rgba(110,110,110,0.3)" stroke="#333"/>';
      body += '<rect x="20" y="16" width="48" height="20" fill="rgba(182,138,90,0.18)" stroke="none"/>';
      body += '<line x1="20" y1="36" x2="68" y2="36" stroke="#c84b31" stroke-width="1.4"/>';
    } else if (c === 'WIN-SKY') {
      body += '<rect x="24" y="8" width="40" height="40" fill="rgba(43,125,233,0.12)" stroke="#222" stroke-width="1.3"/>';
      body += '<rect x="28" y="12" width="32" height="32" fill="none" stroke="#2b7de9" stroke-width="1"/>';
      body += '<line x1="28" y1="12" x2="60" y2="44" stroke="#2b7de9" stroke-width="0.9"/><line x1="60" y1="12" x2="28" y2="44" stroke="#2b7de9" stroke-width="0.9"/>';
      body += '<line x1="30" y1="22" x2="58" y2="22" stroke="#b36b00" stroke-width="0.8" stroke-dasharray="2 2"/><line x1="30" y1="34" x2="58" y2="34" stroke="#b36b00" stroke-width="0.8" stroke-dasharray="2 2"/>';
    } else {
      body += '<line x1="12" y1="' + midY + '" x2="76" y2="' + midY + '" stroke="#333" stroke-width="1.2"/>';
    }

    return svgWrap(W, H, c + ' 미리보기', body);
  }

  /* =========================================================================
   * 3. 파사드 테마 v2 (T1–T4) 2×2 베이 입면 조각 SVG (좌: 도로 / 우: 중정 이원화)
   *    색은 LEDGER D-476 준수: proposed 자리표시
   * ========================================================================= */
  function renderThemeElevSVG(themeId) {
    const id = String(themeId || 'T1').toUpperCase();
    const pal = {
      /* D-624: 주거층 재료 섞기 · 목재 리빌 · 중정면 같은 재료 밝은 톤 (색 = 자리표시) */
      T1: { ext: '#50565B', crt: '#8E949A', rev: '#B68A5A', label: 'T1 슬레이트 몸통 (proposed)' },
      T2: { ext: '#4A4D50', crt: '#8A8D8F', rev: '#B68A5A', label: 'T2 점토 패널 + 박스창 (proposed)' },
      T3: { ext: '#50565B', crt: '#8E949A', rev: '#B68A5A', ext2: '#4A4D50', mix: 'h', label: 'T3 가로 띠 슬레이트↔점토 (proposed)' },
      T4: { ext: '#4A4D50', crt: '#8A8D8F', rev: '#B68A5A', ext2: '#50565B', mix: 'v', label: 'T4 세로 띠 점토↔슬레이트 (proposed)' }
    }[id] || { ext: '#888', crt: '#aaa', rev: '#555', label: id + ' (proposed)' };

    const W = 132, H = 68;
    let body = '';
    // 좌측: 도로면 (x: 2..64), 우측: 중정면 이원화 (+600mm 확대창, x: 68..130)
    body += '<rect x="2" y="2" width="62" height="52" fill="' + pal.ext + '" stroke="#222" stroke-width="0.8"/>';
    body += '<rect x="68" y="2" width="62" height="52" fill="' + pal.crt + '" stroke="#222" stroke-width="0.8"/>';
    if (pal.mix === 'h') body += '<rect x="2" y="28" width="62" height="26" fill="' + pal.ext2 + '" stroke="#222" stroke-width="0.6"/>';
    if (pal.mix === 'v') { body += '<rect x="17" y="2" width="15" height="52" fill="' + pal.ext2 + '"/>'; body += '<rect x="47" y="2" width="15" height="52" fill="' + pal.ext2 + '"/>'; }
    // 층간 슬래브 선
    body += '<line x1="2" y1="28" x2="64" y2="28" stroke="rgba(255,255,255,0.45)" stroke-width="' + (id === 'T2' ? '2.2' : '0.8') + '"/>';
    body += '<line x1="68" y1="28" x2="130" y2="28" stroke="rgba(255,255,255,0.45)" stroke-width="0.8"/>';

    // 도로면 창호 (2층 × 2베이)
    const extWins = id === 'T1'
      ? [[9, 7, 16, 15], [38, 7, 16, 15], [14, 33, 16, 15], [43, 33, 16, 15]] // A↔C 교차
      : [[10, 7, 18, 15], [38, 7, 18, 15], [10, 33, 18, 15], [38, 33, 18, 15]];
    extWins.forEach(function (w) {
      body += '<rect x="' + w[0] + '" y="' + w[1] + '" width="' + w[2] + '" height="' + w[3] +
        '" fill="#d7ebf8" stroke="' + pal.rev + '" stroke-width="2.2"/>';
      if (id === 'T4') {
        // U_ORIEL 사선 표현
        body += '<polygon points="' + w[0] + ',' + w[1] + ' ' + (w[0] + 8) + ',' + w[1] + ' ' + (w[0] + 8) + ',' + (w[1] + w[3]) + ' ' + w[0] + ',' + (w[1] + w[3]) + '" fill="#8a9096"/>';
      }
    });

    // 중정면 확대 창/로지아 (+600mm + 목재 리빌)
    const crtWins = [[74, 6, 23, 17], [102, 6, 23, 17], [74, 32, 23, 17], [102, 32, 23, 17]];
    crtWins.forEach(function (w) {
      body += '<rect x="' + w[0] + '" y="' + w[1] + '" width="' + w[2] + '" height="' + w[3] +
        '" fill="#e3f2fc" stroke="#b68a5a" stroke-width="1.8"/>';
    });

    body += '<text x="33" y="64" font-size="8" text-anchor="middle" fill="#555">가로면</text>';
    body += '<text x="99" y="64" font-size="8" text-anchor="middle" fill="#555">중정면 (밝은 톤 · +600)</text>';
    return svgWrap(W, H, pal.label, body);
  }

  /* =========================================================================
   * 4. 기단 3종 (P1–P3) · 발코니 5종 · 지붕 3종 다이어그램 SVG
   * ========================================================================= */
  function renderPlinthSVG(plinthId) {
    const id = String(plinthId || 'P1').toUpperCase();
    const W = 96, H = 56;
    let body = '<rect x="1" y="1" width="94" height="54" rx="3" fill="var(--bg,#fafafa)" stroke="var(--line,#ddd)" stroke-width="0.8"/>';
    if (id === 'P1') {
      // Zollhaus: 1F 아케이드 + 2개층 포럼 + 2F 갤러리
      body += '<line x1="6" y1="46" x2="90" y2="46" stroke="#666" stroke-width="1"/>';
      body += '<rect x="14" y="10" width="68" height="16" fill="rgba(160,160,160,0.22)" stroke="#333" stroke-width="1.1"/>';
      body += '<rect x="26" y="26" width="56" height="20" fill="rgba(43,125,233,0.14)" stroke="#333" stroke-width="1.1"/>';
      body += '<line x1="16" y1="26" x2="16" y2="46" stroke="#222" stroke-width="2"/>';
      body += '<text x="52" y="39" font-size="8" text-anchor="middle" fill="#333">ARC+포럼</text>';
    } else if (id === 'P2') {
      // Daikanyama: 경사지 + 데크/선큰 단차
      body += '<path d="M 6 34 L 46 42 L 90 48" fill="none" stroke="#8a6d4b" stroke-width="1.4"/>';
      body += '<rect x="24" y="12" width="54" height="30" fill="rgba(182,138,90,0.16)" stroke="#333" stroke-width="1.1"/>';
      body += '<line x1="10" y1="36" x2="24" y2="36" stroke="#2b7de9" stroke-width="1.8"/>';
      body += '<text x="51" y="30" font-size="8" text-anchor="middle" fill="#333">DECK/선큰</text>';
    } else {
      // P3 Hegianwandweg: 매몰 RC 옹벽 + 노출 필로티
      body += '<path d="M 6 24 L 44 24 L 44 46 L 90 46" fill="rgba(120,105,90,0.25)" stroke="#665" stroke-width="1.2"/>';
      body += '<rect x="20" y="10" width="60" height="18" fill="rgba(160,160,160,0.25)" stroke="#333" stroke-width="1.1"/>';
      body += '<line x1="56" y1="28" x2="56" y2="46" stroke="#222" stroke-width="2"/><line x1="76" y1="28" x2="76" y2="46" stroke="#222" stroke-width="2"/>';
      body += '<text x="50" y="21" font-size="8" text-anchor="middle" fill="#333">RC옹벽+PIL</text>';
    }
    return svgWrap(W, H, id + ' 기단 단면', body);
  }

  function renderBalcSVG(kind) {
    const k = String(kind || 'C_IN').toUpperCase();
    const W = 80, H = 56;
    let body = '<rect x="1" y="1" width="78" height="54" rx="3" fill="var(--bg,#fafafa)" stroke="var(--line,#ddd)" stroke-width="0.8"/>';
    if (k === 'C_IN') {
      body += '<polygon points="14,12 66,12 66,44 36,44 36,28 14,28" fill="rgba(215,190,120,0.25)" stroke="#333" stroke-width="1.2"/>';
      body += '<rect x="14" y="28" width="22" height="16" fill="rgba(43,125,233,0.16)" stroke="#2b7de9" stroke-width="1.1" stroke-dasharray="3 2"/>';
    } else if (k === 'C_OUT') {
      body += '<rect x="22" y="16" width="44" height="28" fill="rgba(215,190,120,0.25)" stroke="#333" stroke-width="1.2"/>';
      body += '<polygon points="10,16 22,16 22,44 52,44 52,51 10,51" fill="rgba(43,125,233,0.2)" stroke="#2b7de9" stroke-width="1.2"/>';
    } else if (k === 'R_LOG') {
      body += '<polygon points="14,12 66,12 66,44 52,44 52,32 28,32 28,44 14,44" fill="rgba(215,190,120,0.25)" stroke="#333" stroke-width="1.2"/>';
      body += '<rect x="28" y="32" width="24" height="12" fill="rgba(43,125,233,0.16)" stroke="#2b7de9" stroke-dasharray="3 2"/>';
    } else if (k === 'R_PRJ') {
      body += '<rect x="14" y="12" width="52" height="26" fill="rgba(215,190,120,0.25)" stroke="#333" stroke-width="1.2"/>';
      body += '<rect x="26" y="38" width="28" height="11" fill="rgba(43,125,233,0.2)" stroke="#2b7de9" stroke-width="1.2"/>';
    } else {
      body += '<rect x="14" y="14" width="52" height="28" fill="rgba(215,190,120,0.22)" stroke="#333" stroke-width="1.2"/>';
    }
    return svgWrap(W, H, k + ' 발코니 다이어그램', body);
  }

  function renderRoofSVG(shape) {
    const s = String(shape || 'ASYM').toUpperCase();
    const W = 80, H = 48;
    let body = '<rect x="1" y="1" width="78" height="46" rx="3" fill="var(--bg,#fafafa)" stroke="var(--line,#ddd)" stroke-width="0.8"/>';
    if (s === 'ASYM') {
      body += '<polygon points="12,38 12,24 30,10 68,26 68,38" fill="rgba(130,140,150,0.2)" stroke="#222" stroke-width="1.3"/>';
      body += '<line x1="30" y1="10" x2="30" y2="38" stroke="#b36b00" stroke-width="0.8" stroke-dasharray="2 2"/>';
    } else if (s === 'MONO') {
      body += '<polygon points="12,38 12,12 68,26 68,38" fill="rgba(130,140,150,0.2)" stroke="#222" stroke-width="1.3"/>';
    } else {
      body += '<rect x="12" y="24" width="56" height="14" fill="rgba(130,140,150,0.2)" stroke="#222" stroke-width="1.3"/>';
      body += '<line x1="12" y1="16" x2="68" y2="16" stroke="#2b7de9" stroke-width="1.2"/>';
      body += '<line x1="12" y1="16" x2="12" y2="24" stroke="#2b7de9" stroke-width="1.2"/><line x1="68" y1="16" x2="68" y2="24" stroke="#2b7de9" stroke-width="1.2"/>';
    }
    return svgWrap(W, H, s + ' 지붕 단면', body);
  }

  /* =========================================================================
   * 5. E5 방 종류 컴팩트 칩 HTML (미리보기 그림 없이 2열 컴팩트 칩)
   * ========================================================================= */
  function renderRoomChipHTML(room) {
    const r = Object.assign({ kind: 'bed', nameKo: '침실', minAreaM2: 7.5, color: '#6b9bd2' }, room || {});
    return (
      '<button type="button" class="room-chip" data-rk="' + esc(r.kind) + '" draggable="true">' +
      '<span class="rc-dot" style="background:' + esc(r.color) + '"></span>' +
      '<span class="rc-name">' + esc(r.nameKo) + '</span>' +
      '<span class="rc-min">≥' + esc(r.minAreaM2) + '㎡</span>' +
      '</button>'
    );
  }

  return {
    renderBlockGeomSVG,
    renderSubModSVG,
    renderThemeElevSVG,
    renderPlinthSVG,
    renderBalcSVG,
    renderRoofSVG,
    renderRoomChipHTML
  };
});
