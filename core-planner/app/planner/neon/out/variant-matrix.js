/**
 * variant-matrix.js — T-B3 (N18) 변수 민감도 비교 그리드 실데이터 공유 & mm 출력
 * 소유권: Gemini (NEON) — tools/core-planner/neon/out/variant-matrix.js
 * 절대 규칙(D-695): RES(W15-E0) · getPortfolioApi()만 읽기, 정적 JSON(param-catalog.json) 폐기, 하드코딩 폴백 도형 0
 * - W-P2 Q3 스윕 결과 공유 (중복 Worker 생성 금지)
 * - W16 면적표 방식 가로 × 세로 (mm) 입력 UI (기본 420×297mm) → SVG viewBox·배치 자동 스케일
 * - window.UHP_VARIANT_MATRIX.mount(el, api) 노출
 */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = mod;
  }
  if (root) {
    root.UHP_VARIANT_MATRIX = mod;
    root.VARIANT_MATRIX = mod;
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

  /* W-P2 Q3 스윕 결과 공유 읽기 (중복 Worker 실행 금지) */
  function extractSharedSweep(api) {
    let raw = null;
    try {
      if (api && typeof api.getSweepResults === 'function') raw = api.getSweepResults();
      else if (typeof RES !== 'undefined' && RES && RES.SWEEP) raw = RES.SWEEP;
      else if (typeof window !== 'undefined' && window.WP2_SWEEP) raw = window.WP2_SWEEP;
    } catch (e) {}

    if (!raw) return { items: [], title: '' };
    const list = Array.isArray(raw) ? raw : (Array.isArray(raw.items) ? raw.items : (Array.isArray(raw.cells) ? raw.cells : []));
    const items = list.filter(Boolean).map((it, idx) => ({
      id: String(it.id || `V-${idx + 1}`),
      label: String(it.label || it.param || it.name || `Case ${idx + 1}`),
      value: it.value != null ? String(it.value) : '',
      far: it.far != null ? Number(it.far) : null,
      bcr: it.bcr != null ? Number(it.bcr) : null,
      units: it.units != null ? Number(it.units) : null,
      score: it.score != null ? Number(it.score) : null,
      pass: it.pass != null ? !!it.pass : null
    }));
    return { items, title: String((raw && raw.title) || 'W-P2 Q3 변수 민감도 스윕 비교') };
  }

  function renderSVG(sweep, opts) {
    const wMm = Math.max(100, Number(opts && opts.widthMm) || DEFAULT_W_MM);
    const hMm = Math.max(80, Number(opts && opts.heightMm) || DEFAULT_H_MM);
    const items = (sweep && Array.isArray(sweep.items)) ? sweep.items : [];

    if (!items.length) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wMm} ${hMm}" width="${wMm}mm" height="${hMm}mm" style="background:#fff;display:block;max-width:100%;height:auto;font-family:inherit;">
        <rect x="6" y="6" width="${wMm - 12}" height="${hMm - 12}" fill="none" stroke="#cbd5e1" stroke-width="0.4"/>
        <text x="${wMm / 2}" y="${hMm / 2 - 4}" text-anchor="middle" font-size="5" fill="#475569" font-weight="700">공유된 W-P2 Q3 스윕 결과가 없습니다</text>
        <text x="${wMm / 2}" y="${hMm / 2 + 5}" text-anchor="middle" font-size="3.4" fill="#64748b">발표/비교 스윕(W-P2 Q3)을 실행하면 중복 Worker 없이 결과가 자동 공유됩니다.</text>
      </svg>`;
    }

    const pad = 12;
    const headerH = 16;
    const n = items.length;
    const cols = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(n))));
    const rows = Math.ceil(n / cols);
    const gap = 5;
    const gridW = wMm - pad * 2;
    const gridH = hMm - pad * 2 - headerH;
    const cellW = (gridW - gap * (cols - 1)) / cols;
    const cellH = (gridH - gap * (rows - 1)) / rows;

    const els = [];
    items.forEach((it, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const x = pad + c * (cellW + gap);
      const y = pad + headerH + r * (cellH + gap);
      const border = it.pass === false ? '#dc2626' : (it.pass === true ? '#16a34a' : '#334155');

      els.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${cellW.toFixed(2)}" height="${cellH.toFixed(2)}" rx="1.6" fill="#f8fafc" stroke="${border}" stroke-width="0.45"/>`);
      els.push(`<text x="${(x + 4).toFixed(2)}" y="${(y + 6.5).toFixed(2)}" font-size="3.4" font-weight="700" fill="#0f172a">${esc(it.label)}${it.value ? ' = ' + esc(it.value) : ''}</text>`);

      const kpis = [];
      if (it.far != null) kpis.push(`용적률 ${it.far.toFixed(1)}%`);
      if (it.bcr != null) kpis.push(`건폐율 ${it.bcr.toFixed(1)}%`);
      if (it.units != null) kpis.push(`세대수 ${it.units}호`);
      if (it.score != null) kpis.push(`점수 ${it.score.toFixed(1)}`);

      kpis.forEach((line, li) => {
        els.push(`<text x="${(x + 4).toFixed(2)}" y="${(y + 13 + li * 5.2).toFixed(2)}" font-size="2.9" fill="#334155">${esc(line)}</text>`);
      });

      if (it.pass !== null) {
        const bg = it.pass ? '#16a34a' : '#dc2626';
        els.push(`<rect x="${(x + cellW - 16).toFixed(2)}" y="${(y + 3).toFixed(2)}" width="12" height="4.4" rx="0.8" fill="${bg}"/>`);
        els.push(`<text x="${(x + cellW - 10).toFixed(2)}" y="${(y + 6.1).toFixed(2)}" text-anchor="middle" font-size="2.3" font-weight="700" fill="#fff">${it.pass ? 'PASS' : 'FAIL'}</text>`);
      }
    });

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wMm} ${hMm}" width="${wMm}mm" height="${hMm}mm" style="background:#fff;display:block;max-width:100%;height:auto;font-family:inherit;">
      <rect x="4" y="4" width="${wMm - 8}" height="${hMm - 8}" fill="none" stroke="#0f172a" stroke-width="0.45"/>
      <text x="${pad}" y="${pad + 5}" font-size="5" font-weight="800" fill="#0f172a">${esc(sweep.title || '변수 민감도 비교 매트릭스')}</text>
      <text x="${wMm - pad}" y="${pad + 5}" text-anchor="end" font-size="3.2" fill="#475569">${wMm} × ${hMm} mm · ${items.length}개 비교 (W-P2 Q3 공유)</text>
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
      const sweep = extractSharedSweep(api);
      const svg = renderSVG(sweep, state);
      el.innerHTML = `
        <div style="font-family:inherit;padding:12px;color:var(--ink,#0f172a);background:var(--bg,transparent);">
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:10px;padding:8px 10px;background:var(--panel,#f8fafc);border:1px solid var(--line,#cbd5e1);border-radius:6px;font-size:12px;">
            <strong>부록: 변수 민감도 비교 (T-B3)</strong>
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
      if (expBtn) expBtn.addEventListener('click', () => downloadSVG(`variant_matrix_${state.widthMm}x${state.heightMm}mm.svg`, svg));
    }

    render();
    return { refresh: render, getState: () => Object.assign({}, state) };
  }

  return {
    version: '2.0.0',
    DEFAULT_W_MM,
    DEFAULT_H_MM,
    extractSharedSweep,
    renderSVG,
    mount
  };
});
