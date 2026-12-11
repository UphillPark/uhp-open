/**
 * block-geom.js — 중정형 코어 플래너 3차 개편 (N3: W4-5 · W6 · W8 직결)
 * 상태: ai-draft (neon), 2026-12-07
 * 근거: tools/core-planner/SPEC-REV3.md §W4-5 · §W6-2 · §W8-4 · §AUDIT #5
 *
 * 의존성 0 순수 JS 모듈 (Node CommonJS + 브라우저 window.BLOCK_GEOM 공용).
 * 로컬 (0, 0) 기준 { type, dxfName, bbox, meta, lines, arcs, rects, hatches, texts } 반환.
 * 모든 도형 요소는 subLayer ∈ {'Frames', 'Glass', 'Doors', 'Solid'} 태그를 필수로 가진다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BLOCK_GEOM = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SUB_LAYERS = Object.freeze(['Frames', 'Glass', 'Doors', 'Solid']);
  const ORIEL_ANGLES = Object.freeze([15, 30, 45]);
  const ORIEL_FLIPS = Object.freeze(['L', 'R']);
  const STANDARD_DOOR_WIDTHS = Object.freeze([900, 1000, 1500, 1800, 2400]);
  const SUBMOD_SPLITS = Object.freeze({
    '1': [1],
    '2/3+1/3': [2 / 3, 1 / 3],
    '1/2+1/2': [0.5, 0.5]
  });

  function deg2rad(d) {
    return (d * Math.PI) / 180;
  }

  function r1(v) {
    return Math.round(v * 10) / 10;
  }

  function makeBag(type, dxfName, meta) {
    return {
      type,
      dxfName,
      meta: meta || {},
      lines: [],
      arcs: [],
      rects: [],
      hatches: [],
      texts: [],
      bbox: { minX: 0, minY: 0, maxX: 0, maxY: 0 }
    };
  }

  function addLine(bag, x1, y1, x2, y2, subLayer, opts) {
    bag.lines.push(Object.assign({
      x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2),
      subLayer
    }, opts || {}));
  }

  function addRect(bag, x, y, w, h, subLayer, opts) {
    bag.rects.push(Object.assign({
      x: r1(x), y: r1(y), w: r1(w), h: r1(h),
      subLayer
    }, opts || {}));
  }

  function addArc(bag, cx, cy, r, startDeg, endDeg, subLayer, opts) {
    bag.arcs.push(Object.assign({
      cx: r1(cx), cy: r1(cy), r: r1(r),
      startDeg: r1(startDeg), endDeg: r1(endDeg),
      subLayer
    }, opts || {}));
  }

  function addHatch(bag, poly, pattern, spacing, angleDeg, subLayer) {
    bag.hatches.push({
      poly: poly.map(function (pt) { return [r1(pt[0]), r1(pt[1])]; }),
      pattern,
      spacing,
      angleDeg,
      subLayer
    });
  }

  function addText(bag, x, y, text, subLayer, opts) {
    bag.texts.push(Object.assign({
      x: r1(x), y: r1(y), text: String(text),
      subLayer
    }, opts || {}));
  }

  function computeBBox(bag) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    function touch(x, y) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    for (let i = 0; i < bag.lines.length; i++) {
      const l = bag.lines[i];
      touch(l.x1, l.y1);
      touch(l.x2, l.y2);
    }
    for (let i = 0; i < bag.rects.length; i++) {
      const r = bag.rects[i];
      touch(r.x, r.y);
      touch(r.x + r.w, r.y + r.h);
    }
    for (let i = 0; i < bag.arcs.length; i++) {
      const a = bag.arcs[i];
      touch(a.cx - a.r, a.cy - a.r);
      touch(a.cx + a.r, a.cy + a.r);
    }
    for (let i = 0; i < bag.hatches.length; i++) {
      const p = bag.hatches[i].poly;
      for (let j = 0; j < p.length; j++) touch(p[j][0], p[j][1]);
    }
    if (!isFinite(minX)) {
      bag.bbox = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    } else {
      bag.bbox = { minX: r1(minX), minY: r1(minY), maxX: r1(maxX), maxY: r1(maxY) };
    }
    return bag;
  }

  function translateGeom(bag, dx, dy) {
    const out = makeBag(bag.type, bag.dxfName, Object.assign({}, bag.meta));
    for (let i = 0; i < bag.lines.length; i++) {
      const l = bag.lines[i];
      out.lines.push(Object.assign({}, l, {
        x1: r1(l.x1 + dx), y1: r1(l.y1 + dy),
        x2: r1(l.x2 + dx), y2: r1(l.y2 + dy)
      }));
    }
    for (let i = 0; i < bag.rects.length; i++) {
      const r = bag.rects[i];
      out.rects.push(Object.assign({}, r, { x: r1(r.x + dx), y: r1(r.y + dy) }));
    }
    for (let i = 0; i < bag.arcs.length; i++) {
      const a = bag.arcs[i];
      out.arcs.push(Object.assign({}, a, { cx: r1(a.cx + dx), cy: r1(a.cy + dy) }));
    }
    for (let i = 0; i < bag.hatches.length; i++) {
      const h = bag.hatches[i];
      out.hatches.push(Object.assign({}, h, {
        poly: h.poly.map(function (pt) { return [r1(pt[0] + dx), r1(pt[1] + dy)]; })
      }));
    }
    for (let i = 0; i < bag.texts.length; i++) {
      const t = bag.texts[i];
      out.texts.push(Object.assign({}, t, { x: r1(t.x + dx), y: r1(t.y + dy) }));
    }
    return computeBBox(out);
  }

  /* =========================================================================
   * 1. U_ORIEL 삼각함수 공식 & 각도 양자화 (SPEC-REV3 §W6-2 · §AUDIT #5)
   * ========================================================================= */
  function quantizeOrielAngle(alphaRawDeg, flip) {
    const absA = Math.abs(Number(alphaRawDeg) || 0);
    let best = ORIEL_ANGLES[0];
    let bestDiff = Math.abs(absA - best);
    for (let i = 1; i < ORIEL_ANGLES.length; i++) {
      const d = Math.abs(absA - ORIEL_ANGLES[i]);
      if (d < bestDiff) {
        best = ORIEL_ANGLES[i];
        bestDiff = d;
      }
    }
    const dir = flip === 'L' || flip === 'R' ? flip : (Number(alphaRawDeg) < 0 ? 'L' : 'R');
    return {
      alpha: best,
      flip: dir,
      tag: 'A' + best + dir
    };
  }

  function calcOrielMetrics(W, alphaDeg, setbackRem) {
    const alpha = ORIEL_ANGLES.indexOf(alphaDeg) >= 0 ? alphaDeg : quantizeOrielAngle(alphaDeg, 'R').alpha;
    const rad = deg2rad(alpha);
    const L_glass = W * Math.sin(rad);
    const L_wall = W * Math.cos(rad);
    const D_out = (W / 2) * Math.sin(2 * rad);
    const rem = typeof setbackRem === 'number' && isFinite(setbackRem) ? Math.max(0, setbackRem) : Infinity;
    const maxAllowedOut = isFinite(rem) ? Math.min(300, rem) : D_out;
    const inwardShift = rem < D_out ? Math.max(0, D_out - maxAllowedOut) : 0;
    const effectiveOut = Math.max(0, D_out - inwardShift);
    return {
      W,
      alphaDeg: alpha,
      alphaRad: rad,
      L_glass: r1(L_glass),
      L_wall: r1(L_wall),
      D_out: r1(D_out),
      inwardShift: r1(inwardShift),
      effectiveOut: r1(effectiveOut)
    };
  }

  /* =========================================================================
   * 2. EV-STD-W×D (SPEC-REV3 §W4-5)
   * ========================================================================= */
  function buildEV(params) {
    const p = Object.assign({
      W: 1600, D: 1350, shaftW: 2100, shaftD: 1950,
      wallT: 250, carWallT: 60, cwDepth: 160, doorW: 900, H: 2100
    }, params || {});
    const dxfName = 'EV-STD-' + p.W + 'x' + p.D;
    const bag = makeBag('EV-STD', dxfName, p);

    const outW = p.shaftW + 2 * p.wallT;
    const outD = p.shaftD + 2 * p.wallT;
    // RC 샤프트 외곽·내곽 (Solid)
    addRect(bag, 0, 0, outW, outD, 'Solid', { role: 'shaft_outer' });
    addRect(bag, p.wallT, p.wallT, p.shaftW, p.shaftD, 'Solid', { role: 'shaft_inner' });

    // 후면 균형추 (Solid) — y = outD - wallT - cwDepth
    const cwMargin = 150;
    const cwW = p.shaftW - 2 * cwMargin;
    const cwX = p.wallT + cwMargin;
    const cwY = p.wallT + p.shaftD - p.cwDepth - 40;
    addRect(bag, cwX, cwY, cwW, p.cwDepth, 'Solid', { role: 'counterweight' });
    addHatch(bag, [
      [cwX, cwY], [cwX + cwW, cwY], [cwX + cwW, cwY + p.cwDepth], [cwX, cwY + p.cwDepth]
    ], 'diagonal', 80, 45, 'Solid');

    // 카 이중선 박스 (Frames)
    const carX = p.wallT + (p.shaftW - p.W) / 2;
    const carY = p.wallT + 140;
    addRect(bag, carX, carY, p.W, p.D, 'Frames', { role: 'car_outer' });
    addRect(bag, carX + p.carWallT, carY + p.carWallT, p.W - 2 * p.carWallT, p.D - 2 * p.carWallT, 'Frames', { role: 'car_inner' });

    // 대각 X (Frames)
    addLine(bag, carX, carY, carX + p.W, carY + p.D, 'Frames', { role: 'diag_x' });
    addLine(bag, carX + p.W, carY, carX, carY + p.D, 'Frames', { role: 'diag_x' });

    // 중심선 (Frames)
    const cx = outW / 2;
    const cy = carY + p.D / 2;
    addLine(bag, cx, p.wallT, cx, p.wallT + p.shaftD, 'Frames', { dash: 'center', role: 'centerline_v' });
    addLine(bag, p.wallT, cy, p.wallT + p.shaftW, cy, 'Frames', { dash: 'center', role: 'centerline_h' });

    // 양개 슬라이딩 승강장 문틀/문짝 (Doors + Frames)
    const dx0 = cx - p.doorW / 2;
    const jambW = 50;
    addRect(bag, dx0 - jambW, 0, jambW, p.wallT, 'Frames', { role: 'landing_jamb_l' });
    addRect(bag, dx0 + p.doorW, 0, jambW, p.wallT, 'Frames', { role: 'landing_jamb_r' });
    const leafW = p.doorW / 2;
    const leafT = 45;
    addRect(bag, dx0, p.wallT / 2 - leafT, leafW, leafT, 'Doors', { role: 'landing_leaf_l' });
    addRect(bag, dx0 + leafW, p.wallT / 2, leafW, leafT, 'Doors', { role: 'landing_leaf_r' });

    addText(bag, cx, cy, 'EV', 'Frames', { align: 'center', size: 180 });
    return computeBBox(bag);
  }

  /* =========================================================================
   * 3. DOOR-{SINGLE|DOUBLE|SLIDE|FIRE|OVERHEAD}-W (SPEC-REV3 §W4-5)
   * ========================================================================= */
  function buildDoor(kind, params) {
    const k = String(kind || 'SINGLE').toUpperCase();
    const defaults = {
      SINGLE: { W: 900, H: 2100, wallT: 150, jambW: 50, leafT: 45, hinge: 'L', swingDir: -1 },
      DOUBLE: { W: 1500, H: 2200, wallT: 300, jambW: 50, leafT: 45, hinge: 'BOTH', swingDir: 1 },
      SLIDE: { W: 2400, H: 2200, wallT: 300, jambW: 50, leafT: 45, hinge: 'NONE', swingDir: 0 },
      FIRE: { W: 1000, H: 2100, wallT: 250, jambW: 50, leafT: 45, hinge: 'L', swingDir: 1 },
      OVERHEAD: { W: 2400, H: 2400, wallT: 300, jambW: 60, leafT: 45, hinge: 'TOP', swingDir: -1 }
    }[k];
    if (!defaults) throw new Error('Unknown DOOR kind: ' + kind);
    const p = Object.assign({}, defaults, params || {});
    const type = 'DOOR-' + k;
    const dxfName = type + '-' + p.W + 'x' + p.wallT + 'x' + p.H;
    const bag = makeBag(type, dxfName, p);

    const halfT = p.wallT / 2;
    // 양측 문틀 (Frames)
    addRect(bag, 0, -halfT, p.jambW, p.wallT, 'Frames', { role: 'jamb_l' });
    addRect(bag, p.W - p.jambW, -halfT, p.jambW, p.wallT, 'Frames', { role: 'jamb_r' });
    const clearW = p.W - 2 * p.jambW;

    if (k === 'SINGLE' || k === 'FIRE') {
      const dir = p.swingDir >= 0 ? 1 : -1;
      const hingeY = dir > 0 ? halfT : -halfT;
      if (p.hinge === 'R') {
        const hx = p.W - p.jambW;
        // 45mm 이중선 문짝 (90° 열린 상태)
        addRect(bag, hx - p.leafT, dir > 0 ? hingeY : hingeY - clearW, p.leafT, clearW, 'Doors', { role: 'leaf' });
        addArc(bag, hx, hingeY, clearW, dir > 0 ? 90 : 180, dir > 0 ? 180 : 270, 'Doors', { role: 'swing_arc' });
      } else {
        const hx = p.jambW;
        addRect(bag, hx, dir > 0 ? hingeY : hingeY - clearW, p.leafT, clearW, 'Doors', { role: 'leaf' });
        addArc(bag, hx, hingeY, clearW, dir > 0 ? 0 : 270, dir > 0 ? 90 : 360, 'Doors', { role: 'swing_arc' });
      }
      if (k === 'FIRE') {
        addText(bag, p.W / 2, 0, 'FD', 'Doors', { align: 'center', size: 120 });
      }
    } else if (k === 'DOUBLE') {
      const dir = p.swingDir >= 0 ? 1 : -1;
      const hingeY = dir > 0 ? halfT : -halfT;
      const leafW = clearW / 2;
      // 좌측 문짝 + 호
      addRect(bag, p.jambW, dir > 0 ? hingeY : hingeY - leafW, p.leafT, leafW, 'Doors', { role: 'leaf_l' });
      addArc(bag, p.jambW, hingeY, leafW, dir > 0 ? 0 : 270, dir > 0 ? 90 : 360, 'Doors', { role: 'swing_arc_l' });
      // 우측 문짝 + 호
      const hxR = p.W - p.jambW;
      addRect(bag, hxR - p.leafT, dir > 0 ? hingeY : hingeY - leafW, p.leafT, leafW, 'Doors', { role: 'leaf_r' });
      addArc(bag, hxR, hingeY, leafW, dir > 0 ? 90 : 180, dir > 0 ? 180 : 270, 'Doors', { role: 'swing_arc_r' });
    } else if (k === 'SLIDE') {
      // 레일 + 45mm 이중선 양개 슬라이딩 문짝 + 유리 중앙선
      addLine(bag, p.jambW, 0, p.W - p.jambW, 0, 'Frames', { role: 'track' });
      const leafW = clearW / 2 + 20;
      addRect(bag, p.jambW, -p.leafT, leafW, p.leafT, 'Doors', { role: 'slide_leaf_l' });
      addRect(bag, p.W - p.jambW - leafW, 0, leafW, p.leafT, 'Doors', { role: 'slide_leaf_r' });
      addLine(bag, p.jambW + 20, -p.leafT / 2, p.jambW + leafW - 20, -p.leafT / 2, 'Glass', { role: 'slide_glass_l' });
      addLine(bag, p.W - p.jambW - leafW + 20, p.leafT / 2, p.W - p.jambW - 20, p.leafT / 2, 'Glass', { role: 'slide_glass_r' });
    } else if (k === 'OVERHEAD') {
      // 45mm 이중선 도어 + 상부 점선 개폐 영역
      addRect(bag, p.jambW, -p.leafT / 2, clearW, p.leafT, 'Doors', { role: 'overhead_leaf' });
      const projD = Math.min(p.H, 1800);
      addRect(bag, p.jambW, -halfT - projD, clearW, projD, 'Doors', { dash: 'dashed', role: 'overhead_proj' });
      addText(bag, p.W / 2, -halfT - projD / 2, 'OHD', 'Doors', { align: 'center', size: 140 });
    }

    return computeBBox(bag);
  }

  /* =========================================================================
   * 4. WIN-{STD|CW|HIGH} (SPEC-REV3 §W4-5)
   * ========================================================================= */
  function buildWin(kind, params) {
    const k = String(kind || 'STD').toUpperCase();
    const defaults = {
      STD: { W: 1800, H: 1500, sillH: 700, headH: 2200, wallT: 300, frameW: 60, glassGap: 24 },
      CW: { W: 4500, H: 3000, wallT: 300, frameW: 60, mullionPitch: 1500, mullionW: 60, mullionD: 150, glassGap: 24 },
      HIGH: { W: 1800, H: 600, sillH: 1600, wallT: 400, frameW: 60, glassGap: 24 }
    }[k];
    if (!defaults) throw new Error('Unknown WIN kind: ' + kind);
    const p = Object.assign({}, defaults, params || {});
    const type = 'WIN-' + k;
    const dxfName = type + '-' + p.W + 'x' + p.wallT + 'x' + p.H;
    const bag = makeBag(type, dxfName, p);

    const halfT = p.wallT / 2;
    const gHalf = p.glassGap / 2;
    const dashOpt = k === 'HIGH' ? { dash: 'dashed' } : {};

    // 양측 프레임 (Frames)
    addRect(bag, 0, -halfT, p.frameW, p.wallT, 'Frames', Object.assign({ role: 'frame_l' }, dashOpt));
    addRect(bag, p.W - p.frameW, -halfT, p.frameW, p.wallT, 'Frames', Object.assign({ role: 'frame_r' }, dashOpt));

    // 실선 경계 (Frames)
    addLine(bag, p.frameW, -halfT, p.W - p.frameW, -halfT, 'Frames', Object.assign({ role: 'sill_in' }, dashOpt));
    addLine(bag, p.frameW, halfT, p.W - p.frameW, halfT, 'Frames', Object.assign({ role: 'sill_out' }, dashOpt));

    if (k === 'HIGH') {
      // 하부 400mm 반매몰 옹벽 (Solid)
      addRect(bag, 0, -halfT, p.W, p.wallT, 'Solid', { role: 'retaining_below' });
    }

    // 이중선 유리 (Glass)
    addLine(bag, p.frameW, -gHalf, p.W - p.frameW, -gHalf, 'Glass', Object.assign({ role: 'glass_in' }, dashOpt));
    addLine(bag, p.frameW, gHalf, p.W - p.frameW, gHalf, 'Glass', Object.assign({ role: 'glass_out' }, dashOpt));

    // 커튼월 1,500mm 멀리언 (Frames)
    if (k === 'CW') {
      const pitch = p.mullionPitch || 1500;
      const count = Math.max(0, Math.floor((p.W - 2 * p.frameW) / pitch));
      let mullions = 0;
      for (let i = 1; i <= count; i++) {
        const mx = i * pitch;
        if (mx < p.W - p.frameW - p.mullionW) {
          addRect(bag, mx - p.mullionW / 2, -p.mullionD / 2, p.mullionW, p.mullionD, 'Frames', { role: 'mullion' });
          mullions++;
        }
      }
      bag.meta.mullionCount = mullions;
    }

    return computeBBox(bag);
  }

  /* =========================================================================
   * 5. WIN-SKY (정사각 Flush 천창 600/900mm, SPEC-REV3 §REF C-4 · §W6-1)
   * ========================================================================= */
  function buildSkylight(params) {
    const p = Object.assign({
      W: 900, D: 900, frameW: 50, mode: 'roof', motorizedBlind: true, topHung: true
    }, params || {});
    const dxfName = 'WIN-SKY-' + p.W + 'x' + p.D;
    const bag = makeBag('WIN-SKY', dxfName, p);
    const dashOpt = p.mode === 'above' ? { dash: 'dashed' } : {};

    // 투라인 Flush 프레임 (Frames)
    addRect(bag, 0, 0, p.W, p.D, 'Frames', Object.assign({ role: 'sky_outer' }, dashOpt));
    addRect(bag, p.frameW, p.frameW, p.W - 2 * p.frameW, p.D - 2 * p.frameW, 'Frames', Object.assign({ role: 'sky_inner' }, dashOpt));

    // 유리 대각선 (Glass)
    addLine(bag, p.frameW, p.frameW, p.W - p.frameW, p.D - p.frameW, 'Glass', Object.assign({ role: 'glass_diag1' }, dashOpt));
    addLine(bag, p.W - p.frameW, p.frameW, p.frameW, p.D - p.frameW, 'Glass', Object.assign({ role: 'glass_diag2' }, dashOpt));

    // 이중유리 내부 전동 블라인드 점선 (Frames)
    if (p.motorizedBlind) {
      const nSlats = 3;
      for (let i = 1; i <= nSlats; i++) {
        const y = p.frameW + ((p.D - 2 * p.frameW) * i) / (nSlats + 1);
        addLine(bag, p.frameW + 20, y, p.W - p.frameW - 20, y, 'Frames', { dash: 'dotted', role: 'motorized_blind' });
      }
    }

    // 사선 탑헝 개폐 심볼 (Frames)
    if (p.topHung) {
      addLine(bag, p.frameW, p.D - p.frameW, p.W / 2, p.frameW, 'Frames', { dash: 'dashed', role: 'top_hung_l' });
      addLine(bag, p.W - p.frameW, p.D - p.frameW, p.W / 2, p.frameW, 'Frames', { dash: 'dashed', role: 'top_hung_r' });
    }

    if (p.mode === 'above') {
      addText(bag, p.W / 2, p.D / 2, 'SKYLIGHT ABOVE', 'Frames', { align: 'center', size: 90 });
    }
    return computeBBox(bag);
  }

  /* =========================================================================
   * 6. Layer D 서브-모듈 8종 창호 유닛 (SPEC-REV3 §W6-2 · §AUDIT #5)
   * ========================================================================= */
  function buildSubModule(unitCode, params) {
    const code = String(unitCode || 'U_WIN').toUpperCase();
    const base = Object.assign({ W: 900, H: 2200, wallT: 300, frameW: 60 }, params || {});
    const halfT = base.wallT / 2;

    if (code === 'U_WALL') {
      const dxfName = 'SUBWIN-WALL-' + base.W + 'x' + base.wallT + 'x' + base.H;
      const bag = makeBag('U_WALL', dxfName, base);
      addRect(bag, 0, -halfT, base.W, base.wallT, 'Solid', { role: 'ext_wall' });
      addHatch(bag, [
        [0, -halfT], [base.W, -halfT], [base.W, halfT], [0, halfT]
      ], 'diagonal', 150, 45, 'Solid');
      return computeBBox(bag);
    }

    if (code === 'U_BAFFLE') {
      const p = Object.assign({ slitW: 180, flapDepth: 120, slitSide: 'R' }, base);
      const slitW = Math.max(150, Math.min(200, p.slitW));
      const dxfName = 'SUBWIN-BAFFLE-' + p.W + 'x' + p.wallT + 'x' + p.H;
      const bag = makeBag('U_BAFFLE', dxfName, Object.assign({}, p, { slitW }));

      // 앞면(외측) 카탈로그 외피 재료 불투명 패널 (Solid)
      const panelT = 80;
      const slitL = p.slitSide === 'L' || p.slitSide === 'BOTH' ? slitW : 0;
      const slitR = p.slitSide === 'R' || p.slitSide === 'BOTH' ? slitW : 0;
      addRect(bag, slitL, halfT - panelT, Math.max(200, p.W - slitL - slitR), panelT, 'Solid', { role: 'baffle_opaque_front' });

      // 측면 150~200mm 얇은 환기 슬릿 (Frames + Glass/Louver)
      if (slitL > 0) {
        addRect(bag, 0, -halfT, slitL, p.wallT, 'Frames', { role: 'baffle_slit_l' });
        addLine(bag, slitL / 2, -halfT + 30, slitL / 2, halfT - 30, 'Glass', { dash: 'dashed', role: 'baffle_vent_l' });
      }
      if (slitR > 0) {
        addRect(bag, p.W - slitR, -halfT, slitR, p.wallT, 'Frames', { role: 'baffle_slit_r' });
        addLine(bag, p.W - slitR / 2, -halfT + 30, p.W - slitR / 2, halfT - 30, 'Glass', { dash: 'dashed', role: 'baffle_vent_r' });
      }

      // 내부 흡음 플랩 + 배플 공극 (Frames + Solid)
      addRect(bag, slitL, -halfT, Math.max(200, p.W - slitL - slitR), 60, 'Solid', { role: 'baffle_inner_lining' });
      addLine(bag, slitL + 40, -halfT + 60, p.W - slitR - 40, halfT - panelT, 'Frames', { dash: 'dashed', role: 'acoustic_flap' });
      return computeBBox(bag);
    }

    if (code === 'U_ORIEL') {
      const p = Object.assign({
        W: 1800, H: 2200, wallT: 300, alpha: 30, flip: 'R', setbackRem: 1000, opaqueWallT: 180, frameW: 60
      }, params || {});
      const q = quantizeOrielAngle(p.alpha, p.flip);
      const m = calcOrielMetrics(p.W, q.alpha, p.setbackRem);
      const dxfName = 'WIN-ORIEL-' + p.W + '-A' + q.alpha + q.flip;
      const bag = makeBag('U_ORIEL', dxfName, Object.assign({}, p, q, m));

      // 직각삼각형 정점 계산 (벽 외측면 y0 = halfT - inwardShift 기준)
      const baseY = halfT - m.inwardShift;
      // flip === 'R': 좌측(0, baseY)에서 긴 사선 불투명벽, 우측(W, baseY)에서 짧은 사선 투명유리
      // 정점 P_apex: x_apex = L_wall * cos(α) (flip='R') 또는 W - L_wall * cos(α) (flip='L')
      const cosA = Math.cos(m.alphaRad);
      const sinA = Math.sin(m.alphaRad);
      const ax = q.flip === 'R' ? m.L_wall * cosA : p.W - m.L_wall * cosA;
      const ay = baseY + m.D_out;

      const pWallStart = q.flip === 'R' ? [0, baseY] : [p.W, baseY];
      const pGlassStart = q.flip === 'R' ? [p.W, baseY] : [0, baseY];

      // 양측 벽 접합 프레임 (Frames)
      addRect(bag, 0, -halfT, p.frameW, p.wallT, 'Frames', { role: 'oriel_jamb_l' });
      addRect(bag, p.W - p.frameW, -halfT, p.frameW, p.wallT, 'Frames', { role: 'oriel_jamb_r' });

      // 긴 사선 불투명 벽/루버 (투라인, Solid)
      const wx = ax - pWallStart[0];
      const wy = ay - pWallStart[1];
      const wLen = Math.hypot(wx, wy) || 1;
      // 내측 법선 벡터 (벽 두께 방향)
      const nx = (q.flip === 'R' ? wy : -wy) / wLen;
      const ny = (q.flip === 'R' ? -wx : wx) / wLen;
      const ow = p.opaqueWallT;
      const wIn0 = [pWallStart[0] + nx * ow, pWallStart[1] + ny * ow];
      const wIn1 = [ax + nx * ow, ay + ny * ow];
      addLine(bag, pWallStart[0], pWallStart[1], ax, ay, 'Solid', { role: 'oriel_wall_outer' });
      addLine(bag, wIn0[0], wIn0[1], wIn1[0], wIn1[1], 'Solid', { role: 'oriel_wall_inner' });
      addLine(bag, pWallStart[0], pWallStart[1], wIn0[0], wIn0[1], 'Solid', { role: 'oriel_wall_cap0' });
      addLine(bag, ax, ay, wIn1[0], wIn1[1], 'Solid', { role: 'oriel_wall_cap1' });
      addHatch(bag, [pWallStart, [ax, ay], wIn1, wIn0], 'diagonal', 120, 45, 'Solid');

      // 짧은 사선 전면 투명 유리 + 프레임 (Glass + Frames)
      const gx = pGlassStart[0] - ax;
      const gy = pGlassStart[1] - ay;
      const gLen = Math.hypot(gx, gy) || 1;
      const gnx = (q.flip === 'R' ? gy : -gy) / gLen;
      const gny = (q.flip === 'R' ? -gx : gx) / gLen;
      const gGap = 24;
      addLine(bag, ax, ay, pGlassStart[0], pGlassStart[1], 'Glass', { role: 'oriel_glass_out' });
      addLine(bag, ax + gnx * gGap, ay + gny * gGap, pGlassStart[0] + gnx * gGap, pGlassStart[1] + gny * gGap, 'Glass', { role: 'oriel_glass_in' });
      // 코너 멀리언 (Frames)
      addRect(bag, ax - 30, ay - 30, 60, 60, 'Frames', { role: 'oriel_apex_mullion' });
      // 내측 바닥 실선 (Frames)
      addLine(bag, p.frameW, -halfT, p.W - p.frameW, -halfT, 'Frames', { dash: 'dashed', role: 'oriel_sill_in' });

      return computeBBox(bag);
    }

    if (code === 'U_VENT') {
      const p = Object.assign({ W: 600, frameW: 55 }, base);
      const dxfName = 'SUBWIN-VENT-' + p.W + 'x' + p.wallT + 'x' + p.H;
      const bag = makeBag('U_VENT', dxfName, p);
      addRect(bag, 0, -halfT, p.frameW, p.wallT, 'Frames', { role: 'frame_l' });
      addRect(bag, p.W - p.frameW, -halfT, p.frameW, p.wallT, 'Frames', { role: 'frame_r' });
      addLine(bag, p.frameW, -12, p.W - p.frameW, -12, 'Glass', { role: 'glass_in' });
      addLine(bag, p.frameW, 12, p.W - p.frameW, 12, 'Glass', { role: 'glass_out' });
      // 틸트/턴 개폐 심볼 (Frames)
      const clearW = p.W - 2 * p.frameW;
      addLine(bag, p.frameW, -halfT, p.frameW + clearW, -halfT - clearW * 0.6, 'Frames', { dash: 'dashed', role: 'tilt_turn_sym' });
      return computeBBox(bag);
    }

    if (code === 'U_WIN') {
      const p = Object.assign({ W: 1800, H: 1500, boxOut: 0 }, base);
      const dxfName = 'SUBWIN-WIN-' + p.W + 'x' + p.wallT + 'x' + p.H + (p.boxOut > 0 ? '-BOX' + p.boxOut : '');
      const bag = makeBag('U_WIN', dxfName, p);
      const outY = halfT + (p.boxOut || 0);
      // 양측 프레임 + 박스창 돌출 (T2 boxOut=200mm)
      addRect(bag, 0, -halfT, p.frameW, p.wallT + (p.boxOut || 0), 'Frames', { role: 'frame_l' });
      addRect(bag, p.W - p.frameW, -halfT, p.frameW, p.wallT + (p.boxOut || 0), 'Frames', { role: 'frame_r' });
      if (p.boxOut > 0) {
        // 박스창 상·하부 돌출 시팅실 윤곽 (Solid)
        addRect(bag, 0, halfT, p.W, p.boxOut, 'Solid', { role: 'box_window_frame' });
      }
      const gY = p.boxOut > 0 ? outY - 40 : 0;
      addLine(bag, p.frameW, gY - 12, p.W - p.frameW, gY - 12, 'Glass', { role: 'glass_in' });
      addLine(bag, p.frameW, gY + 12, p.W - p.frameW, gY + 12, 'Glass', { role: 'glass_out' });
      addLine(bag, p.frameW, -halfT, p.W - p.frameW, -halfT, 'Frames', { role: 'sill_in' });
      addLine(bag, p.frameW, outY, p.W - p.frameW, outY, 'Frames', { role: 'sill_out' });
      return computeBBox(bag);
    }

    if (code === 'U_WIN_BL') {
      const p = Object.assign({ W: 1800, H: 1500, foldingShutter: false }, base);
      const dxfName = 'SUBWIN-WIN_BL-' + p.W + 'x' + p.wallT + 'x' + p.H;
      const bag = makeBag('U_WIN_BL', dxfName, p);
      addRect(bag, 0, -halfT, p.frameW, p.wallT, 'Frames', { role: 'frame_l' });
      addRect(bag, p.W - p.frameW, -halfT, p.frameW, p.wallT, 'Frames', { role: 'frame_r' });
      // 이중 유리 + 사이 점선 블라인드 (Glass + Frames)
      addLine(bag, p.frameW, -20, p.W - p.frameW, -20, 'Glass', { role: 'glass_in' });
      addLine(bag, p.frameW, 20, p.W - p.frameW, 20, 'Glass', { role: 'glass_out' });
      addLine(bag, p.frameW + 10, 0, p.W - p.frameW - 10, 0, 'Frames', { dash: 'dashed', role: 'integrated_blind' });
      if (p.foldingShutter) {
        addLine(bag, p.frameW, halfT + 20, p.frameW + 250, halfT + 140, 'Frames', { role: 'shutter_l' });
        addLine(bag, p.W - p.frameW, halfT + 20, p.W - p.frameW - 250, halfT + 140, 'Frames', { role: 'shutter_r' });
      }
      return computeBBox(bag);
    }

    if (code === 'U_BALC') {
      const p = Object.assign({ W: 3000, D_out: 1500, railT: 60, doorW: 1800 }, base);
      const dxfName = 'SUBWIN-BALC-' + p.W + 'x' + p.D_out + 'x' + p.H;
      const bag = makeBag('U_BALC', dxfName, p);
      // 외벽 + 미서기 발코니문 (Doors + Frames + Solid)
      const sideW = Math.max(300, (p.W - p.doorW) / 2);
      addRect(bag, 0, -halfT, sideW, p.wallT, 'Solid', { role: 'wall_l' });
      addRect(bag, p.W - sideW, -halfT, sideW, p.wallT, 'Solid', { role: 'wall_r' });
      const dBag = translateGeom(buildDoor('SLIDE', { W: p.W - 2 * sideW, wallT: p.wallT, H: p.H }), sideW, 0);
      mergeInto(bag, dBag);
      // 돌출 발코니 슬래브 & 유리 난간 (Frames + Glass)
      addRect(bag, 0, halfT, p.W, p.D_out, 'Frames', { role: 'balc_slab' });
      addRect(bag, 0, halfT + p.D_out - p.railT, p.W, p.railT, 'Glass', { role: 'balc_rail_front' });
      addRect(bag, 0, halfT, p.railT, p.D_out, 'Glass', { role: 'balc_rail_l' });
      addRect(bag, p.W - p.railT, halfT, p.railT, p.D_out, 'Glass', { role: 'balc_rail_r' });
      addHatch(bag, [
        [0, halfT], [p.W, halfT], [p.W, halfT + p.D_out], [0, halfT + p.D_out]
      ], 'parallel', 300, 0, 'Solid');
      return computeBBox(bag);
    }

    if (code === 'U_LOG') {
      const p = Object.assign({ W: 3600, D_in: 1800, railT: 60, doorW: 1800 }, base);
      const dxfName = 'SUBWIN-LOG-' + p.W + 'x' + p.D_in + 'x' + p.H;
      const bag = makeBag('U_LOG', dxfName, p);
      // 외곽선 상부 슬래브 점선 + 유리 난간 60mm 투라인 (Frames + Glass)
      addLine(bag, 0, halfT, p.W, halfT, 'Frames', { dash: 'dashed', role: 'overhead_slab' });
      addRect(bag, 0, halfT - p.railT, p.W, p.railT, 'Glass', { role: 'loggia_rail' });
      // 좌우 매입 내벽 (Solid)
      addRect(bag, 0, halfT - p.D_in, p.wallT, p.D_in, 'Solid', { role: 'loggia_side_l' });
      addRect(bag, p.W - p.wallT, halfT - p.D_in, p.wallT, p.D_in, 'Solid', { role: 'loggia_side_r' });
      // 내측 발코니문 (Doors + Glass)
      const innerW = Math.max(900, p.W - 2 * p.wallT);
      const dBag = translateGeom(buildDoor('SLIDE', { W: innerW, wallT: p.wallT, H: p.H }), p.wallT, halfT - p.D_in);
      mergeInto(bag, dBag);
      // 300mm 데크 해치 (Solid)
      addHatch(bag, [
        [p.wallT, halfT - p.D_in], [p.W - p.wallT, halfT - p.D_in],
        [p.W - p.wallT, halfT - p.railT], [p.wallT, halfT - p.railT]
      ], 'parallel', 300, 0, 'Solid');
      return computeBBox(bag);
    }

    throw new Error('Unknown sub-module unitCode: ' + unitCode);
  }

  /* =========================================================================
   * 7. 계단 CAD 표준 (SPEC-REV3 §W4-5)
   * ========================================================================= */
  function buildStair(params) {
    const p = Object.assign({
      type: 'U2', W: 1200, H: 4000, riserMax: 160, tread: 300,
      zCut: 1200, levelPos: 'mid', direction: 'UP', landingD: 1200, wellW: 200
    }, params || {});
    const nRiser = Math.ceil(p.H / p.riserMax);
    const riserH = p.H / nRiser;
    const cutRiser = Math.max(1, Math.min(nRiser - 1, Math.floor(p.zCut / riserH)));
    const isU2 = p.type === 'U2';
    const f1Risers = isU2 ? Math.ceil(nRiser / 2) : nRiser;
    const f2Risers = isU2 ? nRiser - f1Risers : 0;
    const f1Run = Math.max(1, f1Risers - 1) * p.tread;
    const totalW = isU2 ? 2 * p.W + p.wellW : p.W;
    const totalL = isU2 ? f1Run + p.landingD : f1Run;

    const dxfName = 'STAIR-' + p.type + '-' + totalW + 'x' + totalL + 'x' + p.H;
    const bag = makeBag('STAIR-STD', dxfName, Object.assign({}, p, {
      nRiser, riserH: r1(riserH), cutRiser, f1Risers, f2Risers, totalW, totalL
    }));

    // 외곽 경계 (Solid)
    addRect(bag, 0, 0, totalW, totalL, 'Solid', { role: 'stair_outline' });

    // 플라이트 1 디딤판 실선 (Frames)
    for (let i = 0; i <= f1Risers - 1; i++) {
      const y = i * p.tread;
      const isAboveCut = p.levelPos !== 'top' && i > cutRiser;
      addLine(bag, 0, y, p.W, y, 'Frames', isAboveCut ? { dash: 'dashed', role: 'tread_above' } : { role: 'tread' });
    }

    // 플라이트 2 디딤판 (U2)
    if (isU2) {
      const x2 = p.W + p.wellW;
      for (let i = 0; i <= f2Risers - 1; i++) {
        const y = f1Run - i * p.tread;
        const globalRiser = f1Risers + i;
        const isAboveCut = p.levelPos === 'lower' && globalRiser > cutRiser;
        addLine(bag, x2, y, x2 + p.W, y, 'Frames', isAboveCut ? { dash: 'dashed', role: 'tread_f2' } : { role: 'tread_f2' });
      }
      // 참 (Landing)
      addLine(bag, 0, f1Run, totalW, f1Run, 'Frames', { role: 'landing_edge' });
    }

    // 보행 중심선 + 시점 원 + 화살표 (Frames)
    const wlX = p.W / 2;
    addLine(bag, wlX, 0, wlX, f1Run, 'Frames', { role: 'walkline_1' });
    addArc(bag, wlX, 0, 60, 0, 360, 'Frames', { role: 'walkline_start' });
    if (isU2) {
      const wlX2 = p.W + p.wellW + p.W / 2;
      addLine(bag, wlX, f1Run, wlX, f1Run + p.landingD / 2, 'Frames', { role: 'walkline_turn1' });
      addLine(bag, wlX, f1Run + p.landingD / 2, wlX2, f1Run + p.landingD / 2, 'Frames', { role: 'walkline_turn2' });
      addLine(bag, wlX2, f1Run + p.landingD / 2, wlX2, 0, 'Frames', { role: 'walkline_2' });
    }

    // z_cut 대각 지그재그 절단선 (Frames)
    if (p.levelPos !== 'top') {
      const cy = Math.min(f1Run, cutRiser * p.tread);
      addLine(bag, -50, cy - 120, p.W * 0.45, cy - 10, 'Frames', { role: 'cut_line_1' });
      addLine(bag, p.W * 0.45, cy - 10, p.W * 0.55, cy + 70, 'Frames', { role: 'cut_line_zig' });
      addLine(bag, p.W * 0.55, cy + 70, p.W + 50, cy + 120, 'Frames', { role: 'cut_line_2' });
    }

    // UP / DN 라벨 (Frames)
    const label = p.levelPos === 'top' ? 'DN' : (p.levelPos === 'mid' ? 'UP / DN' : 'UP');
    addText(bag, wlX, Math.min(f1Run / 2, 600), label + ' (' + nRiser + 'R)', 'Frames', { align: 'center', size: 120 });

    return computeBBox(bag);
  }

  /* =========================================================================
   * 8. 통합 진입점 buildBlock & 파사드 베이 조합 buildFacadeBay & 레이어 필터
   * ========================================================================= */
  function mergeInto(target, src) {
    for (let i = 0; i < src.lines.length; i++) target.lines.push(src.lines[i]);
    for (let i = 0; i < src.rects.length; i++) target.rects.push(src.rects[i]);
    for (let i = 0; i < src.arcs.length; i++) target.arcs.push(src.arcs[i]);
    for (let i = 0; i < src.hatches.length; i++) target.hatches.push(src.hatches[i]);
    for (let i = 0; i < src.texts.length; i++) target.texts.push(src.texts[i]);
  }

  function buildBlock(type, params) {
    const t = String(type || '').toUpperCase();
    if (t === 'EV-STD' || t === 'EV') return buildEV(params);
    if (t.indexOf('DOOR-') === 0) return buildDoor(t.slice(5), params);
    if (t === 'WIN-SKY') return buildSkylight(params);
    if (t.indexOf('WIN-') === 0) return buildWin(t.slice(4), params);
    if (t === 'STAIR-STD' || t === 'STAIR') return buildStair(params);
    if (t.indexOf('U_') === 0) return buildSubModule(t, params);
    throw new Error('Unsupported block type: ' + type);
  }

  function buildFacadeBay(params) {
    const p = Object.assign({
      W_bay: 3600,
      split: '2/3+1/3',
      units: ['U_WIN', 'U_BAFFLE'],
      unitParams: [{}, {}],
      wallT: 300,
      H: 2200
    }, params || {});
    const ratios = SUBMOD_SPLITS[p.split];
    if (!ratios) throw new Error('Unsupported split: ' + p.split);
    const bag = makeBag('FACADE-BAY', 'BAY-' + p.W_bay + '-' + p.units.join('+'), {
      W_bay: p.W_bay, split: p.split, ratios, modules: []
    });
    let cursorX = 0;
    for (let i = 0; i < ratios.length; i++) {
      const modW = Math.round(p.W_bay * ratios[i]);
      const uCode = p.units[i] || 'U_WALL';
      const uParam = Object.assign({ W: modW, wallT: p.wallT, H: p.H }, (p.unitParams && p.unitParams[i]) || {});
      const sub = translateGeom(buildSubModule(uCode, uParam), cursorX, 0);
      bag.meta.modules.push({ index: i, unit: uCode, x0: cursorX, W: modW, dxfName: sub.dxfName });
      mergeInto(bag, sub);
      cursorX += modW;
    }
    return computeBBox(bag);
  }

  function filterBySubLayer(geom, allowedSubLayers) {
    const allow = new Set(allowedSubLayers);
    const out = makeBag(geom.type, geom.dxfName, Object.assign({}, geom.meta));
    out.lines = geom.lines.filter(function (g) { return allow.has(g.subLayer); });
    out.rects = geom.rects.filter(function (g) { return allow.has(g.subLayer); });
    out.arcs = geom.arcs.filter(function (g) { return allow.has(g.subLayer); });
    out.hatches = geom.hatches.filter(function (g) { return allow.has(g.subLayer); });
    out.texts = geom.texts.filter(function (g) { return allow.has(g.subLayer); });
    return computeBBox(out);
  }

  return {
    SUB_LAYERS,
    ORIEL_ANGLES,
    ORIEL_FLIPS,
    STANDARD_DOOR_WIDTHS,
    SUBMOD_SPLITS,
    quantizeOrielAngle,
    calcOrielMetrics,
    buildBlock,
    buildEV,
    buildDoor,
    buildWin,
    buildSkylight,
    buildSubModule,
    buildStair,
    buildFacadeBay,
    filterBySubLayer
  };
});
