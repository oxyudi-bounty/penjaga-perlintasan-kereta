import './style.css';
import { sireneSound } from './audio/audio.js';
import { initJoystick } from './controls/player.js';
import { actKaret, actSemboyan, interact } from './game/actions.js';
import { S } from './game/state.js';
import { currentObjective } from './game/trains.js';
import { pressAction, refreshObjective, update } from './game/update.js';
import { $, banner } from './ui/dom.js';
import { checkOrientation, closeSchedule, openSchedule, refreshHUD, refreshSched, startShift } from './ui/hud.js';
import { init3D, resize3D, showErr } from './world/renderer.js';
import { syncScene } from './world/scene.js';

/* ============ Event ============ */
$("btnStart").addEventListener("click",startShift);
$("btnAgain").addEventListener("click",startShift);
$("btnMenu").addEventListener("click",function(){
  $("endOverlay").hidden=true; $("menuOverlay").hidden=false; S.G=null;
  refreshObjective();
});
$("btnAction").addEventListener("click",pressAction);
$("btnSchedule").addEventListener("click",function(){
  if($("scheduleOverlay").hidden) openSchedule(); else closeSchedule();
});
$("btnCloseSchedule").addEventListener("click",closeSchedule);
$("btnPause").addEventListener("click",function(){
  if(!S.G||S.G.phase!=="playing") return;
  S.G.paused=!S.G.paused; S.G.pausedBySchedule=false;
  if(S.G.paused){ sireneSound(false); banner("<b>Jeda.</b> Perlintasan dibekukan.",false,999); }
  else{ if(S.G.sirene) sireneSound(true); $("banner").hidden=true; }
  refreshHUD();
});
$("btnSound").addEventListener("click",function(){
  S.soundOn=!S.soundOn;
  this.textContent=S.soundOn?"♪":"✕";
  this.setAttribute("aria-pressed",S.soundOn?"true":"false");
  if(!S.soundOn) sireneSound(false);
  else if(S.G&&S.G.sirene&&!S.G.paused) sireneSound(true);
});
document.addEventListener("keydown",function(e){
  var k=e.key.toLowerCase();
  if(k==="tab"){
    e.preventDefault();
    if($("scheduleOverlay").hidden) openSchedule(); else closeSchedule();
    return;
  }
  if(["arrowup","arrowdown","arrowleft","arrowright"," "].indexOf(k)>=0) e.preventDefault();
  S.keysDown[k]=true;
  if(e.repeat) return;
  if(!S.G||S.G.phase!=="playing") return;
  if(k==="e"||k===" ") pressAction();
  else if(k==="q") actSemboyan();
  else if(k==="k") actKaret();
});
document.addEventListener("keyup",function(e){ S.keysDown[e.key.toLowerCase()]=false; });
window.addEventListener("blur",function(){ S.keysDown={}; S.joyVec.x=0; S.joyVec.y=0; });

/* ============ Loop ============ */
S.lastTs=performance.now(); S.hudAcc=0;
export function loop(ts){
  var dt=Math.min(0.05,(ts-S.lastTs)/1000); S.lastTs=ts;
  try{
    if(S.G&&(S.G.phase==="playing"||S.G.phase==="crashed")){
      if(S.G.phase==="playing") update(dt);
      else if(S.G.shake>0) S.G.shake=Math.max(0,S.G.shake-dt*22);
    }
    syncScene(dt,ts);
    if(S.renderer) S.renderer.render(S.scene,S.camera);
  }catch(err){
    showErr("Ada kendala tampilan 3D: "+(err&&err.message?err.message:err));
  }
  S.hudAcc+=dt;
  if(S.hudAcc>0.25){
    S.hudAcc=0;
    var cv=$("game");
    if(cv&&(cv.clientWidth!==window.innerWidth||cv.clientHeight!==window.innerHeight)) resize3D();
    if(S.G){ checkOrientation(); refreshHUD(); }
  }
  requestAnimationFrame(loop);
}
init3D(); initJoystick(); refreshSched();
requestAnimationFrame(loop);
/* kait uji: memainkan satu dinas penuh secara terprogram */
window.__pjl={
  state:function(){return S.G;},
  start:startShift, interact:interact, semboyan:actSemboyan, karet:actKaret,
  target:function(){return currentObjective();},
  press:pressAction,
  step:function(seconds){
    var n=Math.round(seconds/0.05);
    for(var i=0;i<n;i++){
      if(S.G&&S.G.phase==="playing") update(0.05);
      syncScene(0.05,performance.now()+i*50);
    }
    refreshHUD();
  }
};
