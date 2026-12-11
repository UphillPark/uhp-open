/**
 * model-kit.js — ④ 출력 모드 안 모형 제작 도움기 (3-1: 1:500 매스 콘타/STL · 3-2: 1:200 Exploded 레이저컷 DXF)
 * 소유권: Gemini (tools/core-planner/portfolio/model-kit.js)
 * 계약: SPEC-MODES.md §2-3 · §4, TRACKER T-A1 · T-D5 · T-A4 · D-695
 * 절대 규칙(D-695): RES(W15-E0) · getPortfolioApi()만 읽기, 자체 상수 · 하드코딩 폴백 도형 0 (데이터 없으면 빈 출력 + 안내 문구)
 * 의존성 0 순수 JS (Node CommonJS + 브라우저 window.UHP_MODEL_KIT 공용)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UHP_MODEL_KIT = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------------- 1. 레이저컷 전용 DXF 레이어 규격 ---------------- */
  // 레이저커터 표준 색 분리: 빨강=절단(M-CUT), 초록=반칼접기(M-SCORE/M-FOLD), 파랑=각인(M-ENGRAVE), 회색=시트가이드(M-SHEET)
  const MK_LAYERS = {
    'M-CUT':     { color: '#dc2626', aci: 1, lw: 0.18, dxfLw: 9,  dash: '' },
    'M-SCORE':   { color: '#16a34a', aci: 3, lw: 0.14, dxfLw: 9,  dash: '4,3' },
    'M-FOLD':    { color: '#16a34a', aci: 3, lw: 0.14, dxfLw: 9,  dash: '4,3' },
    'M-ENGRAVE': { color: '#2563eb', aci: 5, lw: 0.10, dxfLw: 5,  dash: '' },
    'M-SHEET':   { color: '#94a3b8', aci: 8, lw: 0.12, dxfLw: 5,  dash: '8,4' }
  };

  // 지반·맥락 제외 레이어 판별 (W8.LY 키 및 모델링 레이어명)
  const EXCLUDE_STL_LAYERS = new Set([
    'terrain', 'soil', 'context', 'site_bnd', 'paving',
    '00_Site::Terrain_GL', '00_Site::Context_Buildings', '00_Site::Boundary', '00_Site::Paving_Deck'
  ]);

  function isExcludedForMassSTL(meshItem) {
    if (!meshItem) return true;
    const lay = String(meshItem.lay || (meshItem.o && meshItem.o.lay) || '');
    const name = String(meshItem.name || (meshItem.o && meshItem.o.name) || '');
    if (EXCLUDE_STL_LAYERS.has(lay)) return true;
    if (/Terrain_GL|Context_Buildings|terrain|soil|context/i.test(lay)) return true;
    if (/Terrain_GL|Context_Buildings/i.test(name)) return true;
    return false;
  }

  function isTerrainMesh(meshItem) {
    if (!meshItem) return false;
    const lay = String(meshItem.lay || (meshItem.o && meshItem.o.lay) || '');
    const name = String(meshItem.name || (meshItem.o && meshItem.o.name) || '');
    return lay === 'terrain' || lay === 'soil' || /Terrain_GL/i.test(lay) || /Terrain_GL/i.test(name);
  }

  function createSheet2D() {
    const items = [];
    return {
      items,
      line(layer, x1, y1, x2, y2) { items.push({ kind: 'line', layer, x1, y1, x2, y2 }); },
      rect(layer, x, y, w, h) { items.push({ kind: 'rect', layer, x, y, w, h }); },
      poly(layer, pts, closed) { items.push({ kind: 'poly', layer, pts, closed: !!closed }); },
      text(layer, x, y, str, sizeMm) { items.push({ kind: 'text', layer, x, y, str: String(str), size: sizeMm || 3.5 }); }
    };
  }

  function sheetToDXF(sh) {
    const out = [];
    const p = (c, v) => { out.push(String(c), String(v)); };
    p(0, 'SECTION'); p(2, 'HEADER'); p(9, '$INSUNITS'); p(70, 4); p(0, 'ENDSEC');
    p(0, 'SECTION'); p(2, 'TABLES');
    p(0, 'TABLE'); p(2, 'LAYER'); p(70, Object.keys(MK_LAYERS).length);
    Object.keys(MK_LAYERS).forEach((name) => {
      const st = MK_LAYERS[name];
      p(0, 'LAYER'); p(2, name); p(70, 0); p(62, st.aci); p(6, st.dash ? 'DASHED' : 'CONTINUOUS'); p(370, st.dxfLw);
    });
    p(0, 'ENDTAB'); p(0, 'ENDSEC');
    p(0, 'SECTION'); p(2, 'ENTITIES');
    (sh && sh.items || []).forEach((it) => {
      if (it.kind === 'line') {
        p(0, 'LINE'); p(8, it.layer);
        p(10, it.x1.toFixed(3)); p(20, it.y1.toFixed(3)); p(30, 0);
        p(11, it.x2.toFixed(3)); p(21, it.y2.toFixed(3)); p(31, 0);
      } else if (it.kind === 'rect') {
        const pts = [[it.x, it.y], [it.x + it.w, it.y], [it.x + it.w, it.y + it.h], [it.x, it.y + it.h]];
        p(0, 'LWPOLYLINE'); p(8, it.layer); p(90, 4); p(70, 1);
        pts.forEach((pt) => { p(10, pt[0].toFixed(3)); p(20, pt[1].toFixed(3)); });
      } else if (it.kind === 'poly' && it.pts.length >= 2) {
        p(0, 'LWPOLYLINE'); p(8, it.layer); p(90, it.pts.length); p(70, it.closed ? 1 : 0);
        it.pts.forEach((pt) => { p(10, pt[0].toFixed(3)); p(20, pt[1].toFixed(3)); });
      } else if (it.kind === 'text') {
        p(0, 'TEXT'); p(8, it.layer);
        p(10, it.x.toFixed(3)); p(20, it.y.toFixed(3)); p(30, 0);
        p(40, (it.size || 3.5).toFixed(2)); p(1, it.str);
      }
    });
    p(0, 'ENDSEC'); p(0, 'EOF');
    return out.join('\n');
  }

  function sheetToSVG(sh, opt) {
    const o = Object.assign({ widthPx: 920, heightPx: 540, bedW: 0, bedH: 0, emptyMsg: '' }, opt || {});
    const items = (sh && sh.items) || [];
    if (!items.length) {
      const msg = (o.emptyMsg || '표시할 모형 기하 데이터가 없습니다. 중심선을 닫고 설계 계산을 완료하세요.').replace(/&/g, '&amp;').replace(/</g, '&lt;');
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 180" width="${o.widthPx}" height="180" style="background:#fff;display:block;max-width:100%;height:auto;font-family:inherit;"><text x="300" y="96" text-anchor="middle" font-size="14" fill="#64748b">${msg}</text></svg>`;
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const grow = (x, y) => {
      if (!isFinite(x) || !isFinite(y)) return;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    };
    items.forEach((it) => {
      if (it.kind === 'line') { grow(it.x1, it.y1); grow(it.x2, it.y2); }
      else if (it.kind === 'rect') { grow(it.x, it.y); grow(it.x + it.w, it.y + it.h); }
      else if (it.kind === 'poly') { it.pts.forEach((pt) => grow(pt[0], pt[1])); }
      else if (it.kind === 'text') { grow(it.x, it.y); }
    });
    if (!isFinite(minX)) { minX = 0; minY = 0; maxX = 100; maxY = 100; }
    if (o.bedW > 0 && o.bedH > 0) { grow(0, 0); grow(o.bedW, o.bedH); }

    const pad = Math.max(8, Math.max(maxX - minX, maxY - minY) * 0.04);
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;
    const vw = maxX - minX, vh = maxY - minY;
    const tx = (x) => (x - minX).toFixed(2);
    const ty = (y) => (maxY - y).toFixed(2);
    const swBase = Math.max(vw, vh) / 650;

    const els = [];
    if (o.bedW > 0 && o.bedH > 0) {
      els.push(`<rect x="${tx(0)}" y="${ty(o.bedH)}" width="${o.bedW}" height="${o.bedH}" fill="none" stroke="#94a3b8" stroke-width="${(swBase * 1.1).toFixed(2)}" stroke-dasharray="6,4"/>`);
    }
    items.forEach((it) => {
      const st = MK_LAYERS[it.layer] || MK_LAYERS['M-CUT'];
      const sw = (st.lw * swBase * 6).toFixed(2);
      const dash = st.dash ? ` stroke-dasharray="${st.dash}"` : '';
      if (it.kind === 'line') {
        els.push(`<line x1="${tx(it.x1)}" y1="${ty(it.y1)}" x2="${tx(it.x2)}" y2="${ty(it.y2)}" stroke="${st.color}" stroke-width="${sw}"${dash}/>`);
      } else if (it.kind === 'rect') {
        els.push(`<rect x="${tx(it.x)}" y="${ty(it.y + it.h)}" width="${it.w.toFixed(2)}" height="${it.h.toFixed(2)}" fill="none" stroke="${st.color}" stroke-width="${sw}"${dash}/>`);
      } else if (it.kind === 'poly') {
        const pts = it.pts.map((pt) => `${tx(pt[0])},${ty(pt[1])}`).join(' ');
        const tag = it.closed ? 'polygon' : 'polyline';
        els.push(`<${tag} points="${pts}" fill="none" stroke="${st.color}" stroke-width="${sw}"${dash}/>`);
      } else if (it.kind === 'text') {
        const fs = Math.max(it.size || 3.5, swBase * 9).toFixed(2);
        const safe = String(it.str).replace(/&/g, '&amp;').replace(/</g, '&lt;');
        els.push(`<text x="${tx(it.x)}" y="${ty(it.y)}" font-size="${fs}" font-family="inherit" fill="${st.color}">${safe}</text>`);
      }
    });

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw.toFixed(2)} ${vh.toFixed(2)}" width="${o.widthPx}" height="${o.heightPx}" style="background:#fff;display:block;max-width:100%;height:auto;font-family:inherit;">\n  ${els.join('\n  ')}\n</svg>`;
  }

  /* ---------------- 2. API 실데이터 추출 (D-695: 폴백 도형 0) ---------------- */
  function pt2(p) {
    if (Array.isArray(p)) return [Number(p[0]) || 0, Number(p[1]) || 0];
    return [Number(p.x) || 0, Number(p.y) || 0];
  }

  function pt3(p) {
    if (Array.isArray(p)) return [Number(p[0]) || 0, Number(p[1]) || 0, Number(p[2]) || 0];
    return [Number(p.x) || 0, Number(p.y) || 0, Number(p.z) || 0];
  }

  /* Terrain_GL 메쉬에서 등고선 Z 슬라이스 추출 (평면 z=Z와 삼각형 교차 → 선분 체이닝) */
  function sliceTerrainMeshes(meshes, realStep) {
    const terrainMeshes = (meshes || []).filter(isTerrainMesh);
    if (!terrainMeshes.length) return [];

    let zMin = Infinity, zMax = -Infinity;
    terrainMeshes.forEach((x) => {
      const v = x.m && x.m.v;
      if (!v) return;
      for (let i = 2; i < v.length; i += 3) {
        const z = v[i];
        if (isFinite(z)) {
          if (z < zMin) zMin = z;
          if (z > zMax) zMax = z;
        }
      }
    });
    if (!isFinite(zMin) || zMax <= zMin) return [];

    const startZ = Math.ceil(zMin / realStep) * realStep;
    const contours = [];
    const maxLevels = 60;
    for (let z = startZ, lv = 0; z <= zMax + 1e-3 && lv < maxLevels; z += realStep, lv++) {
      const segs = [];
      terrainMeshes.forEach((x) => {
        const v = x.m && x.m.v, t = x.m && x.m.t;
        if (!v || !t) return;
        for (let i = 0; i < t.length; i += 3) {
          const idx = [t[i], t[i + 1], t[i + 2]];
          const pts = [];
          for (let e = 0; e < 3; e++) {
            const a = idx[e] * 3, b = idx[(e + 1) % 3] * 3;
            const za = v[a + 2], zb = v[b + 2];
            if ((za <= z && zb > z) || (zb <= z && za > z)) {
              const k = (z - za) / (zb - za);
              pts.push([v[a] + (v[b] - v[a]) * k, v[a + 1] + (v[b + 1] - v[a + 1]) * k]);
            }
          }
          if (pts.length === 2 && Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) > 1) {
            segs.push(pts);
          }
        }
      });
      if (!segs.length) continue;
      const chains = chainSegments(segs);
      // 가장 긴 윤곽 체인 선택 (복수 윤곽 시 모두 등록)
      chains.forEach((poly) => {
        if (poly.length >= 3) contours.push({ z, poly });
      });
    }
    return contours;
  }

  function chainSegments(segs) {
    const used = new Uint8Array(segs.length);
    const chains = [];
    const eps = 5.0; // mm
    for (let i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      const ch = [segs[i][0], segs[i][1]];
      let grew = true;
      while (grew) {
        grew = false;
        const head = ch[0], tail = ch[ch.length - 1];
        for (let j = 0; j < segs.length; j++) {
          if (used[j]) continue;
          const s = segs[j];
          if (Math.hypot(s[0][0] - tail[0], s[0][1] - tail[1]) < eps) {
            ch.push(s[1]); used[j] = 1; grew = true; break;
          } else if (Math.hypot(s[1][0] - tail[0], s[1][1] - tail[1]) < eps) {
            ch.push(s[0]); used[j] = 1; grew = true; break;
          } else if (Math.hypot(s[1][0] - head[0], s[1][1] - head[1]) < eps) {
            ch.unshift(s[0]); used[j] = 1; grew = true; break;
          } else if (Math.hypot(s[0][0] - head[0], s[0][1] - head[1]) < eps) {
            ch.unshift(s[1]); used[j] = 1; grew = true; break;
          }
        }
      }
      if (ch.length >= 3) chains.push(ch);
    }
    return chains;
  }

  function extractFromApi(api) {
    const out = { meshes: [], contours: [], floors: [], walls: [], roofBays: [] };
    if (!api) return out;

    let sc = null;
    try { sc = api.getW8Scene ? api.getW8Scene() : null; } catch (e) { sc = null; }
    let r3 = null;
    try { r3 = api.getRoofV2 ? api.getRoofV2() : null; } catch (e) { r3 = null; }

    // 1. W8 lite 메쉬 우선 사용 (W8 전역이 있으면 W8.meshes(sc, 'lite'), 없으면 sc.meshes)
    if (sc) {
      if (typeof W8 !== 'undefined' && typeof W8.meshes === 'function') {
        try {
          const lm = W8.meshes(sc, 'lite');
          if (Array.isArray(lm) && lm.length) out.meshes = lm;
        } catch (e) {}
      }
      if (!out.meshes.length && Array.isArray(sc.meshes)) {
        out.meshes = sc.meshes;
      }
      if (Array.isArray(sc.contours) && sc.contours.length) {
        out.contours = sc.contours.map((c) => ({
          z: Number(c.z) || 0,
          poly: (c.poly || c.pts || c.P || []).map(pt2)
        })).filter((c) => c.poly.length >= 3);
      }

      // 2. 층별 바닥판 (sc.objs에서 lay === 'slab' 추출)
      if (Array.isArray(sc.objs)) {
        const slabMap = new Map();
        sc.objs.forEach((o) => {
          if (o.lay !== 'slab' || !o.P || o.P.length < 3) return;
          const fl = o.fl != null ? o.fl : 0;
          const id = fl <= 0 ? `B${1 - fl}` : `${fl}F`;
          const z = Number(o.z0 != null ? o.z0 : (o.z || 0));
          if (!slabMap.has(id)) slabMap.set(id, { id, z, outer: o.P.map(pt2), holes: [] });
          else {
            const cur = slabMap.get(id);
            if (o.H && Array.isArray(o.H)) o.H.forEach((h) => cur.holes.push(h.map(pt2)));
          }
          if (o.H && Array.isArray(o.H)) {
            const cur = slabMap.get(id);
            if (!cur.holes.length) o.H.forEach((h) => cur.holes.push(h.map(pt2)));
          }
        });
        out.floors = [...slabMap.values()].sort((a, b) => a.z - b.z);
      }
    }

    // 3. 외벽 + 창 개구부 (roof3Model 실기하: walls + glass / F.bays)
    if (r3) {
      const flList = (r3.FL && r3.FL.list) || [];
      const flZs = flList.map((f) => Number(f.z) || 0);
      const wallGroups = new Map();

      (r3.walls || []).forEach((w, idx) => {
        if (!w.P || w.P.length < 3 || w.step) return;
        const a = w.a ? pt2(w.a) : pt2(w.P[0]);
        const b = w.b ? pt2(w.b) : pt2(w.P[1]);
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 100) return;
        const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
        const key = `${w.own || 'W'}_${Math.round(a[0] / 50)}_${Math.round(a[1] / 50)}_${Math.round(b[0] / 50)}_${Math.round(b[1] / 50)}`;
        let zMin = Infinity, zMax = -Infinity;
        w.P.forEach((p) => {
          const pz = Number(p.z) || 0;
          if (pz < zMin) zMin = pz;
          if (pz > zMax) zMax = pz;
        });
        if (!wallGroups.has(key)) {
          wallGroups.set(key, {
            id: `${w.own || 'WALL'}-${idx + 1}`,
            a, b, ux, uy, len,
            zMin, zMax,
            h: Math.max(0, zMax - zMin),
            flZs,
            openings: []
          });
        } else {
          const g = wallGroups.get(key);
          g.zMin = Math.min(g.zMin, zMin);
          g.zMax = Math.max(g.zMax, zMax);
          g.h = Math.max(0, g.zMax - g.zMin);
        }
      });

      // glass 개구부를 해당 외벽에 투영 (RES.DEF/w8 실기하)
      const wallsArr = [...wallGroups.values()];
      (r3.glass || []).forEach((gl) => {
        if (!gl.P || gl.P.length < 3) return;
        let cx = 0, cy = 0, gz0 = Infinity, gz1 = -Infinity;
        gl.P.forEach((p) => {
          cx += p.x; cy += p.y;
          if (p.z < gz0) gz0 = p.z;
          if (p.z > gz1) gz1 = p.z;
        });
        cx /= gl.P.length; cy /= gl.P.length;
        // 가장 가까운 외벽 찾기
        let best = null, bestD = 300;
        wallsArr.forEach((wg) => {
          const dx = cx - wg.a[0], dy = cy - wg.a[1];
          const u = dx * wg.ux + dy * wg.uy;
          const d = Math.abs(-dx * wg.uy + dy * wg.ux);
          if (u >= -50 && u <= wg.len + 50 && d < bestD) {
            bestD = d; best = wg;
          }
        });
        if (best) {
          let u0 = Infinity, u1 = -Infinity;
          gl.P.forEach((p) => {
            const u = (p.x - best.a[0]) * best.ux + (p.y - best.a[1]) * best.uy;
            if (u < u0) u0 = u;
            if (u > u1) u1 = u;
          });
          if (u1 - u0 > 50 && gz1 - gz0 > 50) {
            best.openings.push({ u0, u1, z0: gz0 - best.zMin, z1: gz1 - best.zMin });
          }
        }
      });
      out.walls = wallsArr;

      // 4. 지붕 v2 실기하 (r3.roofs 각 조각의 3D 꼭짓점)
      (r3.roofs || []).forEach((rf, idx) => {
        if (!rf.P || rf.P.length < 3 || typeof rf.zf !== 'function') return;
        const verts3 = rf.P.map((p) => [Number(p.x) || 0, Number(p.y) || 0, Number(rf.zf(p)) || 0]);
        out.roofBays.push({
          id: `R-${String(idx + 1).padStart(2, '0')}${rf.own ? ' (' + rf.own + ')' : ''}`,
          verts3
        });
      });
    }

    return out;
  }

  /* ---------------- 3. 3-1: 1:500 매스 모형 (콘타 리슬라이스 DXF + 닫힌 매스 STL) ---------------- */
  function buildContourDXF(data, opts) {
    const o = Object.assign({ scale: 500, boardMm: 1.0, gapMm: 8 }, opts || {});
    const sh = createSheet2D();
    const realStep = Math.round(o.boardMm * o.scale); // 예: 0.4T→200mm, 0.5T→250mm, 1.0T→500mm
    const inv = 1 / o.scale;

    let rawContours = (data && Array.isArray(data.contours) && data.contours.length) ? data.contours : [];
    if (!rawContours.length && data && Array.isArray(data.meshes) && data.meshes.length) {
      rawContours = sliceTerrainMeshes(data.meshes, realStep);
    }

    // realStep 간격으로 리슬라이스
    const picked = [];
    const seen = new Set();
    rawContours.forEach((ct) => {
      if (!ct || !Array.isArray(ct.poly) || ct.poly.length < 3) return;
      const bucket = Math.round(ct.z / realStep) * realStep;
      if (Math.abs(ct.z - bucket) <= realStep * 0.45 && !seen.has(bucket)) {
        seen.add(bucket);
        picked.push({ z: bucket, poly: ct.poly });
      }
    });
    picked.sort((a, b) => a.z - b.z);

    if (!picked.length) {
      return {
        sheet: sh,
        count: 0,
        realStepMm: realStep,
        empty: true,
        message: '지형(Terrain_GL) 등고선 데이터가 없습니다. 대지 지형을 생성하세요.'
      };
    }

    let curX = 0, curY = 0, rowH = 0;
    const maxRowW = 560;
    picked.forEach((ct, idx) => {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const pts = ct.poly.map((p) => {
        const x = p[0] * inv, y = p[1] * inv;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        return [x, y];
      });
      const w = maxX - minX, h = maxY - minY;
      if (curX > 0 && curX + w > maxRowW) { curX = 0; curY += rowH + o.gapMm; rowH = 0; }
      const shiftPt = (p) => [p[0] - minX + curX, p[1] - minY + curY];
      sh.poly('M-CUT', pts.map(shiftPt), true);

      // 바로 위 층 윤곽을 M-ENGRAVE 접착 각인선으로 중첩
      const nextCt = picked[idx + 1];
      if (nextCt && Array.isArray(nextCt.poly) && nextCt.poly.length >= 3) {
        const nextPts = nextCt.poly.map((p) => shiftPt([p[0] * inv, p[1] * inv]));
        sh.poly('M-ENGRAVE', nextPts, true);
      }

      sh.text('M-ENGRAVE', curX + 4, curY + Math.max(4, h - 6), `#${idx + 1} GL+${(ct.z / 1000).toFixed(2)}m (${o.boardMm}T)`, 3.2);
      curX += w + o.gapMm;
      if (h > rowH) rowH = h;
    });

    return { sheet: sh, count: picked.length, realStepMm: realStep, empty: false };
  }

  /* 1:500 닫힌 매스 ASCII STL 생성 (T-D5: W8.meshes x.m.v / x.m.t 평탄 배열 직접 변환 + 지반/맥락 제외 + minZ→0 정규화) */
  function buildMassSTL(data, opts) {
    const o = Object.assign({ scale: 500, solidName: 'uphill_mass_1_500' }, opts || {});
    const inv = 1 / o.scale;
    const rawTris = []; // [[p0, p1, p2], ...] in scaled mm (before minZ normalization)
    let minZ = Infinity;

    const pushTri = (x0, y0, z0, x1, y1, z1, x2, y2, z2) => {
      if (!isFinite(x0) || !isFinite(y0) || !isFinite(z0) ||
          !isFinite(x1) || !isFinite(y1) || !isFinite(z1) ||
          !isFinite(x2) || !isFinite(y2) || !isFinite(z2)) return;
      const sz0 = z0 * inv, sz1 = z1 * inv, sz2 = z2 * inv;
      if (sz0 < minZ) minZ = sz0;
      if (sz1 < minZ) minZ = sz1;
      if (sz2 < minZ) minZ = sz2;
      rawTris.push([
        [x0 * inv, y0 * inv, sz0],
        [x1 * inv, y1 * inv, sz1],
        [x2 * inv, y2 * inv, sz2]
      ]);
    };

    const meshes = (data && Array.isArray(data.meshes)) ? data.meshes : [];
    meshes.forEach((item) => {
      if (isExcludedForMassSTL(item)) return;

      // W8.meshes(Sc, 'lite') 형태: { m: { v: Float32Array/Array, t: Uint32Array/Array }, lay, o }
      if (item && item.m && item.m.v && item.m.t) {
        const v = item.m.v, t = item.m.t;
        for (let i = 0; i + 2 < t.length; i += 3) {
          const i0 = t[i] * 3, i1 = t[i + 1] * 3, i2 = t[i + 2] * 3;
          if (i0 + 2 < v.length && i1 + 2 < v.length && i2 + 2 < v.length) {
            pushTri(v[i0], v[i0 + 1], v[i0 + 2], v[i1], v[i1 + 1], v[i1 + 2], v[i2], v[i2 + 1], v[i2 + 2]);
          }
        }
        return;
      }

      // 호환 형태: { verts: [[x,y,z],...], faces: [[a,b,c],...] }
      if (item && Array.isArray(item.verts) && Array.isArray(item.faces)) {
        item.faces.forEach((f) => {
          const p0 = item.verts[f[0]], p1 = item.verts[f[1]], p2 = item.verts[f[2]];
          if (p0 && p1 && p2) {
            pushTri(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
          }
        });
      }
    });

    if (!rawTris.length) {
      return {
        stl: '',
        triCount: 0,
        empty: true,
        message: '변환할 건물 메쉬가 없습니다. 중심선을 닫고 3D 씬을 생성하세요.'
      };
    }

    // minZ → 0 정규화 (3D 프린터 베드 밀착)
    const zShift = isFinite(minZ) ? minZ : 0;
    const lines = [`solid ${o.solidName}`];
    rawTris.forEach(([p0, p1, p2]) => {
      const z0 = p0[2] - zShift, z1 = p1[2] - zShift, z2 = p2[2] - zShift;
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = z1 - z0;
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = z2 - z0;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      lines.push(`  facet normal ${nx.toFixed(6)} ${ny.toFixed(6)} ${nz.toFixed(6)}`);
      lines.push('    outer loop');
      lines.push(`      vertex ${p0[0].toFixed(4)} ${p0[1].toFixed(4)} ${z0.toFixed(4)}`);
      lines.push(`      vertex ${p1[0].toFixed(4)} ${p1[1].toFixed(4)} ${z1.toFixed(4)}`);
      lines.push(`      vertex ${p2[0].toFixed(4)} ${p2[1].toFixed(4)} ${z2.toFixed(4)}`);
      lines.push('    endloop');
      lines.push('  endfacet');
    });
    lines.push(`endsolid ${o.solidName}`);
    return { stl: lines.join('\n'), triCount: rawTris.length, minZShiftMm: zShift, empty: false };
  }

  /* ---------------- 4. 3-2: 1:200 본 모형 Exploded 레이저컷 키트 ---------------- */
  /* A. 층별 바닥판 DXF */
  function buildFloorSlabsDXF(data, opts) {
    const o = Object.assign({ scale: 200, gapMm: 10 }, opts || {});
    const sh = createSheet2D();
    const inv = 1 / o.scale;
    const floors = (data && Array.isArray(data.floors)) ? data.floors.filter((f) => f && Array.isArray(f.outer) && f.outer.length >= 3) : [];
    if (!floors.length) {
      return { sheet: sh, count: 0, empty: true, message: '층별 바닥판(슬래브) 데이터가 없습니다.' };
    }

    let curX = 0, curY = 0, rowH = 0;
    const maxRowW = 860;
    floors.forEach((fl) => {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const outer = fl.outer.map((p) => {
        const x = p[0] * inv, y = p[1] * inv;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        return [x, y];
      });
      const w = maxX - minX, h = maxY - minY;
      if (curX > 0 && curX + w > maxRowW) { curX = 0; curY += rowH + o.gapMm; rowH = 0; }
      const shift = (pts) => pts.map((p) => [p[0] - minX + curX, p[1] - minY + curY]);
      sh.poly('M-CUT', shift(outer), true);
      (fl.holes || []).forEach((hole) => {
        if (Array.isArray(hole) && hole.length >= 3) {
          sh.poly('M-CUT', shift(hole.map((p) => [p[0] * inv, p[1] * inv])), true);
        }
      });
      sh.text('M-ENGRAVE', curX + 5, curY + Math.max(5, h - 7), `${fl.id} (Z=${((fl.z || 0) / 1000).toFixed(1)}m)`, 4.0);
      curX += w + o.gapMm;
      if (h > rowH) rowH = h;
    });

    return { sheet: sh, count: floors.length, empty: false };
  }

  /* B. 외벽/중정벽 전개 DXF (외벽 코너 맞댐 차감 ±t/2 + RES.DEF/w8 창 개구부 실기하) */
  function buildWallsUnrollDXF(data, opts) {
    const o = Object.assign({ scale: 200, boardMm: 1.0, cornerDeduct: true, gapMm: 10 }, opts || {});
    const sh = createSheet2D();
    const inv = 1 / o.scale;
    const walls = (data && Array.isArray(data.walls)) ? data.walls.filter((w) => w && w.len > 0 && w.h > 0) : [];
    if (!walls.length) {
      return { sheet: sh, count: 0, empty: true, message: '전개할 외벽 실기하 데이터가 없습니다. 중심선을 닫고 지붕/파사드를 계산하세요.' };
    }

    // 코너 맞댐 차감: 양 끝 각 t/2씩 차감 (총 -t = ±t/2)
    const halfT = o.cornerDeduct ? o.boardMm * 0.5 : 0;
    const deduct = halfT * 2;
    let curY = 0;

    walls.forEach((w) => {
      const panelW = Math.max(4, w.len * inv - deduct);
      const panelH = w.h * inv;
      sh.rect('M-CUT', 0, curY, panelW, panelH);

      // 실측 층선 각인 (flZs가 있으면 실측 층고 기준)
      const zBase = w.zMin || 0;
      (w.flZs || []).forEach((fz) => {
        const fy = (fz - zBase) * inv;
        if (fy > 1.5 && fy < panelH - 1.5) {
          sh.line('M-ENGRAVE', 0, curY + fy, panelW, curY + fy);
        }
      });

      // 개구부 타공선
      (w.openings || []).forEach((op) => {
        const ox = op.u0 * inv - halfT;
        const ow = (op.u1 - op.u0) * inv;
        const oy = op.z0 * inv;
        const oh = (op.z1 - op.z0) * inv;
        if (ox > 0.4 && ox + ow < panelW - 0.4 && oy >= 0 && oy + oh < panelH - 0.4 && ow > 0.5 && oh > 0.5) {
          sh.rect('M-CUT', ox, curY + oy, ow, oh);
        }
      });

      sh.text('M-ENGRAVE', 3, curY + 3, `${w.id} (${panelW.toFixed(1)}×${panelH.toFixed(1)}mm${o.cornerDeduct ? ', ±t/2' : ''})`, 3.5);
      curY += panelH + o.gapMm;
    });

    return { sheet: sh, count: walls.length, empty: false };
  }

  /* C. 경사지붕 v2 3D→2D 삼각 실전개 (M-SCORE 접힘선) */
  function dist3(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  }

  function unfoldTriangle2D(p0, p1, d02, d12, sign) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const base = Math.hypot(dx, dy);
    if (base < 1e-6) return [p0[0], p0[1]];
    const ux = dx / base, uy = dy / base;
    const x = (d02 * d02 + base * base - d12 * d12) / (2 * base);
    const y = Math.sqrt(Math.max(0, d02 * d02 - x * x)) * (sign || 1);
    return [p0[0] + ux * x - uy * y, p0[1] + uy * x + ux * y];
  }

  function unfoldRoofBay(bay, scale) {
    const inv = 1 / scale;
    // 4꼭짓점 {A,B,C,D} 또는 다각형 {verts3: [[x,y,z], ...]} 모두 지원
    let verts = null;
    if (bay && Array.isArray(bay.verts3) && bay.verts3.length >= 3) {
      verts = bay.verts3.map(pt3);
    } else if (bay && bay.A && bay.B && bay.C && bay.D) {
      verts = [pt3(bay.A), pt3(bay.B), pt3(bay.C), pt3(bay.D)];
    }
    if (!verts || verts.length < 3) return null;

    // 3D→2D 팬 삼각 실전개 (v0 기준, 대각선 v0-v2..v0-v_{n-2}가 M-SCORE 접힘선)
    const pts2 = [];
    const d01 = dist3(verts[0], verts[1]) * inv;
    if (d01 < 1e-6) return null;
    pts2.push([0, 0]);
    pts2.push([d01, 0]);

    const folds = [];
    for (let i = 2; i < verts.length; i++) {
      const prev = pts2[i - 1];
      const d0i = dist3(verts[0], verts[i]) * inv;
      const dPrevI = dist3(verts[i - 1], verts[i]) * inv;
      const nextPt = unfoldTriangle2D(pts2[0], prev, d0i, dPrevI, 1);
      pts2.push(nextPt);
      if (i < verts.length - 1) {
        folds.push([0, i]); // 내부 대각선 인덱스
      }
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pts2.forEach(([x, y]) => {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    });
    const norm = pts2.map(([x, y]) => [x - minX, y - minY]);
    const foldSegs = folds.map(([i0, i1]) => [norm[i0], norm[i1]]);
    return {
      id: bay.id || 'R',
      outer: norm,
      folds: foldSegs,
      fold: foldSegs[0] || null,
      w: maxX - minX,
      h: maxY - minY
    };
  }

  function buildRoofUnrollDXF(data, opts) {
    const o = Object.assign({ scale: 200, gapMm: 10 }, opts || {});
    const sh = createSheet2D();
    const bays = (data && Array.isArray(data.roofBays)) ? data.roofBays : [];
    if (!bays.length) {
      return { sheet: sh, count: 0, empty: true, message: '전개할 지붕 v2(roof3Model) 데이터가 없습니다.' };
    }

    let curX = 0, curY = 0, rowH = 0;
    const maxRowW = 580;
    let count = 0;

    bays.forEach((bay) => {
      const net = unfoldRoofBay(bay, o.scale);
      if (!net) return;
      if (curX > 0 && curX + net.w > maxRowW) { curX = 0; curY += rowH + o.gapMm; rowH = 0; }
      const shift = (pts) => pts.map(([x, y]) => [x + curX, y + curY]);
      const outer = shift(net.outer);
      sh.poly('M-CUT', outer, true);
      (net.folds || []).forEach((seg) => {
        const f = shift(seg);
        sh.line('M-SCORE', f[0][0], f[0][1], f[1][0], f[1][1]);
      });
      sh.text('M-ENGRAVE', curX + net.w * 0.3, curY + net.h * 0.5, net.id, 3.8);
      curX += net.w + o.gapMm;
      if (net.h > rowH) rowH = net.h;
      count++;
    });

    return { sheet: sh, count, empty: count === 0 };
  }

  /* ---------------- 5. 브라우저 다운로드 & 마운트 UI (T-A4 CSS 변수 상속) ---------------- */
  function downloadText(filename, content, mime) {
    if (typeof document === 'undefined') return;
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }

  function mount(container, api) {
    if (!container) return;
    const el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return;

    const state = {
      kit: 'walls_200', // 'contour_500' | 'slabs_200' | 'walls_200' | 'roof_200'
      boardMm: 1.0,
      contourBoardMm: 1.0,
      cornerDeduct: true,
      bedPreset: 'none' // 'none' | '600x400' | '900x600'
    };

    function getActiveBuild(data) {
      if (state.kit === 'contour_500') return { res: buildContourDXF(data, { scale: 500, boardMm: state.contourBoardMm }), name: `model_1_500_contour_${state.contourBoardMm}T.dxf` };
      if (state.kit === 'slabs_200')   return { res: buildFloorSlabsDXF(data, { scale: 200 }), name: 'model_1_200_floor_slabs.dxf' };
      if (state.kit === 'roof_200')    return { res: buildRoofUnrollDXF(data, { scale: 200 }), name: 'model_1_200_roof_v2_unroll.dxf' };
      return { res: buildWallsUnrollDXF(data, { scale: 200, boardMm: state.boardMm, cornerDeduct: state.cornerDeduct }), name: `model_1_200_walls_${state.boardMm}T.dxf` };
    }

    function render() {
      const data = extractFromApi(api);
      const built = getActiveBuild(data);
      const bed = state.bedPreset === '600x400' ? { w: 600, h: 400 } : state.bedPreset === '900x600' ? { w: 900, h: 600 } : { w: 0, h: 0 };
      const svg = sheetToSVG(built.res.sheet, { widthPx: 960, heightPx: 540, bedW: bed.w, bedH: bed.h, emptyMsg: built.res.message || '' });

      const tabBtn = (id, label) => {
        const active = state.kit === id;
        return `<button data-mkit="${id}" style="padding:7px 12px;border:1px solid var(--line,#cbd5e1);border-radius:6px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:${active ? '700' : '500'};background:${active ? 'var(--ink,#0f172a)' : 'var(--panel,#fff)'};color:${active ? 'var(--bg,#fff)' : 'var(--ink,#334155)'};">${label}</button>`;
      };

      el.innerHTML = `
        <div style="font-family:inherit;padding:16px;max-width:1180px;margin:0 auto;color:var(--ink,#0f172a);background:var(--bg,transparent);">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px;border-bottom:1px solid var(--line,#e2e8f0);padding-bottom:12px;">
            <div style="font-size:16px;font-weight:800;margin-right:10px;">④ 출력 모드 — 모형 제작 도움기 <span style="font-size:12px;font-weight:500;opacity:0.7;">1:500 매스 · 1:200 본 모형</span></div>
            ${tabBtn('contour_500', '3-1. 1:500 지형 콘타 DXF')}
            ${tabBtn('slabs_200', '3-2. 1:200 층별 바닥판 DXF')}
            ${tabBtn('walls_200', '3-2. 1:200 외벽 전개 DXF')}
            ${tabBtn('roof_200', '3-2. 1:200 지붕 v2 전개 DXF')}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:10px;padding:10px;background:var(--panel,#f8fafc);border:1px solid var(--line,#e2e8f0);border-radius:8px;font-size:12px;">
            ${state.kit === 'contour_500'
              ? `<label>콘타 판재 두께: <select data-mctrl="contourBoardMm" style="padding:4px;font-family:inherit;background:var(--bg,#fff);color:var(--ink,#0f172a);border:1px solid var(--line,#cbd5e1);border-radius:4px;"><option value="0.4"${state.contourBoardMm === 0.4 ? ' selected' : ''}>0.4mm (실측 200mm)</option><option value="0.5"${state.contourBoardMm === 0.5 ? ' selected' : ''}>0.5mm (실측 250mm)</option><option value="1"${state.contourBoardMm === 1 ? ' selected' : ''}>1.0mm (실측 500mm)</option></select></label>`
              : `<label>1:200 판재 두께: <input type="number" data-mnum="boardMm" value="${state.boardMm}" min="0.5" max="3.0" step="0.5" style="width:58px;padding:4px;font-family:inherit;background:var(--bg,#fff);color:var(--ink,#0f172a);border:1px solid var(--line,#cbd5e1);border-radius:4px;"> mm</label>
                 <label style="cursor:pointer;"><input type="checkbox" data-mchk="cornerDeduct"${state.cornerDeduct ? ' checked' : ''}> 외벽 코너 맞댐 차감 (±t/2)</label>`}
            <label>베드 가이드:
              <select data-mctrl="bedPreset" style="padding:4px;font-family:inherit;background:var(--bg,#fff);color:var(--ink,#0f172a);border:1px solid var(--line,#cbd5e1);border-radius:4px;">
                <option value="none"${state.bedPreset === 'none' ? ' selected' : ''}>파츠별 나열 (기본)</option>
                <option value="600x400"${state.bedPreset === '600x400' ? ' selected' : ''}>600 × 400 mm</option>
                <option value="900x600"${state.bedPreset === '900x600' ? ' selected' : ''}>900 × 600 mm</option>
              </select>
            </label>
            <span style="font-size:11px;opacity:0.85;">
              <span style="color:#dc2626;font-weight:700;">■ 절단(M-CUT)</span> ·
              <span style="color:#16a34a;font-weight:700;">-- 접기(M-SCORE)</span> ·
              <span style="color:#2563eb;font-weight:700;">■ 각인(M-ENGRAVE)</span>
            </span>
            <span style="margin-left:auto;display:flex;gap:6px;">
              <button data-mexp="stl" style="padding:5px 10px;border:1px solid var(--ink,#0f172a);border-radius:5px;background:var(--panel,#fff);color:var(--ink,#0f172a);cursor:pointer;font-family:inherit;font-size:12px;font-weight:600;">1:500 매스 STL</button>
              <button data-mexp="dxf" style="padding:5px 12px;border:none;border-radius:5px;background:var(--ink,#0f172a);color:var(--bg,#fff);cursor:pointer;font-family:inherit;font-size:12px;font-weight:600;">현재 시트 DXF 다운로드</button>
            </span>
          </div>
          <div style="border:1px solid var(--line,#cbd5e1);border-radius:8px;overflow:auto;background:#fff;padding:8px;">${svg}</div>
        </div>
      `;

      el.querySelectorAll('[data-mkit]').forEach((b) => b.addEventListener('click', () => { state.kit = b.dataset.mkit; render(); }));
      el.querySelectorAll('[data-mctrl]').forEach((s) => s.addEventListener('change', () => {
        state[s.dataset.mctrl] = s.dataset.mctrl === 'contourBoardMm' ? Number(s.value) : s.value;
        render();
      }));
      el.querySelectorAll('[data-mnum]').forEach((inp) => inp.addEventListener('change', () => {
        state[inp.dataset.mnum] = Math.max(0.4, Math.min(5.0, Number(inp.value) || 1.0));
        render();
      }));
      el.querySelectorAll('[data-mchk]').forEach((chk) => chk.addEventListener('change', () => {
        state[chk.dataset.mchk] = chk.checked;
        render();
      }));
      el.querySelectorAll('[data-mexp]').forEach((btn) => btn.addEventListener('click', () => {
        if (btn.dataset.mexp === 'dxf') {
          if (built.res.empty) return;
          downloadText(built.name, sheetToDXF(built.res.sheet), 'application/dxf');
        } else if (btn.dataset.mexp === 'stl') {
          const stlRes = buildMassSTL(data, { scale: 500 });
          if (stlRes.empty) return;
          downloadText('uphill_mass_1_500.stl', stlRes.stl, 'model/stl');
        }
      }));
    }

    render();
    return { refresh: render, getState: () => Object.assign({}, state) };
  }

  return {
    version: '2.0.0',
    MK_LAYERS,
    extractFromApi,
    buildContourDXF,
    buildMassSTL,
    buildFloorSlabsDXF,
    buildWallsUnrollDXF,
    unfoldRoofBay,
    buildRoofUnrollDXF,
    sheetToDXF,
    sheetToSVG,
    mount
  };
});
