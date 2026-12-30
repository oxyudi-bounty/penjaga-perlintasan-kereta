import { S } from '../game/state.js';
import { endShift } from './hud.js';

/* ============ Util UI ============ */
export function $(id){return document.getElementById(id);}
export function fmtClock(min){
  min=((Math.floor(min)%1440)+1440)%1440;
  var h=Math.floor(min/60), m=min%60;
  return (h<10?"0":"")+h+"."+(m<10?"0":"")+m;
}
S.toastTimer=null;
export function toast(msg,kind){
  var el=$("toast"); el.textContent=msg;
  el.className="toast show "+(kind||"");
  clearTimeout(S.toastTimer);
  S.toastTimer=setTimeout(function(){el.className="toast";},2400);
}
export function banner(html,danger,secs){
  var el=$("banner"); el.innerHTML=html; el.hidden=false;
  el.className="banner"+(danger?" danger":"");
  if(S.G) S.G.bannerUntil=S.G.t+(secs||6);
}
export function log(msg){
  var ul=$("logList"), li=document.createElement("li");
  var time=document.createElement("time"); time.textContent=S.G?fmtClock(S.G.clockMin):"--.--";
  li.appendChild(time); li.appendChild(document.createTextNode(msg));
  ul.insertBefore(li,ul.firstChild);
  while(ul.children.length>7) ul.removeChild(ul.lastChild);
}
export function addScore(pts,msg,safetyDelta){
  if(!S.G||S.G.phase!=="playing") return;
  S.G.score+=pts;
  if(safetyDelta){ S.G.safety=Math.max(0,Math.min(100,S.G.safety+safetyDelta)); }
  if(pts!==0) toast((pts>0?"+":"")+pts+"  "+msg, pts>0?"plus":"minus");
  if(pts<0) S.G.violations++;
  log(msg+" ("+(pts>0?"+":"")+pts+")");
  if(S.G.safety<=0) endShift(false,"Keselamatan hancur. Terlalu banyak pelanggaran — kamu dicopot dari pos JPL 147.");
}

