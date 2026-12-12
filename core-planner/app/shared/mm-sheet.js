/* mm-sheet.js — shared "fit to W × H mm" sheet engine (juho-unit-plan algorithm-diagram style).
   Monochrome, transparent background, SVG units = mm, live re-layout of flowcharts and tables.
   One page (default) or several pages with a selectable output range.

   MMSHEET.mount({
     title, sub, note,                     // left panel text
     controls: "<label>..</label>",        // extra controls (any input/select inside re-renders)
     sheets: [{key, label, kind:"chart"|"table", get: () => data}],
     onReady(api)                          // optional
   })
   chart data: {title, steps:[step], example?: fn(ctx) -> svg string (drawn in a left column on page 1)}
     step = ["s"|"p"|"d"|"h", text, branchLabel?, branchText?]  or  ["par", [text, text, ...]]
   table data: {title, cols:[[label, frac]], rows:[[cell,...] | {h:"group header"}]}
   custom data: {title, render(W,H,M,P,ctx) -> {pages:[svgBody], f: smallest font mm, info, titles?}}
   cfg.onRender(cur, stageEl, {W,H,M,k}) — optional, called after each render (k = screen px per mm). Lets a page add editing on top.
*/
var MMSHEET_F=function (root) {
"use strict";
var FONT = "Pretendard, Noto Sans KR, Apple SD Gothic Neo, Malgun Gothic, Helvetica, Arial, sans-serif";
var PT = 25.4 / 72;
var PRESETS = [["A5 가로",210,148],["A5 세로",148,210],["A4 가로",297,210],["A4 세로",210,297],["A3 가로",420,297],["A3 세로",297,420],["A2 가로",594,420],["A1 가로",841,594],["정사각 200",200,200]];
var CSS = ':root{--ink:#111;--mid:#777;--line:#d4d4d4;--bg:#fafafa}*{box-sizing:border-box}' +
 'body{margin:0;font:13px/1.45 Pretendard,"Noto Sans KR",system-ui,sans-serif;color:var(--ink);background:var(--bg);display:grid;grid-template-columns:280px 1fr;height:100vh}' +
 'aside{border-right:1px solid var(--ink);padding:18px;overflow:auto;background:#fff}h1{font-size:15px;margin:0 0 4px;letter-spacing:-.01em}.sub{color:var(--mid);font-size:11px;margin-bottom:16px}' +
 'aside label{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--mid);margin:14px 0 5px}' +
 'aside label.chk{display:flex;gap:6px;align-items:center;text-transform:none;letter-spacing:0;font-size:12px;color:var(--ink)}aside label.chk input{width:auto}' +
 'select,input{width:100%;font:inherit;padding:6px 8px;border:1px solid var(--ink);background:#fff;border-radius:0}.row{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
 '.presets{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}button{font:inherit;font-size:11px;border:1px solid var(--ink);background:#fff;padding:5px 8px;cursor:pointer;border-radius:0}' +
 'button:hover{background:var(--ink);color:#fff}.dl{width:100%;margin-top:10px;padding:10px;font-size:13px;background:var(--ink);color:#fff}.dl:hover{background:#fff;color:var(--ink)}.dl.alt{background:#fff;color:var(--ink)}.dl.alt:hover{background:var(--ink);color:#fff}' +
 '.multi{border:1px solid var(--line);padding:4px 10px 10px;margin-top:14px}.multi[data-off] .mbody{opacity:.35;pointer-events:none}' +
 '.stat{margin-top:14px;font:11px/1.6 ui-monospace,Menlo,monospace;border-top:1px solid var(--line);padding-top:10px}.warn{background:repeating-linear-gradient(45deg,#fff 0 4px,#eee 4px 8px);padding:2px 4px}' +
 'main{overflow:auto;padding:28px;display:flex;flex-direction:column;align-items:center;gap:22px;background-image:linear-gradient(45deg,#eee 25%,transparent 25%),linear-gradient(-45deg,#eee 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#eee 75%),linear-gradient(-45deg,transparent 75%,#eee 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0}' +
 '.pg{outline:1px dashed #999;position:relative}.pg svg{display:block}.pg .pn{position:absolute;left:-26px;top:0;font:11px ui-monospace,monospace;color:#666}.pg.out{opacity:.35}' +
 '.note{font-size:11px;color:var(--mid);margin-top:16px;line-height:1.5}#mm-print{display:none}' +
 '@media print{body{display:block;background:none}aside,main{display:none!important}#mm-print{display:block}#mm-print .pp{page-break-after:always;overflow:hidden}#mm-print .pp:last-child{page-break-after:auto}#mm-print svg{display:block;width:100%;height:100%}}';

function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
function f2(v){return v.toFixed(2);}

/* ---------- text ---------- */
function charW(ch){var c=ch.charCodeAt(0);if(c>=0x1100&&(c<0x2000||c>=0x2E80))return 1.0;if(" .,:;·|ijl!'()[]".indexOf(ch)>=0)return .32;if(/[A-ZMW]/.test(ch))return .66;return .56;}
function wrap(text,maxW,fs){
  var words=String(text).split(/(\s+)/),lines=[],cur="",cw=0;
  function wid(s){var w=0;for(var i=0;i<s.length;i++)w+=charW(s[i]);return w*fs;}
  words.forEach(function(w){
    if(!w) return; var ww=wid(w);
    if(cw+ww<=maxW||!cur.trim()){ if(ww>maxW&&!/\s/.test(w)){ for(var i=0;i<w.length;i++){var c=charW(w[i])*fs;if(cw+c>maxW&&cur){lines.push(cur);cur="";cw=0;}cur+=w[i];cw+=c;} } else {cur+=w;cw+=ww;} }
    else { lines.push(cur.replace(/\s+$/,"")); cur="";cw=0; if(/\s/.test(w)) return;
      if(ww<=maxW){cur=w;cw=ww;} else { for(var j=0;j<w.length;j++){var c2=charW(w[j])*fs;if(cw+c2>maxW&&cur){lines.push(cur);cur="";cw=0;}cur+=w[j];cw+=c2;} } }
  });
  if(cur.trim()) lines.push(cur.replace(/\s+$/,""));
  return lines.length?lines:[""];
}
function wrapML(text,maxW,fs){var out=[];String(text).split("\n").forEach(function(p){out=out.concat(wrap(p,maxW,fs));});return out;}
function T(s,x,y,size,anchor,wt,fill){return "<text x='"+f2(x)+"' y='"+f2(y)+"' font-size='"+size.toFixed(3)+"' text-anchor='"+(anchor||"start")+"'"+(wt?" font-weight='"+wt+"'":"")+(fill?" fill='"+fill+"'":"")+">"+esc(s)+"</text>";}

/* ---------- frame ---------- */
function titleH(W,H){return Math.max(6,Math.min(W,H)*0.045);}
function frame(title,W,H,M,pageTag){
  var th=titleH(W,H),fs=th*0.55,sw=th*0.03;
  return "<g font-family='"+FONT+"' fill='#111'>"+T(title,M,M+fs,fs,"start","600")+
    T((pageTag?pageTag+" · ":"")+"ai-draft",W-M,M+fs,fs*0.5,"end","","#666")+
    "<line x1='"+M+"' x2='"+(W-M)+"' y1='"+f2(M+th*0.8)+"' y2='"+f2(M+th*0.8)+"' stroke='#111' stroke-width='"+sw.toFixed(3)+"'/></g>";
}

/* ---------- flowchart ---------- */
function measure(c,cw,f){
  var hasD=c.steps.some(function(s){return s[0]==="d";}), hasX=c.steps.some(function(s){return s[0]==="x";}), mw=hasX?cw*0.52:hasD?cw*0.6:cw, bw=cw*0.3, pad=f*0.7, lh=1.28, sdw=cw-mw-f*1.8;
  var GH=!!c.gh, PS=f*1.7;   // gh: pin strip width
  function side(list,w){ return (list||[]).map(function(sd){
    if(GH&&sd.kind==="param"){ return {sd:sd,L:[],h:f*0.78*lh+pad*0.9+sd.items.length*f*2.0}; }
    var L=wrapML(sd.text||"",w-2*pad*0.7-f*0.2,f*0.78); return {sd:sd,L:L,h:(L.length+1)*f*0.78*lh+pad*1.1+(GH&&sd.kind==="ref"?f*0.3:0)}; }); }
  function hier(text,w,fs){ var a=String(text).split("\n"), TL=wrapML(a[0],w,fs), BL=a.length>1?wrapML(a.slice(1).join("\n"),w,fs*0.78):[];
    return {TL:TL,BL:BL,h:TL.length*fs*lh+(BL.length?fs*0.25+BL.length*fs*0.78*lh:0)}; }
  function sideH(S){ return S.reduce(function(a,x){return a+x.h+f*0.45;},0); }
  var nodes=c.steps.map(function(s){
    var k=s[0];
    if(k==="par"){var n=s[1].length,g=f*0.6,iw=(cw-g*(n-1))/n,ind=f*0.9;
      var lanes=s[1].map(function(t){ var o=typeof t==="string"?{t:t}:t, S=side(o.sides,iw-ind-f*0.5);
        if(GH){ var Hh=hier(o.t,iw-2*pad-2*PS,f*0.9), np=Math.max((o.ins||[]).length,(o.outs||[]).length); return {L:Hh.TL,H:Hh,S:S,mh:Math.max(Hh.h+2*pad,np*f*1.25+2*pad),o:o}; }
        var L=wrapML(o.t,iw-2*pad,f*0.9); return {L:L,S:S,mh:L.length*f*0.9*lh+2*pad,o:o}; });
      lanes.forEach(function(l){ l.h=l.mh+(l.S.length?f*0.6+sideH(l.S):0); });
      var subs=lanes.map(function(l){return l.L;});
      var h=Math.max.apply(null,lanes.map(function(l){return l.h;}));return {s:s,subs:subs,lanes:lanes,ind:ind,iw:iw,g:g,h:h+f*1.6};}
    if(k==="x"){ var S=side(s[2],sdw);
      if(GH){ var Hx=hier(s[1],mw-2*pad-(s[3]?f*1.3:0)-PS,f), mhx=Math.max(Hx.h+2*pad,S.length*f*1.25+2*pad); return {s:s,L:Hx.TL,H:Hx,S:S,mh:mhx,h:Math.max(mhx,sideH(S)-f*0.45),w:mw,fs:f}; }
      var L=wrapML(s[1],mw-2*pad-(s[3]?f*1.3:0),f), mh=L.length*f*lh+2*pad; return {s:s,L:L,S:S,mh:mh,h:Math.max(mh,sideH(S)-f*0.45),w:mw,fs:f}; }
    var w=(k==="h")?cw:mw, fs=k==="h"?f*1.0:f;
    var L=wrapML(s[1],w-2*pad-(k==="d"?f*1.2:0),fs), h=L.length*fs*lh+2*pad, B=null;
    if(k==="d"&&s[3]){B=wrapML(s[3],bw-2*pad,f*0.85);h=Math.max(h,B.length*f*0.85*lh+2*pad);}
    return {s:s,L:L,B:B,h:h,w:w,fs:fs};
  });
  return {nodes:nodes,mw:mw,bw:bw,pad:pad,lh:lh,sdw:sdw,gh:GH,PS:PS};
}
/* slots = [{page, idx}] columns in reading order; returns packing or null */
function packSlots(nodes,nslots,ih,minGap,slots){
  function pack(T){var cols=[[]],hh=0;for(var i=0;i<nodes.length;i++){var add=nodes[i].h+(cols[cols.length-1].length?minGap:0);
    if(hh+add>T+1e-9&&cols[cols.length-1].length){cols.push([]);hh=0;add=nodes[i].h;}cols[cols.length-1].push(i);hh+=add;}return cols;}
  if(nodes.some(function(x){return x.h>ih;})) return null;
  var need=pack(ih).length; if(need>nslots) return null;
  if(slots){ var lastPage=slots[need-1].page; nslots=slots.filter(function(x){return x.page<=lastPage;}).length; }  // use only the pages needed, balanced
  var lo=0,hi=ih;for(var it=0;it<40;it++){var m=(lo+hi)/2;if(pack(m).length<=nslots)hi=m;else lo=m;}
  return pack(hi);
}
function chartPlan(c,W,H,M,P){
  var th=titleH(W,H),iw=W-2*M,ih0=H-2*M-th,cap=th*0.55,best=null,ex=!!c.example,exFrac=W>=H?0.34:0.42;
  for(var n=1;n<=8;n++){
    var fit=function(f){
      var ih=ih0-f*3.8,g=f*3.2,exW=ex?iw*exFrac:0,cw1=ex?(iw-exW-g-g*(n-1))/n:(iw-g*(n-1))/n; if(cw1<f*4) return null;
      var m=Math.max(1,Math.floor((iw+g)/(cw1+g)));            // columns on pages without the example
      var meas=measure(c,cw1,f), slots=[]; for(var p=0;p<P;p++){var k=(p===0?n:m);for(var j=0;j<k;j++)slots.push({page:p,j:j,of:k});}
      var cols=packSlots(meas.nodes,slots.length,ih,f*1.9,slots); if(!cols) return null;
      return {f:f,ih:ih,g:g,cw:cw1,exW:exW,meas:meas,cols:cols,slots:slots,n:n,m:m};
    };
    var lo=0.3,hi=cap;for(var it=0;it<28;it++){var f=(lo+hi)/2;if(fit(f))lo=f;else hi=f;}
    var lay=fit(lo); if(!lay) continue;
    lay.score=Math.abs(lay.cw-f*22);
    if(!best||lo>best.f+1e-3||(Math.abs(lo-best.f)<=1e-3&&lay.score<best.score)) best=lay;   // same font: prefer readable column width (~22 em)
  }
  return best;
}
function chartPages(c,W,H,M,P,ctx){
  var L=chartPlan(c,W,H,M,P); if(!L) return {pages:[],info:"맞출 수 없음"};
  var f=L.f,sw=Math.max(0.15,f*0.06),th=titleH(W,H),y0=M+th+f*2.0,iw=W-2*M,meas=L.meas,pos=[];
  var usedPages=0;
  L.cols.forEach(function(col,ci){
    var sl=L.slots[ci],x;
    if(sl.page===0&&c.example) x=M+L.exW+L.g+sl.j*(L.cw+L.g);
    else { var span=sl.of*L.cw+(sl.of-1)*L.g, off=(iw-span)/2; x=M+off+sl.j*(L.cw+L.g); }
    var hs=col.reduce(function(a,i){return a+meas.nodes[i].h;},0),gap=col.length>1?Math.min((L.ih-hs)/(col.length-1),f*7):0,y=y0;
    col.forEach(function(i){pos[i]={x:x,y:y,col:ci,page:sl.page};y+=meas.nodes[i].h+gap;});
    usedPages=Math.max(usedPages,sl.page+1);
  });
  var bodies=[];for(var p=0;p<usedPages;p++)bodies.push("");
  var mk="<defs><marker id='ah' viewBox='0 0 10 10' refX='9' refY='5' markerWidth='"+(f*0.55/sw).toFixed(2)+"' markerHeight='"+(f*0.55/sw).toFixed(2)+"' orient='auto-start-reverse'><path d='M0,0 L10,5 L0,10 z' fill='#111'/></marker></defs>";
  function line(x1,y1,x2,y2,dash,arrow){return "<path d='M"+f2(x1)+","+f2(y1)+" L"+f2(x2)+","+f2(y2)+"' fill='none' stroke='#111' stroke-width='"+sw.toFixed(3)+"'"+(dash?" stroke-dasharray='"+(f*0.4).toFixed(2)+" "+(f*0.3).toFixed(2)+"'":"")+(arrow?" marker-end='url(#ah)'":"")+"/>";}
  function txt(lines,cx,y,fs,anchor,weight,fill){var s="";lines.forEach(function(t,k){s+=T(t,cx,y+fs*(0.88+k*meas.lh),fs,anchor,weight,fill);});return s;}
  function badge(x,y,label){var r=f*0.75,w=0;for(var i=0;i<label.length;i++)w+=charW(label[i])*f*0.72;w=Math.max(2*r,w+f*0.9);
    return "<rect x='"+f2(x-w/2)+"' y='"+f2(y-r)+"' width='"+f2(w)+"' height='"+f2(2*r)+"' rx='"+f2(r)+"' fill='#fff' stroke='#111' stroke-width='"+sw.toFixed(3)+"'/>"+T(label,x,y+f*0.27,f*0.72,"middle","700");}
  var ICONS=c.icons||{};
  function icon(name,x,y,s){ var d=ICONS[name]; if(!d) return ""; return "<g transform='translate("+f2(x)+","+f2(y)+") scale("+(s/16).toFixed(4)+")'><path d='"+d+"' fill='none' stroke='#111' stroke-width='"+(sw*1.3*16/s).toFixed(3)+"' stroke-linecap='round' stroke-linejoin='round'/></g>"; }
  var PANEL={ref:["#F3EBC0","레퍼런스"],theory:["#D8E7F3","이론"],law:["#F3D9D5","법규"]};
  function pinNub(x,y,letter,side){ var r=f*0.32; return "<circle cx='"+f2(x)+"' cy='"+f2(y)+"' r='"+f2(r)+"' fill='#fff' stroke='#111' stroke-width='"+(sw*0.8).toFixed(3)+"'/>"+(letter?T(letter,x+(side<0?-r*1.6:r*1.6),y+f*0.24,f*0.62,side<0?"end":"start","700","#111"):""); }
  function ghTxt(Hh,x,y,fs,anchor,dark){ var o="",yy=y; Hh.TL.forEach(function(t){ o+=T(t,x,yy+fs*0.88,fs,anchor,"700",dark?"#fff":"#111"); yy+=fs*meas.lh; });
    if(Hh.BL.length){ yy+=fs*0.25; Hh.BL.forEach(function(t){ o+=T(t,x,yy+fs*0.78*0.88,fs*0.78,anchor,"",dark?"#ccc":"#555"); yy+=fs*0.78*meas.lh; }); } return o; }
  function ghSide(it,x,y,w,fs){ var sd=it.sd,hh=it.h,o="",ty=y+meas.pad*0.5;
    if(sd.kind==="param"){
      o+="<rect x='"+f2(x)+"' y='"+f2(y)+"' width='"+f2(w)+"' height='"+f2(hh)+"' rx='"+f2(f*0.3)+"' fill='#fff' stroke='#111' stroke-width='"+(sw*0.8).toFixed(3)+"'/>";
      o+=T(sd.tag||"",x+meas.pad*0.6,ty+fs*0.7,fs*0.72,"start","800");
      var ry=ty+fs*1.25;
      function fit(t,ww,sz){ var a="",wd=0; for(var i=0;i<t.length;i++){ wd+=charW(t[i])*sz; if(wd>ww){ return a.slice(0,-1)+"…"; } a+=t[i]; } return a; }
      sd.items.forEach(function(itm){ var lx=x+meas.pad*0.6, tw=w-meas.pad*1.2, th2=fs*0.95;
        o+=T(fit(itm.n,tw,fs*0.66),lx,ry+fs*0.62,fs*0.66,"start","","#333");
        var by=ry+fs*0.85;
        if(itm.t!=null){ o+="<rect x='"+f2(lx)+"' y='"+f2(by)+"' width='"+f2(tw)+"' height='"+f2(th2)+"' rx='"+f2(th2/2)+"' fill='#eee' stroke='#111' stroke-width='"+(sw*0.5).toFixed(3)+"'/>";
          var kx=lx+th2/2+(tw-th2)*Math.max(0,Math.min(1,itm.t));
          o+="<line x1='"+f2(lx+th2/2)+"' x2='"+f2(lx+tw-th2/2)+"' y1='"+f2(by+th2/2)+"' y2='"+f2(by+th2/2)+"' stroke='#999' stroke-width='"+(sw*0.5).toFixed(3)+"'/>";
          o+="<rect x='"+f2(kx-fs*0.28)+"' y='"+f2(by-fs*0.08)+"' width='"+f2(fs*0.56)+"' height='"+f2(th2+fs*0.16)+"' rx='"+f2(fs*0.12)+"' fill='#111'/>";
          o+=T(itm.v,kx+(itm.t>0.6?-fs*0.45:fs*0.45),by+th2*0.74,fs*0.6,itm.t>0.6?"end":"start","700","#111"); }
        else { o+="<rect x='"+f2(lx)+"' y='"+f2(by)+"' width='"+f2(tw)+"' height='"+f2(th2)+"' fill='#fff' stroke='#111' stroke-width='"+(sw*0.5).toFixed(3)+"'/>"+T(fit(itm.v,tw-fs*1.2,fs*0.6),lx+fs*0.3,by+th2*0.74,fs*0.6,"start","700")+T("▾",lx+tw-fs*0.3,by+th2*0.74,fs*0.6,"end"); }
        ry+=fs*2.0; });
      return o; }
    var pc=PANEL[sd.kind==="ref"?sd.type:""];
    if(pc){ o+="<rect x='"+f2(x)+"' y='"+f2(y)+"' width='"+f2(w)+"' height='"+f2(hh)+"' fill='"+pc[0]+"' stroke='#111' stroke-width='"+(sw*0.6).toFixed(3)+"'/>"+
        "<rect x='"+f2(x)+"' y='"+f2(y)+"' width='"+f2(w)+"' height='"+f2(fs*1.15)+"' fill='#111' fill-opacity='0.08'/>"+T(sd.tag||"",x+meas.pad*0.6,y+fs*0.85,fs*0.72,"start","800");
      it.L.forEach(function(t,k){ o+=T(t,x+meas.pad*0.6,y+fs*1.15+meas.pad*0.4+fs*0.6+k*fs*0.78*meas.lh,fs*0.78,"start",k===0?"600":"","#222"); }); return o; }
    return null; }
  function sideBox(S,x,y,w,fs){ var o="",yy=y,cy=[];
    S.forEach(function(it){ var sd=it.sd, hh=it.h;
      if(meas.gh){ var gs=ghSide(it,x,yy,w,fs); if(gs!==null){ o+=gs; cy.push(yy+hh/2); yy+=hh+f*0.45; return; } }
      o+="<rect x='"+f2(x)+"' y='"+f2(yy)+"' width='"+f2(w)+"' height='"+f2(hh)+"' fill='#fff' stroke='#111' stroke-width='"+(sw*0.8).toFixed(3)+"'"+(sd.solid?"":" stroke-dasharray='"+(f*0.35).toFixed(2)+" "+(f*0.22).toFixed(2)+"'")+"/>";
      var ix=x+meas.pad*0.6, ty=yy+meas.pad*0.55, isz=fs*0.95;
      o+=icon(sd.icon,ix,ty,isz)+T(sd.tag||"",ix+(ICONS[sd.icon]?isz+fs*0.35:0),ty+fs*0.8,fs*0.78,"start","800");
      it.L.forEach(function(t,k){ o+=T(t,x+meas.pad*0.6+f*0.2,ty+fs*0.8+(k+1)*fs*0.78*meas.lh,fs*0.78,"start","","#222"); });
      cy.push(yy+hh/2); yy+=hh+f*0.45; });
    return {s:o,cy:cy}; }
  meas.nodes.forEach(function(nd,i){
    var p=pos[i],k=nd.s[0],x=p.x,y=p.y,h=nd.h,g="";
    var w=k==="par"||k==="h"?L.cw:meas.mw,cx=x+w/2;
    if(k==="par"){
      var top=y+f*0.8,bot=y+h-f*0.8,mid=x+L.cw/2;
      g+=line(x+nd.iw/2,top,x+L.cw-nd.iw/2,top)+line(x+nd.iw/2,bot,x+L.cw-nd.iw/2,bot)+line(mid,y,mid,top);
      nd.lanes.forEach(function(ln,j){var sx=x+j*(nd.iw+nd.g),bh=ln.S.length?ln.mh:h-f*1.6;
        if(meas.gh){ var PSl=meas.PS, ins=ln.S.map(function(it){return it.sd.pin||"";}), outs=ln.o.outs||[];
          g+="<rect x='"+f2(sx)+"' y='"+f2(top)+"' width='"+f2(nd.iw)+"' height='"+f2(ln.mh)+"' rx='"+f2(f*0.35)+"' fill='#fff' stroke='#111' stroke-width='"+(sw*1.3).toFixed(3)+"'/>";
          g+="<rect x='"+f2(sx)+"' y='"+f2(top)+"' width='"+f2(PSl)+"' height='"+f2(ln.mh)+"' fill='#111' fill-opacity='0.06'/><rect x='"+f2(sx+nd.iw-PSl)+"' y='"+f2(top)+"' width='"+f2(PSl)+"' height='"+f2(ln.mh)+"' fill='#111' fill-opacity='0.06'/>";
          g+=ghTxt(ln.H,sx+nd.iw/2,top+meas.pad,f*0.9,"middle");
          var pinY=function(n,i){return top+ln.mh*(i+0.5)/Math.max(1,n);};
          outs.forEach(function(o2,i){ var py=pinY(outs.length,i); g+=T(o2,sx+nd.iw-PSl/2,py+f*0.22,f*0.6,"middle","700")+"<circle cx='"+f2(sx+nd.iw)+"' cy='"+f2(py)+"' r='"+f2(f*0.22)+"' fill='#111'/>"; });
          if(ln.S.length){ var sbg=sideBox(ln.S,sx+nd.ind,top+ln.mh+f*0.6,nd.iw-nd.ind-f*0.5,f), bxg=sx+nd.ind*0.5;
            g+=sbg.s;
            sbg.cy.forEach(function(cyy,i){ var py=pinY(ln.S.length,i);
              g+="<path d='M"+f2(sx+nd.ind)+","+f2(cyy)+" C"+f2(bxg)+","+f2(cyy)+" "+f2(sx-f*0.9)+","+f2(py+(cyy-py)*0.6)+" "+f2(sx-f*0.25)+","+f2(py)+"' fill='none' stroke='#111' stroke-opacity='0.7' stroke-width='"+(sw*0.8).toFixed(3)+"'/>"+
                "<circle cx='"+f2(sx)+"' cy='"+f2(py)+"' r='"+f2(f*0.22)+"' fill='#fff' stroke='#111' stroke-width='"+(sw*0.7).toFixed(3)+"'/>"+T(ins[i],sx+PSl/2,py+f*0.22,f*0.6,"middle","700")+
                "<circle cx='"+f2(sx+nd.ind)+"' cy='"+f2(cyy)+"' r='"+f2(f*0.18)+"' fill='#111'/>"; });
            g+=line(sx+nd.iw,top+ln.mh,sx+nd.iw,bot); } else g+=line(sx+nd.iw*0.5,top+ln.mh,sx+nd.iw*0.5,bot);
          return; }
        g+="<rect x='"+f2(sx)+"' y='"+f2(top)+"' width='"+f2(nd.iw)+"' height='"+f2(bh)+"' fill='"+(ln.o.dark?"#111":"none")+"' stroke='#111' stroke-width='"+sw.toFixed(3)+"'/>"+icon(ln.o.icon,sx+f*0.3,top+f*0.3,f*1.1)+txt(ln.L,sx+nd.iw/2,top+meas.pad,f*0.9,"middle",ln.o.dark?"700":"",ln.o.dark?"#fff":"");
        if(ln.S.length){ var sb=sideBox(ln.S,sx+nd.ind,top+ln.mh+f*0.6,nd.iw-nd.ind-f*0.5,f), bx=sx+nd.ind*0.45;
          g+=line(sx+nd.iw*0.5,top+ln.mh,sx+nd.iw*0.5,top+ln.mh+f*0.001)+sb.s;
          g+="<path d='M"+f2(bx)+","+f2(sb.cy[sb.cy.length-1])+" V"+f2(top+ln.mh)+"' fill='none' stroke='#111' stroke-width='"+(sw*0.8).toFixed(3)+"' stroke-dasharray='"+(f*0.35).toFixed(2)+" "+(f*0.22).toFixed(2)+"' marker-end='url(#ah)'/>";
          sb.cy.forEach(function(cyy){ g+=line(sx+nd.ind,cyy,bx,cyy,true); });
          g+=line(sx+nd.iw,top+ln.mh,sx+nd.iw,bot); }});
      g+=T("∥ 병렬",x,y+f*0.6,f*0.6,"start","600","#555");
      cx=mid;
    } else if(k==="x"){
      var my=y;
      if(meas.gh){ var PSx=meas.PS, dk=!!nd.s[4];
        g+="<rect x='"+f2(x)+"' y='"+f2(my)+"' width='"+f2(w)+"' height='"+f2(nd.mh)+"' rx='"+f2(f*0.35)+"' fill='"+(dk?"#111":"#fff")+"' stroke='#111' stroke-width='"+(sw*1.3).toFixed(3)+"'/>";
        if(nd.S.length) g+="<rect x='"+f2(x+w-PSx)+"' y='"+f2(my)+"' width='"+f2(PSx)+"' height='"+f2(nd.mh)+"' fill='"+(dk?"#fff":"#111")+"' fill-opacity='"+(dk?0.15:0.06)+"'/>";
        g+=icon(nd.s[3],x+f*0.35,my+f*0.35,f*1.1)+ghTxt(nd.H,x+meas.pad+(nd.s[3]?f*1.4:0),my+meas.pad,f,"start",dk);
        if(nd.S.length){ var sxg=x+w+f*1.8, sbx=sideBox(nd.S,sxg,y,meas.sdw,f);
          g+=sbx.s;
          sbx.cy.forEach(function(cyy,i){ var py=my+nd.mh*(i+0.5)/nd.S.length, pin=nd.S[i].sd.pin||"";
            g+="<path d='M"+f2(sxg)+","+f2(cyy)+" C"+f2(sxg-f*1.0)+","+f2(cyy)+" "+f2(x+w+f*0.8)+","+f2(py)+" "+f2(x+w)+","+f2(py)+"' fill='none' stroke='#111' stroke-opacity='0.7' stroke-width='"+(sw*0.8).toFixed(3)+"'/>"+
              "<circle cx='"+f2(x+w)+"' cy='"+f2(py)+"' r='"+f2(f*0.22)+"' fill='#fff' stroke='#111' stroke-width='"+(sw*0.7).toFixed(3)+"'/>"+T(pin,x+w-PSx/2,py+f*0.22,f*0.6,"middle","700",dk?"#fff":"#111")+
              "<circle cx='"+f2(sxg)+"' cy='"+f2(cyy)+"' r='"+f2(f*0.18)+"' fill='#111'/>"; }); }
        g+="<circle cx='"+f2(cx)+"' cy='"+f2(my+nd.mh)+"' r='"+f2(f*0.22)+"' fill='#111'/>";
        y=my; h=nd.mh; p={x:p.x,y:my,col:p.col,page:p.page,yb:my+nd.mh};
      } else {
      g+="<rect x='"+f2(x)+"' y='"+f2(my)+"' width='"+f2(w)+"' height='"+f2(nd.mh)+"' rx='"+f2(nd.s[4]?Math.min(nd.mh/2,f*1.3):0)+"' fill='"+(nd.s[4]?"#111":"none")+"' stroke='#111' stroke-width='"+sw.toFixed(3)+"'/>"+icon(nd.s[3],x+f*0.35,my+f*0.35,f*1.1)+txt(nd.L,cx+(nd.s[3]?f*0.65:0),my+meas.pad,f,"middle",nd.s[4]?"600":"",nd.s[4]?"#fff":"");
      if(nd.S.length){ var sx2=x+w+f*1.8, sb2=sideBox(nd.S,sx2,y,meas.sdw,f), bx2=x+w+f*0.9, a0=Math.min(sb2.cy[0],my+nd.mh/2), a1=Math.max(sb2.cy[sb2.cy.length-1],my+nd.mh/2);
        g+=sb2.s+"<path d='M"+f2(bx2)+","+f2(a0)+" V"+f2(a1)+"' fill='none' stroke='#111' stroke-width='"+(sw*0.8).toFixed(3)+"' stroke-dasharray='"+(f*0.35).toFixed(2)+" "+(f*0.22).toFixed(2)+"'/>";
        sb2.cy.forEach(function(cyy){ g+=line(sx2,cyy,bx2,cyy,true); });
        g+=line(bx2,my+nd.mh/2,x+w,my+nd.mh/2,false,true); }
      y=my; h=nd.mh; p={x:p.x,y:my,col:p.col,page:p.page,yb:my+nd.mh};
      }
    } else if(k==="d"){var e=f*0.9;g+="<path d='M"+f2(x+e)+","+f2(y)+" H"+f2(x+w-e)+" L"+f2(x+w)+","+f2(y+h/2)+" L"+f2(x+w-e)+","+f2(y+h)+" H"+f2(x+e)+" L"+f2(x)+","+f2(y+h/2)+" Z' fill='none' stroke='#111' stroke-width='"+(sw*1.6).toFixed(3)+"'/>"+txt(nd.L,cx,y+(h-nd.L.length*nd.fs*meas.lh)/2,nd.fs,"middle","600");}
    else if(k==="h"){g+="<rect x='"+f2(x)+"' y='"+f2(y)+"' width='"+f2(w)+"' height='"+f2(h)+"' fill='#111'/>"+txt(nd.L,x+meas.pad,y+(h-nd.L.length*nd.fs*meas.lh)/2,nd.fs,"start","700","#fff");}
    else {g+="<rect x='"+f2(x)+"' y='"+f2(y)+"' width='"+f2(w)+"' height='"+f2(h)+"' rx='"+f2(k==="s"?Math.min(h/2,f*1.3):0)+"' fill='"+(k==="s"?"#111":"none")+"' stroke='#111' stroke-width='"+sw.toFixed(3)+"'/>"+txt(nd.L,cx,y+(h-nd.L.length*nd.fs*meas.lh)/2,nd.fs,"middle",k==="s"?"600":"",k==="s"?"#fff":"");}
    if(nd.B){var bx=x+L.cw-meas.bw,bh=nd.B.length*f*0.85*meas.lh+2*meas.pad,by=y+(h-bh)/2;
      g+="<rect x='"+f2(bx)+"' y='"+f2(by)+"' width='"+f2(meas.bw)+"' height='"+f2(bh)+"' fill='none' stroke='#111' stroke-width='"+sw.toFixed(3)+"' stroke-dasharray='"+(f*0.4).toFixed(2)+" "+(f*0.3).toFixed(2)+"'/>"+txt(nd.B,bx+meas.bw/2,by+meas.pad,f*0.85,"middle");
      g+=line(x+w,y+h/2,bx,y+h/2,true,true)+T(nd.s[2]||"",bx,by-f*0.35,f*0.7,"start","600");}
    if(i<meas.nodes.length-1){var q=pos[i+1],nw=(meas.nodes[i+1].s[0]==="par"||meas.nodes[i+1].s[0]==="h")?L.cw:meas.mw,ncx=q.x+nw/2;
      if(k==="d") g+=T("예",cx+f*0.4,y+h+f*0.75,f*0.7,"start","600");
      if(q.col===p.col) g+=line(cx,y+h,cx,q.y,false,true);
      else if(q.page===p.page){var yb=y+h+f*1.1,gx=x+L.cw+L.g/2,ty=q.y-f*0.9;
        g+="<path d='M"+f2(cx)+","+f2(y+h)+" V"+f2(yb)+" H"+f2(gx)+" V"+f2(ty)+" H"+f2(ncx)+" V"+f2(q.y)+"' fill='none' stroke='#111' stroke-width='"+(sw*1.6).toFixed(3)+"' marker-end='url(#ah)'/>"+badge(gx,(yb+ty)/2,String(q.col-L.slots.findIndex(function(s){return s.page===q.page;})+1));}
      else { var yb2=y+h+f*1.1,ex=W-M+Math.min(M*0.6,f*1.2);
        g+="<path d='M"+f2(cx)+","+f2(y+h)+" V"+f2(yb2)+" H"+f2(W-M)+"' fill='none' stroke='#111' stroke-width='"+(sw*1.6).toFixed(3)+"' marker-end='url(#ah)'/>"+badge(W-M-f*2.2,yb2-f*1.1,(q.page+1)+"장 →");
        bodies[q.page]+="<path d='M"+f2(M+f*3.6)+","+f2(q.y-f*0.9)+" H"+f2(ncx)+" V"+f2(q.y)+"' fill='none' stroke='#111' stroke-width='"+(sw*1.6).toFixed(3)+"' marker-end='url(#ah)'/>"+badge(M+f*1.9,q.y-f*0.9,"← "+(p.page+1)+"장");}
    }
    bodies[p.page]+=g;
  });
  if(c.example&&bodies.length) bodies[0]+=c.example({x:M,y:y0,w:L.exW,h:L.ih,f:f,sw:sw,T:T,esc:esc});
  var pages=bodies.map(function(b,pi){return "<g font-family='"+FONT+"' fill='#111' stroke-linejoin='round'>"+mk+b+"</g>";});
  var colsUsed=L.cols.length;
  return {pages:pages,f:f,info:colsUsed+"열"+(usedPages>1?" / "+usedPages+"장":"")+" · 노드 글자 <b>"+(f/PT).toFixed(1)+" pt</b> ("+f.toFixed(2)+" mm) · 제목 "+(titleH(W,H)*0.55/PT).toFixed(1)+" pt"};
}

/* ---------- table ---------- */
function layoutRows(t,W,fs,pad){
  var lh=1.3,out=[];
  out.head={cells:t.cols.map(function(c,i){return wrap(c[0],c[1]*W-2*pad,fs*0.85);})};
  out.head.h=Math.max.apply(null,out.head.cells.map(function(c){return c.length;}))*fs*0.85*lh+2*pad;
  t.rows.forEach(function(r){
    if(r&&r.h!==undefined){var L=wrap(r.h,W-2*pad,fs);out.push({group:L,h:L.length*fs*lh+2*pad+fs*0.4});return;}
    var cells=r.map(function(v,i){return wrapML(v,t.cols[i][1]*W-2*pad,fs);});
    out.push({cells:cells,h:Math.max.apply(null,cells.map(function(c){return c.length;}))*fs*lh+2*pad});
  });
  return out;
}
function packRows(rows,ih,P){
  var pages=[[]],hh=rows.head.h;
  for(var i=0;i<rows.length;i++){
    if(rows[i].h+rows.head.h>ih) return null;
    var last=(i+1<rows.length&&rows[i].group)?rows[i+1].h:0;   // keep a group header with its first row
    if(hh+rows[i].h+last>ih&&pages[pages.length-1].length){pages.push([]);hh=rows.head.h;}
    pages[pages.length-1].push(i);hh+=rows[i].h;
  }
  return pages.length<=P?pages:null;
}
function tablePages(t,W,H,M,P,maxpt){
  var th=titleH(W,H),iw=W-2*M,ih=H-2*M-th,lo=0.5,hi=Math.min(Math.min(iw,ih)/4,maxpt*PT);
  for(var it=0;it<40;it++){var f=(lo+hi)/2,r=layoutRows(t,iw,f,f*0.55);if(packRows(r,ih,P))lo=f;else hi=f;}
  var fs=lo,pad=fs*0.55,rows=layoutRows(t,iw,fs,pad),pk=packRows(rows,ih,P)||[rows.map(function(_,i){return i;})],sw=Math.max(0.1,fs*0.05),hts=[];
  var pages=pk.map(function(idx){
    var g="<g font-family='"+FONT+"' font-size='"+fs.toFixed(3)+"' fill='#111'>",y=M+th;
    function hl(y,w){return "<line x1='"+M+"' x2='"+(W-M)+"' y1='"+f2(y)+"' y2='"+f2(y)+"' stroke='#111' stroke-width='"+w.toFixed(3)+"'/>";}
    g+=hl(y,sw*2); var x=M;
    rows.head.cells.forEach(function(L,ci){L.forEach(function(s,li){g+=T(s,x+pad,y+pad+fs*0.85*(0.85+li*1.3),fs*0.85,"start","600","#555");});x+=t.cols[ci][1]*iw;});
    y+=rows.head.h; g+=hl(y,sw*2);
    idx.forEach(function(ri,k){var r=rows[ri];
      if(r.group){g+="<rect x='"+M+"' y='"+f2(y+fs*0.2)+"' width='"+f2(iw)+"' height='"+f2(r.h-fs*0.4)+"' fill='#111'/>";r.group.forEach(function(s,li){g+=T(s,M+pad,y+fs*0.2+pad+fs*(0.85+li*1.3),fs,"start","700","#fff");});}
      else{var x=M;r.cells.forEach(function(L,ci){L.forEach(function(s,li){g+=T(s,x+pad,y+pad+fs*(0.85+li*1.3),fs,"start",ci===0?"600":"");});x+=t.cols[ci][1]*iw;});}
      y+=r.h; g+=hl(y,k===idx.length-1?sw*2:sw*0.6);
    });
    hts.push(y-M-th);
    return g+"</g>";
  });
  var pt=fs/PT;
  return {pages:pages,f:fs,info:"표 글자 <b>"+pt.toFixed(1)+" pt</b> ("+fs.toFixed(2)+" mm) · 행 "+t.rows.length+(pages.length>1?" / "+pages.length+"장":"")+"<br>표 높이 "+Math.max.apply(null,hts).toFixed(1)+" / "+ih.toFixed(1)+" mm"};
}

/* ---------- png (same mm size, chosen dpi, transparent, pHYs = dpi) ---------- */
var CRC=(function(){var t=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(b){var c=0xFFFFFFFF;for(var i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function withPhys(buf,dpi){
  var src=new Uint8Array(buf),ppm=Math.round(dpi/0.0254),ch=new Uint8Array(21),dv=new DataView(ch.buffer);
  dv.setUint32(0,9);ch.set([112,72,89,115],4);dv.setUint32(8,ppm);dv.setUint32(12,ppm);ch[16]=1;dv.setUint32(17,crc32(ch.subarray(4,17)));
  var out=new Uint8Array(src.length+21);out.set(src.subarray(0,33),0);out.set(ch,33);out.set(src.subarray(33),54);return out;   // after IHDR
}
function toPNG(svg,pw,ph,dpi){
  return new Promise(function(res,rej){
    var img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));
    img.onload=function(){
      try{
        var c=document.createElement("canvas");c.width=pw;c.height=ph;var g=c.getContext("2d");
        if(!g) throw new Error("캔버스를 만들 수 없음 ("+pw+" × "+ph+")");
        g.drawImage(img,0,0,pw,ph);URL.revokeObjectURL(url);
        c.toBlob(function(b){ if(!b) return rej(new Error("이미지가 너무 큼 ("+pw+" × "+ph+")"));
          b.arrayBuffer().then(function(ab){res(new Blob([withPhys(ab,dpi)],{type:"image/png"}));}); },"image/png");
      }catch(e){rej(e);}
    };
    img.onerror=function(){rej(new Error("SVG를 그림으로 읽지 못함"));};
    img.src=url;
  });
}

/* ---------- pdf (raster pages, white paper, exact mm page size) ---------- */
function toJPEG(svg,pw,ph){
  return new Promise(function(res,rej){
    var img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));
    img.onload=function(){ try{ var c=document.createElement("canvas");c.width=pw;c.height=ph;var g=c.getContext("2d");if(!g)throw new Error("캔버스를 만들 수 없음");
      g.fillStyle="#fff";g.fillRect(0,0,pw,ph);g.drawImage(img,0,0,pw,ph);URL.revokeObjectURL(url);
      c.toBlob(function(b){if(!b)return rej(new Error("이미지가 너무 큼"));b.arrayBuffer().then(function(ab){res(new Uint8Array(ab));});},"image/jpeg",0.92);}catch(e){rej(e);} };
    img.onerror=function(){rej(new Error("SVG를 그림으로 읽지 못함"));};img.src=url;
  });
}
function makePDF(imgs,Wmm,Hmm){
  var pw=Wmm/25.4*72, ph=Hmm/25.4*72, parts=[], offs=[], len=0, enc=new TextEncoder();
  function put(x){var b=typeof x==="string"?enc.encode(x):x;parts.push(b);len+=b.length;}
  function obj(n,body){offs[n]=len;put(n+" 0 obj\n");body();put("\nendobj\n");}
  put("%PDF-1.4\n%\xE2\xE3\n");
  var n=imgs.length, kids=[]; for(var i=0;i<n;i++) kids.push((3+i*3)+" 0 R");
  obj(1,function(){put("<< /Type /Catalog /Pages 2 0 R >>");});
  obj(2,function(){put("<< /Type /Pages /Count "+n+" /Kids ["+kids.join(" ")+"] >>");});
  imgs.forEach(function(im,i){
    var pg=3+i*3, xo=pg+1, ct=pg+2, cs="q "+pw.toFixed(3)+" 0 0 "+ph.toFixed(3)+" 0 0 cm /Im0 Do Q";
    obj(pg,function(){put("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pw.toFixed(3)+" "+ph.toFixed(3)+"] /Resources << /XObject << /Im0 "+xo+" 0 R >> >> /Contents "+ct+" 0 R >>");});
    obj(xo,function(){put("<< /Type /XObject /Subtype /Image /Width "+im.w+" /Height "+im.h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+im.bytes.length+" >>\nstream\n");put(im.bytes);put("\nendstream");});
    obj(ct,function(){put("<< /Length "+cs.length+" >>\nstream\n"+cs+"\nendstream");});
  });
  var total=3+n*3, xref=len, x="xref\n0 "+total+"\n0000000000 65535 f \n";
  for(var k=1;k<total;k++) x+=String(offs[k]).padStart(10,"0")+" 00000 n \n";
  put(x+"trailer\n<< /Size "+total+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF");
  return new Blob(parts,{type:"application/pdf"});
}

/* ---------- ui ---------- */
function mount(cfg){
  var st=document.createElement("style");st.textContent=CSS;document.head.appendChild(st);
  document.body.innerHTML='<aside><h1>'+esc(cfg.title)+'</h1><div class="sub">'+esc(cfg.sub||"")+'</div>'+
    '<label>도면</label><select id="mm-sheet"></select>'+(cfg.controls||"")+
    '<label>출력 크기 (mm)</label><div class="row"><input id="mm-w" type="number" min="30" step="1" value="420"><input id="mm-h" type="number" min="30" step="1" value="297"></div><div class="presets" id="mm-presets"></div>'+
    '<label>여백 (mm)</label><input id="mm-m" type="number" min="0" step="1" value="10">'+
    '<label>최소 글자 크기 (pt) — 경고 기준</label><input id="mm-minpt" type="number" min="3" step="0.5" value="6">'+
    '<label>최대 글자 크기 (pt) — 표</label><input id="mm-maxpt" type="number" min="4" step="0.5" value="11">'+
    '<div class="multi" id="mm-multi" data-off><label class="chk"><input type="checkbox" id="mm-on"> 여러 장으로 나누기 (선택)</label><div class="mbody">'+
    '<label>장 수 (최대)</label><input id="mm-pages" type="number" min="1" max="20" step="1" value="2">'+
    '<label>출력 범위 (장)</label><div class="row"><input id="mm-from" type="number" min="1" step="1" value="1"><input id="mm-to" type="number" min="1" step="1" value="2"></div></div></div>'+
    '<label>PNG 해상도 (DPI)</label><select id="mm-dpi"><option>150</option><option selected>300</option><option>450</option><option>600</option></select>'+
    '<button class="dl" id="mm-dl">SVG 다운로드</button><button class="dl alt" id="mm-png">PNG 다운로드</button><button class="dl alt" id="mm-pdfdl">PDF 다운로드</button><button class="dl alt" id="mm-pdf">PDF 인쇄 (벡터)</button>'+
    '<div class="stat" id="mm-stat"></div><div class="note">'+(cfg.note||"")+'<br><br>배경 투명, 흑백. SVG 1 단위 = 1 mm, 문서 크기는 width/height에 mm로 적힌다. 글자는 &lt;text&gt;라 일러스트레이터·라이노에서 편집할 수 있다. 여러 장이면 범위 안의 장마다 SVG·PNG 파일 하나. PNG는 같은 mm 크기에 고른 DPI로, 배경 투명, 파일에 DPI가 기록된다 (A3 600 DPI = 9921 × 7016 px). PDF 다운로드는 같은 DPI의 이미지 PDF(흰 종이), 벡터 PDF는 「PDF 인쇄」에서 PDF로 저장.</div></aside>'+
    '<main id="mm-stage"></main><div id="mm-print"></div>';
  var $=function(id){return document.getElementById(id);};
  cfg.sheets.forEach(function(s){var o=document.createElement("option");o.value=s.key;o.textContent=s.label;$("mm-sheet").appendChild(o);});
  PRESETS.forEach(function(p){var b=document.createElement("button");b.textContent=p[0];b.onclick=function(){$("mm-w").value=p[1];$("mm-h").value=p[2];go();};$("mm-presets").appendChild(b);});
  function num(id,d){var v=parseFloat($(id).value);return isFinite(v)&&v>0?v:d;}
  var cur=null,timer=null;
  function go(){
    var W=num("mm-w",420),H=num("mm-h",297),M=Math.min(num("mm-m",10),Math.min(W,H)/4),multi=$("mm-on").checked;
    $("mm-multi").toggleAttribute("data-off",!multi);
    var P=multi?Math.max(1,Math.min(20,Math.round(num("mm-pages",2)))):1;
    var sh=cfg.sheets.filter(function(s){return s.key===$("mm-sheet").value;})[0],data=sh.get(),r;
    try{ r=sh.kind==="custom"?data.render(W,H,M,P,{titleH:titleH(W,H),PT:PT}):sh.kind==="chart"?chartPages(data,W,H,M,P):tablePages(data,W,H,M,P,num("mm-maxpt",11)); }
    catch(e){ $("mm-stat").innerHTML="렌더 오류: "+esc(e.message||e); console.error(e); return; }
    var n=r.pages.length, rng=multi||n>1; if(n>1&&!multi) $("mm-multi").removeAttribute("data-off");
    var from=rng?Math.min(n,Math.max(1,Math.round(num("mm-from",1)))):1, to=rng?Math.min(n,Math.max(from,Math.round(num("mm-to",n)))):1;
    var svgs=r.pages.map(function(b,i){return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'mm" height="'+H+'mm" viewBox="0 0 '+W+' '+H+'">'+frame((r.titles&&r.titles[i])||data.title,W,H,M,n>1?(i+1)+" / "+n:"")+b+'</svg>';});
    cur={svgs:svgs,from:from,to:to,W:W,H:H,key:sh.key};
    var stage=$("mm-stage"),k=Math.min(Math.max(200,stage.clientWidth-80)/W,(n>1?1e9:Math.max(200,stage.clientHeight-60)/H));
    if(n>1) k=Math.min(k,Math.max(200,stage.clientHeight-60)/H*1.2);
    stage.innerHTML=svgs.map(function(s,i){return '<div class="pg'+(i+1<from||i+1>to?' out':'')+'">'+(n>1?'<span class="pn">'+(i+1)+'</span>':'')+s.replace(/width="[\d.]+mm" height="[\d.]+mm"/,'width="'+(W*k).toFixed(0)+'" height="'+(H*k).toFixed(0)+'"')+'</div>';}).join("");
    var pst=$("mm-print-style")||document.head.appendChild(Object.assign(document.createElement("style"),{id:"mm-print-style"}));
    pst.textContent="@page{size:"+W+"mm "+H+"mm;margin:0}#mm-print .pp{width:"+W+"mm;height:"+H+"mm}";
    $("mm-print").innerHTML=svgs.slice(from-1,to).map(function(s){return '<div class="pp">'+s+'</div>';}).join("");
    var small=r.f/PT<num("mm-minpt",6);
    $("mm-stat").innerHTML="<b>"+W+" × "+H+" mm</b> · 여백 "+M+" mm"+(n>1?" · 출력 "+from+"–"+to+"장":"")+"<br>"+r.info+(small?'<br><span class="warn">최소 글자 '+num("mm-minpt",6)+' pt보다 작음: 크기를 키우거나 여러 장으로 나누세요</span>':"");
    if(cfg.onRender) try{ cfg.onRender(cur,stage,{W:W,H:H,M:M,k:k}); }catch(e){ console.error(e); }   // 편집 보드 등: 그린 뒤 DOM에 손잡이 달기
  }
  function later(){clearTimeout(timer);timer=setTimeout(go,160);}
  document.querySelector("aside").addEventListener("input",function(e){if(e.target.tagName==="INPUT")later();});
  document.querySelector("aside").addEventListener("change",function(e){if(e.target.tagName==="SELECT"||e.target.type==="checkbox")go();});
  window.addEventListener("resize",later);
  $("mm-dl").onclick=function(){
    if(!cur) return; var many=cur.svgs.length>1;
    cur.svgs.slice(cur.from-1,cur.to).forEach(function(s,i){setTimeout(function(){
      var a=document.createElement("a");a.href=URL.createObjectURL(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n'+s],{type:"image/svg+xml"}));
      a.download=(cfg.filePrefix||"sheet")+"-"+cur.key+"-"+cur.W+"x"+cur.H+"mm"+(many?"-p"+(cur.from+i):"")+".svg";a.click();
      setTimeout(function(){URL.revokeObjectURL(a.href);},1500);},i*350);});
  };
  $("mm-pdf").onclick=function(){window.print();};
  $("mm-pdfdl").onclick=function(){
    if(!cur) return; var dpi=parseInt($("mm-dpi").value,10)||300, list=cur.svgs.slice(cur.from-1,cur.to), btn=$("mm-pdfdl"), old=btn.textContent, pw=Math.round(cur.W/25.4*dpi), ph=Math.round(cur.H/25.4*dpi), imgs=[];
    btn.disabled=true;
    (function next(i){
      if(i>=list.length){ var blob=makePDF(imgs,cur.W,cur.H),a=document.createElement("a");a.href=URL.createObjectURL(blob);
        a.download=(cfg.filePrefix||"sheet")+"-"+cur.key+"-"+cur.W+"x"+cur.H+"mm-"+dpi+"dpi"+(list.length>1?"-p"+cur.from+"-"+cur.to:"")+".pdf";a.click();
        setTimeout(function(){URL.revokeObjectURL(a.href);},3000);btn.disabled=false;btn.textContent=old;return; }
      btn.textContent="PDF 만드는 중 "+(i+1)+" / "+list.length;
      toJPEG(list[i],pw,ph).then(function(b){imgs.push({bytes:b,w:pw,h:ph});setTimeout(function(){next(i+1);},30);})
        .catch(function(e){btn.disabled=false;btn.textContent=old;$("mm-stat").innerHTML+='<br><span class="warn">PDF 실패: '+esc(e.message||e)+' — DPI를 낮춰 보세요</span>';});
    })(0);
  };
  $("mm-png").onclick=function(){
    if(!cur) return; var dpi=parseInt($("mm-dpi").value,10)||300, many=cur.svgs.length>1, list=cur.svgs.slice(cur.from-1,cur.to), btn=$("mm-png"), old=btn.textContent;
    var pw=Math.round(cur.W/25.4*dpi), ph=Math.round(cur.H/25.4*dpi);
    btn.disabled=true;
    (function next(i){
      if(i>=list.length){btn.disabled=false;btn.textContent=old;return;}
      btn.textContent="PNG 만드는 중 "+(i+1)+" / "+list.length+" ("+pw+" × "+ph+" px)";
      toPNG(list[i],pw,ph,dpi).then(function(blob){
        var a=document.createElement("a");a.href=URL.createObjectURL(blob);
        a.download=(cfg.filePrefix||"sheet")+"-"+cur.key+"-"+cur.W+"x"+cur.H+"mm-"+dpi+"dpi"+(many?"-p"+(cur.from+i):"")+".png";a.click();
        setTimeout(function(){URL.revokeObjectURL(a.href);},2000); setTimeout(function(){next(i+1);},400);
      }).catch(function(e){btn.disabled=false;btn.textContent=old;
        $("mm-stat").innerHTML+='<br><span class="warn">PNG 실패: '+esc(e.message||e)+' — DPI를 낮춰 보세요 (브라우저 캔버스 한계)</span>';});
    })(0);
  };
  var api={rerender:go,num:num,$:$};
  if(cfg.onReady) cfg.onReady(api);
  go();
  return api;
}


/* ---------- UI print: print a live widget's canvas (+ one tab) onto a W × H mm page ----------
   MMSHEET.uiPrint({canvas:()=>Element, tabs:[{key,label,get:()=>Element}], title}) opens a dialog:
   paper A4/A3 portrait/landscape or manual mm, margin, layout (canvas only | canvas + tab), split ratio. Print = vector PDF via the browser. */
function uiPrint(cfg){
  var PX=96/25.4, d=document, $=function(id){return d.getElementById(id);};
  if(!$("mmu-css")){ var st=d.createElement("style");st.id="mmu-css";st.textContent=
    "#mmu-dlg{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;font:12px/1.4 Pretendard,'Noto Sans KR',system-ui,sans-serif;color:#111}"+
    "#mmu-dlg aside{width:260px;background:#fff;padding:14px;overflow:auto;border-right:1px solid #111}#mmu-dlg h3{margin:0 0 10px;font-size:14px}"+
    "#mmu-dlg label{display:block;margin:10px 0 3px;font-size:11px;color:#555}#mmu-dlg select,#mmu-dlg input{width:100%;font:inherit;padding:4px;border:1px solid #111;border-radius:0;background:#fff;color:#111}"+
    "#mmu-dlg .row{display:flex;gap:6px}#mmu-dlg .row>*{flex:1}#mmu-dlg button{width:100%;margin-top:10px;padding:8px;font:inherit;border:1px solid #111;background:#fff;color:#111;border-radius:0;cursor:pointer}#mmu-dlg button.k{background:#111;color:#fff}"+
    "#mmu-dlg main{flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;padding:20px}#mmu-dlg .info{margin-top:10px;color:#555}"+
    "#mmu-pv{background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.4);transform-origin:0 0}#mmu-wrap{position:relative}"+
    ".mmu-page{position:relative;overflow:hidden;background:#fff;color:#111}.mmu-box{position:absolute;overflow:hidden}.mmu-box>.mmu-in{transform-origin:0 0;position:absolute;left:0;top:0}"+
    ".mmu-box svg{display:block}.mmu-cap{position:absolute;font:600 10pt Pretendard,'Noto Sans KR',sans-serif}"+
    "#mmu-print{display:none}@media print{body>*:not(#mmu-print){display:none!important}#mmu-print{display:block!important}#mmu-print .mmu-page{page-break-after:avoid}}";
    d.head.appendChild(st); }
  var dl=d.createElement("div"); dl.id="mmu-dlg";
  var tabs=cfg.tabs||[];
  dl.innerHTML='<aside><h3>UI 출력 (mm)</h3>'+
    '<label>용지</label><select id="mmu-paper"><option value="210x148">A5 가로</option><option value="148x210">A5 세로</option><option value="297x210">A4 가로</option><option value="210x297">A4 세로</option><option value="420x297" selected>A3 가로</option><option value="297x420">A3 세로</option><option value="m">직접 입력 (mm)</option></select>'+
    '<label>가로 × 세로 (mm)</label><div class="row"><input id="mmu-w" type="number" min="50" value="420"><input id="mmu-h" type="number" min="50" value="297"></div>'+
    '<label>여백 (mm)</label><input id="mmu-m" type="number" min="0" value="10">'+
    '<label>구성</label><select id="mmu-lay"><option value="c">캔버스만</option>'+(tabs.length?'<option value="ct" selected>캔버스 + 탭 (2영역)</option>':'')+'</select>'+
    (tabs.length?'<label>탭</label><select id="mmu-tab">'+tabs.map(function(t){return '<option value="'+t.key+'">'+esc(t.label)+'</option>';}).join("")+'</select>'+
    '<label>캔버스 비율 (%)</label><input id="mmu-r" type="number" min="30" max="85" step="5" value="62">':'')+
    '<label class="c2"><input id="mmu-cap" type="checkbox" checked style="width:auto"> 영역 제목 표시</label>'+
    '<button class="k" id="mmu-go">인쇄 · PDF로 저장</button><button id="mmu-x">닫기</button><div class="info" id="mmu-info"></div>'+
    '<div class="info">인쇄 창에서 용지 크기를 같은 크기로, 배율 100 % · 여백 없음으로 두면 mm가 맞는다. 화면의 지금 상태(체크·선택)를 그대로 옮긴다.</div></aside>'+
    '<main><div id="mmu-wrap"><div id="mmu-pv"></div></div></main>';
  d.body.appendChild(dl);
  function cloneLive(el){ var c=el.cloneNode(true), a=el.querySelectorAll("input,select,textarea"), b=c.querySelectorAll("input,select,textarea");
    for(var i=0;i<a.length;i++){ if(a[i].type==="checkbox"||a[i].type==="radio"){ if(a[i].checked) b[i].setAttribute("checked",""); else b[i].removeAttribute("checked"); }
      else if(a[i].tagName==="SELECT"){ [].forEach.call(b[i].options,function(o,j){ if(j===a[i].selectedIndex) o.setAttribute("selected",""); else o.removeAttribute("selected"); }); }
      else b[i].setAttribute("value",a[i].value); }
    [].forEach.call(c.querySelectorAll("[id]"),function(x){x.removeAttribute("id");}); c.removeAttribute("id"); return c; }
  function box(page,x,y,w,h,node,natW,cap,capOn,flow){
    var cs=capOn?4.2:0;
    if(capOn){ var t=d.createElement("div");t.className="mmu-cap";t.style.left=x+"mm";t.style.top=y+"mm";t.textContent=cap;page.appendChild(t); }
    var b=d.createElement("div");b.className="mmu-box";b.style.cssText="left:"+x+"mm;top:"+(y+cs)+"mm;width:"+w+"mm;height:"+(h-cs)+"mm";
    var inn=d.createElement("div");inn.className="mmu-in";inn.style.width=natW+"px";inn.appendChild(node);b.appendChild(inn);page.appendChild(b);
    return function(){
      if(!flow){ var nh=inn.scrollHeight||1, k=Math.min(w*PX/natW,(h-cs)*PX/nh); inn.style.left=((w*PX-natW*k)/2)+"px"; inn.style.top=(((h-cs)*PX-nh*k)/2)+"px"; inn.style.transform="scale("+k+")"; return k; }
      var best=null;   // tabs: flow into n newspaper columns, keep the n that gives the largest text
      for(var n=1;n<=8;n++){ inn.style.width=(n*natW+(n-1)*16)+"px"; inn.style.columnCount=n; inn.style.columnGap="16px"; inn.style.columnFill="auto";
        var hh=Math.max(1,Math.ceil(node.scrollHeight/n)*1.04+40), ww=n*natW+(n-1)*16, kk=Math.min(w*PX/ww,(h-cs)*PX/hh);
        inn.style.height=hh+"px"; if(inn.scrollWidth>ww+4) { kk=0; }
        if(!best||kk>best.k) best={n:n,k:kk,hh:hh,ww:ww}; }
      inn.style.width=best.ww+"px"; inn.style.columnCount=best.n; inn.style.height=best.hh+"px"; inn.style.transform="scale("+best.k+")"; return best.k; };
  }
  function build(){
    var W=+$("mmu-w").value||420,H=+$("mmu-h").value||297,M=Math.max(0,+$("mmu-m").value||0),lay=$("mmu-lay").value,capOn=$("mmu-cap").checked;
    var page=d.createElement("div");page.className="mmu-page";page.style.width=W+"mm";page.style.height=H+"mm";
    var fits=[];
    var iw=W-2*M, ih=H-2*M, land=W>=H, g=4, cw=iw, ch=ih, tx=0,ty=0,tw=0,th=0;
    if(lay==="ct"){ var r=Math.min(85,Math.max(30,+$("mmu-r").value||62))/100;
      if(land){ cw=(iw-g)*r; tx=M+cw+g; ty=M; tw=iw-g-cw; th=ih; } else { ch=(ih-g)*r; tx=M; ty=M+ch+g; tw=iw; th=ih-g-ch; } }
    var cv=cfg.canvas(cw,ch); if(typeof cv==="string"){ var tmp=d.createElement("div"); tmp.innerHTML=cv; cv=tmp.firstElementChild; }
    var svg=cv.tagName&&cv.tagName.toLowerCase()==="svg"?cv:cv.querySelector("svg");
    // canvas: vector svg, fit by viewBox
    var sc=svg.cloneNode(true), vb=(svg.getAttribute("viewBox")||"0 0 "+svg.clientWidth+" "+svg.clientHeight).split(/[\s,]+/).map(Number);
    sc.removeAttribute("id"); sc.setAttribute("width",vb[2]); sc.setAttribute("height",vb[3]); sc.style.cssText="";
    fits.push(box(page,M,M,cw,ch,sc,vb[2],cfg.canvasLabel||"캔버스",capOn));
    if(lay==="ct"){ var t=tabs.filter(function(x){return x.key===$("mmu-tab").value;})[0], el=t.get(), nw=Math.max(260,el.clientWidth||el.offsetWidth||360);
      var c=cloneLive(el); c.style.cssText="display:block;width:"+nw+"px;height:auto;max-height:none;overflow:visible;position:static;border:0";
      c.style.cssText+=";column-span:none"; [].forEach.call(c.querySelectorAll("*"),function(x){ if(x.children.length<=3) x.style.breakInside="avoid"; });
      fits.push(box(page,tx,ty,tw,th,c,nw,t.label,capOn,true)); }
    return {page:page,fits:fits,W:W,H:H};
  }
  var cur=null;
  function preview(){
    var pv=$("mmu-pv"); pv.innerHTML=""; cur=build(); pv.appendChild(cur.page);
    var ks=cur.fits.map(function(f){return f();}), mainEl=dl.querySelector("main"), k=Math.min((mainEl.clientWidth-40)/(cur.W*PX),(mainEl.clientHeight-40)/(cur.H*PX));
    pv.style.transform="scale("+k+")"; $("mmu-wrap").style.width=(cur.W*PX*k)+"px"; $("mmu-wrap").style.height=(cur.H*PX*k)+"px";
    $("mmu-info").innerHTML="<b>"+cur.W+" × "+cur.H+" mm</b><br>배율 "+ks.map(function(x){return Math.round(x*100)+"%";}).join(" · ")+(ks.some(function(x){return x<0.45;})?'<br><span style="color:#c00">탭 글자가 작음: 용지를 키우거나 캔버스 비율을 줄이세요</span>':"");
  }
  function paper(){ var v=$("mmu-paper").value; if(v!=="m"){ var a=v.split("x"); $("mmu-w").value=a[0]; $("mmu-h").value=a[1]; } preview(); }
  dl.addEventListener("input",function(e){ if(e.target.id==="mmu-w"||e.target.id==="mmu-h") $("mmu-paper").value="m"; preview(); });
  $("mmu-paper").addEventListener("change",paper); $("mmu-lay").addEventListener("change",preview); if($("mmu-tab")) $("mmu-tab").addEventListener("change",preview);
  $("mmu-x").onclick=function(){ dl.remove(); };
  $("mmu-go").onclick=function(){
    var pr=$("mmu-print")||d.body.appendChild(Object.assign(d.createElement("div"),{id:"mmu-print"})), ps=$("mmu-page-css")||d.head.appendChild(Object.assign(d.createElement("style"),{id:"mmu-page-css"}));
    pr.innerHTML=""; var b=build(); pr.appendChild(b.page); pr.style.display="block"; b.fits.forEach(function(f){f();}); pr.style.display="";
    ps.textContent="@page{size:"+b.W+"mm "+b.H+"mm;margin:0}"; setTimeout(function(){window.print();},50);
  };
  paper();
}

root.MMSHEET={uiPrint:uiPrint,mount:mount,makePDF:makePDF,titleH:titleH,charW:charW,toPNG:toPNG,chartPages:chartPages,tablePages:tablePages,wrap:wrap,wrapML:wrapML,T:T,esc:esc,PT:PT,FONT:FONT};
};
MMSHEET_F(typeof window!=="undefined"?window:this);
if(typeof window!=="undefined") window.MMSHEET_SRC="("+MMSHEET_F+")(window);";
