/* iso.js — core-planner stage 0–7 isometric diagrams (21 panels, one fixed camera).
   Data: a snapshot read through getPortfolioApi() (D-695: no static JSON).  voice: ai-draft.
   Browser: window.UHP_ISO, node: module.exports (for tests). */
var UHP_ISO_F=function (root) {
"use strict";

/* ---------- snapshot from the core-planner api ---------- */
function snapshot(A){
  var S=A.getW8Scene(); if(!S) throw new Error("3D 장면이 없습니다 (core-planner에서 계산을 먼저 돌리세요)");
  return {doc:A.getDoc(),cores:A.getCores(),rooms:A.getRooms(),
    scene:{levels:S.levels,site:S.site,outer:S.outer,inner:S.inner,secLines:S.secLines,key:S.key},
    meshes:S.meshes.map(function(x){return {lay:x.lay,n:x.o&&x.o.name||"",t:x.o&&x.o.t,v:Array.prototype.slice.call(x.m.v),f:Array.prototype.slice.call(x.m.t)};})};
}

/* ---------- classify meshes (ai-draft mapping of 3D layers to stages) ---------- */
var SKIP={lean:1,gravel:1,frame:1,door:1,cfin:1,insul:1};
function lvl(n){var m=/^(B\d|\d+F)/.exec(n||"");return m?m[1]:null;}
function classify(m){
  var n=m.n||"", L=lvl(n), roof=/지붕 v2/.test(n);
  m.level=L; m.res=!!(L&&/^[3-9]F|^\d\dF/.test(L)); m.low=!!(L&&(/^B/.test(L)||L==="1F"||L==="2F"));
  if(m.lay==="context") m.k="context";
  else if(m.lay==="terrain"||m.lay==="site_bnd"||m.lay==="soil") m.k="site";
  else if(/천창/.test(n)) m.k="skylight";
  else if(/테라스 데크/.test(n)) m.k="terrace";
  else if(roof) m.k="roof";
  else if(m.lay==="ramp") m.k="ramp";
  else if(m.lay==="stair"||m.lay==="ev"||(m.lay==="rc"&&/core/.test(n))||(m.lay==="found"&&/EV/.test(n))) m.k="core";
  else if(m.lay==="rail"&&/R_LOG|C_IN/.test(n)) m.k="balcony";
  else if(m.lay==="rail") m.k="core";
  else if(m.lay==="col"||m.lay==="beam") m.k="frame";
  else if(m.lay==="rc"&&/party/.test(n)) m.k="party";
  else if(m.lay==="rc") m.k="wall";
  else if(m.lay==="slab"||m.lay==="ffin") m.k="slab";
  else if(m.lay==="part") m.k="part";
  else if(m.lay==="glass") m.k="glass";
  else if(m.lay==="fin_wall") m.k="skin";
  else if(m.lay==="found") m.k="found";
  else m.k="other";
  m.skip=!!SKIP[m.lay]||(m.lay==="ffin"&&!/테라스/.test(n));
  return m;
}

/* ---------- faces: merge coplanar triangles of a mesh into outline polygons ---------- */
function faces(m){
  var v=m.v,t=m.f,groups={},out=[];
  for(var i=0;i<t.length;i+=3){
    var a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],wx=v[c]-v[a],wy=v[c+1]-v[a+1],wz=v[c+2]-v[a+2];
    var nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,l=Math.hypot(nx,ny,nz); if(l<1e-9) continue; nx/=l;ny/=l;nz/=l;
    var d=nx*v[a]+ny*v[a+1]+nz*v[a+2], key=Math.round(nx*200)+","+Math.round(ny*200)+","+Math.round(nz*200)+","+Math.round(d/5);
    (groups[key]=groups[key]||{n:[nx,ny,nz],tris:[]}).tris.push([t[i],t[i+1],t[i+2]]);
  }
  Object.keys(groups).forEach(function(k){
    var G=groups[k],E={};
    G.tris.forEach(function(tr){for(var j=0;j<3;j++){var p=tr[j],q=tr[(j+1)%3],kk=p<q?p+"_"+q:q+"_"+p;E[kk]=E[kk]?E[kk]+1:1;}});
    // directed boundary edges (keep triangle winding)
    var nxt={}; G.tris.forEach(function(tr){for(var j=0;j<3;j++){var p=tr[j],q=tr[(j+1)%3],kk=p<q?p+"_"+q:q+"_"+p;if(E[kk]===1)(nxt[p]=nxt[p]||[]).push(q);}});
    var used={},loops=[];
    Object.keys(nxt).forEach(function(s0){ s0=+s0; while(nxt[s0]&&nxt[s0].length){ var loop=[s0],cur=nxt[s0].pop(),guard=0;
        while(cur!==s0&&guard++<10000){loop.push(cur);var nn=nxt[cur];if(!nn||!nn.length)break;cur=nn.pop();}
        if(loop.length>=3) loops.push(loop.map(function(ix){return [v[ix*3],v[ix*3+1],v[ix*3+2]];})); } });
    if(loops.length) out.push({n:G.n,loops:loops});
  });
  return out;
}

/* ---------- camera: one for all panels ---------- */
function camera(az,el){
  var ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
  return {az:az,el:el,
    p:function(x,y,z){var u=x*ca-y*sa,w=x*sa+y*ca;return [u,-(w*se+z*ce),w*ce-z*se];},   // screen x, screen y (down), depth (far = large)
    f:[sa*ce,ca*ce,-se]};                                                                // world direction away from viewer
}

/* ---------- prepared model ---------- */
function prepare(snap,opt){
  opt=opt||{}; var cam=camera((opt.az!=null?opt.az:-35)*Math.PI/180,(opt.el!=null?opt.el:30)*Math.PI/180);
  var polys=[],bb=[1e18,1e18,-1e18,-1e18];
  snap.meshes.forEach(function(m,mi){
    classify(m); if(m.skip) return;
    faces(m).forEach(function(F){
      var vis=F.n[0]*cam.f[0]+F.n[1]*cam.f[1]+F.n[2]*cam.f[2]<1e-6; if(!vis) return;
      var pl=F.loops.map(function(L){return L.map(function(q){return cam.p(q[0],q[1],q[2]);});}), dz=0,c=0;
      pl[0].forEach(function(q){dz+=q[2];c++;});
      if(m.k!=="context") pl.forEach(function(L){L.forEach(function(q){bb[0]=Math.min(bb[0],q[0]);bb[1]=Math.min(bb[1],q[1]);bb[2]=Math.max(bb[2],q[0]);bb[3]=Math.max(bb[3],q[1]);});});
      polys.push({m:m,mi:mi,n:F.n,pl:pl,d:dz/c+(m.k==="site"?1e7:0)});   // ground slightly behind everything
    });
  });
  polys.sort(function(a,b){return b.d-a.d;});
  // core centres (from core meshes, per "코어 n")
  var cores={}; snap.meshes.forEach(function(m){var r=/코어 (\d+)/.exec(m.n);if(!r||m.k!=="core")return;var c=cores[r[1]]=cores[r[1]]||{x0:1e18,y0:1e18,x1:-1e18,y1:-1e18};
    for(var i=0;i<m.v.length;i+=3){c.x0=Math.min(c.x0,m.v[i]);c.x1=Math.max(c.x1,m.v[i]);c.y0=Math.min(c.y0,m.v[i+1]);c.y1=Math.max(c.y1,m.v[i+1]);}});
  return {snap:snap,cam:cam,polys:polys,bb:bb,cores:Object.keys(cores).map(function(k){var c=cores[k];return {id:+k,x:(c.x0+c.x1)/2,y:(c.y0+c.y1)/2};})};
}

/* ---------- colours ---------- */
function hex(c){c=c.replace("#","");if(c.length===3)c=c.split("").map(function(x){return x+x;}).join("");return [parseInt(c.slice(0,2),16),parseInt(c.slice(2,4),16),parseInt(c.slice(4,6),16)];}
function mix(c,k){var a=hex(c);return "#"+a.map(function(x){var y=Math.round(x*k);return ("0"+Math.max(0,Math.min(255,y)).toString(16)).slice(-2);}).join("");}
function tint(c,t){var a=hex(c);return "#"+a.map(function(x){return ("0"+Math.round(x+(255-x)*t).toString(16)).slice(-2);}).join("");}
function shade(n){ // 0 top, 1 left-lit side, 2 dark side
  if(n[2]>0.6) return 0; return (n[0]*-0.6+n[1]*-0.8)>0?1:2; }

/* ---------- 21 panels (ai-draft) ---------- */
var K=function(){var a=[].slice.call(arguments);return function(m){return a.indexOf(m.k)>=0;};};
var ALL=function(){return true;};
var NONE=function(){return false;};
var BUILDING=function(m){return m.k!=="context"&&m.k!=="site";};
var PANELS=[
 {st:0,verb:"SITE",ko:"대지 · 경사 지반",cap:"후평동 대지 경계와 원지반 등고선, 주변 건물",show:K("site","context"),hi1:K("site")},
 {st:0,verb:"TRACE",ko:"중심선",cap:"중정형 링의 중심선 (doc.cl)",show:K("site","context"),ov:"cl"},
 {st:0,verb:"OFFSET",ko:"링 폭 d",cap:"중심선 양쪽으로 d/2 — 바깥선 · 안쪽선",show:K("site","context"),ov:"ring"},
 {st:1,verb:"CORE",ko:"코어 배치",cap:"계단 · EV 코어, 링 둘레를 따라",show:K("site","context","core"),ov:"ringLight",hi1:K("core")},
 {st:1,verb:"REACH",ko:"피난 거리 40 m",cap:"코어마다 40 m 범위 (L-21)",show:K("site","context","core"),ov:"reach",hi1:K("core")},
 {st:1,verb:"GROUND",ko:"공공층 · 램프",cap:"1–2F 공공층, B1–B2 주차 램프",show:function(m){return K("site","context","core","ramp","frame")(m)||(m.low&&K("slab","wall","party","part","skin","glass")(m));},hi1:K("ramp"),hi2:function(m){return m.low&&m.k==="slab"&&!/^B/.test(m.level);}},
 {st:2,verb:"SPLIT",ko:"주호 나누기",cap:"3F 기준층을 세대벽(party)으로 나눔",show:function(m){return K("site","context")(m)||(m.low&&m.k!=="part")||(m.level==="3F"&&K("slab","party","core")(m));},hi1:function(m){return m.level==="3F"&&m.k==="party";},hi2:function(m){return m.level==="3F"&&m.k==="slab";}},
 {st:2,verb:"GRID",ko:"구조 그리드",cap:"기둥 · 전이보가 공공층 위 주거를 받침",show:function(m){return K("site","context","frame","core")(m)||(m.low&&m.k==="slab");},hi1:K("frame")},
 {st:2,verb:"STACK",ko:"벽 쌓기",cap:"3–6F 구조벽 · 세대벽 · 슬래브",show:function(m){return K("site","context","frame","core")(m)||m.low||(m.res&&K("slab","wall","party")(m));},hi1:function(m){return m.res&&K("wall","party")(m);}},
 {st:3,verb:"PARTITION",ko:"실 칸막이",cap:"3F 단면 높이까지 — 실내 벽",show:function(m){return K("site","context")(m)||m.low||(m.level==="3F"&&K("slab","wall","party","part","core")(m));},hi1:function(m){return m.level==="3F"&&m.k==="part";},hi2:function(m){return m.level==="3F"&&K("wall","party")(m);}},
 {st:3,verb:"FURNISH",ko:"가구",cap:"",need:"rooms",missing:"가구 · 실 배치: getRooms() 결과 없음 — 칸막이 계산 후 다시 그림"},
 {st:3,verb:"SIGHT",ko:"시선 · 정당화 그래프",cap:"",need:"rooms",missing:"시선 · 정당화 그래프: getRooms().op.syn 없음 — 칸막이 계산 후 다시 그림"},
 {st:4,verb:"CARVE",ko:"일조로 층수 깎기",cap:"최상층 슬래브 = 일조 사선 안에서 남은 높이",show:function(m){return K("site","context","core","frame")(m)||((m.low||m.res)&&K("slab","wall","party")(m));},hi1:function(m){return m.k==="slab"&&m.level&&m.res&&topLevel(m);}},
 {st:4,verb:"BALCONY",ko:"코너 발코니",cap:"R_LOG · C_IN 발코니 난간",show:BUILDINGorSite(["roof","skylight","terrace","glass","skin"]),hi1:K("balcony")},
 {st:5,verb:"ROOF",ko:"경사지붕",cap:"지붕 v2 — 칸마다 경사 · 구조체 · 마감",show:BUILDINGorSite(["glass","skin","skylight","terrace"]),hi1:K("roof")},
 {st:5,verb:"SKYLIGHT",ko:"천창 3×3",cap:"지붕 칸마다 결정론적 천창",show:BUILDINGorSite(["glass","skin","terrace"]),hi1:K("skylight"),hi2:NONE},
 {st:6,verb:"SKIN",ko:"파사드 모듈",cap:"외벽 마감 · 창 (테마 T1–T4)",show:ALL,hi1:K("skin"),hi2:function(m){return m.k==="glass";}},
 {st:6,verb:"ORIEL",ko:"사선 조망창",cap:"",need:"oriel",missing:"U_ORIEL 3D 부품이 장면에 없음 (D-693 ② 대기) — 자료 없음"},
 {st:6,verb:"TERRACE",ko:"옥상 테라스",cap:"지붕 칸 사이 테라스 데크",show:ALL,hi1:K("terrace")},
 {st:7,verb:"CUT",ko:"단면 A–A′",cap:"A–A′ 선에서 잘라 한쪽만",show:ALL,cut:true,ov:"sec"},
 {st:7,verb:"WHOLE",ko:"완성",cap:"전 단계 결과 — 같은 카메라",show:ALL}
];
var _top=null; function topLevel(m){return m.level===_top;}
function BUILDINGorSite(excl){return function(m){return excl.indexOf(m.k)<0;};}

/* ---------- draw one panel into a box (mm) ---------- */
function drawPanel(P,model,x,y,w,h,o){
  var T=o.T,f=o.f,sw=o.sw,acc1=o.acc1,acc2=o.acc2,s="",esc=o.esc;
  var head=f*2.2, foot=f*1.6, ax=x, ay=y+head, aw=w, ah=h-head-foot;
  // header: big stage number + verb + korean title
  s+=T(String(P.st),x,y+f*1.85,f*2.2,"start","800");
  s+=T(P.verb,x+f*1.9,y+f*0.95,f*0.95,"start","800");
  s+=T(P.ko,x+f*1.9,y+f*1.95,f*0.75,"start","","#444");
  s+="<line x1='"+x.toFixed(2)+"' x2='"+(x+w).toFixed(2)+"' y1='"+(y+head-f*0.15).toFixed(2)+"' y2='"+(y+head-f*0.15).toFixed(2)+"' stroke='#111' stroke-width='"+(sw*0.8).toFixed(3)+"'/>";
  var bb=model.bb, k=Math.min(aw/(bb[2]-bb[0]),ah/(bb[3]-bb[1]))*0.94, cx=ax+aw/2-(bb[0]+bb[2])/2*k, cy=ay+ah/2-(bb[1]+bb[3])/2*k;
  function X(q){return (cx+q[0]*k).toFixed(2);} function Y(q){return (cy+q[1]*k).toFixed(2);}
  var lack=P.missing&&!(P.need==="rooms"&&model.snap.rooms);
  if(lack){
    var g="";g+="<rect x='"+(ax+aw*0.1).toFixed(2)+"' y='"+(ay+ah*0.25).toFixed(2)+"' width='"+(aw*0.8).toFixed(2)+"' height='"+(ah*0.5).toFixed(2)+"' fill='none' stroke='#999' stroke-width='"+sw.toFixed(3)+"' stroke-dasharray='"+(f*0.3).toFixed(2)+" "+(f*0.25).toFixed(2)+"'/>";
    var L=o.wrap(P.missing,aw*0.7,f*0.62);L.forEach(function(t,i){g+=T(t,ax+aw/2,ay+ah/2-(L.length-1)*f*0.4+i*f*0.8,f*0.62,"middle","","#666");});
    s+=g+T("자료 없음",x,y+h-f*0.45,f*0.62,"start","700","#666"); return s;
  }
  var cid="c"+o.id; s+="<clipPath id='"+cid+"'><rect x='"+ax.toFixed(2)+"' y='"+ay.toFixed(2)+"' width='"+aw.toFixed(2)+"' height='"+ah.toFixed(2)+"'/></clipPath><g clip-path='url(#"+cid+")' stroke-linejoin='round'>";
  var sec=P.cut&&model.snap.scene.secLines&&model.snap.scene.secLines[0], sx,sy,snx,sny;
  if(sec){sx=sec.a.x;sy=sec.a.y;var dx=sec.b.x-sec.a.x,dy=sec.b.y-sec.a.y,l=Math.hypot(dx,dy);snx=-dy/l;sny=dx/l;}
  var lw=sw*0.55;
  model.polys.forEach(function(pg){
    var m=pg.m; if(!P.show(m)) return;
    if(sec&&m.k!=="site"&&m.k!=="context"){var c=pg.pl,mx=0,my=0,vv=m.v;for(var i=0;i<vv.length;i+=3){mx+=vv[i];my+=vv[i+1];}mx/=vv.length/3;my/=vv.length/3;if((mx-sx)*snx+(my-sy)*sny<0)return;}
    var sh=shade(pg.n), fill, stroke="#111", wdt=lw;
    if(m.k==="context"){fill=["#ffffff","#f4f4f4","#e9e9e9"][sh];stroke="#bdbdbd";wdt=lw*0.7;}
    else if(m.k==="site"){fill=["#ffffff","#f2f2f2","#e6e6e6"][sh];stroke="#c8c8c8";wdt=lw*0.6;}
    else {fill=["#ffffff","#ececec","#d4d4d4"][sh];}
    if(P.hi1&&P.hi1(m)){fill=[tint(acc1,0.15),acc1,mix(acc1,0.78)][sh];stroke=mix(acc1,0.45);}
    else if(P.hi2&&P.hi2(m)){fill=[tint(acc2,0.15),acc2,mix(acc2,0.78)][sh];stroke=mix(acc2,0.45);}
    else if(m.k==="glass"){fill=["#e6e6e6","#cfcfcf","#bdbdbd"][sh];}
    var d=pg.pl.map(function(L){return "M"+L.map(function(q){return X(q)+","+Y(q);}).join("L")+"Z";}).join("");
    s+="<path d='"+d+"' fill='"+fill+"' stroke='"+stroke+"' stroke-width='"+wdt.toFixed(3)+"' fill-rule='evenodd'/>";
  });
  // overlays on the ground (z = 0)
  var cam=model.cam,doc=model.snap.doc,sc=model.snap.scene;
  function poly(pts,z,attrs,closed){return "<path d='M"+pts.map(function(p){var q=cam.p(p.x!=null?p.x:p[0],p.y!=null?p.y:p[1],z||0);return X(q)+","+Y(q);}).join("L")+(closed===false?"":"Z")+"' "+attrs+"/>";}
  if(P.ov==="cl"&&doc&&doc.cl) s+=poly(doc.cl.pts,0,"fill='none' stroke='"+acc1+"' stroke-width='"+(sw*3).toFixed(3)+"'");
  if((P.ov==="ring"||P.ov==="ringLight")&&sc.outer&&sc.inner){
    var ring=function(z,a){return "<path d='M"+sc.outer.map(function(p){var q=cam.p(p.x,p.y,z);return X(q)+","+Y(q);}).join("L")+"Z M"+sc.inner.map(function(p){var q=cam.p(p.x,p.y,z);return X(q)+","+Y(q);}).join("L")+"Z' fill-rule='evenodd' "+a+"/>";};
    s+=P.ov==="ring"?ring(0,"fill='"+tint(acc1,0.55)+"' fill-opacity='0.85' stroke='"+acc1+"' stroke-width='"+(sw*1.6).toFixed(3)+"'"):ring(0,"fill='#111' fill-opacity='0.06' stroke='#888' stroke-width='"+(sw*0.6).toFixed(3)+"' stroke-dasharray='"+(f*0.25).toFixed(2)+" "+(f*0.2).toFixed(2)+"'");
    if(P.ov==="ring"&&doc&&doc.cl) s+=poly(doc.cl.pts,0,"fill='none' stroke='#111' stroke-width='"+(sw*0.8).toFixed(3)+"' stroke-dasharray='"+(f*0.35).toFixed(2)+" "+(f*0.25).toFixed(2)+"'");
  }
  if(P.ov==="reach") model.cores.forEach(function(c){var pts=[];for(var i=0;i<48;i++){var a=i/48*Math.PI*2;pts.push([c.x+40000*Math.cos(a),c.y+40000*Math.sin(a)]);}
    s+=poly(pts,0,"fill='"+acc2+"' fill-opacity='0.08' stroke='"+acc2+"' stroke-width='"+(sw*1.1).toFixed(3)+"' stroke-dasharray='"+(f*0.35).toFixed(2)+" "+(f*0.25).toFixed(2)+"'");});
  if(P.ov==="sec"&&sec){var q1=cam.p(sec.a.x,sec.a.y,0),q2=cam.p(sec.b.x,sec.b.y,0);s+="<line x1='"+X(q1)+"' y1='"+Y(q1)+"' x2='"+X(q2)+"' y2='"+Y(q2)+"' stroke='"+acc1+"' stroke-width='"+(sw*2.4).toFixed(3)+"'/>";}
  s+="</g>";
  s+=T(P.cap,x,y+h-f*0.45,f*0.62,"start","","#444");
  return s;
}

/* ---------- sheet layouts ---------- */
function render(model,W,H,M,ctx,o){
  var th=ctx.titleH, top=M+th, iw=W-2*M, ih=H-2*M-th, bbw=model.bb[2]-model.bb[0], bbh=model.bb[3]-model.bb[1];
  _top=(model.snap.scene.levels||[]).filter(function(l){return l.kind==="res";}).map(function(l){return l.key;}).pop()||null;
  var list=PANELS.map(function(p,i){return {p:p,i:i};}).filter(function(x){return !o.only||o.only.indexOf(x.i)>=0;});
  var pages=[],titles=[],fUsed=0;
  function panelF(w,h){return Math.max(1.2,Math.min(w/14,h/9,th*0.55));}
  if(o.mode==="each"){
    list.forEach(function(x,k){var f=panelF(iw,ih),sw=Math.max(0.12,f*0.06);fUsed=f;
      pages.push(drawPanel(x.p,model,M,top+f*0.4,iw,ih-f*0.4,{T:o.T,f:f,sw:sw,acc1:o.acc1,acc2:o.acc2,wrap:o.wrap,id:"e"+k}));
      titles.push("Core Planner · 단계 "+x.p.st+" · "+x.p.verb);});
  } else {
    // one sheet: choose columns so the (same) panel is as large as possible
    var best=null,n=list.length;
    for(var c=1;c<=n;c++){var r=Math.ceil(n/c),g=Math.min(iw,ih)*0.02,pw=(iw-g*(c-1))/c,ph=(ih-g*(r-1))/r;
      var f=panelF(pw,ph),aw=pw,ah=ph-f*3.8,k=Math.min(aw/bbw,ah/bbh);if(ah<=0)continue;
      if(!best||k>best.k)best={c:c,r:r,g:g,pw:pw,ph:ph,k:k,f:f};}
    var b=best,s="",f=b.f,sw=Math.max(0.12,f*0.06);fUsed=f;
    list.forEach(function(x,k){var cc=k%b.c,rr=Math.floor(k/b.c);
      s+=drawPanel(x.p,model,M+cc*(b.pw+b.g),top+rr*(b.ph+b.g),b.pw,b.ph,{T:o.T,f:f,sw:sw,acc1:o.acc1,acc2:o.acc2,wrap:o.wrap,id:"s"+k});});
    pages.push(s); titles.push("Core Planner · 단계 0–7 아이소메트릭 ("+n+"칸)");
  }
  return {pages:pages.map(function(b){return "<g font-family='"+o.font+"' fill='#111'>"+b+"</g>";}),titles:titles,f:fUsed,
    info:(o.mode==="each"?list.length+"장 (그림마다 한 장)":"한 장 · "+list.length+"칸")+" · 패널 글자 <b>"+(fUsed/ctx.PT).toFixed(1)+" pt</b>"};
}

/* ---------- page (works in its own file or in a window written by core-planner) ---------- */
function page(){
var SNAP=null, MODEL=null, KEY="";
function boot(msg){var b=document.getElementById("boot");if(!b)return;
  b.innerHTML=msg+"<br><br>core-planner의 <b>출력 › 부록 시트 › 아이소 21</b> 버튼으로 열면 현재 설계를 바로 읽는다. 아니면 이전에 저장한 스냅숏 JSON을 고르세요.<br><br><input type='file' accept='.json'>";
  b.querySelector("input").onchange=function(ev){var fr=new FileReader();fr.onload=function(){start(JSON.parse(fr.result));};fr.readAsText(ev.target.files[0]);};}
function model(){var $=function(id){return document.getElementById(id);},az=+$("i-az").value,k=az+"";
  if(!MODEL||KEY!==k){MODEL=UHP_ISO.prepare(SNAP,{az:az,el:30});KEY=k;} return MODEL;}
function start(snap){
  SNAP=snap; var b=document.getElementById("boot"); if(b) b.remove();
  MMSHEET.mount({
    title:"단계 0–7 아이소메트릭",
    sub:"core-planner · 21칸 · 모든 칸 같은 카메라",
    filePrefix:"cp-iso",
    controls:'<label>배치</label><select id="i-mode"><option value="sheet">한 장에 21칸 모음</option><option value="each">그림마다 한 장 (21장)</option></select>'+
      '<label>카메라 방위 (°) — 21칸 공통</label><input id="i-az" type="number" step="5" value="-35">'+
      '<label>강조색 1 · 강조색 2</label><div class="row"><input id="i-c1" type="color" value="#ff5a1f"><input id="i-c2" type="color" value="#ffb000"></div>'+
      '<button class="dl alt" id="i-save">스냅숏 JSON 저장</button>',
    note:"voice: ai-draft. 3D 레이어(lay·부재 이름)를 단계에 잇는 규칙은 이 생성기가 정한 것이다. 자료가 없는 칸(가구·시선·사선 조망창)은 '자료 없음'으로 비워 둔다. 그림마다 한 장이면 출력 범위로 고른 장만 받는다.",
    sheets:[{key:"iso",kind:"custom",label:"아이소메트릭 · 단계 0–7",get:function(){
      var $=function(id){return document.getElementById(id);},M=model();
      return {title:"Core Planner · 단계 0–7 아이소메트릭",render:function(W,H,Mg,P,ctx){
        return UHP_ISO.render(M,W,H,Mg,ctx,{mode:$("i-mode").value,acc1:$("i-c1").value,acc2:$("i-c2").value,
          T:MMSHEET.T,wrap:MMSHEET.wrap,font:MMSHEET.FONT});}};}}],
    onReady:function(api){document.getElementById("i-save").onclick=function(){var a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([JSON.stringify(SNAP)],{type:"application/json"}));a.download="cp-iso-snapshot.json";a.click();};
      document.getElementById("i-c1").addEventListener("input",api.rerender);document.getElementById("i-c2").addEventListener("input",api.rerender);}
  });
}
try{
  var A=window.opener&&window.opener.getPortfolioApi&&window.opener.getPortfolioApi();
  if(A) start(UHP_ISO.snapshot(A)); else fetch("default-snapshot.json").then(function(r){if(!r.ok)throw 0;return r.json()}).then(start).catch(function(){boot("core-planner 창을 찾지 못했습니다.");});
}catch(e){boot("core-planner에서 읽지 못했습니다 ("+e.message+").");}
}

root.UHP_ISO={page:page,snapshot:snapshot,prepare:prepare,render:render,PANELS:PANELS,classify:classify,faces:faces};
if(typeof module!=="undefined") module.exports=root.UHP_ISO;
};
UHP_ISO_F(typeof window!=="undefined"?window:globalThis);
if(typeof window!=="undefined") window.UHP_ISO_SRC="("+UHP_ISO_F+")(window);";
