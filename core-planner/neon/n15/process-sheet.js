/* process-sheet.js — N15 second mode: core-planner DESIGN PROCESS (Grasshopper-style input → action → output).
   Data: algo-graph.json (gates, outputs), ui-stepper-spec.json (6 steps, controls, popups, DAG), param-catalog.json (variables, ranges),
   process-example.json (example centerline + quantities from one core-planner run). voice: ai-draft. */
(function(root){
"use strict";
var STEP_OF_COMP={N_STAGE1:1,N_STAGE2:2,N_STAGE3:3,N_STAGE4:4,N_STAGE5:5,N_STAGE6:6,N_STAGE7:6};
function compStep(id){ var k=id.match(/^N_STAGE\d/); return k?STEP_OF_COMP[k[0]]:0; }
function ko(o){ return o==null?"":typeof o==="string"?o:(o.ko||o.en||""); }
function num(v){ return typeof v==="number"?v.toLocaleString("en-US"):String(v); }

function model(G,U,C,EX){
  var steps=U.stepper6.map(function(s){ return {n:s.step,node:s.nodeId,badge:s.badge,label:s.label,inp:[],crit:[],act:[],out:[],outCrit:[],from:[]}; });
  var byN={}; steps.forEach(function(s){byN[s.n]=s;});
  // example values (one core-planner run) for the parameters that the run carries
  var P=(EX&&EX.P)||{}, exv={P_RING_D:P.d, P_CORES:EX&&EX.cores, P_MAXF:P.floors, P_PUBN:P.pubN, P_PUB_CEIL:P.pubCeil};
  C.parameters.forEach(function(p){ var s=byN[p.step]; if(!s) return;
    var u=p.unit&&p.unit!=="ea"?" "+p.unit:"", has=exv[p.id]!=null;
    s.inp.push({t:ko(p.name)+" = "+(has?num(exv[p.id])+u+"  (예시)":p.default+u+"  (기본)"),
      c:(p.min!=null?"범위 "+num(p.min)+"–"+num(p.max)+u:(p.options?"선택 "+p.options.join(" / "):""))}); });
  // inputs from upstream steps (DAG)
  Object.keys(U.dagNodes).forEach(function(k){ var nd=U.dagNodes[k], s=steps.filter(function(x){return x.node===k;})[0]; if(!s) return;
    s.from=nd.parents.map(function(pn){ return steps.filter(function(x){return x.node===pn;})[0]; }).filter(Boolean); });
  steps[0].inp.unshift({t:"대지 경계 · GL · 예시 중심선 (왼쪽 그림)",c:"사이트 시드 site.json"});
  steps.forEach(function(s){ if(s.from.length) s.inp.unshift({t:"← "+s.from.map(function(f){return f.badge+" "+f.label;}).join(" · ")+" 의 출력",c:""}); });
  // user actions
  U.stepper6.forEach(function(st){ var s=byN[st.step];
    if(st.hasFirstEntryPopup){ var pp=U.popups.items.filter(function(x){return x.id===st.popupId;})[0]; if(pp) s.act.push({t:"첫 진입 팝업: "+pp.title,c:"클릭 › "+pp.primaryAction,k:1}); }
    st.coreControls.forEach(function(c){ var isA=c.type==="action"||/^\[/.test(c.label);
      s.act.push({t:(isA?"클릭 ":"조정 ")+c.label+(c.default!=null&&typeof c.default!=="object"?" = "+num(c.default):""),c:"",k:isA?1:0}); });
    (st.statusGauge&&st.statusGauge.metrics||[]).forEach(function(m){ s.crit.push(m.label+(m.minMm?" ≥ "+num(m.minMm)+" mm":m.rule?" : "+m.rule:"")); });
  });
  // outputs + criteria (algorithm graph)
  G.stages.forEach(function(st){
    var lanes={};
    st.components.forEach(function(c){ var n=compStep(c.id); lanes[c.lane]=n; var s=byN[n]; if(!s) return;
      s.out.push({t:ko(c.name)+" → "+c.outPins.map(ko).join(" · "),c:""}); });
    (st.gates||[]).forEach(function(g){ var n=lanes[g.lane]||compStep(st.components[0].id), s=byN[n]; if(!s) return;
      s.outCrit.push({t:g.title+": "+g.check1+(g.check2?" · "+g.check2:""),c:g.passText+" / "+g.failText}); });
    if(st.merge){ var n=compStep(st.components[st.components.length-1].id); byN[n].out.push({t:"⊕ "+ko(st.merge),c:"",k:1}); }
  });
  return steps;
}

function build(G,U,C,EX){
  var M_=root.MMSHEET, T=M_.T, wrap=M_.wrap, esc=M_.esc, steps=model(G,U,C,EX);
  function cellLines(items,head,f,w){ // -> [{s,size,wt,fill,dy}]
    var L=[{s:head,f:f*0.82,wt:"800",fill:"#111"}];
    items.forEach(function(it){
      wrap((it.k?"■ ":"• ")+it.t,w,f).forEach(function(s,i){ L.push({s:(i?"   ":"")+s,f:f,wt:it.k?"700":"",fill:"#111"}); });
      if(it.c) wrap(it.c,w-f,f*0.8).forEach(function(s){ L.push({s:"   "+s,f:f*0.8,fill:"#666"}); });
    });
    return L;
  }
  function lh(L){ return L.reduce(function(a,l){return a+l.f*1.38;},0); }
  return {title:"Core Planner 디자인 프로세스 · 입력 → 행동 → 출력 (예시 중심선)",render:function(W,H,M,P,ctx){
    var top=M+ctx.titleH, iw=W-2*M, ih=H-2*M-ctx.titleH, ew=iw*0.2, gx=iw*0.012, rx=M+ew+gx*6, rw=iw-ew-gx*6;
    var cw=[0.37,0.27,0.36].map(function(k){return (rw-gx*4)*k;}), pad=1.6;
    function layout(f){
      var rows=steps.map(function(s){
        var inI=s.inp.concat(s.crit.map(function(c){return {t:c,c:"",k:0};})).map(function(x){return x;}),
          a=cellLines(s.inp,"입력 · 변수 · 파라미터",f,cw[0]-2*pad), a2=s.crit.length?cellLines(s.crit.map(function(c){return {t:c,c:""};}),"정량 기준",f,cw[0]-2*pad):[],
          b=cellLines(s.act,s.badge+" "+s.label+" — 사용자 행동",f,cw[1]-2*pad),
          c=cellLines(s.out,"출력",f,cw[2]-2*pad), c2=s.outCrit.length?cellLines(s.outCrit,"판정 기준 (게이트)",f,cw[2]-2*pad):[];
        var A=a.concat(a2),B=b,Cc=c.concat(c2);
        return {s:s,cells:[A,B,Cc],h:Math.max(lh(A),lh(B),lh(Cc))+2*pad+f*0.4};
      });
      var gap=f*1.4, pages=[[]], used=0;
      rows.forEach(function(r){ if(used+r.h>ih&&pages[pages.length-1].length){ pages.push([]); used=0; } pages[pages.length-1].push(r); used+=r.h+gap; });
      var ok=pages.length<=P&&pages.every(function(pg){return pg.reduce(function(a,r){return a+r.h+gap;},-gap)<=ih;});
      return {ok:ok,pages:pages,gap:gap};
    }
    var f=Math.min(ctx.titleH*0.42,iw/60), L=layout(f);
    while(!L.ok&&f>0.8){ f*=0.96; L=layout(f); }
    var bodies=L.pages.map(function(rows,pi){
      var o=[], y=top, pos={};
      // spread rows to fill the page height
      var tot=rows.reduce(function(a,r){return a+r.h;},0), g=rows.length>1?Math.min(L.gap*3,(ih-tot)/(rows.length-1)):0;
      rows.forEach(function(r){
        var x=rx, ys=[];
        r.cells.forEach(function(lines,ci){
          var w=cw[ci], fill=ci===1?"#111":"none", ink=ci===1?"#fff":"#111";
          o.push("<rect x='"+x.toFixed(2)+"' y='"+y.toFixed(2)+"' width='"+w.toFixed(2)+"' height='"+r.h.toFixed(2)+"' fill='"+(ci===1?"#111":"#fff")+"' fill-opacity='"+(ci===1?1:0)+"' stroke='#111' stroke-width='"+(f*0.06).toFixed(3)+"'"+(ci===1?"":" stroke-dasharray='"+(ci===0?"none":"none")+"'")+"/>");
          var yy=y+pad+f*0.9;
          lines.forEach(function(l,li){ if(li&&l.wt==="800"){ yy+=f*0.35; o.push("<line x1='"+(x+pad).toFixed(2)+"' x2='"+(x+w-pad).toFixed(2)+"' y1='"+(yy-f*0.95).toFixed(2)+"' y2='"+(yy-f*0.95).toFixed(2)+"' stroke='"+(ci===1?"#fff":"#111")+"' stroke-width='"+(f*0.04).toFixed(3)+"'/>"); }
            o.push(T(l.s,x+pad,yy,l.f,"start",l.wt,ci===1?(l.fill==="#666"?"#bbb":"#fff"):l.fill)); yy+=l.f*1.38; });
          // pins
          if(ci<2){ var cy=y+r.h/2, x2=x+w, x3=x+w+gx*4/2*0+gx*2;
            o.push("<line x1='"+x2.toFixed(2)+"' y1='"+cy.toFixed(2)+"' x2='"+(x2+gx*2).toFixed(2)+"' y2='"+cy.toFixed(2)+"' stroke='#111' stroke-width='"+(f*0.12).toFixed(3)+"'/>");
            o.push("<circle cx='"+x2.toFixed(2)+"' cy='"+cy.toFixed(2)+"' r='"+(f*0.28).toFixed(2)+"' fill='#fff' stroke='#111' stroke-width='"+(f*0.08).toFixed(3)+"'/><circle cx='"+(x2+gx*2).toFixed(2)+"' cy='"+cy.toFixed(2)+"' r='"+(f*0.28).toFixed(2)+"' fill='#111'/>"); }
          x+=w+gx*2;
        });
        pos[r.s.n]={y:y,h:r.h};
        y+=r.h+g;
      });
      // DAG wires: output pin of a parent row → input pin of a child row (Grasshopper wires), on this page only
      // DAG wires in the left gutter: parent row → child input pin (Grasshopper-style), lane per parent
      rows.forEach(function(r){ r.s.from.forEach(function(p){ var a=pos[p.n], b=pos[r.s.n], lane=gx*(1+(p.n-1)%4*1.1);
        var y2=b.y+b.h*0.5, xg=rx-lane;
        if(!a){ o.push(T("← "+p.badge+" 앞 장",rx-gx*0.4,b.y+f*0.9,f*0.7,"end","","#666")); return; }
        var y1=a.y+a.h*0.5, r0=Math.min(gx*0.8,(y2-y1)/3);
        o.push("<path d='M"+rx.toFixed(2)+","+(y1).toFixed(2)+" C"+(xg).toFixed(2)+","+y1.toFixed(2)+" "+xg.toFixed(2)+","+y1.toFixed(2)+" "+xg.toFixed(2)+","+(y1+r0).toFixed(2)+" L"+xg.toFixed(2)+","+(y2-r0).toFixed(2)+" C"+xg.toFixed(2)+","+y2.toFixed(2)+" "+xg.toFixed(2)+","+y2.toFixed(2)+" "+rx.toFixed(2)+","+y2.toFixed(2)+"' fill='none' stroke='#111' stroke-opacity='0.55' stroke-width='"+(f*0.1).toFixed(3)+"'/>");
        o.push(T(p.badge,xg,y1-f*0.25,f*0.62,"middle","700","#444"));
        o.push("<circle cx='"+rx.toFixed(2)+"' cy='"+y2.toFixed(2)+"' r='"+(f*0.28).toFixed(2)+"' fill='#fff' stroke='#111' stroke-width='"+(f*0.08).toFixed(3)+"'/>");
      }); });
      if(pi===0) o.push(examplePanel(M,top,ew,ih,f));
      return o.join("");
    });
    return {pages:bodies.map(function(b){return "<g font-family=\""+M_.FONT.replace(/"/g,"'")+"\">"+b+"</g>";}),f:f,
      info:steps.length+"단계 · "+bodies.length+"장 · 글자 <b>"+(f/ctx.PT).toFixed(1)+" pt</b>"};
  }};

  function examplePanel(x,y,w,h,f){
    var o=[], T=M_.T;
    o.push(T("예시 입력",x,y+f*1.1,f*1.1,"start","800"));
    o.push(T("core-planner 계산 1회의 값 (ai-draft)",x,y+f*2.3,f*0.72,"start","","#666"));
    if(!EX){ o.push(T("process-example.json 없음 — 자료 없음",x,y+f*4,f*0.8,"start","","#666")); return o.join(""); }
    var pts=EX.site.concat(EX.outer), x0=1e18,y0=1e18,x1=-1e18,y1=-1e18; pts.forEach(function(p){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);});
    var bh=w*0.85, by=y+f*3.2, k=Math.min(w/(x1-x0),bh/(y1-y0)), ox=x+(w-(x1-x0)*k)/2, oy=by+(bh-(y1-y0)*k)/2;
    var X=function(p){return (ox+(p[0]-x0)*k).toFixed(2)+","+(oy+(y1-p[1])*k).toFixed(2);};
    var pl=function(a,attr){return "<path d='M"+a.map(X).join("L")+"Z' "+attr+"/>";};
    o.push(pl(EX.site,"fill='none' stroke='#999' stroke-width='"+(f*0.06).toFixed(3)+"' stroke-dasharray='"+(f*0.3).toFixed(2)+" "+(f*0.2).toFixed(2)+"'"));
    o.push("<path d='M"+EX.outer.map(X).join("L")+"Z M"+EX.inner.map(X).join("L")+"Z' fill='#111' fill-opacity='0.12' fill-rule='evenodd' stroke='#111' stroke-width='"+(f*0.06).toFixed(3)+"'/>");
    o.push(pl(EX.centerline,"fill='none' stroke='#111' stroke-width='"+(f*0.22).toFixed(3)+"'"));
    EX.centerline.forEach(function(p,i){ var q=X(p).split(","); o.push("<circle cx='"+q[0]+"' cy='"+q[1]+"' r='"+(f*0.35).toFixed(2)+"' fill='#fff' stroke='#111' stroke-width='"+(f*0.1).toFixed(3)+"'/>"+T("c"+i,+q[0]+f*0.5,+q[1]-f*0.4,f*0.7,"start","700")); });
    var sb=10000*k, sy=by+bh+f*0.8; o.push("<line x1='"+x+"' x2='"+(x+sb).toFixed(2)+"' y1='"+sy.toFixed(2)+"' y2='"+sy.toFixed(2)+"' stroke='#111' stroke-width='"+(f*0.15).toFixed(3)+"'/>"+T("10 m",x+sb+f*0.4,sy+f*0.3,f*0.7));
    o.push(T("— 중심선  ▒ 링 (d 오프셋)  ┄ 대지",x,sy+f*1.6,f*0.7,"start","","#444"));
    var P=EX.P, L=[["링 폭 d",num(P.d)+" mm"],["층수",P.floors+"F · "+EX.levels[0]+"–"+EX.levels[EX.levels.length-1]],["코어",EX.cores+"개 ("+P.coreMode+")"],["공공층",P.pubN+"개층 · 천장 "+num(P.pubCeil)],
      ["층고",num(P.floorH)+" · 1F "+num(P.floorH1)+" · 2F "+num(P.floorH2)],["모듈",num(P.module)+" mm"],["후퇴",num(P.setback)+" mm"]];
    var yy=sy+f*3.2;
    L.forEach(function(r){ o.push(T(r[0],x,yy,f*0.82,"start","","#666")+T(r[1],x+w,yy,f*0.82,"end","700")); o.push("<line x1='"+x+"' x2='"+(x+w)+"' y1='"+(yy+f*0.45).toFixed(2)+"' y2='"+(yy+f*0.45).toFixed(2)+"' stroke='#ccc' stroke-width='"+(f*0.04).toFixed(3)+"'/>"); yy+=f*1.45; });
    yy+=f*0.6; M_.wrap("중심선 꼭짓점 c0–c"+(EX.centerline.length-1)+" 과 이 값들이 ① 단계의 입력이다. 아래 단계는 앞 단계 출력을 받는다.",w,f*0.72).forEach(function(s){ o.push(T(s,x,yy,f*0.72,"start","","#444")); yy+=f*1.1; });
    return o.join("");
  }
}
root.N15PROC={build:build,model:model};
})(window);
