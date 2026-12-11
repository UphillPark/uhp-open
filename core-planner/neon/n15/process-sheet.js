/* process-sheet.js — N15 "디자인 프로세스 순서도": core-planner stage 0–7 as a flowchart in the N15 style,
   with parallel lanes that split and merge, and side-branch inputs at every stage:
   클릭·입력 (user actions, popups), 변수 (parameters, example value · range), 근거 (reference · theory · law), 명령어 (command + icon).
   Data: algo-graph.json · ui-stepper-spec.json · param-catalog.json · ref-rules-matrix.json · toolbar-cmds.json · toolbar-icons.js (TB_ICO_EXT)
   · process-example.json (example centerline + values of one run). voice: ai-draft. */
(function(root){
"use strict";
var STEP={N_STAGE1:1,N_STAGE2:2,N_STAGE3:3,N_STAGE4:4,N_STAGE5:5,N_STAGE6:6,N_STAGE7:6};
function compStep(id){ var k=(id||"").match(/^N_STAGE\d/); return k?STEP[k[0]]:0; }
function ko(o){ return o==null?"":typeof o==="string"?o:(o.ko||o.en||""); }
function num(v){ return typeof v==="number"?v.toLocaleString("en-US"):String(v); }
var GLYPH={   // small 16×16 stroke glyphs in the core-planner TB_ICO style, for the non-command tags
  click:"M4 2 L4 13 L7 10 L9 14 L11 13 L9 9 L13 9 Z",
  param:"M2 5 L14 5 M2 11 L14 11 M5 3 L5 7 M10 9 L10 13",
  law:"M4 2 L12 2 L12 14 L4 14 Z M6 5 L10 5 M6 8 L10 8 M6 11 L9 11",
  ref:"M2 3 L7 4 L7 14 L2 13 Z M14 3 L9 4 L9 14 L14 13 Z",
  theory:"M8 2 L14 8 L8 14 L2 8 Z M8 6 L8 10",
  input:"M2 8 L10 8 M7 5 L10 8 L7 11 M12 3 L14 3 L14 13 L12 13"
};

function build(D,opt){
  var G=D.G,U=D.U,C=D.C,R=D.R,TB=D.TB,EX=D.EX,ICO={};
  Object.keys(GLYPH).forEach(function(k){ICO[k]=GLYPH[k];});
  if(D.ICO) Object.keys(D.ICO).forEach(function(k){ICO["c_"+k]=D.ICO[k];});
  var P=(EX&&EX.P)||{}, exv={P_RING_D:P.d,P_CORES:EX&&EX.cores,P_MAXF:P.floors,P_PUBN:P.pubN,P_PUB_CEIL:P.pubCeil};
  var stepper={}; (U?U.stepper6:[]).forEach(function(s){stepper[s.step]=s;});
  var MAXL=opt.compact?2:4;

  function params(filter){ if(!opt.par||!C) return null; var L=C.parameters.filter(filter).slice(0,MAXL).map(function(p){
      var u=p.unit&&p.unit!=="ea"?" "+p.unit:"", has=exv[p.id]!=null;
      return "· "+ko(p.name)+" = "+(has?num(exv[p.id])+u+" (예시)":p.default+u)+(p.min!=null?"  ["+num(p.min)+"–"+num(p.max)+"]":""); });
    if(!L.length) return null;
    var items=C.parameters.filter(filter).slice(0,MAXL).map(function(p){ var u=p.unit&&p.unit!=="ea"?" "+p.unit:"", has=exv[p.id]!=null, v=has?exv[p.id]:p.default, nv=typeof v==="number"?v:parseFloat(String(v).replace(/,/g,""));
      var t=(p.min!=null&&isFinite(nv))?(nv-p.min)/(p.max-p.min):null; return {n:ko(p.name)+(p.min!=null?"  ["+num(p.min)+"–"+num(p.max)+"]":""),v:(isFinite(nv)&&p.min!=null?num(nv):String(v))+u+(has?" · 예시":""),t:t}; });
    return {tag:"변수 · 파라미터",icon:"param",text:L.join("\n"),kind:"param",items:items,pin:"P"}; }
  function refs(nodeId){ if(!opt.ref||!R) return []; return R.entries.filter(function(e){return (e.n15Nodes||[]).indexOf(nodeId)>=0;}).slice(0,opt.compact?1:2).map(function(e){
      var kind=e.kind==="LAW"?"법규":e.kind==="THEORY"?"이론":"레퍼런스", f0=(e.formulas||[])[0];
      return {tag:kind+" · "+e.id,icon:e.kind==="LAW"?"law":e.kind==="THEORY"?"theory":"ref",text:ko(e.name)+(f0&&!opt.compact?"\n기준: "+(f0.length>70?f0.slice(0,68)+"…":f0):""),
        kind:"ref",type:e.kind==="LAW"?"law":e.kind==="THEORY"?"theory":"ref",pin:e.kind==="LAW"?"L":e.kind==="THEORY"?"T":"R"}; }); }
  function cmds(step){ if(!opt.cmd||!TB) return []; return TB.commands.filter(function(c){return c.group==="step_context"&&c.recommendedSteps.indexOf(step)>=0&&c.cmd!=="example";})
      .map(function(c){return {tag:"명령 "+c.shortcut,icon:ICO["c_"+c.cmd]?"c_"+c.cmd:"click",text:c.labelKo,solid:true,pin:"C"};}); }
  function clicks(step,laneOnly){ if(!opt.clk) return null; var st=stepper[step]; if(!st) return null;
    var L=st.coreControls.filter(function(c){return !laneOnly||c.type==="action"||/^\[/.test(c.label)||c.default!=null;}).slice(0,MAXL+1).map(function(c){
      var a=c.type==="action"||/^\[/.test(c.label); return (a?"▶ 클릭 ":"· ")+c.label+(c.default!=null&&typeof c.default!=="object"?" = "+num(c.default):""); });
    return L.length?{pin:"U",tag:(laneOnly?"클릭 "+st.badge:"클릭 · 입력 ("+st.badge+" 인스펙터)"),icon:"click",text:L.join("\n")}:null; }
  function popup(step){ var st=stepper[step]; if(!st||!st.hasFirstEntryPopup||!U) return null; var pp=U.popups.items.filter(function(x){return x.id===st.popupId;})[0];
    return pp?{pin:"Q",tag:"첫 진입 팝업",icon:"click",text:pp.title+"\n▶ "+pp.primaryAction,solid:true}:null; }
  function sidesFor(comp){ var n=compStep(comp.id), out=[];
    var pr=params(function(p){return p.n15Node===comp.id;}); if(pr) out.push(pr);
    refs(comp.id).forEach(function(r){out.push(r);});
    return out; }
  function keep(a){ return a.filter(Boolean); }
  function numberPins(a){ var cnt={},seen={}; a.forEach(function(x){cnt[x.pin]=(cnt[x.pin]||0)+1;}); a.forEach(function(x){ if(cnt[x.pin]>1){ seen[x.pin]=(seen[x.pin]||0)+1; x.pin=x.pin+seen[x.pin]; } }); return a; }

  var steps=[];
  /* ---- STAGE 0: site + centerline (the first input) ---- */
  steps.push(["h","STAGE 0 · 대지 · 중심선 입력"]);
  var exTxt=EX?"예시 중심선 c0–c"+(EX.centerline.length-1)+": "+EX.centerline.map(function(p){return "("+(p[0]/1000).toFixed(1)+", "+(p[1]/1000).toFixed(1)+")";}).join(" ")+" m":"";
  steps.push(["x","대지 · GL · 변별 용도 시드 (site.json)",keep([
    opt.clk?{pin:"U",tag:"클릭 · 입력",icon:"input",text:"pl 로 중심선을 그려 닫거나 example 로 예시 중심선 생성\n"+exTxt}:null,
    params(function(p){return p.id==="P_EDGE_USE";})
  ]).concat(cmds(0).length?[]:[]).concat(opt.cmd&&TB?TB.commands.filter(function(c){return ["pl","example","m"].indexOf(c.cmd)>=0;}).map(function(c){return {pin:"C",tag:"명령 "+c.shortcut,icon:"c_"+c.cmd,text:c.labelKo+(c.disabledReason?"\n조건: "+c.disabledReason:""),solid:true};}):[]),"c_pl",true]);

  /* ---- algorithm stages with parallel lanes ---- */
  (G?G.stages:[]).forEach(function(st){
    var title=st.hash.replace(/^#+\s*/,"").replace("STAGE 0–1","STAGE 1")+" · "+ko(st.title);
    steps.push(["h",title]);
    var s0=compStep(st.components[0].id), lanesSteps=st.components.map(function(c){return compStep(c.id);});
    var uniq=lanesSteps.filter(function(v,i,a){return a.indexOf(v)===i;});
    // user entry into the stage: popups + inspector clicks + stage commands (one per UI step touched)
    var entry=[]; uniq.forEach(function(n){ var pp=popup(n); if(pp) entry.push(pp); });
    if(uniq.length===1){ var ck=clicks(uniq[0]); if(ck) entry.push(ck); }
    if(st.id!=="ST345") cmds(uniq[0]).forEach(function(c){entry.push(c);});
    steps.push(["x",ko(st.upstreamLabel),numberPins(entry),"input"]);
    // parallel lanes
    var lanes=st.components.map(function(c){
      var n=compStep(c.id), sd=sidesFor(c);
      if(uniq.length>1){ var ck=clicks(n,true); if(ck) sd.unshift(ck); if(st.id==="ST345") cmds(n).forEach(function(x){sd.push(x);}); }
      var t=(uniq.length>1?(stepper[n]?stepper[n].badge+" ":""):"")+ko(c.name)+(opt.out?"\n→ "+c.outPins.map(ko).join(" · "):"");
      var outs=c.outPins.map(function(o){ var e=(o.en||"").replace(/[^A-Za-z0-9_ ]/g," ").trim().split(/\s+/).filter(Boolean); return e.length>1?e.map(function(w){return w[0].toUpperCase();}).join("").slice(0,3):(e[0]||"O").slice(0,3); });
      return {t:opt.gh?(uniq.length>1&&stepper[n]?stepper[n].badge+" ":"")+ko(c.name)+"\n→ "+c.outPins.map(ko).join(" · "):t,sides:numberPins(sd),icon:null,outs:outs};
    });
    if(lanes.length===1) steps.push(["x",lanes[0].t,lanes[0].sides]); else steps.push(["par",lanes]);
    (st.gates||[]).forEach(function(g){ steps.push(["d",g.title+"\n"+g.check1+(g.check2?"\n"+g.check2:""),"FAIL",String(g.failText||"").replace(/^FAIL\s*→\s*/,"")]); });
    if(st.merge) steps.push([st.merge.isTerminal?"s":"p","⊕ "+ko(st.merge)]);
  });
  if(opt.gh) steps.forEach(function(st){ if(st[0]==="x"&&st[2]) numberPins(st[2]); });
  return {title:opt.gh?"N15 · Core Planner 디자인 프로세스 순서도 · GH 스타일 (Stage 0–7)":"N15 · Core Planner 디자인 프로세스 순서도 (Stage 0–7)",steps:steps,icons:ICO,gh:!!opt.gh};
}
root.N15PROC={build:build};
})(window);
