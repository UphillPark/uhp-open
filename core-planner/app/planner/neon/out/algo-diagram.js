/**
 * algo-diagram.js — T-B2 (N15) 비선형 역설계 알고리즘 개념도 DAG 동기화 & mm 출력
 * 소유권: Gemini (NEON) — tools/core-planner/neon/out/algo-diagram.js
 * 절대 규칙(D-695): RES(W15-E0) · getPortfolioApi()만 읽기, 정적 JSON(algo-graph.json) 폐기, 하드코딩 폴백 도형 0
 * - ACT 1 제외 (W-P1 전담), 출력 탭 부록 시트 전용
 * - W-A DAG + 실시간 RULES PASS/FAIL 직결
 * - W16 면적표 방식 가로 × 세로 (mm) 입력 UI (기본 420×297mm) → SVG viewBox·배치 자동 스케일
 * - window.UHP_ALGO_DIAGRAM.mount(el, api) 노출
 */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = mod;
  }
  if (root) {
    root.UHP_ALGO_DIAGRAM = mod;
    root.ALGO_DIAGRAM = mod;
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

  /* api / RES / 전역 W-A DAG · RULES 실시간 추출 (ACT 1 제외) */
  function extractLiveDag(api) {
    const nodes = [];
    const edges = [];
    const rules = [];

    let rawDag = null;
    try {
      if (api && typeof api.getAlgoDag === 'function') rawDag = api.getAlgoDag();
      else if (typeof RES !== 'undefined' && RES && RES.DAG) rawDag = RES.DAG;
      else if (typeof window !== 'undefined' && window.WA_DAG) rawDag = window.WA_DAG;
    } catch (e) {}

    if (rawDag && Array.isArray(rawDag.nodes)) {
      rawDag.nodes.forEach((n) => {
        // ACT 1 제외
        if (n && (n.act === 1 || String(n.stage || '').toUpperCase() === 'ACT1')) return;
        nodes.push({
          id: String(n.id || ''),
          label: String(n.label || n.name || n.id || ''),
          stage: String(n.stage || n.group || 'CORE'),
          status: n.status || null
        });
      });
      (rawDag.edges || []).forEach((e) => {
        if (e && e.from && e.to) edges.push({ from: String(e.from), to: String(e.to), label: e.label || '' });
      });
    }

    let rawRules = null;
    try {
      if (api && typeof api.getRules === 'function') rawRules = api.getRules();
      else if (typeof RES !== 'undefined' && RES && Array.isArray(RES.RULES)) rawRules = RES.RULES;
      else if (typeof window !== 'undefined' && Array.isArray(window.RULES)) rawRules = window.RULES;
    } catch (e) {}

    if (Array.isArray(rawRules)) {
      rawRules.forEach((r) => {
        if (!r) return;
        const pass = r.pass != null ? !!r.pass : (r.ok != null ? !!r.ok : null);
        rules.push({
          id: String(r.id || ''),
          name: String(r.name || r.label || r.id || ''),
          pass,
          val: r.val != null ? String(r.val) : (r.value != null ? String(r.value) : '')
        });
      });
    }

    return { nodes, edges, rules };
  }

  function renderSVG(dag, opts) {
    const wMm = Math.max(100, Number(opts && opts.widthMm) || DEFAULT_W_MM);
    const hMm = Math.max(80, Number(opts && opts.heightMm) || DEFAULT_H_MM);
    const nodes = (dag && Array.isArray(dag.nodes)) ? dag.nodes : [];
    const edges = (dag && Array.isArray(dag.edges)) ? dag.edges : [];
    const rules = (dag && Array.isArray(dag.rules)) ? dag.rules : [];

    if (!nodes.length && !rules.length) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wMm} ${hMm}" width="${wMm}mm" height="${hMm}mm" style="background:#fff;display:block;max-width:100%;height:auto;font-family:inherit;">
        <rect x="6" y="6" width="${wMm - 12}" height="${hMm - 12}" fill="none" stroke="#cbd5e1" stroke-width="0.4"/>
        <text x="${wMm / 2}" y="${hMm / 2 - 4}" text-anchor="middle" font-size="5" fill="#475569" font-weight="700">실시간 W-A DAG · RULES 데이터가 없습니다</text>
        <text x="${wMm / 2}" y="${hMm / 2 + 5}" text-anchor="middle" font-size="3.4" fill="#64748b">중심선을 닫고 설계 계산을 실행하면 부록 알고리즘 DAG가 자동 생성됩니다. (ACT 1 제외)</text>
      </svg>`;
    }

    const pad = 12;
    const headerH = 16;
    const ruleW = rules.length ? Math.min(115, wMm * 0.28) : 0;
    const dagW = wMm - pad * 2 - (ruleW ? ruleW + 8 : 0);
    const dagH = hMm - pad * 2 - headerH;

    // 스테이지별 열 배치
    const stages = [];
    const byStage = new Map();
    nodes.forEach((n) => {
      if (!byStage.has(n.stage)) { byStage.set(n.stage, []); stages.push(n.stage); }
      byStage.get(n.stage).push(n);
    });

    const pos = new Map();
    const nCols = Math.max(1, stages.length);
    const colW = dagW / nCols;
    const boxW = Math.min(46, colW * 0.78);
    const els = [];

    stages.forEach((st, ci) => {
      const list = byStage.get(st);
      const cx = pad + ci * colW + colW / 2;
      els.push(`<text x="${cx.toFixed(2)}" y="${(pad + headerH + 4).toFixed(2)}" text-anchor="middle" font-size="3.2" font-weight="700" fill="#334155">${esc(st)}</text>`);
      const availH = dagH - 10;
      const rowH = availH / Math.max(1, list.length);
      const boxH = Math.min(14, rowH * 0.72);
      list.forEach((n, ri) => {
        const cy = pad + headerH + 8 + ri * rowH + rowH / 2;
        pos.set(n.id, { x: cx, y: cy, w: boxW, h: boxH });
      });
    });

    // 엣지
    edges.forEach((e) => {
      const a = pos.get(e.from), b = pos.get(e.to);
      if (!a || !b) return;
      const x1 = a.x + a.w / 2, y1 = a.y, x2 = b.x - b.w / 2, y2 = b.y;
      const mx = (x1 + x2) / 2;
      els.push(`<path d="M${x1.toFixed(2)},${y1.toFixed(2)} C${mx.toFixed(2)},${y1.toFixed(2)} ${mx.toFixed(2)},${y2.toFixed(2)} ${x2.toFixed(2)},${y2.toFixed(2)}" fill="none" stroke="#64748b" stroke-width="0.35"/>`);
    });

    // 노드
    nodes.forEach((n) => {
      const p = pos.get(n.id);
      if (!p) return;
      const stroke = n.status === 'fail' ? '#dc2626' : (n.status === 'pass' ? '#16a34a' : '#0f172a');
      els.push(`<rect x="${(p.x - p.w / 2).toFixed(2)}" y="${(p.y - p.h / 2).toFixed(2)}" width="${p.w.toFixed(2)}" height="${p.h.toFixed(2)}" rx="1.4" fill="#f8fafc" stroke="${stroke}" stroke-width="0.45"/>`);
      els.push(`<text x="${p.x.toFixed(2)}" y="${(p.y + 1.1).toFixed(2)}" text-anchor="middle" font-size="2.7" fill="#0f172a">${esc(n.label.slice(0, 22))}</text>`);
    });

    // 우측 실시간 RULES PASS/FAIL 패널
    if (rules.length) {
      const rx = wMm - pad - ruleW;
      const ry = pad + headerH;
      els.push(`<rect x="${rx.toFixed(2)}" y="${ry.toFixed(2)}" width="${ruleW.toFixed(2)}" height="${dagH.toFixed(2)}" rx="1.5" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.4"/>`);
      els.push(`<text x="${(rx + 4).toFixed(2)}" y="${(ry + 6).toFixed(2)}" font-size="3.4" font-weight="700" fill="#0f172a">실시간 RULES 판정 (${rules.filter((r) => r.pass === true).length}/${rules.length})</text>`);
      const maxRows = Math.floor((dagH - 12) / 6.5);
      rules.slice(0, maxRows).forEach((r, idx) => {
        const y = ry + 12 + idx * 6.5;
        const badgeColor = r.pass === true ? '#16a34a' : (r.pass === false ? '#dc2626' : '#64748b');
        const badgeText = r.pass === true ? 'PASS' : (r.pass === false ? 'FAIL' : '—');
        els.push(`<rect x="${(rx + 4).toFixed(2)}" y="${(y - 3.2).toFixed(2)}" width="12" height="4.2" rx="0.8" fill="${badgeColor}"/>`);
        els.push(`<text x="${(rx + 10).toFixed(2)}" y="${(y - 0.3).toFixed(2)}" text-anchor="middle" font-size="2.3" font-weight="700" fill="#fff">${badgeText}</text>`);
        els.push(`<text x="${(rx + 18).toFixed(2)}" y="${(y - 0.3).toFixed(2)}" font-size="2.6" fill="#1e293b">${esc(r.name.slice(0, 26))}</text>`);
      });
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wMm} ${hMm}" width="${wMm}mm" height="${hMm}mm" style="background:#fff;display:block;max-width:100%;height:auto;font-family:inherit;">
      <rect x="4" y="4" width="${wMm - 8}" height="${hMm - 8}" fill="none" stroke="#0f172a" stroke-width="0.45"/>
      <text x="${pad}" y="${pad + 5}" font-size="5" font-weight="800" fill="#0f172a">비선형 역설계 알고리즘 DAG · 실시간 RULES (부록 시트)</text>
      <text x="${wMm - pad}" y="${pad + 5}" text-anchor="end" font-size="3.2" fill="#475569">${wMm} × ${hMm} mm · ACT 1 제외</text>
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
      const dag = extractLiveDag(api);
      const svg = renderSVG(dag, state);
      el.innerHTML = `
        <div style="font-family:inherit;padding:12px;color:var(--ink,#0f172a);background:var(--bg,transparent);">
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:10px;padding:8px 10px;background:var(--panel,#f8fafc);border:1px solid var(--line,#cbd5e1);border-radius:6px;font-size:12px;">
            <strong>부록: 알고리즘 DAG (T-B2)</strong>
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
      if (expBtn) expBtn.addEventListener('click', () => downloadSVG(`algo_dag_${state.widthMm}x${state.heightMm}mm.svg`, svg));
    }

    render();
    return { refresh: render, getState: () => Object.assign({}, state) };
  }

  return {
    version: '2.0.0',
    DEFAULT_W_MM,
    DEFAULT_H_MM,
    extractLiveDag,
    renderSVG,
    mount
  };
});
