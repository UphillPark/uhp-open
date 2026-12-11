/* juho-unit-plan engine (JS), the single source for both widgets (tools/shared/ENGINE_SPLIT.md).
   Same rules and output as engine.py; checked by parity_test.py. Browser: window.JUHO, node: module.exports. */
(function (root) {
"use strict";
/* juho-unit-plan engine v0.7 — JS port of engine.py (same rules, same order, same output). */
var EPS = 1e-6, DOOR = 0.9, GRID = 0.05;
var RECIPES = {
  "LK":       [["거실","living",0,0,0,1],["주방/식당","kitchen",1,2,0,1]],
  "LK_E":     [["거실","living",0,0,0,1],["주방/식당","kitchen",1,1,0,1],["주방/식당","kitchen",2,2,0,0.6],["현관","entry",2,2,0.6,1]],
  "BB":       [["침실","bed",0,0,0,1],["복도","hall",1,1,0,1],["침실R","bed",2,2,0,1]],
  "BXB":      [["침실","bed",0,0,0,1],["복도","hall",1,1,0,0.45],["욕실","bath",1,1,0.45,1],["침실R","bed",2,2,0,1]],
  "MB":       [["침실","master",0,0,0,1],["복도","hall",1,1,0,1],["침실R","bed",2,2,0,1]],
  "B_BATH":   [["침실","bed",0,0,0,1],["복도","hall",1,1,0,1],["욕실","bath",2,2,0,1]],
  "B_ALPHA":  [["침실","bed",0,0,0,1],["복도","hall",1,1,0,1],["알파룸","alpha",2,2,0,1]],
  "B_ALPHA_P":[["침실","bed",0,0,0,1],["복도","hall",1,1,0,1],["알파룸","alpha",2,2,0,0.6],["팬트리","pantry",2,2,0.6,1]],
  "BE":       [["침실","bed",0,0,0,1],["복도","hall",1,1,0,0.55],["현관","entry",1,1,0.55,1],["욕실","bath",2,2,0,0.5],["다용도실","utility",2,2,0.5,1]],
  "BE_2B":    [["침실","bed",0,0,0,1],["복도","hall",1,1,0,0.55],["현관","entry",1,1,0.55,1],["욕실","bath",2,2,0,0.5],["욕실B","bath",2,2,0.5,1]],
  "BR_E":     [["침실","bed",0,0,0,1],["복도","hall",1,1,0,1],["현관","entry",2,2,0,0.5],["현관창고","storage",2,2,0.5,1]],
  "BR_EB":    [["침실","bed",0,0,0,1],["복도","hall",1,1,0,1],["현관","entry",2,2,0,0.45],["욕실","bath",2,2,0.45,1]],
  "MS":       [["침실","master",0,1,0,1],["침실R","bed",2,2,0,0.6],["욕실","bath_en",2,2,0.6,1]],
  "SUITE":    [["침실","master",0,1,0,1],["드레스룸","dress",2,2,0,0.5],["욕실","bath_en",2,2,0.5,1]],
  "SUITE_R":  [["침실","master",0,0,0,1],["드레스룸","dress",1,1,0,1],["침실R","bed",2,2,0,0.6],["욕실","bath_en",2,2,0.6,1]]
};
var PROGRAM = {
  45:  {bed:2,master:0,bath:1,dress:0,alpha:0,utility:null,pantry:0,storage:0},
  60:  {bed:3,master:1,bath:2,dress:0,alpha:0,utility:null,pantry:0,storage:0},
  85:  {bed:3,master:1,bath:2,dress:1,alpha:0,utility:null,pantry:null},
  100: {bed:3,master:1,bath:2,dress:1,alpha:1,utility:null,pantry:null}
};
var MAX_AREA = {bath:6.0,bath_en:6.0,entry:4.5,storage:3.0,utility:4.5,pantry:3.0,dress:7.0,alpha:12.0};
var MIN_AREA = {bed:6.5,master:9.0,living:8.5,kitchen:8.0,bath:2.8,bath_en:2.8,entry:1.5,dress:2.0,alpha:5.0,utility:1.5,pantry:1.0,storage:1.0};
var OPEN_FACES = {mid:["FRONT","REAR"],end_L:["FRONT","REAR","SIDE_L"],end_R:["FRONT","REAR","SIDE_R"],corner_L:["FRONT","SIDE_L"],corner_R:["FRONT","SIDE_R"]};
var OPPOSITE = [["FRONT","REAR"],["SIDE_L","SIDE_R"]];
var CIRC = ["entry","hall","living","kitchen"];
var DOOR_PRIORITY = {bed:["hall","living","kitchen","entry"],master:["hall","living","kitchen","entry"],bath:["hall","living","kitchen","entry"],
  bath_en:["dress","master"],dress:["master"],utility:["kitchen","hall","entry"],alpha:["kitchen","living","hall"],pantry:["kitchen"],storage:["entry","hall"]};
var ACCESS = "hall", CORE_FACES = ["SIDE_L","SIDE_R","REAR"];
var DEFAULTS = {type:60,bay_widths:[3.4,3.6,3.0],depths:[3.0,1.5,3.0],area_target:null,fit_depth:false,position:"mid",core:"SIDE_R",vent:"any",
  columns:null,program:null,theme_slot:true,access:"hall",units_per_core:2,bedroom_min_depth:2,top:5,
  walls:{exterior:0.30,party:0.20,core:0.20,partition:0.10}, heights:{floor:2.90,ceiling:2.30}, floor_level:4, openable_ratio:0.5,
  balcony:{faces:["FRONT","REAR","SIDE_L","SIDE_R"],code:"seoul2018",add:[],remove:[],depth:1.5,rail:0.15,bays:null,refuge:"unit",refuge_at:"auto",direct_stairs:1,fire_wall:0.20}, grid:0.3,
  outline:{master_front:null,core_notch:null,facade:false}, expand:false, sprinkler:false,
  library:"hand", seed:1, budget:40, quick_cap:1500, skew:{deg:0.0,face:"FRONT"}};
// v0.6 outline rules (digest §11): G2 master bay forward (60 group), G3 entrance notch of the core hall (60+)
var MASTER_FRONT = {45:0.0,60:0.8,85:0.0,100:0.0}, CORE_NOTCH = {45:0.0,60:1.4,85:1.4,100:1.4}, ENTRY_MIN_DEPTH = 1.2;
var FIRE_BOARD_H = 0.90, FIRE_GLASS = "KS F 2845 비차열 30분 이상", EXPANDED_RAIL = 1.20;   // 고시 2018-775 4조, 5조
var _GEO = {W:0,D:0,yF:0,yR:0,voids:[],front:[],rear:[],bays:[]};
var DOOR_W = {bed:0.9,master:0.9,alpha:0.9,bath:0.8,bath_en:0.8,dress:0.8,utility:0.8,pantry:0.8,storage:0.8};
var FRONT_DOOR_W = 1.0, JAMB = 0.1, PIER = 0.3, WIN_MIN = 0.6;
var WIN = {living:[0.85,0.0,2.2],kitchen:[0.5,1.0,2.1],bed:[0.6,0.9,2.2],master:[0.6,0.9,2.2],alpha:[0.6,0.9,2.2],bath:[0.4,1.5,2.1],bath_en:[0.4,1.5,2.1],utility:[0.5,1.0,2.1]};
var FURN = {master:[2.6,2.7],bed:[2.1,2.4],living:[3.0,3.0],kitchen:[2.4,2.4],alpha:[2.0,2.0],bath:[1.4,1.8],bath_en:[1.4,1.8],dress:[1.1,1.5]};

function pyRound(x){ var f=Math.floor(x), d=x-f; if(d>0.5) return f+1; if(d<0.5) return f; return (f%2===0)?f:f+1; }
function r6(v){return Math.round(v*1e6)/1e6;}
function rnd(v,d){var m=Math.pow(10,d);return Math.round(v*m)/m;}
function snap(v){return r6(pyRound(v/GRID)*GRID);}
function onGrid(v){return Math.abs(v/GRID-pyRound(v/GRID))<1e-6;}
function isOpposite(a,b){return OPPOSITE.some(function(p){return (p[0]===a&&p[1]===b)||(p[0]===b&&p[1]===a);});}
function sum(a){return a.reduce(function(s,x){return s+x;},0);}
function stableSort(arr,cmp){return arr.map(function(v,i){return [v,i];}).sort(function(a,b){return cmp(a[0],b[0])||a[1]-b[1];}).map(function(x){return x[0];});}
function fq(v,d){var m=Math.pow(10,d),q=Math.floor(Math.abs(v)*m+0.5+1e-7)/m;return (v<0&&q>0?"-":"")+q.toFixed(d);}
function f2(v){return fq(v,2);} function f1(v){return fq(v,1);} function f3(v){return fq(v,3);}

function baseFaces(p){var of=OPEN_FACES[p.position], o={}; ["FRONT","REAR","SIDE_L","SIDE_R"].forEach(function(f){o[f]=of.indexOf(f)>=0?"exterior":"party";}); return o;}
function outlineCfg(p){
  var o=p.outline||{}, mf=o.master_front, cn=o.core_notch;
  return {master_front:(mf===null||mf===undefined)?MASTER_FRONT[p.type]:parseFloat(mf),
          core_notch:(cn===null||cn===undefined)?CORE_NOTCH[p.type]:parseFloat(cn), facade:!!o.facade};
}
function bayExtras(seq,p){
  var oc=outlineCfg(p), n=seq.length, ef=[], er=[], i;
  for(i=0;i<n;i++){ ef.push(0.0); er.push(0.0);
    if(oc.master_front>EPS&&recipe(seq[i]).some(function(pt){return pt[1]==="master"&&pt[2]===0;})) ef[i]+=oc.master_front; }
  var st=p._stage||{}, fb=st.facade_bays||[];
  if(fb.length){ var target=-Infinity; for(i=0;i<n;i++) if(fb.indexOf(i)<0) target=Math.max(target,ef[i]); target+=p.balcony.depth;
    fb.forEach(function(j){ ef[j]=Math.max(ef[j],target); }); }
  var fit=[ef.slice(),er.slice()];
  (st.expand_front||[]).forEach(function(j){ ef[j]+=p.balcony.depth; });
  (st.expand_rear||[]).forEach(function(j){ er[j]+=p.balcony.depth; });
  return {ef:ef.map(function(v){return snap(v)+0.0;}),er:er.map(function(v){return snap(v)+0.0;}),fit:fit};
}
function frame(p,fitExtra){
  var W=sum(p.bay_widths), f=p.depths[0], h=p.depths[1], r=p.depths[2];
  if(p.fit_depth && p.area_target){
    var bt=baseFaces(p), wt=p.walls;
    var half=function(face){return wt[face===p.core?"core":bt[face]]/2;};
    var extra=0.0;
    if(fitExtra){ for(var i=0;i<p.bay_widths.length;i++) extra+=fitExtra[0][i]*p.bay_widths[i]; for(var j=0;j<p.bay_widths.length;j++) extra+=fitExtra[1][j]*p.bay_widths[j]; }
    var Win=W-half("SIDE_L")-half("SIDE_R"), D=(p.area_target-extra)/Win+half("FRONT")+half("REAR"), k=D/(f+h+r);
    f=snap(f*k); h=snap(h*k); r=snap(D-f-h);
  }
  return {W:W,f:f,h:h,r:r};
}
function buildRooms(seq,p){
  var ex=bayExtras(seq,p), ef=ex.ef, er=ex.er, fr=frame(p,ex.fit), n=seq.length, rooms=[], x=0;
  var top=n?Math.max.apply(null,ef):0, yF=r6(top+fr.f), yR=r6(top+fr.f+fr.h), bays=[];
  for(var i=0;i<n;i++){
    var ys=[r6(yF-fr.f-ef[i])+0.0,yF,yR,r6(yR+fr.r+er[i])];
    var w=p.bay_widths[i], x0=r6(x), x1=r6(x+w), outerRight=i>=(n-1)/2, local=new Map();
    bays.push([x0,x1]);
    recipe(seq[i]).forEach(function(pt){
      var label=pt[0],kind=pt[1],ro0=pt[2],ro1=pt[3],s0=pt[4],s1=pt[5],a,b;
      if(outerRight){a=x0+s0*w;b=x0+s1*w;}else{a=x1-s1*w;b=x1-s0*w;}
      a=Math.abs(a-x0)<EPS?x0:(Math.abs(a-x1)<EPS?x1:snap(a));
      b=Math.abs(b-x0)<EPS?x0:(Math.abs(b-x1)<EPS?x1:snap(b));
      var rect=[r6(a),ys[ro0],r6(b),ys[ro1+1]], key=label+"\u0000"+kind;
      if(local.has(key)) local.get(key).rects.push(rect);
      else local.set(key,{label:label,kind:kind,bay:i,recipe:seq[i],rects:[rect]});
    });
    local.forEach(function(v){rooms.push(v);});
    x=x1;
  }
  var D=n?Math.max.apply(null,er.map(function(e){return r6(yR+fr.r+e);})):r6(yR+fr.r), voids=[], notch=outlineCfg(p).core_notch;
  if(notch>EPS&&p.core==="REAR") rooms.forEach(function(room){
    if(room.kind!=="entry") return;
    room.rects.forEach(function(rc,ri){
      var bayRear=r6(yR+fr.r+er[room.bay]);
      if(Math.abs(rc[3]-bayRear)>EPS||rc[1]<yR-EPS) return;
      var cut=snap(Math.min(notch,(rc[3]-rc[1])-ENTRY_MIN_DEPTH));
      if(cut<=EPS) return;
      room.rects[ri]=[rc[0],rc[1],rc[2],r6(rc[3]-cut)];
      voids.push({rect:[rc[0],r6(rc[3]-cut),rc[2],rc[3]],kind:"core"});
    });
  });
  _GEO={W:r6(x),D:D,yF:yF,yR:yR,voids:voids,front:ef.map(function(e){return r6(yF-fr.f-e)+0.0;}),
        rear:er.map(function(e){return r6(yR+fr.r+e);}),ef:ef,er:er,bays:bays};
  return {rooms:rooms,W:r6(x),D:D};
}
function shared(a,b){
  if(Math.abs(a[2]-b[0])<EPS||Math.abs(b[2]-a[0])<EPS) return Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
  if(Math.abs(a[3]-b[1])<EPS||Math.abs(b[3]-a[1])<EPS) return Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]));
  return 0;
}
function roomShared(A,B){var s=0;A.rects.forEach(function(a){B.rects.forEach(function(b){s+=shared(a,b);});});return s;}
function facePieces(room,rooms,W,D){
  var out=[]; room.rects.forEach(function(rect,ri){ SIDES.forEach(function(side){
    sidePieces(room,rect,side,rooms,W,D).forEach(function(pc){ if(typeof pc[2]==="string") out.push([side,ri,pc[0],pc[1],pc[2]]); }); }); });
  return out;
}
function facesOf(room,rooms,W,D){
  var out={};
  facePieces(room,rooms,W,D).forEach(function(q){ if((q[0]==="F"||q[0]==="B")===(q[4]==="FRONT"||q[4]==="REAR")) out[q[4]]=(out[q[4]]||0)+(q[3]-q[2]); });
  return Object.keys(out).filter(function(k){return out[k]>=DOOR-EPS;}).sort();
}
function area(room){return sum(room.rects.map(function(r){return (r[2]-r[0])*(r[3]-r[1]);}));}
function mergeHalls(rooms){
  var halls=rooms.filter(function(r){return r.kind==="hall";}), others=rooms.filter(function(r){return r.kind!=="hall";}), groups=[];
  halls.forEach(function(hp){
    var hit=groups.filter(function(g){return g.some(function(m){return roomShared(hp,m)>=DOOR-EPS;});});
    var merged=[hp];
    hit.forEach(function(g){merged=merged.concat(g); groups.splice(groups.indexOf(g),1);});
    groups.push(merged);
  });
  groups.forEach(function(g){
    var rects=[]; g.forEach(function(m){rects=rects.concat(m.rects);});
    others.push({label:"복도",kind:"hall",bay:Math.min.apply(null,g.map(function(m){return m.bay;})),recipe:"-",rects:rects});
  });
  return others;
}
function nameRooms(rooms){
  var beds=stableSort(rooms.filter(function(r){return r.kind==="bed"||r.kind==="master";}),function(a,b){
    var ka=a.kind!=="master"?1:0, kb=b.kind!=="master"?1:0; if(ka!==kb) return ka-kb;
    var aa=-area(a), ab=-area(b); if(aa!==ab) return aa<ab?-1:1; return a.bay-b.bay;});
  beds.forEach(function(r,i){r.label="침실"+(i+1);});
  var baths=stableSort(rooms.filter(function(r){return r.kind==="bath"||r.kind==="bath_en";}),function(a,b){
    var ka=a.kind==="bath_en"?1:0, kb=b.kind==="bath_en"?1:0; if(ka!==kb) return ka-kb; return a.bay-b.bay;});
  if(baths.length>1) baths.forEach(function(r,i){r.label="욕실"+(i+1);});
  var halls=rooms.filter(function(r){return r.kind==="hall";});
  if(halls.length>1) halls.forEach(function(r,i){r.label="복도"+(i+1);});
  rooms.forEach(function(r,i){r.id="n"+i;});
}
function idnum(id){return parseInt(id.slice(1),10);}
function buildGraph(rooms){
  var edges=[], circ=rooms.filter(function(r){return CIRC.indexOf(r.kind)>=0;});
  for(var i=0;i<circ.length;i++) for(var j=i+1;j<circ.length;j++)
    if(roomShared(circ[i],circ[j])>=DOOR-EPS) edges.push({a:circ[i].id,b:circ[j].id,kind:"open"});
  rooms.forEach(function(r){
    if(CIRC.indexOf(r.kind)>=0) return;
    var target=null, pri=DOOR_PRIORITY[r.kind];
    for(var k=0;k<pri.length&&!target;k++){
      var cands=rooms.filter(function(c){return c.kind===pri[k]&&c!==r&&roomShared(r,c)>=DOOR-EPS;});
      cands.forEach(function(c){
        if(!target){target=c;return;}
        var sc=roomShared(r,c), st=roomShared(r,target);
        if(sc>st||(sc===st&&idnum(c.id)<idnum(target.id))) target=c;
      });
    }
    if(target) edges.push({a:target.id,b:r.id,kind:"door"});
  });
  return edges;
}
function bfsDepths(ids,edges,root){
  var adj={}; ids.forEach(function(i){adj[i]=[];});
  edges.forEach(function(e){ if(adj[e.a].indexOf(e.b)<0) adj[e.a].push(e.b); if(adj[e.b].indexOf(e.a)<0) adj[e.b].push(e.a);});
  var d={}; d[root]=0; var q=[root];
  while(q.length){
    var nxt=[];
    q.forEach(function(u){ adj[u].slice().sort().forEach(function(v){ if(!(v in d)){d[v]=d[u]+1;nxt.push(v);} }); });
    q=nxt;
  }
  return d;
}
function syntax(rooms,edges){
  var ids=rooms.map(function(r){return r.id;}), k=ids.length;
  var entry=rooms.filter(function(r){return r.kind==="entry";})[0].id;
  var depth=bfsDepths(ids,edges,entry), ra={};
  ids.forEach(function(i){
    var d=bfsDepths(ids,edges,i), n=Object.keys(d).length;
    if(n<k||k<3){ra[i]=null;return;}
    var md=sum(Object.keys(d).map(function(x){return d[x];}))/(k-1);
    ra[i]=2*(md-1)/(k-2);
  });
  var comps=Object.keys(depth).length===k?1:2;
  return {depth:depth,ra:ra,rings:edges.length-k+comps};
}
function inside(pt,rects){return rects.some(function(r){return r[0]-EPS<=pt[0]&&pt[0]<=r[2]+EPS&&r[1]-EPS<=pt[1]&&pt[1]<=r[3]+EPS;});}
function longestLine(rects,step){
  step=step||0.05;
  var seen={}, pts=[];
  rects.forEach(function(r){[[r[0],r[1]],[r[2],r[1]],[r[0],r[3]],[r[2],r[3]]].forEach(function(p){
    var q=[r6(p[0]),r6(p[1])], key=q[0]+","+q[1]; if(!seen[key]){seen[key]=1;pts.push(q);} });});
  pts.sort(function(a,b){return a[0]-b[0]||a[1]-b[1];});
  var best=0;
  for(var i=0;i<pts.length;i++) for(var j=i+1;j<pts.length;j++){
    var a=pts[i], b=pts[j], L=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(L<=best) continue;
    var n=Math.max(2,Math.floor(L/step)), ok=true;
    for(var t=0;t<=n&&ok;t++) ok=inside([a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n],rects);
    if(ok) best=L;
  }
  return best;
}
var RCOUNT={};
function recipeCounts(name){
  if(!RCOUNT[name]){var c={},seen={};recipe(name).forEach(function(p){var key=p[0]+"\u0000"+p[1]; if(seen[key])return; seen[key]=1; c[p[1]]=(c[p[1]]||0)+1;}); RCOUNT[name]=c;}
  return RCOUNT[name];
}
function programCounts(seq){
  var c={}; seq.forEach(function(n){var rc=recipeCounts(n); Object.keys(rc).forEach(function(k){c[k]=(c[k]||0)+rc[k];});});
  c.bed_total=(c.bed||0)+(c.master||0); c.bath_total=(c.bath||0)+(c.bath_en||0); return c;
}
function programOk(seq,prog){
  var c=programCounts(seq);
  if((c.living||0)!==1||(c.kitchen||0)!==1||(c.entry||0)!==1) return false;
  var have={bed:c.bed_total,master:c.master||0,bath:c.bath_total,dress:c.dress||0,alpha:c.alpha||0,utility:c.utility||0,pantry:c.pantry||0,storage:c.storage||0};
  for(var k in have){var want=prog[k]; if(want!==null&&want!==undefined&&have[k]!==want) return false;}
  return true;
}

/* ---------------- v0.2 detail: walls, doors, windows ---------------- */
var SIDES=["L","R","F","B"];
function sideLine(rect,side){var x0=rect[0],y0=rect[1],x1=rect[2],y1=rect[3];
  return {L:["v",x0,y0,y1],R:["v",x1,y0,y1],F:["h",y0,x0,x1],B:["h",y1,x0,x1]}[side];}
function sidePieces(room,rect,side,rooms,W,D){
  var sl=sideLine(rect,side), axis=sl[0], line=sl[1], lo=sl[2], hi=sl[3];
  var out=[], opp={L:2,R:0,F:3,B:1}[side];
  rooms.forEach(function(o){ o.rects.forEach(function(rc){
    if(o===room&&rc===rect) return;
    if(Math.abs(rc[opp]-line)>EPS) return;
    var a,b; if(axis==="v"){a=Math.max(lo,rc[1]);b=Math.min(hi,rc[3]);}else{a=Math.max(lo,rc[0]);b=Math.min(hi,rc[2]);}
    if(b-a>EPS) out.push([a,b,o]);
  }); });
  var gaps=[[lo,hi]];
  out.slice().forEach(function(q){ gaps=spanMinus(gaps,[q[0],q[1]]); });
  gaps.forEach(function(g){
    var a=g[0], b=g[1], face;
    if(b-a<=EPS) return;
    if(side==="F") face="FRONT"; else if(side==="B") face="REAR";
    else if(side==="L"&&Math.abs(line)<EPS) face="SIDE_L"; else if(side==="R"&&Math.abs(line-W)<EPS) face="SIDE_R";
    else face=(a+b)/2<(_GEO.yF+_GEO.yR)/2?"FRONT":"REAR";
    out.push([r6(a),r6(b),face]);
  });
  return out;
}
function touchesVoid(side,line,a,b){
  var m=(a+b)/2, pt={L:[line-0.01,m],R:[line+0.01,m],F:[m,line-0.01],B:[m,line+0.01]}[side];
  return _GEO.voids.some(function(v){return v.rect[0]-EPS<=pt[0]&&pt[0]<=v.rect[2]+EPS&&v.rect[1]-EPS<=pt[1]&&pt[1]<=v.rect[3]+EPS;});
}
function segCoords(axis,line,a,b){return axis==="v"?[line,a,line,b]:[a,line,b,line];}
function pairKey(a,b){return a<b?a+"|"+b:b+"|"+a;}
function buildWalls(rooms,edges,p,W,D){
  var wt=p.walls, bt=baseFaces(p), openPairs={};
  edges.forEach(function(e){ if(e.kind==="open") openPairs[pairKey(e.a,e.b)]=1; });
  var walls=[], seen={}, sideT={};
  rooms.forEach(function(room){ room.rects.forEach(function(rect,ri){ SIDES.forEach(function(side){
    var sl=sideLine(rect,side), axis=sl[0], line=sl[1], tmax=0;
    sidePieces(room,rect,side,rooms,W,D).forEach(function(pc){
      var a=pc[0], b=pc[1], other=pc[2], typ, key, oid;
      if(typeof other==="string"){
        typ=(other===p.core&&(room.kind==="entry"||touchesVoid(side,line,a,b)))?"core":bt[other];
        key="B|"+other+"|"+r6(a)+"|"+r6(b); oid=other;
      } else {
        if(other===room) return;
        typ=openPairs[pairKey(room.id,other.id)]?"open":"partition";
        key="I|"+pairKey(room.id,other.id)+"|"+r6(line)+"|"+r6(a)+"|"+r6(b); oid=other.id;
      }
      var t=typ==="open"?0:wt[typ];
      tmax=Math.max(tmax,t);
      if(seen[key]) return;
      seen[key]=1;
      var c=segCoords(axis,line,a,b);
      walls.push({type:typ,t:t,a:room.id,b:oid,seg:[r6(c[0]),r6(c[1]),r6(c[2]),r6(c[3])]});
    });
    sideT[room.id+"|"+ri+"|"+side]=tmax;
  }); }); });
  return {walls:walls,sideT:sideT};
}
function clearRects(room,sideT){
  return room.rects.map(function(r,ri){
    var t=function(s){return (sideT[room.id+"|"+ri+"|"+s]||0)/2;};
    return [r6(r[0]+t("L")),r6(r[1]+t("F")),r6(r[2]-t("R")),r6(r[3]-t("B"))];
  });
}
function segLen(w){var s=w.seg;return Math.abs(s[2]-s[0])+Math.abs(s[3]-s[1]);}
function placeDoor(wall,width,toward){
  var s=wall.seg, x0=s[0],y0=s[1],x1=s[2],y1=s[3], L=segLen(wall);
  if(L+EPS<width+2*JAMB) return null;
  var vert=Math.abs(x1-x0)<EPS, lo=vert?y0:x0, hi=vert?y1:x1, best=null;
  [[lo+JAMB,lo+JAMB],[hi-JAMB-width,hi-JAMB]].forEach(function(cand){
    var a=r6(cand[0]), b=r6(cand[0]+width), c=(a+b)/2, pt=vert?[x0,c]:[c,y0];
    var d=Math.hypot(pt[0]-toward[0],pt[1]-toward[1]);
    if(best===null||d<best[0]-1e-9){
      best=[d, vert?[x0,a,x0,b]:[a,y0,b,y0], pt, vert?[x0,cand[1]]:[cand[1],y0]];
    }
  });
  return {seg:best[1].map(r6),w:width,center:best[2].map(r6),hinge:best[3].map(r6)};
}
function dijkstra(nodes,links,start){
  var dist={}, done={}; dist[start]=0;
  while(true){
    var cur=null;
    nodes.forEach(function(n){ if((n in dist)&&!done[n]&&(cur===null||dist[n]<dist[cur]-1e-12)) cur=n; });
    if(cur===null) return dist;
    done[cur]=1;
    links.forEach(function(l){ [[l[0],l[1]],[l[1],l[0]]].forEach(function(uv){
      var u=uv[0], v=uv[1];
      if(u===cur&&(!(v in dist)||dist[cur]+l[2]<dist[v]-1e-12)) dist[v]=dist[cur]+l[2];
    }); });
  }
}
/* ---------------- v0.4 balcony + refuge space (발코니 · 대피공간): 건축법 시행령 46조 ④⑤, 119조 ①3 나·거 (see engine.py) ---------------- */
var REFUGE_MODES=["unit","shared","hatch","light_wall","wall_hatch","alt","none"], REFUGE_AREA={unit:2.0,shared:3.0};
var HABITABLE=["living","kitchen","bed","master","alpha"];
var REFUGE_DOOR_W=0.9, HATCH=0.7, HATCH_OPENING=0.6, HATCH_GAP=0.15, BALCONY_FREE=1.5, BALCONY_DOOR_W=0.9;
var BALCONY_DOOR_FROM=["utility","kitchen","hall","alpha","bed","master","dress"];
function spanMinus(spans,cut){
  var out=[]; spans.forEach(function(u){
    if(!cut||cut[1]<=u[0]+EPS||cut[0]>=u[1]-EPS){ out.push([u[0],u[1]]); return; }
    if(cut[0]-u[0]>EPS) out.push([u[0],cut[0]]); if(u[1]-cut[1]>EPS) out.push([cut[1],u[1]]); });
  return out;
}
function faceLen(face,W,D){return (face==="FRONT"||face==="REAR")?W:D;}
function bxy(face,s,n,W,D,off){ var o=(off===undefined||off===null);
  if(face==="FRONT") return [s,(o?0.0:off)-n]; if(face==="REAR") return [s,(o?D:off)+n]; if(face==="SIDE_L") return [(o?0.0:off)-n,s]; return [(o?W:off)+n,s]; }
function brect(face,s0,s1,n0,n1,W,D,off){ var a=bxy(face,s0,n0,W,D,off), b=bxy(face,s1,n1,W,D,off); return [r6(Math.min(a[0],b[0])),r6(Math.min(a[1],b[1])),r6(Math.max(a[0],b[0])),r6(Math.max(a[1],b[1]))]; }
function endFace(face,hi){ if(face==="FRONT"||face==="REAR") return hi?"SIDE_R":"SIDE_L"; return hi?"REAR":"FRONT"; }
function roomFaceSpans(room,face,rooms,W,D){
  var par=(face==="FRONT"||face==="REAR")?["F","B"]:["L","R"];
  return facePieces(room,rooms,W,D).filter(function(q){return q[4]===face&&par.indexOf(q[0])>=0;}).map(function(q){return [q[2],q[3]];});
}
function faceBands(face,p){
  var g=_GEO, st=(p._stage||{}).bal_bays||{};
  if(face==="FRONT"||face==="REAR"){
    var line=face==="FRONT"?g.front:g.rear, bays=p.balcony.bays, out=[];
    g.bays.forEach(function(q,i){
      if(bays!==null&&bays!==undefined&&bays.indexOf(i)<0) return;
      if(st[face]&&st[face].indexOf(i)<0) return;
      var L=out.length?out[out.length-1]:null;
      if(L&&Math.abs(L[1]-q[0])<EPS&&Math.abs(L[2]-line[i])<EPS) L[1]=q[1]; else out.push([q[0],q[1],line[i]]);
    });
    return out;
  }
  var k=face==="SIDE_L"?0:g.bays.length-1;
  if(st[face]&&st[face].indexOf(k)<0) return [];
  return [[g.front[k],g.rear[k],face==="SIDE_L"?0.0:g.W]];
}
function faceExtent(face){
  var g=_GEO; if(face==="FRONT"||face==="REAR") return [0.0,g.W];
  var k=face==="SIDE_L"?0:g.bays.length-1; return [g.front[k],g.rear[k]];
}
function ceilGrid(v){return r6(Math.ceil(v/GRID-1e-9)*GRID);}
function rq2(v){return Math.floor(v*100+0.5+1e-7)/100;}
function balconyLayout(rooms,p,W,D){
  var bp=p.balcony, wt=p.walls, bt=baseFaces(p), of=OPEN_FACES[p.position];
  var d=bp.depth, rail=bp.rail, tx=wt.exterior, tf=bp.fire_wall, tend={rail:rail,party:wt.party,core:wt.core};
  var out={balconies:[],refuge:null,hatch:null,end_wall:null,unavailable_faces:[],problems:[]};
  if(d>EPS) ["FRONT","REAR","SIDE_L","SIDE_R"].forEach(function(face){
    if(bp.faces.indexOf(face)<0) return;
    if(of.indexOf(face)<0){ out.unavailable_faces.push(face); return; }
    var ext=faceExtent(face), cuts=[];
    if(face===p.core){
      var entry=rooms.filter(function(r){return r.kind==="entry";})[0];
      cuts=roomFaceSpans(entry,face,rooms,W,D);
      _GEO.voids.forEach(function(v){ cuts.push((face==="FRONT"||face==="REAR")?[v.rect[0],v.rect[2]]:[v.rect[1],v.rect[3]]); });
      var seenC={}; cuts=cuts.filter(function(c){ var k=r6(c[0])+"|"+r6(c[1]); if(seenC[k]) return false; seenC[k]=1; return true; }).sort(cmpArr);
    }
    var spans=[];
    faceBands(face,p).forEach(function(bd){ var sp=[[bd[0],bd[1]]]; cuts.forEach(function(c){ sp=spanMinus(sp,c); }); sp.forEach(function(q){ spans.push([q[0],q[1],bd[2]]); }); });
    spans.forEach(function(sp){
      var a=sp[0], b=sp[1], off=sp[2];
      if(b-a<BALCONY_DOOR_W+2*JAMB-EPS) return;
      var ends=[[a,false],[b,true]].map(function(e){
        var s=e[0], hi=e[1];
        if(Math.abs(s-(hi?ext[1]:ext[0]))<EPS){ var ef=endFace(face,hi); return ef===p.core?"core":(bt[ef]==="exterior"?"rail":"party"); }
        if(cuts.some(function(c){return Math.abs(s-c[0])<EPS||Math.abs(s-c[1])<EPS;})) return "core";
        return "rail";
      });
      var c0=r6(a+tend[ends[0]]/2), c1=r6(b-tend[ends[1]]/2), n0=r6(tx/2), n1=r6(d-rail);
      out.balconies.push({face:face,span:[a,b],depth:d,ends:ends,off:off,rect:brect(face,a,b,0.0,d,W,D,off),clear:brect(face,c0,c1,n0,n1,W,D,off),
        clear_span:[c0,c1],clear_depth:r6(n1-n0),area:rq2((b-a)*d)});
    });
  });
  var mode=bp.refuge;
  out.required=parseInt(p.floor_level===undefined?4:p.floor_level,10)>=4&&parseInt(bp.direct_stairs===undefined?1:bp.direct_stairs,10)<2;
  var living=rooms.filter(function(r){return r.kind==="living";})[0], opts=[];
  (out.required?out.balconies:[]).forEach(function(B,bi){
    var face=B.face, a=B.span[0], b=B.span[1], cd=B.clear_depth;
    [false,true].forEach(function(hi){
      var typ=B.ends[hi?1:0], base=hi?b:a, sgn=hi?-1.0:1.0, otherT=tend[B.ends[hi?0:1]], roomLen=(b-a)-otherT/2;
      function S(u){return r6(base+sgn*u);}
      var geo=null, spanChk=null;
      if(mode==="unit"||mode==="shared"){
        if(mode==="shared"&&typ!=="party") return;
        if(cd+EPS<REFUGE_DOOR_W+2*JAMB) return;
        var start=mode==="unit"?tend[typ]/2:0.0, perSide=REFUGE_AREA[mode]/(mode==="unit"?1.0:2.0), cw=ceilGrid(perSide/cd), far=start+cw+tf;
        if(far+REFUGE_DOOR_W>roomLen+EPS) return;
        var n0=r6(tx/2), sFire=S(start+cw+tf/2), hinge=bxy(face,sFire,n0+JAMB,W,D,B.off), sideArea=rq2(cw*cd);
        geo={mode:mode,balcony:bi,end:hi?"hi":"lo",end_type:typ,clear:brect(face,S(start),S(start+cw),n0,n0+cd,W,D,B.off),
          block:[base,S(far)].sort(function(x,y){return x-y;}),fire_wall:{seg:brect(face,sFire,sFire,n0,n0+cd,W,D,B.off),t:tf},
          door:{seg:brect(face,sFire,sFire,n0+JAMB,n0+JAMB+REFUGE_DOOR_W,W,D,B.off),w:REFUGE_DOOR_W,hinge:[r6(hinge[0]),r6(hinge[1])],into:-sgn},
          clear_w:cw,clear_d:cd,clear_area:sideArea,total_area:rq2(sideArea*(mode==="shared"?2:1)),required_area:REFUGE_AREA[mode],outside_air:true,fire_separated:true};
        spanChk=geo.block;
      } else if(mode==="hatch"){
        if(cd+EPS<HATCH) return;
        var st=tend[typ]/2+JAMB;
        if(st+2*HATCH+HATCH_GAP>roomLen+EPS) return;
        var nn0=snap(tx/2+(cd-HATCH)/2);
        var s1=brect(face,S(st),S(st+HATCH),nn0,nn0+HATCH,W,D,B.off), s2=brect(face,S(st+HATCH+HATCH_GAP),S(st+2*HATCH+HATCH_GAP),nn0,nn0+HATCH,W,D,B.off);
        var even=parseInt(p.floor_level===undefined?4:p.floor_level,10)%2===0;
        geo={mode:mode,balcony:bi,end:hi?"hi":"lo",end_type:typ,this_floor:even?s1:s2,floor_below:even?s2:s1,opening:HATCH_OPENING,gap:HATCH_GAP,frame:HATCH};
        spanChk=[base,S(st+2*HATCH+HATCH_GAP)].sort(function(x,y){return x-y;});
      } else if(mode==="light_wall"||mode==="wall_hatch"){
        if(typ!=="party") return;
        geo={mode:mode,balcony:bi,end:hi?"hi":"lo",seg:brect(face,base,base,0.0,d,W,D,B.off),t:wt.party};
        spanChk=[base,base];
      } else return;
      var lv=roomFaceSpans(living,face,rooms,W,D).some(function(q){return Math.min(spanChk[1],q[1])-Math.max(spanChk[0],q[0])>EPS;});
      var key=[(typ==="party"||typ==="core")?0:1, lv?1:0, bi, hi?1:0];
      var at=bp.refuge_at||"auto";
      if(at==="auto"||at===geo.end) opts.push([key,geo]);
    });
  });
  out._options=stableSort(opts,function(x,y){return cmpArr(x[0],y[0]);});
  return out;
}
/* v0.5 balcony runs (see engine.py balcony_plan): required run -> rooms named by the user -> front rooms by priority within the Seoul caps */
var SEOUL_FREE_SHARE=0.30, SEOUL_AREA_CAP=[[85.0,0.25],[60.0,0.30]], BALCONY_PRIORITY=["living","bed","alpha","master"], DOOR_WINDOW_KINDS=["living","bed","master","alpha"];
function mergeSpans(spans){
  var out=[]; spans.slice().sort(cmpArr).forEach(function(s){ if(out.length&&s[0]<=out[out.length-1][1]+EPS) out[out.length-1]=[out[out.length-1][0],Math.max(out[out.length-1][1],s[1])]; else out.push([s[0],s[1]]); });
  return out;
}
function seoulCaps(bl,walls,p,exclusive){
  if((p.balcony.code||"seoul2018")!=="seoul2018") return {face:{},area:null};
  var fc={};
  if(exclusive>=60.0-EPS) bl.balconies.forEach(function(B){ if(!(B.face in fc)){ var L=0; walls.forEach(function(w){ if(w.type==="exterior"&&w.b===B.face) L+=segLen(w); }); fc[B.face]=r6(L*(1.0-SEOUL_FREE_SHARE)); } });
  var ac=null; for(var i=0;i<SEOUL_AREA_CAP.length;i++){ if(exclusive>=SEOUL_AREA_CAP[i][0]-EPS){ ac=r6(exclusive*SEOUL_AREA_CAP[i][1]); break; } }
  return {face:fc,area:ac};
}
function balconyPlan(rooms,walls,bl,geo,p,toward,exclusive){
  var bp=p.balcony, tx=p.walls.exterior, byId={}, add=bp.add||[], remove=bp.remove||[], pieces={};
  rooms.forEach(function(r){byId[r.id]=r;});
  bl.balconies.forEach(function(B,bi){
    var ps=[]; walls.forEach(function(w){ if(w.type==="exterior"&&w.b===B.face){ var s=w.seg, vert=Math.abs(s[2]-s[0])<EPS, lo=vert?s[1]:s[0], hi=vert?s[3]:s[2];
      if(vert!==(B.face==="SIDE_L"||B.face==="SIDE_R")||Math.abs((vert?s[0]:s[1])-B.off)>EPS) return;
      var a=Math.max(lo,B.span[0]), b=Math.min(hi,B.span[1]); if(b-a>EPS) ps.push([r6(a),r6(b),w.a,w]); } });
    pieces[bi]=stableSort(ps,function(x,y){return x[0]-y[0]||x[1]-y[1];});
  });
  var blk=(geo!==null&&(geo.mode==="unit"||geo.mode==="shared"))?geo.block:null;
  function cutFor(bi){ return (blk&&geo.balcony===bi)?blk:null; }
  function freeLen(bi,pc){ if(cutFor(bi)){ var m=0, f=spanMinus([[pc[0],pc[1]]],blk); f.forEach(function(u){ if(u[1]-u[0]>m) m=u[1]-u[0]; }); return m; } return pc[1]-pc[0]; }
  var winFaces={};
  rooms.forEach(function(r){ var best={};
    walls.forEach(function(w){ if(w.type==="exterior"&&w.a===r.id){ if(!best[w.b]||segLen(w)>segLen(best[w.b])+EPS) best[w.b]=w; } });
    var fs=Object.keys(best).sort(function(a,b){ var d=segLen(best[b])-segLen(best[a]); return d!==0?d:(a<b?-1:a>b?1:0); });
    if(r.kind!=="living"&&r.kind!=="kitchen") fs=fs.slice(0,1);
    winFaces[r.id]={}; fs.forEach(function(f){ winFaces[r.id][f]=best[f]; }); });
  function windowAccess(bi,pc){ return DOOR_WINDOW_KINDS.indexOf(byId[pc[2]].kind)>=0&&winFaces[pc[2]][bl.balconies[bi].face]===pc[3]&&freeLen(bi,pc)>=WIN_MIN+2*PIER-EPS; }
  function doorIn(bi,run){
    for(var ki=0;ki<BALCONY_DOOR_FROM.length;ki++){
      var kind=BALCONY_DOOR_FROM[ki];
      var pcs=stableSort(pieces[bi].filter(function(pc){return byId[pc[2]].kind===kind;}),function(x,y){ return x[2]<y[2]?-1:x[2]>y[2]?1:x[0]-y[0]; });
      for(var pi=0;pi<pcs.length;pi++){
        var pc=pcs[pi], sp=stableSort(spanMinus([[pc[0],pc[1]]],cutFor(bi)),function(x,y){ var d=(y[1]-y[0])-(x[1]-x[0]); return d!==0?d:x[0]-y[0]; });
        for(var si=0;si<sp.length;si++){
          var a=sp[si][0], b=sp[si][1];
          if(b-a+EPS<BALCONY_DOOR_W+2*JAMB) continue;
          var s=pc[3].seg, vert=Math.abs(s[2]-s[0])<EPS, pick=null;
          [[a+JAMB,a+JAMB+BALCONY_DOOR_W,b-(a+JAMB+BALCONY_DOOR_W)],[b-JAMB-BALCONY_DOOR_W,b-JAMB,(b-JAMB-BALCONY_DOOR_W)-a]].forEach(function(o){
            if(WIN[kind]&&o[2]+EPS<WIN_MIN+2*PIER) return;
            if(o[0]<run[0]-EPS||o[1]>run[1]+EPS) return;
            var c_=(o[0]+o[1])/2, pt=vert?[s[0],c_]:[c_,s[1]], dd=Math.hypot(pt[0]-toward[0],pt[1]-toward[1]);
            if(pick===null||dd<pick[0]-1e-9) pick=[dd,r6(o[0]),r6(o[1])];
          });
          if(pick===null) continue;
          var s0=pick[1], s1=pick[2], seg=vert?[s[0],s0,s[0],s1]:[s0,s[1],s1,s[1]], cen=vert?[s[0],(s0+s1)/2]:[(s0+s1)/2,s[1]];
          return {seg:seg,w:BALCONY_DOOR_W,t:tx,a:pc[2],b:"BAL"+bi,center:[r6(cen[0]),r6(cen[1])],hinge:[seg[0],seg[1]],balcony:bi,face:bl.balconies[bi].face,span:[s0,s1]};
        }
      }
    }
    return null;
  }
  function accessible(bi,run){
    if(pieces[bi].some(function(pc){return windowAccess(bi,pc)&&pc[0]>=run[0]-EPS&&pc[1]<=run[1]+EPS;})) return "window";
    return doorIn(bi,run);
  }
  var chosen={}; Object.keys(pieces).forEach(function(k){chosen[k]=[];});
  if(geo!==null){
    var hb=geo.balcony, B=bl.balconies[hb], base=geo.end==="hi"?B.span[1]:B.span[0], core=null;
    if(geo.mode==="unit"||geo.mode==="shared") core=blk;
    if(geo.mode==="hatch"){ var hs=[geo.this_floor,geo.floor_below], ax=(B.face==="SIDE_L"||B.face==="SIDE_R")?[1,3]:[0,2];
      core=[Math.min.apply(null,hs.map(function(h){return Math.min(h[ax[0]],h[ax[1]]);})),Math.max.apply(null,hs.map(function(h){return Math.max(h[ax[0]],h[ax[1]]);}))]; }
    var run=core?[Math.min(base,core[0]),Math.max(base,core[1])]:[base,base];
    var order=geo.end==="lo"?pieces[hb]:pieces[hb].slice().reverse();
    for(var oi=0;oi<order.length;oi++){
      var pc=order[oi]; run=[Math.min(run[0],pc[0]),Math.max(run[1],pc[1])];
      if(run[1]-run[0]>=(core?core[1]-core[0]:0.0)+REFUGE_DOOR_W-EPS){
        var acc=accessible(hb,run);
        if(acc!==null&&typeof acc==="object") run=geo.end==="lo"?[run[0],Math.max(acc.span[1]+JAMB,base)]:[Math.min(acc.span[0]-JAMB,base),run[1]];
        if(acc!==null) break;
      }
    }
    chosen[hb].push([r6(run[0]),r6(run[1])]);
  }
  var caps=seoulCaps(bl,walls,p,exclusive), d=p.balcony.depth;
  function used(){ var pf={}, ar=0; Object.keys(chosen).forEach(function(k){ var f=bl.balconies[k].face; mergeSpans(chosen[k]).forEach(function(s){ pf[f]=(pf[f]||0)+(s[1]-s[0]); ar+=(s[1]-s[0])*d; }); }); return {pf:pf,ar:ar}; }
  function covered(bi,pc){ return mergeSpans(chosen[bi]).some(function(s){return s[0]<=pc[0]+EPS&&pc[1]<=s[1]+EPS;}); }
  var keys=Object.keys(pieces).map(Number).sort(function(a,b){return a-b;});
  keys.forEach(function(bi){ pieces[bi].forEach(function(pc){ if(add.indexOf(byId[pc[2]].label)>=0&&!covered(bi,pc)) chosen[bi].push([pc[0],pc[1]]); }); });
  var cands=[];
  keys.forEach(function(bi){ if(bl.balconies[bi].face!=="FRONT") return;
    pieces[bi].forEach(function(pc){ var r=byId[pc[2]]; if(BALCONY_PRIORITY.indexOf(r.kind)>=0&&remove.indexOf(r.label)<0) cands.push([BALCONY_PRIORITY.indexOf(r.kind),r.clear_area,pc[0],bi,pc]); }); });
  cands=stableSort(cands,function(x,y){return cmpArr(x.slice(0,4),y.slice(0,4));});
  cands.forEach(function(c){
    var bi=c[3], pc=c[4]; if(covered(bi,pc)) return;
    var u=used(), f=bl.balconies[bi].face, L=pc[1]-pc[0];
    if((f in caps.face)&&(u.pf[f]||0)+L>caps.face[f]+EPS) return;
    if(caps.area!==null&&u.ar+L*d>caps.area+EPS) return;
    chosen[bi].push([pc[0],pc[1]]);
  });
  var runs={}, doors=[], reach={}, host=geo!==null?geo.balcony:null;
  keys.forEach(function(bi){
    var keep=[];
    mergeSpans(chosen[bi]).forEach(function(run){
      var acc=accessible(bi,run), B=bl.balconies[bi];
      var isHost=host===bi&&((geo.end==="lo"&&Math.abs(run[0]-B.span[0])<EPS)||(geo.end==="hi"&&Math.abs(run[1]-B.span[1])<EPS));
      if(acc===null&&!isHost) return;
      if(acc!==null&&typeof acc==="object") doors.push(acc);
      if(acc!==null&&isHost) reach[bi]=true;
      keep.push(run);
    });
    runs[bi]=keep;
  });
  chosen={}; keys.forEach(function(bi){ chosen[bi]=runs[bi].slice(); });
  var u2=used(), fo={};
  Object.keys(caps.face).sort().forEach(function(f){ fo[f]=[rnd(u2.pf[f]||0,3),caps.face[f]]; });
  return {runs:runs,doors:doors,reach:reach,caps:{code:p.balcony.code||"seoul2018",faces:fo,area:[rnd(u2.ar,2),caps.area===null?null:rnd(caps.area,2)]}};
}
function balconyFinish(bl,windows,byId,p,W,D){
  var bp=p.balcony, wt=p.walls, tend={rail:bp.rail,party:wt.party,core:wt.core}, ref=bl.refuge, total=0.0, counted=0.0;
  var hgs=["refuge","hatch","end_wall"].filter(function(k){return bl[k]!==null;}).map(function(k){return bl[k];}), hg=hgs.length?hgs[0]:null, host=hg===null?null:hg.balcony;
  bl.soft=[];
  bl.balconies.forEach(function(B,bi){
    var face=B.face, vert=(face==="SIDE_L"||face==="SIDE_R"), out=[], accAll={}, cnt=0.0;
    B.runs.forEach(function(rn){
      var a=rn[0], b=rn[1], ends=[Math.abs(a-B.span[0])<EPS?B.ends[0]:"rail",Math.abs(b-B.span[1])<EPS?B.ends[1]:"rail"], blk=0.0, acc={};
      if(ref&&ref.balcony===bi) blk=Math.max(0.0,Math.min(b,ref.block[1])-Math.max(a,ref.block[0]));
      windows.forEach(function(w){ var lo=vert?w.seg[1]:w.seg[0], hi=vert?w.seg[3]:w.seg[2];
        if(w.face===face&&w.sill<=EPS&&a-EPS<=lo&&hi<=b+EPS) acc[byId[w.room].label]=1; });
      bl.doors.forEach(function(bd){ if(bd.balcony===bi&&a-EPS<=bd.span[0]&&bd.span[1]<=b+EPS) acc[byId[bd.a].label]=1; });
      var isHost=bi===host&&Math.abs((hg.end==="lo"?a:b)-B.span[hg.end==="lo"?0:1])<EPS, accL=Object.keys(acc).sort();
      if(!accL.length&&isHost) bl.problems.push("발코니 "+face+" "+f2(a)+"–"+f2(b)+" 로 나가는 창(문) 없음");
      var c_=rq2(Math.max(0.0,((b-a)-blk)*(B.depth-BALCONY_FREE)));
      out.push({span:[a,b],ends:ends,access:accL,floor_area_counted:c_,rect:brect(face,a,b,0.0,B.depth,W,D,B.off),
        clear:brect(face,a+tend[ends[0]]/2,b-tend[ends[1]]/2,wt.exterior/2,B.depth-bp.rail,W,D,B.off),area:rq2((b-a)*B.depth)});
      accL.forEach(function(x){accAll[x]=1;}); cnt+=c_; total+=(b-a)*B.depth;
    });
    B.runs=out; B.access=Object.keys(accAll).sort(); B.built=out.length>0; B.floor_area_counted=rq2(cnt); counted+=cnt;
  });
  if(host!==null&&!bl.balconies[host].runs.length) bl.problems.push("대피공간 자리에 발코니가 없음");
  var caps=bl.caps;
  Object.keys(caps.faces).forEach(function(f){ var u=caps.faces[f][0], c=caps.faces[f][1]; if(u>c+1e-6) bl.soft.push("발코니 "+f+" "+f2(u)+" m > "+f2(c)+" m (서울 심의기준 23조 ②, 면 길이의 70%)"); });
  if(caps.area[1]!==null&&caps.area[0]>caps.area[1]+1e-6) bl.soft.push("발코니 면적 "+f2(caps.area[0])+" m2 > "+f2(caps.area[1])+" m2 (서울 심의기준 23조 ③)");
  if(ref) counted+=ref.clear_area;
  bl.area_total=rq2(total); bl.floor_area_counted=rq2(counted);
  bl.ok=(!bl.required)||!bl.problems.length;
  return bl;
}
function placeWindows(rooms,walls,p,blocked,onrun){
  var hz=p.heights, windows=[]; onrun=onrun||{};
  rooms.forEach(function(r){
    if(!WIN[r.kind]) return;
    var ratio=WIN[r.kind][0], sill=WIN[r.kind][1], head=Math.min(WIN[r.kind][2],hz.ceiling);
    var best={};
    walls.forEach(function(w){ if(w.type==="exterior"&&w.a===r.id){ if(!best[w.b]||segLen(w)>segLen(best[w.b])+EPS) best[w.b]=w; } });
    var faces=Object.keys(best).sort(function(a,b){ var d=segLen(best[b])-segLen(best[a]); return d!==0?d:(a<b?-1:a>b?1:0); });
    if(r.kind!=="living"&&r.kind!=="kitchen") faces=faces.slice(0,1);
    faces.forEach(function(f){
      var w=best[f], s=w.seg, vert=Math.abs(s[2]-s[0])<EPS, lo=vert?s[1]:s[0], hi=vert?s[3]:s[2];
      var free=[[lo,hi]];
      (blocked[f]||[]).slice().sort(cmpArr).forEach(function(c){ free=spanMinus(free,c); });
      if(!free.length) return;
      var pickF=free[0]; free.forEach(function(u){ var du=(u[1]-u[0])-(pickF[1]-pickF[0]); if(du>0||(du===0&&u[0]<pickF[0])) pickF=u; });
      lo=pickF[0]; hi=pickF[1];
      var L=hi-lo, width=Math.floor(Math.min(L-2*PIER,ratio*L)/GRID+1e-9)*GRID;
      if(width<WIN_MIN-EPS) return;
      var a=snap((lo+hi)/2-width/2), b=r6(a+width);
      var onBal=(onrun[f]||[]).some(function(u){return u[0]-EPS<=a&&b<=u[1]+EPS;}), sl=(onBal&&DOOR_WINDOW_KINDS.indexOf(r.kind)>=0)?0.0:sill;
      windows.push({room:r.id,face:f,seg:(vert?[s[0],a,s[0],b]:[a,s[1],b,s[1]]).map(r6),w:rnd(width,3),sill:sl,head:head,
        area:rnd(width*(head-sl),3),balcony:onBal,railing:sl<1.1-EPS&&(p.floor_level===undefined?4:p.floor_level)>=3&&!onBal});
    });
  });
  return windows;
}
function daylightCheck(rooms,windows,p){
  var winBy={}; windows.forEach(function(w){ (winBy[w.room]=winBy[w.room]||[]).push(w); });
  var living=rooms.filter(function(r){return r.kind==="living";})[0], kitchen=rooms.filter(function(r){return r.kind==="kitchen";})[0];
  var zones=[["거실+주방",[living,kitchen]]].concat(rooms.filter(function(r){return ["bed","master","alpha"].indexOf(r.kind)>=0;}).map(function(r){return [r.label,[r]];}));
  var light=[], air=[], orr=(p.openable_ratio===undefined?0.5:p.openable_ratio);
  zones.forEach(function(z){
    var fa=sum(z[1].map(function(x){return x.clear_area;})), wa=0;
    z[1].forEach(function(x){ (winBy[x.id]||[]).forEach(function(w){wa+=w.area;}); });
    if(wa+1e-9<fa/10) light.push(z[0]+" 창 "+f2(wa)+" < "+f2(fa/10)+" m2");
    if(wa*orr+1e-9<fa/20) air.push(z[0]+" 환기 "+f2(wa*orr)+" < "+f2(fa/20)+" m2");
  });
  return {light:light,air:air};
}
function balconySelect(bl,p,placed){
  var mode=p.balcony.refuge;
  if(!bl.required) return;
  if(mode==="none") bl.problems.push("대피공간·대체 시설 없음 (refuge none)");
  else if(mode!=="alt"&&!placed){
    if(!bl.balconies.length) bl.problems.push("발코니가 없어 대피공간("+mode+")을 둘 곳이 없음");
    else bl.problems.push("발코니에 "+mode+" 자리가 없음 (깊이·길이·세대 간 경계 확인)");
  }
}
function l8Note(bl){ var h=bl.hatch; if(h===null) return "하향식 피난구 없음";
  return "하향식 피난구 개구부 "+f2(h.opening)+" m 이상, 아래층 피난구와 "+f2(h.gap)+" m 떨어뜨림 (층마다 자리 교대)"; }
function l9Note(bl,p){
  var mode=p.balcony.refuge, fl=parseInt(p.floor_level===undefined?4:p.floor_level,10);
  if(!bl.required) return "대피공간 의무 없음 ("+(fl<4?fl+"층":"직통계단 2개 사용")+")";
  if(bl.problems.length) return "탈락: "+bl.problems.join("; ");
  if(bl.refuge!==null){ var rf=bl.refuge;
    return "대피공간 "+(mode==="unit"?"세대별":"인접 세대 공동")+": 안목 "+f2(rf.clear_w)+" x "+f2(rf.clear_d)+" = "+f2(rf.clear_area)+" m2 (기준 "+f1(rf.required_area)+" m2"+
      (mode==="unit"?"":", 이웃과 대칭 가정 합계 "+f2(rf.total_area))+"), 외기 접함, 방화구획"; }
  return {hatch:"46조 ⑤3 하향식 피난구로 대체",light_wall:"46조 ⑤1 발코니 경계벽을 경량구조로 대체 (이웃 발코니 맞닿음은 건물 단계에서 확인)",
    wall_hatch:"46조 ⑤2 발코니 경계벽 피난구로 대체 (이웃 발코니 맞닿음은 건물 단계에서 확인)",alt:"46조 ⑤4 국토부 인정 대체시설 (제품 인정 필요, 형태 미모델)"}[mode];
}
function exclusiveArea(rooms,walls,faceT){
  // rectilinear outline: A - sum(L d) + sum_convex(d d) - sum_reflex(d d)
  var A=sum(rooms.map(area)), rects=[], ends={};
  rooms.forEach(function(r){ r.rects.forEach(function(rc){ rects.push(rc); }); });
  walls.forEach(function(w){
    if(["exterior","party","core"].indexOf(w.type)<0) return;
    var s=w.seg, d=(faceT[w.b]||0)/2, vert=Math.abs(s[2]-s[0])<EPS;
    A-=segLen(w)*d;
    [[[s[0],s[1]],[s[2],s[3]]],[[s[2],s[3]],[s[0],s[1]]]].forEach(function(pq){
      var k=rnd(pq[0][0],4)+"|"+rnd(pq[0][1],4); (ends[k]=ends[k]||{pt:pq[0],l:[]}).l.push([vert,[pq[1][0]-pq[0][0],pq[1][1]-pq[0][1]],d]); });
  });
  Object.keys(ends).forEach(function(k){
    var e=ends[k], hs=e.l.filter(function(q){return !q[0];}), vs=e.l.filter(function(q){return q[0];});
    if(hs.length!==1||vs.length!==1) return;
    var ux=hs[0][1][0]>0?1:-1, uy=vs[0][1][1]>0?1:-1, q=[e.pt[0]+ux*0.01,e.pt[1]+uy*0.01];
    var convex=rects.some(function(rc){return rc[0]<q[0]&&q[0]<rc[2]&&rc[1]<q[1]&&q[1]<rc[3];});
    A+=(convex?1:-1)*hs[0][2]*vs[0][2];
  });
  return A;
}
function detail(rooms,edges,p,W,D){
  var byId={}; rooms.forEach(function(r){byId[r.id]=r;});
  var bw=buildWalls(rooms,edges,p,W,D), walls=bw.walls;
  rooms.forEach(function(r){ r.clear=clearRects(r,bw.sideT); r.clear_area=Math.floor(sum(r.clear.map(function(c){return (c[2]-c[0])*(c[3]-c[1]);}))*100+0.5+1e-7)/100; });
  var faceT={};
  walls.forEach(function(w){ if(["exterior","party","core"].indexOf(w.type)>=0) faceT[w.b]=Math.max(faceT[w.b]||0,w.t); });
  var inner=exclusiveArea(rooms,walls,faceT), exclusive=inner;
  if(p._stage&&p._stage.exclusive_legal!==undefined&&p._stage.exclusive_legal!==null) exclusive=p._stage.exclusive_legal;   // 고시 9조
  var problems=[];
  var entry=rooms.filter(function(r){return r.kind==="entry";})[0];
  var coreWalls=stableSort(walls.filter(function(w){return w.type==="core"&&w.a===entry.id;}),function(a,b){return segLen(b)-segLen(a);});
  var front=null;
  if(coreWalls.length){ var cs=coreWalls[0].seg; front=placeDoor(coreWalls[0],FRONT_DOOR_W,[(cs[0]+cs[2])/2,(cs[1]+cs[3])/2]); }
  if(front===null){ problems.push("현관문이 코어 벽에 들어가지 않음"); front={seg:null,w:FRONT_DOOR_W,center:[0,0],hinge:null}; }
  front.a="core"; front.b=entry.id; front.t=p.walls.core;
  var doors=[];
  edges.forEach(function(e){
    if(e.kind!=="door") return;
    var child=byId[e.b];
    var cands=stableSort(walls.filter(function(w){return w.type==="partition"&&pairKey(w.a,w.b)===pairKey(e.a,e.b);}),function(a,b){return segLen(b)-segLen(a);});
    var d=cands.length?placeDoor(cands[0],DOOR_W[child.kind]||0.9,front.center):null;
    if(d===null){ problems.push(child.label+" 문이 벽에 들어가지 않음"); return; }
    d.a=e.a; d.b=e.b; d.t=cands[0].t; doors.push(d);
  });
  /* balconies and the refuge first; every eligible refuge position is tried, fewest L1/L2/R3a failures wins (engine.py) */
  var bl=balconyLayout(rooms,p,W,D), opts=bl._options, best=null; delete bl._options;
  var kid=rooms.filter(function(r){return r.kind==="kitchen";})[0].id;
  var tries=opts.length?opts:[[null,null]];
  for(var oi=0;oi<tries.length;oi++){
    var key=tries[oi][0], geo=tries[oi][1], closes=geo!==null&&(geo.mode==="unit"||geo.mode==="shared");
    var plan=balconyPlan(rooms,walls,bl,geo,p,front.center,exclusive), blocked={}, onrun={};
    if(closes) (blocked[bl.balconies[geo.balcony].face]=blocked[bl.balconies[geo.balcony].face]||[]).push(geo.block.slice());
    plan.doors.forEach(function(bd){ (blocked[bd.face]=blocked[bd.face]||[]).push(bd.span.slice()); });
    Object.keys(plan.runs).forEach(function(k){ var f=bl.balconies[k].face; onrun[f]=(onrun[f]||[]).concat(plan.runs[k]); });
    var wins=placeWindows(rooms,walls,p,blocked,onrun), dl=daylightCheck(rooms,wins,p), hab=0.0;
    if(closes) walls.forEach(function(w_){ if(w_.type==="exterior"&&w_.b===bl.balconies[geo.balcony].face&&HABITABLE.indexOf(byId[w_.a].kind)>=0){
      var s_=w_.seg, lo_=Math.abs(s_[2]-s_[0])<EPS?s_[1]:s_[0], hi_=Math.abs(s_[2]-s_[0])<EPS?s_[3]:s_[2];
      hab+=Math.max(0.0,Math.min(hi_,geo.block[1])-Math.max(lo_,geo.block[0])); } });
    hab=rnd(hab,3);
    var nf=dl.light.length+dl.air.length+(wins.some(function(w_){return w_.room===kid;})?0:1)+((geo===null||plan.reach[geo.balcony])?0:1);
    if(best===null||nf<best.nf||(nf===best.nf&&(hab<best.hab||(hab===best.hab&&cmpArr(key,best.key)<0)))) best={nf:nf,hab:hab,key:key,geo:geo,wins:wins,light:dl.light,air:dl.air,plan:plan};
    if(!closes&&(geo===null||plan.reach[geo.balcony])) break;
  }
  var windows=best.wins, light=best.light, air=best.air; bl.doors=best.plan.doors; bl.caps=best.plan.caps;
  bl.balconies.forEach(function(B,bi){ B.runs=(best.plan.runs[bi]||[]).map(function(r_){return [r_[0],r_[1]];}); });
  if(best.geo!==null) bl[{unit:"refuge",shared:"refuge",hatch:"hatch"}[best.geo.mode]||"end_wall"]=best.geo;
  balconySelect(bl,p,best.geo!==null);
  balconyFinish(bl,windows,byId,p,W,D);
  var hz=p.heights;
  var winBy={}; windows.forEach(function(w){ (winBy[w.room]=winBy[w.room]||[]).push(w); });
  var kitchen=rooms.filter(function(r){return r.kind==="kitchen";})[0];
  var gridBad=[];
  rooms.forEach(function(r){ r.clear.forEach(function(c){ [c[2]-c[0],c[3]-c[1]].forEach(function(v){ if(!onGrid(v)) gridBad.push(r.label+" "+f3(v)+" m"); }); }); });
  if(!(hz.floor>=2.4-EPS&&hz.ceiling>=2.2-EPS&&onGrid(hz.floor)&&onGrid(hz.ceiling)&&hz.ceiling<hz.floor)) gridBad.push("층높이 "+f2(hz.floor)+" / 반자높이 "+f2(hz.ceiling));
  rooms.forEach(function(r_){ r_.sidet=r_.rects.map(function(_rc,ri){ var o={}; SIDES.forEach(function(sd){o[sd]=bw.sideT[r_.id+"|"+ri+"|"+sd]||0;}); return o; }); });
  return {walls:walls,front_door:front,doors:doors,windows:windows,kitchen_window:!!(winBy[kitchen.id]&&winBy[kitchen.id].length),
    legal:{L1_daylight_1_10:!light.length,L2_ventilation_1_20:!air.length,L4_party_wall_15cm:p.walls.party>=0.15-EPS,L6_clear_dims_5cm_heights:!gridBad.length,L9_refuge_space:bl.ok},
    notes:{L1_L2_failures:light.concat(air),L3:"거실과 주방은 칸막이 없이 이어져 한 방으로 계산 (피난방화규칙 17조 ③)",
      L5_railing_windows:windows.filter(function(w){return w.railing;}).map(function(w){return byId[w.room].label+" "+w.face;}),
      L6_off_grid:gridBad,L7_exclusive_area:rnd(exclusive,2),L8:l8Note(bl),L9:l9Note(bl,p),door_problems:problems},
    exclusive:exclusive,exclusive_inner:inner,balcony:bl};
}

/* ---------------- v0.3 furniture (Ciriani white/grey), grid, air, space syntax ---------------- */
var FURNITURE = {
  master:[["퀸 침대","grey",1.5,1.5,2.0,"wall"],["붙박이장","white",1.2,2.4,0.6,"wall"]],
  bed:[["싱글 침대","grey",1.0,1.0,2.0,"wall"],["붙박이장","white",0.9,1.2,0.6,"wall"],["책상","grey",1.0,1.2,0.6,"wall"]],
  living:[["소파","grey",2.0,2.2,0.9,"wall"],["TV장","grey",1.5,1.8,0.45,"wall"]],
  kitchen:[["조리대","white",2.0,3.0,0.65,"window_wall"],["냉장고","white",0.9,0.9,0.8,"wall"],["식탁","grey",1.2,1.2,1.6,"free"]],
  alpha:[["책상","grey",1.0,1.2,0.6,"wall"],["선반","white",0.8,1.2,0.4,"wall"]],
  dress:[["수납","white",1.0,2.4,0.6,"wall"]],
  utility:[["세탁기","white",0.7,0.7,0.7,"wall"]], storage:[["수납","white",0.6,1.5,0.4,"wall"]],
  pantry:[["선반","white",0.6,1.5,0.4,"wall"]], entry:[["신발장","white",0.6,1.2,0.4,"wall"]]
};
var SIDE_ORDER=["F","B","L","R"], FINE=0.05, OPTIONAL_FURNITURE=["TV장","책상","선반"], NEAR_TO={"냉장고":"조리대"};
function rnd9(v){return Math.round(v*1e9)/1e9;}
function rectOverlap(a,b){return Math.min(a[2],b[2])-Math.max(a[0],b[0])>1e-9&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>1e-9;}
function largestRectIndex(room){var best=-1,bi=0;room.clear.forEach(function(c,i){var a=(c[2]-c[0])*(c[3]-c[1]);if(a>best+1e-9){best=a;bi=i;}});return bi;}
function doorZones(room,doorsAll){
  var zones=[], c=room.clear[largestRectIndex(room)], cx=(c[0]+c[2])/2, cy=(c[1]+c[3])/2;
  doorsAll.forEach(function(d){
    if(d.seg===null||(d.a!==room.id&&d.b!==room.id)) return;
    var x0=d.seg[0],y0=d.seg[1],x1=d.seg[2],y1=d.seg[3], reach=d.w+d.t/2;
    if(Math.abs(x1-x0)<EPS){ if(cx>x0) zones.push([x0,Math.min(y0,y1),x0+reach,Math.max(y0,y1)]); else zones.push([x0-reach,Math.min(y0,y1),x0,Math.max(y0,y1)]); }
    else { if(cy>y0) zones.push([Math.min(x0,x1),y0,Math.max(x0,x1),y0+reach]); else zones.push([Math.min(x0,x1),y0-reach,Math.max(x0,x1),y0]); }
  });
  return zones;
}
function windowSpans(room,ri,windows,W,D){
  var r=room.rects[ri], line={F:["h",r[1]],B:["h",r[3]],L:["v",r[0]],R:["v",r[2]]}, out={F:[],B:[],L:[],R:[]};
  windows.forEach(function(w){ if(w.room!==room.id) return; var wv=Math.abs(w.seg[2]-w.seg[0])<EPS, wl=wv?w.seg[0]:w.seg[1];
    SIDE_ORDER.forEach(function(s){ if(line[s][0]===(wv?"v":"h")&&Math.abs(line[s][1]-wl)<EPS){
    var a=(s==="F"||s==="B")?w.seg[0]:w.seg[1], b=(s==="F"||s==="B")?w.seg[2]:w.seg[3]; out[s].push([Math.min(a,b),Math.max(a,b)]); } }); });
  return out;
}
function cmpArr(a,b){for(var i=0;i<a.length;i++){if(a[i]<b[i])return -1;if(a[i]>b[i])return 1;}return 0;}
var SMALL_BATH=3.0, BODY=0.30, PORTAL_IN=0.35, OPEN_ZONE=0.9;
function bathSpec(R){
  var w=R[2]-R[0], d=R[3]-R[1], lo=Math.min(w,d), hi=Math.max(w,d), spec=[["변기","white",0.45,0.45,0.70,"wall"],["세면대","white",0.6,0.6,0.45,"wall"]];
  if(w*d>=SMALL_BATH-EPS){ var shower=["샤워부스","white",0.9,0.9,0.9,"wall"];
    if(hi>=2.3-EPS&&lo>=1.4-EPS) spec.push(["욕조","white",1.5,1.5,0.75,"wall",shower]); else spec.push(shower); }
  return spec;
}
function openZones(room,walls){
  var zones=[], c=room.clear[largestRectIndex(room)], cx=(c[0]+c[2])/2, cy=(c[1]+c[3])/2;
  walls.forEach(function(w){ if(w.type!=="open"||(w.a!==room.id&&w.b!==room.id)) return; var x0=w.seg[0],y0=w.seg[1],x1=w.seg[2],y1=w.seg[3];
    if(Math.abs(x1-x0)<EPS) zones.push(cx>x0?[x0,Math.min(y0,y1),x0+OPEN_ZONE,Math.max(y0,y1)]:[x0-OPEN_ZONE,Math.min(y0,y1),x0,Math.max(y0,y1)]);
    else zones.push(cy>y0?[Math.min(x0,x1),y0,Math.max(x0,x1),y0+OPEN_ZONE]:[Math.min(x0,x1),y0-OPEN_ZONE,Math.max(x0,x1),y0]); });
  return zones;
}
function roomPortals(room,doorsAll,walls){
  var segs=doorsAll.filter(function(d){return d.seg!==null&&(d.a===room.id||d.b===room.id);}).map(function(d){return d.seg;})
    .concat(walls.filter(function(w){return w.type==="open"&&(w.a===room.id||w.b===room.id);}).map(function(w){return w.seg;}));
  var pts=[];
  segs.forEach(function(s){ var cx=(s[0]+s[2])/2, cy=(s[1]+s[3])/2, n=Math.abs(s[2]-s[0])<EPS?[1,0]:[0,1];
    for(var k=0;k<2;k++){ var sg=k===0?1:-1, q=[r6(cx+sg*n[0]*PORTAL_IN),r6(cy+sg*n[1]*PORTAL_IN)]; if(inRects(q[0],q[1],room.clear)){ pts.push(q); break; } } });
  return pts;
}
function roomPassable(room,placed,portals){
  if(!portals.length) return true;
  var bx0=Math.min.apply(null,room.clear.map(function(c){return c[0];})), by0=Math.min.apply(null,room.clear.map(function(c){return c[1];}));
  var bx1=Math.max.apply(null,room.clear.map(function(c){return c[2];})), by1=Math.max.apply(null,room.clear.map(function(c){return c[3];}));
  var nx=Math.ceil((bx1-bx0)/FINE-1e-9), ny=Math.ceil((by1-by0)/FINE-1e-9), grid=new Uint8Array(nx*ny);
  function span(lo,hi,base,n,strict){ var e=strict?-1e-9:1e-9; return [Math.max(0,Math.ceil((lo-base)/FINE-0.5-e)),Math.min(n-1,Math.floor((hi-base)/FINE-0.5+e))]; }
  [[room.clear,1,false],[placed,0,true]].forEach(function(spec){ spec[0].forEach(function(q){
    var si=span(q[0],q[2],bx0,nx,spec[2]), sj=span(q[1],q[3],by0,ny,spec[2]);
    for(var j=sj[0];j<=sj[1];j++) for(var i=si[0];i<=si[1];i++) grid[j*nx+i]=spec[1]; }); });
  var S=new Int32Array((nx+1)*(ny+1));
  for(var j=0;j<ny;j++){ var row=0; for(var i=0;i<nx;i++){ row+=grid[j*nx+i]; S[(j+1)*(nx+1)+i+1]=S[j*(nx+1)+i+1]+row; } }
  function ok(x,y){
    var i0=Math.ceil((x-BODY-bx0)/FINE-0.5-1e-9), i1=Math.floor((x+BODY-bx0)/FINE-0.5+1e-9), j0=Math.ceil((y-BODY-by0)/FINE-0.5-1e-9), j1=Math.floor((y+BODY-by0)/FINE-0.5+1e-9);
    if(i0<0||j0<0||i1>=nx||j1>=ny||i1<i0||j1<j0) return false;
    var tot=S[(j1+1)*(nx+1)+i1+1]-S[j0*(nx+1)+i1+1]-S[(j1+1)*(nx+1)+i0]+S[j0*(nx+1)+i0];
    return tot===(i1-i0+1)*(j1-j0+1);
  }
  var step=0.1, kx=Math.floor((bx1-bx0-2*BODY)/step+1e-9), ky=Math.floor((by1-by0-2*BODY)/step+1e-9), valid={}, keys=[];
  for(var b=0;b<=ky;b++) for(var a=0;a<=kx;a++){ var x=bx0+BODY+a*step, y=by0+BODY+b*step; if(ok(x,y)){ valid[a+","+b]=[x,y,a,b]; keys.push([a,b]); } }
  keys.sort(function(p,q){return p[0]-q[0]||p[1]-q[1];});
  var starts=[];
  for(var pi=0;pi<portals.length;pi++){ var px=portals[pi][0], py=portals[pi][1], best=null;
    keys.forEach(function(k){ var v=valid[k[0]+","+k[1]], d2=Math.pow(v[0]-px,2)+Math.pow(v[1]-py,2); if(d2<=0.45*0.45+1e-9&&(best===null||d2<best[0]-1e-12)) best=[d2,k[0]+","+k[1]]; });
    if(best===null) return false; starts.push(best[1]); }
  var seen={}; seen[starts[0]]=1; var queue=[starts[0]], cnt=1;
  while(queue.length){ var cur=queue.pop().split(","), a0=+cur[0], b0=+cur[1];
    N8.forEach(function(dd){ var nb=(a0+dd[0])+","+(b0+dd[1]); if(valid[nb]&&!seen[nb]){ seen[nb]=1; cnt++; queue.push(nb); } }); }
  return starts.every(function(s){return !!seen[s];})&&cnt*step*step>=0.5-1e-9;
}
function rectOrder(room){ return room.clear.map(function(c,i){return [-rnd9((c[2]-c[0])*(c[3]-c[1])),i];}).sort(function(a,b){return a[0]-b[0]||a[1]-b[1];}).map(function(x){return x[1];}); }
function placeRoom(room,spec,zones,portals,windows,W,D){
  var check=roomPassable(room,[],portals), placed=[], items=[], problems=[], order=rectOrder(room);
  function acceptable(rc){
    if(zones.some(function(z){return rectOverlap(rc,z);})||placed.some(function(q){return rectOverlap(rc,q);})) return false;
    return !check||roomPassable(room,placed.concat([rc]),portals);
  }
  var queue=spec.slice();
  while(queue.length){
    var it=queue.shift(), name=it[0],cls=it[1],wmin=it[2],wmax=it[3],dep=it[4],mode=it[5],fallback=it[6]||null,got=null;
    if(mode==="wall"||mode==="window_wall"){
      var sides=[];
      order.forEach(function(ri,rank){ var R=room.clear[ri], st=room.sidet[ri], wins=windowSpans(room,ri,windows,W,D);
        SIDE_ORDER.forEach(function(sd,k){ if(st[sd]<=0) return; var L=(sd==="F"||sd==="B")?(R[2]-R[0]):(R[3]-R[1]), hw=wins[sd].length?1:0;
          sides.push([[mode==="window_wall"?(1-hw):hw,-r6(L),rank,k],sd,L,R,wins[sd]]); }); });
      sides.sort(function(a,b){return cmpArr(a[0],b[0]);});
      var cands=[];
      for(var si=0;si<sides.length;si++){
        var sd=sides[si][1], L=sides[si][2], R=sides[si][3], wspan=sides[si][4], wtop=Math.min(wmax,Math.floor(L/GRID+1e-9)*GRID), perp=(sd==="F"||sd==="B")?(R[3]-R[1]):(R[2]-R[0]);
        if(wtop<wmin-EPS||dep>perp+EPS) continue;
        var nw=Math.floor((wtop-wmin)/GRID+1e-9), lo=(sd==="F"||sd==="B")?R[0]:R[1], hi=(sd==="F"||sd==="B")?R[2]:R[3];
        for(var wi=0;wi<=nw;wi++){
          var width=r6(wtop-wi*GRID), n=Math.floor((hi-lo-width)/GRID+1e-9);
          for(var k=0;k<=n;k++){
            var a=r6(lo+k*GRID), b=r6(a+width);
            if(mode==="wall"&&wspan.some(function(wb){return Math.min(b,wb[1])-Math.max(a,wb[0])>1e-9;})) continue;
            var rc= sd==="F"?[a,R[1],b,r6(R[1]+dep)] : sd==="B"?[a,r6(R[3]-dep),b,R[3]] : sd==="L"?[R[0],a,r6(R[0]+dep),b] : [r6(R[2]-dep),a,R[2],b];
            cands.push([rc,sd]);
          }
        }
      }
      var near=NEAR_TO[name], anchor=near?items.filter(function(x){return x.name===near;}).map(function(x){return x.rect;}):[];
      if(anchor.length){ var A=anchor[0];
        var gap=function(q){ return r6(Math.max(0,Math.max(A[0],q[0])-Math.min(A[2],q[2]))+Math.max(0,Math.max(A[1],q[1])-Math.min(A[3],q[3]))); };
        cands=cands.map(function(c,i){return [gap(c[0]),i,c];}).sort(function(x,y){return x[0]-y[0]||x[1]-y[1];}).map(function(x){return x[2];}); }
      for(var ci2=0;ci2<cands.length;ci2++) if(acceptable(cands[ci2][0])){ got=cands[ci2]; break; }
    } else {
      var cands=[];
      order.forEach(function(ri,rank){ var R=room.clear[ri], cx=(R[0]+R[2])/2, cy=(R[1]+R[3])/2;
        [[wmax,dep],[dep,wmax]].forEach(function(o){ var w_=o[0], d_=o[1], nx=Math.floor((R[2]-R[0]-w_)/GRID+1e-9), ny=Math.floor((R[3]-R[1]-d_)/GRID+1e-9);
          for(var j=0;j<=ny;j++) for(var i=0;i<=nx;i++){ var x=r6(R[0]+i*GRID), y=r6(R[1]+j*GRID);
            cands.push([[rank,rnd9(Math.pow(x+w_/2-cx,2)+Math.pow(y+d_/2-cy,2)),y,x,w_],[x,y,r6(x+w_),r6(y+d_)]]); } }); });
      cands.sort(function(a,b){return cmpArr(a[0],b[0]);});
      for(var ci=0;ci<cands.length;ci++) if(acceptable(cands[ci][1])){ got=[cands[ci][1],null]; break; }
    }
    if(got===null){ if(fallback) queue.unshift(fallback); else if(OPTIONAL_FURNITURE.indexOf(name)<0) problems.push(room.label+" "+name+" 배치 불가"); continue; }
    placed.push(got[0]);
    items.push({room:room.id,name:name,cls:cls,rect:got[0].map(r6),wall:got[1]});
  }
  return {items:items,problems:problems};
}
function permutations(n){
  /* same order as Python itertools.permutations(range(n)) */
  var out=[];
  (function rec(prefix,rest){ if(!rest.length){ out.push(prefix); return; } rest.forEach(function(v,i){ rec(prefix.concat([v]),rest.slice(0,i).concat(rest.slice(i+1))); }); })([],Array.from({length:n},function(_,i){return i;}));
  return out;
}
function placeFurniture(rooms,det,W,D){
  var doorsAll=det.doors.concat(det.front_door.seg?[det.front_door]:[]).concat(det.balcony.doors), hasDress=rooms.some(function(r){return r.kind==="dress";});
  var items=[], problems=[];
  rooms.forEach(function(room){
    var R=room.clear[rectOrder(room)[0]];
    var spec=(room.kind==="bath"||room.kind==="bath_en")?bathSpec(R):(FURNITURE[room.kind]||[]);
    if(room.kind==="master"&&hasDress) spec=spec.filter(function(it){return it[0]!=="붙박이장";});
    if(!spec.length) return;
    var zones=doorZones(room,doorsAll), portals=roomPortals(room,doorsAll,det.walls);
    var res=placeRoom(room,spec,zones,portals,det.windows,W,D);
    if(res.problems.length&&(room.kind==="bath"||room.kind==="bath_en")){
      var perms=permutations(spec.length);
      for(var pi=1;pi<perms.length;pi++){
        var res2=placeRoom(room,perms[pi].map(function(k){return spec[k];}),zones,portals,det.windows,W,D);
        if(res2.problems.length<res.problems.length) res=res2;
        if(!res.problems.length) break;
      }
    }
    items=items.concat(res.items); problems=problems.concat(res.problems);
  });
  return {items:items,problems:problems};
}
function Raster(rooms,det,items,W,D,tPart){
  this.W=W; this.D=D; this.nx=Math.ceil(W/FINE-1e-9); this.ny=Math.ceil(D/FINE-1e-9);
  this.eye=new Uint8Array(this.nx*this.ny);
  var self=this;
  rooms.forEach(function(r){ r.clear.forEach(function(c){ self.fill(self.eye,c,1); }); });
  det.doors.concat(det.front_door.seg?[det.front_door]:[]).forEach(function(d){
    var s=d.seg, h=d.t/2+FINE, box=Math.abs(s[2]-s[0])<EPS?[s[0]-h,Math.min(s[1],s[3]),s[0]+h,Math.max(s[1],s[3])]:[Math.min(s[0],s[2]),s[1]-h,Math.max(s[0],s[2]),s[1]+h];
    self.fill(self.eye,box,1);
  });
  var hh=(tPart===undefined?0.10:tPart)/2+FINE;
  det.walls.forEach(function(wl){ if(wl.type!=="open") return; var s=wl.seg;
    var box=Math.abs(s[2]-s[0])<EPS?[s[0]-hh,Math.min(s[1],s[3]),s[0]+hh,Math.max(s[1],s[3])]:[Math.min(s[0],s[2]),s[1]-hh,Math.max(s[0],s[2]),s[1]+hh];
    self.fill(self.eye,box,1); });
  items.forEach(function(it){ if(it.cls==="white") self.fill(self.eye,it.rect,0); });
  this.floor=new Uint8Array(this.eye);
  items.forEach(function(it){ if(it.cls==="grey") self.fill(self.floor,it.rect,0); });
}
Raster.prototype.fill=function(arr,rc,v){
  var i0=Math.max(0,Math.ceil(rc[0]/FINE-0.5-1e-9)), i1=Math.min(this.nx-1,Math.floor(rc[2]/FINE-0.5+1e-9));
  var j0=Math.max(0,Math.ceil(rc[1]/FINE-0.5-1e-9)), j1=Math.min(this.ny-1,Math.floor(rc[3]/FINE-0.5+1e-9));
  for(var j=j0;j<=j1;j++){ var base=j*this.nx; for(var i=i0;i<=i1;i++) arr[base+i]=v; }
};
Raster.prototype.free=function(arr,x,y){
  var i=Math.floor(x/FINE+1e-9), j=Math.floor(y/FINE+1e-9);
  if(i<0||j<0||i>=this.nx||j>=this.ny) return false;
  return arr[j*this.nx+i]===1;
};
Raster.prototype.los=function(arr,a,b){
  var L=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.max(1,Math.ceil(L/FINE-1e-9));
  for(var t=0;t<=n;t++) if(!this.free(arr,a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n)) return false;
  return true;
};
function gridNodes(ras,arr,g){
  var nodes=[], index={}, ncx=Math.floor(ras.W/g+1e-9), ncy=Math.floor(ras.D/g+1e-9);
  for(var j=0;j<ncy;j++) for(var i=0;i<ncx;i++){
    var x=r6((i+0.5)*g), y=r6((j+0.5)*g);
    if(ras.free(arr,x,y)){ index[i+","+j]=nodes.length; nodes.push([i,j,x,y]); }
  }
  return {nodes:nodes,index:index};
}
var N8=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
function neighbours8(ras,arr,nodes,index){
  return nodes.map(function(nd){
    var out=[];
    N8.forEach(function(dd){ var m=index[(nd[0]+dd[0])+","+(nd[1]+dd[1])];
      if(m!==undefined&&ras.los(arr,[nd[2],nd[3]],[nodes[m][2],nodes[m][3]])) out.push([m,(dd[0]&&dd[1])?Math.SQRT2:1.0]); });
    return out;
  });
}
function windowCells(nodes,w,ras,tExt,g){
  var lim=tExt/2+g, fb=(w.face==="FRONT"||w.face==="REAR");
  var a=fb?Math.min(w.seg[0],w.seg[2]):Math.min(w.seg[1],w.seg[3]), b=fb?Math.max(w.seg[0],w.seg[2]):Math.max(w.seg[1],w.seg[3]), out=[];
  nodes.forEach(function(nd,k){ var x=nd[2], y=nd[3], ok;
    if(w.face==="FRONT") ok=0<=y-w.seg[1]+EPS&&y-w.seg[1]<=lim+EPS&&a-EPS<=x&&x<=b+EPS;
    else if(w.face==="REAR") ok=0<=w.seg[1]-y+EPS&&w.seg[1]-y<=lim+EPS&&a-EPS<=x&&x<=b+EPS;
    else if(w.face==="SIDE_L") ok=0<=x-w.seg[0]+EPS&&x-w.seg[0]<=lim+EPS&&a-EPS<=y&&y<=b+EPS;
    else ok=0<=w.seg[0]-x+EPS&&w.seg[0]-x<=lim+EPS&&a-EPS<=y&&y<=b+EPS;
    if(ok) out.push(k); });
  return out;
}
function Heap(){this.a=[];}
Heap.prototype.less=function(x,y){return x[0]<y[0]||(x[0]===y[0]&&x[1]<y[1]);};
Heap.prototype.push=function(v){var a=this.a;a.push(v);var i=a.length-1;while(i>0){var p=(i-1)>>1;if(this.less(a[i],a[p])){var t=a[i];a[i]=a[p];a[p]=t;i=p;}else break;}};
Heap.prototype.pop=function(){var a=this.a,top=a[0],last=a.pop();if(a.length){a[0]=last;var i=0;while(true){var l=2*i+1,r=l+1,m=i;if(l<a.length&&this.less(a[l],a[m]))m=l;if(r<a.length&&this.less(a[r],a[m]))m=r;if(m===i)break;var t=a[i];a[i]=a[m];a[m]=t;i=m;}}return top;};
function dijkstraGrid(adj,sources){
  var n=adj.length, dist=new Array(n).fill(null), prev=new Array(n).fill(-1), h=new Heap();
  Array.from(new Set(sources)).sort(function(a,b){return a-b;}).forEach(function(s){dist[s]=0;h.push([0,s]);});
  while(h.a.length){
    var top=h.pop(), d=top[0], u=top[1];
    if(d>dist[u]+1e-12) continue;
    adj[u].forEach(function(e){ var v=e[0], nd=d+e[1]; if(dist[v]===null||nd<dist[v]-1e-12){dist[v]=nd;prev[v]=u;h.push([nd,v]);} });
  }
  return {dist:dist,prev:prev};
}
function airCheck(rooms,det,ras,p,wantPaths){
  var g=p.grid||0.3, gn=gridNodes(ras,ras.eye,g), nodes=gn.nodes, adj=neighbours8(ras,ras.eye,nodes,gn.index);
  var tExt=p.walls.exterior, lk={}; rooms.forEach(function(r){ if(r.kind==="living"||r.kind==="kitchen") lk[r.id]=1; });
  var wcells=det.windows.map(function(w){return windowCells(nodes,w,ras,tExt,g);}), found={A:null,B:null};
  det.windows.forEach(function(w,fi){
    if(!lk[w.room]||!wcells[fi].length) return;
    var dj=dijkstraGrid(adj,wcells[fi]), dist=dj.dist, prev=dj.prev;
    det.windows.forEach(function(o,oi){
      if(o.face===w.face||!wcells[oi].length) return;
      var kind=isOpposite(w.face,o.face)?"A":"B";
      var reach=wcells[oi].filter(function(c){return dist[c]!==null;});
      if(!reach.length) return;
      var end=reach.reduce(function(best,c){return (best===null||dist[c]<dist[best]||(dist[c]===dist[best]&&c<best))?c:best;},null);
      if(found[kind]===null||dist[end]*g<found[kind][0]-1e-9){
        var path=[];
        if(wantPaths){ var c=end; while(c!==-1){ path.push([nodes[c][2],nodes[c][3]]); c=prev[c]; } path.reverse(); }
        found[kind]=[dist[end]*g,fi,oi,path];
      }
    });
  });
  return {vent:found.A?"A":(found.B?"B":null),found:found};
}
function inRects(x,y,rects){return rects.some(function(c){return c[0]-EPS<=x&&x<=c[2]+EPS&&c[1]-EPS<=y&&y<=c[3]+EPS;});}
function startNode(nodes,det,rooms){
  var entry=rooms.filter(function(r){return r.kind==="entry";})[0], fd=det.front_door.center, best=null;
  nodes.forEach(function(nd,k){ if(!inRects(nd[2],nd[3],entry.clear)) return; var key=[rnd9(Math.pow(nd[2]-fd[0],2)+Math.pow(nd[3]-fd[1],2)),k]; if(best===null||cmpArr(key,best)<0) best=key; });
  return best?best[1]:null;
}
function roomTargets(rooms,nodes,dist){
  var out={};
  rooms.forEach(function(r){ var c=r.clear[largestRectIndex(r)], cx=(c[0]+c[2])/2, cy=(c[1]+c[3])/2, best=null;
    nodes.forEach(function(nd,k){ if(dist[k]===null||!inRects(nd[2],nd[3],r.clear)) return; var key=[rnd9(Math.pow(nd[2]-cx,2)+Math.pow(nd[3]-cy,2)),k]; if(best===null||cmpArr(key,best)<0) best=key; });
    out[r.id]=best?best[1]:null; });
  return out;
}
function reachCheck(rooms,det,ras,p){
  var g=p.grid||0.3, gn=gridNodes(ras,ras.floor,g), nodes=gn.nodes, adj=neighbours8(ras,ras.floor,nodes,gn.index), start=startNode(nodes,det,rooms), probs=[];
  if(start===null) return ["현관 안쪽 바닥 없음"];
  var dist=dijkstraGrid(adj,[start]).dist, targets=roomTargets(rooms,nodes,dist);
  rooms.forEach(function(r){ var t=targets[r.id]; if(t===null||t===undefined||dist[t]===null) probs.push(r.label+" 접근 불가 (가구·문)"); });
  return probs;
}
function dvalue(k){return 2.0*(k*(Math.log2((k+2.0)/3.0)-1.0)+1.0)/((k-1.0)*(k-2.0));}
function integrationHH(td,n){
  if(n<2) return [null,null,null];
  var md=td/(n-1);
  if(n>2&&md>1.0){ var ra=2.0*(md-1.0)/(n-2); return [md,ra,1.0/(ra/dvalue(n))]; }
  return [md,null,null];
}
function roomGraphMeasures(rooms,edges){
  var ids=rooms.map(function(r){return r.id;}), nb={}; ids.forEach(function(i){nb[i]=[];});
  edges.forEach(function(e){ if(nb[e.a].indexOf(e.b)<0) nb[e.a].push(e.b); if(nb[e.b].indexOf(e.a)<0) nb[e.b].push(e.a); });
  var out={};
  ids.forEach(function(i){
    var d=bfsDepths(ids,edges,i), n=Object.keys(d).length, td=sum(Object.keys(d).map(function(x){return d[x];}));
    var h=integrationHH(td,n);
    out[i]={deg:nb[i].length,cv:rnd(sum(nb[i].filter(function(j){return nb[j].length;}).map(function(j){return 1.0/nb[j].length;})),3),
      rra:h[1]===null?null:rnd(h[1]/dvalue(n),3),integ:h[2]===null?null:rnd(h[2],3)};
  });
  return out;
}
/* bitsets for the dense visibility graph */
function popcnt32(v){v=v-((v>>>1)&0x55555555);v=(v&0x33333333)+((v>>>2)&0x33333333);return (((v+(v>>>4))&0x0F0F0F0F)*0x01010101)>>>24;}
function bsCount(b){var c=0;for(var i=0;i<b.length;i++)c+=popcnt32(b[i]);return c;}
function bsBits(b){var out=[];for(var w=0;w<b.length;w++){var v=b[w];while(v){var t=v&-v;out.push(w*32+(31-Math.clz32(t)));v^=t;}}return out;}
function visibilityBitsets(ras,arr,nodes){
  var n=nodes.length, words=Math.ceil(n/32)||1, adj=[];
  for(var i=0;i<n;i++) adj.push(new Uint32Array(words));
  for(var a=0;a<n;a++){ var pa=[nodes[a][2],nodes[a][3]];
    for(var b=a+1;b<n;b++) if(ras.los(arr,pa,[nodes[b][2],nodes[b][3]])){ adj[a][b>>>5]|=(1<<(b&31)); adj[b][a>>>5]|=(1<<(a&31)); } }
  return adj;
}
function analyse(state,p){
  var rooms=state.rooms, det=state.det, ras=state.ras, g=p.grid||0.3;
  var eg=gridNodes(ras,ras.eye,g), enodes=eg.nodes, eadj=visibilityBitsets(ras,ras.eye,enodes), n=enodes.length, words=Math.ceil(n/32)||1;
  var conn=eadj.map(bsCount), clust=[], ctrl=[], mdep=[], integ=[];
  for(var i=0;i<n;i++){
    var k=conn[i];
    if(k>1){ var nbs=bsBits(eadj[i]), c=0, cv=0;
      nbs.forEach(function(j){ var t=0; for(var w=0;w<words;w++) t+=popcnt32(eadj[j][w]&eadj[i][w]); c+=t; cv+=1.0/conn[j]; });
      clust.push(c/(k*(k-1))); ctrl.push(cv); }
    else { clust.push(null); ctrl.push(null); }
    var visited=new Uint32Array(words), frontier=new Uint32Array(words); visited[i>>>5]|=(1<<(i&31)); frontier[i>>>5]|=(1<<(i&31));
    var depth=0, td=0, cnt=1, any=true;
    while(any){
      depth++; var nxt=new Uint32Array(words);
      bsBits(frontier).forEach(function(b){ var row=eadj[b]; for(var w=0;w<words;w++) nxt[w]|=row[w]; });
      var c2=0; any=false;
      for(var w=0;w<words;w++){ nxt[w]&=~visited[w]; visited[w]|=nxt[w]; if(nxt[w]){any=true; c2+=popcnt32(nxt[w]);} }
      td+=depth*c2; cnt+=c2; frontier=nxt;
    }
    var h=integrationHH(td,cnt); mdep.push(h[0]); integ.push(h[2]);
  }
  var fg=gridNodes(ras,ras.floor,g), fnodes=fg.nodes, fbits=visibilityBitsets(ras,ras.floor,fnodes);
  var fadj=fnodes.map(function(nd,a){ return bsBits(fbits[a]).map(function(b){return [b,Math.hypot(nd[2]-fnodes[b][2],nd[3]-fnodes[b][3])];}); });
  var start=startNode(fnodes,det,rooms), walk={}, paths={}, fdist=new Array(fnodes.length).fill(null);
  if(start!==null){
    var dj=dijkstraGrid(fadj,[start]); fdist=dj.dist;
    var targets=roomTargets(rooms,fnodes,fdist);
    rooms.forEach(function(r){ var t=targets[r.id];
      if(t===null||t===undefined||fdist[t]===null){ walk[r.label]=null; return; }
      walk[r.label]=rnd(fdist[t],2); var pts=[], c=t; while(c!==-1){ pts.push([fnodes[c][2],fnodes[c][3]]); c=dj.prev[c]; } pts.reverse(); paths[r.label]=pts; });
  }
  var lkRects=[]; rooms.forEach(function(r){ if(r.kind==="living"||r.kind==="kitchen") lkRects=lkRects.concat(r.clear); });
  var lkNodes=[]; for(var q=0;q<n;q++) if(inRects(enodes[q][2],enodes[q][3],lkRects)) lkNodes.push(q);
  var lkSet={}; lkNodes.forEach(function(q){lkSet[q]=1;});
  var diag=[0,null,null];
  lkNodes.forEach(function(a){ bsBits(eadj[a]).forEach(function(b){ if(b>a&&lkSet[b]){ var L=Math.hypot(enodes[a][2]-enodes[b][2],enodes[a][3]-enodes[b][3]); if(L>diag[0]+1e-9) diag=[L,a,b]; } }); });
  var estart=startNode(enodes,det,rooms), isovist=estart!==null?bsBits(eadj[estart]):[];
  var ac=airCheck(rooms,det,ras,p,true);
  var beds=rooms.filter(function(r){return (r.kind==="bed"||r.kind==="master")&&walk[r.label]!==null&&walk[r.label]!==undefined;}).map(function(r){return walk[r.label];});
  var lkInt=lkNodes.map(function(q){return integ[q];}).filter(function(v){return v!==null;}), allInt=integ.filter(function(v){return v!==null;});
  var r3n=function(v){return v===null?null:rnd(v,3);};
  var air={}; ["A","B"].forEach(function(k){ var v=ac.found[k]; air[k]=v===null?null:{m:rnd(v[0],2),from:v[1],to:v[2],path:v[3]}; });
  return {grid:g,cells:enodes.map(function(nd){return [nd[2],nd[3]];}),connectivity:conn,clustering:clust.map(r3n),control:ctrl.map(r3n),
    mean_depth:mdep.map(r3n),integration:integ.map(r3n),floor_cells:fnodes.map(function(nd){return [nd[2],nd[3]];}),
    walk_dist:fdist.map(function(v){return v===null?null:rnd(v,3);}),walk:walk,paths:paths,start:start===null?null:[fnodes[start][2],fnodes[start][3]],
    isovist:isovist,isovist_origin:estart===null?null:[enodes[estart][2],enodes[estart][3]],
    diagonal:{m:rnd(diag[0],2),a:diag[1]===null?null:[enodes[diag[1]][2],enodes[diag[1]][3]],b:diag[2]===null?null:[enodes[diag[2]][2],enodes[diag[2]][3]]},
    vent:ac.vent,air:air,
    summary:{cells:n,integration_mean:allInt.length?rnd(sum(allInt)/allInt.length,3):null,integration_lk_mean:lkInt.length?rnd(sum(lkInt)/lkInt.length,3):null,
      walk_bedrooms_mean:beds.length?rnd(sum(beds)/beds.length,2):null}};
}
function mulberry32(seed){
  var a=seed>>>0;
  return function(){ a=(a+0x6D2B79F5)>>>0; var t=a; t=Math.imul(t^(t>>>15),t|1)>>>0; t=(t^((t+Math.imul(t^(t>>>7),t|61))>>>0))>>>0; return ((t^(t>>>14))>>>0)/4294967296; };
}
function sampleParams(base,seed,spread){
  var rng=mulberry32(seed), q={}; Object.keys(base).forEach(function(k){q[k]=base[k];});
  q.bay_widths=base.bay_widths.map(function(w){return Math.max(2.2,snap(w+(2*rng()-1)*spread));});
  var f=base.depths[0], h=base.depths[1], r=base.depths[2];
  var nf=Math.max(2.0,snap(f+(2*rng()-1)*spread)); var nr=Math.max(2.0,snap(r+(2*rng()-1)*spread));
  q.depths=[nf,h,nr];
  return q;
}
function explore(base,seed,count,spread){
  count=count||12; spread=(spread===undefined?0.3:spread);
  var out=[];
  for(var s=seed;s<seed+count;s++){
    var q=sampleParams(base,s,spread); q.top=1;
    var res=search(q), best=res.candidates.length?res.candidates[0]:null;
    out.push({seed:s,bay_widths:q.bay_widths,depths:q.depths,n_passed:res.n_passed,columns:best?best.columns:null,
      area_exclusive:best?best.scores.area_exclusive:null,soft:best?best.scores.soft_violations.length:null,_best:best});
  }
  return out;
}

/* free random: only type + area, position and core hall stay (see engine.py sample_free) */
var FREE_BAYS={45:[2],60:[3,4],85:[3,4],100:[4]}, FREE_RANGE={width:[2.6,5.0],F:[2.4,4.5],H:[1.0,2.4],R:[2.2,4.0],balcony:[1.2,2.0]}, FREE_REFUGE=["unit","shared","hatch","light_wall"];
function sampleFree(base,seed,k){
  var rng=mulberry32(seed), q={}; Object.keys(base).forEach(function(x){q[x]=base[x];});
  function lerp(v0,rg){ return snap(v0*(1.0-k)+(rg[0]+rng()*(rg[1]-rg[0]))*k); }
  var t=parseInt(base.type,10), u=rng(), m=rng(), opts=FREE_BAYS[t];
  var n=u<k?opts[Math.floor(m*opts.length)]:base.bay_widths.length, mean=sum(base.bay_widths)/base.bay_widths.length, ws=[];
  for(var i=0;i<n;i++) ws.push(Math.max(2.2,lerp(i<base.bay_widths.length?base.bay_widths[i]:mean,FREE_RANGE.width)));
  q.bay_widths=ws;
  var d0=lerp(base.depths[0],FREE_RANGE.F), d1=lerp(base.depths[1],FREE_RANGE.H), d2=lerp(base.depths[2],FREE_RANGE.R); q.depths=[d0,d1,d2];
  var bc={}; Object.keys(base.balcony||{}).forEach(function(x){bc[x]=base.balcony[x];});
  bc.depth=lerp(bc.depth===undefined?1.5:bc.depth,FREE_RANGE.balcony);
  u=rng(); m=rng(); bc.refuge=u<k?FREE_REFUGE[Math.floor(m*FREE_REFUGE.length)]:(bc.refuge||"unit");
  q.balcony=bc; q.columns=null; q.fit_depth=true; q.area_target=base.area_target||t;
  return q;
}
function freeExplore(base,seed,k,count,tries){
  count=count||12; tries=tries||40; var out=[];
  for(var s=seed;s<seed+tries&&out.length<count;s++){
    var q=sampleFree(base,s,k); q.top=1;
    var res=search(q); if(!res.candidates.length) continue;
    var best=res.candidates[0];
    out.push({seed:s,params:{bay_widths:q.bay_widths,depths:q.depths,balcony:q.balcony,fit_depth:q.fit_depth,area_target:q.area_target},
      frame:res.frame,n_passed:res.n_passed,columns:best.columns,area_exclusive:best.scores.area_exclusive,soft:best.scores.soft_violations.length,_best:best,_q:q});
  }
  return out;
}

function fits(clear,zone){var a=zone[0],b=zone[1];return clear.some(function(c){var w=c[2]-c[0],d=c[3]-c[1];return (w>=a-EPS&&d>=b-EPS)||(w>=b-EPS&&d>=a-EPS);});}
function r3(a){return a.map(function(v){return rnd(v,3);});}

function runBays(res,face){
  var sp=[]; res.balcony.balconies.forEach(function(B){ if(B.face===face) B.runs.forEach(function(R){ sp.push([R.span[0],R.span[1]]); }); });
  sp=mergeSpans(sp);
  var full=[], some=[];
  _GEO.bays.forEach(function(q,i){
    if(sp.some(function(u){return u[0]<=q[0]+EPS&&q[1]<=u[1]+EPS;})) full.push(i);
    if(sp.some(function(u){return Math.min(u[1],q[1])-Math.max(u[0],q[0])>EPS;})) some.push(i);
  });
  return {full:full,some:some};
}
function hostSpan(bal){
  var ks=["refuge","hatch","end_wall"];
  for(var t=0;t<ks.length;t++){
    var k=ks[t], g=bal[k]; if(g===null||g===undefined) continue;
    var B=bal.balconies[g.balcony];
    if(k==="refuge") return [B.face,[g.block[0],g.block[1]]];
    var ax=(B.face==="SIDE_L"||B.face==="SIDE_R")?[1,3]:[0,2], rs=k==="hatch"?[g.this_floor,g.floor_below]:[g.seg];
    return [B.face,[Math.min.apply(null,rs.map(function(r){return Math.min(r[ax[0]],r[ax[1]]);})),Math.max.apply(null,rs.map(function(r){return Math.max(r[ax[0]],r[ax[1]]);}))]];
  }
  return [null,null];
}
function withStage(p,st){ var q={}; Object.keys(p).forEach(function(k){q[k]=p[k];}); q._stage=st; return q; }
function evaluate(seq,p,keep){ var res=evaluateStaged(seq,p,keep); applySkew(res,p); return res; }
function evaluateStaged(seq,p,keep){
  var oc=outlineCfg(p);
  if(!oc.facade&&!p.expand) return evaluateOnce(seq,p,keep);
  var stage={}, res=evaluateOnce(seq,p,false), i;
  if(oc.facade&&res.balcony){
    var rb=runBays(res,"FRONT"), fb=[];
    for(i=0;i<seq.length;i++) if(rb.some.indexOf(i)<0) fb.push(i);
    stage={facade_bays:fb,bal_bays:{FRONT:rb.some}};
    res=evaluateOnce(seq,withStage(p,stage),false);
    res.facade={bays_on_facade:fb,bays_set_back:rb.some};
  }
  if(!p.expand){ if(!keep) return res; var r2=evaluateOnce(seq,withStage(p,stage),true); if(res.facade) r2.facade=res.facade; return r2; }
  if(!res.balcony){ res.expansion={applied:false,why:"기본형이 발코니 단계 전에 탈락"}; return res; }
  var hs=hostSpan(res.balcony), ex={}, keepB={};
  ["FRONT","REAR"].forEach(function(face){
    var rb=runBays(res,face);
    var host=rb.some.filter(function(j){return hs[0]===face&&Math.min(hs[1][1],_GEO.bays[j][1])-Math.max(hs[1][0],_GEO.bays[j][0])>EPS;});
    ex[face]=rb.full.filter(function(j){return host.indexOf(j)<0;});
    keepB[face]=rb.some.filter(function(j){return ex[face].indexOf(j)<0;});
  });
  var base=res, bb={}; Object.keys(stage.bal_bays||{}).forEach(function(k){bb[k]=stage.bal_bays[k];}); bb.FRONT=keepB.FRONT; bb.REAR=keepB.REAR;
  var st2={}; Object.keys(stage).forEach(function(k){st2[k]=stage[k];});
  st2.expand_front=ex.FRONT; st2.expand_rear=ex.REAR; st2.exclusive_legal=base._excl; st2.bal_bays=bb;
  res=evaluateOnce(seq,withStage(p,st2),keep);
  if(base.facade) res.facade=base.facade;
  var fire=[];
  if(res.walls){
    var need=parseInt(p.floor_level===undefined?4:p.floor_level,10)>=2&&!p.sprinkler;
    [["FRONT","front"],["REAR","rear"]].forEach(function(fk){
      ex[fk[0]].forEach(function(j){
        var x0=_GEO.bays[j][0], x1=_GEO.bays[j][1], y=_GEO[fk[1]][j];
        res.walls.forEach(function(w){ var sg=w.seg;
          if(w.b===fk[0]&&Math.abs(sg[1]-sg[3])<EPS&&Math.abs(sg[1]-y)<0.002&&x0-EPS<=Math.min(sg[0],sg[2])&&Math.max(sg[0],sg[2])<=x1+EPS)
            fire.push({face:fk[0],bay:j,seg:sg,required:need}); });
      });
    });
  }
  var hasIn=res._excl_inner!==undefined;
  res.expansion={applied:true,front_bays:ex.FRONT,rear_bays:ex.REAR,kept_balcony_bays:keepB,exclusive_legal:rnd(base._excl,2),
    interior_area:hasIn?rnd(res._excl_inner,2):null,added_interior:hasIn?rnd(res._excl_inner-base._excl,2):null,
    base_balcony_area:base.balcony.area_total,fire_board:fire,fire_board_h:FIRE_BOARD_H,fire_glass:FIRE_GLASS,rail_h:EXPANDED_RAIL,
    notes:["고시 4조 ①: 2층 이상, 스프링클러 살수범위 밖이면 발코니 끝에 높이 "+FIRE_BOARD_H.toFixed(2)+" m 이상 방화판 또는 방화유리창 (바닥판 두께 포함)",
      "고시 4조 ⑤: 방화유리 "+FIRE_GLASS,
      "고시 5조 ①: 거실등으로 쓰는 발코니 난간 "+EXPANDED_RAIL.toFixed(1)+" m 이상, 난간살 간격 10 cm 이하",
      "고시 9조: 주거전용면적은 당초 외벽의 내부선 기준 (확장 전 면적 "+f2(base._excl)+" m2)",
      "측면(SIDE) 발코니 구간은 확장하지 않음 (v0.6 한계)"]};
  return res;
}
function evaluateOnce(seq,p,keep){
  var br=buildRooms(seq,p), W=br.W, D=br.D, rooms=mergeHalls(br.rooms);
  nameRooms(rooms);
  var open=OPEN_FACES[p.position];
  rooms.forEach(function(r){r.faces=facesOf(r,rooms,W,D); r.area=rnd(area(r),2);});
  var edges=buildGraph(rooms);
  function get(kind){return rooms.filter(function(r){return r.kind===kind;});}
  var entry=get("entry")[0], kitchen=get("kitchen")[0], living=get("living")[0];
  var reach=bfsDepths(rooms.map(function(r){return r.id;}),edges,entry.id);
  var unreachable=rooms.filter(function(r){return !(r.id in reach);}).map(function(r){return r.label;});
  var want=p.vent||"any", lkfo={};
  kitchen.faces.concat(living.faces).forEach(function(f){ if(open.indexOf(f)>=0) lkfo[f]=1; });
  var checks={
    R2_core_hall_access: entry.faces.indexOf(p.core)>=0,
    R3a_kitchen_window: kitchen.faces.some(function(f){return open.indexOf(f)>=0;}),
    R3b_ventilation: Object.keys(lkfo).length>=2,
    R4_theme_slot: p.type===45?true:!!p.theme_slot,
    V1_all_rooms_reachable: unreachable.length===0
  };
  var det=null, vent=null;
  if(checks.V1_all_rooms_reachable&&checks.R2_core_hall_access){
    det=detail(rooms,edges,p,W,D);
    var pf=placeFurniture(rooms,det,W,D), items=pf.items, furnProblems=pf.problems, ras=new Raster(rooms,det,items,W,D,p.walls.partition);
    var ac=airCheck(rooms,det,ras,p,false); vent=ac.vent;
    checks.R3a_kitchen_window=det.kitchen_window;
    checks.R3b_ventilation=vent!==null&&(want==="any"||vent===want||(want==="B"&&ac.found.B!==null));
    Object.keys(det.legal).forEach(function(k){checks[k]=det.legal[k];});
    checks.V2_doors_fit=det.notes.door_problems.length===0;
  }
  var passed=Object.keys(checks).every(function(k){return checks[k];});
  var res={columns:seq.slice(),W:rnd(W,3),D:rnd(D,3),passed:passed,checks:checks,vent_achieved:vent,unreachable:unreachable,
    outline:{front:_GEO.front.slice(),rear:_GEO.rear.slice(),yF:_GEO.yF,yR:_GEO.yR,notch:_GEO.voids.map(function(v){return v.rect.slice();}),bays:_GEO.bays.map(function(b){return b.slice();})},
    rooms:rooms.map(function(r){return {id:r.id,name:r.label,kind:r.kind,bay:r.bay,area:r.area,clear_area:(r.clear_area===undefined?null:r.clear_area),faces:r.faces,
      rects:r.rects.map(r3),clear:(r.clear||[]).map(r3)};}),
    edges:edges};
  if(det){
    res.walls=det.walls.map(function(w){return {type:w.type,t:w.t,a:w.a,b:w.b,seg:r3(w.seg)};});
    res.doors=det.doors.map(function(d){return {seg:r3(d.seg),w:d.w,center:r3(d.center),hinge:r3(d.hinge),a:d.a,b:d.b,t:d.t};});
    var fd=det.front_door;
    res.front_door={seg:fd.seg===null?null:r3(fd.seg),w:fd.w,center:r3(fd.center),hinge:fd.hinge,a:fd.a,b:fd.b,t:fd.t};
    res.windows=det.windows.map(function(w){return {room:w.room,face:w.face,seg:r3(w.seg),w:w.w,sill:w.sill,head:w.head,area:w.area,balcony:w.balcony,railing:w.railing};});
    res.legal_notes=det.notes; res._excl=det.exclusive; res._excl_inner=det.exclusive_inner;
    res.balcony=JSON.parse(JSON.stringify(det.balcony));
    res.furniture=items.map(function(it){return {room:it.room,name:it.name,cls:it.cls,rect:r3(it.rect),wall:it.wall};});
    res.air={}; ["A","B"].forEach(function(k){ var v=ac.found[k]; res.air[k]=v===null?null:{m:rnd(v[0],2),from:v[1],to:v[2]}; });
    if(keep) res._state={rooms:rooms,det:det,items:items,ras:ras};
  }
  if(!passed) return res;
  var sx=syntax(rooms,edges), depth=sx.depth, ra=sx.ra, rg=roomGraphMeasures(rooms,edges), reachProbs=reachCheck(rooms,det,ras,p);
  var diag=longestLine(living.rects.concat(kitchen.rects)), soft=[];
  rooms.forEach(function(r){
    var a=r.clear_area, m=MIN_AREA[r.kind]; if(m&&a<m-1e-9) soft.push(r.label+" "+f1(a)+" m2 < "+f1(m));
    var mx=MAX_AREA[r.kind]; if(mx&&a>mx+1e-9) soft.push(r.label+" "+f1(a)+" m2 > "+f1(mx));
    var z=FURN[r.kind]; if(z&&!fits(r.clear,z)) soft.push(r.label+" 가구 영역 "+f1(z[0])+"x"+f1(z[1])+" 부족");
    if((r.kind==="bed"||r.kind==="master")&&((r.id in depth)?depth[r.id]:99)<(p.bedroom_min_depth||2))
      soft.push(r.label+" depth "+depth[r.id]+" < "+p.bedroom_min_depth);
  });
  soft=soft.concat(furnProblems).concat(reachProbs).concat(det.balcony.soft);
  var valid=Object.keys(ra).filter(function(i){return ra[i]!==null;}), coreId=null;
  valid.forEach(function(i){ if(coreId===null||ra[i]<ra[coreId]||(ra[i]===ra[coreId]&&i<coreId)) coreId=i; });
  var habIds={}; rooms.forEach(function(r){ if(["bed","master","living"].indexOf(r.kind)>=0) habIds[r.id]=1; });
  var frontHab=0; det.walls.forEach(function(w){ if(w.b==="FRONT"&&habIds[w.a]&&Math.abs(w.seg[1]-w.seg[3])<EPS) frontHab+=segLen(w); });
  var dfe={}, RA={}, RRA={}, IG={}, CV={}, CN={}; rooms.forEach(function(r){dfe[r.label]=(r.id in depth)?depth[r.id]:null; RA[r.label]=ra[r.id]===null?null:rnd(ra[r.id],3);
    RRA[r.label]=rg[r.id].rra; IG[r.label]=rg[r.id].integ; CV[r.label]=rg[r.id].cv; CN[r.label]=rg[r.id].deg;});
  var excl=det.exclusive;
  res.scores={depth_from_entrance:dfe,RA:RA,
    most_integrated:coreId?rooms.filter(function(r){return r.id===coreId;})[0].label:null,
    lk_is_most_integrated:coreId===living.id||coreId===kitchen.id, rings:sx.rings,
    diagonal_m:rnd(diag,2), diagonal_ratio:rnd(diag/Math.hypot(W,D),3),
    area_gross:rnd(sum(rooms.map(area)),2), area_exclusive:rnd(excl,2), area_error:p.area_target?rnd(excl-p.area_target,2):null,
    RRA:RRA, integration_hh:IG, control:CV, connectivity:CN,
    front_habitable_ratio:rnd(frontHab/W,3), soft_violations:soft};
  var wet=[]; rooms.forEach(function(r){ if(["bath","bath_en","kitchen","utility"].indexOf(r.kind)>=0) r.rects.forEach(function(rc){wet.push(r3(rc));}); });
  res.interface={W:rnd(W,3),D:rnd(D,3),entrance_face:p.core,open_faces:open.slice().sort(),exclusive_area:rnd(excl,2),
    wall_t:{exterior:p.walls.exterior,party:p.walls.party,core:p.walls.core,partition:p.walls.partition},
    windows:det.windows.map(function(w){return {face:w.face,seg:r3(w.seg),sill:w.sill,head:w.head};}),wet:wet,
    balconies:[].concat.apply([],det.balcony.balconies.map(function(B){return B.runs.map(function(R){return {face:B.face,span:R.span,depth:B.depth};});})),
    refuge:det.balcony.refuge===null?null:det.balcony.refuge.clear,
    hatch:det.balcony.hatch===null?null:{this_floor:det.balcony.hatch.this_floor,floor_below:det.balcony.hatch.floor_below}};
  return res;
}
function rankKey(res){
  var s=res.scores, v=[];
  Object.keys(s.RA).forEach(function(k){ if(s.RA[k]!==null&&(k==="거실"||k.indexOf("주방")===0)) v.push(s.RA[k]); });
  var lkra=v.length?Math.min.apply(null,v):9.0;
  return [s.soft_violations.length, s.lk_is_most_integrated?0:1, rnd(lkra,3), -s.diagonal_ratio, res.columns.join("\u0001")];
}
function cmpKey(a,b){for(var i=0;i<a.length;i++){ if(a[i]<b[i]) return -1; if(a[i]>b[i]) return 1;} return 0;}
function normalise(params){
  var p={}; Object.keys(DEFAULTS).forEach(function(k){p[k]=DEFAULTS[k];});
  Object.keys(params||{}).forEach(function(k){p[k]=params[k];});
  p.type=parseInt(p.type,10);
  if(!PROGRAM[p.type]) throw new Error("type must be one of 45, 60, 85, 100");
  if(!OPEN_FACES[p.position]) throw new Error("position must be one of "+Object.keys(OPEN_FACES).join(", "));
  if(p.depths.length!==3) throw new Error("depths = [F, H, R]");
  if((p.access||ACCESS)!==ACCESS) throw new Error("access is fixed to 'hall' (홀형): corridor and tower access are not allowed");
  if(CORE_FACES.indexOf(p.core)<0) throw new Error("core must be one of "+CORE_FACES.join(", ")+" (홀형: the core never sits on the front)");
  if(!CLUSTER[parseInt(p.units_per_core||2,10)]) throw new Error("units_per_core must be 2, 3 or 4 (core-img §4.1)");
  if(["hand","grammar"].indexOf(p.library||"hand")<0) throw new Error("library must be 'hand' or 'grammar'");
  var walls={}; Object.keys(DEFAULTS.walls).forEach(function(k){walls[k]=DEFAULTS.walls[k];}); Object.keys(params&&params.walls||{}).forEach(function(k){walls[k]=params.walls[k];}); p.walls=walls;
  var hz={}; Object.keys(DEFAULTS.heights).forEach(function(k){hz[k]=DEFAULTS.heights[k];}); Object.keys(params&&params.heights||{}).forEach(function(k){hz[k]=params.heights[k];}); p.heights=hz;
  var bc={}; Object.keys(DEFAULTS.balcony).forEach(function(k){bc[k]=DEFAULTS.balcony[k];}); Object.keys(params&&params.balcony||{}).forEach(function(k){bc[k]=params.balcony[k];}); p.balcony=bc;
  var oc={}; Object.keys(DEFAULTS.outline).forEach(function(k){oc[k]=DEFAULTS.outline[k];}); Object.keys(params&&params.outline||{}).forEach(function(k){oc[k]=params.outline[k];}); p.outline=oc;
  if(p.library==="grammar"&&!(params&&params.outline&&params.outline.hasOwnProperty("facade"))) oc.facade=null;   // grammar mode: G1 is a search variable unless given
  var sk={}; Object.keys(DEFAULTS.skew).forEach(function(k){sk[k]=DEFAULTS.skew[k];}); Object.keys(params&&params.skew||{}).forEach(function(k){sk[k]=params.skew[k];}); p.skew=sk;
  if(REFUGE_MODES.indexOf(bc.refuge)<0) throw new Error("balcony.refuge must be one of "+REFUGE_MODES.join(", "));
  var prog={}; Object.keys(PROGRAM[p.type]).forEach(function(k){prog[k]=PROGRAM[p.type][k];});
  Object.keys(p.program||{}).forEach(function(k){prog[k]=p.program[k];});
  p.program=prog; return p;
}
function precheck(p){
  var of=OPEN_FACES[p.position];
  var canA=OPPOSITE.some(function(pr){return of.indexOf(pr[0])>=0&&of.indexOf(pr[1])>=0;});
  var canB=of.length>=2&&!(of.length===2&&isOpposite(of[0],of[1]));
  if(p.vent==="A"&&!canA) return "position "+p.position+" has no two opposite open faces: through ventilation (A) impossible";
  if(p.vent==="B"&&!canB) return "position "+p.position+" has no two perpendicular open faces: corner ventilation (B) impossible";
  return null;
}
function search(params){
  var p=normalise(params), why=precheck(p);
  if(why) return {params:p,stopped:why,candidates:[],n_tested:0,n_passed:0};
  if(p.library==="grammar") return grammarSearch(p);
  var n=p.bay_widths.length, fixed=(p.columns||[]).slice(); while(fixed.length<n) fixed.push(null);
  if(fixed.length!==n) throw new Error("columns must have one entry per bay (null = free)");
  var names=Object.keys(RECIPES).sort();
  var choices=fixed.map(function(c){return c?[c]:names;});
  var tested=0, passed=[], fails={}, idx=choices.map(function(){return 0;});
  while(true){
    var seq=idx.map(function(v,i){return choices[i][v];});
    if(programOk(seq,p.program)){
      tested++;
      var res=evaluate(seq,p);
      if(res.passed) passed.push(res);
      else Object.keys(res.checks).forEach(function(k){ if(!res.checks[k]) fails[k]=(fails[k]||0)+1; });
    }
    var i=n-1; while(i>=0){ idx[i]++; if(idx[i]<choices[i].length) break; idx[i]=0; i--; }
    if(i<0) break;
  }
  passed=stableSort(passed,function(a,b){return cmpKey(rankKey(a),rankKey(b));});
  var fr=frame(p);
  return {params:p,frame:{W:rnd(fr.W,3),depths:[rnd(fr.f,3),rnd(fr.h,3),rnd(fr.r,3)]},n_tested:tested,n_passed:passed.length,fail_counts:fails,
    candidates:passed.slice(0,parseInt(p.top||5,10)),all_passed:passed.length};
}

/* ---------------- v0.7 recipe grammar (HANDOFF step 2) — same as engine.py ---------------- */
var KL={living:"L",kitchen:"K",bed:"B",master:"M",alpha:"A",hall:"h",bath:"b",bath_en:"e",entry:"E",utility:"u",dress:"d",pantry:"p",storage:"s"};
var LK_={}; Object.keys(KL).forEach(function(k){LK_[KL[k]]=k;});
var RNAME={living:"거실",kitchen:"주방/식당",bed:"침실",master:"침실",alpha:"알파룸",hall:"복도",bath:"욕실",bath_en:"욕실",entry:"현관",utility:"다용도실",dress:"드레스룸",pantry:"팬트리",storage:"현관창고"};
var RSECOND={bed:"침실R",bath:"욕실B"};
var SPLIT={hb:0.45,hE:0.55,bu:0.5,bb:0.5,Es:0.5,Eb:0.45,Ap:0.6,KE:0.6,Be:0.6,de:0.5};
var G_F=["L","B","M"], G_H=["h","hb","hE","hd","d","K","KE"], G_R="KBAbeuEdsp", G_CAP={utility:1,pantry:1,storage:1};
var G_RULES={R3a:"주방은 거실 바로 뒤, 개방 연결 (사례 34/34, 교수님 지침 R3a)",WET:"욕실·다용도실은 H/R 줄 (사례 34/34)",
  EN:"부부욕실은 안방(또는 드레스룸)에 붙는다 (사례, 문 우선순위)",DR:"드레스룸은 안방과 부부욕실 사이 (사례 7)",ST:"현관창고는 현관 옆 (사례 8)",
  PA:"팬트리는 주방 또는 알파룸 옆 (사례 8)",AL:"알파룸은 후면 줄, 주방 옆 (사례 8; 주방 인접은 열 조합에서 검사)",
  L1:"거주실은 열린 면에 닿는다 (피난방화규칙 17조, 슬롯에서 검사)",R2:"현관은 코어 면 (교수님 지침 R2, 슬롯에서 검사)",
  D2:"침실은 현관 기준 깊이 2 이상 (사례 34/34, 열 조합에서 검사)"};
var _PARSE={};
function splitOf(a,b){
  if(SPLIT.hasOwnProperty(a+b)) return SPLIT[a+b];
  if(SPLIT.hasOwnProperty(b+a)) return r6(1.0-SPLIT[b+a]);
  var ha="KBA".indexOf(a)>=0, hb="KBA".indexOf(b)>=0;
  return (ha&&!hb)?0.6:((hb&&!ha)?0.4:0.5);
}
function parseCode(code){
  if(_PARSE.hasOwnProperty(code)) return _PARSE[code];
  var parts=[], row=0, cnt={};
  code.split("/").forEach(function(blk){
    var span=blk.charAt(blk.length-1)==="+"?2:1, lt=span===2?blk.slice(0,-1):blk;
    if(lt.length<1||lt.length>2||lt.split("").some(function(ch){return !LK_.hasOwnProperty(ch);})) throw new Error("bad column code "+code);
    var ss;
    if(lt.length===1) ss=[[0.0,1.0]]; else { var t=splitOf(lt[0],lt[1]); ss=[[0.0,t],[t,1.0]]; }
    for(var j=0;j<lt.length;j++){
      var k=LK_[lt[j]], lab;
      if(k==="kitchen") lab=RNAME[k];
      else { var n=cnt[k]||0; cnt[k]=n+1; lab=n===0?RNAME[k]:(RSECOND[k]||(RNAME[k]+String(n+1))); }
      parts.push([lab,k,row,row+span-1,ss[j][0],ss[j][1]]);
    }
    row+=span;
  });
  if(row!==3) throw new Error("bad column code "+code+" (rows "+row+")");
  _PARSE[code]=parts; return parts;
}
function partAdj(a,b){
  var A=[a[4],a[2],a[5],a[3]+1], B=[b[4],b[2],b[5],b[3]+1];
  if(Math.abs(A[2]-B[0])<EPS||Math.abs(B[2]-A[0])<EPS) return Math.min(A[3],B[3])-Math.max(A[1],B[1])>EPS;
  if(Math.abs(A[3]-B[1])<EPS||Math.abs(B[3]-A[1])<EPS) return Math.min(A[2],B[2])-Math.max(A[0],B[0])>EPS;
  return false;
}
function colRules(code){
  var P=parseCode(code), L=P.map(function(q){return KL[q[1]];}), f=code.split("/")[0];
  function by(c){return P.filter(function(q){return KL[q[1]]===c;});}
  function nb(c,others){return by(c).some(function(x){return P.some(function(y){return others.indexOf(KL[y[1]])>=0&&partAdj(x,y);});});}
  function count(c){return L.filter(function(x){return x===c;}).length;}
  if((L.indexOf("K")>=0)!==(f==="L")||(f==="L"&&code.split("/")[1].indexOf("K")<0)) return "R3a";
  var ks=by("K");
  if(ks.length===2&&!partAdj(ks[0],ks[1])) return "R3a";
  var cs="BMAbeuEdsp";
  for(var i=0;i<cs.length;i++){ var c=cs[i]; if(count(c)>("bB".indexOf(c)>=0?2:1)) return "beu".indexOf(c)>=0?"WET":(c==="E"?"R2":"L1"); }
  if(count("B")===2&&!P.some(function(q){return q[1]==="bed"&&q[2]===0;})) return "L1";
  if(P.filter(function(q){return (q[1]==="bed"||q[1]==="alpha")&&q[2]>0;}).length>1) return "L1";
  if(L.indexOf("e")>=0&&!(L.indexOf("M")>=0&&nb("e","Md"))) return "EN";
  if(L.indexOf("d")>=0&&!(nb("d","M")&&nb("d","e"))) return "DR";
  if(L.indexOf("s")>=0&&!nb("s","E")) return "ST";
  if(L.indexOf("p")>=0&&!nb("p","KA")) return "PA";
  return null;
}
function colRulesUsed(code){
  var L=parseCode(code).map(function(q){return KL[q[1]];}), has=function(c){return L.indexOf(c)>=0;}, out=["L1"];
  if(has("K")) out.push("R3a"); if(has("b")||has("e")||has("u")) out.push("WET"); if(has("E")) out.push("R2");
  if(has("e")) out.push("EN"); if(has("d")) out.push("DR"); if(has("s")) out.push("ST"); if(has("p")) out.push("PA");
  if(has("A")) out.push("AL"); if(has("B")||has("M")) out.push("D2");
  return out;
}
var _LIB=[];
function grammarLibrary(){
  if(_LIB.length) return _LIB;
  var Rs=G_R.split(""); G_R.split("").forEach(function(a){G_R.split("").forEach(function(b){Rs.push(a+b);});});
  var cand=["L/K+"]; Rs.forEach(function(R){cand.push("M+/"+R);});
  G_F.forEach(function(F){G_H.forEach(function(H){Rs.forEach(function(R){cand.push(F+"/"+H+"/"+R);});});});
  var seen={};
  cand.forEach(function(c){ if(!seen[c]&&colRules(c)===null){seen[c]=1;_LIB.push(c);} });
  _LIB.sort(); return _LIB;
}
function canonParts(P){
  return JSON.stringify(P.map(function(q){return [q[1],q[2],q[3],Math.floor(q[4]*1000+0.5+1e-7)/1000,Math.floor(q[5]*1000+0.5+1e-7)/1000];})
    .sort(function(a,b){var x=JSON.stringify(a),y=JSON.stringify(b);return x<y?-1:(x>y?1:0);}));
}
var _HCODE=null;
function handCode(name){
  if(!_HCODE){ var idx={}; grammarLibrary().forEach(function(c){idx[canonParts(parseCode(c))]=c;});
    _HCODE={}; Object.keys(RECIPES).forEach(function(n){ _HCODE[n]=idx[canonParts(RECIPES[n])]||null; }); }
  return _HCODE.hasOwnProperty(name)?_HCODE[name]:null;
}
function recipe(name){ return RECIPES.hasOwnProperty(name)?RECIPES[name]:parseCode(name); }
function codeOf(name){ return RECIPES.hasOwnProperty(name)?handCode(name):name; }

/* ---------------- v0.7 grammar search (HANDOFF steps 2, 3) ---------------- */
var G2_RANGE=[0.0,0.3,0.55,0.8,0.9], G3_RANGE=[0.0,1.2,1.4,1.6], G1_RANGE=[false,true];
var HAND_SRC={LK:["전 계열"],LK_E:["44a","45"],BXB:["44a","45"],B_BATH:["82"],B_ALPHA:["100㎡A"],B_ALPHA_P:["100A/B"],BE:["59-2","84A"],BE_2B:[],
  BR_E:["82"],BR_EB:["100㎡A"],MS:["59","59-2"],SUITE:["82","100㎡A"],SUITE_R:["84A"],BB:[],MB:[]};
function precedents(){ return (typeof PRECEDENTS!=="undefined")?PRECEDENTS.cases:[]; }
var _PROV={};
function provenance(code){
  if(_PROV.hasOwnProperty(code)) return JSON.parse(_PROV[code]);
  var plans=[];
  precedents().forEach(function(c){ (c.columns||[]).forEach(function(col){ if(col===code&&plans.indexOf(c.id)<0) plans.push(c.id); }); });
  var hand=Object.keys(RECIPES).sort().filter(function(n){return handCode(n)===code;});
  hand.forEach(function(n){ (HAND_SRC[n]||[]).forEach(function(s){ if(plans.indexOf(s)<0) plans.push(s); }); });
  var out=plans.length?{code:code,hand:hand.length?hand[0]:null,status:"observed",plans:plans,n:plans.length}
    :{code:code,hand:hand.length?hand[0]:null,status:"derived",rules:colRulesUsed(code)};
  _PROV[code]=JSON.stringify(out); return out;
}
function partFaces(part,i,n){
  var out=[], right=i>=(n-1)/2;
  if(part[2]===0) out.push("FRONT"); if(part[3]===2) out.push("REAR");
  if(part[5]>1-EPS){ if(right&&i===n-1) out.push("SIDE_R"); if(!right&&i===0) out.push("SIDE_L"); }
  if(part[4]<EPS){ if(right&&i===0) out.push("SIDE_L"); if(!right&&i===n-1) out.push("SIDE_R"); }
  return out;
}
function slotOk(code,i,n,of,core){
  var P=recipe(code), rooms={}, keys=[];
  P.forEach(function(part){ var k=part[0]+"\u0000"+part[1]; if(!rooms[k]){rooms[k]={kind:part[1],fs:[]};keys.push(k);} partFaces(part,i,n).forEach(function(f){ if(rooms[k].fs.indexOf(f)<0) rooms[k].fs.push(f); }); });
  for(var j=0;j<keys.length;j++){ var r=rooms[keys[j]];
    if(HABITABLE.indexOf(r.kind)>=0&&!r.fs.some(function(f){return of.indexOf(f)>=0;})) return false;
    if(r.kind==="entry"&&r.fs.indexOf(core)<0) return false; }
  return true;
}
var GKEYS=["living","kitchen","entry","bed_total","master","bath_total","dress","alpha","utility","pantry","storage"];
function colVec(code){ var c=recipeCounts(code), o={}; Object.keys(c).forEach(function(k){o[k]=c[k];});
  o.bed_total=(o.bed||0)+(o.master||0); o.bath_total=(o.bath||0)+(o.bath_en||0); return GKEYS.map(function(k){return o[k]||0;}); }
function progBounds(prog){
  var lo=[], hi=[];
  GKEYS.forEach(function(k){
    if(k==="living"||k==="kitchen"||k==="entry"){lo.push(1);hi.push(1);return;}
    var want=prog[{bed_total:"bed",bath_total:"bath"}[k]||k];
    if(want===null||want===undefined){lo.push(0);hi.push(G_CAP.hasOwnProperty(k)?G_CAP[k]:99);} else {lo.push(parseInt(want,10));hi.push(parseInt(want,10));}
  });
  return {lo:lo,hi:hi};
}
function grammarSequences(p,slots){
  var b=progBounds(p.program), vec={}, n=slots.length, out=[], acc=GKEYS.map(function(){return 0;}), seq=[], K=GKEYS.length;
  slots.forEach(function(s){s.forEach(function(c){ if(!vec[c]) vec[c]=colVec(c); });});
  function dfs(i){
    if(i===n){ for(var k=0;k<K;k++) if(acc[k]<b.lo[k]) return; out.push(seq.slice()); return; }
    slots[i].forEach(function(c){
      var v=vec[c], ok=true, k;
      for(k=0;k<K;k++){ acc[k]+=v[k]; if(acc[k]>b.hi[k]) ok=false; }
      if(ok){ seq.push(c); dfs(i+1); seq.pop(); }
      for(k=0;k<K;k++) acc[k]-=v[k];
    });
  }
  dfs(0); return out;
}
function quickCheck(seq,p){
  var br=buildRooms(seq,p), W=br.W, D=br.D, rooms=mergeHalls(br.rooms);
  nameRooms(rooms);
  var of=OPEN_FACES[p.position], edges=buildGraph(rooms), ids=rooms.map(function(r){return r.id;});
  var entry=rooms.filter(function(r){return r.kind==="entry";})[0], depth=bfsDepths(ids,edges,entry.id), i, r;
  if(Object.keys(depth).length<ids.length) return "V1_all_rooms_reachable";
  if(facesOf(entry,rooms,W,D).indexOf(p.core)<0) return "R2_core_hall_access";
  var lk=[];
  for(i=0;i<rooms.length;i++){ r=rooms[i];
    if(HABITABLE.indexOf(r.kind)>=0){
      var fs=facesOf(r,rooms,W,D).filter(function(f){return of.indexOf(f)>=0;});
      if(!fs.length) return r.kind==="kitchen"?"R3a_kitchen_window":"L1_daylight_1_10";
      if(r.kind==="living"||r.kind==="kitchen") fs.forEach(function(f){ if(lk.indexOf(f)<0) lk.push(f); });
    } }
  if(lk.length<2) return "R3b_ventilation";
  var md=p.bedroom_min_depth===undefined?2:p.bedroom_min_depth;
  for(i=0;i<rooms.length;i++){ r=rooms[i]; if((r.kind==="bed"||r.kind==="master")&&depth[r.id]<md) return "D2_bedroom_depth"; }
  function near(r,kinds){ return rooms.some(function(o){return kinds.indexOf(o.kind)>=0&&roomShared(r,o)>=DOOR-EPS;}); }
  for(i=0;i<rooms.length;i++){ r=rooms[i];
    if(r.kind==="alpha"&&!near(r,["kitchen"])) return "AL_alpha_by_kitchen";
    if(r.kind==="pantry"&&!near(r,["kitchen","alpha"])) return "PA_pantry_by_kitchen";
    if(r.kind==="storage"&&!near(r,["entry"])) return "ST_storage_by_entry";
    if(r.kind==="dress"&&!(near(r,["master"])&&near(r,["bath_en"]))) return "DR_dress_between"; }
  return rooms.some(function(r){return r.kind==="kitchen";})?null:"R3a_kitchen_window";
}
function outlineVariants(p){
  var o=p.outline, isN=function(v){return v===null||v===undefined;};
  var g2=isN(o.master_front)?G2_RANGE:[parseFloat(o.master_front)], g3=isN(o.core_notch)?G3_RANGE:[parseFloat(o.core_notch)], g1=isN(o.facade)?G1_RANGE:[!!o.facade], out=[];
  g1.forEach(function(c){g2.forEach(function(a){g3.forEach(function(b){out.push({master_front:a,core_notch:b,facade:c});});});});
  return out;
}
function effectiveOutline(v,seq,p){
  var mf=seq.some(function(c){return recipe(c).some(function(q){return q[1]==="master"&&q[2]===0;});})?v.master_front:0.0;
  var cn=(p.core==="REAR"&&seq.some(function(c){return recipe(c).some(function(q){return q[1]==="entry"&&q[3]===2;});}))?v.core_notch:0.0;
  return {master_front:mf,core_notch:cn,facade:v.facade};
}
function familyOf(seq){
  var liv=-1, ent=null, ms=[];
  seq.forEach(function(c,i){ recipe(c).forEach(function(q){ if(q[1]==="living"&&liv<0) liv=i; if(q[1]==="entry"&&!ent) ent=[i,q[3]]; });
    var f=c.split("/")[0]; if(f.indexOf("M")>=0) ms.push(f); });
  var tower=recipe(seq[liv]).some(function(q){return q[1]==="bed";});
  return "L"+liv+(tower?"T":"")+"/E"+ent[0]+"FHR".charAt(ent[1])+"/"+(ms.length?ms[0]:"-");
}
function diversePick(passed,top){
  var sorted=stableSort(passed,function(a,b){return cmpKey(rankKey(a),rankKey(b));}), groups={}, keys=[];
  sorted.forEach(function(r){ var g=r.family+"|"+r.outline_key; if(!groups[g]){groups[g]=[];keys.push(g);} groups[g].push(r); });
  var order=stableSort(keys,function(a,b){return cmpKey(rankKey(groups[a][0]),rankKey(groups[b][0]));}), out=[], k=0;
  while(out.length<top&&order.some(function(g){return k<groups[g].length;})){
    order.forEach(function(g){ if(k<groups[g].length&&out.length<top) out.push(groups[g][k]); });
    k++;
  }
  return out;
}
function withOutline(p,v){ var q={}; Object.keys(p).forEach(function(k){q[k]=p[k];}); q.outline=v; return q; }
function grammarSearch(p){
  var n=p.bay_widths.length, of=OPEN_FACES[p.position], fixed=(p.columns||[]).slice(); while(fixed.length<n) fixed.push(null);
  if(fixed.length!==n) throw new Error("columns must have one entry per bay (null = free)");
  var lib=grammarLibrary(), slots=[], i;
  for(i=0;i<n;i++) slots.push(fixed[i]?[codeOf(fixed[i])]:lib.filter(function(c){return slotOk(c,i,n,of,p.core);}));
  var seqs=grammarSequences(p,slots), rng=mulberry32(parseInt(p.seed===undefined?1:p.seed,10)), obs={};
  slots.forEach(function(s){ s.forEach(function(c){ if(!obs.hasOwnProperty(c)) obs[c]=provenance(c).status==="observed"?1:0; }); });
  var buckets={}, bkeys=[];
  seqs.forEach(function(s){
    var liv=0; for(var j=0;j<s.length;j++) if(s[j].charAt(0)==="L"){liv=j;break;}
    if(!buckets[liv]){buckets[liv]=[];bkeys.push(liv);}
    buckets[liv].push([-s.reduce(function(a,c){return a+obs[c];},0),rng(),s]);
  });
  bkeys.sort(function(a,b){return a-b;});
  bkeys.forEach(function(b){ buckets[b]=stableSort(buckets[b],function(x,y){return x[0]-y[0]||(x[1]<y[1]?-1:(x[1]>y[1]?1:0));}); });
  var order=[], k=0;
  while(bkeys.some(function(b){return k<buckets[b].length;})){ bkeys.forEach(function(b){ if(k<buckets[b].length) order.push(buckets[b][k][2]); }); k++; }
  var variants=outlineVariants(p), qcap=parseInt(p.quick_cap===undefined?1500:p.quick_cap,10), budget=parseInt(p.budget===undefined?40:p.budget,10);
  var nq=0, qfails={}, items=[];
  for(var jj=0;jj<order.length;jj++){
    if(nq>=qcap||items.length>=budget) break;
    var s=order[jj], rel=[];
    variants.forEach(function(v){ var e=effectiveOutline(v,s,p);
      if(!rel.some(function(x){return x.master_front===e.master_front&&x.core_notch===e.core_notch&&x.facade===e.facade;})) rel.push(e); });
    var v=rel[jj%rel.length];
    nq++;
    var why=quickCheck(s,withOutline(p,v));
    if(why){ qfails[why]=(qfails[why]||0)+1; continue; }
    items.push([s,v]);
  }
  var passed=[], fails={};
  items.forEach(function(it){
    var s=it[0], v=it[1], res=evaluate(s.slice(),withOutline(p,v));
    if(res.passed){
      res.family=familyOf(s); res.outline_used=v;
      res.outline_key="G2 "+fq(v.master_front,2)+" / G3 "+fq(v.core_notch,1)+" / G1 "+(v.facade?"on":"off");
      res.provenance=s.map(provenance);
      passed.push(res);
    } else Object.keys(res.checks).forEach(function(c){ if(!res.checks[c]) fails[c]=(fails[c]||0)+1; });
  });
  var fam={}; passed.forEach(function(r){fam[r.family]=(fam[r.family]||0)+1;});
  var fr=frame(p);
  return {params:p,frame:{W:rnd(fr.W,3),depths:[rnd(fr.f,3),rnd(fr.h,3),rnd(fr.r,3)]},library:"grammar",
    n_columns:slots.map(function(s){return s.length;}),n_static:seqs.length,n_quick:nq,quick_fail_counts:qfails,
    n_tested:items.length,n_passed:passed.length,fail_counts:fails,families:fam,candidates:diversePick(passed,parseInt(p.top||5,10))};
}
/* units per core (core-img §4.1, §4.2) */
var CLUSTER={
  2:[{slot:"A",position:"mid",core:"SIDE_R"},{slot:"B",position:"mid",core:"SIDE_L"}],
  3:[{slot:"A",position:"end_L",core:"SIDE_R"},{slot:"B",position:"end_R",core:"SIDE_L"},{slot:"C",position:"mid",core:"REAR"}],
  4:[{slot:"A",position:"corner_L",core:"SIDE_R"},{slot:"B",position:"corner_R",core:"SIDE_L"},{slot:"C",position:"corner_L",core:"SIDE_R"},{slot:"D",position:"corner_R",core:"SIDE_L"}]};
var CLUSTER_NOTE={2:"한국 홀형 사례: 코어 양옆에 두 세대 (juho-img 84A·C1)",
  3:"코어 양옆 두 세대 + 코어 뒤 한 세대 (T 접합·안쪽 모서리 코어: PHD, Sompasaari 안쪽 모서리; core-img §4.2 c)",
  4:"깊은 판상 가운데 코어, 네 모서리 세대가 두 면씩 (ZAC Clichy-Batignolles, Beckmann; core-img §4.2 b). C·D는 반대편 입면의 대칭 세대"};
function cluster(params){
  var upc=parseInt(params.units_per_core===undefined?2:params.units_per_core,10);
  if(!CLUSTER[upc]) throw new Error("units_per_core must be 2, 3 or 4");
  var out=CLUSTER[upc].map(function(sl){
    var q={}; Object.keys(params).forEach(function(k){q[k]=params[k];}); q.position=sl.position; q.core=sl.core; q.top=1;
    var res=search(q), best=res.candidates.length?res.candidates[0]:null;
    return {slot:sl.slot,position:sl.position,core:sl.core,stopped:res.stopped||null,n_tested:res.n_tested,n_passed:res.n_passed,
      columns:best?best.columns:null,area_exclusive:best?best.scores.area_exclusive:null};
  });
  return {units_per_core:upc,note:CLUSTER_NOTE[upc],slots:out,all_slots_pass:out.every(function(s){return s.n_passed>0;})};
}
/* small block angle, strategy A (core-img §4.3): the wedge goes into the balcony slab */
function spanMinusAll(spans,cuts){ cuts.slice().sort(function(a,b){return a[0]-b[0]||a[1]-b[1];}).forEach(function(c){spans=spanMinus(spans,c);}); return spans; }
function applySkew(res,p){
  var sk=p.skew||{}, deg=parseFloat(sk.deg||0)||0, face=sk.face||"FRONT";
  if(Math.abs(deg)<EPS||!res.balcony||(face!=="FRONT"&&face!=="REAR")) return;
  var t=Math.tan(deg*Math.PI/180), g=res.outline, D=res.D, lines=face==="FRONT"?g.front:g.rear;
  var uWall=lines.map(function(y){return face==="FRONT"?-y:y-D;});
  var runs=[]; res.balcony.balconies.forEach(function(B){ if(B.face===face&&B.built) B.runs.forEach(function(R){runs.push([R,B]);}); });
  var pts=[]; g.bays.forEach(function(b,i){ pts.push([b[0],uWall[i]]); pts.push([b[1],uWall[i]]); });
  function uo(B){ return (face==="FRONT"?-B.off:B.off-D)+B.depth; }
  runs.forEach(function(rb){ pts.push([rb[0].span[0],uo(rb[1])]); pts.push([rb[0].span[1],uo(rb[1])]); });
  var c=Math.max.apply(null,pts.map(function(q){return q[1]-q[0]*t;}));
  function yl(x){ return face==="FRONT"?-(c+x*t):D+c+x*t; }
  var wedges=[], added=0, counted=0, covered=[];
  runs.forEach(function(rb){
    var R=rb[0], B=rb[1], a=R.span[0], b=R.span[1], u=uo(B), wa=c+a*t-u, wb=c+b*t-u, areaW=(wa+wb)/2*(b-a), ys=face==="FRONT"?-u:D+u;
    var poly=[[a,ys],[b,ys],[b,yl(b)],[a,yl(a)]];
    var d0=B.depth+wa, d1=B.depth+wb, over=0;
    if(Math.max(d0,d1)>BALCONY_FREE){
      if(Math.min(d0,d1)>=BALCONY_FREE) over=((d0+d1)/2-BALCONY_FREE)*(b-a);
      else { var frac=(Math.max(d0,d1)-BALCONY_FREE)/Math.abs(d1-d0); over=(Math.max(d0,d1)-BALCONY_FREE)/2*frac*(b-a); }
    }
    var baseOver=Math.max(0,B.depth-BALCONY_FREE)*(b-a);
    wedges.push({span:[a,b],poly:poly.map(function(q){return [rnd(q[0],3),rnd(q[1],3)];}),area:rnd(areaW,2),depth:[rnd(wa,3),rnd(wb,3)],floor_area_counted_extra:rnd(over-baseOver,2)});
    added+=areaW; counted+=over-baseOver; covered.push([a,b]);
  });
  var openW=[];
  g.bays.forEach(function(bb,i){
    spanMinusAll([[bb[0],bb[1]]],covered).forEach(function(sp){
      var a=sp[0], b=sp[1], wa=c+a*t-uWall[i], wb=c+b*t-uWall[i];
      if(Math.max(wa,wb)>0.01){ var ys=lines[i];
        openW.push({span:[rnd(a,3),rnd(b,3)],poly:[[rnd(a,3),rnd(ys,3)],[rnd(b,3),rnd(ys,3)],[rnd(b,3),rnd(yl(b),3)],[rnd(a,3),rnd(yl(a),3)]],area:rnd((wa+wb)/2*(b-a),2)}); }
    });
  });
  var caps=res.balcony.caps||{}, soft=[], cap=(caps.area||[null,null])[1], tot=res.balcony.area_total+added;
  if(cap!==null&&cap!==undefined&&tot>cap+1e-6) soft.push("발코니 면적 "+f2(tot)+" m2 > "+f2(cap)+" m2 (쐐기 포함, 서울 심의기준 23조 ③)");
  res.skew={deg:deg,face:face,line:[0.0,rnd(yl(0.0),3),res.W,rnd(yl(res.W),3)],wedges:wedges,open_wedges:openW,balcony_area_added:rnd(added,2),
    balcony_area_total:rnd(tot,2),floor_area_counted_extra:rnd(counted,2),
    max_wedge:rnd(Math.max.apply(null,wedges.map(function(w){return Math.max(w.depth[0],w.depth[1]);}).concat([0.0])),3),soft:soft,
    note:"core-img §4.3 A: 쐐기를 발코니 슬래브가 흡수, 방은 직교 유지. 발코니가 없는 베이 앞 쐐기는 화단·외부 (면적 제외)"};
  if(res.scores) res.scores.soft_violations=res.scores.soft_violations.concat(soft);
}
/* step 1: precedent reproduction */
function patternCodes(pat,pool){
  if(pat.indexOf("?")<0&&pat.indexOf("*")<0) return [pat];
  var rx=new RegExp("^"+pat.replace(/[.+^${}()|[\]\\\/]/g,"\\$&").replace(/\?/g,"[A-Za-z]").replace(/\*/g,".+")+"$");
  return pool.filter(function(c){return rx.test(c);});
}
function precedentParams(c){
  var q={type:c.type,bay_widths:c.bay_widths,position:c.position,core:c.core,outline:JSON.parse(JSON.stringify(c.outline||{})),top:1};
  if(c.program) q.program=c.program;
  if(c.depths) q.depths=c.depths; else { q.area_target=c.area; q.fit_depth=true; }
  return q;
}
function reproduce(c,library,maxCombos){
  library=library||"grammar"; maxCombos=maxCombos||120;
  if(c.out_of_model) return {id:c.id,status:"out_of_model",why:c.out_of_model};
  var p=normalise(precedentParams(c)), lib=grammarLibrary(), hand={};
  Object.keys(RECIPES).forEach(function(n){hand[handCode(n)]=n;});
  var n=c.columns.length, of=OPEN_FACES[p.position], opts=[], missing=[], broken=[];
  c.columns.forEach(function(pat,i){
    var m;
    if(pat.indexOf("?")>=0||pat.indexOf("*")>=0){ m=patternCodes(pat,lib.filter(function(x){return slotOk(x,i,n,of,p.core);})); }
    else {
      try{ parseCode(pat); }catch(e){ missing.push(pat); opts.push([]); return; }
      var why=colRules(pat); if(why){ broken.push(pat+" ("+why+")"); opts.push([]); return; }
      m=lib.indexOf(pat)>=0?[pat]:[];
    }
    if(library==="hand") m=m.filter(function(x){return hand.hasOwnProperty(x);});
    if(!m.length) missing.push(pat);
    opts.push(m);
  });
  if(broken.length) return {id:c.id,status:"rule_mismatch",why:"문법 제약 위반: "+broken.join(", ")};
  if(missing.length) return {id:c.id,status:"no_recipe",why:"열 없음: "+missing.join(", ")};
  var best=null, idx=opts.map(function(){return 0;}), k=0;
  while(true){
    if(k>=maxCombos) break;
    var seq=idx.map(function(v,i){return opts[i][v];});
    k++;
    if(programOk(seq,p.program)){
      var res=evaluate(seq,p), bad=Object.keys(res.checks).filter(function(x){return !res.checks[x];});
      if(res.passed) return {id:c.id,status:"reproduced",columns:seq,hand:seq.map(function(x){return hand.hasOwnProperty(x)?hand[x]:null;}),exclusive:res.scores.area_exclusive};
      if(best===null||bad.length<best[1].length) best=[seq,bad];
    }
    var i=n-1; while(i>=0){ idx[i]++; if(idx[i]<opts[i].length) break; idx[i]=0; i--; }
    if(i<0) break;
  }
  if(best===null) return {id:c.id,status:"no_recipe",why:"방 개수가 프로그램과 다름"};
  return {id:c.id,status:"rule_mismatch",columns:best[0],why:"검사 탈락: "+best[1].join(", ")};
}
function reproductionTable(library){
  var rows=precedents().map(function(c){return reproduce(c,library);}), cnt={};
  rows.forEach(function(r){cnt[r.status]=(cnt[r.status]||0)+1;});
  return {library:library,counts:cnt,rows:rows};
}

/*PRECEDENTS*/var PRECEDENTS={"cases":[{"id":"44a","group":45,"type":45,"area":44.41,"conf":"H","family":"F0","classes":["G0"],"position":"mid","core":"REAR","bay_widths":[3.2,3.2],"depths":[2.95,2.4,2.45],"dims":"printed","columns":["B/hb/B","L/K/KE"],"outline":{"master_front":0,"core_notch":0,"facade":false},"notes":"침실1 · 거실 전면, 욕실은 침실2와 침실1 사이, 현관 후면 가운데"},{"id":"45","group":45,"type":45,"area":45.83,"conf":"H","family":"F0","classes":["G0"],"position":"mid","core":"REAR","bay_widths":[3.15,3.25],"depths":null,"dims":"printed","columns":["L/K/KE","B/hb/B"],"outline":{"master_front":0,"core_notch":0,"facade":false},"notes":"거실 · 침실1 전면, 반침 + 욕실은 침실2와 침실1 사이"},{"id":"45타입","group":45,"type":45,"area":45.72,"conf":"H","family":"F0","classes":["G1","G3"],"position":"mid","core":"SIDE_L","bay_widths":[3.2,3.2],"depths":null,"dims":"default","columns":["L/KE/K","B/hb/B"],"outline":{"master_front":0,"core_notch":0,"facade":false},"notes":"현관이 왼쪽 측면 가운데(측면 코어). 후면 G1과 측면 현관 홈은 엔진에 없음 (G3는 후면 코어만)"},{"id":"45a/b","group":45,"type":45,"area":45,"conf":"L","family":"F3","classes":["G0","G3","기타"],"out_of_model":"곡선 모서리, 거실·식당이 가운데 줄 (전면 방과 미닫이로 연결). 베이×존 격자로 쓸 수 없음"},{"id":"52a","group":45,"type":45,"area":52,"conf":"L","family":"F1","classes":["G0","G3"],"position":"mid","core":"REAR","bay_widths":[3.0,3.6,3.2],"depths":null,"dims":"default","program":{"bed":3,"master":1,"bath":2},"columns":["B/h/Eb","L/K+","M+/eB"],"outline":{"master_front":0,"core_notch":null,"facade":false},"notes":"45 그룹 상한 사례 (방 3, 욕실 2; mine 2026-11-11). 욕실+현관 왼쪽 후면, 안방 뒤 부부욕실, 오른쪽 후면 방"},{"id":"52b","group":45,"type":45,"area":52,"conf":"L","family":"F3","classes":["G3"],"position":"corner_L","core":"REAR","bay_widths":[3.6,3.4],"depths":null,"dims":"default","program":{"bed":3,"master":1,"bath":2},"columns":["L/B/B","M/K/*"],"outline":{"master_front":0,"core_notch":null,"facade":false},"notes":"탑상형: 거실(왼쪽 측면 발코니) · 안방 전면, 방들이 왼쪽 측면을 따라 쌓임, 조리대가 안쪽 벽 (digest §4: 주방 외벽 아님)"},{"id":"59","group":60,"type":60,"area":59.94,"conf":"H","family":"F1","classes":["G2","G3"],"position":"mid","core":"REAR","bay_widths":[2.7,3.6,3.0],"depths":null,"dims":"printed","columns":["B/h/bE","L/K+","M/hb/B"],"outline":{"master_front":0.9,"core_notch":1.6,"facade":false},"notes":"침실2 2.7 · 거실 3.6 · 침실1 3.0 (+0.9 G2), 후면 욕실1·현관, 욕실2는 침실3과 침실1 사이"},{"id":"59-2","group":60,"type":60,"area":60.0,"conf":"H","family":"F1","classes":["G2","G3"],"position":"mid","core":"SIDE_R","bay_widths":[3.4,3.6,3.0],"depths":[3.0,1.5,3.05],"dims":"printed","columns":["M+/Be","L/K+","B/hE/bu"],"outline":{"master_front":0.8,"core_notch":0,"facade":false},"notes":"측면 코어 옆 후면 모서리 잘림(G3, 약 1.9×3.5)은 엔진에 없음"},{"id":"60a","group":60,"type":60,"area":60,"conf":"L","family":"F2","classes":["G0","G3"],"position":"mid","core":"REAR","bay_widths":[2.7,2.9,3.6,3.4],"depths":null,"dims":"default","columns":["B/h/bE","B/h/?","L/K+","M+/?e"],"outline":{"master_front":0,"core_notch":null,"facade":false},"notes":"방 · 방 · 거실 · 안방, 욕실1+현관 왼쪽, 안방 옆 부부욕실. 둘째 열 후면은 판독 불가"},{"id":"60b","group":60,"type":60,"area":60,"conf":"L","family":"F3","classes":["G3"],"position":"corner_L","core":"REAR","bay_widths":[3.8,3.6],"depths":null,"dims":"default","columns":["L/B/B","M/K/*"],"outline":{"master_front":0,"core_notch":null,"facade":false},"notes":"52b와 같은 탑상형 (조리대 안쪽 벽)"},{"id":"69","group":60,"type":60,"area":53.5,"conf":"M","family":"F1","classes":["G2","G3"],"position":"mid","core":"REAR","bay_widths":[2.9,3.5,3.3],"depths":null,"dims":"printed","columns":["B/h/bE","L/K+","M/hb/B"],"outline":{"master_front":0.55,"core_notch":null,"facade":false},"notes":"폭 2.91·3.5·3.31을 5 cm로 맞춤. G2 0.53 → 0.55 (L6 5 cm). 홈 깊이는 2 m 이상 추정이라 기본값"},{"id":"78c","group":60,"type":60,"area":60,"conf":"M","family":"F1","classes":["G2","G3"],"position":"mid","core":"REAR","bay_widths":[3.5,3.7,2.9],"depths":null,"dims":"printed","columns":["M/hb/B","L/K+","B/h/Eb"],"outline":{"master_front":0.3,"core_notch":null,"facade":false},"notes":"침실 3.51(안방, +0.3 추정) · 거실 3.7 · 침실 2.91, 후면 침실·주방·현관·욕실"},{"id":"84A","group":85,"type":85,"area":84.9,"conf":"H","family":"F1","classes":["G0","G3"],"position":"mid","core":"SIDE_R","bay_widths":[3.9,4.5,3.0],"depths":[3.3,1.5,3.0],"dims":"printed","columns":["M/d/Be","L/K+","B/hE/bu"],"outline":{"master_front":0,"core_notch":0,"facade":false},"notes":"계단실 옆 현관 홈(약 1.4)은 측면 코어라 엔진에서 홈 없음"},{"id":"82","group":85,"type":85,"area":82.02,"conf":"H","family":"F2","classes":["G3","기타"],"position":"mid","core":"REAR","bay_widths":[3.6,4.2,2.7,3.0],"depths":[3.1,1.2,3.0],"dims":"printed","columns":["M+/de","L/K+","B/h/b","B/h/Es"],"outline":{"master_front":0,"core_notch":1.2,"facade":false},"notes":"82A. 전면 계단은 발코니 종류 경계(기타)라 G2로 쓰지 않음"},{"id":"85a","group":85,"type":85,"area":85,"conf":"L","family":"F2","classes":["G0","G3"],"position":"mid","core":"REAR","bay_widths":[3.6,4.2,2.7,3.0],"depths":null,"dims":"default","columns":["M+/de","L/K+","B/h/?","B/h/Eb"],"outline":{"master_front":0,"core_notch":null,"facade":false},"notes":"안방 · 거실 · 방 · 방, 안방 뒤 부부욕실, 현관+욕실1 오른쪽"},{"id":"85b/c","group":85,"type":85,"area":85,"conf":"L","family":"F3","classes":["G3"],"position":"corner_L","core":"REAR","bay_widths":[4.2,3.9],"depths":null,"dims":"default","columns":["L/B/B","M/K/*"],"outline":{"master_front":0,"core_notch":null,"facade":false},"notes":"52b와 같은 탑상형"},{"id":"97a","group":100,"type":100,"area":97,"conf":"L","family":"F2","classes":["G0","G3"],"position":"mid","core":"REAR","bay_widths":[3.6,4.2,3.0,3.0],"depths":null,"dims":"default","columns":["*","L/K+","B/h/A","B/h/Eb"],"outline":{"master_front":0,"core_notch":null,"facade":false},"notes":"85a + 주방 옆 후면 방 하나 (4번째 방을 알파룸으로 읽음). 첫 열은 판독 불가"},{"id":"88","group":85,"type":85,"area":88.93,"conf":"H","family":"F4","classes":["G1","G2","G3","기타"],"out_of_model":"5베이 선형, 현관 중정 보이드 4.58×2.90, 세대 전체를 지나는 복도 (F4)"},{"id":"77a","group":60,"type":60,"area":60,"conf":"M","family":"F4","classes":["G1","기타"],"out_of_model":"선형, 거실이 L자 모서리 발코니 뒤, 주방이 거실과 한 줄 (F4)"},{"id":"78b","group":60,"type":60,"area":60,"conf":"M","family":"F3","classes":["기타"],"out_of_model":"거실이 오른쪽 끝 측면, 주방이 가운데 (거실 바로 뒤가 아님), 전면 다용도실"},{"id":"87","group":60,"type":60,"area":67.4,"conf":"M","family":"F5","classes":["기타"],"out_of_model":"꺾인 두 날개, 주방이 쐐기 안 (사선)"},{"id":"109a","group":85,"type":85,"area":84.5,"conf":"M","family":"F4","classes":["G0","G2","G3"],"out_of_model":"주방/식당이 전면, 거실이 오른쪽 끝(측면+후면), 후면 G2 안방 블록"},{"id":"109b","group":85,"type":85,"area":84.5,"conf":"M","family":"F3","classes":["G1","G2","G3"],"out_of_model":"주방/식당이 전면 첫 베이, 거실이 서쪽 측면 발코니 쪽 (전면 줄이 아님)"},{"id":"109c","group":85,"type":85,"area":84.5,"conf":"M","family":"F5","classes":["기타"],"out_of_model":"꺾인 날개 (사선)"},{"id":"100","group":100,"type":100,"area":101.92,"conf":"H","family":"F3","classes":["G2","G1","G3"],"out_of_model":"깊은 2베이: 측면을 따라 침실 3개가 쌓여 3줄(F/H/R)을 넘음"}]};/*END PRECEDENTS*/
/* tools/shared/hall-types.json slot -> one unit plan (ENGINE_SPLIT.md step 5); same as engine.py solve_slot */
var SLOT_BAYS={45:[3.2,3.2],60:[3.4,3.6,3.0],85:[3.6,4.2,2.7,3.0],100:[3.0,3.3,4.7,3.9]}, SLOT_HALL=1.5;
function solveSlot(slot,budget){
  budget=budget===undefined?20:budget;
  var no=function(why,tried,q){return {ok:false,candidate:null,tried:tried||0,why:why,params:q||null};};
  var shape=slot.shape||"rect";
  if(shape!=="rect") return no("not supported: shape "+shape);
  var rn=slot.rear_notch; if(rn&&parseFloat(rn.depth||0)>0) return no("not supported: rear_notch (H2)");
  var t=parseInt(slot.type===undefined?60:slot.type,10); if(!SLOT_BAYS[t]) return no("type must be 45, 60, 85 or 100");
  var pos=slot.position||"mid", core=slot.entrance_face||"SIDE_R";
  if(!OPEN_FACES[pos]||CORE_FACES.indexOf(core)<0) return no("position / entrance_face not understood: "+pos+" / "+core);
  var W=parseFloat(slot.W)/1000, D=parseFloat(slot.D)/1000, base=SLOT_BAYS[t], sb=sum(base);
  var widths=base.slice(0,-1).map(function(w){return snap(W*w/sb);}); widths.push(snap(W-sum(widths)));
  var f=snap((D-SLOT_HALL)/2);
  var q={type:t,bay_widths:widths,depths:[f,SLOT_HALL,snap(D-SLOT_HALL-f)],position:pos,core:core,library:"grammar",budget:parseInt(budget,10),top:1};
  if(slot.floor_height) q.heights={floor:parseFloat(slot.floor_height)/1000};
  var res=search(q);
  if(res.stopped) return no(res.stopped,0,q);
  if(!res.candidates.length){
    var fc={}; Object.keys(res.quick_fail_counts||{}).forEach(function(k){fc[k]=res.quick_fail_counts[k];});
    Object.keys(res.fail_counts).forEach(function(k){fc[k]=(fc[k]||0)+res.fail_counts[k];});
    return no("no plan passed: "+Object.keys(fc).sort().map(function(k){return k+" "+fc[k];}).join(", "),res.n_tested,q);
  }
  return {ok:true,candidate:res.candidates[0],tried:res.n_tested,why:null,params:q};
}

var API = {
    search: search,
    evaluate: evaluate,
    normalise: normalise,
    analyse: analyse,
    explore: explore,
    freeExplore: freeExplore,
    RECIPES: RECIPES,
    solveSlot: solveSlot,
    cluster: cluster,
    reproductionTable: reproductionTable,
    grammarLibrary: grammarLibrary,
    provenance: provenance,
    quickCheck: quickCheck,
    PRECEDENTS: PRECEDENTS,
    DEFAULTS: DEFAULTS,
    PROGRAM: PROGRAM,
    OPEN_FACES: OPEN_FACES,
    CORE_FACES: CORE_FACES,
    FIRE_BOARD_H: FIRE_BOARD_H,
    area: area,
    frame: frame,
    inside: inside,
    shared: shared,
    sum: sum,
    sampleParams: sampleParams,
    VERSION: "0.7"};
if (typeof module !== "undefined" && module.exports) module.exports = API;   // node (parity_test.py)
else root.JUHO = API;                                                         // browser
})(this);
