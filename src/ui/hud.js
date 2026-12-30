import { audio, sireneSound } from '../audio/audio.js';
import { S, SCHEDULE, newGame } from '../game/state.js';
import { refreshObjective } from '../game/update.js';
import { $, banner, fmtClock, hideBanner, log } from './dom.js';

/* ============ HUD, jadwal, hasil ============ */
export function finalScore(){
  if(!S.G) return 0;
  return Math.max(0,Math.min(100,Math.round(S.G.score)));
}
export function refreshPaused(){
  if(!S.G) return;
  var was=S.G.paused;
  S.G.paused=!!(S.G.pausedManual||S.G.pausedBySchedule||S.G.pausedByRotate);
  if(S.G.paused&&!was) sireneSound(false);
  else if(!S.G.paused&&was&&S.G.sirene) sireneSound(true);
}
export function refreshHUD(){
  if(!S.G){
    $("hudClock").textContent="07.00"; $("hudScore").textContent="0";
    $("hudNext").textContent="—"; $("btnPause").disabled=true;
    return;
  }
  $("hudClock").textContent=fmtClock(S.G.clockMin);
  $("hudScore").textContent=finalScore();
  var tr=S.G.cycleTrain, next="—";
  if(tr){
    if(tr.state==="ringing") next=tr.no+" · telepon berdering!";
    else if(tr.state==="stopped") next=tr.no+" · BERHENTI";
    else if(tr.state==="braking") next=tr.no+" · mengerem…";
    else if(tr.entered&&!tr.tailClear) next=tr.no+" · MELINTAS";
    else if(tr.tailClear) next=tr.no+" · jalur kosong ✓";
    else next=tr.no+" · tiba "+Math.max(0,Math.ceil(tr.eta))+" dtk";
  }else if(S.G.nextIdx<S.G.trains.length){
    var nx=S.G.trains[S.G.nextIdx];
    next=fmtClock(nx.time)+" "+nx.name;
  }else next="Dinas selesai";
  $("hudNext").textContent=next;
  $("btnPause").disabled=S.G.phase!=="playing";
  $("btnPause").textContent=S.G.pausedManual?"▶":"❚❚";
  if(!$("scheduleOverlay").hidden) refreshSched();
}
export function refreshSched(){
  var ul=$("schedList"); if(!ul) return;
  ul.innerHTML="";
  var trains=S.G?S.G.trains:SCHEDULE.map(function(s){return{time:s.time,no:s.no,name:s.name,dir:s.dir,state:"waiting",eta:999};});
  trains.forEach(function(tr){
    var li=document.createElement("li");
    var left=document.createElement("span");
    left.innerHTML="<span class='tm'>"+fmtClock(tr.time)+"</span> "+tr.no+" "+tr.name+" "+(tr.dir>0?"→":"←");
    var st=document.createElement("span");
    var cls="wait",txt="Menunggu";
    if(tr.state==="ringing"){cls="come";txt="Telepon berdering";}
    else if(tr.state==="approaching"||tr.state==="resuming"){cls="come";txt="Tiba "+Math.max(0,Math.ceil(tr.eta))+" dtk";}
    else if(tr.state==="braking"){cls="come";txt="Mengerem";}
    else if(tr.state==="stopped"){cls="come";txt="Berhenti";}
    else if(tr.state==="passing"){cls="pass";txt=tr.tailClear?"Jalur kosong":"Melintas";}
    else if(tr.state==="done"){cls="done";txt="Selesai ✓";}
    st.className="st "+cls; st.textContent=txt;
    li.appendChild(left); li.appendChild(st); ul.appendChild(li);
  });
}
export function openSchedule(){
  if(!S.G||S.G.phase!=="playing"||isPortraitPhone()) return;
  refreshSched();
  $("scheduleOverlay").hidden=false;
  S.G.pausedBySchedule=true; refreshPaused();
}
export function closeSchedule(){
  $("scheduleOverlay").hidden=true;
  if(S.G){ S.G.pausedBySchedule=false; refreshPaused(); }
  refreshHUD();
}
export function isPortraitPhone(){
  return window.innerWidth<window.innerHeight&&window.innerWidth<=900;
}
export function checkOrientation(){
  if(!S.G||S.G.phase!=="playing") return;
  var portrait=isPortraitPhone();
  if(portrait&&!$("scheduleOverlay").hidden) $("scheduleOverlay").hidden=true;
  if(S.G.pausedByRotate!==portrait){
    S.G.pausedByRotate=portrait;
    if(portrait) S.G.pausedBySchedule=false;
    refreshPaused();
  }
}
window.addEventListener("resize",checkOrientation);
export function startShift(){
  if(isPortraitPhone()) return; /* overlay putar HP: tombol di belakang tidak boleh aktif */
  if(document.activeElement&&document.activeElement.blur) document.activeElement.blur();
  audio(); sireneSound(false);
  try{
    if(screen.orientation&&screen.orientation.lock)
      screen.orientation.lock("landscape").catch(function(){});
  }catch(e){}
  S.G=newGame();
  S.keysDown={}; if(S.joyVec){ S.joyVec.x=0; S.joyVec.y=0; }
  S.karetAnim=null; if(S.handBand) S.handBand.visible=true;
  if(S.karetProj) S.karetProj.visible=false;
  document.body.classList.add("playing");
  S.builtTrain=null;
  if(S.trainGroup) S.trainGroup.visible=false;
  if(S.bookStampMesh) S.bookStampMesh.visible=false;
  $("menuOverlay").hidden=true; $("endOverlay").hidden=true; $("scheduleOverlay").hidden=true;
  $("logList").innerHTML="";
  S.prevStepVal=null; S.lastObjKey=""; S.objExpandKey=null;
  hideBanner(); $("toast").className="toast";
  log("Serah terima dinas pagi JPL 147. Inventaris: HT, bendera merah & hijau, lentera, karet gelang — lengkap.");
  banner("<b>Dinas pagi</b> · KA pertama "+fmtClock(SCHEDULE[0].time),false,2.8);
  checkOrientation();
  refreshObjective(); refreshHUD();
}
export function categoryCounts(){
  var c={phone:0,closed:0,opened:0,watched:0,logged:0};
  if(!S.G) return c;
  S.G.trains.forEach(function(tr){
    if(tr.phoneAnswered) c.phone++;
    if(tr.closedOnTime) c.closed++;
    if(tr.openedOnTime) c.opened++;
    if(tr.watched) c.watched++;
    if(tr.logged) c.logged++;
  });
  return c;
}
export function endShift(won,reason){
  if(!S.G||S.G.phase==="ended") return;
  S.G.phase="ended"; sireneSound(false); hideBanner(); $("toast").className="toast";
  $("scheduleOverlay").hidden=true;
  S.G.pausedBySchedule=false; S.G.pausedManual=false; S.G.pausedByRotate=false; refreshPaused();
  document.body.classList.remove("playing");
  var score=finalScore();
  var pass=won&&score>=60;
  $("endTitle").textContent=won?"Dinas Pagi Selesai":"Dinas Gagal";
  $("endScore").textContent=score;
  $("endScore").className="scorebig"+(pass?"":" fail");
  $("endText").textContent=won
    ?(pass?"Nilai "+score+" — lulus! Besok lanjut Hari 2, dinas pagi berikutnya. Serah terima ke PJL pengganti, buku dinas rapi."
          :"Nilai "+score+" di bawah 60 — perlu mengulang dinas pagi Hari 1. Perhatikan alur telepon → sirine → tutup → awasi → buka → catat.")
    :(reason||"Dinas gagal — perlu mengulang.");
  var c=categoryCounts();
  var rows=[
    ["Menjawab telepon PPKA",c.phone],
    ["Palang tertutup tepat waktu",c.closed],
    ["Palang dibuka tepat waktu",c.opened],
    ["Mengawasi kereta dari luar pos",c.watched],
    ["Mencatat buku dinas",c.logged]
  ];
  var ul=$("endCats"); ul.innerHTML="";
  rows.forEach(function(r){
    var li=document.createElement("li");
    var left=document.createElement("span"); left.textContent=r[0];
    var n=document.createElement("span");
    n.className="n "+(r[1]===3?"full":(r[1]>0?"part":"zero"));
    n.textContent=r[1]+" / 3";
    li.appendChild(left); li.appendChild(n); ul.appendChild(li);
  });
  refreshObjective();
  $("endOverlay").hidden=false;
  refreshHUD();
  var again=$("btnAgain"); if(again&&again.focus) again.focus();
}

