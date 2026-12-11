/**
 * ref-rules-sheet.js — T-B4 (N17) 4단 역설계 번역 시트 최신화 & mm 출력
 * 소유권: Gemini (NEON) — tools/core-planner/neon/out/ref-rules-sheet.js
 * 절대 규칙(D-695): RES(W15-E0) · getPortfolioApi() · kpiNow()만 읽기, 정적 JSON(ref-rules-matrix.json) · 구버전 항목 폐기
 * - R2–R5 지붕 v2 + W-A3 용어 표준화 + kpiNow()/RES 실측 KPI만 주입
 * - W16 면적표 방식 가로 × 세로 (mm) 입력 UI (기본 420×297mm) → SVG viewBox·배치 자동 스케일
 * - window.UHP_REF_RULES.mount(el, api) 노출
 */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = mod;
  }
  if (root) {
    root.UHP_REF_RULES = mod;
    root.REF_RULES_SHEET = mod;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_W_MM = 420;
  const DEFAULT_H_MM = 297;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* R2–R5 지붕 v2 + W-A3 용어 + kpiNow()/RES 실측 KPI 주입 (폴백 수치 0) */
  function extractLiveRows(api) {
    const rows = [];
    let kpi = null;
    try {
      if (api && typeof api.getKpi === 'function') kpi = api.getKpi();
      else if (typeof kpiNow === 'function') kpi = kpiNow();
      else if (typeof RES !== 'undefined' && RES && RES.KPI) kpi = RES.KPI;
    } catch (e) {}

    let r3 = null;
    try {
      if (api && typeof api.getRoofV2 === 'function') r3 = api.getRoofV2();
    } catch (e) {}

    let resObj = null;
    try {
      if (typeof RES !== 'undefined' && RES) resObj = RES;
    } catch (e) {}

    if (kpi && typeof kpi === 'object') {
      Object.entries(kpi).forEach(([k, v]) => {
        if (v == null || typeof v === 'object') return;
        const term = (resObj && resObj.TERM && resObj.TERM[k]) || (resObj && resObj.NAME && resObj.NAME[k]) || k;
        rows.push({
          layer: 'KPI',
          code: k,
          term: String(term),
          liveVal: String(v),
          note: 'kpiNow() 실측'
        });
      });
    }

    if (r3) {
      const roofCount = Array.isArray(r3.roofs) ? r3.roofs.length : 0;
      const towerCount = Array.isArray(r3.towers) ? r3.towers.length : 0;
      const glassCount = Array.isArray(r3.glass) ? r3.glass.length : 0;
      rows.push({
        layer: 'R2–R5 지붕 v2',
        code: 'ROOF_V2',
        term: '경사지붕 v2 조각 / EV 탑 / 파사드 개구부',
        liveVal: `지붕 ${roofCount}조각 · EV탑 ${towerCount} · 창 ${glassCount}`,
        note: 'roof3Model() 직결'
      });
    }

    if (resObj && Array.isArray(resObj.REF_RULES)) {
      resObj.REF_RULES.forEach((rr) => {
        if (!rr) return;
        rows.push({
          layer: String(rr.layer || 'W-A3'),
          code: String(rr.code || ''),
          term: String(rr.term || rr.name || ''),
          liveVal: rr.liveVal != null ? String(rr.liveVal) : '—',
          note: String(rr.note || 'RES 주입')
        });
      });
    }

    return rows;
  }

  function renderSVG(rows, opts) {
    const wMm = Math.max(100, Number(opts && opts.widthMm) || DEFAULT_W_MM);
    const hMm = Math.max(80, Number(opts && opts.heightMm) || DEFAULT_H_MM);
    const list = Array.isArray(rows) ? rows : [];

    if (!list.length) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wMm} ${hMm}" width="${wMm}mm" height="${hMm}mm" style="background:#fff;display:block;max-width:100%;height:auto;font-family:inherit;">
        <rect x="6" y="6" width="${wMm - 12}" height="${hMm - 12}" fill="none" stroke="#cbd5e1" stroke-width="0.4"/>
        <text x="${wMm / 2}" y="${hMm / 2 - 4}" text-anchor="middle" font-size="5" fill="#475569" font-weight="700">실측 KPI · R2–R5 지붕 v2 데이터가 없습니다</text>
        <text x="${wMm / 2}" y="${hMm / 2 + 5}" text-anchor="middle" font-size="3.4" fill="#64748b">중심선을 닫고 설계 계산을 실행하면 kpiNow()/RES 기준 4단 번역 시트가 생성됩니다.</text>
      </svg>`;
    }

    const pad = 12;
    const headerH = 18;
    const tableW = wMm - pad * 2;
    const tableH = hMm - pad * 2 - headerH;
    const cols = [
      { label: '구분 (W-A3)', w: tableW * 0.18 },
      { label: '코드', w: tableW * 0.14 },
      { label: '항목 / 용어', w: tableW * 0.30 },
      { label: '실측 KPI 값', w: tableW * 0.22 },
      { label: '출처', w: tableW * 0.16 }
    ];

    const els = [];
    const y0 = pad + headerH;
    const rowH = Math.min(9.5, Math.max(5.5, (tableH - 8) / Math.max(1, list.length)));
    const maxRows = Math.floor((tableH - 8) / rowH);

    // 헤더 행
    els.push(`<rect x="${pad}" y="${y0}" width="${tableW.toFixed(2)}" height="7.5" fill="#0f172a"/>`);
    let cx = pad;
    cols.forEach((col) => {
      els.push(`<text x="${(cx + 2.5).toFixed(2)}" y="${(y0 + 5.1).toFixed(2)}" font-size="2.9" font-weight="700" fill="#fff">${esc(col.label)}</text>`);
      cx += col.w;
    });

    // 데이터 행
    list.slice(0, maxRows).forEach((row, idx) => {
      const y = y0 + 7.5 + idx * rowH;
      if (idx % 2 === 1) {
        els.push(`<rect x="${pad}" y="${y.toFixed(2)}" width="${tableW.toFixed(2)}" height="${rowH.toFixed(2)}" fill="#f8fafc"/>`);
      }
      els.push(`<line x1="${pad}" y1="${(y + rowH).toFixed(2)}" x2="${(pad + tableW).toFixed(2)}" y2="${(y + rowH).toFixed(2)}" stroke="#e2e8f0" stroke-width="0.25"/>`);
      const vals = [row.layer, row.code, row.term, row.liveVal, row.note];
      let rx = pad;
      cols.forEach((col, ci) => {
        els.push(`<text x="${(rx + 2.5).toFixed(2)}" y="${(y + rowH * 0.68).toFixed(2)}" font-size="2.7" fill="#0f172a">${esc(String(vals[ci] || '').slice(0, 34))}</text>`);
        rx += col.w;
      });
    });

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wMm} ${hMm}" width="${wMm}mm" height="${hMm}mm" style="background:#fff;display:block;max-width:100%;height:auto;font-family:inherit;">
      <rect x="4" y="4" width="${wMm - 8}" height="${hMm - 8}" fill="none" stroke="#0f172a" stroke-width="0.45"/>
      <text x="${pad}" y="${pad + 5}" font-size="5" font-weight="800" fill="#0f172a">4단 역설계 번역 시트 — R2–R5 지붕 v2 · W-A3 용어 · 실측 KPI</text>
      <text x="${wMm - pad}" y="${pad + 5}" text-anchor="end" font-size="3.2" fill="#475569">${wMm} × ${hMm} mm · ${list.length}항목</text>
      <line x1="${pad}" y1="${pad + 9}" x2="${wMm - pad}" y2="${pad + 9}" stroke="#cbd5e1" stroke-width="0.35"/>
      ${els.join('\n      ')}
    </svg>`;
  }

  function downloadSVG(filename, svgStr) {
    if (typeof document === 'undefined') return;
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }

  function mount(container, api) {
    const el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return null;

    const state = { widthMm: DEFAULT_W_MM, heightMm: DEFAULT_H_MM };

    function render() {
      const rows = extractLiveRows(api);
      const svg = renderSVG(rows, state);
      el.innerHTML = `
        <div style="font-family:inherit;padding:12px;color:var(--ink,#0f172a);background:var(--bg,transparent);">
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:10px;padding:8px 10px;background:var(--panel,#f8fafc);border:1px solid var(--line,#cbd5e1);border-radius:6px;font-size:12px;">
            <strong>부록: 4단 역설계 번역 시트 (T-B4)</strong>
            <label>가로 <input type="number" data-mm="widthMm" value="${state.widthMm}" min="100" max="1200" step="10" style="width:64px;padding:3px;font-family:inherit;background:var(--bg,#fff);color:var(--ink,#0f172a);border:1px solid var(--line,#cbd5e1);border-radius:4px;"> mm</label>
            <label>세로 <input type="number" data-mm="heightMm" value="${state.heightMm}" min="80" max="900" step="10" style="width:64px;padding:3px;font-family:inherit;background:var(--bg,#fff);color:var(--ink,#0f172a);border:1px solid var(--line,#cbd5e1);border-radius:4px;"> mm</label>
            <button data-exp="svg" style="margin-left:auto;padding:5px 12px;border:none;border-radius:5px;background:var(--ink,#0f172a);color:var(--bg,#fff);cursor:pointer;font-family:inherit;font-size:12px;font-weight:600;">SVG 다운로드</button>
          </div>
          <div style="border:1px solid var(--line,#cbd5e1);border-radius:6px;overflow:auto;background:#fff;padding:6px;">${svg}</div>
        </div>
      `;
      el.querySelectorAll('[data-mm]').forEach((inp) => inp.addEventListener('change', () => {
        state[inp.dataset.mm] = Math.max(80, Math.min(1200, Number(inp.value) || DEFAULT_W_MM));
        render();
      }));
      const expBtn = el.querySelector('[data-exp="svg"]');
      if (expBtn) expBtn.addEventListener('click', () => downloadSVG(`ref_rules_sheet_${state.widthMm}x${state.heightMm}mm.svg`, svg));
    }

    render();
    return { refresh: render, getState: () => Object.assign({}, state) };
  }

  return {
    version: '2.0.0',
    DEFAULT_W_MM,
    DEFAULT_H_MM,
    extractLiveRows,
    renderSVG,
    mount
  };
});
