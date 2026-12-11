/**
 * report-gen.js — 중정형 코어 플래너 3차 개편 (N10: 스튜디오 제출용 면적·법규 리포트 생성기)
 * 상태: ai-draft (neon), 2026-12-07
 *
 * 의존성 0 순수 JS 모듈 (Node CommonJS + 브라우저 window.REPORT_GEN 공용).
 * 입력 스냅샷으로부터 건폐율 · 용적률 · 층별 면적표 · 주호 타입/전용률 · 법정/계획 주차 · 채광/일조 판정을 산출하고
 * CSV(UTF-8 BOM) · Markdown · 인쇄용 A4 HTML 표로 변환한다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.REPORT_GEN = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function r2(v) {
    return Math.round((Number(v) || 0) * 100) / 100;
  }

  function pct(num, den) {
    if (!den || den <= 0) return 0;
    return r2((num / den) * 100);
  }

  function csvCell(v) {
    const s = String(v == null ? '' : v);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function escHTML(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function summarizeProject(input) {
    const d = input || {};
    const siteAreaM2 = Number(d.siteAreaM2) || 0;
    const bcrLimitPct = Number(d.bcrLimitPct) || 60;
    const farLimitPct = Number(d.farLimitPct) || 250;
    const floors = Array.isArray(d.floors) ? d.floors : [];
    const units = Array.isArray(d.units) ? d.units : [];
    const park = d.parking || {};
    const checks = d.checks || {};

    let aboveAreaM2 = 0;
    let belowAreaM2 = 0;
    let footprintAreaM2 = Number(d.footprintAreaM2) || 0;

    const floorRows = floors.map(function (f) {
      const a = r2(f.areaM2);
      const isBelow = String(f.floor || '').toUpperCase().startsWith('B');
      if (isBelow) belowAreaM2 += a;
      else aboveAreaM2 += a;
      if (!d.footprintAreaM2 && String(f.floor) === '1F') footprintAreaM2 = a;
      return {
        floor: String(f.floor || ''),
        use: String(f.use || ''),
        heightMm: Number(f.heightMm) || 0,
        areaM2: a,
        inFar: !isBelow
      };
    });

    const totalGfaM2 = r2(aboveAreaM2 + belowAreaM2);
    const bcrPct = pct(footprintAreaM2, siteAreaM2);
    const farPct = pct(aboveAreaM2, siteAreaM2);

    // 주호 타입별 집계
    const typeMap = {};
    let totalUnits = 0;
    let totalNetM2 = 0;
    let totalGrossResM2 = 0;
    units.forEach(function (u) {
      const k = String(u.type || '기타');
      const cnt = Number(u.count) || 0;
      const net = Number(u.netM2) || 0;
      const gross = Number(u.grossM2) || net;
      if (!typeMap[k]) typeMap[k] = { type: k, count: 0, netSumM2: 0, grossSumM2: 0 };
      typeMap[k].count += cnt;
      typeMap[k].netSumM2 += net * cnt;
      typeMap[k].grossSumM2 += gross * cnt;
      totalUnits += cnt;
      totalNetM2 += net * cnt;
      totalGrossResM2 += gross * cnt;
    });
    const unitRows = Object.keys(typeMap).map(function (k) {
      const t = typeMap[k];
      return {
        type: t.type,
        count: t.count,
        sharePct: pct(t.count, totalUnits),
        avgNetM2: t.count ? r2(t.netSumM2 / t.count) : 0,
        efficiencyPct: pct(t.netSumM2, t.grossSumM2)
      };
    });

    // 주차 & 기계실 법규 판정
    const parkLegal = Number(park.legal) || 0;
    const parkTotal = Number(park.planned) || 0;
    const extCount = Number(park.extended) || 0;
    const disCount = Number(park.disabled) || 0;
    const evCount = Number(park.ev) || 0;
    const mepAreaM2 = Number(park.mepAreaM2) || 0;

    const extPct = pct(extCount, parkTotal);
    const disPct = pct(disCount, parkTotal);
    const evPct = pct(evCount, parkTotal);
    const mepPct = pct(mepAreaM2, totalGfaM2);

    const lawItems = [
      { id: 'BCR', label: '건폐율', actual: bcrPct + '%', limit: '≤ ' + bcrLimitPct + '%', pass: bcrPct <= bcrLimitPct },
      { id: 'FAR', label: '용적률', actual: farPct + '%', limit: '≤ ' + farLimitPct + '%', pass: farPct <= farLimitPct },
      { id: 'PARK_TOTAL', label: '주차 총 대수', actual: parkTotal + '대', limit: '≥ ' + parkLegal + '대', pass: parkTotal >= parkLegal },
      { id: 'PARK_EXT', label: '확장형 주차 비율', actual: extPct + '%', limit: '≥ 30%', pass: extPct >= 30 },
      { id: 'PARK_DIS', label: '장애인 주차 비율', actual: disPct + '%', limit: '≥ 2%', pass: disPct >= 2 },
      { id: 'PARK_EV', label: '전기차 충전 비율', actual: evPct + '%', limit: '≥ 5%', pass: evPct >= 5 },
      { id: 'MEP_AREA', label: '기계·전기실 면적', actual: mepPct + '%', limit: '≥ 3% (연면적)', pass: mepPct >= 3 },
      {
        id: 'DAYLIGHT',
        label: '거실·침실 채광 (≥1/10)',
        actual: (checks.daylightFailCount || 0) === 0 ? '전 실 충족' : checks.daylightFailCount + '실 미달',
        limit: '미달 0실',
        pass: (checks.daylightFailCount || 0) === 0
      },
      {
        id: 'SUN_COURT',
        label: '중정 일조 (courtSunRatio)',
        actual: r2((checks.courtSunRatio || 0) * 100) + '%',
        limit: '≥ 50% 권장',
        pass: (checks.courtSunRatio || 0) >= 0.5
      }
    ];

    return {
      meta: {
        status: 'ai-draft (neon)',
        projectName: d.projectName || '춘천 후평동 904 중정형 주거동',
        version: d.version || 'rev3',
        generatedAt: d.generatedAt || new Date().toISOString()
      },
      kpi: {
        siteAreaM2: r2(siteAreaM2),
        footprintAreaM2: r2(footprintAreaM2),
        aboveAreaM2: r2(aboveAreaM2),
        belowAreaM2: r2(belowAreaM2),
        totalGfaM2,
        bcrPct,
        farPct,
        totalUnits,
        avgEfficiencyPct: pct(totalNetM2, totalGrossResM2),
        parkPlanned: parkTotal,
        parkLegal,
        allLawPass: lawItems.every(function (x) { return x.pass; })
      },
      floorRows,
      unitRows,
      lawItems
    };
  }

  function toCSV(summary) {
    const lines = [];
    lines.push(['섹션', '항목', '값1', '값2', '비고/판정'].map(csvCell).join(','));
    lines.push(['개요', '대지면적(㎡)', summary.kpi.siteAreaM2, '', ''].map(csvCell).join(','));
    lines.push(['개요', '건축면적(㎡) / 건폐율(%)', summary.kpi.footprintAreaM2, summary.kpi.bcrPct + '%', ''].map(csvCell).join(','));
    lines.push(['개요', '지상연면적(㎡) / 용적률(%)', summary.kpi.aboveAreaM2, summary.kpi.farPct + '%', ''].map(csvCell).join(','));
    lines.push(['개요', '총 연면적(㎡)', summary.kpi.totalGfaM2, '지하 ' + summary.kpi.belowAreaM2 + '㎡', ''].map(csvCell).join(','));
    lines.push(['개요', '총 세대수 / 평균 전용률', summary.kpi.totalUnits + '세대', summary.kpi.avgEfficiencyPct + '%', ''].map(csvCell).join(','));
    summary.floorRows.forEach(function (f) {
      lines.push(['층별면적', f.floor, f.areaM2 + '㎡', f.heightMm + 'mm', f.use].map(csvCell).join(','));
    });
    summary.unitRows.forEach(function (u) {
      lines.push(['주호타입', u.type, u.count + '세대 (' + u.sharePct + '%)', '평균 전용 ' + u.avgNetM2 + '㎡', '전용률 ' + u.efficiencyPct + '%'].map(csvCell).join(','));
    });
    summary.lawItems.forEach(function (l) {
      lines.push(['법규검토', l.label, l.actual, l.limit, l.pass ? 'PASS' : 'WARN'].map(csvCell).join(','));
    });
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  function toMarkdown(summary) {
    const out = [];
    out.push('# ' + summary.meta.projectName + ' — 면적·법규 요약표');
    out.push('');
    out.push('> 버전: `' + summary.meta.version + '` · 생성: `' + summary.meta.generatedAt + '` · 상태: `' + summary.meta.status + '`');
    out.push('');
    out.push('## 1. 건축 개요 KPI');
    out.push('| 항목 | 수치 |');
    out.push('|---|---|');
    out.push('| 대지면적 | ' + summary.kpi.siteAreaM2 + ' ㎡ |');
    out.push('| 건축면적 / 건폐율 | ' + summary.kpi.footprintAreaM2 + ' ㎡ (' + summary.kpi.bcrPct + '%) |');
    out.push('| 지상 연면적 / 용적률 | ' + summary.kpi.aboveAreaM2 + ' ㎡ (' + summary.kpi.farPct + '%) |');
    out.push('| 총 연면적 (지하 포함) | ' + summary.kpi.totalGfaM2 + ' ㎡ (지하 ' + summary.kpi.belowAreaM2 + ' ㎡) |');
    out.push('| 총 세대수 / 평균 전용률 | ' + summary.kpi.totalUnits + ' 세대 (' + summary.kpi.avgEfficiencyPct + '%) |');
    out.push('| 주차 (계획 / 법정) | ' + summary.kpi.parkPlanned + ' / ' + summary.kpi.parkLegal + ' 대 |');
    out.push('');
    out.push('## 2. 층별 면적표');
    out.push('| 층 | 용도 | 층고 (mm) | 면적 (㎡) | 용적률 산입 |');
    out.push('|---|---|---:|---:|---|');
    summary.floorRows.forEach(function (f) {
      out.push('| ' + f.floor + ' | ' + f.use + ' | ' + f.heightMm + ' | ' + f.areaM2 + ' | ' + (f.inFar ? '포함' : '제외(지하)') + ' |');
    });
    out.push('');
    out.push('## 3. 주호 타입별 현황');
    out.push('| 타입 | 세대수 | 비율 | 평균 전용 (㎡) | 전용률 |');
    out.push('|---|---:|---:|---:|---:|');
    summary.unitRows.forEach(function (u) {
      out.push('| ' + u.type + ' | ' + u.count + ' | ' + u.sharePct + '% | ' + u.avgNetM2 + ' | ' + u.efficiencyPct + '% |');
    });
    out.push('');
    out.push('## 4. 법규 · 성능 체크리스트');
    out.push('| 항목 | 계획치 | 기준 | 판정 |');
    out.push('|---|---|---|---|');
    summary.lawItems.forEach(function (l) {
      out.push('| ' + l.label + ' | ' + l.actual + ' | ' + l.limit + ' | ' + (l.pass ? 'PASS' : 'WARN') + ' |');
    });
    return out.join('\n') + '\n';
  }

  function toPrintableHTML(summary) {
    const lawRows = summary.lawItems.map(function (l) {
      const cls = l.pass ? 'pass' : 'warn';
      return '<tr><td>' + escHTML(l.label) + '</td><td>' + escHTML(l.actual) + '</td><td>' + escHTML(l.limit) + '</td><td class="' + cls + '">' + (l.pass ? 'PASS' : 'WARN') + '</td></tr>';
    }).join('');
    const flRows = summary.floorRows.map(function (f) {
      return '<tr><td>' + escHTML(f.floor) + '</td><td>' + escHTML(f.use) + '</td><td>' + escHTML(f.heightMm) + '</td><td>' + escHTML(f.areaM2) + '</td></tr>';
    }).join('');
    return (
      '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>' + escHTML(summary.meta.projectName) +
      '</title><style>body{font-family:sans-serif;max-width:800px;margin:24px auto;color:#222}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #ccc;padding:6px 8px;font-size:12px;text-align:left}th{background:#f3f4f6}.pass{color:#137333;font-weight:700}.warn{color:#c5221f;font-weight:700}</style></head><body>' +
      '<h1>' + escHTML(summary.meta.projectName) + '</h1>' +
      '<p>건폐율 ' + summary.kpi.bcrPct + '% · 용적률 ' + summary.kpi.farPct + '% · ' + summary.kpi.totalUnits + '세대 · 주차 ' + summary.kpi.parkPlanned + '/' + summary.kpi.parkLegal + '대</p>' +
      '<h2>층별 면적표</h2><table><tr><th>층</th><th>용도</th><th>층고(mm)</th><th>면적(㎡)</th></tr>' + flRows + '</table>' +
      '<h2>법규 체크리스트</h2><table><tr><th>항목</th><th>계획치</th><th>기준</th><th>판정</th></tr>' + lawRows + '</table>' +
      '</body></html>'
    );
  }

  /* W16-2 (D-715, MEETING-2026-12-10-PANEL-SITE §1): 표 1 설계개요 · 표 2 프로그램 개요 — 면적 · % = 0.00 (셋째 자리 반올림), 높이 m 0.00, 주차 = 올림 정수.
     입력 d = {site:{addr, zone, areaM2}, bldg:{footprintM2, floors:[{no, use, hMm, areaM2}], below:[{no, areaM2}], topM, bcrMax, farMax}, units:[{type, count, netM2}], park:{legal, planned}, uses:{pub, res}} */
  function f2(v) { return (Math.round((Number(v) || 0) * 100 + 1e-9) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function vlen(t) { let n = 0; for (const ch of String(t)) n += /[ᄀ-ᇿ㄰-㆏가-힯㎡]/.test(ch) ? 1 : 0.58; return n; }
  function designTables(d) {
    d = d || {}; const S = d.site || {}, B = d.bldg || {}, U = d.units || [], K = d.park || {};
    const fl = (B.floors || []), bl = (B.below || []), above = fl.reduce((t, f) => t + (+f.areaM2 || 0), 0), below = bl.reduce((t, f) => t + (+f.areaM2 || 0), 0);
    const site = +S.areaM2 || 0, bcr = site ? (+B.footprintM2 || 0) / site * 100 : 0, far = site ? above / site * 100 : 0, nU = U.reduce((t, u) => t + (+u.count || 0), 0);
    const pub = fl.filter(f => f.kind === 'pub').length, legal = Math.ceil((+K.legal || 0) - 1e-9), plan = Math.ceil((+K.planned || 0) - 1e-9);
    const t1 = { id: 't1', title: '표 1 · 설계개요', head: ['구분', '내용'], rows: [
      ['대지위치', S.addr || '강원특별자치도 춘천시 후평동 904'],
      ['지역 · 지구', S.zone || '도시지역, 준주거지역'],
      ['건축물 용도', `1–${pub}F 제1·2종 근린생활시설 / ${pub + 1}F 이상 공동주택`],
      ['대지면적', f2(site) + ' ㎡'],
      ['건축면적', f2(B.footprintM2) + ' ㎡'],
      ['건폐율', f2(bcr) + ' % (법정 ' + (B.bcrMax != null ? B.bcrMax : 70) + ' % 이하)'],
      ['연면적', `${f2(above + below)} ㎡ (지상 ${f2(above)} · 지하 ${f2(below)})`],
      ['용적률 산정용 연면적', f2(above) + ' ㎡'],
      ['용적률', f2(far) + ' % (법정 ' + (B.farMax != null ? B.farMax : 500) + ' % 이하)'],
      ['규모', `지하 ${bl.length}층 / 지상 ${fl.length}층`],
      ['최고높이', f2(B.topM) + ' m'],
      ['세대수', nU + ' 세대'],
      ['주차대수', `계획 ${plan} 대 (법정 ${legal} 대 이상)`]] };
    const rows2 = fl.slice().sort((a, b) => b.no - a.no).concat(bl.slice().sort((a, b) => b.no - a.no)).map(f => [f.no > 0 ? f.no + 'F' : 'B' + (1 - f.no), f.use || (f.no > 0 ? '' : '주차장 · 기계실'), f.hMm ? f2(f.hMm / 1000) : '—', f2(f.areaM2), '']);
    U.forEach(u => rows2.push(['타입 ' + u.type, '공동주택', '—', f2(u.netM2) + ' (전용)', `${u.count} 세대 · ${f2(nU ? u.count / nU * 100 : 0)} %`]));
    const t2 = { id: 't2', title: '표 2 · 프로그램 개요', head: ['층 · 구분', '용도', '층고 (m)', '면적 (㎡)', '비고'], rows: rows2, foot: ['합계', '', '', f2(above + below), nU + ' 세대'] };
    return { t1, t2 };
  }
  /* 1:1 mm 맞춤: 상자 W × H (mm)에 넘침 없이 — 글자 높이 fs = min(세로 맞춤, 가로 맞춤), 칸 폭 = 글자 길이 비례로 W 꽉, 행 높이 = (H − 제목) / 행 수 */
  function tableFit(t, wMm, hMm) {
    const all = [t.head].concat(t.rows, t.foot ? [t.foot] : []), nc = t.head.length, n = all.length;
    const cw = t.head.map((_, j) => Math.max.apply(null, all.map(r => vlen(r[j] || '')))), U = cw.reduce((a, b) => a + b, 0);
    const fsH = hMm / (1.7 + n * 1.75), fsW = wMm / (U + nc * 1.2), fs = Math.min(fsH, fsW, 4.2), titleH = fs * 1.7, rowH = (hMm - titleH) / n;
    const pad = 0.6 * fs, free = wMm - (U * fs + nc * 2 * pad), colW = cw.map(c => c * fs + 2 * pad + free * (c / U));
    return { fs, titleH, rowH, colW, rows: all, n, over: fsH < 1.2 || fsW < 1.2 };
  }
  function tableSVG(t, wMm, hMm) {
    const F = tableFit(t, wMm, hMm), e = escHTML; let y = F.titleH, o = [];
    o.push(`<text x="0" y="${(F.fs * 1.25).toFixed(3)}" font-size="${(F.fs * 1.1).toFixed(3)}" font-weight="700">${e(t.title)}</text>`);
    o.push(`<rect x="0" y="${y.toFixed(3)}" width="${wMm}" height="${F.rowH.toFixed(3)}" fill="#f5f5f5"/>`);
    F.rows.forEach((r, i) => { let x = 0; r.forEach((c, j) => { const num = j > 0 && /^[\d.,\s%㎡()대세]+$/.test(String(c)) && String(c).trim() !== ''; o.push(`<text x="${(num ? x + F.colW[j] - 0.6 * F.fs : x + 0.6 * F.fs).toFixed(3)}" y="${(y + F.rowH / 2 + F.fs * 0.35).toFixed(3)}" font-size="${F.fs.toFixed(3)}"${num ? ' text-anchor="end"' : ''}${i === 0 || (t.foot && i === F.n - 1) ? ' font-weight="700"' : ''}>${e(c)}</text>`); x += F.colW[j]; });
      y += F.rowH; if (i < F.n - 1) o.push(`<line x1="0" y1="${y.toFixed(3)}" x2="${wMm}" y2="${y.toFixed(3)}" stroke="#000" stroke-width="${i === 0 || (t.foot && i === F.n - 2) ? 0.35 : 0.13}"/>`); });
    let x = 0; F.colW.slice(0, -1).forEach(w => { x += w; o.push(`<line x1="${x.toFixed(3)}" y1="${F.titleH.toFixed(3)}" x2="${x.toFixed(3)}" y2="${hMm}" stroke="#000" stroke-width="0.13"/>`); });
    o.push(`<rect x="0" y="${F.titleH.toFixed(3)}" width="${wMm}" height="${(hMm - F.titleH).toFixed(3)}" fill="none" stroke="#000" stroke-width="0.35"/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${wMm}mm" height="${hMm}mm" viewBox="0 0 ${wMm} ${hMm}" font-family="IBM Plex Sans KR, sans-serif" data-fs="${F.fs.toFixed(3)}" data-over="${F.over ? 1 : 0}">${o.join('')}</svg>`;
  }
  function tableCSV(t) { return '﻿' + [t.head].concat(t.rows, t.foot ? [t.foot] : []).map(r => r.map(csvCell).join(',')).join('\r\n'); }
  function tableMD(t) { const L = [t.head].concat(t.rows, t.foot ? [t.foot] : []).map(r => '| ' + r.map(c => String(c).replace(/\|/g, '\\|')).join(' | ') + ' |'); L.splice(1, 0, '|' + t.head.map(() => '---').join('|') + '|'); return '### ' + t.title + '\n\n' + L.join('\n') + '\n'; }

  return {
    designTables, tableFit, tableSVG, tableCSV, tableMD,
    summarizeProject,
    toCSV,
    toMarkdown,
    toPrintableHTML
  };
});
