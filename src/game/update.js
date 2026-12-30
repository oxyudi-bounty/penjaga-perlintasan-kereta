import { audio, sndClank, sndStep, sndWarn } from '../audio/audio.js';
import { movePlayer } from '../controls/player.js';
import { actBook, actBuka, actKaret, actSemboyan, actSireneBtn, actTutup, resolveKaretHit } from './actions.js';
import { PHONE_ETA, S } from './state.js';
import { TARGET_POS, answerPhone, currentObjective, recklessActive, resolveCycleIfDone, startRinging, updateTrain } from './trains.js';
import { updateVehicles } from './vehicles.js';
import { $, addScore, log, toast } from '../ui/dom.js';
import { refreshHUD } from '../ui/hud.js';

/* ============ Update utama ============ */
export function update(dt){
  if(!S.G||S.G.phase!=="playing"||S.G.paused) return;
  S.G.t+=dt;
  if(S.G.karetCd>0) S.G.karetCd-=dt;
  if(S.G.semboyanCd>0) S.G.semboyanCd-=dt;
  if(S.G.flagWave>0) S.G.flagWave-=dt;
  if(S.G.shake>0) S.G.shake=Math.max(0,S.G.shake-dt*22);
  if(S.G.bannerUntil&&S.G.t>S.G.bannerUntil){ $("banner").hidden=true; S.G.bannerUntil=0; }

  /* jam: dipercepat saat menunggu jadwal, normal-santai saat KA dilayani */
  var tr=S.G.cycleTrain;
  if(tr&&!tr.tailClear) S.G.clockMin+=dt*(3/PHONE_ETA);
  else if(tr) S.G.clockMin+=dt*0.055;
  else S.G.clockMin+=dt*2.2;

  /* telepon berdering saat jadwal mendekat */
  if(!S.G.cycleTrain&&S.G.nextIdx<S.G.trains.length&&
     (!S.G.activeTrain||S.G.activeTrain.state==="done")){
    var nx=S.G.trains[S.G.nextIdx];
    if(S.G.clockMin>=nx.time-3) startRinging(nx);
  }

  movePlayer(dt);

  /* karet gelang: kena ditentukan logika game, bukan animasi 3D */
  if(S.G.karetPending&&S.G.t>=S.G.karetPending.at){
    var kv=S.G.karetPending.veh; S.G.karetPending=null;
    resolveKaretHit(kv);
  }
  /* di titik awas, kamera perlahan menghadap perlintasan (kecuali baru diseret) */
  var _o=currentObjective();
  if(_o&&(_o.action==="semboyan"||_o.action==="awasi")&&
     performance.now()-(S.lastLookAt||0)>2500){
    var dx=360-S.G.pjlX, dy=451-S.G.pjlY;
    var want=Math.atan2(-dx,-dy);
    var diff=((want-S.G.yaw+Math.PI*3)%(Math.PI*2))-Math.PI;
    S.G.yaw+=diff*Math.min(1,dt*1.8);
  }

  /* gerakan palang */
  if(S.G.barrierState==="closing"){
    S.G.barrier=Math.min(1,S.G.barrier+dt/3.2);
    if(S.G.barrier>=1){
      S.G.barrierState="closed"; S.G.barrierClosedSince=S.G.t; sndClank();
      var ct=S.G.cycleTrain;
      if(ct&&!ct.closedAt) ct.closedAt=S.G.t;
      log("Palang tertutup penuh.");
    }
  }else if(S.G.barrierState==="opening"){
    S.G.barrier=Math.max(0,S.G.barrier-dt/3.2);
    if(S.G.barrier<=0){ S.G.barrierState="open"; S.G.barrierClosedSince=0; sndClank(); log("Palang terbuka, lalu lintas jalan."); }
  }
  /* angkatan palang oleh penerobos mereda */
  for(var li=0;li<2;li++){
    var rv=recklessActive();
    var lifting=rv&&rv.recklessPhase==="lift"&&((rv.dir>0&&li===0)||(rv.dir<0&&li===1));
    var target=lifting?0.62:0;
    S.G.barrierLift[li]+=(target-S.G.barrierLift[li])*Math.min(1,dt*3.2);
  }

  updateTrain(dt);
  if(S.G.phase!=="playing") return;
  updateVehicles(dt);
  resolveCycleIfDone();
  if(S.G.phase!=="playing") return;

  /* penalti palang tertutup terlalu lama tanpa KA */
  var ct2=S.G.cycleTrain;
  var noTrainSoon=!ct2; /* saat KA dilayani, tutup awal memang prosedur: jangan penalti */
  var closedLong=S.G.barrierClosedSince&&S.G.t-S.G.barrierClosedSince>3;
  var overdueOpen=ct2&&ct2.tailClear&&S.G.barrierState==="closed"&&S.G.t-ct2.tailAt>13;
  if(S.G.barrier>0.9&&((noTrainSoon&&closedLong)||overdueOpen)){
    S.G.flowPenaltyAcc+=dt;
    if(S.G.flowPenaltyAcc>3){
      S.G.flowPenaltyAcc=0;
      addScore(-3,overdueOpen?"Palang belum dibuka — antrean mengular":"Palang tertutup tanpa kereta — lalu lintas macet");
    }
  }else S.G.flowPenaltyAcc=0;

  refreshObjective();
}
S.prevStepVal=null, S.lastObjKey="", S.objFlashTimer=null;
S.objExpandKey=null, S.objExpandUntil=0;
export function expandObjective(){
  /* ketuk bar kecil untuk membaca petunjuk penuh lagi sebentar */
  if(!S.G||S.G.phase!=="playing") return;
  S.objExpandUntil=S.G.t+2.5;
  var el=$("objective"); if(el) el.classList.remove("mini");
}
export function toggleHelp(){
  /* tombol ?: tampilkan petunjuk langkah sesaat, ketuk lagi untuk menyembunyikan.
     Petunjuk tidak pernah menetap — kedaluwarsa sendiri setelah beberapa detik. */
  if(!S.G||S.G.phase!=="playing") return;
  if(S.G.nextIdx>0&&S.G.t<(S.G.helpUntil||0)){
    S.G.helpUntil=0;
  }else{
    S.G.helpUntil=S.G.t+8;
    S.objExpandUntil=S.G.t+2.5;
    S.lastObjKey=""; /* paksa render ulang petunjuk */
  }
  refreshObjective();
}
export function warnWrong(o,msg){
  sndWarn();
  var btn=$("btnAction");
  if(btn){ btn.classList.remove("shake"); void btn.offsetWidth; btn.classList.add("shake"); }
  if(msg){ toast(msg,"minus"); return; }
  if(!o) return;
  if(o.needMove&&o.target&&TARGET_POS[o.target])
    toast("Belum bisa — dekati "+TARGET_POS[o.target].label+" dulu","minus");
  else if(o.action==="wait") toast("Tunggu telepon berdering dulu","minus");
  else if(o.action==="closing"||o.action==="opening") toast("Tunggu palang selesai bergerak","minus");
  else if(o.action==="awasi") toast("Awasi dulu sampai kereta habis lewat","minus");
  else toast("Belum waktunya","minus");
}
export function pressAction(){
  if(!S.G||S.G.phase!=="playing") return;
  audio();
  if(S.G.paused){
    if(!S.G.pausedBySchedule&&!S.G.pausedByRotate)
      toast("Sedang jeda — tekan ▶ untuk lanjut","minus");
    return;
  }
  var o=currentObjective();
  if(!o) return;
  if(!o.ready){ warnWrong(o); return; }
  if(o.action==="phone") answerPhone();
  else if(o.action==="sirene") actSireneBtn();
  else if(o.action==="tutup") actTutup();
  else if(o.action==="semboyan") actSemboyan();
  else if(o.action==="karet") actKaret();
  else if(o.action==="buka") actBuka();
  else if(o.action==="book") actBook();
  refreshObjective(); refreshHUD();
}
export function refreshObjective(){
  var el=$("objective"), btn=$("btnAction");
  var o=(S.G&&S.G.phase==="playing")?currentObjective():null;
  if(!o){
    el.hidden=true; if(btn) btn.hidden=true;
    S.prevStepVal=null; S.lastObjKey=""; S.objExpandKey=null;
    if(S.G){ S.G.objectiveTarget=null; S.G.objectiveAction=null; }
    return;
  }
  /* Tutor langkah HANYA kereta pertama. Satu siklus selesai -> petunjuk
     hilang total, pemain dinas bebas (telepon berdering, panel, semboyan,
     buku dinas tanpa dituntun). Tombol ? menampilkannya lagi sesaat.
     Darurat motor menerobos: cukup banner kecil sesaat + tombol karet. */
  var tutorial=S.G.nextIdx===0;
  var help=S.G.t<(S.G.helpUntil||0);
  var showGuide=tutorial||help;
  var emergency=o.action==="karet";
  if(!tutorial&&!S.G.tutorialToastShown){
    S.G.tutorialToastShown=true;
    toast("Tutorial selesai — dinas bebas. Tekan ? bila butuh petunjuk","");
  }
  /* petunjuk tampil ringkas sesaat saat tugas berubah, lalu bar kecil */
  var expandKey=[S.G.nextIdx,o.step,o.action,o.task].join("|");
  if(expandKey!==S.objExpandKey){
    S.objExpandKey=expandKey;
    S.objExpandUntil=S.G.t+2.5;
  }
  var mini=S.G.t>=S.objExpandUntil;
  el.hidden=!showGuide;
  /* umpan balik langkah benar hanya selama tutorial/petunjuk tampil */
  var val=S.G.nextIdx*10+o.step;
  if(showGuide&&S.prevStepVal!==null&&val>S.prevStepVal&&!(S.prevStepVal%10===0&&o.step===1)){
    sndStep();
    el.classList.add("flash");
    clearTimeout(S.objFlashTimer);
    S.objFlashTimer=setTimeout(function(){ el.classList.remove("flash"); },650);
  }
  S.prevStepVal=val;
  var tr=S.G.cycleTrain;
  var key=[showGuide,o.step,o.task,o.hint,o.btn,o.ready,o.danger,tr?tr.no:""].join("|");
  if(key!==S.lastObjKey){
    S.lastObjKey=key;
    if(showGuide){
      $("objStep").textContent=o.step===0?"Siap-siap":"Langkah "+o.step+"/6";
      $("objTask").textContent=o.task;
      $("objHint").textContent=o.hint;
      el.className="objective"+(o.danger?" danger":"")+(el.classList.contains("flash")?" flash":"")+(mini?" mini":"");
      var dots=$("objDots").children;
      for(var i=0;i<dots.length;i++){
        dots[i].className=i<o.step-1?"done":(i===o.step-1?"now":"");
        dots[i].textContent=i<o.step-1?"\u2713":String(i+1);
      }
    }
    if(btn){
      /* selama tutorial tombol besar selalu ada; sesudahnya tombol aksi
         kontekstual hanya muncul saat pemain dekat objek yang bisa dipakai */
      var showBtn=showGuide||o.ready;
      btn.hidden=!showBtn;
      if(showBtn){
        btn.className="kind-"+(o.kind||"amber")+(o.ready?" ready":" dim");
        btn.innerHTML=o.btn+(showGuide
          ?"<small>"+(o.ready?"Tekan tombol ini":(o.needMove?"Ikuti panah dulu":"Tunggu\u2026"))+"</small>"
          :"");
        btn.setAttribute("aria-disabled",o.ready?"false":"true");
      }
    }
  }
  el.classList.toggle("mini",mini);
  /* panah penunjuk arah + jarak: hanya selama petunjuk tampil */
  var arrow=$("objArrow");
  if(showGuide&&o.needMove&&o.target&&TARGET_POS[o.target]){
    var tp=TARGET_POS[o.target];
    var dx=tp.x-S.G.pjlX, dy=tp.y-S.G.pjlY;
    var fx=-Math.sin(S.G.yaw), fy=-Math.cos(S.G.yaw);
    var rx=Math.cos(S.G.yaw), ry=-Math.sin(S.G.yaw);
    var rel=Math.atan2(dx*rx+dy*ry,dx*fx+dy*fy);
    arrow.hidden=false;
    $("objArrowI").style.transform="rotate("+rel+"rad)";
    $("objDist").textContent="\u00b7 "+Math.max(1,Math.round(Math.hypot(dx,dy)/10))+" m";
  }else{ arrow.hidden=true; $("objDist").textContent=""; }
  /* penanda dunia (beam/kerucut/cincin, glow panel & buku) ikut hilang
     setelah tutorial; penanda penerobos tetap saat darurat */
  S.G.objective=o.task;
  S.G.objectiveTarget=(showGuide||emergency)?o.target:null;
  S.G.objectiveAction=(showGuide||emergency)?o.action:null;
  S.G.objectiveDanger=!!o.danger; S.G.objectiveNeedMove=!!o.needMove;
  S.G.guideVisible=showGuide;
}
