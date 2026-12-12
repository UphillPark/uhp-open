/**
 * ui-i18n.js — W8 이후 UI 전면 개편 전역 한/영(KO/EN) 사전 및 언어 관리 모듈
 * 상태: ai-draft (neon), 2026-12-08
 * 근거: tools/core-planner/neon/out/ui-overhaul-plan.md §7
 *
 * 의존성 0 순수 JS 모듈 (Node CommonJS + 브라우저 window.UI_I18N 공용).
 * 우선순위: URL ?lang=en|ko > localStorage['ccp-lang'] > 'ko'
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UI_I18N = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'ccp-lang';

  const DICT = Object.freeze({
    /* ----- 0~7 단계 제목 & 짧은 모바일 제목 (W-A 표준 건축 용어 · 4 지하주차 → 5 공공층) ----- */
    'step.0.title': { ko: '시작 · 대지', en: 'Start · Site' },
    'step.0.short': { ko: '시작', en: 'Start' },
    'step.1.title': { ko: '대지 · 코어', en: 'Site · Core' },
    'step.1.short': { ko: '코어', en: 'Core' },
    'step.2.title': { ko: '층수 · 주호', en: 'Mass · Units' },
    'step.2.short': { ko: '층수', en: 'Mass' },
    'step.3.title': { ko: '세대평면', en: 'Unit Plan' },
    'step.3.short': { ko: '평면', en: 'Plan' },
    'step.4.title': { ko: '지하주차', en: 'Parking B1-2' },
    'step.4.short': { ko: '주차', en: 'Park' },
    'step.5.title': { ko: '공공층', en: 'Public 1-2F' },
    'step.5.short': { ko: '공공', en: 'Public' },
    'step.6.title': { ko: '파사드 · 3D', en: 'Facade · 3D' },
    'step.6.short': { ko: '파사드', en: 'Facade' },
    'step.7.title': { ko: '내보내기', en: 'Export' },
    'step.7.short': { ko: '출력', en: 'Export' },
    'step.8.title': { ko: '조경 · 외부', en: 'Landscape' },
    'step.8.short': { ko: '조경', en: 'Land' },
    'chip.tree': { ko: '나무', en: 'Trees' },
    'chip.lamp': { ko: '가로등', en: 'Lamps' },
    'chip.siteplan': { ko: '배치도', en: 'Site plan' },
    'chip.guide': { ko: '지구단위', en: 'District' },

    /* ----- 0~7 단계 카드 칩 (W-A: 명령어는 툴바 이동, 필수 설정·뷰 바로가기만) ----- */
    'chip.default': { ko: '기본값', en: 'Default' },
    'chip.import': { ko: '가져오기', en: 'Import' },
    'chip.draw': { ko: '그리기', en: 'Draw' },
    'chip.saves': { ko: '저장함', en: 'Saves' },
    'chip.edgeuse': { ko: '변 용도', en: 'Edge Use' },
    'chip.move': { ko: '이동', en: 'Move' },
    'chip.push': { ko: '밀기', en: 'Push' },
    'chip.gld': { ko: 'GL·깊이', en: 'GL·Depth' },
    'chip.cores': { ko: '코어 수', en: 'Cores' },
    'chip.core': { ko: '코어', en: 'Core' },
    'chip.opt': { ko: '최적화', en: 'Opt' },
    'chip.floors': { ko: '층수', en: 'Floors' },
    'chip.mix': { ko: '세대 구성', en: 'Unit Mix' },
    'chip.balc': { ko: '발코니', en: 'Balc' },
    'chip.fast': { ko: '빠른모드', en: 'Fast' },
    'chip.furn': { ko: '가구 자동', en: 'Auto Furn' },
    'chip.wall': { ko: '벽', en: 'Wall' },
    'chip.win': { ko: '창문', en: 'Win' },
    'chip.room': { ko: '방 카탈로그', en: 'Rooms' },
    'chip.edxf': { ko: 'eDXF', en: 'eDXF' },
    'chip.ceil': { ko: '천장고', en: 'Ceil' },
    'chip.shop': { ko: '상가폭', en: 'Shop' },
    'chip.plinth': { ko: '기단', en: 'Plinth' },
    'chip.pubv': { ko: '공공뷰', en: 'PubView' },
    'chip.b1b2': { ko: 'B1/B2', en: 'B1/B2' },
    'chip.ramp': { ko: '램프', en: 'Ramp' },
    'chip.loop': { ko: '주차 동선', en: 'Driveway' },
    'chip.parklaw': { ko: '주차 대수', en: 'Stalls' },
    'chip.sec': { ko: '단면선', en: 'SecLine' },
    'chip.roof': { ko: '지붕', en: 'Roof' },
    'chip.theme': { ko: '테마', en: 'Theme' },
    'chip.submod': { ko: '입면 모듈', en: 'Facade Mod' },
    'chip.color': { ko: '마감색', en: 'Finish' },
    'chip.dxf': { ko: 'DXF', en: 'DXF' },
    'chip.3dm': { ko: '.3dm', en: '.3dm' },
    'chip.csv': { ko: '면적표', en: 'Report' },
    'chip.img': { ko: '이미지', en: 'Image' },

    /* ----- 단계 상태 배지 & 툴팁 ----- */
    'badge.pass': { ko: 'PASS', en: 'PASS' },
    'badge.warn': { ko: 'WARN', en: 'WARN' },
    'badge.dirty': { ko: '재계산 필요', en: 'RECALC' },
    'badge.run': { ko: '계산중', en: 'RUN' },
    'badge.idle': { ko: '대기', en: 'IDLE' },
    'stepper.run': { ko: '이 단계 계산 시작', en: 'Calculate step' },
    'stepper.runShort': { ko: '계산', en: 'Run' },
    'stepper.recalc': { ko: '이 단계 재계산', en: 'Recalculate step' },
    'stepper.recalcShort': { ko: '재계산', en: 'Recalc' },
    'stepper.stop': { ko: '계산 멈춤', en: 'Stop calculation' },
    'stepper.stopShort': { ko: '멈춤', en: 'Stop' },
    'stepper.lock': { ko: '이 단계 잠금 (재계산 보호 · 편집 차단)', en: 'Lock step' },
    'stepper.unlock': { ko: '잠금 해제', en: 'Unlock step' },
    'stepper.collapse': { ko: '스테퍼 접기/펼치기', en: 'Collapse/Expand stepper' },
    'stepper.runAll': { ko: '1→6 전체 실행', en: 'Run 1→6 All' },

    /* ----- 명령창 · 공통 측정 · 뷰 미니바 ----- */
    'cmd.prompt': { ko: '명령:', en: 'Cmd:' },
    'cmd.placeholder': { ko: 'pl, m, w, rk, sec, dxf, help…', en: 'pl, m, w, rk, sec, dxf, help…' },
    'cmd.log': { ko: '로그', en: 'Log' },
    'cmd.help': { ko: '명령어 팔레트 (Ctrl+K)', en: 'Command Palette (Ctrl+K)' },
    'tool.ds': { ko: '거리 (ds)', en: 'Dist (ds)' },
    'tool.area': { ko: '면적 (area)', en: 'Area (area)' },
    'tool.ze': { ko: '전체 보기 (ze)', en: 'Zoom Extents (ze)' },
    'tool.undo': { ko: '되돌리기 (Ctrl+Z)', en: 'Undo (Ctrl+Z)' },
    'tool.redo': { ko: '다시 실행 (Ctrl+Y)', en: 'Redo (Ctrl+Y)' },
    'tool.file': { ko: '파일', en: 'File' },

    /* 뷰 전용 미니바 */
    'vmin.sec.solid': { ko: '솔리드', en: 'Solid' },
    'vmin.sec.poche': { ko: '포셰', en: 'Poche' },
    'vmin.sec.line': { ko: '선화', en: 'Line' },
    'vmin.sec.flip': { ko: '반전', en: 'Flip' },
    'vmin.sec.back': { ko: '투영', en: 'Backdrop' },
    'vmin.3d.mass': { ko: '매스', en: 'Mass' },
    'vmin.3d.theme': { ko: '테마색', en: 'Theme' },
    'vmin.3d.xray': { ko: 'X-Ray', en: 'X-Ray' },
    'vmin.3d.secbox': { ko: '단면박스', en: 'SecBox' },
    'vmin.3d.cam': { ko: '시점', en: 'Views' },
    'vmin.plan.out': { ko: '출력모드', en: 'Plot Mode' },
    'vmin.plan.lw': { ko: '선굵기', en: 'LineWt' },
    'vmin.plan.dim': { ko: '치수', en: 'Dim' },

    /* ----- 미니맵 ----- */
    'mini.sec': { ko: '단면선 표시/전환', en: 'Toggle section lines' },
    'mini.vp': { ko: '뷰포트 박스 표시/중앙 이동', en: 'Toggle viewport box / center' },
    'mini.ze': { ko: '미니맵 ZE (주변 전체 ↔ 대지 맞춤)', en: 'Minimap ZE (Context ↔ Site)' },
    'mini.ctx': { ko: '주변 전체', en: 'Context' },
    'mini.site': { ko: '대지 맞춤', en: 'Site Fit' },

    /* ----- 우측 5개 메인 탭 & 2차 서브필 ----- */
    'tab.step': { ko: '단계', en: 'Step' },
    'tab.props': { ko: '속성', en: 'Props' },
    'tab.layers': { ko: '레이어', en: 'Layers' },
    'tab.catalog': { ko: '카탈로그', en: 'Catalog' },
    'tab.review': { ko: '검토', en: 'Review' },

    'sub.step.core': { ko: '핵심', en: 'Core' },
    'sub.step.adv': { ko: '고급', en: 'Advanced' },
    'sub.props.site': { ko: '대지', en: 'Site' },
    'sub.props.mass': { ko: '매스', en: 'Mass' },
    'sub.props.env': { ko: '외벽', en: 'Envelope' },
    'sub.props.calc': { ko: '지표', en: 'Metrics' },
    'sub.layers.2d': { ko: '2D 레이어', en: '2D Layers' },
    'sub.layers.3d': { ko: '3D 레이어', en: '3D Layers' },
    'sub.layers.dxf': { ko: 'DXF 표', en: 'DXF Table' },
    'sub.cat.core': { ko: '코어', en: 'Core' },
    'sub.cat.balc': { ko: '발코니', en: 'Balcony' },
    'sub.cat.room': { ko: '방', en: 'Room' },
    'sub.cat.plinth': { ko: '기단', en: 'Plinth' },
    'sub.cat.site': { ko: '배치 기호', en: 'Site symbols' },
    'sub.cat.roof': { ko: '지붕', en: 'Roof' },
    'sub.cat.theme': { ko: '테마·재료', en: 'Theme' },
    'sub.cat.window': { ko: '창호', en: 'Window' },
    'sub.rev.rules': { ko: '규칙·점수', en: 'Rules' },
    'sub.rev.opts': { ko: '옵션(후보)', en: 'Options' },
    'sub.rev.warns': { ko: '경고·처방', en: 'Warnings' },
    'sub.rev.saves': { ko: '저장', en: 'Saves' },

    /* ----- 레이어 패널 ----- */
    'layer.search': { ko: '레이어 검색…', en: 'Filter layers…' },
    'layer.resetCol': { ko: '색 초기화', en: 'Reset Colors' },
    'layer.allOn': { ko: '모두 켜기', en: 'All On' },
    'layer.preset.modeling': { ko: '모델링용', en: 'Modeling' },
    'layer.preset.rendering': { ko: '렌더링용', en: 'Rendering' },
    'layer.preset.make2d': { ko: 'Make2D·단면', en: 'Make2D' },
    'layer.lt.solid': { ko: '실선', en: 'Solid' },
    'layer.lt.dashed': { ko: '점선', en: 'Dashed' },
    'layer.lt.center': { ko: '일점쇄선', en: 'Center' },
    'layer.lt.hatch': { ko: '해치', en: 'Hatch' },

    /* ----- 카탈로그 패널 ----- */
    'cat.detail4v': { ko: '4뷰 도면 상세 보기 (아이소·평면·입면·단면)', en: '4-View Detail (Iso·Plan·Elev·Sec)' },
    'cat.customColor': { ko: '마감 색 커스텀 연동', en: 'Live finish color sync' },
    'cat.close': { ko: '닫기', en: 'Close' },

    /* ----- 하단 통합 뷰 바 ----- */
    'vtab.site': { ko: '배치', en: 'Site' },
    'vtab.base': { ko: '기준', en: 'Typ' },
    'vtab.roof': { ko: '지붕', en: 'Roof' },
    'vtab.sec': { ko: '단면', en: 'Sec' },
    'vtab.elev': { ko: '입면', en: 'Elev' },
    'vtab.split1': { ko: '1분할', en: '1-View' },
    'vtab.split2': { ko: '2분할', en: '2-Split' },
    'vtab.split4': { ko: '4분할', en: '4-Split' },

    /* ----- 최하단 상태바 (전역 · 스냅 · KPI) ----- */
    'stat.proc': { ko: '과정', en: 'Proc' },
    'stat.procSpeed': { ko: '과정 속도', en: 'Speed' },
    'stat.procSkip': { ko: '건너뛰기', en: 'Skip' },
    'stat.theme.sys': { ko: '시스템', en: 'Sys' },
    'stat.theme.light': { ko: '밝게', en: 'Light' },
    'stat.theme.dark': { ko: '어둡게', en: 'Dark' },
    'stat.expert': { ko: '전문가', en: 'Expert' },
    'stat.lang': { ko: '한/EN', en: 'EN/한' },
    'snap.grid': { ko: '그리드', en: 'Grid' },
    'snap.ortho': { ko: '직교', en: 'Ortho' },
    'snap.end': { ko: '끝점', en: 'End' },
    'snap.mid': { ko: '중간점', en: 'Mid' },
    'snap.mod': { ko: '모듈', en: 'Mod' },
    'kpi.far': { ko: '용적률', en: 'FAR' },
    'kpi.units': { ko: '세대', en: 'Units' },
    'kpi.park': { ko: '주차', en: 'Park' }
  });


  /* ----- W9-3 (D-612, Claude 덧붙임, ai-draft): 본체 화면 전체 번역 = DICT(ko→en) + PHRASE(통째 일치) + WORD(낱말 사전, 조사 떼기).
     명령어 (pl · m · w · rk · wk · sec · ds · area · ze · dxf · 3dm …)는 원래 영문이라 그대로. 긴 설명 · 로그 · 사용자 입력은 번역하지 않음 (본체가 범위를 정함). ----- */
  const PHRASE = {
    '명령:': 'Cmd:', '파일 ▾': 'File ▾', '전체 보기': 'Zoom extents', '확대': 'Zoom in', '축소': 'Zoom out', '되돌리기': 'Undo', '다시 실행': 'Redo',
    '👁 과정': '👁 Proc', '⚙ 전문가': '⚙ Expert', '한/EN': 'EN/한', '테마: 시스템': 'Theme: System', '☀ 시스템': '☀ System', '☀ 밝게': '☀ Light', '☀ 어둡게': '☀ Dark',
    '단계': 'Step', '속성': 'Props', '레이어': 'Layers', '카탈로그': 'Catalog', '검토': 'Review', '핵심': 'Core', '고급': 'Advanced',
    '대지': 'Site', '매스': 'Mass', '외벽': 'Envelope', '지표': 'Metrics', '규칙·점수': 'Rules', '옵션': 'Options', '경고·처방': 'Warnings', '저장': 'Saves',
    '2D': '2D', '3D': '3D', 'DXF표': 'DXF table', '코어': 'Core', '발코니': 'Balcony', '방': 'Room', '기단': 'Plinth', '지붕': 'Roof', '테마': 'Theme', '창호': 'Window',
    '배치': 'Site', '단면 ▾': 'Section ▾', '입면 ▾': 'Elevation ▾', '1분할': '1-View', '2분할': '2-Split', '4분할': '4-Split', '입면:전체': 'Elev: all', '단면:지붕 (R5)': 'Section: roof (R5)',
    '열기 · 가져오기': 'Open · Import', '파일 열기…': 'Open file…', 'JSON 붙여 넣기…': 'Paste JSON…', '편집용 DXF 가져오기…': 'Import editable DXF…',
    '파일로 내려받기 (.json)': 'Download file (.json)', '브라우저에 저장 (저장 탭)': 'Save to browser (Saves tab)', 'JSON 텍스트 보기 · 복사': 'View · copy JSON text',
    '내보내기': 'Export', 'DXF 내보내기: 기준층': 'DXF export: typical floor', 'DXF 전체 내보내기': 'DXF export: all', '출력 모드': 'Output mode', '작업': 'Work', '도면 1:100': 'Drawing 1:100', '도면 1:200': 'Drawing 1:200', '모델링': 'Modeling',
    '편집용 DXF (기준층)': 'Editable DXF (typical)', '이미지 PNG (왼쪽 칸 그대로)': 'Image PNG (left pane)', '이미지 SVG (벡터)': 'Image SVG (vector)', '면적표 CSV (엑셀)': 'Area table CSV (Excel)',
    '.json · 캔버스에 끌어 놓기': '.json · drop on canvas', 'edxfin · .dxf 끌어 놓기': 'edxfin · drop .dxf',
    '닫기': 'Close', '복사': 'Copy', '불러오기': 'Load', '처음부터': 'Start over', '이어서 하기': 'Resume', '이전 작업이 있습니다': 'Previous work found',
    '과정 보기': 'Process view', '속도': 'Speed', '켬': 'On', '끔': 'Off', '⏭ 건너뛰기': '⏭ Skip', '✕ 선택 풀기 (Esc)': '✕ Deselect (Esc)', '선택:': 'Selected:',
    '× 닫기': '× Close', '⋯ 더보기': '⋯ More', '중정 보는 방향': 'Court-side view', '맥락 건물': 'Context bldgs', '솔리드': 'Solid', '상세 3겹': 'Detail 3-ply', '치수': 'Dim', '단면선': 'Sec lines',
    '기본값으로': 'Reset to default', '기본값': 'Default', '[다시 설정]': '[Reset]', '다시 설정': 'Reset', '1→6 일괄 실행 ▶▶': 'Run 1→6 ▶▶', '자리표시': 'placeholder', '없음': 'none', '확인': 'OK'
  };
  const WORD = {
    '변별':'per-edge','중앙섬':'center island',
    '설정':'settings','계기판':'dashboard','혼합':'mixed','동별':'per block','정사각형':'square','사각형':'rectangle','눕힘':'landscape','세움':'portrait','개수':'count','사이트':'site','원점':'origin','위젯':'widget',
    '북쪽':'north','시계':'clock','방향':'direction','속':'inside','목록':'list','키움':'enlarge','날개':'wing','스냅':'snap','팔':'arm','좌표':'coords','오각형':'pentagon','탐색':'search','주기':'give','맞물림':'interlock',
    '나눔선':'split line','따르기':'follow','순서':'order','대지면적':'site area','닫혀':'closed','정상':'normal','치우친':'offset','놓이는':'placed','사용':'use','중간':'middle','스페인':'Spanish','수평':'horizontal',
    '방화띠':'fire band','펀치창':'punched window','통합창':'combined window','북향':'north-facing','떠':'floating','지하층':'basement','규칙별':'per rule','알고리즘':'algorithm','겹치지':'overlap','축':'axis',
    '넘지':'exceed','자름':'cut','저장한':'saved','이':'this','그':'that','같음':'same','방법':'method','계단실형':'stairwell type','계단형':'stair type','깊은':'deep','천연':'natural','재료':'material','팔레트':'palette',
    '장':'sheet','입히기':'apply','세로':'vertical','교차':'cross','연속':'continuous','엇갈림':'staggered','설명':'note','미정':'TBD','대기':'idle','완료':'done','진행':'progress','실패':'failed','성공':'success',
    '코어':'core','가중치':'weight','층':'F','단':'tier','칸':'bay','자리표시':'placeholder','주호':'unit','면적':'area','모서리':'corner','형':'type','중정':'courtyard','상가':'shop','개':'pcs','폭':'width','현관':'entrance',
    '지붕':'roof','발코니':'balcony','세대':'units','대지':'site','벽':'wall','점수':'score','방':'room','이상':'≥','띠':'band','램프':'ramp','변':'edge','안':'option','없음':'none','계단':'stair','비율':'ratio','깊이':'depth',
    '공공층':'public floor','그룹':'group','점':'pts','중심선':'centerline','단면':'section','입면':'elevation','배치':'site plan','목표':'target','두':'two','전용':'exclusive','대':'cars','기단':'plinth','테마':'theme','전체':'all',
    '어린이집':'daycare','최대':'max','한':'one','길이':'length','보기':'view','외벽':'exterior wall','필수':'required','마감':'finish','바닥':'floor','수':'count','기준층':'typical floor','도서관':'library','대수':'count',
    '전':'before','창':'window','법정':'legal','부족':'short','면':'face','경사':'slope','돌출':'projection','단계':'step','광장':'plaza','모듈':'module','금지':'forbidden','층수':'floors','문':'door','종류':'type',
    '출입':'access','후보':'candidate','경로당':'senior center','차도':'roadway','기본':'default','시설':'facility','안쪽형':'inner type','수거차':'collection truck','가로':'street','구조':'structure','홀':'hall',
    '확인':'check','자동':'auto','공원':'park','끝':'end','주차':'parking','조례':'ordinance','쪽':'side','카페':'cafe','구간':'segment','라인':'line','허브':'hub','계산':'calc','내보내기':'export',
    '거리':'distance','차로':'lane','대비':'vs','개념도':'diagram','현관형':'entrance type','이동':'move','바깥':'outer','동선':'circulation','로비':'lobby','배관':'piping','넘는':'over','슬레이트':'slate',
    '미리보기':'preview','기본값':'default','경계벽':'party wall','높이':'height','통로':'passage','임대':'rental','색':'color','않음':'not','커뮤니티룸':'community room','타입':'type','테라스':'terrace','틈':'gap',
    '부적절':'unsuitable','일조':'sunlight','골격':'frame','외피':'envelope','가구':'furniture','모든':'all','고정':'pinned','기계실':'machine room','사선':'diagonal','카드':'card','포함':'incl.','과정':'process',
    '독서실':'study room','주거층':'residential floors','슬래브':'slab','용적률':'FAR','자리':'slot','몸통':'body','부속':'ancillary','헬스장':'gym','자전거':'bicycle','로지아':'loggia','겹':'ply','곳':'places',
    '층고':'floor height','필요':'needed','학원':'academy','의원':'clinic','최소':'min','맞통풍':'cross-ventilation','이하':'≤','대칭':'symmetric','근린생활':'neighborhood retail','번':'no.','격자':'grid','못':'cannot',
    '출입구':'entrance','직선':'straight','보조계단형':'aux-stair type','춘천':'Chuncheon','상태':'state','종':'kinds','또는':'or','아님':'not','칸막이':'partitions','제':'art.','안쪽':'inner','외곽':'perimeter',
    '매스':'mass','옆':'side','상한':'upper limit','평면':'plan','장애인':'accessible','누르면':'click =','뷰':'view','좁은':'narrow','가져오기':'import','거실':'living room','앞':'front','주민':'residents',
    '그리기':'draw','모드':'mode','꺾임':'bent','다시':'again','대칭형':'symmetric type','허용':'allowed','합계':'total','가장':'most','연장형':'extended type','예시':'example','노대':'balcony','내력':'bearing',
    '공용':'common','코너':'corner','범위':'range','큰':'large','받침':'support','하나':'one','레벨':'level','기준':'basis','지금':'now','최장':'longest','들임':'setback','창호':'window','보행':'pedestrian',
    '천장고':'ceiling height','마주':'facing','가까운':'nearest','동쪽':'east','재기':'measure','고리':'loop','중정선':'court line','연면적':'GFA','기둥':'column','돌기':'pass','옆형':'side type','블록':'block',
    '건물':'building','스튜디오':'studio','양쪽':'both sides','산입':'counted','천장':'ceiling','이미지':'image','전이보':'transfer beam','자투리':'leftover','단열':'insulation','최적화':'optimize','침실':'bedroom',
    '낮춤':'lower','높임':'raise','모두':'all','편집용':'editable','해치':'hatch','지침':'guideline','표':'table','상업':'commercial','맞은편':'opposite','카탈로그':'catalog','전기차':'EV','충전':'charging',
    '확장형':'expanded','섞임':'mixing','편차':'deviation','분할':'split','예각':'acute','위치':'position','아래':'below','도면':'drawing','추가':'add','다이어그램':'diagram','오크':'oak','낙엽송':'larch','적벽돌':'red brick',
    '규칙':'rules','전환':'toggle','채움':'fill','창틀':'frame','명령':'command','조각':'piece','밀기':'push','손실':'loss','선호':'preference','사이':'between','접힘':'folded','강조':'highlight','위층':'upper floors',
    '불가':'not allowed','보이드':'void','가능':'possible','적정':'adequate','감점':'penalty','피난':'egress','포럼':'forum','오프셋':'offset','차량':'vehicle','하한':'lower limit','가로면':'street face','합':'sum',
    '경계':'boundary','목재':'timber','꼭짓점':'vertex','동':'block','사용자':'user','결정':'decision','실측':'measured','층별':'per floor','앞면':'front face','경사지붕':'pitched roof','경간':'span','도로':'road',
    '지반':'ground','내부':'interior','적용':'apply','지상':'above ground','성립':'feasibility','통과':'pass','밖':'outside','공공':'public','지하주차장':'underground parking','실버':'silver','미장':'plaster',
    '파라메트릭':'parametric','측정':'measure','속도':'speed','다른':'other','있음':'yes','링':'ring','매몰':'buried','면적표':'area table','높은':'high','세대수':'units','보':'beam','쓰레기':'waste','넘음':'exceeds',
    '아케이드':'arcade','정상층':'top floor','바닥면적':'floor area','미만':'<','점선':'dashed','주방':'kitchen','비내력':'non-bearing','토심':'soil depth','예산':'budget','톱니':'sawtooth','품질':'quality',
    '미달':'below','매입':'recessed','데크':'deck','짧은':'short','전이':'transfer','파사드':'facade','채우기':'fill','글자':'text','녹지':'green','선':'line','법규':'code','남향':'south-facing','저층':'low-rise',
    '조닝':'zoning','윤곽':'outline','올림':'round up','반올림':'round','주거':'residential','난간':'railing','지하':'basement','실행':'run','검사':'check','측면':'side','평균':'avg','미니맵':'minimap',
    '모놀리스':'monolith','용도':'use','비움':'clearance','유효':'effective','건너뛰기':'skip','파라미터':'parameter','홀형':'hall type','끌기':'drag','번째':'th','표시':'show','서비스':'service','같은':'same',
    '빈틈없이':'without gaps','주호당':'per unit','까지':'up to','테두리':'border','주변':'context','기울기':'slope','배치도':'site plan','복도':'corridor','부부욕실':'master bath','부속실':'ancillary room',
    '배정':'assign','배수':'drainage','정차':'stop','후진':'reverse','안방':'master bedroom','알파룸':'alpha room','욕실':'bathroom','재계산':'recalc','총':'total','저장함':'saves','생활':'living','강원':'Gangwon',
    '전층':'all floors','회전':'rotate','반경':'radius','단위':'unit','겹침':'overlap','주인':'owner','좋음':'better','공용면적':'common area','옹벽':'retaining wall','최소화':'minimize','내화':'fireproof',
    '화장실':'toilet','외':'+','단독':'single','순환':'circulation','법':'law','선큰':'sunken','매트':'mat','유리':'glass','필로티':'piloti','정지':'stop','상단':'top','하단':'bottom','뒤':'back','베이':'bay',
    '어림':'estimate','현재':'current','손':'manual','직교':'ortho','리빌':'reveal','패턴':'pattern','다리':'leg','편집':'edit','이격':'setback','단일':'single','시작':'start','레퍼런스':'reference','엔진':'engine',
    '값':'value','보이는선':'visible line','수직':'vertical','상부':'upper','샤프트':'shaft','의무':'mandatory','열기':'open','천창':'skylight','파일':'file','피난구':'exit','반대편':'opposite side','출처':'source',
    '약':'approx.','놓기':'place','맥락':'context','개구부':'openings','배경':'background','분석':'analysis','검토':'review','공':'pub','일괄':'batch','위반':'violation','클릭':'click','계단실':'stairwell',
    '플라이트':'flight','프레임':'frame','표현':'display','나눔':'split','스텝':'step','상세':'detail','이중':'double','경사로':'ramp','공공뷰':'public view','정방형':'square','전문가':'expert','누르기':'click',
    '반반':'half-half','원인':'cause','다용도실':'utility room','고르기':'pick','드레스룸':'dressing room','곡선':'curved','입구':'entrance','이내':'within','로그':'log','마지막':'last','사람':'people','입력':'input',
    '맞춤':'fit','미서기':'sliding','법정표':'legal table','상가폭':'shop width','속성':'props','바뀜':'changes','내밂':'projection','축거':'wheelbase','순환로':'loop road','분리수거':'recycling','방문객':'visitors',
    '만큼':'as much as','따로':'separately','지붕층':'roof floor','여닫이':'casement','여유':'margin','생성':'generate','패널':'panel','낙차':'drop','근생':'retail','열린':'open','자동차':'car','작은도서관':'small library',
    '전면창':'full window','전역':'global','주호비':'unit mix','통째':'whole','유효높이':'clear height','창문':'window','첫':'first','진입':'entry','최고':'max','직접':'direct','지지':'support','비용':'cost',
    '바로':'directly','예전':'old','찾기':'search','예':'e.g.','보행거리':'walking distance','출구':'exit','화면':'screen','시스템':'system','평행':'parallel','대지경계':'site boundary','차':'car','문짝':'door leaf',
    '흙':'soil','넣기':'insert','복사':'copy','시행규칙':'enforcement rule','내력벽':'bearing wall','선택':'selection','바깥면':'outer face','오리엘':'oriel','일부':'part','항상':'always','섬':'island','켜기':'on',
    '먼저':'first','콘타':'contour','둘레':'perimeter','건폐율':'BCR','경고':'warning','처방':'remedy','점검':'inspect','고급':'advanced','빠른':'fast','외부':'exterior','정밀':'precise','교수님':'professor',
    '구조선':'structure line','내력선':'bearing line','쐐기':'wedge','지움':'removed','그리드':'grid','근거':'basis','남는':'remaining','모자란':'missing','낮은':'low','이어짐':'continues','내단열':'inner insulation',
    '내벽':'inner wall','노랑':'yellow','담금질':'annealing','이격선':'setback line','방위':'orientation','축척':'scale','스킵':'skip','창고':'storage','동시':'simultaneous','만족':'satisfied','두껍게':'thick',
    '둔각':'obtuse','초기화':'reset','만들기':'make','옵션':'options','호':'unit','두께':'thickness','짧음':'short','환기창':'vent window','투라인':'two-line','노출':'exposed','조적':'masonry','연장':'extend',
    '볼록':'convex','물러남':'setback','분류':'class','확정':'final','숨은선':'hidden line','단면선':'section line','기계':'machine','주차장':'parking','층수별':'per floor count','구역':'zone',
    '작게':'smaller','크게':'larger','남':'south','북':'north','서':'west','향':'facing','개방':'open','사생활':'privacy','일반':'general','전부':'all','지킬':'keep','것':'items','켜짐':'on','꺼짐':'off',
    '안함':'off','함':'on','고름':'chosen','고른':'chosen','다음':'next','이전':'previous','새':'new','이름':'name','날짜':'date','삭제':'delete','덮어쓰기':'overwrite','불러오기':'load','내려받기':'download',
    '중':'of','후':'after','상':'top','하':'bottom','좌':'left','우':'right','가운데':'center','오른쪽':'right','왼쪽':'left','위':'above','밑':'under','바깥쪽':'outside','앞마당':'forecourt'
  };
  const PARTICLES = ['으로부터','에서는','에서도','으로는','으로도','까지의','끼리','에도','에서','으로','부터','까지','에는','이다','이고','하고','하는','한다','된','되는','되면','되어','하면','해서','이며','에게','처럼','보다','마다','만큼','들의','들','을','를','이','가','은','는','의','에','로','과','와','도','만','고','며','면','함'];
  const HANGUL = /[가-힣]/;
  let WORD_KEYS = null;
  function wordOf(tok) {
    if (Object.prototype.hasOwnProperty.call(WORD, tok)) return WORD[tok];
    for (let i = 0; i < PARTICLES.length; i++) {
      const p = PARTICLES[i];
      if (tok.length > p.length && tok.slice(-p.length) === p) {
        const st = tok.slice(0, -p.length);
        if (Object.prototype.hasOwnProperty.call(WORD, st)) return WORD[st];
      }
    }
    return null;
  }
  let KO2EN = null;
  function exactMap() {
    if (KO2EN) return KO2EN;
    KO2EN = Object.create(null);
    Object.keys(DICT).forEach(function (k) { const e = DICT[k]; if (e.ko && e.en && !(e.ko in KO2EN)) KO2EN[e.ko] = e.en; });
    Object.keys(PHRASE).forEach(function (k) { KO2EN[k] = PHRASE[k]; });
    return KO2EN;
  }
  /* 화면 글 한 덩어리 번역: 통째 일치 → 낱말 사전 (한글 덩어리마다, 조사 떼기). 모르는 낱말은 그대로 둠 (한글이 남음 = 시험에서 셈) */
  function translateText(s, lang) {
    const l = lang || currentLang;
    if (l !== 'en' || s == null) return s;
    const str = String(s);
    if (!HANGUL.test(str)) return str;
    const m = exactMap(), tr = str.trim();
    if (m[tr] != null) return str.replace(tr, m[tr]);
    return str.replace(/기준 (\d+F)/g, 'Typ $1').replace(/([\dA-Z㎡])형/g, '$1-type').replace(/(\d)\s?(세대|대|개|곳|층|칸|점|단|겹|종|번|호)(?![가-힣])/g, function (_, d, u) {
      const U = { '세대': ' units', '대': ' cars', '개': ' pcs', '곳': ' places', '층': 'F', '칸': ' bays', '점': ' pts', '단': ' tier', '겹': '-ply', '종': ' kinds', '번': '', '호': '' };
      return d + U[u];
    }).replace(/[가-힣]+/g, function (tok) { const w = wordOf(tok); return w == null ? tok : w; });
  }
  function hasHangul(s) { return HANGUL.test(String(s || '')); }

  let currentLang = 'ko';

  function detectLang() {
    try {
      if (typeof window !== 'undefined' && window.location && window.location.search) {
        const p = new URLSearchParams(window.location.search).get('lang');
        if (p === 'en' || p === 'ko') {
          currentLang = p;
          return currentLang;
        }
      }
      if (typeof localStorage !== 'undefined') {
        const s = localStorage.getItem(STORAGE_KEY);
        if (s === 'en' || s === 'ko') {
          currentLang = s;
          return currentLang;
        }
      }
    } catch (e) {}
    return currentLang;
  }

  function getLang() {
    return currentLang;
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'ko';
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, currentLang);
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = currentLang;
      }
    } catch (e) {}
    return currentLang;
  }

  function toggleLang() {
    return setLang(currentLang === 'ko' ? 'en' : 'ko');
  }

  function t(key, lang) {
    const l = lang || currentLang;
    const entry = DICT[key];
    if (!entry) return key;
    return entry[l] != null ? entry[l] : (entry.ko || key);
  }

  function tr(obj, lang) {
    const l = lang || currentLang;
    if (obj == null) return '';
    if (typeof obj === 'string') return obj;
    return obj[l] != null ? obj[l] : (obj.ko || obj.en || '');
  }

  detectLang();

  return Object.freeze({
    DICT: DICT,
    detectLang: detectLang,
    getLang: getLang,
    setLang: setLang,
    toggleLang: toggleLang,
    t: t,
    tr: tr,
    PHRASE: PHRASE,
    WORD: WORD,
    translateText: translateText,
    hasHangul: hasHangul
  });
});
