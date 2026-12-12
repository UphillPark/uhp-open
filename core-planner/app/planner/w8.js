/* ---------- W8 (D-557) 정규 3D 씬 · 단면 · 3D 렌더 코어 · 내보내기 데이터 (SPEC-REV3 §W8-1–§W8-5 · §AUDIT #2 · #7)
   이 파일에는 DOM 참조가 없다 (build.sh가 script[data-src]로 넣어 Web Worker에도 실리므로, D-556 ⑦). 화면 · 버튼은 core-planner.html 본문 'D-557 W8' 묶음.
   원칙 (D-556 · D-557):
   - 모든 3D 개체 = 4종 정규 원형 (Prism · SlopedPrism · WallWithOpenings → 상자로 풂 · BlockInstance)으로만 만든다. 3D Boolean 없음.
     각 원형은 닫힌 삼각형 메쉬로 바뀌고 (W8.mesh), 3D 뷰 · 단면 · 입면 투영 · .3dm은 모두 이 같은 메쉬를 쓴다 → 어디를 봐도 1:1.
   - 경사면은 삼각형으로 나눠 면마다 평면 (D-557 ③). 대지 콘타 = 200mm 반올림 계단 (z_k + 100 기준, ±100mm, D-557 ②),
     등고 영역 = W4와 같은 glAt · w4ClipLv (D-557 ①). 외벽 겹은 평면 wallGraph의 겹 (WALL_DEF)을 그대로 씀 (평면 = 3D, D-557 ④).
   - 이 파일의 함수는 위젯 전역 (G · UNITS · doc · s9eNow · s9bNow · roofPlanNow · facadeSubModGen · pubPlanNow · balcNow …)을 부를 때 읽는다. */
var W8=(function(){
'use strict';
const S={build:0,color:0,ms:0,last:null};   /* 시험용: 기하 재구축 · 색 갱신 횟수 */
/* ---------- 레이어 (모델링용 · 렌더링용 · Make2D용) ---------- */
const LY={
  site_bnd:   {mod:'00_Site::Boundary',ren:'M09_Site_Earth_Paving::Walls',pen:'P04_Elev_Fine',rgb:[120,124,128]},
  terrain:    {mod:'00_Site::Terrain_GL',ren:'M09_Site_Earth_Paving::Walls',pen:'P05_Earth_Poche',rgb:[150,128,96],ground:1},
  soil:       {mod:'00_Site::Terrain_GL',ren:'M09_Site_Earth_Paving::Walls',pen:'P05_Earth_Poche',rgb:[120,104,80],ground:1},
  paving:     {mod:'00_Site::Paving_Deck',ren:'M09_Site_Earth_Paving::Walls',pen:'P04_Elev_Fine',rgb:[176,170,160]},
  context:    {mod:'00_Site::Context_Buildings',ren:'M09_Site_Earth_Paving::Walls',pen:'P04_Elev_Fine',rgb:[196,198,200],ctx:1},
  land_tree:  {mod:'00_Site::Landscape_Trees',ren:'M09_Site_Earth_Paving::Walls',pen:'P04_Elev_Fine',rgb:[86,128,72]},   /* D-734 조경 (land.js) */
  land_leaf:  {mod:'00_Site::Landscape_Leaves',ren:'M09_Site_Earth_Paving::Walls',pen:'P04_Elev_Fine',rgb:[118,156,92]},
  land_bloom: {mod:'00_Site::Landscape_Leaves_Blossom',ren:'M09_Site_Earth_Paving::Walls',pen:'P04_Elev_Fine',rgb:[232,178,196]},
  land_lamp:  {mod:'00_Site::Landscape_Lamps',ren:'M09_Site_Earth_Paving::Walls',pen:'P04_Elev_Fine',rgb:[70,74,80]},
  found:      {mod:'01_Structure::Foundation',ren:'M01_Concrete_Exposed::Walls',pen:'P01_Cut_Heavy',rgb:[168,168,164],str:1},
  lean:       {mod:'01_Structure::Foundation',ren:'M01_Concrete_Exposed::Walls',pen:'P02_Cut_Medium',rgb:[150,150,146],str:1},
  gravel:     {mod:'01_Structure::Foundation',ren:'M09_Site_Earth_Paving::Walls',pen:'P05_Earth_Poche',rgb:[132,124,110]},
  col:        {mod:'01_Structure::Columns',ren:'M01_Concrete_Exposed::Walls',pen:'P01_Cut_Heavy',rgb:[178,178,174],str:1},
  beam:       {mod:'01_Structure::Beams',ren:'M01_Concrete_Exposed::Walls',pen:'P01_Cut_Heavy',rgb:[178,178,174],str:1},
  slab:       {mod:'01_Structure::Slabs',ren:'M01_Concrete_Exposed::Walls',pen:'P01_Cut_Heavy',rgb:[190,190,186],str:1},
  rc:         {mod:'01_Structure::RC_Walls',ren:'M01_Concrete_Exposed::Walls',pen:'P01_Cut_Heavy',rgb:[170,170,166],str:1},
  insul:      {mod:'02_Envelope::Insulation',ren:'M01_Concrete_Exposed::Walls',pen:'P02_Cut_Medium',rgb:[232,214,120]},
  fin_wall:   {mod:'02_Envelope::Finish_Wall',ren:'M01_Concrete_Exposed::Walls',pen:'P02_Cut_Medium',rgb:[200,196,188],theme:'wall'},
  fin_roof:   {mod:'02_Envelope::Finish_Roof',ren:'M01_Concrete_Exposed::Roof',pen:'P02_Cut_Medium',rgb:[90,94,98],theme:'roof'},
  part:       {mod:'03_Interior::Partition_Walls',ren:'M01_Concrete_Exposed::Walls',pen:'P02_Cut_Medium',rgb:[214,212,206]},
  rail:       {mod:'03_Interior::Railings',ren:'M06_Metal_Frame_Baffle::Walls',pen:'P03_Elev_Near',rgb:[110,116,122]},
  ffin:       {mod:'03_Interior::Floor_Finish',ren:'M05_Wood_Oak_Larch::Walls',pen:'P02_Cut_Medium',rgb:[196,170,130]},
  cfin:       {mod:'03_Interior::Ceiling_Finish',ren:'M01_Concrete_Exposed::Walls',pen:'P02_Cut_Medium',rgb:[236,236,232]},
  frame:      {mod:'04_Openings::Frames',ren:'M06_Metal_Frame_Baffle::Blocks',pen:'P02_Cut_Medium',rgb:[70,74,78]},
  glass:      {mod:'04_Openings::Glass',ren:'M07_Glass_Clear::Blocks',pen:'P04_Elev_Fine',rgb:[150,190,215],glass:1},
  door:       {mod:'04_Openings::Doors',ren:'M06_Metal_Frame_Baffle::Blocks',pen:'P02_Cut_Medium',rgb:[120,96,70]},
  stair:      {mod:'05_Circulation::Stairs',ren:'M01_Concrete_Exposed::Blocks',pen:'P03_Elev_Near',rgb:[184,184,180]},
  ramp:       {mod:'05_Circulation::Ramps',ren:'M01_Concrete_Exposed::Walls',pen:'P03_Elev_Near',rgb:[160,160,156],str:1},
  ev:         {mod:'05_Circulation::EV',ren:'M06_Metal_Frame_Baffle::Blocks',pen:'P03_Elev_Near',rgb:[120,124,130]}
};
/* 테마 (S11B_CAT · w7Finish)의 재료 → 렌더링용 레이어 (D-556 ①) */
/* D-624 (mine 2026-12-09): 재료 = 층이 정함. 테마 T1–T4 = 주거층 점토 패널 · 슬레이트 섞기 (주 재료만 여기), 개체마다 o.mat (S11B_CAT.mats 키)이 있으면 그것을 씀 */
const TH_MAT={T1:RES.NAME.of('SLATE','rnd'),T2:RES.NAME.of('CLAY','rnd'),T3:RES.NAME.of('SLATE','rnd'),T4:RES.NAME.of('CLAY','rnd'),P1:RES.NAME.of('BRICK','rnd'),P2:RES.NAME.of('BRICK','rnd'),P3:RES.NAME.of('BRICK','rnd')};   /* W15-E0 (D-693): 재료 이름 = RES.NAME */
const TH_NAME={T1:'T1_Slate',T2:'T2_Clay',T3:'T3_Band_H',T4:'T4_Band_V',P1:'P1',P2:'P2',P3:'P3'};
const MAT_NAME=RES.NAME.col('w8');
const MATS=()=>(typeof S11B_CAT!=='undefined'&&S11B_CAT.mats)||{};
/* 개체 → 재료 키: o.mat 먼저, 경사지붕 마감 = 징크, 창틀 = 목재 (공공층 'P' = 어두운 강철), 테마 마감 = 그 테마 주 재료 */
function matOf(o){if(!o)return null;if(o.mat)return o.mat;if(o.lay==='fin_roof'&&o.roof==='pitched')return 'ZINC';if(o.lay==='frame')return o.theme==='P'?'STEEL':'WOOD';
  if(o.lay==='fin_wall'&&o.theme==='P')return 'BRICK';if((o.lay==='fin_wall'||o.lay==='fin_roof')&&o.theme&&typeof S11B_CAT!=='undefined'){const t=S11B_CAT.themes.find(x=>x.id===o.theme);if(t&&t.mix)return t.mix.a}return null}
function resMat(th,f,lastF,a,bx){if(lastF)return 'SSL';let along=0;try{const P=bx.poly,c={x:P.reduce((s,p)=>s+p.x,0)/P.length,y:P.reduce((s,p)=>s+p.y,0)/P.length};along=Math.hypot(c.x-a.x,c.y-a.y)}catch(e){}
  try{return facMatKey({lv:'BODY',th,f,along})}catch(e){return null}}
function pubBandZ(Q){const L=(typeof S11B_CAT!=='undefined'&&S11B_CAT.levels&&S11B_CAT.levels.PL)||{};let g=0;try{const c={x:Q.reduce((s,p)=>s+p.x,0)/Q.length,y:Q.reduce((s,p)=>s+p.y,0)/Q.length};g=glAt(c)}catch(e){}return g+(L.band||750)}
function pubShop(PO,Q){const c={x:Q.reduce((s,p)=>s+p.x,0)/Q.length,y:Q.reduce((s,p)=>s+p.y,0)/Q.length},sd=(p,a,b)=>{const ab={x:b.x-a.x,y:b.y-a.y},L2=ab.x*ab.x+ab.y*ab.y||1,t=Math.max(0,Math.min(1,((p.x-a.x)*ab.x+(p.y-a.y)*ab.y)/L2));return Math.hypot(a.x+ab.x*t-p.x,a.y+ab.y*t-p.y)};
  return (PO.rooms||[]).some(r=>r.kind==='shop'&&r.P&&r.P.some((p,i)=>sd(c,p,r.P[(i+1)%r.P.length])<450))&&!(PO.rooms||[]).some(r=>r.kind==='shop'&&r.P&&r.P.length>2&&inPoly(c,r.P))}
/* 마감 · 두께 (SPEC §W8-4 · §W8-5, D-556 ③) */
/* 지붕 어셈블리 겹 (neon/out/roof-cat.json roofAssembly, SPEC §REF C-3 · 1차 뒤 사용자 결정 2026-12-08) — 아래 → 위 [레이어, 두께, 이름]. 경사지붕 겹 두께는 수직 (z) 두께로 씀 (합 450 = W6 roofPlanNow의 높이 계산과 같게, ai-draft) */
const ROOF_ASM=RES.ASM.roof;   /* W15-E0 (D-693): 지붕 겹 = RES.ASM.roof 한 곳 (값 그대로 옮김) */
const DIM={resFin:110,pubFin:50,resSlab:210,pubSlab:300,bSlab:300,resCeil:150,pubCeilT:50,mat:800,toe:300,ret:400,pit:1500,pitWall:300,pitBot:500,coreW:250,colW:600,
  contour:200,rail:1200,railT:50,roofTer:550,roofPit:450,gable:200,soil:900,lean:100,gravel:200,curb:300,rampT:300,door:2100,head:2200,sill:900,shaft:100};
/* W-C2 (D-689 G2): 등급 = 레이어에서 (ENV 외피 · 단열 · 보이는 얇은 것 / STR 구조 / INT 내부), 그룹 밖 = 대지 · 맥락 (G6) */
const GRP_GRADE=RES.GRADE;   /* W15-E0 (D-693 · DB2): 등급 열 = RES (ASM 등급과 같은 표) */
const GRP_SITE={site_bnd:1,terrain:1,soil:1,paving:1,context:1,land_tree:1,land_leaf:1,land_bloom:1,land_lamp:1};
/* ---------- 2D 도우미 ---------- */
const V2=(x,y)=>({x,y}),sb=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),ad=(a,b)=>({x:a.x+b.x,y:a.y+b.y}),ml=(a,k)=>({x:a.x*k,y:a.y*k}),cr=(a,b)=>a.x*b.y-a.y*b.x,dt=(a,b)=>a.x*b.x+a.y*b.y,ln=a=>Math.hypot(a.x,a.y);
const area=P=>{let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a.x*b.y-b.x*a.y}return s/2};
function clean(P){if(!P)return null;const Q=[];P.forEach(p=>{const q={x:+p.x,y:+p.y};if(!Q.length||ln(sb(q,Q[Q.length-1]))>0.5)Q.push(q)});while(Q.length>2&&ln(sb(Q[0],Q[Q.length-1]))<=0.5)Q.pop();
  for(let k=0;k<3;k++)for(let i=0;i<Q.length&&Q.length>3;i++){const a=Q[(i-1+Q.length)%Q.length],b=Q[i],c=Q[(i+1)%Q.length];if(Math.abs(cr(sb(b,a),sb(c,b)))<0.5*ln(sb(c,a))){Q.splice(i,1);i--}}
  return Q.length>=3&&Math.abs(area(Q))>1?Q:null}
const ccw=P=>area(P)<0?P.slice().reverse():P,cw=P=>area(P)>0?P.slice().reverse():P;
/* 볼록 다각형 C로 자르기 (Sutherland–Hodgman) — 대지 (볼록)로 지하 외곽을 자를 때 */
function clipConvex(P,C){if(!P||!C)return P;C=ccw(C);let out=P.slice();for(let i=0;i<C.length&&out.length;i++){const a=C[i],b=C[(i+1)%C.length],e=sb(b,a),inn=p=>cr(e,sb(p,a))>=-1e-6,inp=out;out=[];
    for(let j=0;j<inp.length;j++){const p=inp[j],q=inp[(j+1)%inp.length],ip=inn(p),iq=inn(q);if(ip)out.push(p);if(ip!==iq){const d=sb(q,p),t=cr(e,sb(a,p))/cr(e,d);out.push(ad(p,ml(d,t)))}}}return clean(out)}
const isConvex=P=>{let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],c=P[(i+2)%P.length],z=cr(sb(b,a),sb(c,b));if(Math.abs(z)<1e-6)continue;if(!s)s=Math.sign(z);else if(Math.sign(z)!==s)return false}return true};
/* ---------- 삼각분할: 귀 자르기 + 구멍 다리 (Eberly). 입력 바깥 CCW, 구멍 CW로 맞춤. 돌려줌 = 꼭짓점 목록 V (2D) · 삼각형 T (V 번호) ---------- */
function triangulate(outer,holes){let R=ccw(clean(outer)||[]);if(R.length<3)return {V:[],T:[]};
  const H=(holes||[]).map(h=>clean(h)).filter(Boolean).map(cw).sort((a,b)=>Math.max(...b.map(p=>p.x))-Math.max(...a.map(p=>p.x)));
  let V=R.map(p=>({x:p.x,y:p.y}));let idx=V.map((_,i)=>i);
  H.forEach(h=>{const base=V.length;h.forEach(p=>V.push({x:p.x,y:p.y}));let mi=0;h.forEach((p,i)=>{if(p.x>h[mi].x)mi=i});const M=V[base+mi];
    /* M에서 +x 광선과 고리 변의 가장 가까운 교차 → 보이는 꼭짓점 */
    let best=null,bx=Infinity,bj=-1;for(let j=0;j<idx.length;j++){const a=V[idx[j]],b=V[idx[(j+1)%idx.length]];if((a.y>M.y)===(b.y>M.y)&&!(Math.abs(a.y-M.y)<1e-9&&Math.abs(b.y-M.y)<1e-9))continue;if(Math.abs(b.y-a.y)<1e-12)continue;
      const x=a.x+(M.y-a.y)*(b.x-a.x)/(b.y-a.y);if(x>=M.x-1e-9&&x<bx){bx=x;bj=j;best=a.x>b.x?j:(j+1)%idx.length}}
    if(bj<0){best=0;let bd=Infinity;idx.forEach((k,j)=>{const d=ln(sb(V[k],M));if(d<bd){bd=d;best=j}})}
    else{const P={x:bx,y:M.y},cand=best;let pk=cand,ang=Infinity;const Pc=V[idx[cand]];
      idx.forEach((k,j)=>{const q=V[k];if(k===idx[cand])return;if(ptInTri(q,M,P,Pc)){const d=sb(q,M),a=Math.abs(Math.atan2(d.y,d.x));if(a<ang-1e-12||(Math.abs(a-ang)<1e-12&&ln(d)<ln(sb(V[idx[pk]],M)))){ang=a;pk=j}}});best=pk}
    const hi=h.map((_,i)=>base+(mi+i)%h.length);const ins=[...hi,base+mi,idx[best]];idx=[...idx.slice(0,best+1),...ins,...idx.slice(best+1)]});
  const T=[];let guard=0;const n0=idx.length;
  while(idx.length>3&&guard++<n0*n0+50){let cut=false;for(let i=0;i<idx.length;i++){const ia=idx[(i-1+idx.length)%idx.length],ib=idx[i],ic=idx[(i+1)%idx.length],a=V[ia],b=V[ib],c=V[ic];
      if(cr(sb(b,a),sb(c,b))<=1e-9)continue;let ok=true;for(let j=0;j<idx.length&&ok;j++){const k=idx[j];if(k===ia||k===ib||k===ic)continue;const p=V[k];if((p.x===a.x&&p.y===a.y)||(p.x===b.x&&p.y===b.y)||(p.x===c.x&&p.y===c.y))continue;if(ptInTri(p,a,b,c))ok=false}
      if(ok){T.push(ia,ib,ic);idx.splice(i,1);cut=true;break}}
    if(!cut){/* 퇴화: 가장 덜 오목한 곳을 자름 (면적 0 조각) */let bi=0,bz=-Infinity;for(let i=0;i<idx.length;i++){const a=V[idx[(i-1+idx.length)%idx.length]],b=V[idx[i]],c=V[idx[(i+1)%idx.length]],z=cr(sb(b,a),sb(c,b));if(z>bz){bz=z;bi=i}}
      T.push(idx[(bi-1+idx.length)%idx.length],idx[bi],idx[(bi+1)%idx.length]);idx.splice(bi,1)}}
  if(idx.length===3)T.push(idx[0],idx[1],idx[2]);
  return {V,T,rings:[R.length,...H.map(h=>h.length)],R,H}}
function ptInTri(p,a,b,c){const d1=cr(sb(b,a),sb(p,a)),d2=cr(sb(c,b),sb(p,b)),d3=cr(sb(a,c),sb(p,c));return d1>=-1e-9&&d2>=-1e-9&&d3>=-1e-9}
/* ---------- 원형 → 닫힌 메쉬 {v:[x,y,z…], t:[i,j,k…]} ---------- */
/* Prism · SlopedPrism 공통: 바닥 z0(p) · 윗면 z1(p) (상수 또는 꼭짓점 함수). 옆면은 고리 변마다 사각형 두 삼각형 */
function solidMesh(outer,holes,z0,z1){const tr=triangulate(outer,holes);if(!tr.T.length)return null;const n=tr.V.length,v=[],t=[];const Z0=typeof z0==='function'?z0:()=>z0,Z1=typeof z1==='function'?z1:()=>z1;
  tr.V.forEach(p=>v.push(p.x,p.y,Z0(p)));tr.V.forEach(p=>v.push(p.x,p.y,Z1(p)));
  for(let i=0;i<tr.T.length;i+=3){const a=tr.T[i],b=tr.T[i+1],c=tr.T[i+2];t.push(a,c,b);t.push(n+a,n+b,n+c)}
  /* 고리: 꼭짓점 V 순서 = 바깥 R (CCW) 다음 구멍들 (CW) */
  let off=0;tr.rings.forEach(m=>{for(let i=0;i<m;i++){const a=off+i,b=off+(i+1)%m;t.push(a,b,n+b,a,n+b,n+a)}off+=m});
  return {v,t}}
const box=(a,b,lo,hi,z0,z1)=>{const d=sb(b,a),L=ln(d);if(L<1||hi-lo<1||z1-z0<1)return null;const u=ml(d,1/L),nn=V2(-u.y,u.x);return [ad(a,ml(nn,lo)),ad(b,ml(nn,lo)),ad(b,ml(nn,hi)),ad(a,ml(nn,hi))]};
/* WallWithOpenings: 벽 선 a→b, 두께 [lo, hi] (법선 왼쪽), z0–z1, 개구부 [{u0,u1,sill,head}] (u = a에서 거리, sill · head = z0 기준) → 벽기둥 · 스팬드럴 · 인방 상자 */
function wallBoxes(a,b,lo,hi,z0,z1,ops){const L=ln(sb(b,a)),u=ml(sb(b,a),1/L),P=x=>ad(a,ml(u,x)),out=[];const O=(ops||[]).map(o=>({u0:Math.max(0,o.u0),u1:Math.min(L,o.u1),s:Math.max(0,o.sill||0),h:Math.min(z1-z0,o.head==null?z1-z0:o.head)})).filter(o=>o.u1-o.u0>5).sort((p,q)=>p.u0-q.u0);
  let x=0;O.forEach(o=>{if(o.u0>x+1)out.push([P(x),P(o.u0),z0,z1]);if(o.s>1)out.push([P(o.u0),P(o.u1),z0,z0+o.s]);if(o.h<z1-z0-1)out.push([P(o.u0),P(o.u1),z0+o.h,z1]);x=Math.max(x,o.u1)});
  if(L>x+1)out.push([P(x),P(L),z0,z1]);return out.map(([p,q,za,zb])=>({poly:box(p,q,lo,hi,za,zb),z0:za,z1:zb})).filter(o=>o.poly)}
/* 링 띠 조각: 변 경계 + 뺄 s 구간 [a, b] (전체 깊이) → clipBevels(cell(s0, s1, 0, d)) */
function bandCells(ex,d){const br=new Set([0,G.len,...G.segs.map(g=>g.s0)]);ex.forEach(([a,b])=>{br.add(Math.max(0,a));br.add(Math.min(G.len,b))});const B=[...br].sort((a,b)=>a-b),out=[];
  for(let i=0;i<B.length-1;i++){const a=B[i],b=B[i+1];if(b-a<5)continue;const m=(a+b)/2;if(ex.some(([x,y])=>m>x&&m<y))continue;const c=clipBevels(cell(a,b,0,d));if(c&&c.length>=3)out.push(c.map(toP))}return out}
/* P − 볼록 H (반평면 조각: 조각 i = P ∩ 바깥(e_i) ∩ 안(e_1..e_{i−1})), 서로 겹치지 않고 합 = P − H → 구멍 없는 닫힌 조각들 */
function diffConvex(P,Hc){Hc=ccw(Hc);const half=(Q,a,b,keepOut)=>{if(!Q)return null;const e=sb(b,a),inn=p=>keepOut?cr(e,sb(p,a))<=1e-6:cr(e,sb(p,a))>=-1e-6;let out=[];
    for(let j=0;j<Q.length;j++){const p=Q[j],q=Q[(j+1)%Q.length],ip=inn(p),iq=inn(q);if(ip)out.push(p);if(ip!==iq){const dd=sb(q,p),t=cr(e,sb(a,p))/cr(e,dd);out.push(ad(p,ml(dd,t)))}}return clean(out)};
  const res=[];let rest=clean(P);for(let i=0;i<Hc.length&&rest;i++){const a=Hc[i],b=Hc[(i+1)%Hc.length],piece=half(rest,a,b,true);if(piece)res.push(piece);rest=half(rest,a,b,false)}return res}
/* ---------- 씬 ---------- */
function mk(o){return o}
function prism(lay,P,holes,z0,z1,x){P=clean(P);if(!P||z1-z0<1)return null;return {t:'prism',lay,P,H:(holes||[]).map(clean).filter(Boolean),z0,z1,...(x||{})}}
function sloped(lay,P,holes,z0,z1,x){P=clean(P);if(!P)return null;return {t:'sloped',lay,P,H:(holes||[]).map(clean).filter(Boolean),z0,z1,...(x||{})}}
function inst(def,o,rot,z,lay,x){return {t:'block',def,o:{x:o.x,y:o.y},z,rot,lay,...(x||{})}}
const toP=a=>Array.isArray(a)?{x:a[0],y:a[1]}:{x:a.x,y:a.y};
const safe=(f,d)=>{try{return f()}catch(e){if(typeof console!=='undefined')console.error('W8',e);return d}};
/* 층 레벨 (동적, §AUDIT #2: b1Z · b2는 s9eP / w4Z에서, -4300 고정 금지) */
function levels(){const FL=floorList(doc.P),E=safe(()=>s9eNow(),null),b1=w4Z(0),b2=w4Z(-1),hasB2=!!(E&&E.needB2);
  const L=[];if(hasB2)L.push({key:'B2',f:-1,z:b2,H:b1-b2,kind:'base'});L.push({key:'B1',f:0,z:b1,H:-b1,kind:'base'});
  FL.list.forEach(f=>L.push({key:f.no+'F',f:f.no,z:f.z,H:f.H,kind:f.kind}));return {FL,E,L,low:hasB2?b2:b1,b1,b2,hasB2,top:FL.Htot}}
function sceneKey(){let a=null;try{a=typeof fthForm==='function'?fthForm():null}catch(e){}
  return JSON.stringify([doc.cl&&doc.cl.pts,doc.cores,doc.P,doc.mass||null,doc.bay||null,doc.ground||null,doc.ctx||null,a,typeof UNITS!=='undefined'&&UNITS?UNITS.units.length:0,typeof ROOMS!=='undefined'&&ROOMS?(ROOMS.done&&typeof ROOMS_K!=='undefined'&&ROOMS_K===UNITS?2:1):0,   /* W8-5 (D-609): 방 계산이 끝났는지까지 — 끝나기 전 씬 (파사드 블록 0)이 남던 것 */(doc.secLines||[]).length,(()=>{/* W8-5 (D-609): 파사드 서브-모듈 결과 (bay 수) — 처음 만들 때 facadeSubModGen이 아직 안 되면 (null) 블록 없는 씬이 남던 것 */try{const F=typeof facadeSubModGen==='function'?facadeSubModGen():null;return F?F.bays.length:-1}catch(e){return -2}})()])}
let CACHE=null;
function scene(force){if(typeof G==='undefined'||!G||!G.closed||!G.outer)return null;const k=sceneKey();if(!force&&CACHE&&CACHE.k===k&&CACHE.U===UNITS)return CACHE.S;
  const t0=Date.now(),Sc=build();S.build++;S.ms=Date.now()-t0;CACHE={k,U:UNITS,S:Sc};Sc.key=k;return Sc}
function build(){let gN=0;const O=[],W=[],LT=[],LV=levels(),FL=LV.FL,d=doc.P.d,push=o=>{if(o)O.push(o)};const warn=m=>W.push(m);
  const site=sitePoly.map(toP),outer=G.outer.map(toP),inner=G.inner.map(toP),zTop=h=>FL.list[h-1].z+FL.list[h-1].H;
  /* 지하 외곽 (D-556 ⑤ 1): basementOuter = clip(s9eOffPoly(G.outer, +400 바깥), sitePoly) */
  const off=(P,dd)=>{const Q=s9eOffPoly(P,-dd);return Q?Q.map(toP):null};
  let bOut=off(outer,DIM.ret);if(bOut&&isConvex(site))bOut=clipConvex(bOut,site)||bOut;else if(bOut)warn('대지가 볼록이 아니어서 지하 외곽을 대지로 자르지 않음');
  const zLow=LV.low;
  /* 1. 대지 · 계단형 콘타 (200mm, 반올림 z_k + 100) */
  push(prism('site_bnd',site,[],-1,0,{name:'대지 경계 (두께 1mm 판, 선 레이어용)',flat:1}));
  const glMax=Math.max(...site.map(p=>glAt(p))),glMin=Math.min(0,...site.map(p=>glAt(p))),step=doc.P.w8Contour===400?400:DIM.contour,zBase=zLow-DIM.mat-DIM.pit-DIM.pitBot-DIM.lean-DIM.gravel;
  (bOut&&isConvex(bOut)?diffConvex(site,bOut):[site]).forEach(Q=>push(prism('terrain',Q,bOut&&!isConvex(bOut)?[bOut]:[],zBase,glMin,{name:'지반 (원지반 아래)'})));
  const K=[];for(let k=Math.floor(glMin/step);k*step<glMax;k++){const z=k*step;if(z<glMin)continue;const Q=safe(()=>w4ClipLv(w4Dense(site,500),p=>glAt(p)-(z+step/2)),null);if(!Q||Math.abs(polyArea(Q))<1e5)continue;
    const P=clean(Q.map(toP));if(!P)continue;const parts=bOut&&isConvex(bOut)?diffConvex(P,bOut):[P];let any=false;parts.forEach(Q=>{const o=prism('terrain',Q,bOut&&!isConvex(bOut)?[bOut]:[],z,z+step,{name:`콘타 ${z}–${z+step}`,contour:z});if(o){any=true;push(o)}});if(any)K.push(z)}
  /* 중정: 토심 900 (지하 위) */
  const pk0=safe(()=>{const B=s9bNow();return B&&B.w2&&B.w2.pick},null),cutC=pk0&&pk0.mode==='L'&&pk0.openCourt?[pk0.openCourt.map(toP)]:[];   /* D-625: L자 램프 중정 오픈컷 (결정 3) */
  push(prism('soil',inner,cutC,(glEdges().court||0)-DIM.soil,glEdges().court||0,{name:'중정 토심 900'+(cutC.length?' (램프 오픈컷)':'')}));
  /* 2. 기초 · 지하 */
  const mat=off(outer,DIM.ret+DIM.toe);push(prism('found',mat&&isConvex(site)?clipConvex(mat,site)||mat:mat,[],zLow-DIM.mat,zLow,{name:'매트 기초 800 (외곽 턱 300)'}));
  /* 버림콘크리트 100 + 잡석다짐 200 (매트 아래, 사용자 추가 2026-12-08) */{const mp=mat&&isConvex(site)?clipConvex(mat,site)||mat:mat;if(mp){push(prism('lean',mp,[],zLow-DIM.mat-DIM.lean,zLow-DIM.mat,{name:'버림콘크리트 100 (매트 아래)'}));push(prism('gravel',mp,[],zLow-DIM.mat-DIM.lean-DIM.gravel,zLow-DIM.mat-DIM.lean,{name:'잡석다짐 200 (매트 아래)'}))}}
  if(bOut)push(prism('rc',bOut,[outer],zLow,0,{name:'지하 외곽 옹벽 400'}));
  const E=LV.E;let ramp=null;try{const B=s9bNow();ramp=B&&B.w2&&B.w2.pick}catch(e){}
  /* 지하 슬래브: B1 바닥 (B2가 있으면), 1F 아래 (지붕 슬래브 = 1F 바닥, 중정 아래는 토심 밑) */
  const RB2=E&&E.rampB2&&E.rampB2.ok?E.rampB2:null,rampHole=RB2?RB2.openB1.map(toP):null;   /* D-625: B1 바닥 구멍 = B1→B2 램프 개구부 (예전: 1F→B1 램프 도형 — 판 없는 구멍) */
  if(LV.hasB2)push(prism('slab',outer,rampHole?[rampHole]:[],LV.b1-DIM.bSlab,LV.b1,{name:'B1 바닥 슬래브'+(rampHole?' (B2 램프 개구부)':'')}));
  push(prism('slab',inner,cutC,(glEdges().court||0)-DIM.soil-DIM.bSlab,(glEdges().court||0)-DIM.soil,{name:'중정 아래 지붕 슬래브'}));
  /* 지하 기둥 (W3 중앙섬 · LN) · 기계실 방화벽 */
  if(E){const cols=[].concat(E.LN&&E.LN.cols||[],E.K&&E.K.isl&&E.K.isl.cols||[]);cols.forEach(c=>{const P=Array.isArray(c)?c.map(toP):c&&c.P?c.P.map(toP):null;if(P)push(prism('col',P,[],zLow,-DIM.bSlab,{name:'지하 기둥 600',blk:'COL-RC-600x600'}))});
    [].concat(E.mech&&E.mech.b1||[]).forEach(m=>{const P=m&&(m.P||m.poly);if(!P)return;const Q=P.map(toP);for(let i=0;i<Q.length;i++){const a=Q[i],b=Q[(i+1)%Q.length],bx=box(a,b,0,200,LV.b1,-DIM.bSlab);if(bx)push(prism('rc',bx,[],LV.b1,-DIM.bSlab,{name:'기계실 방화구획벽 200'}))}})}
  /* 램프 (W2, 8.5% · 17% · 8.5% 3구간, SlopedPrism 띠) */
  /* D-625 경로 램프 (L자 · B1→B2): 구간마다 (직선 = 완화 경계로, 원호 ≤ 5°) 경사판 + 양측 연석 300 · z = z0 − 낙차(s) (원호는 각도로) */
  const pathRamp=(path,z0,nm)=>{const sOf=(g,p)=>{if(g.kind==='line')return g.s0+dt(sb(p,toP(g.a)),toP(g.dir));let th=Math.atan2(p.y-g.c.y,p.x-g.c.x)-g.th0;th=Math.atan2(Math.sin(th),Math.cos(th));return g.s0+Math.max(0,Math.min(g.len,g.sgn*th*g.R))};
    const zs=(g,p)=>z0-rpDrop(path.prof,sOf(g,p)),cuts=new Set(path.prof.map(x=>x[0]));path.segs.forEach(g=>{if(g.kind==='arc'){const n=Math.ceil(g.len/(g.R*Math.PI/36));for(let i=0;i<=n;i++)cuts.add(g.s0+g.len*i/n)}});
    const C=[...cuts].sort((a,b)=>a-b);for(let i=0;i+1<C.length;i++){const a=C[i],b=C[i+1];if(b-a<5)continue;const g=rpSeg(path,(a+b)/2),P=rpPoly(path,a,b).map(toP),zt=p=>zs(g,p);
      push(sloped('ramp',P,[],p=>zt(p)-DIM.rampT,zt,{name:`${nm} ${g.kind==='arc'?'곡선 (내변 14%)':'직선'} ${Math.round(a/100)/10}–${Math.round(b/100)/10}m`}));
      [1,-1].forEach(k=>{const hw=g.hw,A0=rpAt(path,a),B0=rpAt(path,b),o=(q,w)=>toP(add(q.p,mul(rpR90(q.d),k*w))),Q=[o(A0,hw),o(B0,hw),o(B0,hw-DIM.curb),o(A0,hw-DIM.curb)];push(sloped('rc',Q,[],p=>zt(p)-DIM.rampT,p=>zt(p)+DIM.curb,{name:nm+' 연석 300'}))})}};
  if(ramp&&ramp.mode==='L'&&ramp.path){const z1=FL.list[0].z;pathRamp(ramp.path,z1,'램프 1F→B1 (L자)');if(Math.abs(z1-rpDrop(ramp.path.prof,ramp.path.L)-LV.b1)>5)warn(`L자 램프 끝 ${z1-rpDrop(ramp.path.prof,ramp.path.L)} ≠ B1 ${LV.b1}`)}
  else if(ramp&&ramp.entry&&ramp.bottom&&ramp.P){const A=toP(ramp.entry),Bm=toP(ramp.bottom),u=ml(sb(Bm,A),1/ln(sb(Bm,A))),L=ln(sb(Bm,A)),dH=-LV.b1,tr=3500,ts=0.085,Lm=Math.max(1,L-2*tr),sm=(dH-2*tr*ts)/Lm;
    if(sm>0.17+1e-6)warn(`램프 본경사 ${(sm*100).toFixed(1)}% > 17% (램프 길이 ${(L/1000).toFixed(1)}m · ΔH ${(dH/1000).toFixed(2)}m — W2 RL은 ΔH ${(ramp.RL&&ramp.RL.dH/1000||0).toFixed(1)}m로 계산, §AUDIT #2)`);
    const zAt=s=>s<=tr?-s*ts:s<=tr+Lm?-(tr*ts+(s-tr)*sm):-(tr*ts+Lm*sm+(s-tr-Lm)*ts);
    const Q=ramp.P.map(toP),ts0=Q.map(p=>dt(sb(p,A),u)),nrm=V2(-u.y,u.x),ns=Q.map(p=>dt(sb(p,A),nrm)),w0=Math.min(...ns),w1=Math.max(...ns),cuts=[0,tr,tr+Lm,L];
    for(let i=0;i<3;i++){const s0=cuts[i],s1=cuts[i+1];if(s1-s0<1)continue;const P=[ad(ad(A,ml(u,s0)),ml(nrm,w0)),ad(ad(A,ml(u,s1)),ml(nrm,w0)),ad(ad(A,ml(u,s1)),ml(nrm,w1)),ad(ad(A,ml(u,s0)),ml(nrm,w1))];
      const zt=p=>zAt(dt(sb(p,A),u));push(sloped('ramp',P,[],p=>zt(p)-DIM.rampT,zt,{name:`램프 ${['완화 8.5%','본경사','완화 8.5%'][i]}`}))}
    [w0,w1].forEach((w,j)=>{const a=ad(A,ml(nrm,w)),b=ad(Bm,ml(nrm,w)),bx=box(a,b,j?-DIM.curb:0,j?0:DIM.curb,0,1);if(bx)push(sloped('rc',bx,[],p=>zAt(dt(sb(p,A),u))-DIM.rampT,p=>zAt(dt(sb(p,A),u))+DIM.curb,{name:'램프 연석 300'}))})}
  if(LV.hasB2&&RB2)pathRamp(RB2.path,LV.b1,'램프 B1→B2');   /* D-625: B1→B2 경사판 + 연석 (예전 = 구멍만) */
  /* 3. 코어 (지하 최하층 ~ 코어 꼭대기, 벽 250 고리) · EV 피트 · 샤프트 */
  let X=null;try{X=massNow()}catch(e){}const R=X&&X.R;
  /* ---------- W-C2 코어 내부 (D-689 C1–C6, 수치 = ai-draft) ----------
     고리 = 바깥 P · 안 inn 꼭짓점 짝 (같은 수일 때) → 변 i 사다리꼴 [P_i, P_i+1, I_i+1, I_i]을 층마다 · 현관 자리에서 토막 (문 위 인방). 짝이 안 맞으면 층마다 통 고리 (개구 없음, 경고).
     계단 = ustair 직사각형마다 층 한 블록 STAIR-U-{폭}x{길이}-H{층고} (단 = 상자 Extrusion, 허리 아래 150 — rhino3dm 블록 부품은 Extrusion만, D-603 측정), 층 참 = 슬래브 띠.
     홀 슬래브 = hall 다각형 210 + 110 (주거층만: 공공층 · 지하는 바닥판이 이미 코어를 덮음). EV = 샤프트 벽 200 (고리와 겹치는 면은 뺌) + 문 RO 1100 × 2100 + 블록 EV-DOOR-900x2100 운행 층마다. */
  const CI={doors:{},evDoor:{},stair:{},warn:[]};
  const clipIn=(Q,inn)=>inn&&isConvex(inn)?clipConvex(Q,inn)||Q:Q;
  function coreInterior(c,ci,gm,P,inn,h,zt,nm){const LVc=LV.L.filter(l=>l.z<zt-1),sh=gm.sh,T=gm.T,tag={core:ci};
    const pts=pt=>pt.p.map(q=>toP((pt.T||T)(q)));const parts=sh&&sh.parts?sh.parts:[];
    const halls=parts.filter(q=>q.k==='hall'&&q.p&&q.p.length>2).map(pts),evs=parts.filter(q=>q.k==='ev'&&q.p).map(pts),sts=parts.filter(q=>q.k==='ustair'&&q.p).map(pts),sps=parts.filter(q=>q.k==='spiral'&&q.c);
    const resF=f=>f>=FL.base&&f<=h,PP=ccw(clean(P)||P.slice());let II=inn?ccw(clean(inn)||inn.slice()):null;if(II&&II.length===PP.length){let k0=0,bd=1e18;II.forEach((q,k)=>{const d=ln(sb(q,PP[0]));if(d<bd){bd=d;k0=k}});II=II.slice(k0).concat(II.slice(0,k0))}const pair=II&&II.length===PP.length;CI.lv=CI.lv||{};CI.lv[ci]=LVc.length;
    /* 현관 자리 → 고리 변 i · 변 위 거리 t */
    const D=safe(()=>activeDoors(c),[]).map(x=>toP(T([x.u,x.v]))),onEdge=[];D.forEach(q=>{let bi=-1,bd=1e18,bt=0;for(let i=0;i<PP.length;i++){const a=PP[i],b=PP[(i+1)%PP.length],L=ln(sb(b,a)),u=ml(sb(b,a),1/L),t=Math.max(0,Math.min(L,dt(sb(q,a),u))),dd=ln(sb(ad(a,ml(u,t)),q));if(dd<bd){bd=dd;bi=i;bt=t}}if(bd<=600)onEdge.push({i:bi,t:bt});else CI.warn.push(`코어 ${ci+1} 현관 하나가 고리에서 ${Math.round(bd)}mm — 개구 안 냄`)});
    /* 1. 고리 (층마다) */
    LVc.forEach((lv,k)=>{const z0=k?lv.z:zLow,z1=k+1<LVc.length?LVc[k+1].z:zt,res=resF(lv.f),fl=lv.f;
      if(!pair){push(prism('rc',P,inn?[inn]:[],z0,z1,{name:`${nm} ${lv.key} (고리 통, 꼭짓점 짝 없음)`,...tag,fl}));if(!k)CI.warn.push(`코어 ${ci+1} 고리 바깥 · 안 꼭짓점 수가 달라 개구 없음`);return}
      let nOp=0;for(let i=0;i<PP.length;i++){const a=PP[i],b=PP[(i+1)%PP.length],ai=II[i],bi=II[(i+1)%PP.length],L=ln(sb(b,a));if(L<1)continue;const u=ml(sb(b,a),1/L),pr=V2(-u.y,u.x),th=dt(sb(ai,a),pr),inw=ml(pr,Math.sign(th)||1),T0=Math.abs(th)||DIM.coreW;
        const ops=res?onEdge.filter(o=>o.i===i).map(o=>[Math.max(0,o.t-500),Math.min(L,o.t+500)]).filter(o=>o[1]-o[0]>100).sort((x,y)=>x[0]-y[0]):[];nOp+=ops.length;
        const piece=(x0,x1,za,zb,lab)=>{if(x1-x0<1||zb-za<1)return;const A=ad(a,ml(u,x0)),B=ad(a,ml(u,x1)),Ai=x0<=0.5?ai:ad(A,ml(inw,T0)),Bi=x1>=L-0.5?bi:ad(B,ml(inw,T0));push(prism('rc',[A,B,Bi,Ai],[],za,zb,{name:`${nm} ${lv.key} 변 ${i+1}${lab}`,...tag,fl}))};
        let x=0;ops.forEach(([o0,o1])=>{piece(x,o0,z0,z1,'');piece(o0,o1,z0+DIM.door,z1,' 현관 인방');x=Math.max(x,o1)});piece(x,L,z0,z1,'')}
      if(res)CI.doors[ci+':'+fl]=nOp});
    /* 2. EV 샤프트 빈 통 (벽 200 안쪽, 고리와 300 안의 면은 고리가 맡음) + 홀 쪽 면 문 RO 1100 × 2100 + EV 문 블록 */
    const dEdge=q=>{let m=1e18;for(let i=0;i<PP.length;i++){const a=PP[i],b=PP[(i+1)%PP.length],L=ln(sb(b,a));if(L<1)continue;const u=ml(sb(b,a),1/L),t=Math.max(0,Math.min(L,dt(sb(q,a),u)));m=Math.min(m,ln(sb(ad(a,ml(u,t)),q)))}return m};
    const dHall=q=>{let m=1e18;halls.forEach(H=>{for(let i=0;i<H.length;i++){const a=H[i],b=H[(i+1)%H.length],L=ln(sb(b,a));if(L<1)continue;const u=ml(sb(b,a),1/L),t=Math.max(0,Math.min(L,dt(sb(q,a),u)));m=Math.min(m,ln(sb(ad(a,ml(u,t)),q)))}});return m};
    evs.forEach((Q0,ei)=>{const Q=ccw(Q0.slice(0,4)),cQ=Q.reduce((s,p)=>ad(s,ml(p,1/Q.length)),V2(0,0)),SW=200,side=Q.map((a,k)=>{const b=Q[(k+1)%Q.length];return {a,b,m:ml(ad(a,b),.5),L:ln(sb(b,a))}});
      side.forEach(sd=>{sd.on=dEdge(sd.m)>300});const front=side.map((sd,k)=>({k,d:sd.on?dHall(sd.m):1e18})).sort((x,y)=>x.d-y.d)[0],fk=front&&front.d<1e17?front.k:-1;if(fk<0)CI.warn.push(`코어 ${ci+1} EV 홀 쪽 면 없음`);
      LVc.forEach((lv,k)=>{const z0=k?lv.z:zLow,z1=k+1<LVc.length?LVc[k+1].z:zt;
        side.forEach((sd,j)=>{if(!sd.on)return;const u=ml(sb(sd.b,sd.a),1/sd.L),nn=V2(-u.y,u.x),inS=dt(sb(cQ,sd.a),nn)>0,s0=j%2&&side[(j+3)%4].on?SW:0,s1=j%2&&side[(j+1)%4].on?SW:0,A=ad(sd.a,ml(u,s0)),B=sb(sd.b,ml(u,s1)),Lj=sd.L-s0-s1;if(Lj<1)return;
          const ops=j===fk?[{u0:Lj/2-RES.DEF.ev.ro()/2,u1:Lj/2+RES.DEF.ev.ro()/2,sill:0,head:RES.DEF.ev.door.h}]:[];
          wallBoxes(A,B,inS?0:-SW,inS?SW:0,z0,z1,ops).forEach(bx=>{const Pc=clipIn(bx.poly,inn);if(Pc)push(prism('rc',Pc,[],bx.z0,bx.z1,{name:`코어 ${ci+1} EV 샤프트 벽 200 ${lv.key}`,...tag,fl:lv.f}))});
          if(j===fk){const o=ad(A,ml(u,Lj/2-RES.DEF.ev.ro()/2));push(inst(RES.NAME.blk.evDoor(RES.DEF.ev.door),o,Math.atan2(u.y,u.x),z0===zLow?lv.z:z0,'ev',{nOut:inS?nn:ml(nn,-1),name:`EV 문 ${lv.key}`,fl:lv.f,core:ci}));CI.evDoor[ci+':'+lv.key]=(CI.evDoor[ci+':'+lv.key]||0)+1}})})});
    /* 3. 계단 (ustair 직사각형마다, 층 하나 = 블록) + 층 참 슬래브 띠 */
    const S0=LAW.stair,land=S0.landingDepth,gap=S0.flightGap;
    sts.forEach((Q,si)=>{const e01=ln(sb(Q[1],Q[0])),e03=ln(sb(Q[3],Q[0])),long01=e01>=e03,Lr=Math.round(long01?e01:e03),Wr=Math.round(long01?e03:e01),ux=ml(sb(long01?Q[1]:Q[3],Q[0]),1/(long01?e01:e03)),uy=ml(sb(long01?Q[3]:Q[1],Q[0]),1/(long01?e03:e01));
      let atB=false;CI.stair[ci+':'+si]={rect:Q.map(p=>({x:p.x,y:p.y})),L:Lr,W:Wr,fl:[]};
      for(let k=0;k+1<LVc.length+1;k++){const lv=LVc[k];if(!lv)break;const zNext=k+1<LVc.length?LVc[k+1].z:null;
        /* 층 참 (이 층 바닥) = 슬래브 띠 (주거층만, 홀 슬래브와 같이) */
        if(resF(lv.f)){const x0=atB?Lr-land:0,strip=[ad(Q[0],ml(ux,x0)),ad(Q[0],ml(ux,x0+land)),ad(ad(Q[0],ml(ux,x0+land)),ml(uy,Wr)),ad(ad(Q[0],ml(ux,x0)),ml(uy,Wr))];
          push(prism('slab',strip,[],lv.z-DIM.resFin-DIM.resSlab,lv.z-DIM.resFin,{name:`코어 ${ci+1} 계단 층 참 슬래브 210 ${lv.key}`,...tag,fl:lv.f}));push(prism('ffin',strip,[],lv.z-DIM.resFin,lv.z,{name:`코어 ${ci+1} 계단 층 참 마감 110 ${lv.key}`,...tag,fl:lv.f}))}
        if(zNext==null)break;const H=Math.round(zNext-lv.z),gr=lv.f>0&&FL.list[lv.f-1]&&FL.list[lv.f-1].ground,st=stairOf(H,!!gr),st0=stairOf(H,false),def=RES.NAME.blk.stair(Wr,Lr,H,gr&&(st.nf!==st0.nf||st.n!==st0.n));
        const o=atB?ad(ad(Q[0],ml(ux,Lr)),ml(uy,Wr)):Q[0],dx=atB?ml(ux,-1):ux,dy=atB?ml(uy,-1):uy;
        push(inst(def,o,Math.atan2(dx.y,dx.x),lv.z,'stair',{nOut:dy,st:{nf:st.nf,n:st.n,r:st.riser,fl:st.fl,W:Wr,L:Lr,land,gap},name:`코어 ${ci+1} 계단 ${lv.key}→`,fl:lv.f,core:ci}));
        CI.stair[ci+':'+si].fl.push({key:lv.key,nf:st.nf,n:st.n,def});if((st.n-1)*S0.treadMin>Lr-2*land+1)CI.warn.push(`코어 ${ci+1} ${lv.key} 계단 단 ${st.n} — 디딤 < ${S0.treadMin} (직사각형 길이 ${Lr})`);
        if(st.nf%2)atB=!atB}});
    /* 4. 홀 슬래브 210 + 마감 110 (주거층) */
    LVc.forEach(lv=>{if(!resF(lv.f))return;halls.forEach((Hp,hi)=>{const Qh=clipIn(Hp,inn);if(!Qh)return;push(prism('slab',Qh,[],lv.z-DIM.resFin-DIM.resSlab,lv.z-DIM.resFin,{name:`코어 ${ci+1} 홀 슬래브 210 ${lv.key}`,...tag,fl:lv.f}));push(prism('ffin',Qh,[],lv.z-DIM.resFin,lv.z,{name:`코어 ${ci+1} 홀 마감 110 ${lv.key}`,...tag,fl:lv.f,int:1}))})});
    /* 5. 나선 보조계단 = 원통 껍데기 100 + 층마다 판 150 (D-689 C6, D1 수준) */
    sps.forEach(sp=>{const cc=toP((sp.T||T)(sp.c)),r=sp.r||1100,circ=rr=>Array.from({length:24},(_,k)=>V2(cc.x+rr*Math.cos(k*Math.PI/12),cc.y+rr*Math.sin(k*Math.PI/12)));
      LVc.forEach((lv,k)=>{const z0=k?lv.z:zLow,z1=k+1<LVc.length?LVc[k+1].z:zt;push(prism('stair',circ(r),[circ(r-100)],z0,z1,{name:`코어 ${ci+1} 나선 계단 껍데기 ${lv.key}`,...tag,fl:lv.f}));push(prism('stair',circ(r-100),[],Math.max(z0,lv.z-150),lv.z,{name:`코어 ${ci+1} 나선 계단 판 ${lv.key}`,...tag,fl:lv.f}))})})}
  doc.cores.forEach((c,ci)=>{const gm=safe(()=>coreGeom(c),null);if(!gm||!gm.outline||gm.outline.length<3)return;
    /* W14-5 (D-646): 코어벽 손편집 코어 = 변별 두께 · 바깥면 이동 고리 (cwRingW, 고치지 않은 변 = 250). 안 고친 코어 = 예전 그대로 */const WR=typeof cwRingW==='function'?safe(()=>cwRingW(c,gm,DIM.coreW,true),null):null,BN=WR&&typeof coreBlkM==='function'?safe(()=>coreBlkM(ci),null):null;
    const P=WR?WR.out.map(toP):gm.outline.map(toP),h=R?R.coreH[ci]:FL.n,zt=zTop(Math.min(FL.n,h)),inn=WR?WR.inn.map(toP):off(P,-DIM.coreW);
    /* W-C2 (D-689 C3 · C4 · C5): 코어 고리를 층마다 변 토막 (현관 1000 × 2100 · Boolean 0), 홀 슬래브 · 계단 블록 · EV 샤프트 빈 통 + 문 블록 */
    coreInterior(c,ci,gm,P,inn,h,zt,WR?`코어 ${ci+1} 벽 손편집 (CORE-${BN||c.t})`:`코어 ${ci+1} 벽 250`);
    push(prism('slab',P,[],zt,zt+DIM.roofTer,{name:`코어 ${ci+1} 지붕 (클램핑)`,core:ci}));
    const sh=gm.sh,T=gm.T;if(sh&&sh.parts&&T)sh.parts.forEach(pt=>{if(!pt.p)return;const Q=pt.p.map(q=>toP((pt.T||T)(q)));if(pt.k==='ev'){const pit=off(Q,-DIM.pitWall);push(prism('found',Q,pit?[pit]:[],zLow-DIM.mat-DIM.pit,zLow-DIM.mat,{name:'EV 피트 벽 300',core:ci}));if(pit)push(prism('found',Q,[],zLow-DIM.mat-DIM.pit-DIM.pitBot,zLow-DIM.mat-DIM.pit,{name:'EV 피트 바닥 500',core:ci}));if(pit){const zb=zLow-DIM.mat-DIM.pit-DIM.pitBot;push(prism('lean',Q,[],zb-DIM.lean,zb,{name:'버림콘크리트 100 (EV 피트 아래)',core:ci}));push(prism('gravel',Q,[],zb-DIM.lean-DIM.gravel,zb-DIM.lean,{name:'잡석다짐 200 (EV 피트 아래)',core:ci}))}
        /* W-C2 (D-689 C5): 옛 EV-STD 꽉 찬 기둥 → coreInterior 샤프트 빈 통 */}});
    if(sh&&sh.shafts&&T)sh.shafts.forEach(s=>{const Q=(s.p||s.P||[]).map(q=>toP(Array.isArray(q)?T(q):q));if(Q.length<3)return;const i2=off(Q,-DIM.shaft);push(prism('rc',Q,i2?[i2]:[],zLow,zt,{name:`샤프트 ${s.k||s.kind||''}`,core:ci}))})});
  /* 매트 아래 버림 · 잡석 판에서 EV 피트 자리를 뺌 (볼록 피트마다 diffConvex 조각 → 구멍 없이 닫힘, 겹침 0) */{const pits=O.filter(o=>o.name==='EV 피트 바닥 500').map(o=>o.P);for(let k=O.length-1;k>=0;k--){const o=O[k];if(!((o.lay==='lean'||o.lay==='gravel')&&/매트 아래/.test(o.name)))continue;let parts=[o.P];pits.forEach(Pt=>{parts=parts.flatMap(Q=>Pt.some(q=>inPoly(q,Q))?diffConvex(Q,Pt):[Q])});O.splice(k,1,...parts.map(Q=>({...o,P:Q,H:[]})))}}
  /* 4. 구조 (W1 기둥 600 · 2F 전이보 · V/L벽) */
  let B=null;try{B=s9bNow()}catch(e){}const zBeamTop=FL.baseZ-DIM.resFin-DIM.resSlab;
  /* D-731: W1 격자가 예각 모서리에서 건물 밖으로 나감 (예시: 기둥 1 · 전이보 2개가 바깥선 밖 3.4m, 공중에 뜬 틀로 보임) → 3D에서는 기둥 가운데가 바깥선 (G.outer) 밖이면 빼고, 보 · 벽은 바깥선 안 구간만 (평면 s9b 엔진은 그대로) */
  const inO=p=>inPoly(p,G.outer),segIn=(a,b)=>{const L=dist(a,b);if(L<1)return [];const T=[0,1];for(let i=0;i<G.outer.length;i++){const c=G.outer[i],e=G.outer[(i+1)%G.outer.length],r=sub(b,a),q=sub(e,c),den=r.x*q.y-r.y*q.x;if(Math.abs(den)<1e-9)continue;const t=((c.x-a.x)*q.y-(c.y-a.y)*q.x)/den,u2=((c.x-a.x)*r.y-(c.y-a.y)*r.x)/den;if(t>0&&t<1&&u2>=0&&u2<=1)T.push(t)}T.sort((x,y)=>x-y);
    const out=[];for(let k=0;k+1<T.length;k++){const m=add(a,mul(sub(b,a),(T[k]+T[k+1])/2));if((T[k+1]-T[k])*L>300&&inO(m))out.push([add(a,mul(sub(b,a),T[k])),add(a,mul(sub(b,a),T[k+1]))])}return out};
  if(B){(B.cols||[]).forEach(c=>{if(!inO(c.p))return;const u=c.dir?toP(c.dir):V2(1,0),nn=V2(-u.y,u.x),h=(B.colW||DIM.colW)/2,p=toP(c.p),Q=[ad(ad(p,ml(u,-h)),ml(nn,-h)),ad(ad(p,ml(u,h)),ml(nn,-h)),ad(ad(p,ml(u,h)),ml(nn,h)),ad(ad(p,ml(u,-h)),ml(nn,h))];
      push(inst(`COL-RC-600x600-${Math.round(zBeamTop-(B.hMax||0)-zLow)}`,p,Math.atan2(u.y,u.x),zLow,'col',{poly:Q,z1:zBeamTop-(B.hMax||0),name:'W1 기둥 600×600'}))});
    (B.beams||[]).forEach(bm0=>segIn(bm0.a,bm0.b).forEach(([ba,bb])=>{const bm={...bm0,a:ba,b:bb},bx=box(toP(bm.a),toP(bm.b),-(bm.bw||500)/2,(bm.bw||500)/2,0,1);if(bx)push(prism('beam',bx,[],zBeamTop-(bm.h||B.hMax||0),zBeamTop,{name:`전이보 ${bm.bw||500}×${bm.h||B.hMax}`}))}));
    (B.walls||[]).forEach(w0=>segIn(w0.a,w0.b).forEach(([wa,wb])=>{const w={...w0,a:wa,b:wb},t=w.t||400,bx=box(toP(w.a),toP(w.b),-t/2,t/2,0,1);if(bx)push(prism('rc',bx,[],zLow,zBeamTop-(B.hMax||0),{name:`W1 ${w.kind||'V/L'}벽 (B2–2F)`}))}))}
  /* 5. 공공층 1F · 2F (W4 정밀 평면: 벽 · 개구부 인방/창대 · EV · 계단 · 포럼 보이드) */
  for(let f=1;f<FL.base;f++){const L=FL.list[f-1],zf=L.z,zc=zf+(+doc.P.pubCeil||3000),zNextStruct=FL.list[f].z-(f+1<FL.base?DIM.pubFin:DIM.resFin)-(f+1<FL.base?DIM.pubSlab:DIM.resSlab);
    const PO=safe(()=>pubPlanNow(f),null),ex=[];if(f===1&&ramp&&ramp.openS)ex.push(ramp.openS.slice());if(f>1&&PO&&PO.forum&&PO.forum.s0!=null)ex.push([PO.forum.s0,PO.forum.s1]);
    /* 공공층 바닥 = 링 띠를 변마다 clipBevels(cell) 조각으로 (W4와 같은 기하), 램프 1F 비움 · 포럼 2F 보이드 s 구간은 뺌 → 구멍 없이 닫힘 */
    const cells=bandCells(ex,d);cells.forEach(P=>{push(prism('slab',P,[],zf-DIM.pubFin-DIM.pubSlab,zf-DIM.pubFin,{name:`${f}F 바닥 슬래브 300`,fl:f}));push(prism('ffin',P,[],zf-DIM.pubFin,zf,{name:`${f}F 바닥 마감 50`,fl:f}));
      push(prism('cfin',P,[],zc,zc+DIM.pubCeilT,{name:`${f}F 천장 (pubCeil ${doc.P.pubCeil||3000})`,fl:f}))});
    if(PO){const top=zNextStruct;safe(()=>w4Split(PO).forEach(w=>{const Q=w4WallPoly(w);if(!Q||Q.length<3)return;const lay=w.kind==='ret'?'rc':w.kind==='in'?'part':'fin_wall';if(lay!=='fin_wall'){push(prism(lay,Q.map(toP),[],zf,top,{name:`${f}F 벽 (${w.kind})`,fl:f,theme:'P'}));return}
      /* D-624: 기단 띠 (GL + 750 콘크리트) · 상가 전면 (어두운 스테인리스) · 그 밖 공공층 벽 (어두운 벽돌) */const zb=pubBandZ(Q),mk=pubShop(PO,Q)?'STEEL':'BRICK';if(zb>zf)push(prism('fin_wall',Q.map(toP),[],zf,Math.min(top,zb),{name:`${f}F 기단 띠 (${w.kind})`,fl:f,theme:'P',mat:'CONC'}));if(top>Math.max(zf,zb))push(prism('fin_wall',Q.map(toP),[],Math.max(zf,zb),top,{name:`${f}F 벽 (${w.kind})`,fl:f,theme:'P',mat:mk}))}),0);
      PO.ops.forEach(o=>{const w=PO.walls.find(w=>w.ax===o.ax&&o.at>=w.t0-10&&o.at<=w.t1+10);if(!w)return;const Q=w4WallPoly({...w,a0:o.a0,a1:o.a1});if(!Q||Q.length<3)return;const P=Q.map(toP),lay=w.kind==='ret'?'rc':w.kind==='in'?'part':'fin_wall';
        const wt=Math.round(Math.abs(w.t1-w.t0));if(o.kind==='door'){push(prism(lay,P,[],zf+DIM.door,top,{name:'문 인방',fl:f}));const L=safe(()=>w4WallPoly({...w,a0:o.a0,a1:o.a1,t0:(w.t0+w.t1)/2-20,t1:(w.t0+w.t1)/2+20}),null);if(L&&L.length>=3)push(prism('door',L.map(toP),[],zf,zf+DIM.door,{name:`문 ${o.blk||''}`,fl:f,blkName:o.blk,wt,thin:1}))}else{const s=o.sill!=null?o.sill:o.type==='HIGH'?1410:o.type==='CW'?0:DIM.sill;if(s>1)push(prism(lay,P,[],zf,zf+s,{name:'창대',fl:f}));push(prism(lay,P,[],zf+DIM.head+(o.type==='CW'?Math.max(0,zc-zf-DIM.head):0),top,{name:'창 인방',fl:f}));
          push(prism('glass',P,[],zf+s,zf+DIM.head+(o.type==='CW'?Math.max(0,zc-zf-DIM.head):0),{name:`유리 ${o.blk||''}`,fl:f,blkName:o.blk,wt,thin:1}))}});
      (PO.evs||[]).forEach(e=>{const Q=safe(()=>cell(e.s0,e.s1,e.v0,e.v1),null);if(Q)push(prism('ev',Q.map(toP),[],zf,top,{name:e.name,fl:f,blkName:e.name}))});
      (PO.stairs||[]).forEach(s=>{const Q=safe(()=>s.v0>=0&&s.v1<=d?cell(s.s0,s.s1,s.v0,s.v1):w4Quad(s.s0,s.s1,s.v0,s.v1),null);if(!Q||Q.length<3)return;const P=Q.map(toP),n=s.n||Math.ceil((s.rise||L.H)/160),run=s.run==='v'?'v':'s',fl=s.flights||1;
        /* 계단 경사판: 진행 방향 (s 또는 v)으로 0 → rise, 2플라이트면 반 폭씩 왕복 (SlopedPrism, 삼각형 평면) */
        const sv=p=>svRaw(p),rise=s.rise||L.H,lo=run==='s'?s.s0:s.v0,hi=run==='s'?s.s1:s.v1,zfun=p=>{const q=sv(p),x=run==='s'?q.s:q.v,t=Math.max(0,Math.min(1,(x-lo)/(hi-lo||1)));return zf+(fl>1?Math.min(1,t)*rise/2:t*rise)};
        push(sloped('stair',P,[],p=>Math.max(zf,zfun(p)-200),p=>Math.max(zf+1,zfun(p)),{name:`계단 ${s.kind} n=${n} (ceil(H/160))`,fl:f,run:{s0:s.s0,s1:s.s1,v0:s.v0,v1:s.v1,n}}))});
      (PO.ext||[]).forEach(x=>{if(!x.P)return;const P=x.P.map(toP),zz=Math.max(0,...P.map(p=>glAt(p)));push(prism('stair',P,[],0,Math.max(1,f===1?DIM.rail:zz),{name:`외부계단 (${x.side}, 포럼 2개소)`,fl:f}))});
      (PO.semi||[]).forEach(s=>{if(!s.P)return;const P=s.P.map(toP);if(s.st==='deck'||s.st==='sunken')push(prism('paving',P,[],s.st==='sunken'?-1200:0,s.st==='sunken'?-1150:150,{name:`기단 반외부 ${s.st}`,fl:f}))});
      /* D-731 공공층 외피 보충 (ai-draft): W4 평면은 시설 바깥벽을 일부만 냄 (예시 1F 둘레 ~45% 벽 없음 → 3D에서 천장 · 바닥이 밖으로 드러남, 2D 평면도 같은 틈). 3D만: 바깥선 · 중정선을 250 간격으로 훑어
         이 층 벽 · 유리 · 문 · EV · 코어가 없고, 필로티 · 포치 (semi pil · por)도 아니고, 안쪽 600에 바닥판이 있는 구간 (램프 입구 · 포럼 보이드 제외) ≥ 600 → 유리 상가 전면 (바닥 → 천장) + 스팬드럴 (천장 → 위층 구조 밑). 끄기 doc.P.pubSkin = 0 */
      if(+doc.P.pubSkin!==0)safe(()=>{const zm=zf+1500,enc=O.filter(o=>o.P&&o.P.length>=3&&typeof o.z0==='number'&&o.z0<=zm&&o.z1>=zm&&/^(fin_wall|rc|glass|door|ev)$/.test(o.lay)),slabs=O.filter(o=>o.fl===f&&o.lay==='slab'&&o.P),open=(PO.semi||[]).filter(s=>s.P&&(s.st==='pil'||s.st==='por')).map(s=>s.P.map(toP));
        [[G.outer,1],[G.inner,-1]].forEach(([Lp,side])=>{if(!Lp||Lp.length<3)return;const sg=(polyArea(Lp)>0?1:-1)*side;for(let i=0;i<Lp.length;i++){const a=toP(Lp[i]),b=toP(Lp[(i+1)%Lp.length]),L=dist(a,b);if(L<800)continue;const t=mul(sub(b,a),1/L),n={x:-t.y*sg,y:t.x*sg};   /* n = 건물 안쪽 */
          const st=250,K=Math.floor(L/st),bad=[];for(let k=0;k<K;k++){const p=add(a,mul(t,(k+.5)*L/K)),cov=[-300,-120,0,120,300,450].some(o=>{const q=add(p,mul(n,o));return enc.some(x=>inPoly(q,x.P))}),q6=add(p,mul(n,600)),floor=slabs.some(x=>inPoly(q6,x.P)),isOpen=open.some(P=>inPoly(q6,P)||inPoly(add(p,mul(n,150)),P));bad.push(!cov&&floor&&!isOpen)}
          let k=0;while(k<K){if(!bad[k]){k++;continue}let j=k;while(j+1<K&&bad[j+1])j++;const s0=k===0?0:k*L/K,s1=j===K-1?L:(j+1)*L/K;k=j+1;if(s1-s0<600)continue;
            const p0=add(a,mul(t,s0)),p1=add(a,mul(t,s1)),gx=box(p0,p1,-12,12,0,1),sp=box(p0,p1,-100,100,0,1),zg=Math.min(zc,top);   /* box 두께는 선 양쪽 (바깥선 위) */
            if(gx)push(prism('glass',gx,[],zf,zg,{name:`${f}F 외피 보충 유리 (상가 전면)`,fl:f,thin:1,theme:'P'}));if(sp&&top>zg+5)push(prism('fin_wall',sp,[],zg,top,{name:`${f}F 외피 보충 스팬드럴`,fl:f,theme:'P',mat:'STEEL'}));
            /* 멀리언 1500 간격 (어두운 강철 50 × 100) */for(let x=s0+1500;x<s1-300;x+=1500){const m0=add(a,mul(t,x-25)),m1=add(a,mul(t,x+25)),mb=box(m0,m1,-50,50,0,1);if(mb)push(prism('frame',mb,[],zf,zg,{name:`${f}F 외피 보충 멀리언`,fl:f,theme:'P',mat:'STEEL'}))}}}})},0)}}
  /* 6. 주거층 (기준층 ~): 슬래브 · 마감 · 벽 (평면 wallGraph 그대로) · 창 · 난간 */
  const WG=safe(()=>wallsNow(),null),BW=safe(()=>typeof bayWinsNow==='function'?bayWinsNow():null,null),BAL=safe(()=>balcNow(),null),N=safe(()=>s11bNow(),null),lineTheme=i=>N&&N.lines.find(l=>l.i===i)?N.lines.find(l=>l.i===i).theme:'T1';
  /* D-731: 외벽 조각 → 층 f에서 안쪽 (주호 쪽) 400에 이 층 주호가 있는 구간 [{s0, s1, u}] (100 간격 표본, 300 미만 구간 버림). 안쪽 방향 = 모든 주호 기준으로 표본이 더 많이 드는 쪽 (벽마다 한 번) */
  const XIN=new Map(),extPieces=(w,f,occ)=>{const L=dist(w.a,w.b);if(L<1)return [];const t=mul(sub(w.b,w.a),1/L);let nI=XIN.get(w);
    if(!nI){const n0={x:-t.y,y:t.x},allP=units.flatMap(u=>unitPolys(u));let c=[0,0];for(let k=1;k<20;k++){const p=add(w.a,mul(t,L*k/20));[1,-1].forEach((sg,j)=>{if(allP.some(P=>inPoly(add(p,mul(n0,400*sg)),P)))c[j]++})}nI=c[0]>=c[1]?n0:mul(n0,-1);XIN.set(w,nI)}
    const st=100,n=Math.max(1,Math.round(L/st)),hit=[];for(let k=0;k<n;k++){const s=(k+.5)*L/n,q=add(add(w.a,mul(t,s)),mul(nI,400)),o=occ.find(x=>inPoly(q,x.P));hit.push(o?o.u:null)}
    const out=[];let k=0;while(k<n){if(!hit[k]){k++;continue}const u=hit[k];let j=k;while(j+1<n&&hit[j+1]===u)j++;const s0=k===0?0:k*L/n,s1=j===n-1?L:(j+1)*L/n;const last=out[out.length-1];if(last&&last.u===u&&s0-last.s1<1)last.s1=s1;else out.push({s0,s1,u});k=j+1}
    /* 이웃 주호끼리 맞닿은 조각은 이어 붙임 (테마 · 높이가 같으면 한 벽) */
    const M=[];out.forEach(p=>{const q=M[M.length-1];if(q&&Math.abs(p.s0-q.s1)<1&&q.u.core===p.u.core&&uh(q.u)===uh(p.u))q.s1=p.s1;else M.push({...p})});return M.filter(p=>p.s1-p.s0>=300)};
  const units=(UNITS&&UNITS.units)||[],uh=u=>R?R.h[u.key]:FL.n,unitByKey=Object.fromEntries(units.map(u=>[u.key,u])),RP=safe(()=>roofPlanNow(),null),pitched=new Map((RP&&RP.lines||[]).filter(l=>l.roof==='pitched').map(l=>[l.i,l]));
  for(let f=FL.base;f<=FL.n;f++){const L=FL.list[f-1],zf=L.z,zNext=zf+L.H,top=f<FL.n?zNext-DIM.resFin-DIM.resSlab:zNext;
    units.forEach(u=>{if(uh(u)<f)return;const Ps=unitPolys(u).map(P=>P.map(toP));Ps.forEach(P=>{push(prism('slab',P,[],zf-DIM.resFin-DIM.resSlab,zf-DIM.resFin,{name:`${f}F 슬래브 210`,fl:f,u:u.key}));push(prism('ffin',P,[],zf-DIM.resFin,zf,{name:`${f}F 바닥 마감 110`,fl:f,u:u.key}));
      const lastF=uh(u)===f;if(!(lastF&&pitched.has(u.core)))push(prism('cfin',P,[],top-DIM.resCeil,top,{name:`${f}F 천장 마감 150`,fl:f,u:u.key}))})});
    const occP=units.filter(u=>uh(u)>=f).flatMap(u=>unitPolys(u).map(P=>({u,P})));
    if(WG)WG.walls.forEach(w=>{const sideU=[w.L,w.R].map(k=>typeof k==='string'&&k[0]==='u'?unitByKey[k.slice(1)]:null),isX=w.kind==='ext',on=isX||sideU.some(u=>u&&uh(u)>=f);if(!on)return;
      /* 3D 고침 (D-731): 외벽 한 조각이 여러 라인 주호 앞을 지나는데 L은 주호 하나 (예시: 북측 변 61m 전체 = 5층 주호 530:2 → 7층 라인 877의 6 · 7층 외벽이 통째로 빠짐). → 층마다 벽 안쪽 400에 이 층 주호가 있는 구간만 조각으로 (조각마다 그 주호의 테마 · 최상층 · 라인) */
      const pcs=isX?extPieces(w,f,occP):[{s0:0,s1:dist(w.a,w.b),u:sideU.find(u=>u&&uh(u)>=f)}];if(!pcs.length)return;
      const ext=isX||!sideU.every(u=>u&&uh(u)>=f)&&w.kind==='party';/* 단차 외벽 승격: 한쪽 주호만 이 층에 있음 */const A0=toP(w.a),B0=toP(w.b),nn=toP(w.n),dd=toP(w.d);
      const lay=(w.lay&&w.lay.length?w.lay:[{n:'구조',lo:-75,hi:75}]);
      /* 벽 법선 = w.n (box의 왼쪽 법선과 부호 맞춤) */const sgn=Math.sign(nn.x*-dd.y+nn.y*dd.x)||1;
      const ops0=(w.cuts||[]).map(c=>{const wn=(WG.wins||[]).find(x=>x.w===w&&Math.abs(x.t0-c[0])<2);return {u0:c[0],u1:c[1],sill:c[2]==='win'?(wn&&wn.win?wn.win.sill:DIM.sill):0,head:c[2]==='win'?(wn&&wn.win?wn.win.head:DIM.head):c[2]==='door'||c[2]==='slide'?DIM.door:null,k:c[2]}}).filter(o=>o.k==='win'||o.k==='door'||o.k==='slide'||o.k==='open');
      /* W15-3b (D-701): 외벽 창 = 층별 bayWinsNow (A ↔ C · 창 없는 벽 · 로지아 전면창), 없으면 옛 평면 창 그대로 */
      if(BW&&w.kind==='ext'){const wl=dist(w.a,w.b),bw=(BW.byF[f]||[]).map(x=>{const qa=ptSeg(x.pa,w.a,w.b),qb=ptSeg(x.pb,w.a,w.b);return qa.d<30&&qb.d<30?{u0:Math.min(qa.t,qb.t)*wl,u1:Math.max(qa.t,qb.t)*wl,sill:x.sill,head:x.head,k:'win',bw:x}:null}).filter(o=>o&&o.u1-o.u0>100);for(let j=ops0.length-1;j>=0;j--)if(ops0[j].k==='win')ops0.splice(j,1);ops0.push(...bw)}
      const WL=dist(w.a,w.b),tU=ml(sb(B0,A0),1/(ln(sb(B0,A0))||1));pcs.forEach((pc,pk)=>{const a=ad(A0,ml(tU,pc.s0)),b=ad(A0,ml(tU,pc.s1)),PL=pc.s1-pc.s0,uIn=pc.u,lnW=isX?(uIn?uIn.core:0):Math.min(...sideU.filter(u=>u&&uh(u)>=f).map(u=>u.core)),th=uIn?lineTheme(uIn.core):'T1',lastF=uIn&&uh(uIn)===f,zw1=lastF&&pitched.has(uIn.core)&&pitched.get(uIn.core).slope?zf+(pitched.get(uIn.core).slope.hEave||2400):top;
      const ops=ops0.map(o=>({...o,u0:Math.max(o.u0,pc.s0)-pc.s0,u1:Math.min(o.u1,pc.s1)-pc.s0})).filter(o=>o.u1-o.u0>100&&o.u0>=-1&&o.u1<=PL+1);
      const layers=ext||w.kind==='party'?lay:[{n:'구조',lo:Math.min(...lay.map(l=>l.lo)),hi:Math.max(...lay.map(l=>l.hi))}];
      /* W15-R ④ (D-686): 최상층 창 머리 ≤ roofv2 z_u0 − 150 (보수적 θ = 가장 급한 단 25.2°, 단층 S) → 지붕 잘림 없음 */if(lastF&&RES.DEF.roof.headTop){const hT=RES.DEF.roof.headTop('S',25.2);ops.forEach(o=>{if(o.k==='win'&&o.head!=null&&o.head>hT)o.head=Math.max(o.sill+300,hT)})}
      const wops=ops.map(o=>({u0:o.u0,u1:o.u1,sill:o.sill,head:o.head==null?zw1-zf:o.head})),multi=layers.length>1,gk=`w:${f}:${w.id}:${pk}:`;
      /* 1겹 (경량, 웹 3D · .3dm 1겹): 겹 전체 두께 상자 하나 — 겹과 같은 개구부라 상자 k끼리 짝 (grp) */
      if(multi){const lo=Math.min(...layers.map(l=>Math.min(sgn*l.lo,sgn*l.hi))),hi=Math.max(...layers.map(l=>Math.max(sgn*l.lo,sgn*l.hi)));wallBoxes(a,b,lo,hi,zf,zw1,wops).forEach((bx,k)=>{const o=prism(ext?'fin_wall':'rc',bx.poly,[],bx.z0,bx.z1,{name:`${f}F 벽 ${w.kind} (1겹)`,fl:f,theme:ext?th:null,mat:ext?resMat(th,f,lastF,a,bx):null,wall:w.id,ln:lnW,ext:!!ext,grpM:gk+k});if(o)LT.push(o)})}
      layers.forEach(l=>{if(l.gap)return;/* W15-2 (D-684): 통기층 = 빈 틈 (D-681 ③) · 내부 마감 = part */const lk=l.n==='단열'?'insul':l.n==='마감'?'fin_wall':l.n==='내부 마감'||w.kind==='nonlb'||w.kind==='inner'?'part':'rc';
        wallBoxes(a,b,Math.min(sgn*l.lo,sgn*l.hi),Math.max(sgn*l.lo,sgn*l.hi),zf,zw1,wops).forEach((bx,k)=>push(prism(lk,bx.poly,[],bx.z0,bx.z1,{name:`${f}F 벽 ${w.kind} · ${l.n}`,fl:f,theme:lk==='fin_wall'?th:null,mat:lk==='fin_wall'?resMat(th,f,lastF,a,bx):null,wall:w.id,ln:lnW,grp:multi?gk+k:null,ext:!!ext})))});
      ops.filter(o=>o.k==='win').forEach(o=>{const wn=o.bw?{win:{room:o.bw.room}}:(WG.wins||[]).find(x=>x.w===w&&Math.abs(x.t0-(o.u0+pc.s0))<2),u=ml(sb(b,a),1/ln(sb(b,a))),p=ad(a,ml(u,o.u0)),q=ad(a,ml(u,o.u1)),mid=(Math.min(...lay.map(l=>l.lo))+Math.max(...lay.map(l=>l.hi)))/2*sgn,bx=box(p,q,mid-12,mid+12,0,1);
        if(bx)push(prism('glass',bx,[],zf+o.sill,zf+Math.min(o.head,zw1-zf),{name:`유리 ${wn&&wn.win?wn.win.room:''}`,fl:f,ln:lnW,thin:1,unit:wn&&wn.win&&wn.win.sub||undefined}))})})});
    /* W15-3b (D-701): 입면 베이 돌출 발코니 (doc.bay 'proj' · S11c 자동) = 바닥판 150 + 바깥 난간, 깊이 = 외피 앞 깊이 (없으면 1200) */
    if(BW)BW.bal.forEach(bl=>{if(bl.f!==f)return;const u=unitByKey[bl.key];if(!u||uh(u)<f)return;const a=bl.p,b=bl.q,t=unit(sub(b,a)),m=mul(add(a,b),.5);let n={x:t.y,y:-t.x};const tp=add(m,mul(n,500)),out=bl.side==='street'?!inPoly(tp,G.outer):inPoly(tp,G.inner);if(!out)n=mul(n,-1);const dp=(typeof envF==='function'&&envF())||1200,P=[a,b,add(b,mul(n,dp)),add(a,mul(n,dp))].map(toP);push(prism('slab',P,[],zf-150,zf,{name:`${f}F 베이 돌출 발코니 판`,fl:f,u:u.key}));const ra=toP(add(a,mul(n,dp))),rb=toP(add(b,mul(n,dp))),rx=box(ra,rb,-DIM.railT/2,DIM.railT/2,0,1);if(rx)push(prism('rail',rx,[],zf,zf+DIM.rail,{name:'난간 베이 돌출',fl:f,ln:u.core,blk:'RAIL-GLASS-1200x1200'}))});
    /* 발코니 난간 (W5 balcApply: floorMask 층만) */
    if(BAL&&BAL.balcs)BAL.balcs.forEach(bl=>{const u=unitByKey[bl.key];if(!u||uh(u)<f)return;if(bl.floorMask&&bl.floorMask.length&&!bl.floorMask.includes(f))return;(bl.railSegs||[]).forEach(sg=>{const a=toP(sg[0]||sg.a),b=toP(sg[1]||sg.b),bx=box(a,b,-DIM.railT/2,DIM.railT/2,0,1);if(bx)push(prism('rail',bx,[],zf,zf+DIM.rail,{name:`난간 ${bl.kind}`,fl:f,ln:u.core,blk:'RAIL-GLASS-1200x1200'}))})})}
  /* 7. 지붕 (W6: 경사 = 처마 · 용마루 띠 SlopedPrism 삼각형 + 박공 삼각벽, 평 = 테라스 550 + 난간 1200) */
  /* 7v2. 지붕 v2 (R2–R5 main, D-603): 위젯 roof3Model() = 칸 면 · 코어 조각 (r.zf = 지붕 밑면 높이) · 윤곽 벽 · 단차 벽 · EV 탑 · 테라스 데크. 옛 처마 · 용마루 띠 (l.slope · l.eaves)는 v2에 없음.
     지붕 판 = 조각마다 ROOF_ASM 경사 겹 (밑면 zf에서 위로 450) + 1겹 대체물, 최상층 위 벽 = 윤곽 벽 중 그 고체 최상층 천장 (zTop) 위 부분만 200 두께 (안쪽), 천창 = 칸 면 위 유리 */
  const M3=RP&&RP.v===2?safe(()=>roof3Model(),null):null;
  if(M3){const own2th=o=>{const u=unitByKey[o];if(u)return lineTheme(u.core);const c=/^c(\d+)$/.exec(o||'');return c?lineTheme(+c[1]):'T1'},own2ln=o=>{const u=unitByKey[o];if(u)return u.core;const c=/^[ct](\d+)$/.exec(String(o||''));return c?+c[1]:null},solidOf=new Map(M3.solids.map(x=>[x.key,x]));
    /* 엔진 칸 면 다각형에 폭 0 가시 (같은 선을 나갔다 돌아옴, 예시 1608:1 칸 17)가 있으면 메쉬가 안 닫힘 → 같은 점 · 180° 꺾임 점을 지움 (D-603, 엔진 쪽은 그대로) */
    const despike=P=>{let Q=P.slice(),ch=true;while(ch&&Q.length>=3){ch=false;for(let i=0;i<Q.length;i++){const a=Q[(i+Q.length-1)%Q.length],b=Q[i],c=Q[(i+1)%Q.length],u=sb(b,a),v=sb(c,b);if(ln(u)<1||(Math.abs(cr(u,v))<1e-3*ln(u)*ln(v)+1e-6&&dt(u,v)<0)){Q.splice(i,1);ch=true;break}}}return Q.length>=3&&Math.abs(polyArea(Q))>1e4?Q:null};
    M3.roofs.forEach((r,ri)=>{const P=despike(r.P.map(toP));if(!P)return;const th=own2th(r.own),rl=own2ln(r.own),g='roof2:'+ri,nm=`지붕 v2 ${r.core!=null?'코어 '+r.core:r.own}${r.bay!=null?' · 칸 '+r.bay:''}`;let o0=0;
      ROOF_ASM.pitched.forEach(([lay,t,nn])=>{const a0=o0,a1=o0+t;push(sloped(lay,P,[],p=>r.zf(p)+a0,p=>r.zf(p)+a1,{name:`${nm} · ${nn} ${t}`,theme:lay==='fin_roof'?th:null,roof:'pitched',ln:rl,grp:g}));o0=a1});
      const o=sloped('fin_roof',P,[],p=>r.zf(p),p=>r.zf(p)+DIM.roofPit,{name:nm+' (1겹)',theme:th,roof:'pitched',ln:rl,grpM:g});if(o)LT.push(o)});
    const seg=(q,lo0,nm,lay,th)=>{/* q = 세운 사각형 [p0 아래, p1 아래, p1 위, p0 위] (r3ClipZ 뒤 점 수가 다를 수 있음 → 변 양끝 높이로 줄임) */const qa=q.a||q.P[0],qb=q.b||q.P[1],a=V2(qa.x,qa.y),b=V2(qb.x,qb.y),u=sb(b,a),L=ln(u);if(L<20)return;
      const at=pt=>dt(sb(pt,a),u)/(L*L),lo=[1e18,1e18],hi=[-1e18,-1e18];q.P.forEach(pt=>{const k=at(pt)<0.5?0:1;lo[k]=Math.min(lo[k],pt.z);hi[k]=Math.max(hi[k],pt.z)});if(lo[0]>1e17||lo[1]>1e17)return;
      const zl=[Math.max(lo[0],lo0),Math.max(lo[1],lo0)];if(hi[0]-zl[0]<5&&hi[1]-zl[1]<5)return;const n=V2(q.n.x,q.n.y),sg=cr(u,n)>0?-1:1,Q=box(a,b,sg>0?0:-DIM.gable,sg>0?DIM.gable:0,0,1);if(!Q)return;
      const z=(pt,arr)=>{const x=Math.max(0,Math.min(1,at(pt)));return arr[0]+(arr[1]-arr[0])*x};push(sloped(lay,Q,[],pt=>z(pt,zl),pt=>Math.max(z(pt,zl)+1,z(pt,hi)),{name:nm,theme:th,ln:own2ln(String(q.own||'').replace(/^t/,'c')),misc:1}))};
    /* W-C4 ① (D-704): 윤곽 벽은 엔진이 변을 ≤ 1.2m 조각으로 나눠 높이를 잼 (예시 449조각) → 같은 고체 · 같은 재료 띠 · 한 직선 위에서 이어지고 위 · 아래 높이가 한 직선 (이음점 오차 ≤ 20mm)인 조각을 한 개체로 합침 (조각마다 윤곽 9선 → 변마다 하나). 끄기 RP.noWallMerge */
    const wEnds=w=>{const qa=w.a||w.P[0],qb=w.b||w.P[1],a=V2(qa.x,qa.y),b=V2(qb.x,qb.y),u=sb(b,a),L=ln(u);if(L<20)return null;const lo=[1e18,1e18],hi=[-1e18,-1e18];w.P.forEach(pt=>{const k=dt(sb(pt,a),u)/(L*L)<0.5?0:1;lo[k]=Math.min(lo[k],pt.z);hi[k]=Math.max(hi[k],pt.z)});return lo[0]>1e17||lo[1]>1e17?null:{a,b,L,lo,hi}};
    const mergeW=W=>{if(RP.noWallMerge||(typeof self!=="undefined"&&self.W8_NOMERGE))return W;const out=[],C=new Map(),emit=c=>out.push(c.n>1?{P:[{x:c.a.x,y:c.a.y,z:c.lo[0]},{x:c.b.x,y:c.b.y,z:c.lo[1]},{x:c.b.x,y:c.b.y,z:c.hi[1]},{x:c.a.x,y:c.a.y,z:c.hi[0]}],a:c.a,b:c.b,n:c.w.n,own:c.w.own,st:c.w.st,merged:c.n}:c.w);
      /* 조각은 재료 띠마다 번갈아 나옴 (조각 i의 띠 1 · 2 …) → 열쇠 (고체 · 띠) 마다 이어 붙임 */
      W.forEach(w=>{const e=w.st&&w.st.slice(0,2)==='w:'?wEnds(w):null;if(!e){out.push(w);return}const key=w.own+'|'+w.st,cur=C.get(key);
        if(cur&&ln(sb(e.a,cur.b))<1){const u0=sb(cur.b,cur.a),u1=sb(e.b,e.a),L0=ln(u0);if(Math.abs(cr(u0,u1))<1e-3*L0*e.L&&dt(u0,u1)>0&&Math.abs(e.lo[0]-cur.lo[1])<5&&Math.abs(e.hi[0]-cur.hi[1])<5){const k=L0/(L0+e.L),ok=[0,1].every(j=>{const A=j?cur.hi:cur.lo,B=j?e.hi:e.lo;return Math.abs(A[0]+(B[1]-A[0])*k-A[1])<=20});if(ok){C.set(key,{...cur,b:e.b,lo:[cur.lo[0],e.lo[1]],hi:[cur.hi[0],e.hi[1]],n:cur.n+1});return}}}
        if(cur)emit(cur);C.set(key,{w,a:e.a,b:e.b,lo:e.lo,hi:e.hi,n:1})});C.forEach(emit);return out};
    /* D-731: 평지붕 금속 파라펫 (D-720 · D-721) — 엔진은 면 (바깥 · 안쪽 · 두겁)만 줌, 3D는 고체로: 바깥 면 ~ 안쪽 면 사이 사각기둥 (슬래브 → 두겁 아래) + 두겁 판 (안쪽 경사 그대로, 두께 = 엔진 두겁 높이). 예전에는 own 'para'가 고체 표에 없어 통째로 빠졌음 */
    M3.walls.forEach(w=>{if(!w.para||!w.body||!w.st||w.st.slice(0,2)!=='w:')return;const B=w.body,P=[w.a,w.b,B.i1,B.i0].map(p=>toP(V2(p.x,p.y)));if(Math.abs(polyArea(P))<1e3)return;const th=w.st.slice(2);push(prism('fin_wall',polyArea(P)>0?P:P.slice().reverse(),[],w.fl[0],B.z1,{name:'파라펫 (평지붕)',theme:null,mat:th,ln:B.ln,misc:1,para:1}))});
    M3.faces.forEach(f=>{if(f.st!=='cop'||f.P.length<3)return;const P=f.P.map(p=>toP(V2(p.x,p.y))),zs=f.P.map(p=>p.z),Q=polyArea(P)>0?P:P.slice().reverse(),zOf=p=>{let bi=0,bd=1e18;P.forEach((q,i)=>{const d=dist(p,q);if(d<bd){bd=d;bi=i}});return zs[bi]};push(sloped('fin_roof',Q,[],p=>zOf(p)-50,p=>zOf(p),{name:'파라펫 두겁',misc:1,para:1}))});
    mergeW(M3.walls).forEach(w=>{const x=solidOf.get(w.own);if(w.st&&w.st.slice(0,2)==='w:'){if(!x)return;const zt=M3.zTop(x.h)-(x.h<FL.n?DIM.resFin+DIM.resSlab:0);   /* 벽 윗끝 (위 7. 벽 top과 같게) */seg(w,zt,`지붕 v2 최상층 위 벽 ${w.own}`,'fin_wall',x.th||own2th(w.own))}
      else if(w.st==='tower')seg(w,-1e9,w.step?`지붕 v2 단차 벽 ${w.own}`:`EV 탑 벽 ${w.own}`,'fin_roof',own2th(String(w.own).replace(/^t/,'c')))});
    M3.faces.forEach(f=>{const P=f.P.map(toP),z=f.P[0].z;if(f.st==='tower')push(prism('fin_roof',P,[],z-DIM.gable,z,{name:`EV 탑 지붕 ${f.own}`,ln:own2ln(String(f.own||'').replace(/^t/,'c')),misc:1}));else if(f.st==='deck')push(prism('ffin',P,[],z-DIM.pubFin,z,{name:`테라스 데크 ${f.own}`,ln:own2ln(f.own),roof:'deck'}))});
    (RP.lines||[]).forEach(l=>(l.sky||[]).forEach(sk=>{const P=sk.P.map(toP),c=P.reduce((a,p)=>ad(a,ml(p,1/P.length)),V2(0,0)),r=M3.roofs.find(r=>inPoly(c,r.P));if(!r)return;push(sloped('glass',P,[],p=>r.zf(p)+DIM.roofPit,p=>r.zf(p)+DIM.roofPit+30,{name:`천창 (지붕 v2) ${sk.key}`,thin:1,ln:l.i,roof:'sky'}))}))}
  /* W15-R ② (D-686 G9): 옛 지붕 (처마 · 용마루 띠 · hEave 2400)은 roofv2가 없을 때만 (v1 문서), roofv2면 칸 면만 */(!M3&&RP&&RP.v!==2&&RP.lines||[]).forEach(l=>{const zF=FL.list[l.h-1].z,th=lineTheme(l.i);
    if(l.roof==='pitched'&&l.eaves&&l.eaves.length===2&&l.ridge&&l.ridge.length>1){const e0=l.eaves[0].map(toP),e1=l.eaves[1].map(toP),rg=l.ridge.map(toP),sl=l.slope,hE=sl.hEave||2400,vR=sl.vR,hR=sl.h(vR),h1=sl.h(d);
      const zE0=zF+sl.h(0),zR=zF+hR,zE1=zF+h1,n=Math.min(e0.length,rg.length,e1.length);
      /* 경사 판 (W8-2 고침): 지붕선이 여러 변에 걸치면 처마 · 용마루 점이 꺾인 곳에서 띠 밖으로 튐 → 한 다각형으로 이으면 꼬여 중정을 덮는 판이 생김.
         → 직선 구간 (run)마다 사각형 하나, 꺾인 곳은 이웃 구간 선끼리 교점 (이등분선 마이터, roof-cat cornerMiterRule)에서 맞붙임 */
      const runs=[];{let st=0;const dirOf=k=>{const d=sb(rg[k+1],rg[k]);return ml(d,1/(ln(d)||1))};for(let k=1;k<n;k++){const brk=k===n-1?false:(ln(sb(rg[k+1],rg[k]))>1500||dt(dirOf(k),dirOf(k-1))<0.996||ln(sb(e0[k+1],e0[k]))>1500||ln(sb(e1[k+1],e1[k]))>1500);if(brk){runs.push([st,k]);st=k+1}}runs.push([st,n-1]);for(let r=runs.length-1;r>=0;r--)if(runs[r][1]<=runs[r][0])runs.splice(r,1);/* 점 하나 구간 (꺾인 곳 건너뛰는 점) 버림 */}
      const lineX=(a,b,c,d)=>{const r=sb(b,a),q=sb(d,c),den=cr(r,q);if(Math.abs(den)<1e-9)return null;const t=cr(sb(c,a),q)/den;return ad(a,ml(r,t))};
      const ends=(L,ri)=>{const [a,b]=runs[ri];let p0=L[a],p1=L[b];if(b===a){return null}
        if(ri>0){const [pa,pb]=runs[ri-1];if(pb>pa){const x=lineX(L[a],L[b],L[pa],L[pb]);if(x)p0=x}}if(ri<runs.length-1){const [na,nb]=runs[ri+1];if(nb>na){const x=lineX(L[a],L[b],L[na],L[nb]);if(x)p1=x}}return [p0,p1]};
      const patch=(A,Bp,zA,zB,nm)=>{const g0='roof:'+l.key+':'+nm;runs.forEach((_,ri)=>{const ea=ends(A,ri),eb=ends(Bp,ri);if(!ea||!eb)return;let P=[ea[0],ea[1],eb[1],eb[0]];/* 뾰족 모서리는 링 바깥선이 베벨로 잘려 있음 → 판을 바깥선 (볼록)으로 자름 */if(isConvex(outer))P=clipConvex(P,outer);if(!P)return;const dl=(p,q0,q1)=>{const u=sb(q1,q0),L=ln(u)||1;return Math.abs(cr(u,sb(p,q0)))/L},zz=p=>{const da=dl(p,ea[0],ea[1]),db=dl(p,eb[0],eb[1]);return zA+(zB-zA)*(da/((da+db)||1))};/* 두 선 사이 직선 보간 (바깥선에서 잘린 점도 판 평면 위) */
        const g=g0+':'+ri,nm2=runs.length>1?`${nm} ${ri+1}/${runs.length}`:nm;let o0=0;ROOF_ASM.pitched.forEach(([lay,t,nn])=>{const a0=o0,a1=o0+t;push(sloped(lay,P,[],p=>zz(p)+a0,p=>zz(p)+a1,{name:`${nm2} · ${nn} ${t}`,theme:lay==='fin_roof'?th:null,line:l.key,ln:l.i,roof:'pitched',grp:g}));o0=a1});
        const o=sloped('fin_roof',P,[],p=>zz(p),p=>zz(p)+DIM.roofPit,{name:nm2+' (1겹)',theme:th,line:l.key,ln:l.i,roof:'pitched',grpM:g});if(o)LT.push(o)})};
      patch(e0,rg,zE0,zR,`경사지붕 ${l.key} (처마→용마루)`);patch(rg,e1,zR,zE1,`경사지붕 ${l.key} (용마루→처마)`);
      /* 박공 삼각벽 (양 끝): 처마 a · 용마루 r · 처마 c를 꼭짓점으로 (삼각형 윗면이 평면 두 장), 바닥 = 처마 높이 − 1 */[0,n-1].forEach(j=>{const a=e0[j],r=rg[j],c=e1[j],u=sb(c,a);if(ln(u)<1)return;const t=ml(V2(-u.y,u.x),DIM.gable/ln(u)/2),rr=dt(sb(r,a),u)/dt(u,u),rp=ad(a,ml(u,rr)),Q=[ad(a,t),ad(rp,t),ad(c,t),sb(c,t),sb(rp,t),sb(a,t)];
        const zg=p=>{const x=Math.max(0,Math.min(1,dt(sb(p,a),u)/dt(u,u)));return zF+(x<=rr?sl.h(0)+(hR-sl.h(0))*(rr>0?x/rr:1):hR+(h1-hR)*((x-rr)/(1-rr||1)))};
        push(sloped('fin_wall',Q,[],zF+Math.min(sl.h(0),h1)-1,zg,{name:`박공 삼각벽 ${l.key}`,theme:th,mat:'SSL',line:l.key,ln:l.i,misc:1}))});
      (l.sky||[]).forEach(s=>{const P=s.P.map(toP),c=P.reduce((a,p)=>ad(a,ml(p,1/P.length)),V2(0,0)),v=sl.h? s.v0:0;push(inst(s.blk||`WIN-SKY-${s.W}x${s.D}`,P[0],Math.atan2(P[1].y-P[0].y,P[1].x-P[0].x),zF+sl.h((s.v0+s.v1)/2)+DIM.roofPit,'glass',{poly:P,z1:zF+sl.h((s.v0+s.v1)/2)+DIM.roofPit+30,name:'Flush 천창 (경사 밀착)'}))})}
    else{const zt=zF+FL.list[l.h-1].H;units.filter(u=>u.core===l.i&&uh(u)===l.h).forEach(u=>unitPolys(u).forEach(P=>{const Q=P.map(toP);{const zb=zt-DIM.resFin-DIM.resSlab,g='terr:'+l.key+':'+(gN++);let o0=0;ROOF_ASM.flat.forEach(([lay,t,n])=>{push(prism(lay,Q,[],zb+o0,zb+o0+t,{name:`평지붕 테라스 ${l.key} · ${n} ${t}`,theme:lay==='fin_roof'?th:null,line:l.key,ln:l.i,roof:'terrace',grp:g}));o0+=t});
          const o=prism('fin_roof',Q,[],zb,zb+DIM.roofTer,{name:`평지붕 테라스 550 ${l.key} (1겹)`,theme:th,line:l.key,ln:l.i,roof:'terrace',grpM:g});if(o)LT.push(o)}
        for(let i=0;i<Q.length;i++){const bx=box(Q[i],Q[(i+1)%Q.length],0,DIM.railT,0,1);if(bx&&ln(sb(Q[i],Q[(i+1)%Q.length]))>600)push(prism('rail',bx,[],zt-DIM.resFin-DIM.resSlab+DIM.roofTer,zt-DIM.resFin-DIM.resSlab+DIM.roofTer+DIM.rail,{name:'테라스 난간 1200',ln:l.i,misc:1}))}}))}});
  /* 8. 파사드 서브-모듈 블록 (W6 facadeSubModGen, 층마다 주호가 있는 층) */
  const FS=safe(()=>facadeSubModGen(),null);if(FS)FS.bays.forEach(bay=>{const u=unitByKey[bay.key];if(!u)return;const p=toP(bay.p),q=toP(bay.q),t=ml(sb(q,p),1/ln(sb(q,p))),rot=Math.atan2(t.y,t.x);let x0=0;
    /* D-731: 파사드 칸 (W6 facadeSubModGen)과 벽 창 (bayWinsNow, D-701)이 서로 다른 원천 → 창 틀이 개구부에서 ~550 어긋나고 막힌 판 (U_WALL)이 창을 가림. 3D는 층마다 이 칸 선 위 실제 창에 맞춤:
       창 단위 (U_WIN* · WIN-FULL) = 겹치는 창의 자리 · 폭으로 옮김 (창이 없으면 뺌), 막힌 · 환기 · 채움 · 루버 단위가 창과 겹치면 뺌. 오리엘 · 로지아 · 발코니 단위는 그대로. 끄기 doc.P.facSnap = 0 */
    const snap=+doc.P.facSnap!==0&&BW,tw=unit(sub(bay.q,bay.p)),isWinU=(un,bk)=>/^U_WIN/.test(un)||/^WIN-FULL/.test(bk),keepU=un=>/U_ORIEL|U_LOG|U_BALC/.test(un);
    const winsOn=f=>((BW&&BW.byF[f])||[]).map(x=>{const da=Math.abs(cr(tw,sub(x.pa,bay.p))),db=Math.abs(cr(tw,sub(x.pb,bay.p)));if(da>60||db>60)return null;const s0=dt(sub(x.pa,bay.p),tw),s1=dt(sub(x.pb,bay.p),tw);return {s0:Math.min(s0,s1),s1:Math.max(s0,s1)}}).filter(Boolean);
    const segs=bay.units.map((un,i)=>{const s0=x0;x0+=bay.ws[i];return {un,i,s0,s1:x0}});
    for(let f=FL.base;f<=uh(u);f++){const WN=snap?winsOn(f):null,used=new Set();segs.forEach(sg=>{const un=sg.un,bk=bay.blk[sg.i];let s0=sg.s0,w=bay.ws[sg.i],blk=bk;
      if(WN&&!keepU(un)){const ov=WN.filter(x=>Math.min(x.s1,sg.s1)-Math.max(x.s0,sg.s0)>50);if(isWinU(un,bk)){const x=ov.find(x=>!used.has(x));if(!x)return;used.add(x);s0=x.s0;w=Math.round(x.s1-x.s0);blk=bk.replace(/\d+$/,String(w))}else if(ov.length)return}
      push(inst(blk,ad(p,ml(t,s0)),rot,FL.list[f-1].z,'frame',{w,unit:un,nOut:toP(bay.nOut),fl:f,bay:bay.id,theme:bay.theme,oriel:un==='U_ORIEL'?bay.oriel:null}))})}});
  /* 9. 주변 건물 (맥락) */
  /* D-734: 조경 (7단계 화면 = 내부 8) — 계산된 것만 (LAND), 새 계산 안 일으킴 */try{if(typeof landObjs==='function')landObjs().forEach(o=>push(o))}catch(e){}
  if(typeof BLDG!=='undefined')BLDG.forEach(b=>{if(b.p&&b.p.length>=3)push(prism('context',b.p.map(toP),[],0,(b.f||1)*3000,{name:`주변 ${b.f||1}층`}))});
  /* W8-4 (D-604): 최상층 벽 · 유리 윗면이 v2 지붕 밑면 (r.zf)을 뚫던 것 (예시 146개, 처마 쪽 최대 3.0m) → 벽 가운데점이 든 지붕 조각 (벽 밑보다 100 넘게 높은 것 중 가장 낮은 것)의 밑면으로 윗면을 경사지게 자름 */
  /* W11 F3 (D-619): 가운데점 한 곳 → 꼭짓점마다 그 점이 든 지붕 조각 (벽 밑보다 100 넘게 높은 것 중 가장 낮은 것)의 밑면 높이 (용마루 · 골을 걸친 벽이 옆 조각을 뚫던 것). 꼭짓점이 어느 조각에도 안 들면 가운데점 조각 */
  if(M3){const cutTop=o=>{if(!o||o.t!=='prism'||(o.wall==null&&o.lay!=='glass')||typeof o.z1!=='number')return o;const c=o.P.reduce((a,p)=>ad(a,ml(p,1/o.P.length)),V2(0,0)),z0=o.z0,z1=o.z1;
      const low=(p,Q)=>{let zr=1e18;Q.forEach(q=>{if(!inPoly(p,q.P))return;const z=q.zf(p);if(z>z0+100&&z<zr)zr=z});return zr};
      const cand=M3.roofs.filter(q=>inPoly(c,q.P)||o.P.some(p=>inPoly(p,q.P)));if(!cand.length)return o;let r0=null,zc=1e18;cand.forEach(q=>{if(!inPoly(c,q.P))return;const z=q.zf(c);if(z>z0+100&&z<zc){zc=z;r0=q}});
      const f=p=>{const z=low(p,cand);return z<1e17?z:r0?r0.zf(p):1e18};if(o.z1<=Math.min(...o.P.map(f))+5)return o;
      return {...o,t:'sloped',z0,z1:p=>Math.max(z0+1,Math.min(z1,f(p))),roofCut:1}};
    for(let i=0;i<O.length;i++)O[i]=cutTop(O[i]);for(let i=0;i<LT.length;i++)LT[i]=cutTop(LT[i])}
  /* W-C2 (D-689 G1–G7): 그룹 = 부위 × 층 × 라인 × 등급 (개체 하나 = 그룹 하나). 블록 인스턴스 · 대지 · 맥락 = 그룹 밖 */
  const pad=f=>String(f).padStart(2,'0')+'F',zOf=o=>{const z=o.z0;return typeof z==='function'?Math.min(...o.P.map(p=>z(p))):z};
  const lvAt=z=>{let r=LV.L[0];LV.L.forEach(l=>{if(z>=l.z-1)r=l});return r};
  const grpOf=o=>{if(!o||o.t==='block')return null;const lay=o.lay;if(GRP_SITE[lay]&&!(lay==='paving'&&o.fl))return null;const gr=GRP_GRADE[lay]||'INT',L=o.ln!=null&&isFinite(o.ln)?'L'+(o.ln+1):'X';
    if(o.core!=null)return `CORE-${o.core+1}-${gr==='ENV'?'STR':gr==='INT'||o.int?'INT':'STR'}`;
    if(o.misc||lay==='rail'||/외부계단|기단 반외부|포럼/.test(o.name||''))return `MISC-${(()=>{const l=lvAt(zOf(o));return l.kind==='base'?l.key:pad(l.f)})()}-${L}`;
    if(o.roof)return `ROOF-${L}-${gr}`;
    let f=o.fl;if(f==null){const l=lvAt(zOf(o));if(l.kind==='base')return `${l.key}-${gr}`;f=l.f}
    if(f<FL.base)return `PUB-${f}F-${gr}`;
    if(o.ln==null&&o.u!=null&&unitByKey[o.u])return grpOf({...o,ln:unitByKey[o.u].core});
    const part=lay==='slab'||lay==='ffin'||lay==='cfin'?'SLAB':o.wall!=null||lay==='glass'||lay==='insul'||lay==='fin_wall'||lay==='rc'||lay==='part'?'WALL':null;
    return part?`${part}-${pad(f)}-${L}-${gr}`:`MISC-${pad(f)}-${L}`};
  O.forEach(o=>{if(o)o.g=grpOf(o)});LT.forEach(o=>{if(o)o.g=grpOf(o)});
  const lv=LV.L.map(x=>({key:x.key,z:x.z,H:x.H,kind:x.kind}));lv.push({key:'ROOF',z:FL.Htot,H:0,kind:'roof'});
  return {unit:'mm',objs:O,lite:LT,warn:W.concat(CI.warn),ci:CI,levels:lv,low:zLow,top:FL.Htot,contours:K,step,site,outer,inner,bOut,secLines:secLines()}}
/* ---------- 단면선 (doc.secLines, 없으면 A-A' = e3 → e1 횡단, B-B' = e0 → e2 종단) ---------- */
function secLines(){const L=Array.isArray(doc.secLines)&&doc.secLines.length?doc.secLines:defaultSec();return L.map((s,i)=>({name:s.name||String.fromCharCode(65+i)+"–"+String.fromCharCode(65+i)+"'",a:toP(s.a),b:toP(s.b)}))}
function defaultSec(){const S0=sitePoly.map(toP),n=S0.length;if(n<4)return [];const mid=i=>ml(ad(S0[i%n],S0[(i+1)%n]),.5),c=G.inner&&G.inner.length?centroid(G.inner):centroid(S0),ext=(p,q)=>{const u=ml(sb(q,p),1/ln(sb(q,p)));return [sb(p,ml(u,3000)),ad(q,ml(u,3000))]};
  /* e3 = 변 3 (S[3]→S[0]) ↔ e1 = 변 1, e0 ↔ e2: 각 변 가운데 → 중정 중심 지나 반대 변 쪽 */
  const AA=ext(mid(3),ad(c,sb(c,mid(3)))),BB=ext(mid(0),ad(c,sb(c,mid(0))));return [{name:"A–A'",a:AA[0],b:AA[1]},{name:"B–B'",a:BB[0],b:BB[1]}]}
/* ---------- 메쉬 (원형 → 삼각형, 블록은 정의를 풀어 놓음) ---------- */
const BDEF=new Map();
/* W15-4 (D-680 E4 · D-681 ②): 3D 디테일 단계 D1 매스 · D2 입단면 (기본). 창호 정의 이름 끝 -D1 / -D2, 정의는 단계별 캐시 (BDEF 키), 인스턴스는 자리 + 정의 키만 → 단계 바꿔도 인스턴스 수 · 자리 같음 */
function w8Lod(){return typeof doc!=='undefined'&&doc&&doc.P&&+doc.P.w8lod===1?1:2}
function w8IsWin(n){return !/^(COL|EV-|STAIR|WIN-SKY)/.test(n||'')}
function w8DN(n){return w8IsWin(n)?n+'-D'+w8Lod():n}
function blockGeom(o){/* 블록 정의 (로컬: x = 진행, y = 바깥 법선 쪽, z = 위) — 표준 규격에서 바로 (자투리는 블록 밖 개별 Brep) */
  const n=o.def,tN=typeof netT==='function'?safe(()=>netT(),null):null,bk=n+'|'+(tN?tN.fo+'/'+tN.ext:'')+'|D'+w8Lod();if(BDEF.has(bk))return BDEF.get(bk);let g=[];const B=(x0,x1,y0,y1,z0,z1,lay)=>g.push({P:[V2(x0,y0),V2(x1,y0),V2(x1,y1),V2(x0,y1)],z0,z1,lay});
  let m;if((m=/^COL-RC-(\d+)x(\d+)-(\d+)/.exec(n)))B(-m[1]/2,m[1]/2,-m[2]/2,m[2]/2,0,+m[3],'col');
  else if((m=/^EV-STD-(\d+)x(\d+)/.exec(n)))RES.DEF.ev.stdSolid(+m[1],+m[2]).forEach(e=>g.push({P:e.P.map(q=>V2(q.x,q.y)),z0:e.z0,z1:e.z1,lay:e.lay}));   /* W15-E0: EV = RES.DEF.ev */
  else if((m=/^EV-DOOR-(\d+)x(\d+)/.exec(n)))RES.DEF.ev.doorSolid().forEach(e=>g.push({P:e.P.map(q=>V2(q.x,q.y)),z0:e.z0,z1:e.z1,lay:e.lay}));   /* W-C2 (D-689 C5) → W15-E0: RO = 문 + 틀 × 2, 로컬 y+ = 샤프트 벽 안쪽 (RES.DEF.ev.door) */
  else if(/^STAIR-U-/.test(n)&&o.st){/* W-C2 (D-689 C1 · C2): 로컬 x = 계단실 긴 변 (출발 끝 0), y = 폭 (레인 0 = 0 … (W − gap)/2, 레인 1 = 나머지), z = 이 층 바닥 0.
      플라이트 k: 레인 k%2, 짝수 = +x · 홀수 = −x, 단 = 상자 (윗면 z_i, 밑 = 앞 단 윗면 − 150), 중간 참 200 (온 폭), 난간 판 40 × 900 = 레인 사이 틈 가운데 kr 단마다 한 토막 (kr ≥ 2, 블록 솔리드 ≤ 30이 되게) */
    const t=o.st,lw=(t.W-t.gap)/2,run=t.L-2*t.land,nt=Math.max(1,t.n-1),td=run/nt,y=[[0,lw],[lw+t.gap,t.W]],ym=lw+t.gap/2;
    for(let k=0;k<t.nf;k++){const ln_=y[k%2],fw=k%2===0,zs=k*t.fl,X=i=>fw?[t.land+(i-1)*td,t.land+i*td]:[t.L-t.land-i*td,t.L-t.land-(i-1)*td];
      for(let i=1;i<=nt;i++){const [x0,x1]=X(i);B(x0,x1,ln_[0],ln_[1],zs+(i-1)*t.r-150,zs+i*t.r,'stair')}
      if(k<t.nf-1){const atEnd=fw;B(atEnd?t.L-t.land:0,atEnd?t.L:t.land,0,t.W,zs+t.fl-200,zs+t.fl,'stair')}
      const kr=Math.max(2,Math.ceil(nt/Math.max(1,Math.floor((30-t.nf*nt-(t.nf-1))/t.nf))));for(let i=1;i<=nt;i+=kr){const j=Math.min(nt,i+kr-1),[a0,a1]=X(i),[b0,b1]=X(j);B(Math.min(a0,b0),Math.max(a1,b1),ym-20,ym+20,zs+i*t.r,zs+j*t.r+900,'rail')}}}
  else if((m=/^WIN-SKY-(\d+)x(\d+)/.exec(n))){const w=+m[1],dd=+m[2];B(0,w,0,60,0,30,'frame');B(0,w,dd-60,dd,0,30,'frame');B(0,60,60,dd-60,0,30,'frame');B(w-60,w,60,dd-60,0,30,'frame');B(60,w-60,60,dd-60,10,22,'glass')}
  else{/* W15-E0 (D-693 · DB5): 창호 3D = RES.DEF.win.solid (평면 정의를 세운 것, 같은 키 → 평면 조각 = 3D를 z_cut에서 자른 고리). 로컬 y = 인스턴스 원점 (벽 선) 바깥 쪽, 평면 y = 벽 겹 가운데 0 → 옮김 = 바깥 거리 − T/2 */
    const c=RES.DEF.win.code(n,o),T=tN?tN.fo+tN.ext:RES.ASM.wallT,dy=(tN?tN.fo:T/2)-T/2;
    if(c)RES.DEF.win.solid(c.code,c.W,T,c.q,c.full||/U_BALC|U_LOG/.test(o.unit||'')).forEach(e=>g.push({P:e.P.map(q=>V2(q.x,q.y+dy)),z0:e.z0,z1:e.z1,lay:e.lay}))}
  /* W15-4 D1: 창호 = 같은 외곽 (bbox, 2D ±1mm) 상자 하나 (틀 겹) — 매스 보기 */
  if(w8Lod()===1&&w8IsWin(n)&&g.length>1){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;g.forEach(e=>{e.P.forEach(q=>{x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y)});z0=Math.min(z0,e.z0);z1=Math.max(z1,e.z1)});g=[];B(x0,x1,y0,y1,z0,z1,'glass')}
  BDEF.set(bk,g);return g}
function objMeshes(o){if(o.t==='mesh')return o.v&&o.v.length?[{m:{v:o.v,t:o.f},lay:o.lay,o}]:[];   /* D-734: 조경 메쉬 (land.js landObjs) */
  if(o.t==='prism'||o.t==='sloped'){const m=solidMesh(o.P,o.H,o.z0,o.z1);return m?[{m,lay:o.lay,o}]:[]}
  if(o.t==='block'){const g=blockGeom(o),c=Math.cos(o.rot),s=Math.sin(o.rot),nO=o.nOut,flip=nO&&(-s*nO.x+c*nO.y)<0?-1:1,tr=p=>V2(o.o.x+p.x*c-p.y*flip*s,o.o.y+p.x*s+p.y*flip*c);
    if(o.poly&&/^(COL|EV)/.test(o.def))return [{m:solidMesh(o.poly,[],o.z,o.z1),lay:o.lay,o}].filter(x=>x.m);
    return g.map(e=>{const m=solidMesh(e.P.map(tr),[],o.z+e.z0,o.z+e.z1);return m?{m,lay:e.lay,o}:null}).filter(Boolean)}
  return []}
/* 전체 메쉬 (기억) — N6b 색 바뀜은 여기 안 옴 */
/* mode: 'detail' (기본, 겹 나눔 = 단면 · .3dm 3겹) · 'lite' (겹 묶음 1겹 = 웹 3D 경량, SPEC §W8-5) · 'liteOnly' (1겹 대체물만) */
let MCACHE=null;
function liteObjs(Sc){return Sc.objs.filter(o=>!o.grp).concat(Sc.lite||[])}
function meshes(Sc,mode){Sc=Sc||scene();if(!Sc)return [];mode=mode||'detail';if(!MCACHE||MCACHE.S!==Sc)MCACHE={S:Sc};if(MCACHE[mode])return MCACHE[mode];
  const M=[],add=L=>L.forEach((o,i)=>objMeshes(o).forEach(x=>{x.i=i;M.push(x)}));if(mode==='lite'){const D=meshes(Sc,'detail').filter(x=>!x.o.grp);M.push(...D,...meshes(Sc,'liteOnly'))}else add(mode==='liteOnly'?Sc.lite||[]:Sc.objs);MCACHE[mode]=M;return M}
/* 닫힘 검사 (SelOpenPolysrf 대신): 메쉬마다 모든 변이 정확히 2번 (좌표 키) */
function openCount(Sc){let bad=0,tot=0;const ex=[];meshes(Sc).concat(meshes(Sc,'liteOnly')).forEach(x=>{tot++;const v=x.m.v,t=x.m.t,K=i=>Math.round(v[3*i]*10)+','+Math.round(v[3*i+1]*10)+','+Math.round(v[3*i+2]*10),E=new Map();
    for(let i=0;i<t.length;i+=3)for(let j=0;j<3;j++){const a=K(t[i+j]),b=K(t[i+(j+1)%3]);if(a===b)continue;const k=a<b?a+'|'+b:b+'|'+a;E.set(k,(E.get(k)||0)+1)}let o=0;E.forEach(c=>{if(c!==2)o++});if(o){bad++;if(ex.length<5)ex.push({name:x.o.name,lay:x.lay,odd:o})}});return {bad,tot,ex}}
/* ---------- 단면 (§AUDIT #7 sectionSlice): 수직 평면 A→B와 메쉬 삼각형 교차 → (t, z) 선분 → 고리. half-open 부호 (s > 0) (D-556 ⑤) ----------
   뒤 투영 (W8-2 정리, D-557): 보는 쪽 (s > 0)으로 깊이 opt.depth까지만 자름 (삼각형을 s ∈ [0, depth]로 클리핑), 보는 쪽을 향한 면만 (법선 · 보는 방향 < 0, 수평면 = 선으로 보여 버림),
   개체마다 묶어 먼 개체부터 (화가) — 면은 칠만, 선은 윤곽 (경계 · 꺾인 변 ≥ 20°)만. opt.skip(lay) = 뺄 레이어 (지반 · 맥락 끔) */
function sectionSlice(A,Bp,opt){opt=opt||{};const Sc=opt.scene||scene();if(!Sc)return null;A=toP(A);Bp=toP(Bp);const L=ln(sb(Bp,A)),u=ml(sb(Bp,A),1/L),nrm=V2(-u.y,u.x),D=opt.depth||15000,skip=opt.skip||(()=>false),M=opt.meshes||meshes(Sc).concat(meshes(Sc,'liteOnly'));
  const cut=[],groups=[],openEx=[];let nb=0,ne=0;chain.open=0;chain.tiny=0;M.forEach(x=>{chain.ex=[];const v=x.m.v,t=x.m.t,segs=[],nv=v.length/3;
    const S=new Float64Array(nv),T=new Float64Array(nv);for(let k=0;k<nv;k++){const px=v[3*k]-A.x,py=v[3*k+1]-A.y;S[k]=px*nrm.x+py*nrm.y;T[k]=px*u.x+py*u.y}
    const back=!opt.noBack&&!skip(x.lay,x.o)&&!x.o.grp,doCut=!x.o.grpM,faces=[],front=back?new Int8Array(t.length/3):null;
    for(let i=0;i<t.length;i+=3){const a=t[i],b=t[i+1],c=t[i+2],sa=S[a],sb_=S[b],sc=S[c];
      const pa=sa>0,pb=sb_>0,pc=sc>0;if(doCut&&(pa!==pb||pb!==pc)){const X=[],I=[a,b,c];for(let j=0;j<3;j++){const p=I[j],q=I[(j+1)%3];if((S[p]>0)!==(S[q]>0)){const k=S[p]/(S[p]-S[q]);X.push({t:T[p]+(T[q]-T[p])*k,z:v[3*p+2]+(v[3*q+2]-v[3*p+2])*k})}}if(X.length===2)segs.push(X)}
      if(!back)continue;if(Math.max(sa,sb_,sc)<=0||Math.min(sa,sb_,sc)>=D)continue;const n=triN(v,t,i,nrm);if(n.face>-0.02)continue;/* 뒷면 · 옆으로 선 면 (선으로만 보임) */
      if(Math.max(T[a],T[b],T[c])<-2000||Math.min(T[a],T[b],T[c])>L+2000)continue;
      const P=clipS([a,b,c].map(k=>({s:S[k],t:T[k],z:v[3*k+2]})),0,D);if(P.length<3)continue;front[i/3]=1;faces.push({P:P.map(p=>({t:p.t,z:p.z,s:p.s})),d:P.reduce((m,p)=>m+p.s,0)/P.length,n})}
    if(segs.length){const o0=chain.open,lps=chain(segs);if(chain.open>o0&&openEx.length<8)openEx.push({name:x.o.name,lay:x.lay,segs:segs.length,ex:chain.ex.slice(0,2)});const loops=lps.filter(lp=>lp.some(p=>p.t>=0&&p.t<=L));if(loops.length)cut.push({lay:x.lay,name:x.o.name,loops,kind:x.o.t,isCut:true})}
    if(faces.length){/* 윤곽선: 앞면 하나 이상에 붙은 변 중 경계 (짝 없음 · 짝이 뒷면) 또는 꺾인 변 (법선 차 ≥ 20°) */
      const K=k=>Math.round(v[3*k]*10)+','+Math.round(v[3*k+1]*10)+','+Math.round(v[3*k+2]*10),E=new Map();
      for(let i=0;i<t.length;i+=3)for(let j=0;j<3;j++){const p=t[i+j],q=t[i+(j+1)%3],kp=K(p),kq=K(q);if(kp===kq)continue;const key=kp<kq?kp+'|'+kq:kq+'|'+kp;let e=E.get(key);if(!e){e={p,q,f:[]};E.set(key,e)}e.f.push(i)}
      const edges=[];E.forEach(e=>{const fr=e.f.filter(i=>front[i/3]);if(!fr.length)return;let feat=e.f.length!==2||fr.length===1;if(!feat){const n1=triN(v,t,e.f[0],nrm),n2=triN(v,t,e.f[1],nrm);feat=n1.x*n2.x+n1.y*n2.y+n1.z*n2.z<0.94}if(!feat)return;
        const Q=clipSegS({s:S[e.p],t:T[e.p],z:v[3*e.p+2]},{s:S[e.q],t:T[e.q],z:v[3*e.q+2]},0,D);if(Q&&Math.hypot(Q[1].t-Q[0].t,Q[1].z-Q[0].z)>1)edges.push(Q.map(p=>({t:p.t,z:p.z,s:p.s})))});
      const dn=Math.min(...faces.map(f=>f.d));nb+=faces.length;ne+=edges.length;groups.push({lay:x.lay,name:x.o.name,o:x.o,faces,edges,d:dn,dMean:faces.reduce((m,f)=>m+f.d,0)/faces.length})}});
  groups.sort((a,b)=>b.d-a.d||b.dMean-a.dMean);
  /* 옛 형식 back (면 목록, 먼 것부터)도 남김 — DXF · 시험용 */const back=[];groups.forEach(g=>g.faces.forEach(f=>back.push({P:f.P,d:f.d,lay:g.lay,n:f.n})));
  return {A,B:Bp,L,depth:D,cut,groups,back,nBack:nb,nEdge:ne,openCutLoops:chain.open,openEx,tinyCut:chain.tiny,levels:Sc.levels,low:Sc.low,top:Sc.top}}
/* s ∈ [s0, s1] 띠로 다각형 · 선분 자르기 */
function clipS(P,s0,s1){const half=(Q,f)=>{const o=[];for(let i=0;i<Q.length;i++){const p=Q[i],q=Q[(i+1)%Q.length],ip=f(p)>=0,iq=f(q)>=0;if(ip)o.push(p);if(ip!==iq){const k=f(p)/(f(p)-f(q));o.push({s:p.s+(q.s-p.s)*k,t:p.t+(q.t-p.t)*k,z:p.z+(q.z-p.z)*k})}}return o};
  return half(half(P,p=>p.s-s0),p=>s1-p.s)}
function clipSegS(a,b,s0,s1){let k0=0,k1=1;const ds=b.s-a.s;if(Math.abs(ds)<1e-9){if(a.s<s0||a.s>s1)return null}else{let x=(s0-a.s)/ds,y=(s1-a.s)/ds;if(x>y)[x,y]=[y,x];k0=Math.max(k0,x);k1=Math.min(k1,y);if(k0>=k1)return null}
  const at=k=>({s:a.s+ds*k,t:a.t+(b.t-a.t)*k,z:a.z+(b.z-a.z)*k});return [at(k0),at(k1)]}
function triN(v,t,i,nrm){const a=t[i],b=t[i+1],c=t[i+2],ux=v[3*b]-v[3*a],uy=v[3*b+1]-v[3*a+1],uz=v[3*b+2]-v[3*a+2],wx=v[3*c]-v[3*a],wy=v[3*c+1]-v[3*a+1],wz=v[3*c+2]-v[3*a+2],nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,l=Math.hypot(nx,ny,nz)||1;return {x:nx/l,y:ny/l,z:nz/l,face:(nx*nrm.x+ny*nrm.y)/l}}
/* W11 F4 (D-619): 해시 (0.1mm 칸)가 어긋나면 ≤ 0.5mm 가장 가까운 남은 끝점으로 잇고, 끝 → 처음 ≤ 1.0mm로 닫힌 고리만 돌려줌 (열린 사슬 = chain.open 개수, isCut 안 함 · 1mm 안의 1–2점 찌꺼기 = chain.tiny, 버림) */
function chain(segs){const key=p=>Math.round(p.t*10)+','+Math.round(p.z*10),adj=new Map(),cell=p=>Math.floor(p.t)+','+Math.floor(p.z),grid=new Map();segs.forEach((s,i)=>[0,1].forEach(j=>{const k=key(s[j]);if(!adj.has(k))adj.set(k,[]);adj.get(k).push([i,j]);const g=cell(s[j]);if(!grid.has(g))grid.set(g,[]);grid.get(g).push([i,j])}));
  const used=new Uint8Array(segs.length),loops=[],d=(a,b)=>Math.hypot(a.t-b.t,a.z-b.z);let open=0;
  const near=p=>{let best=null,bd=0.5;const ct=Math.floor(p.t),cz=Math.floor(p.z);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)(grid.get((ct+a)+','+(cz+b))||[]).forEach(([k,j])=>{if(used[k])return;const e=d(p,segs[k][j]);if(e<=bd){bd=e;best=[k,j]}});return best};
  for(let i=0;i<segs.length;i++){if(used[i])continue;used[i]=1;const lp=[segs[i][0],segs[i][1]];let cur=segs[i][1],g=0;
    while(g++<segs.length){if(lp.length>=3&&d(cur,lp[0])<=1.0)break;const c=(adj.get(key(cur))||[]).find(([k])=>!used[k])||near(cur);if(!c)break;used[c[0]]=1;const nx=segs[c[0]][1-c[1]];if(key(nx)===key(lp[0])||d(nx,lp[0])<=1.0&&lp.length>=2){lp.push(nx);break}lp.push(nx);cur=nx}
    const last=lp[lp.length-1];if(lp.length<3&&d(last,lp[0])<=1.0){chain.tiny=(chain.tiny||0)+1;continue}/* 끝끼리 ≤ 1mm인 1–2점 조각 = 얇은 삼각형 찌꺼기 (넓이 0) → 버림 */if(lp.length>=3&&d(last,lp[0])<=1.0){lp.pop();if(lp.length>=3)loops.push(lp);else open++}else{open++;if(chain.ex&&chain.ex.length<8)chain.ex.push({n:lp.length,gap:Math.round(d(last,lp[0])),a:lp[0],b:last})}}
  chain.open=(chain.open||0)+open;return loops}
/* 입면 (D-556 ⑥, 실측 투영): 변 i 바깥에서 본 직교 투영 = 단면 없이 뒤쪽 투영만 (같은 메쉬) */
function elevation(i,opt){const Sc=scene();if(!Sc)return null;const P=Sc.outer,n=P.length;i=((i%n)+n)%n;const a=P[i],b=P[(i+1)%n],u=ml(sb(b,a),1/ln(sb(b,a))),out=area(P)>0?V2(u.y,-u.x):V2(-u.y,u.x),D=(opt&&opt.off)||3000;
  /* 보는 평면: 변에서 바깥으로 D (기본 3m — 돌출 발코니 앞, 이웃 건물 뒤에 서지 않게) 떨어진 선, 보는 방향 = 안쪽.
     W8-4 (D-606) 고침: 예전엔 (B, A) 순서로 넘겨 법선이 바깥을 향해 평면 바깥 (이웃 건물)만 남았음 → (A, B): t = 0이 변 a에서 −20m, 법선 = 안쪽. T-A5: 맥락 건물 (양옆 · 뒤)도 숨은선 처리해 함께 그림 (보는 평면 앞 = s < 0은 원래 빠짐) */
  const A=ad(ad(a,ml(u,-20000)),ml(out,D)),B2=ad(ad(b,ml(u,20000)),ml(out,D));const r=sectionSlice(A,B2,{scene:Sc,depth:D+200000,noCut:1});if(r)r.cut=[];return r}
/* ---------- W8-4 (D-605): v2 지붕 조각 600 줄눈 · 처마/용마루 선 (배치도 · 입면 · DXF 공용) ----------
   조각 밑면 r.zf는 평면 → 평면에서 기울기 방향 g, 줄눈 = g에 수직인 선을 가장 낮은 곳 (처마)부터 평면 거리 600마다, 조각 다각형 안 구간만. 평평하면 (기울기 < 1%) 줄눈 없음 */
function roofHatch(r,step){step=step||600;const P=r.P.map(toP),n=P.length;if(n<3)return {segs:[],g:null};const c=P.reduce((a,p)=>ad(a,ml(p,1/n)),V2(0,0)),z0=r.zf(c),gx=r.zf(V2(c.x+1000,c.y))-z0,gy=r.zf(V2(c.x,c.y+1000))-z0,gl=Math.hypot(gx,gy);
  if(gl<10)return {segs:[],g:null,flat:1};const g=V2(gx/gl,gy/gl),t=V2(-g.y,g.x),pr=P.map(p=>dt(p,g)),lo=Math.min(...pr),hi=Math.max(...pr),segs=[];
  for(let s0=lo+step;s0<hi-1;s0+=step){const xs=[];for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],da=pr[i]-s0,db=pr[(i+1)%n]-s0;if((da>0)!==(db>0)){const q=ad(a,ml(sb(b,a),da/(da-db)));xs.push(dt(q,t))}}
    xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2){const A=ad(ml(g,s0),ml(t,xs[k])),B=ad(ml(g,s0),ml(t,xs[k+1]));if(xs[k+1]-xs[k]>50)segs.push([A,B])}}
  return {segs,g,slope:gl/1000,lo,hi}}
/* ---------- 색 (N6b): 레이어 기본 + 테마 마감색 (w7Finish, doc.fth.c) — 기하는 다시 만들지 않음 ---------- */
function hex(c){const m=/^#?([0-9a-f]{6})$/i.exec(c||'');if(!m)return null;const v=parseInt(m[1],16);return [v>>16&255,v>>8&255,v&255]}
function colors(){S.color++;let F={};try{F=typeof w7Finish==='function'?w7Finish()||{}:{}}catch(e){}const out={};Object.keys(LY).forEach(k=>out[k]=LY[k].rgb.slice());
  Object.keys(TH_MAT).forEach(t=>{const w=hex(F[t+'.wall']),r=hex(F[t+'.roof']||F[t+'.wall']),fr=hex(F[t+'.frame']);if(w)out['fin_wall:'+t]=w;if(r)out['fin_roof:'+t]=r;if(fr)out['frame:'+t]=fr});return out}
function colorOf(C,lay,o){const m=matOf(o&&o.lay?o:{...(o||{}),lay});if(m){const c=hex(typeof facMatCol==='function'?facMatCol(m):(MATS()[m]||{}).color);if(c)return c}if(o&&o.theme&&o.theme!=='P'&&C[lay+':'+o.theme])return C[lay+':'+o.theme];return C[lay]||[200,200,200]}
/* ---------- 내보내기 데이터 (scene3d.json, Track 2 · Track 1 공용) ---------- */
/* W11 F2 (D-619): Extrusion 단면 정규화 — r1 (0.1mm) 반올림 뒤 이웃 중복점 (< 0.2mm) · 되접힌 점 (180° 돌아감) · 일직선 점 제거, 면적 > 1mm² · Δz ≥ 1mm가 아니면 null (→ 개체 = 메쉬 / 블록 부품 = 뺌). 반시계 [[x, y]] */
function normPoly(P,z0,z1){if(!(typeof z0==='number'&&typeof z1==='number'&&z1-z0>=1))return null;let Q=(P||[]).map(q=>Array.isArray(q)?[r1(q[0]),r1(q[1])]:[r1(q.x),r1(q.y)]);
  const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);for(let g=0;g<4;g++){const o=[];Q.forEach(p=>{if(!o.length||d(p,o[o.length-1])>=0.2)o.push(p)});while(o.length>1&&d(o[0],o[o.length-1])<0.2)o.pop();
    const n=o.length,keep=[];for(let i=0;i<n;i++){const a=o[(i+n-1)%n],b=o[i],c=o[(i+1)%n],ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-b[0],vy=c[1]-b[1],L=Math.hypot(ux,uy)*Math.hypot(vx,vy)||1;if(Math.abs(ux*vy-uy*vx)/L<1e-6)continue;keep.push(b)}
    const ch=keep.length!==Q.length;Q=keep;if(!ch||Q.length<3)break}
  if(Q.length<3)return null;let A=0;for(let i=0;i<Q.length;i++){const a=Q[i],b=Q[(i+1)%Q.length];A+=a[0]*b[1]-b[0]*a[1]}A/=2;if(Math.abs(A)<=1)return null;return A<0?Q.reverse():Q}
function layerPaths(o,preset){const L=LY[o.lay]||LY.slab,m=matOf(o),M=m&&MATS()[m];if(preset==='rendering'){let p=L.ren;if(M&&(o.lay==='fin_wall'||o.lay==='fin_roof'||o.lay==='frame'))p=M.ren+(o.lay==='fin_roof'?'::Roof':o.lay==='frame'?'::Blocks':'::Walls');else if(o.theme&&TH_MAT[o.theme]&&(o.lay==='fin_wall'||o.lay==='fin_roof'))p=TH_MAT[o.theme]+(o.lay==='fin_roof'?'::Roof':'::Walls');if(o.t==='block')p=p.replace(/::(Walls|Roof)$/,'::Blocks');return p}
  if(preset==='make2d')return L.pen;let p=L.mod;if(M&&MAT_NAME[m]&&(o.lay==='fin_wall'||o.lay==='fin_roof'))p+='::'+MAT_NAME[m];else if(o.theme&&TH_NAME[o.theme]&&(o.lay==='fin_wall'||o.lay==='fin_roof'))p+='::'+TH_NAME[o.theme];return p}   /* D-624: 렌더 레이어 = 재료 (M##_…), 모델 레이어 = 층 · 재료 (PL_ · PUB_ · BODY_ · TOP_ · ROOF_) */
function exportData(opt){opt=opt||{};const rg=typeof w8RoomsGuard==='function'?w8RoomsGuard():null;if(rg)throw new Error(rg);   /* W11 F1 (D-619) */const Sc=scene();if(!Sc)return null;const preset=opt.preset||'modeling',C=colors(),LW=typeof LINEWEIGHTS_DATA!=='undefined'?LINEWEIGHTS_DATA:null;
  const layers={},addL=(p,rgb)=>{if(!layers[p])layers[p]={color:rgb,plot:penOf(p,LW)}};const objs=[],defs={},insts=[];let nDrop=0,nMesh=0;
  (opt.layers===1?liteObjs(Sc):Sc.objs).forEach(o=>{const p=layerPaths(o,preset),rgb=colorOf(C,o.lay,o);addL(p,rgb);
    if(o.t==='block'&&!/^(COL|EV-STD)/.test(o.def)){if(!defs[w8DN(o.def)]){const parts=[];blockGeom(o).forEach(e=>{const z0=r1(e.z0),z1=r1(e.z1),poly=normPoly(e.P,z0,z1);if(!poly){nDrop++;return}/* W11 F2: 닫힌 Extrusion이 될 부품만 */const m=solidMesh(poly.map(q=>V2(q[0],q[1])),[],z0,z1);const lp=layerPaths({lay:e.lay},preset);addL(lp,C[e.lay]);parts.push({layer:lp,v:m.v.map(r1),f:m.t,poly,z0,z1})});defs[w8DN(o.def)]=parts}if(!defs[w8DN(o.def)].length)return;   /* poly · z0 · z1 = 상자 부품 → Extrusion (D-603) */
      insts.push({def:w8DN(o.def),layer:p,x:r1(o.o.x),y:r1(o.o.y),z:r1(o.z),rot:o.rot,flip:o.nOut&&(-Math.sin(o.rot)*o.nOut.x+Math.cos(o.rot)*o.nOut.y)<0?1:0});return}
    if(o.t==='block'&&/^(COL)/.test(o.def)){/* 기둥: 블록 정의 (원점 중심) + 인스턴스 */if(!defs[o.def]){const parts=[];blockGeom(o).forEach(e=>{const z0=r1(e.z0),z1=r1(e.z1),poly=normPoly(e.P,z0,z1);if(!poly){nDrop++;return}const m=solidMesh(poly.map(q=>V2(q[0],q[1])),[],z0,z1);parts.push({layer:layerPaths({lay:'col'},preset),v:m.v.map(r1),f:m.t,poly,z0,z1})});defs[o.def]=parts}if(!defs[o.def].length)return;insts.push({def:o.def,layer:p,x:r1(o.o.x),y:r1(o.o.y),z:r1(o.z),rot:o.rot,flip:0});return}
    if(o.t==='prism'&&!o.H.length&&typeof o.z0==='number'&&typeof o.z1==='number'){const z0=r1(o.z0),z1=r1(o.z1),poly=normPoly(o.P,z0,z1);if(poly){objs.push({kind:'extrusion',layer:p,name:o.name,...(o.blkName?{n3:n3Name(o)}:{}),...(o.g?{grp:o.g}:{}),poly,z0,z1});return}if(z1-z0<1){nDrop++;return}nMesh++}   /* W11 F2: 정규화 못 하면 메쉬로 (Δz < 1mm 납작한 것은 뺌) */
    objMeshes(o).forEach(x=>objs.push({kind:'mesh',layer:p,name:o.name,...(o.blkName?{n3:n3Name(o)}:{}),...(o.g?{grp:o.g}:{}),v:x.m.v.map(r1),f:x.m.t}))});
  /* 단면선 · 층별 2D 평면 (06_2D_Guides::Plans::층, z + 5mm) */
  const sec=Sc.secLines.map(s=>({name:s.name,a:[r1(s.a.x),r1(s.a.y)],b:[r1(s.b.x),r1(s.b.y)],zLow:r1(Sc.low-DIM.mat-DIM.pit-1000),zTop:r1(Sc.top+6000)}));if(sec.length)addL(preset==='make2d'?'P06_Section_Planes':'06_2D_Guides::Section_Planes',[220,40,40]);
  const plans=(opt.plans||[]).map(pl=>{const p=(preset==='make2d'?'P04_Elev_Fine':'06_2D_Guides::Plans::'+pl.key);addL(p,[90,90,90]);return {layer:p,z:r1(pl.z+5),curves:pl.curves}});
  if(opt.dims&&opt.dims.length){const p=preset==='make2d'?'P04_Elev_Fine':'06_2D_Guides::Dimensions';addL(p,[60,60,60]);plans.push({layer:p,z:r1(Sc.top+10),curves:opt.dims})}
  return {meta:{schema:'scene3d/w8-1',status:'ai-draft (D-557)',unit:'mm',rhinoUnit:'Millimeters',preset,layers:opt.layers===1?1:3,date:new Date().toISOString().slice(0,10),frame:typeof SITE_FRAME!=='undefined'?SITE_FRAME:null,warn:Sc.warn,norm:{drop:nDrop,mesh:nMesh}},layers,objects:objs,blockDefs:defs,instances:insts,sections:sec,plans}}
/* ---------- Track 1 .3dm (rhino3dm.js ≥ 8.17, D-602): 위젯 · node 시험 (test/w8rhino.js)이 같은 코드. r3 = rhino3dm 모듈, D = exportData() ----------
   단위 mm · 레이어 Parent::Child (Color = 표시색, PlotWeight · PlotColor = lineweights SSOT) · extrusion → Extrusion (닫힘) · mesh → 닫힌 Brep (못 하면 Mesh) · blockDefs → InstanceDefinition · instances → InstanceReference · sections · plans (z + 5) · 이름 = N3 (있으면) */
function to3dm(r3,D){const f=new r3.File3dm(),k_=x=>x,free=()=>{};   /* D-603: delete()로 푸는 것은 시험에서 위험 (Extrusion 밑 곡선을 지우면 멈춤 · 파일이 가진 개체를 지우면 toByteArray가 깨짐) → 풀지 않음 */
  const ss=f.settings();ss.modelUnitSystem=r3.UnitSystem.Millimeters;const L=f.layers(),OB=f.objects(),ID=f.instanceDefinitions(),idx={},ids={},st={obj:0,ext:0,brep:0,mesh:0,nb:0,ni:0,sec:0,crv:0,err:[]};
  const rgb=c=>({r:c[0]|0,g:c[1]|0,b:c[2]|0,a:255}),bad=(k,e)=>{if(st.err.length<20)st.err.push(k+': '+(e&&e.message||e))};
  const lay=p=>{if(idx[p]!=null)return idx[p];let par=null,acc='';p.split('::').forEach((nm,k)=>{acc=k?acc+'::'+nm:nm;if(idx[acc]==null){const l=new r3.Layer();l.name=nm;if(par)l.parentLayerId=par;const s=D.layers[acc];if(s){if(s.color)l.color=rgb(s.color);if(s.plot){l.plotWeight=s.plot.w;l.plotColor=rgb(s.plot.rgb||[0,0,0])}}idx[acc]=L.add(l);const q=L.findIndex(idx[acc]);ids[acc]=q.id}par=ids[acc]});return idx[p]};
  Object.keys(D.layers).forEach(lay);
  /* W-C2 (D-689 G3 · G7): 그룹 테이블 + user string grp, 개체 하나 = 그룹 하나 */
  const GT=f.groups(),gIdx={};st.grp=0;st.grpObj=0;const grpOf=nm=>{if(gIdx[nm]!=null)return gIdx[nm];const g=new r3.Group();g.name=nm;GT.add(g);const q=GT.findName(nm);gIdx[nm]=q?q.index:GT.count-1;st.grp++;return gIdx[nm]};
  const att=(p,o)=>{const a=k_(new r3.ObjectAttributes());a.layerIndex=lay(p);if(o){a.name=String(o.n3||o.name||'');if(o.n3)a.setUserString('N3',o.n3);if(o.name&&o.n3)a.setUserString('desc',String(o.name));if(o.grp){a.addToGroup(grpOf(o.grp));a.setUserString('grp',o.grp);st.grpObj++}}return a};
  const meshOf=(v,F)=>{const m=k_(new r3.Mesh()),mv=k_(m.vertices()),mf=k_(m.faces()),mn=k_(m.normals());for(let k=0;k<v.length;k+=3)mv.add(v[k],v[k+1],v[k+2]);for(let k=0;k<F.length;k+=3)mf.addTriFace(F[k],F[k+1],F[k+2]);mn.computeNormals();m.compact();return m};
  const solid=(v,F)=>{const m=meshOf(v,F);let b=null;try{b=r3.Brep.createFromMesh(m,true)}catch(e){}if(b){st.brep++;return k_(b)}st.mesh++;return m};
  const extr=o=>{const Q=normPoly(o.poly,o.z0,o.z1);if(!Q)return null;/* W11 F2 */const P=Q.map(p=>[p[0],p[1],o.z0]);P.push(P[0]);const pl=k_(new r3.Polyline(P.length));P.forEach(p=>pl.add(p[0],p[1],p[2]));return k_(r3.Extrusion.create(k_(pl.toNurbsCurve()),o.z1-o.z0,true))};
  D.objects.forEach(o=>{try{let g=null;if(o.kind==='extrusion'){g=extr(o);if(g)st.ext++}if(!g){if(o.kind==='extrusion'){const m=solidMesh(o.poly.map(p=>V2(p[0],p[1])),[],o.z0,o.z1);if(!m)throw new Error('extrusion 실패');g=solid(m.v,m.t)}else g=solid(o.v,o.f)}OB.add(g,att(o.layer,o));st.obj++}catch(e){bad('obj '+(o.name||''),e)}free()});
  /* 블록 정의: 부품 = 상자면 Extrusion (rhino3dm 8.17 ID.add는 Brep 부품에서 가끔 'memory access out of bounds' — 측정 Brep 3/32 · Mesh 1/300 · Extrusion 0/100 실패), 실패하면 3번까지 다시 */
  const defId={};Object.keys(D.blockDefs).forEach(nm=>{try{let k=-1,last=null;for(let tr=0;tr<3&&k<0;tr++){const n0=OB.count;if(tr)st.retry=(st.retry||0)+1;try{const geo=[],at=[];D.blockDefs[nm].forEach(g=>{const x=g.poly?extr(g):null;if(!x){st.partDrop=(st.partDrop||0)+1;return}/* W11 F2: 블록 부품 = 닫힌 Extrusion만 */geo.push(x);at.push(att(g.layer))});if(!geo.length){k=-2;break}k=ID.add(nm,'core-planner W8 블록 (N3 이름)','','',[0,0,0],geo,at)}catch(e){last=e;k=-1;/* 실패한 시도가 남긴 개체 지우기 */for(let q=OB.count-1;q>=n0;q--){try{const o=OB.get(q);OB.deleteItem(o.attributes().id)}catch(e2){}}}free()}if(k===-2){st.defEmpty=(st.defEmpty||0)+1;return}if(k<0)throw last||new Error('add < 0');if(k>=0){const d=k_(ID.get(k));defId[nm]=d.id;st.nb++}else bad('def '+nm,'add < 0')}catch(e){bad('def '+nm,e)}free()});
  D.instances.forEach(s=>{if(defId[s.def]==null)return;try{const c=Math.cos(s.rot),sn=Math.sin(s.rot),fl=s.flip?-1:1,X=k_(new r3.Transform(1));
      X.m00=c;X.m01=-sn*fl;X.m02=0;X.m03=s.x;X.m10=sn;X.m11=c*fl;X.m12=0;X.m13=s.y;X.m20=0;X.m21=0;X.m22=1;X.m23=s.z;X.m30=0;X.m31=0;X.m32=0;X.m33=1;
      OB.add(k_(new r3.InstanceReference(defId[s.def],X)),att(s.layer,{name:s.def}));st.ni++}catch(e){bad('inst '+s.def,e)}free()});
  const secL=D.meta.preset==='make2d'?'P06_Section_Planes':'06_2D_Guides::Section_Planes';
  D.sections.forEach(s=>{try{OB.add(k_(new r3.LineCurve([s.a[0],s.a[1],0],[s.b[0],s.b[1],0])),att(secL,{name:s.name}));st.sec++}catch(e){bad('sec',e)}free()});
  D.plans.forEach(p=>p.curves.forEach(c=>{if(c.text&&c.at){/* W8-4 (D-608) 치수 글자 → TextDot */try{if(r3.TextDot){OB.add(k_(new r3.TextDot(c.text,[c.at[0],c.at[1],p.z])),att(p.layer));st.dot=(st.dot||0)+1}}catch(e){bad('dimtext',e)}free();return}if(c.pts.length<2)return;try{const pl=k_(new r3.Polyline(c.pts.length+1));c.pts.forEach(q=>pl.add(q[0],q[1],p.z));if(c.closed)pl.add(c.pts[0][0],c.pts[0][1],p.z);const a=att(p.layer);if(c.lay)a.setUserString('dxf',c.lay);OB.add(k_(pl.toNurbsCurve()),a);st.crv++}catch(e){bad('plan',e)}free()}));
  const bytes=f.toByteArray();return {bytes,...st}}
const r1=x=>Math.round(x*10)/10;
/* W4 → N3 이름 어댑터 (SPEC §W8-5 ③, D-602): 위젯 W4 BLOCK_DEF · DXF-EDIT 이름 (`DOOR-{T}-{W}` · `WIN-{T}-{W}`)은 그대로 두고 내보내기에서만 N3 `{종류}-{T}-{W}x{벽 두께}x{H}`로. EV는 이미 `EV-STD-{W}x{D}` */
function n3Name(o){const b=o&&o.blkName;if(!b)return null;const m=/^(DOOR|WIN)-([A-Z0-9_]+)-(\d+)$/.exec(b);if(m)return `${m[1]}-${m[2]}-${m[3]}x${o.wt||200}x${Math.round(o.z1-o.z0)}`;return b}
/* SSOT 선 굵기 (lineweights.json): 레이어 경로 → plotWeightMm · plotRgb */
function penOf(path,LW){if(!LW||!LW.tiers)return null;const R=LW.rhinoLayers||{};let p=path,hit=null;while(p&&!hit){hit=R[p];if(!hit){const k=p.lastIndexOf('::');p=k>0?p.slice(0,k):''}}
  const tid=hit&&hit.tier||(/^06_2D_Guides/.test(path)?'L5_DETAIL_GUIDE':'L6_FINE_GLASS_HATCH'),t=LW.tiers[tid];return t?{w:t.plotWeightMm,rgb:t.plotRgb||[0,0,0],tier:tid,lt:hit&&hit.linetype||'Continuous'}:null}
return {normPoly,chain,roofHatch,S,LY,DIM,ROOF_ASM,TH_MAT,liteObjs,scene,build,levels,meshes,openCount,sectionSlice,elevation,secLines,defaultSec,colors,colorOf,exportData,n3Name,to3dm,layerPaths,penOf,triangulate,solidMesh,wallBoxes,blockGeom,objMeshes,clipConvex,reset:()=>{CACHE=null;MCACHE=null;BDEF.clear()}}})();
