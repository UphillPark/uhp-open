/**
 * ui-layers-v2.js — W8 이후 UI 전면 개편 2D(7그룹·선종류·색상) + 3D(Rhino Parent::Child 3프리셋·색상) 레이어 관리 모듈
 * 상태: ai-draft (neon), 2026-12-08
 * 근거: tools/core-planner/neon/out/ui-overhaul-plan.md §4-2 · schema-3d.json · core-planner.html LAYERS(47종)
 *
 * 의존성 0 순수 JS 모듈 (Node CommonJS + 브라우저 window.UI_LAYERS_V2 공용).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./ui-i18n.js'));
  } else {
    root.UI_LAYERS_V2 = factory(root.UI_I18N || null);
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

  function tr(obj, lang) {
    return I18N ? I18N.tr(obj, lang) : (typeof obj === 'string' ? obj : (obj.ko || obj.en || ''));
  }

  /* =========================================================================
   * 1. 2D 레이어 7대 도면 유형 그룹 (core-planner.html LAYERS 47종 100% 수용)
   *    linetype: 'solid' | 'dashed' | 'center' | 'hatch'
   * ========================================================================= */
  const LAYERS_2D_GROUPS = Object.freeze([
    {
      id: '00_site', name: { ko: '00. 대지 · 맥락', en: '00. Site · Context' }, defaultOpen: true,
      items: [
        { id: 'context', name: { ko: '필지 · 도로 · 녹지', en: 'Parcels · Roads · Park' }, lt: 'solid', lw: 0.09, col: '#94A3B8', on: true },
        { id: 'bldg', name: { ko: '주변 건물 (층수)', en: 'Surrounding Bldgs' }, lt: 'solid', lw: 0.09, col: '#64748B', on: true },
        { id: 'site', name: { ko: '대지 경계', en: 'Site Boundary' }, lt: 'center', lw: 0.25, col: '#2563EB', on: true },
        { id: 'setback', name: { ko: '대지 이격선', en: 'Setback Line' }, lt: 'dashed', lw: 0.09, col: '#64748B', on: true },
        { id: 'earth_cut', name: { ko: 'Earth Cut 흙 해치', en: 'Earth Cut Hatch' }, lt: 'hatch', lw: 0.25, col: '#8C8070', on: true }
      ]
    },
    {
      id: '01_frame', name: { ko: '01. 골격 · 중심선 · 치수', en: '01. Frame · Centerline · Dim' }, defaultOpen: true,
      items: [
        { id: 'cl', name: { ko: '중심선', en: 'Centerline' }, lt: 'center', lw: 0.18, col: '#EA580C', on: true, lockable: true },
        { id: 'band', name: { ko: '외곽선 · 중정선', en: 'Outer · Court Ring' }, lt: 'solid', lw: 0.18, col: '#2563EB', on: true },
        { id: 'cut', name: { ko: '예각 자른 부분', en: 'Acute Trim' }, lt: 'dashed', lw: 0.09, col: '#16A34A', on: true },
        { id: 'cls', name: { ko: '분류 표시 (모서리·꺾임)', en: 'Corner Classification' }, lt: 'dashed', lw: 0.09, col: '#D97706', on: true },
        { id: 'dim', name: { ko: '치수 (구간 길이)', en: 'Dimensions' }, lt: 'solid', lw: 0.09, col: '#64748B', on: true },
        { id: 'sec_line', name: { ko: '단면선 (A-SEC-LINE)', en: 'Section Lines (A-SEC-LINE)' }, lt: 'center', lw: 0.18, col: '#E11D48', on: true },
        { id: 'mass', name: { ko: '매스 높이 (층수)', en: 'Mass Height (Floors)' }, lt: 'solid', lw: 0.13, col: '#16A34A', on: true },
        { id: 'massopt', name: { ko: '층수 최적화 배지', en: 'Floor Opt Badges' }, lt: 'solid', lw: 0.09, col: '#16A34A', on: true }
      ]
    },
    {
      id: '02_struct', name: { ko: '02. 구조 · 벽체', en: '02. Structure · Walls' }, defaultOpen: true,
      items: [
        { id: 'wall', name: { ko: '벽 (투라인)', en: 'Walls (Two-Line)' }, lt: 'solid', lw: 0.35, col: '#1E293B', on: true },
        { id: 'wcl', name: { ko: '벽 중심선', en: 'Wall Centerline' }, lt: 'center', lw: 0.09, col: '#3B82F6', on: true },
        { id: 'iwall', name: { ko: '내부 벽 (칸막이·내력)', en: 'Interior Walls' }, lt: 'solid', lw: 0.18, col: '#334155', on: true },
        { id: 'struct', name: { ko: '구조선 (주호 내력선)', en: 'Structural Lines' }, lt: 'center', lw: 0.18, col: '#2563EB', on: true },
        { id: 's9b', name: { ko: '구조 전이 (기둥·전이보)', en: 'Transfer Grid · Cols' }, lt: 'solid', lw: 0.35, col: '#DC2626', on: true },
        { id: 'overhead', name: { ko: '상부 슬래브 점선', en: 'Overhead Slab' }, lt: 'dashed', lw: 0.09, col: '#475569', on: true }
      ]
    },
    {
      id: '03_unit', name: { ko: '03. 코어 · 주호 · 개구부', en: '03. Core · Units · Openings' }, defaultOpen: false,
      items: [
        { id: 'core', name: { ko: '코어 · 현관', en: 'Core · Entry' }, lt: 'solid', lw: 0.35, col: '#DC2626', on: true, lockable: true },
        { id: 'unitL', name: { ko: '주호 (타입·면적)', en: 'Units (Type·Area)' }, lt: 'solid', lw: 0.13, col: '#CA8A04', on: true },
        { id: 'rooms', name: { ko: '실 경계 (방 사각형)', en: 'Room Boundaries' }, lt: 'solid', lw: 0.13, col: '#334155', on: false },
        { id: 'rname', name: { ko: '실명 · 순영역', en: 'Room Labels' }, lt: 'solid', lw: 0.09, col: '#1E293B', on: true },
        { id: 'open', name: { ko: '문 · 창', en: 'Doors · Windows' }, lt: 'solid', lw: 0.13, col: '#2563EB', on: true },
        { id: 'balc', name: { ko: '발코니 · 로지아', en: 'Balcony · Loggia' }, lt: 'solid', lw: 0.18, col: '#1E293B', on: true },
        { id: 'shaft', name: { ko: '코어 샤프트 (TPS·EPS·PS)', en: 'Core Shafts' }, lt: 'dashed', lw: 0.09, col: '#DC2626', on: true },
        { id: 'hatch', name: { ko: '하향식 피난구', en: 'Escape Hatch' }, lt: 'dashed', lw: 0.09, col: '#2563EB', on: true }
      ]
    },
    {
      id: '04_pub', name: { ko: '04. 공공층 · 지하 · 지붕', en: '04. Public · Parking · Roof' }, defaultOpen: false,
      items: [
        { id: 'pubplan', name: { ko: '공공층 정밀 평면', en: 'Public Floor Plan' }, lt: 'solid', lw: 0.18, col: '#1E293B', on: true },
        { id: 'ent', name: { ko: '단지 출입구 (1층)', en: 'Site Entrances (1F)' }, lt: 'dashed', lw: 0.18, col: '#16A34A', on: true, lockable: true },
        { id: 's9d', name: { ko: '저층 요소 (단·쓰레기·자전거)', en: 'Plinth Elements' }, lt: 'solid', lw: 0.13, col: '#2563EB', on: true },
        { id: 's9e', name: { ko: '지하 주차 · 기계실', en: 'Basement Parking · MEP' }, lt: 'solid', lw: 0.13, col: '#7C3AED', on: true },
        { id: 'roof6', name: { ko: '지붕 · 천창', en: 'Roof · Skylights' }, lt: 'solid', lw: 0.18, col: '#1E293B', on: true },
        { id: 'fac6', name: { ko: '파사드 서브-모듈', en: 'Facade Sub-Modules' }, lt: 'solid', lw: 0.13, col: '#E11D48', on: true },
        { id: 's11a', name: { ko: '지붕층 · 정상층', en: 'Top / Roof Level' }, lt: 'solid', lw: 0.13, col: '#2563EB', on: true }
      ]
    },
    {
      id: '05_furn', name: { ko: '05. 가구 · 마감 · 배경', en: '05. Furniture · Fill · Finish' }, defaultOpen: false,
      items: [
        { id: 'furn', name: { ko: '가구 (기본)', en: 'Furniture (Base)' }, lt: 'solid', lw: 0.05, col: '#475569', on: false },
        { id: 'furnA', name: { ko: '가구 (추가)', en: 'Furniture (Extra)' }, lt: 'solid', lw: 0.05, col: '#94A3B8', on: false },
        { id: 's9c', name: { ko: '저층 조닝 (상가·시설)', en: 'Low-Floor Zoning' }, lt: 'hatch', lw: 0.09, col: '#D97706', on: true },
        { id: 's9c_bg', name: { ko: '저층 조닝 색 배경', en: 'Zoning Color Fill' }, lt: 'hatch', lw: 0.05, col: '#F59E0B', on: true },
        { id: 'res', name: { ko: '자투리 공용 (빗금)', en: 'Residual Common Hatch' }, lt: 'hatch', lw: 0.05, col: '#94A3B8', on: true },
        { id: 'env', name: { ko: '외피 띠 (입면 예약)', en: 'Envelope Band' }, lt: 'dashed', lw: 0.09, col: '#64748B', on: true },
        { id: 'zone', name: { ko: '조닝 아이콘', en: 'Zoning Icons' }, lt: 'solid', lw: 0.09, col: '#2563EB', on: true }
      ]
    },
    {
      id: '06_analysis', name: { ko: '06. 분석 · 동선 · 검토', en: '06. Analysis · Flows · Check' }, defaultOpen: false,
      items: [
        { id: 'access', name: { ko: '접근 지도 (지상/매몰)', en: 'Access Map' }, lt: 'hatch', lw: 0.09, col: '#16A34A', on: true },
        { id: 's9cf', name: { ko: '저층 동선 · 피난', en: 'Circulation · Egress' }, lt: 'dashed', lw: 0.13, col: '#D97706', on: true },
        { id: 'sight', name: { ko: '시선 (아이소비스트)', en: 'Sightlines (Isovist)' }, lt: 'dashed', lw: 0.09, col: '#2563EB', on: false },
        { id: 'wetup', name: { ko: '위층 습식 (공공층 뷰)', en: 'Upper Wet Zones' }, lt: 'dashed', lw: 0.09, col: '#0284C7', on: true },
        { id: 'group', name: { ko: '주황 그룹 경계', en: 'Group Boundary' }, lt: 'dashed', lw: 0.13, col: '#EA580C', on: true },
        { id: 'cgap', name: { ko: '코어 돌출 거리', en: 'Core Projection Dist' }, lt: 'dashed', lw: 0.09, col: '#D97706', on: true },
        { id: 'cgapR', name: { ko: '└ 빨강 측정 (미달)', en: '└ Fail (< 1.0H)' }, lt: 'dashed', lw: 0.09, col: '#DC2626', on: true },
        { id: 'cgapG', name: { ko: '└ 초록 측정 (충족)', en: '└ Pass (≥ 1.0H)' }, lt: 'dashed', lw: 0.09, col: '#16A34A', on: true }
      ]
    }
  ]);

  /* =========================================================================
   * 2. 3D Rhino 계층 레이어 (schema-3d.json · export-3dm.js 3종 프리셋 직결)
   * ========================================================================= */
  const LAYERS_3D_PRESETS = Object.freeze({
    modeling: [
      {
        id: '00_Site', name: { ko: '00_Site (대지 · 지반)', en: '00_Site' }, defaultOpen: true,
        items: [
          { id: '00_Site::Boundary', name: { ko: 'Boundary (대지경계)', en: 'Boundary' }, lw: 0.25, col: '#2563EB', on: true },
          { id: '00_Site::Terrain_GL', name: { ko: 'Terrain_GL (지반)', en: 'Terrain_GL' }, lw: 0.25, col: '#8C8070', on: true },
          { id: '00_Site::Paving_Deck', name: { ko: 'Paving_Deck (포장·데크)', en: 'Paving_Deck' }, lw: 0.18, col: '#B6A894', on: true }
        ]
      },
      {
        id: '01_Structure', name: { ko: '01_Structure (구조)', en: '01_Structure' }, defaultOpen: true,
        items: [
          { id: '01_Structure::Foundation', name: { ko: 'Foundation (매트·피트)', en: 'Foundation' }, lw: 0.35, col: '#6B7280', on: true },
          { id: '01_Structure::Columns', name: { ko: 'Columns (기둥)', en: 'Columns' }, lw: 0.35, col: '#4B5563', on: true },
          { id: '01_Structure::Beams', name: { ko: 'Beams (보·전이보)', en: 'Beams' }, lw: 0.35, col: '#52525B', on: true },
          { id: '01_Structure::Slabs', name: { ko: 'Slabs (슬래브)', en: 'Slabs' }, lw: 0.35, col: '#9CA3AF', on: true },
          { id: '01_Structure::RC_Walls', name: { ko: 'RC_Walls (코어·내력벽)', en: 'RC_Walls' }, lw: 0.35, col: '#71717A', on: true }
        ]
      },
      {
        id: '02_Envelope', name: { ko: '02_Envelope (외피 · 지붕)', en: '02_Envelope' }, defaultOpen: true,
        items: [
          { id: '02_Envelope::Insulation', name: { ko: 'Insulation (단열)', en: 'Insulation' }, lw: 0.13, col: '#E5C687', on: true },
          { id: '02_Envelope::Finish_Wall', name: { ko: 'Finish_Wall (외벽마감)', en: 'Finish_Wall' }, lw: 0.25, col: '#9B523E', on: true },
          { id: '02_Envelope::Finish_Roof', name: { ko: 'Finish_Roof (지붕마감)', en: 'Finish_Roof' }, lw: 0.18, col: '#4E5459', on: true }
        ]
      },
      {
        id: '03_Interior', name: { ko: '03_Interior (내부 · 난간)', en: '03_Interior' }, defaultOpen: false,
        items: [
          { id: '03_Interior::Partition_Walls', name: { ko: 'Partition_Walls (칸막이)', en: 'Partition_Walls' }, lw: 0.18, col: '#CBD5E1', on: true },
          { id: '03_Interior::Railings', name: { ko: 'Railings (난간)', en: 'Railings' }, lw: 0.13, col: '#484C52', on: true }
        ]
      },
      {
        id: '04_Openings', name: { ko: '04_Openings (창호 · 문)', en: '04_Openings' }, defaultOpen: true,
        items: [
          { id: '04_Openings::Frames', name: { ko: 'Frames (창틀·프레임)', en: 'Frames' }, lw: 0.18, col: '#3F444A', on: true },
          { id: '04_Openings::Glass', name: { ko: 'Glass (유리 일괄)', en: 'Glass' }, lw: 0.05, col: '#7EC4E8', on: true },
          { id: '04_Openings::Doors', name: { ko: 'Doors (문짝)', en: 'Doors' }, lw: 0.13, col: '#B68A5A', on: true }
        ]
      },
      {
        id: '05_Circulation', name: { ko: '05_Circulation (동선)', en: '05_Circulation' }, defaultOpen: false,
        items: [
          { id: '05_Circulation::Stairs', name: { ko: 'Stairs (계단)', en: 'Stairs' }, lw: 0.13, col: '#D97706', on: true },
          { id: '05_Circulation::Ramps', name: { ko: 'Ramps (주차램프)', en: 'Ramps' }, lw: 0.13, col: '#EA580C', on: true },
          { id: '05_Circulation::EV', name: { ko: 'EV (승강기)', en: 'EV' }, lw: 0.13, col: '#DC2626', on: true }
        ]
      },
      {
        id: '06_2D_Guides', name: { ko: '06_2D_Guides (보조 · 단면)', en: '06_2D_Guides' }, defaultOpen: false,
        items: [
          { id: '06_2D_Guides::Parking_2D', name: { ko: 'Parking_2D (주차구획)', en: 'Parking_2D' }, lw: 0.05, col: '#7C3AED', on: true },
          { id: '06_2D_Guides::Section_Planes', name: { ko: 'Section_Planes (단면선)', en: 'Section_Planes' }, lw: 0.18, col: '#E11D48', on: true },
          { id: '06_2D_Guides::Grid', name: { ko: 'Grid (구조그리드)', en: 'Grid' }, lw: 0.09, col: '#94A3B8', on: true }
        ]
      }
    ],
    rendering: [
      {
        id: 'M_Materials', name: { ko: '재질 · 테마 연동 (M01–M09)', en: 'Materials · Themes (M01–M09)' }, defaultOpen: true,
        items: [
          /* D-624: 렌더 레이어 = 재료 (층별: 기단 → 공공층 → 주거층 → 최상층 → 지붕) */
          { id: 'M01_Concrete_Exposed', name: { ko: 'M01 노출콘크리트 (구조)', en: 'M01 Exposed Concrete (structure)' }, lw: 0.35, col: '#B2B2AE', on: true },
          { id: 'M01_Concrete_Color_Dark', name: { ko: 'M01 흑회색 컬러 콘크리트 (기단 띠)', en: 'M01 Dark Coloured Concrete (plinth band)' }, lw: 0.35, col: '#5F6163', on: true },
          { id: 'M03_Brick_Dark', name: { ko: 'M03 어두운 벽돌 (공공층 벽)', en: 'M03 Dark Brick (public floors)' }, lw: 0.25, col: '#3A3533', on: true },
          { id: 'M11_Steel_Dark', name: { ko: 'M11 어두운 스테인리스 (상가 전면 · 공공층 틀)', en: 'M11 Dark Stainless (shopfront)' }, lw: 0.18, col: '#3E4347', on: true },
          { id: 'M12_Clay_Panel_Dark', name: { ko: 'M12 흑회색 점토 패널 (주거층 T2–T4)', en: 'M12 Dark Clay Panel (body)' }, lw: 0.25, col: '#4A4D50', on: true },
          { id: 'M02_Slate_Natural', name: { ko: 'M02 천연 슬레이트 (주거층 T1 · T3 · T4)', en: 'M02 Natural Slate (body)' }, lw: 0.25, col: '#50565B', on: true },
          { id: 'M13_Stainless_Light', name: { ko: 'M13 밝은 무광 스테인리스 (최상층)', en: 'M13 Light Matte Stainless (top floor)' }, lw: 0.25, col: '#AEB3B7', on: true },
          { id: 'M14_Zinc_Standing_Seam', name: { ko: 'M14 징크 스탠딩심 (경사지붕)', en: 'M14 Zinc Standing Seam (roof)' }, lw: 0.25, col: '#7D8286', on: true },
          { id: 'M05_Wood_Oak_Larch', name: { ko: 'M05 목재 (리빌 · 창, 주거층 · 최상층)', en: 'M05 Wood (reveals · windows)' }, lw: 0.18, col: '#B68A5A', on: true },
          { id: 'M06_Metal_Frame_Baffle', name: { ko: 'M06 금속 프레임·배플', en: 'M06 Metal Frame' }, lw: 0.18, col: '#484C52', on: true },
          { id: 'M07_Glass_Clear', name: { ko: 'M07 투명 유리', en: 'M07 Clear Glass' }, lw: 0.05, col: '#A5CDE1', on: true },
          { id: 'M08_Glass_Blind_Sky', name: { ko: 'M08 블라인드·천창 유리', en: 'M08 Blind / Skylight' }, lw: 0.05, col: '#BCD2DC', on: true },
          { id: 'M09_Site_Earth_Paving', name: { ko: 'M09 지반·포장', en: 'M09 Site Earth' }, lw: 0.25, col: '#8C8070', on: true }
        ]
      }
    ],
    make2d: [
      {
        id: 'P_Make2D', name: { ko: 'Fine-Line 0.35–0.05mm (P01–P06)', en: 'Fine-Line Make2D (P01–P06)' }, defaultOpen: true,
        items: [
          { id: 'P01_Cut_Heavy', name: { ko: 'P01 구조 절단면 (0.35mm)', en: 'P01 Cut Heavy (0.35)' }, lw: 0.35, col: '#111827', on: true },
          { id: 'P02_Cut_Medium', name: { ko: 'P02 비구조·마감 절단 (0.18mm)', en: 'P02 Cut Medium (0.18)' }, lw: 0.18, col: '#374151', on: true },
          { id: 'P03_Elev_Near', name: { ko: 'P03 근경 입면·계단 (0.13mm)', en: 'P03 Elev Near (0.13)' }, lw: 0.13, col: '#6B7280', on: true },
          { id: 'P04_Elev_Fine', name: { ko: 'P04 원경·유리·해치 (0.05mm)', en: 'P04 Elev Fine (0.05)' }, lw: 0.05, col: '#9CA3AF', on: true },
          { id: 'P05_Earth_Poche', name: { ko: 'P05 지반 포셰 (0.25mm)', en: 'P05 Earth Poche (0.25)' }, lw: 0.25, col: '#57534E', on: true },
          { id: 'P06_Section_Planes', name: { ko: 'P06 단면선 ClippingPlane', en: 'P06 Section Planes' }, lw: 0.18, col: '#E11D48', on: true }
        ]
      }
    ]
  });

  /* =========================================================================
   * 3. 상태 관리기 (2D/3D 가시성 · 잠금 · Rhino 커스텀 색상 · 부모 Tri-state)
   * ========================================================================= */
  function createLayerState() {
    const vis2d = {};
    const lock2d = {};
    const col2d = {};
    const open2d = {};
    LAYERS_2D_GROUPS.forEach(function (g) {
      open2d[g.id] = !!g.defaultOpen;
      g.items.forEach(function (it) {
        vis2d[it.id] = it.on;
        lock2d[it.id] = false;
        col2d[it.id] = it.col;
      });
    });

    const vis3d = {};
    const col3d = {};
    const open3d = {};
    Object.keys(LAYERS_3D_PRESETS).forEach(function (pk) {
      LAYERS_3D_PRESETS[pk].forEach(function (g) {
        open3d[g.id] = !!g.defaultOpen;
        g.items.forEach(function (it) {
          vis3d[it.id] = it.on;
          col3d[it.id] = it.col;
        });
      });
    });

    return {
      preset3d: 'modeling',
      search: '',
      vis2d: vis2d,
      lock2d: lock2d,
      col2d: col2d,
      open2d: open2d,
      vis3d: vis3d,
      col3d: col3d,
      open3d: open3d
    };
  }

  function getGroupState(mode, state, group) {
    const map = mode === '3d' ? state.vis3d : state.vis2d;
    let onN = 0;
    group.items.forEach(function (it) { if (map[it.id]) onN++; });
    if (onN === 0) return 'none';
    if (onN === group.items.length) return 'all';
    return 'some';
  }

  function toggleGroup(mode, state, groupId) {
    const groups = mode === '3d' ? (LAYERS_3D_PRESETS[state.preset3d] || []) : LAYERS_2D_GROUPS;
    const g = groups.find(function (x) { return x.id === groupId; });
    if (!g) return false;
    const map = mode === '3d' ? state.vis3d : state.vis2d;
    const cur = getGroupState(mode, state, g);
    const nextVal = cur !== 'all';
    g.items.forEach(function (it) { map[it.id] = nextVal; });
    return nextVal;
  }

  function toggleLayer(mode, state, layerId) {
    const map = mode === '3d' ? state.vis3d : state.vis2d;
    map[layerId] = !map[layerId];
    return map[layerId];
  }

  function setLayerColor(mode, state, layerId, hex) {
    const map = mode === '3d' ? state.col3d : state.col2d;
    map[layerId] = hex;
  }

  function resetColors(mode, state) {
    if (mode === '3d') {
      Object.keys(LAYERS_3D_PRESETS).forEach(function (pk) {
        LAYERS_3D_PRESETS[pk].forEach(function (g) {
          g.items.forEach(function (it) { state.col3d[it.id] = it.col; });
        });
      });
    } else {
      LAYERS_2D_GROUPS.forEach(function (g) {
        g.items.forEach(function (it) { state.col2d[it.id] = it.col; });
      });
    }
  }

  function hexToRgb(hex) {
    const h = String(hex || '#888888').replace('#', '');
    if (h.length !== 6) return [136, 136, 136];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function getExport3dmColorMap(state) {
    const out = {};
    const groups = LAYERS_3D_PRESETS[state.preset3d] || [];
    groups.forEach(function (g) {
      g.items.forEach(function (it) {
        out[it.id] = {
          visible: !!state.vis3d[it.id],
          hex: state.col3d[it.id] || it.col,
          rgb: hexToRgb(state.col3d[it.id] || it.col),
          plotWeightMm: it.lw
        };
      });
    });
    return out;
  }

  /* =========================================================================
   * 4. 선종류 SVG 샘플 (실선 / 점선 / 일점쇄선 / 해치) & 패널 HTML 렌더러
   * ========================================================================= */
  function renderLineSampleSVG(lt, color, lang) {
    const c = esc(color || '#475569');
    const title = tk('layer.lt.' + (lt || 'solid'), lang);
    let body = '';
    if (lt === 'dashed') {
      body = '<line x1="1" y1="6" x2="21" y2="6" stroke="' + c + '" stroke-width="1.6" stroke-dasharray="4 2.5"/>';
    } else if (lt === 'center') {
      body = '<line x1="1" y1="6" x2="21" y2="6" stroke="' + c + '" stroke-width="1.5" stroke-dasharray="6 2 1.5 2"/>';
    } else if (lt === 'hatch') {
      body = '<rect x="1" y="2" width="20" height="8" fill="none" stroke="' + c + '" stroke-width="0.9"/>' +
        '<path d="M3 10 L9 2 M9 10 L15 2 M15 10 L20 3" stroke="' + c + '" stroke-width="0.9"/>';
    } else {
      body = '<line x1="1" y1="6" x2="21" y2="6" stroke="' + c + '" stroke-width="1.8"/>';
    }
    return '<svg class="ly-lt" viewBox="0 0 22 12" width="22" height="12" title="' + esc(title) + '">' + body + '</svg>';
  }

  function renderLayersPanelHTML(state, subTab, lang) {
    const l = lang || (I18N ? I18N.getLang() : 'ko');
    const mode = subTab === '3d' ? '3d' : (subTab === 'dxf' ? 'dxf' : '2d');
    const q = (state.search || '').trim().toLowerCase();

    if (mode === 'dxf') {
      return (
        '<div class="ly-dxf-note">' +
        '<p class="note">' + esc(l === 'en'
          ? 'Fine-Line SSOT (0.35–0.05mm) active. Hidden 2D/3D layers are excluded from DXF / .3dm export.'
          : 'Fine-Line SSOT (0.35–0.05mm) 적용 중. 꺼진 2D/3D 레이어는 DXF · .3dm 내보내기에서 제외됩니다.') + '</p>' +
        '<div class="ly-dxf-list">' +
        LAYERS_3D_PRESETS.make2d[0].items.map(function (it) {
          return '<div class="ly-row"><span class="ly-sw-ro" style="background:' + it.col + '"></span>' +
            '<span class="ly-nm"><code>' + esc(it.id) + '</code> ' + esc(tr(it.name, l)) + '</span>' +
            '<span class="ly-lw">' + it.lw.toFixed(2) + 'mm</span></div>';
        }).join('') +
        '</div></div>'
      );
    }

    const groups = mode === '3d' ? (LAYERS_3D_PRESETS[state.preset3d] || []) : LAYERS_2D_GROUPS;
    const visMap = mode === '3d' ? state.vis3d : state.vis2d;
    const colMap = mode === '3d' ? state.col3d : state.col2d;
    const openMap = mode === '3d' ? state.open3d : state.open2d;

    const presetBar = mode === '3d'
      ? '<div class="ly-presets">' +
        ['modeling', 'rendering', 'make2d'].map(function (pk) {
          return '<button type="button" class="ly-pre' + (state.preset3d === pk ? ' on' : '') + '" data-ly-preset="' + pk + '">' +
            esc(tk('layer.preset.' + pk, l)) + '</button>';
        }).join('') + '</div>'
      : '';

    const toolsBar =
      '<div class="ly-tools">' +
      '<input type="search" class="ly-q" data-ly-q value="' + esc(state.search || '') + '" placeholder="' + esc(tk('layer.search', l)) + '">' +
      '<button type="button" class="ly-act" data-ly-reset="' + mode + '">' + esc(tk('layer.resetCol', l)) + '</button>' +
      '</div>';

    const treeHtml = groups.map(function (g) {
      const items = g.items.filter(function (it) {
        if (!q) return true;
        return tr(it.name, l).toLowerCase().indexOf(q) >= 0 || it.id.toLowerCase().indexOf(q) >= 0;
      });
      if (!items.length) return '';
      const gs = getGroupState(mode, state, g);
      const isOpen = q ? true : !!openMap[g.id];
      const rows = items.map(function (it) {
        const on = !!visMap[it.id];
        const col = colMap[it.id] || it.col;
        const lockBtn = (mode === '2d' && it.lockable)
          ? '<button type="button" class="ly-btn' + (state.lock2d[it.id] ? ' on' : '') + '" data-ly-lock="' + it.id + '" title="Lock">🔒</button>'
          : '';
        return (
          '<div class="ly-row' + (on ? '' : ' off') + '">' +
          '<input type="color" class="ly-col" data-ly-col="' + mode + ':' + it.id + '" value="' + esc(col) + '" title="Color">' +
          (mode === '2d' ? renderLineSampleSVG(it.lt, col, l) : '<span class="ly-lw">' + it.lw.toFixed(2) + '</span>') +
          '<span class="ly-nm">' + esc(tr(it.name, l)) + '</span>' +
          lockBtn +
          '<button type="button" class="ly-btn' + (on ? ' on' : '') + '" data-ly-vis="' + mode + ':' + it.id + '" aria-pressed="' + on + '">' + (on ? '👁' : '·') + '</button>' +
          '</div>'
        );
      }).join('');

      return (
        '<div class="ly-grp' + (isOpen ? ' open' : '') + '" data-ly-grp="' + g.id + '">' +
        '<div class="ly-ghd">' +
        '<button type="button" class="ly-chev" data-ly-fold="' + mode + ':' + g.id + '">' + (isOpen ? '▾' : '▸') + '</button>' +
        '<span class="ly-gttl" data-ly-fold="' + mode + ':' + g.id + '">' + esc(tr(g.name, l)) + ' <small>(' + items.length + ')</small></span>' +
        '<button type="button" class="ly-btn grp-' + gs + '" data-ly-gvis="' + mode + ':' + g.id + '" title="Group toggle">' +
        (gs === 'all' ? '👁' : (gs === 'some' ? '◐' : '·')) + '</button>' +
        '</div>' +
        (isOpen ? '<div class="ly-gbody">' + rows + '</div>' : '') +
        '</div>'
      );
    }).join('');

    return presetBar + toolsBar + '<div class="ly-tree">' + treeHtml + '</div>';
  }

  return Object.freeze({
    LAYERS_2D_GROUPS: LAYERS_2D_GROUPS,
    LAYERS_3D_PRESETS: LAYERS_3D_PRESETS,
    createLayerState: createLayerState,
    getGroupState: getGroupState,
    toggleGroup: toggleGroup,
    toggleLayer: toggleLayer,
    setLayerColor: setLayerColor,
    resetColors: resetColors,
    getExport3dmColorMap: getExport3dmColorMap,
    renderLineSampleSVG: renderLineSampleSVG,
    renderLayersPanelHTML: renderLayersPanelHTML
  });
});
