/* w15facade.js — W15-2 파사드 SSOT 한 파일 (D-684 · 결정 D-677 · 범위 D-679, mine 2026-12-10)
   표 ① 벽 겹 (화이트, 외단열) · 표 ② 재료 물성 → 접합 규칙 5 (머리 · 창대 · 잼 2 · 바닥) · 표 ③ 모듈 정의 (개구 규칙 · 발코니 · 로지아)
   본체 벽 그래프 (WALL_DEF · wallLayers · netT) · 평면 1:20 · 3D · 일람표가 모두 여기를 읽는다 (E0 '한 번 계산 · 모두 공유').
   값마다 kind = 법규 · 물리 · 제품 · 관행 · 선택 · 계산식, voice = mine (결정) / ai-draft (식 · 수치). 순수 데이터 + 식 (DOM 없음 — ⑦b 일꾼에도 그대로 들어감) */
var FAC_SSOT=(function(){
  /* 표 ① 벽 겹 — 안쪽 → 바깥 순서. side: in = RC 안쪽, out = RC 바깥쪽. gap = 빈 틈 (그리지 않음 · 3D 없음) */
  var dRail=40;   /* 하지 깊이 (제품, 가정 — 남은 확인) */
  var L1=[
    {id:'fin_in',n:'내부 마감',t:15,lam:0.18,side:'in',kind:'관행',voice:'ai-draft'},
    {id:'rc',n:'구조',t:150,lam:1.60,side:'core',kind:'본체 D-103',voice:'mine'},
    {id:'pf',n:'단열',t:210,lam:0.019,side:'out',kind:'물리 (B9)',band:{n:'MW 띠',h:400,lam:0.034,z0:-415,z1:-15},voice:'ai-draft'},
    {id:'vent',n:'통기',t:dRail+20,side:'out',gap:true,kind:'계산식 t_vent = d_rail + 20 (B1)',voice:'ai-draft'},
    {id:'clad',n:'외피',t:20,side:'out',kind:'세트별',voice:'ai-draft'}];
  var sum=function(s){return L1.filter(function(l){return !s||l.side===s}).reduce(function(a,l){return a+l.t},0)};
  var rc=L1[1].t,T=sum(),tOut=rc/2+sum('out'),tIn=rc/2+sum('in');
  var t1={layers:L1,T:T,tOut:tOut,tIn:tIn,dRail:dRail,
    U:0.097,Uc:0.147,UcMax:0.150,n:1.67,chi:0.03,  /* U 경로 (A2) — PF 210의 근거로만, 화면 계산 없음 (D-679) */
    ref:'FFL'};
  /* 표 ② 접합 규칙 5 (값 = ai-draft, 출처 = 회의록 D-677 B2 · D-678 C2–C4) */
  var dF=70;   /* 창틀 깊이 d_f (제품, 가정) */
  var yIn=sum('in')+rc;   /* 창틀 안쪽면 = RC 바깥면, 안쪽 마감면에서 = 15 + 150 = 165 */
  var t2={dF:dF,
    jamb:{yIn:yIn,cover:30,reveal:T-yIn-dF,ret:30,kind:'B2 · G1'},             /* 잼 (좌 · 우 같은 식) */
    head:{lintel:'H − 320 − 2200',ret:30,pocket:0,kind:'D-678 C2 · D-679 (포켓 없음)'},
    sill:{L:T-yIn-dF+30,drop:30,drip:30,kind:'D-678 C3 (낙차 30 고정)'},
    floor:{band:L1[2].band,kind:'D-678 C4 · 피난방화규칙 24조'}};
  /* 표 ③ 모듈 */
  var SK={FIX:70,CAS:120,SLD:110},MK=60,GF=15,GRID=300,RMIN=300;
  var t3={grid:GRID,rMin:RMIN,sk:SK,mk:MK,gf:GF,
    sill:{def:900,HIGH:1410,CW:0,BALC:0,LOG:0},head:2200,zCut:1500,
    balc:{Dout:1500-tOut,step:-50,build:190,slabDrop:130,slope:0.015,rail:1200,railT:50},
    log:{Din:1500-tOut,glass:'inner'},
    orielGlassMin:600};
  /* 식 */
  var F={
    /* 모듈 폭 = 300 격자 내림 (B5) */
    modW:function(W){return GRID*Math.floor((W+1e-6)/GRID)},
    /* 자투리 r = 베이 − ΣW_RO, r ≥ 300 아니면 옆 모듈 한 격자 줄임 → 고친 폭 목록 + 자투리 */
    fitBay:function(bay,Ws){var w=Ws.map(F.modW),r=bay-w.reduce(function(a,b){return a+b},0),i=0;
      while(r<RMIN&&w.some(function(x){return x>GRID})&&i<200){var k=w.indexOf(Math.max.apply(null,w));w[k]-=GRID;r+=GRID;i++}return {W:w,r:r,ok:r>=RMIN-1e-6}},
    /* 유리 폭 W_glass = W_eff − 2(g_f + s_k) − (n_k − 1)·m_k (B3) */
    glassW:function(type,W,n,alphaDeg){var sk=SK[type]!=null?SK[type]:SK.FIX,We=alphaDeg?W*Math.sin(alphaDeg*Math.PI/180):W;n=n||1;return We-2*(GF+sk)-(n-1)*MK},
    orielWmin:function(alphaDeg){return Math.round(770/Math.sin(alphaDeg*Math.PI/180))},
    /* 모서리 첫 개구 ≥ t_out · cot(θ/2) + r_min (B6) */
    cornerMin:function(thetaDeg){return Math.round(tOut/Math.tan(thetaDeg*Math.PI/360)+RMIN)},
    /* z_cut 검사 (A4) */
    zCutOK:function(sills){return Math.max.apply(null,sills.concat([0]))<t3.zCut&&t3.zCut<2100},
    lightOK:function(aGlass,aFloor){return aGlass>=aFloor/10},
    /* 엔진 · 손 창 폭 한 곳 (W15-2b): 300 격자 내림, 하한 wMin (엔진 winMin 600) 아래로는 안 내림 */
    winW:function(W,wMin){var m=F.modW(W);return wMin&&m<wMin?Math.min(W,wMin):m},
    /* 평면 1:20 (W15-2b, z_cut = FFL + 1500 수평 자름) — 모듈 하나의 그림. 좌표: x = 개구 따라 0 … W (W = 벽 그래프 개구 = RC 개구),
       y = 벽 두께 가운데 0, 안 −T/2 · 바깥 +T/2 (winBlkFrame과 같음). 반환 = BLOCK_GEOM 모양 {rects, lines, hatches} + 검사값.
       잼 (좌우 같은 식, 표 ②): 설치 틈 g_f 15 → 창틀 s_k (안쪽면 y_in 165 · 깊이 d_f 70) · 단열 리턴 (창틀 바깥, x 0 … g_f + 덮음 30) ·
       외피 리턴 (통기층 막음, 리빌 마감) · 내부 마감 리턴 15. 유리 = 창틀 깊이 가운데, 폭 = glassW. 창대 (자름 아래, 보이는 선) = 바깥면 + 물끊기 30.
       값 = ai-draft (D-677 · D-684 표 ②). kind = FIX · CAS · SLD, n = 짝 수 */
    plan20:function(kind,W,o){o=o||{};var T=t1.T,h=T/2,sk=SK[kind]!=null?SK[kind]:SK.FIX,n=o.n||(kind==='SLD'?2:kind==='CAS'&&W>1200?2:kind==='FIX'&&W>1500?Math.ceil(W/1500):1),
      yi=function(d){return d-h},fy0=yi(t2.jamb.yIn),fy1=fy0+dF,pfOut=yi(sum('in')+rc+L1[2].t),cov=GF+t2.jamb.cover,
      R=[],L=[],H=[],rect=function(x,y,w,hh,sl,role){R.push({x:x,y:y,w:w,h:hh,subLayer:sl,role:role})},line=function(x1,y1,x2,y2,sl,role,dash){var e={x1:x1,y1:y1,x2:x2,y2:y2,subLayer:sl,role:role};if(dash)e.dash=dash;L.push(e)};
      [0,1].forEach(function(side){var X=function(x,w){return side?W-x-w:x};
        rect(X(GF,sk),fy0,sk,dF,'Frames',side?'frame_r':'frame_l');
        H.push({poly:[[X(0,cov),fy1],[X(0,cov)+cov,fy1],[X(0,cov)+cov,pfOut],[X(0,cov),pfOut]],subLayer:'Insul',role:side?'pf_ret_r':'pf_ret_l'});
        rect(X(0,cov),pfOut,cov,h-pfOut,'Solid',side?'clad_ret_r':'clad_ret_l');
        rect(X(0,GF),-h,GF,fy0+h,'Solid',side?'fin_ret_r':'fin_ret_l')});
      var g0=GF+sk,g1=W-GF-sk,gm=(fy0+fy1)/2,gw=F.glassW(kind,W,n);
      if(kind==='SLD'&&n>=2){var half=(g1-g0+MK)/2;line(g0,gm-15,g0+half,gm-15,'Glass','glass_a');line(g1-half,gm+15,g1,gm+15,'Glass','glass_b')}
      else{var seg=(g1-g0-(n-1)*MK)/n;for(var i=0;i<n;i++){var a=g0+i*(seg+MK);line(a,gm-6,a+seg,gm-6,'Glass','glass_in');line(a,gm+6,a+seg,gm+6,'Glass','glass_out');if(i)rect(a-MK,fy0,MK,dF,'Frames','mullion')}}
      if(!o.noSill){var sy=h+t2.sill.drip;line(0,h,0,sy,'Frames','sill_end_l');line(W,h,W,sy,'Frames','sill_end_r');line(0,sy,W,sy,'Frames','sill_out')}
      return {rects:R,lines:L,hatches:H,arcs:[],W:W,T:T,kind:kind,n:n,glass:gw,frameY:[fy0,fy1]}}};
  return {v:1,t1:t1,t2:t2,t3:t3,F:F,src:'D-677 · D-678 · D-679 · D-684'};
})();
if(typeof module==='object'&&module.exports)module.exports=FAC_SSOT;
/* ---------- W15-3 (D-678 C1–C10 · 범위 D-679 · 착수 회의 D-696): 단면 1:20 · 입면 · 모듈 정의 · 모듈 코드 한 형식
   좌표 = plan20과 같음: y = 벽 두께 방향 (안 −T/2 · 바깥 +T/2, 벽 가운데 0), z = FFL 0 위 (+). 기준층 H 3000 (모듈 시트 기준).
   요소마다 lod: 50 = 1:50 · 1:20 모두, 20 = 1:20에서만 (FACADE-CATALOG 3-2 · C8: 1:50 = 겹 2 (구조 · 단열) + 창틀 선 하나).
   hatch: RC · PF · MW (띠) · DECK. 값 = 표 ① ② ③ (위) + 이 블록의 식 (ai-draft). 최상층 머리 ↔ 지붕 z_u0 = W15-R (D-696). */
(function(S){
  var F=S.F,t1=S.t1,t2=S.t2,t3=S.t3,T=t1.T,h=T/2,L=t1.layers,dOf=function(id){var d=0;for(var i=0;i<L.length;i++){if(L[i].id===id)return [d,d+L[i].t];d+=L[i].t}return null},
      Y=function(d){return d-h},yRCi=Y(dOf('rc')[0]),yRCo=Y(dOf('rc')[1]),yPFo=Y(dOf('pf')[1]),yCLi=Y(dOf('clad')[0]),yO=h,
      yF0=Y(t2.jamb.yIn),yF1=yF0+t2.dF,slab=210,fin=110,dz=slab+fin,band=t1.layers[2].band,rcC=Y(dOf('rc')[0]+t1.layers[1].t/2),
      fw=60,INT=600,ISO=80,DRIP=t2.sill.drip,DROP=t2.sill.drop,RET=t2.head.ret,lip=15;
  /* 모듈 정의 (Q1, D-696: 시트 · 일람표가 여기를 읽음 — 숫자를 따로 갖지 않음). type = U_WALL · U_BAFFLE · U_ORIEL · U_VENT · U_WIN · U_WIN_BL · U_BALC · U_LOG · WIN-SKY */
  var SILL={U_WALL:null,U_BAFFLE:0,U_ORIEL:0,U_VENT:0,U_WIN:t3.sill.def,U_WIN_BL:t3.sill.def,U_BALC:t3.sill.BALC,U_LOG:t3.sill.LOG,'WIN-SKY':0};
  F.modDef=function(type){var s=SILL[type],hd=t3.head;return {type:type,wallT:type==='WIN-SKY'?450:T,sill:s==null?0:s,head:type==='WIN-SKY'?450:hd,H:type==='WIN-SKY'?450:hd-(s||0),open:s!=null&&type!=='WIN-SKY',
    D_out:type==='U_BALC'?t3.balc.Dout:0,D_in:type==='U_LOG'?t3.log.Din:0}};
  /* 모듈 코드 한 형식 (B8): {종류}-{W}x{H}-S{창대}-T{벽 두께}[-A{α}{L|R}][-B{박스}] — 같은 자리 = 같은 뜻, 파서 하나 */
  F.modCode=function(m){var d=F.modDef(m.type),W=Math.round(m.W),H=Math.round(m.type==='WIN-SKY'?(m.D||m.W):(m.H!=null?m.H:d.H));
    return m.type.replace(/^U_/,'').replace('WIN-SKY','SKY')+'-'+W+'x'+H+'-S'+Math.round(m.sill!=null?m.sill:d.sill)+'-T'+Math.round(m.wallT||d.wallT)+(m.type==='U_ORIEL'?'-A'+(m.alpha||30)+(m.flip||'R'):'')+(m.boxOut>0?'-B'+Math.round(m.boxOut):'')};
  F.parseModCode=function(c){var m=/^([A-Z_]+)-(\d+)x(\d+)-S(\d+)-T(\d+)(?:-A(\d+)([LR]))?(?:-B(\d+))?$/.exec(String(c));if(!m)return null;
    var ty=m[1]==='SKY'?'WIN-SKY':'U_'+m[1];return {type:ty,W:+m[2],H:+m[3],sill:+m[4],wallT:+m[5],alpha:m[6]?+m[6]:0,flip:m[7]||'',boxOut:m[8]?+m[8]:0}};
  /* 오리엘 (C1): 유리 가운데에서 유리면 수직으로 자름 → 벽선까지 길이 = L_wall / 2 (꼭짓점이 직각: L_glass² + L_wall² = W²) */
  F.orielCut=function(W,a){var r=a*Math.PI/180;return {Lg:W*Math.sin(r),Lw:W*Math.cos(r),Dout:W/2*Math.sin(2*r),cut:W*Math.cos(r)/2}};
  /* 단면 1:20 (C1–C6 · G1 · G7 · Q3 · Q4). 반환 {rects, lines, polys, range:[z0,z1], y:[y0,y1], chk} */
  F.sec20=function(type,o){o=o||{};var H=o.H||3000,d=F.modDef(type),s=d.open?d.sill:null,hd=t3.head,R=[],Ln=[],P=[],
    r=function(y0,y1,z0,z1,sl,role,lod,hatch){if(y1-y0>0.1&&z1-z0>0.1)R.push({y0:y0,y1:y1,z0:z0,z1:z1,subLayer:sl,role:role,lod:lod||50,hatch:hatch||''})},
    l=function(pts,sl,role,lod,dash){Ln.push({pts:pts,subLayer:sl,role:role,lod:lod||50,dash:dash||''})},
    poly=function(pts,sl,role,lod,hatch){P.push({pts:pts,subLayer:sl,role:role,lod:lod||50,hatch:hatch||''})},
    deck=type==='U_BALC'||type==='U_LOG',orl=type==='U_ORIEL',bot=deck?-(fin+t3.balc.slabDrop+slab):orl?-dz-t1.layers[2].t:-dz,chk={};
    /* 슬래브 (아래 · 위) + 바닥 마감 — 안쪽 INT 600 까지 (끊음 선) */
    [[0,'lo'],[H,'up']].forEach(function(a){var z=a[0];r(-h-INT,yRCo,z-dz,z-fin,'Solid','slab_'+a[1],50,'RC');r(-h-INT,-h,z-fin,z,'Solid','fin_floor_'+a[1],20)});
    l([[-h-INT,bot-40],[-h-INT,H+40]],'Guides','break',50,'4,3');
    /* 벽 겹 조각: 열린 칸 (z ∈ [a, b]) 밖에서만. 단열은 MW 띠 (층마다 슬래브 가운데 ± 200) 자리에서 띠로 바뀜 */
    var gaps=s==null?[]:[[s-(s>0?DROP+RET:0),hd]],seg=function(z0,z1){var out=[[z0,z1]];gaps.forEach(function(g){var n=[];out.forEach(function(q){if(g[1]<=q[0]||g[0]>=q[1])n.push(q);else{if(g[0]>q[0])n.push([q[0],g[0]]);if(g[1]<q[1])n.push([g[1],q[1]])}});out=n});return out};
    var bands=[[band.z0,band.z1],[H+band.z0,H+band.z1]],pfSeg=function(z0,z1){var out=[];seg(z0,z1).forEach(function(q){var cur=[q];bands.forEach(function(b){var n=[];cur.forEach(function(c){if(b[1]<=c[0]||b[0]>=c[1])n.push(c);else{if(b[0]>c[0])n.push([c[0],b[0]]);if(b[1]<c[1])n.push([b[1],c[1]])}});cur=n});out=out.concat(cur)});return out},
        bandSeg=function(z0,z1){var out=[];bands.forEach(function(b){seg(Math.max(z0,b[0]),Math.min(z1,b[1])).forEach(function(q){if(q[1]>q[0])out.push(q)})});return out};
    var wz0=deck||orl?0:bot,wz1=H;   /* 발코니 · 로지아: 문 아래는 문턱 단열 (아래) — 벽 바깥 겹은 FFL 위에서만 */
    var rcOpen=s==null?[]:[[s,hd]],rcSeg=function(){var out=[[-fin,H-dz]];rcOpen.forEach(function(g){var n=[];out.forEach(function(q){if(g[1]<=q[0]||g[0]>=q[1])n.push(q);else{if(g[0]>q[0])n.push([q[0],g[0]]);if(g[1]<q[1])n.push([g[1],q[1]])}});out=n});return out};
    rcSeg().forEach(function(q,i){r(yRCi,yRCo,q[0],q[1],'Solid','rc_'+i,50,'RC')});
    (s==null?[[0,H-dz]]:[[0,s],[hd,H-dz]]).forEach(function(q,i){r(-h,yRCi,q[0],q[1],'Solid','fin_in_'+i,20)});
    pfSeg(wz0,wz1).forEach(function(q,i){r(yRCo,yPFo,q[0],q[1],'Insul','pf_'+i,50,'PF')});
    bandSeg(wz0,wz1).forEach(function(q,i){r(yRCo,yPFo,q[0],q[1],'Insul','mw_'+i,50,'MW');l([[yPFo,q[0]],[yCLi,q[0]]],'Insul','cavity_stop_'+i,20)});
    seg(wz0,wz1).forEach(function(q,i){r(yCLi,yO,q[0],q[1],'Solid','clad_'+i,20)});
    chk.band={z0:band.z0,z1:band.z1,lowerHead:-(H-hd),margin:band.z0-(-(H-hd)),upperSill:H+t3.sill.def,ok:-(H-hd)<band.z0&&H+band.z1<H+t3.sill.def};   /* Q3: 포켓 없음 → 아래층 머리 −800 < 띠 밑 −415 */
    if(s!=null){
      var gy=orl?yO+F.orielCut(o.W||1800,o.alpha||30).cut:0,fy0=orl?gy-t2.dF/2:yF0,fy1=orl?gy+t2.dF/2:yF1,gm=(fy0+fy1)/2,top=hd;
      /* 창틀 (C7 시야폭과 같은 틀 60) · 유리 (1:50 = 선 하나) */
      r(fy0,fy1,s,top,'Frames','frame',20);r(fy0,fy1,s,s+fw,'Frames','frame_bot',20);r(fy0,fy1,top-fw,top,'Frames','frame_head',20);
      if(type==='U_BAFFLE')r(fy0+10,fy1-10,s+fw,top-fw,'Frames','baffle_panel',50,'PF');
      else{l([[gm-6,s+fw],[gm-6,top-fw]],'Glass','glass_in',20);l([[gm+6,s+fw],[gm+6,top-fw]],'Glass','glass_out',20);l([[gm,s],[gm,top]],'Frames','frame_line',50)}
      if(!orl){
        /* 머리 (C2 · G1): RC 인방 = H − 320 − 2200, 단열 리턴 30 + 리빌 판 선 + 머리 후레싱 물끊기 30 */
        r(fy1,yCLi,hd-RET,hd,'Insul','head_ret',20,'PF');l([[fy1,hd-RET],[yO,hd-RET]],'Solid','head_reveal',20);
        l([[fy1,hd-RET],[yO+DRIP,hd-RET],[yO+DRIP,hd-RET-lip]],'Frames','head_flash',20);chk.head={lintel:H-dz-hd,ret:RET};
        if(!deck){
          /* 창대 (C3): 창틀 바깥면 → 바깥면 + 물끊기 30, 낙차 30 고정, 아래 단열 리턴 ≥ 30 */
          var x1=yO+DRIP,Lf=x1-fy1,th=Math.atan(DROP/Lf)*180/Math.PI;
          l([[fy1,s],[x1,s-DROP],[x1,s-DROP-lip]],'Frames','sill_flash',20);
          poly([[fy1,s],[yCLi,s-DROP*(yCLi-fy1)/Lf],[yCLi,s-DROP-RET],[fy1,s-DROP-RET]],'Insul','sill_ret',20,'PF');
          chk.sill={L:Lf,drop:DROP,theta:th,drip:DRIP,ok:th>=5&&DRIP>=30&&RET>=30}}}
      if(o.box>0){var b=o.box;l([[yO,hd],[yO+b,hd],[yO+b,s],[yO,s]],'Frames','box',50)}
      if(type==='U_WIN_BL')l([[yO+40,s],[yO+40,hd]],'Blind','shutter',50,'4,2.5');
      if(deck){
        /* 발코니 (C5) · 로지아 (C6): 슬래브 내림 130 · Isokorb 80 · 데크 윗면 FFL −50 · 깊이 D = 1500 − t_out (바깥면부터) · 난간 데크 +1200 · 물끊기 ≥ 30 · 구배 1.5% */
        var D=type==='U_BALC'?t3.balc.Dout:t3.log.Din,yE=yO+D,st=t3.balc.step,sT=-(fin+t3.balc.slabDrop),sB=sT-slab,yK=yRCo+ISO;
        r(yRCo,yK,sB,sT,'Insul','isokorb',20);r(yK,yE,sB,sT,'Solid','balc_slab',50,'RC');
        r(yRCo,fy1,sT,0,'Insul','thr_pf',50,'PF');                                  /* 문턱 아래 단열 (Isokorb 위) */
        l([[fy1,sT],[fy1,0]],'Frames','wp_up',20);                                    /* Q4 방수 말아올림: 슬래브 윗면 −240 … 0 (240) */
        l([[fy1,sT],[yE,sT-Math.round(D*t3.balc.slope)]],'Frames','wp',20);
        r(fy1,yE-t3.balc.railT,sT+10,st-100,'Solid','drain',20);r(fy1,yE-t3.balc.railT,st-100,st,'Solid','deck',20,'DECK');r(fy1,yE-t3.balc.railT,sT,st,'Solid','deck_50',0,'DECK');
        r(yE-t3.balc.railT,yE,st,st+t3.balc.rail,'Frames','rail',50);l([[yE,sB],[yE,sB-DRIP]],'Frames','drip',20);
        chk.deck={D:yE-yO,top:st,thr:0-st,wpUp:0-sT,rail:t3.balc.rail,drip:DRIP,fall:Math.round(D*t3.balc.slope)};
        if(type==='U_LOG'){r(yK,yE,H+sB,H+sT,'Solid','log_slab_up',50,'RC');r(yRCo,yK,H+sB,H+sT,'Insul','isokorb_up',20)}}
      if(orl){
        /* 오리엘 (C1): 바닥판 = 슬래브 내밀기 (Isokorb) + 밑 단열 210, 지붕판 = 머리 위 단열 210 + 외피 20 */
        var pT=t1.layers[2].t;r(yRCo,yRCo+ISO,-dz,-fin,'Insul','isokorb',20);r(yRCo+ISO,fy1,-dz,-fin,'Solid','oriel_floor',50,'RC');r(yRCo,fy1,-dz-pT,-dz,'Insul','oriel_floor_pf',50,'PF');
        r(yO,fy1,hd,hd+pT,'Insul','oriel_roof_pf',50,'PF');r(yO,fy1+DRIP,hd+pT,hd+pT+20,'Solid','oriel_roof_clad',20);chk.oriel={cut:gy-yO}}}
    var ys=[].concat(R.map(function(q){return q.y0}),R.map(function(q){return q.y1})),y0=Math.min.apply(null,ys),y1=Math.max.apply(null,ys.concat(Ln.reduce(function(a,q){return a.concat(q.pts.map(function(p){return p[0]}))},[])));
    return {type:type,rects:R,lines:Ln,polys:P,range:[bot,H],y:[y0,y1],H:H,sill:s,head:s==null?null:hd,chk:chk}};
  /* 축척 거르기: lod ≥ 축척 → 1:50이면 lod 50만, 1:20이면 lod 20 · 50 (lod 0 = 1:50 대체면) */
  F.atScale=function(g,sc){var k=function(q){return sc<=20?q.lod!==0:q.lod===50||q.lod===0};return {rects:g.rects.filter(k),lines:g.lines.filter(k),polys:g.polys.filter(k),range:g.range,y:g.y,chk:g.chk}};
  /* 입면 1:20 (C7): 개구선 = 평면 W_RO · 단면 창대 / 머리 ±0, 창틀 시야폭 s_k, 멀리언 m_k, 창대 후레싱 물끊기 밑선. 줄눈 · 슬래브선 없음 */
  F.elev20=function(type,W,o){o=o||{};var d=F.modDef(type),H=o.H||3000,Ln=[],l=function(pts,sl,role,lod){Ln.push({pts:pts,subLayer:sl,role:role,lod:lod||50})};
    if(!d.open)return {lines:Ln,W:W,H:H,opening:null};
    var s=d.sill,hd=t3.head,kind=type==='U_BALC'||type==='U_LOG'?'SLD':type==='U_WIN'||type==='U_WIN_BL'?'CAS':'FIX',sk=t3.sk[kind],n=kind==='SLD'?2:kind==='CAS'&&W>1200?2:kind==='FIX'&&W>1500?Math.ceil(W/1500):1;
    l([[0,s],[W,s],[W,hd],[0,hd],[0,s]],'Solid','opening',50);
    l([[sk,s+sk],[W-sk,s+sk],[W-sk,hd-sk],[sk,hd-sk],[sk,s+sk]],'Frames','sight',50);
    var seg=(W-2*sk-(n-1)*t3.mk)/n;for(var i=1;i<n;i++){var x=sk+i*seg+(i-1)*t3.mk;l([[x,s+sk],[x,hd-sk]],'Frames','mull_'+i,20);l([[x+t3.mk,s+sk],[x+t3.mk,hd-sk]],'Frames','mull_'+i+'b',50)}
    if(s>0)l([[0,s-DROP-lip],[W,s-DROP-lip]],'Frames','sill_drip',50);
    l([[0,hd-RET-lip],[W,hd-RET-lip]],'Frames','head_drip',20);
    if(type==='U_BALC'||type==='U_LOG'){l([[0,t3.balc.step+t3.balc.rail],[W,t3.balc.step+t3.balc.rail]],'Frames','rail_top',50);l([[0,t3.balc.step],[W,t3.balc.step]],'Frames','deck_edge',50)}
    return {lines:Ln,W:W,H:H,opening:{x0:0,x1:W,sill:s,head:hd},n:n,sk:sk}};
  /* 채광 (B9, 피난방화규칙 17조 ①): 유리 면적 = 유리 폭 (glassW) × 유리 높이 (머리 − 창대 − 2 × 틀 60) */
  F.glassA=function(type,W,alpha){var d=F.modDef(type);if(!d.open||type==='U_BAFFLE')return 0;var kind=type==='U_BALC'||type==='U_LOG'?'SLD':type==='U_WIN'||type==='U_WIN_BL'?'CAS':'FIX',n=kind==='SLD'?2:kind==='CAS'&&W>1200?2:kind==='FIX'&&W>1500?Math.ceil(W/1500):1;
    return Math.max(0,F.glassW(kind,W,n,type==='U_ORIEL'?(alpha||30):0))*Math.max(0,t3.head-d.sill-2*fw)/1e6};
})(FAC_SSOT);
/* ---------- W15-E0 (D-693, 결정 D-689 DB1–DB6 · §7 B · D-680 E0 · D-682): 통합 리소스 DB `RES` = MAT · ASM · DEF · RUN · NAME
   원칙: 엔진은 그대로 두고 (§7 B) 기하 '만들기'만 여기 하나로 — 족마다 생성 함수 하나 (창호 · 벽 겹 · 계단 · EV · 지붕).
   그리는 쪽 (캔버스 평면 · DXF · 3D · .3dm · 공공층 평면 · 일람표)은 RES만 읽고 숫자 상수를 갖지 않는다.
   ASM 등급 열 = INT · STR · ENV (DB2, .3dm 그룹 G2와 같은 열). DOM 없음 (⑦b 일꾼 · w8.js도 그대로 읽음).
   값 = 이미 정한 것만 옮김 (D-677 · W15-6 K1 · W15-R R2 · w8 ROOF_ASM · W4_DEF · LAW), 새 수치 = 없음. 식 · 묶음 = ai-draft. */
var RES=(function(F){
  /* RUN — 계산 결과 캐시 (DB3): 키 = 입력 문자열 (해시 방식은 W8.sceneKey와 같음: 입력을 이어 붙인 키), 상한 1000 (넘으면 그 칸만 비움) */
  var RUNM={},ST={};
  var RUN={cap:1000,stat:ST,
    memo:function(ns,key,fn){var m=RUNM[ns]||(RUNM[ns]=new Map()),s=ST[ns]||(ST[ns]={hit:0,miss:0});if(m.has(key)){s.hit++;return m.get(key)}s.miss++;var v=fn();if(m.size>=RUN.cap)m.clear();m.set(key,v);return v},
    clear:function(ns){if(ns){if(RUNM[ns])RUNM[ns].clear()}else Object.keys(RUNM).forEach(function(k){RUNM[k].clear()})},
    size:function(ns){return RUNM[ns]?RUNM[ns].size:0}};
  /* 등급 (DB2 · G2): 3D 레이어 → INT · STR · ENV. w8.js GRP_GRADE가 여기를 읽음 */
  var GRADE={fin_wall:'ENV',fin_roof:'ENV',insul:'ENV',glass:'ENV',frame:'ENV',rail:'ENV',rc:'STR',slab:'STR',beam:'STR',col:'STR',found:'STR',lean:'STR',gravel:'STR',ramp:'STR',part:'INT',ffin:'INT',cfin:'INT',door:'INT',stair:'INT',ev:'INT'};
  /* MAT 재료 8 (D-671 ① 별칭) + NAME (매체별 이름 열, §7: 같은 재료 4 이름 → 키 1) */
  var MAT=[
    {k:'SLATE',m:'M_SP',ko:'천연 슬레이트',w8:'BODY_Slate',rnd:'M02_Slate_Natural'},
    {k:'CLAY',m:'M_CP',ko:'점토 패널',w8:'BODY_Clay_Panel',rnd:'M12_Clay_Panel_Dark'},
    {k:'SSL',m:'M_SL',ko:'밝은 스테인리스',w8:'TOP_Stainless_Light',rnd:'TOP_Stainless_Light'},
    {k:'STEEL',m:'M_SD',ko:'어두운 강철',w8:'PUB_Steel_Shopfront',rnd:'PUB_Steel_Shopfront'},
    {k:'WOOD',m:'M_W',ko:'목재',w8:'Wood_Reveal_Window',rnd:'Wood_Reveal_Window'},
    {k:'BRICK',m:'M_BR',ko:'벽돌',w8:'PUB_Brick',rnd:'M03_Brick_Dark'},
    {k:'CONC',m:'M_CC',ko:'콘크리트',w8:'PL_Concrete_Band',rnd:'PL_Concrete_Band'},
    {k:'ZINC',m:'M_ZN',ko:'징크',w8:'ROOF_Zinc',rnd:'ROOF_Zinc'}];
  var NAME={mat:MAT,
    /* 이름표: 키 → 매체 이름 (m · ko · w8 · rnd). 모르는 키 = 키 그대로 */
    of:function(k,medium){var r=MAT.find(function(x){return x.k===k||x.m===k});return r?(medium?r[medium]:r.k):k},
    col:function(medium){var o={};MAT.forEach(function(r){o[r.k]=r[medium]});return o},
    /* 블록 이름 (E6 · W8): 족 · 종류 · 치수 → 이름 한 곳 */
    blk:{win:function(code,W){return 'SUB-'+code+'-'+Math.round(W)},evDoor:function(d){return 'EV-DOOR-'+d.w+'x'+d.h},evStd:function(W,D){return 'EV-STD-'+Math.round(W)+'x'+Math.round(D)},
      stair:function(W,L,H,g){return 'STAIR-U-'+Math.round(W)+'x'+Math.round(L)+'-H'+Math.round(H)+(g?'-G':'')}}};
  /* ASM 겹 (DB2) — 부위마다 [레이어 id, 두께, 이름, 등급]. 값 = 이미 정한 것 */
  var gOf={fin_in:'INT',rc:'STR',pf:'ENV',vent:'ENV',clad:'ENV'};
  var ASM={
    wall:F.t1.layers.map(function(l){return {id:l.id,n:l.n,t:l.t,gap:!!l.gap,side:l.side,grade:gOf[l.id]}}),   /* 주거 외벽 455 (D-677, W15-2a) */
    wallT:F.t1.T,
    pubFace:[{id:'brick',n:'벽돌',t:90,grade:'ENV'},{id:'air',n:'공기층',t:40,gap:true,grade:'ENV'},{id:'pf',n:'단열',t:160,grade:'ENV'}],   /* 공공층 바깥면 365 중 RC 바깥 (W15-6 K1) — W16-5가 본체로 */
    /* 공공층 한 덩어리 벽 (W4, 겹 없음) — W16-5가 위 겹으로 바꿀 때까지 값만 여기 */
    pub:{tExt:300,tIn:150,tCore:250,tRet:400,tRamp:300,tLow:250,winT:350,grade:'STR'},
    slab:{res:{slab:210,fin:110},pub:{slab:300,fin:50},grade:{slab:'STR',fin:'INT'}},
    core:{t:250,grade:'STR'},party:{t:150,grade:'STR'},nonlb:{t:100,grade:'INT'},
    /* 지붕 겹 (w8 ROOF_ASM에서 옮김 — 아래 → 위 [레이어, 두께, 이름]). 경사 450 (W15-R R2) · 테라스 550 */
    roof:{pitched:[['part',20,'내부 마감'],['slab',200,'구조체'],['insul',5,'방습층'],['insul',150,'외단열'],['fin_roof',45,'방수시트 + 통기층 (각재)'],['fin_roof',30,'구조용 합판 + 징크 스탠딩심 0.7t (심 25, D-624)']],
      flat:[['slab',210,'RC 슬래브'],['insul',10,'복합방수'],['insul',150,'외단열'],['fin_roof',80,'배수판 · 보호몰탈'],['fin_roof',100,'데크']]},
    /* 공공층 계단 (W4) — 주거 계단은 LAW.stair */
    stairPub:{riser:160,tread:300,land:1500}};
  ASM.gradeOf=function(lay){return GRADE[lay]||'INT'};
  /* DEF — 족마다 생성 함수 하나 */
  var WP={frameW:60,sill:F.t3.sill.def,head:F.t3.head,glassT:24,paneT:10,full:/FULL|BALC|LOG|CW/};
  var BG=function(){return typeof BLOCK_GEOM!=='undefined'?BLOCK_GEOM:(typeof require==='function'?require('./neon/out/block-geom.js'):null)};
  var win={P:WP,
    /* 이름 → {code, W, q, full} (3D 인스턴스 · W4 블록 · 평면 코드 모두 이 한 해석) */
    code:function(name,o){o=o||{};var m;
      if((m=/^SUB-(U_[A-Z_]+)-(\d+)/.exec(name)))return {code:m[1],W:o.w||+m[2],q:{ang:o.oriel&&o.oriel.ang||o.ang,flip:o.oriel&&o.oriel.flip||o.flip,box:o.boxOut||0},full:/U_BALC|U_LOG/.test(m[1])};
      if((m=/^(U_BALC|U_LOG)$/.exec(name)))return {code:m[1],W:o.w||900,q:{},full:true};   /* facadeSubModGen 발코니 · 로지아 문 (이름에 폭 없음 — 블록 정의는 이름 하나, 옛 것과 같음) */
      if((m=/^WIN-ORIEL-W-A(\d+)([LR])/.exec(name)))return {code:'U_ORIEL',W:o.w||1200,q:{ang:+m[1],flip:m[2]},full:false};
      if((m=/^WIN-(STD|CW|HIGH)-?(\d+)?/.exec(name)))return {code:'WIN-'+m[1],W:o.w||+(m[2]||900),q:{},full:m[1]==='CW'};
      if((m=/^WIN-(FULL|BALC|LOG)/.exec(name)))return {code:'WIN-CW',W:o.w||900,q:{},full:true};
      if((m=/^DOOR-SLIDE-?(\d+)?/.exec(name)))return {code:'DOOR-SLIDE',W:o.w||+(m[1]||900),q:{},full:true};
      return null},
    /* 평면 정의 (캔버스 · DXF 블록 · 공공층) = BLOCK_GEOM 한 곳. 키 = code · W · T · q */
    plan:function(code,W,T,q){q=q||{};W=Math.round(W);T=Math.round(T);var k=[code,W,T,q.box||0,q.ang||0,q.flip||''].join('|');
      return RUN.memo('win.plan',k,function(){var B=BG();if(!B)return null;try{
        if(code==='U_BALC'||code==='U_LOG'||code==='DOOR-SLIDE')return B.buildDoor('SLIDE',{W:W,wallT:T});
        if(code==='WIN-STD')return B.buildWin('STD',{W:W,wallT:T});if(code==='WIN-CW')return B.buildWin('CW',{W:W,wallT:T});if(code==='WIN-HIGH')return B.buildWin('HIGH',{W:W,wallT:T});
        if(code==='U_ORIEL')return B.buildSubModule('U_ORIEL',{W:W,wallT:T,alpha:q.ang||15,flip:q.flip||'R',setbackRem:q.setback!=null?q.setback:(typeof W6_DEF!=='undefined'?W6_DEF.orielMaxOut:undefined)});
        if(code==='U_WIN')return B.buildSubModule('U_WIN',{W:W,wallT:T,boxOut:q.box||0});
        return B.buildSubModule(code,{W:W,wallT:T})}catch(e){return null}})},
    /* 3D 정의 = 평면 정의를 세움 (DB5: 같은 키 → z_cut에서 자르면 평면 조각과 같음). 좌표 = 평면과 같음 (x 개구 따라, y 벽 가운데 0 · 바깥 +).
       Frames · Doors 사각형 = 상자 (창대 … 머리), 벽이 아닌 Solid (배플 등) = 상자, Solid 'wall' = 벽 그래프 몫 (만들지 않음),
       Glass 짝선 (_in · _out) = 그 사이 상자, 홑 Glass 선 = paneT 판, 머리 · 창대 가로대 = 창틀 범위 × frameW. 기호선 (열림 · 블라인드 · 창대선) = 3D 없음 */
    solid:function(code,W,T,q,full){var g=win.plan(code,W,T,q);q=q||{};var k=[code,Math.round(W),Math.round(T),q.box||0,q.ang||0,q.flip||'',full?1:0].join('|');
      return RUN.memo('win.solid',k,function(){if(!g)return [];var s=full?0:WP.sill,h=WP.head,fw=WP.frameW,o=[],R=function(x0,x1,y0,y1,z0,z1,lay){if(x1-x0>0.1&&y1-y0>0.1)o.push({P:[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}],z0:z0,z1:z1,lay:lay})},
        Q=function(a,b,t,z0,z1,lay){var dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);if(L<1)return;var nx=-dy/L*t/2,ny=dx/L*t/2;o.push({P:[{x:a.x+nx,y:a.y+ny},{x:b.x+nx,y:b.y+ny},{x:b.x-nx,y:b.y-ny},{x:a.x-nx,y:a.y-ny}],z0:z0,z1:z1,lay:lay})};
        var fx=[],fy=[];(g.rects||[]).forEach(function(r){var role=r.role||'';if(r.subLayer==='Solid'&&/wall/.test(role))return;if(/balc_slab|balc_rail/.test(role))return;
          var lay=r.subLayer==='Doors'?'door':r.subLayer==='Glass'?'glass':'frame';R(r.x,r.x+r.w,r.y,r.y+r.h,s,h,lay);if(r.subLayer==='Frames'){fx.push(r.x,r.x+r.w);fy.push(r.y,r.y+r.h)}});
        var L=(g.lines||[]).filter(function(l){return l.subLayer==='Glass'&&!/balc_rail/.test(l.role||'')}),used={};
        L.forEach(function(l,i){var r=l.role||'';if(used[i])return;var m=/^(.*)_in$/.exec(r);if(m){var j=L.findIndex(function(x,jj){return !used[jj]&&x.role===m[1]+'_out'});if(j>=0&&Math.abs(l.y1-l.y2)<0.1&&Math.abs(L[j].y1-L[j].y2)<0.1){used[i]=used[j]=1;
          R(Math.max(Math.min(l.x1,l.x2),Math.min(L[j].x1,L[j].x2)),Math.min(Math.max(l.x1,l.x2),Math.max(L[j].x1,L[j].x2)),Math.min(l.y1,L[j].y1),Math.max(l.y1,L[j].y1),s+(s?fw:0),h-fw,'glass');return}}
          used[i]=1;Q({x:l.x1,y:l.y1},{x:l.x2,y:l.y2},WP.paneT,s+(s?fw:0),h-fw,'glass')});
        if(fx.length){var x0=Math.min.apply(null,fx),x1=Math.max.apply(null,fx),y0=Math.min.apply(null,fy),y1=Math.max.apply(null,fy);R(x0,x1,y0,y1,h-fw,h,'frame');if(s>0)R(x0,x1,y0,y1,s,s+fw,'frame');
          /* 세로틀은 가로대 사이만 (겹침 0) */o.forEach(function(p){if(p.lay==='frame'&&p.z0===s&&p.z1===h){p.z0=s+(s?fw:0);p.z1=h-fw}})}
        return o})},
    /* 평면 정의 → 공공층 w4DrawBlock 모양 {lines, rects, arcs} (BLOCK_DEF.win이 읽음) */
    planW4:function(code,W,T){var g=win.plan(code,W,T,{});if(!g)return null;var h=T/2;
      return {lines:(g.lines||[]).filter(function(l){return l.subLayer!=='Doors'}).map(function(l){return [[l.x1,l.y1],[l.x2,l.y2]]}),arcs:[],rects:(g.rects||[]).map(function(r){return [[r.x,r.y],[r.x+r.w,r.y+r.h]]}),dash:code==='WIN-HIGH',ylo:-h-5,yhi:h+5}}};
  /* 계단 (stairOf · W4 공공층): kind 'pub' = ASM.stairPub (단 160 · 디딤 300), 그 밖 = LAW.stair (단 ≤ 180 · 디딤 260 · 참 1200) */
  var stair=function(FH,ground,kind){if(kind==='pub'){var Sp=ASM.stairPub,n=Math.ceil(FH/Sp.riser);return {FH:FH,n:n,riser:FH/n,tread:Sp.tread,land:Sp.land,L:n*Sp.tread+Sp.land}}
    var S=LAW.stair,every=ground?S.landingEveryGround:S.landingEvery,Wd=S.flights*S.width+S.flightGap,nf=S.flights;if(!ground&&FH/nf>every+1e-9&&FH/3<=every+1e-9)nf=3;var fl=FH/nf,nn=Math.ceil(fl/S.riserMax-1e-9);
    return {FH:FH,ground:ground,nf:nf,fl:fl,n:nn,riser:fl/nn,L:(nn-1)*S.treadMin+2*S.landingDepth,W:Wd,ok:fl<=every+1e-9}};
  /* EV (코어 카탈로그 cshape part ev의 치수는 LAW.ev, 여기 = 평면 기호 · 3D 샤프트 · 문) */
  var ev={door:{w:900,h:2100,fr:100,shaftT:200},stdT:60,stdH:2400,
    plan:function(W,D){var lines=[],rects=[[[150,350],[W-150,D-500]],[[190,390],[W-190,D-540]],[[W/2-600,D-420],[W/2+600,D-220]]];lines.push([[190,390],[W-190,D-540]],[[W-190,390],[190,D-540]],[[W/2,0],[W/2,D]],[[W/2-500,60],[W/2,60]],[[W/2,100],[W/2+500,100]],[[W/2-550,0],[W/2-550,160]],[[W/2+550,0],[W/2+550,160]]);return {lines:lines,arcs:[],rects:rects,ylo:-5,yhi:D+5}},
    /* 문 RO = 문 + 틀 × 2 (W-C2 C4 · C5) */
    ro:function(){var d=ev.door;return d.w+2*d.fr},
    doorSolid:function(){var d=ev.door,o=[],R=function(x0,x1,y0,y1,lay){o.push({P:[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}],z0:0,z1:d.h,lay:lay})};R(0,d.fr,0,d.shaftT,'frame');R(d.fr+d.w,2*d.fr+d.w,0,d.shaftT,'frame');R(d.fr,d.fr+d.w,d.shaftT*0.4,d.shaftT*0.6,'door');return o},
    stdSolid:function(W,D){var t=ev.stdT,H=ev.stdH,o=[],R=function(x0,x1,y0,y1){o.push({P:[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}],z0:0,z1:H,lay:'ev'})};R(0,W,0,t);R(0,t,0,D);R(W-t,W,0,D);R(0,W,D-t,D);return o}};
  var roof=function(kind){return ASM.roof[kind]||ASM.roof.pitched};
  /* 벽 겹 (본체 WALL_DEF · w10WallParts · 3D가 읽음) = ASM.wall 한 곳. 레이어 id → 두께 */
  var wallT=function(id){var l=ASM.wall.find(function(x){return x.id===id});return l?l.t:null};
  /* W15-R ④ (D-686 §2): 최상층 창 머리 상한 = 외벽 바깥면 지붕 밑면 z_u0 = zc − 450/cosθ − 365·tanθ (FFL 기준, θ = 칸 경사 °) */
  var zU0=function(zc,deg){var t=deg*Math.PI/180;return zc-450/Math.cos(t)-365*Math.tan(t)};
  roof.zU0=zU0;roof.headTop=function(type,deg){return zU0(type==='M'?4000:3000,deg)-150};   /* 150 = 머리 후레싱 · 리턴 여유 (C2 200 ≈ 185, ai-draft) */
  /* W15-6 (D-712, 결정 D-688 K1–K5 · 회의록 §3 기본값): 외피 세트 표 ② · 줄눈 격자 · X · Y 이음 · T6 모듈 표. 값 = 회의록 그대로 (ai-draft 수치 · 출처 '원문 미확인' 그대로).
     K1: RC 반 75 + PF + 통기 tv + 외피 tc = 바깥면 365 (전 세트) · K2: 격자 gv (세로 줄 간격) × gh (가로 줄 간격), null = 그 방향 줄 없음, 'X' = X 이음만 · 줄눈 10 */
  var OUT=365,XJ=-215,YJ=3600,JW=10,ALL=['U_WALL','U_BAFFLE','U_ORIEL','U_VENT','U_WIN','U_WIN_BL','U_BALC','U_LOG','WIN-SKY'];
  var SET={
    W:{tc:20,tv:60,pf:210,U:0.147,grid:null,corner:null,fix:null,allow:ALL,src:'D-677 · D-678 C7 (화이트 = 줄눈 없음)'},
    T1:{tc:20,tv:60,pf:210,U:0.147,grid:{gv:null,gh:300},corner:'금속 꺾음판',fix:'못 · 후크',allow:ALL,src:'D-677 · 천연 슬레이트 600×300 (자리표시)'},
    T2:{tc:30,tv:50,pf:210,U:0.147,grid:{gv:1200,gh:300},corner:'꺾음 모서리 판',fix:'레일 클립',allow:ALL.concat(['BOX']),src:'압출 테라코타 30 (NBK TERRART 계열, 원문 미확인)'},
    T5:{tc:20,tv:60,pf:210,U:0.147,grid:{gv:1200,gh:'X'},corner:'판 접음',fix:'레일 클립',allow:ALL,src:'카세트 패널 관행'},
    T6:{tc:90,tv:40,pf:160,U:0.132,grid:{gv:200,gh:67,hatch50:true},corner:'맞물림',fix:'벽돌 타이 + 공기층',lintel:'스테인리스 앵글',
      faces:{street:['U_CW','U_DOOR','U_WALL'],court:['U_WIN','U_WIN_BL','U_VENT','U_WALL','U_DOOR']},
      cw:{mullD:150,pier:1200,glass:0.75,mullW:1500,transom:2400,door:900},src:'KS 190×90×57 (원문 미확인) · U 0.124 + 타이 → 0.132 (F8)'}};
  SET.T6.allow=SET.T6.faces.court;
  var setOut=function(id){var s=SET[id];return s?75+s.pf+s.tv+s.tc:null};   /* = 365 (K1 검사) */
  var allow=function(id,face){var s=SET[id];if(!s)return ALL;return face&&s.faces&&s.faces[face]?s.faces[face]:s.allow};
  /* K5 상가 전면: CW 칸 폭 W → 멀리언 칸 수 ceil(W/1500) · 트랜섬 2400 / 가로면 길이 L, 피어 n개 → 유리율 */
  var cwBay=function(W){var C=SET.T6.cw,n=Math.max(1,Math.ceil(W/C.mullW)),x=[];for(var i=0;i<=n;i++)x.push(W*i/n);return {n:n,mullX:x,transom:C.transom,door:C.door}};
  var glassRatio=function(L,nPier){return L>0?(L-nPier*SET.T6.cw.pier)/L:0};
  /* K2–K4 이음 · 줄눈 (면 하나, 펼친 입면 좌표 x = along 0…len, z = 절대 높이).
     f = {len, z0, z1, ffl:[층 FFL…], open:[{x0,x1,z0,z1}], set, rule:'S'|'X'|'Y', pair:[a,b], flip, S (축척)}
     돌려줌 = {xj:[z…] X 이음 높이, yj:[[[x,z]…]] Y 이음 폴리라인 (개구 둘레로 돎), grid:[[x0,z0,x1,z1]] 줄눈 (개구 선에서 자름), hatch:[세트] 1:50 해치로 대신, openSet:[세트]} */
  var joints=function(f){
    var P=f.pair||['T1','T2'];if(f.flip)P=[P[1],P[0]];
    var XZ=(f.ffl||[]).map(function(z){return z+XJ}).filter(function(z){return z>f.z0&&z<f.z1}).sort(function(a,b){return a-b});
    var band=function(z){var i=0;XZ.forEach(function(q){if(z>=q)i++});return i},
      setAt=function(x,z){return f.rule==='X'?P[band(z)%2]:f.rule==='Y'?P[Math.floor(x/YJ)%2]:f.set},
      O=f.open||[],S=f.S||20,out={xj:XZ.slice(),yj:[],grid:[],hatch:[],openSet:O.map(function(o){return setAt((o.x0+o.x1)/2,(o.z0+o.z1)/2)})};
    /* 선분에서 개구 안 구간 빼기 (수평 · 수직 선만) */
    var cut=function(x0,z0,x1,z1){var segs=[[x0,z0,x1,z1]];O.forEach(function(o){var nx=[];segs.forEach(function(s){
      if(s[1]===s[3]){var z=s[1];if(z<=o.z0||z>=o.z1||s[2]<=o.x0||s[0]>=o.x1){nx.push(s);return}if(s[0]<o.x0)nx.push([s[0],z,o.x0,z]);if(s[2]>o.x1)nx.push([o.x1,z,s[2],z])}
      else{var x=s[0];if(x<=o.x0||x>=o.x1||s[3]<=o.z0||s[1]>=o.z1){nx.push(s);return}if(s[1]<o.z0)nx.push([x,s[1],x,o.z0]);if(s[3]>o.z1)nx.push([x,o.z1,x,s[3]])}});segs=nx});return segs};
    /* K4 Y 이음 = 3600 격자, 개구를 지나면 개구 둘레 (창대 → 개구 세트 반대쪽 잼 → 머리) */
    if(f.rule==='Y')for(var k=1;k*YJ<f.len;k++){var x=k*YJ,hit=O.filter(function(o){return x>o.x0&&x<o.x1}).sort(function(a,b){return a.z0-b.z0}),pl=[[x,f.z0]];
      hit.forEach(function(o){var j=(o.x0+o.x1)/2<x?o.x1:o.x0;pl.push([x,o.z0],[j,o.z0],[j,o.z1],[x,o.z1])});pl.push([x,f.z1]);out.yj.push(pl)}
    /* K2 줄눈: 영역 (Y 칸 × X 띠) 마다 그 세트 격자. 원점 = 면 시작 · 아래 이음 */
    if(S<=50){var xs=[0],zs=[f.z0].concat(XZ,[f.z1]);if(f.rule==='Y')for(var q=YJ;q<f.len;q+=YJ)xs.push(q);xs.push(f.len);
      for(var a=0;a+1<xs.length;a++)for(var b=0;b+1<zs.length;b++){var xa=xs[a],xb=xs[a+1],za=zs[b],zb=zs[b+1],sid=setAt((xa+xb)/2,(za+zb)/2),g=SET[sid]&&SET[sid].grid;if(!g)continue;
        if(S>20&&g.hatch50){if(out.hatch.indexOf(sid)<0)out.hatch.push(sid);continue}
        if(g.gv)for(var gx=Math.ceil((xa+1e-6)/g.gv)*g.gv;gx<xb-1e-6;gx+=g.gv)out.grid=out.grid.concat(cut(gx,za,gx,zb));
        if(typeof g.gh==='number')for(var gz=za+g.gh;gz<zb-1e-6;gz+=g.gh)out.grid=out.grid.concat(cut(xa,gz,xb,gz))}}
    return out};
  /* W17c (W16-7, D-718): 문 평면 · 위생기구 = 기준층 · 공공층 같은 정의 (공공층 전용 블록 0). door.plan(type,w,t) → {lines, rects, arcs} · fix = 장애인 칸 1.6 × 2.0 (W16-4 hard) */
  var door={plan:function(type,w,t){var h=t/2,lines=[[[0,-h],[0,h]],[[w,-h],[w,h]]],arcs=[],rects=[];
    if(type==='DOUBLE'){var q=w/2;rects.push([[0,h],[45,h+q]],[[w-45,h],[w,h+q]]);arcs.push([[0,h],q,0],[[w,h],q,1])}
    else if(type==='SLIDE'){rects.push([[0,-25],[w/2+100,0]],[[w/2-100,0],[w,25]])}
    else if(type==='OVERHEAD'){lines.push([[0,0],[w,0]])}
    else{rects.push([[0,h],[45,h+w]]);arcs.push([[0,h],w,0])}
    return {lines:lines,arcs:arcs,rects:rects,txt:type==='FIRE'?'FD':null,ylo:-h-5,yhi:h+(type==='DOUBLE'?w/2:type==='SLIDE'?30:w)+5}},re:'^04\\.dor'},
    fix={wcDis:{W:1600,D:2000},re:{win:'^03\\.win',ev:'^08\\.cor_e'}};
  return {v:1,MAT:MAT,ASM:ASM,DEF:{win:win,stair:stair,ev:ev,door:door,fix:fix,roof:roof,wallT:wallT,joints:joints,cwBay:cwBay,glassRatio:glassRatio,allow:allow,setOut:setOut},SET:SET,JOINT:{out:OUT,xz:XJ,y:YJ,w:JW},RUN:RUN,NAME:NAME,GRADE:GRADE,src:'D-689 · D-693 · D-712'};
})(FAC_SSOT);
if(typeof module==='object'&&module.exports)module.exports.RES=RES;
