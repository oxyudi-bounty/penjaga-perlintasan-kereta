import { audio, sireneSound, sndClank, sndSnap, sndStamp, tone } from '../audio/audio.js';
import { S } from './state.js';
import { answerPhone, currentObjective, recklessActive } from './trains.js';
import { warnWrong } from './update.js';
import { crossingClear, vehicleInZone } from './vehicles.js';
import { addScore, banner, fmtClock, log, toast } from '../ui/dom.js';
import { openSchedule, refreshHUD } from '../ui/hud.js';
import { fireKaret } from '../world/scene.js';

/* ============ Aksi panel & semboyan & karet gelang ============ */
export function actSireneBtn(){
  if(!S.G||S.G.phase!=="playing"||S.G.paused) return;
  var _o=currentObjective();
  if(!_o||_o.action!=="sirene"||!_o.ready){ warnWrong(_o,"Belum waktunya SIRINE — ikuti langkah di atas"); return; }
  audio();
  S.G.sirene=!S.G.sirene;
  sireneSound(S.G.sirene);
  sndClank();
  var tr=S.G.cycleTrain;
  if(S.G.sirene){
    S.G.sireneSince=S.G.t;
    if(tr&&!tr.tailClear){
      if(!tr.sireneDone){
        tr.sireneDone=true;
        if(tr.phoneAnswered&&S.G.t-tr.answeredAt<=12) addScore(2,"Sirene menyala segera");
        else log("Sirene + lampu papan Andreas menyala.");
      }
    }else{
      tr.sireneDone=true;
      log("Sirene menyala padahal belum ada KA.");
      toast("Belum ada KA — kendaraan berhenti percuma","minus");
    }
  }else{
    if(tr&&!tr.tailClear&&(tr.state==="ringing"||tr.state==="approaching"||tr.state==="passing"))
      addScore(-8,"Sirene dimatikan padahal KA belum lewat!",-6);
    else log("Sirene dimatikan.");
  }
  refreshHUD();
}
export function actTutup(){
  if(!S.G||S.G.phase!=="playing"||S.G.paused) return;
  var _o=currentObjective();
  if(!_o||_o.action!=="tutup"||!_o.ready){ warnWrong(_o,"Belum waktunya TUTUP — ikuti langkah di atas"); return; }
  audio(); sndClank();
  if(S.G.barrierState==="closed"){ toast("Palang sudah tertutup",""); return; }
  S.G.barrierState="closing";
  log("Tombol TUTUP ditekan — palang turun.");
  var tr=S.G.cycleTrain;
  if(tr&&!tr.sireneDone&&!tr.tailClear) toast("Sirene belum menyala!","minus");
  refreshHUD();
}
export function actStop(){
  if(!S.G||S.G.phase!=="playing"||S.G.paused) return;
  audio(); sndClank();
  if(S.G.barrierState==="closing"||S.G.barrierState==="opening"){
    S.G.barrierState="stopped";
    log("Tombol STOP — gerakan palang dihentikan.");
    toast("Palang berhenti di tengah","minus");
  }else toast("Palang tidak sedang bergerak","");
  refreshHUD();
}
export function actBuka(){
  if(!S.G||S.G.phase!=="playing"||S.G.paused) return;
  var _o=currentObjective();
  if(!_o||_o.action!=="buka"||!_o.ready){ warnWrong(_o,"Belum waktunya BUKA — ikuti langkah di atas"); return; }
  audio(); sndClank();
  if(S.G.barrierState==="open"){ toast("Palang sudah terbuka",""); return; }
  S.G.barrierState="opening";
  var tr=S.G.cycleTrain;
  if(tr&&tr.entered&&!tr.tailClear){
    if(!tr.warnedOpen){
      tr.warnedOpen=true;
      addScore(-20,"Palang dibuka sebelum Semboyan 21 lewat!",-14);
      banner("<b>Berbahaya!</b> Rangkaian belum habis — Semboyan 21 belum lewat!",true,6);
    }
  }else if(tr&&!tr.entered&&!tr.tailClear){
    addScore(-15,"Palang dibuka padahal KA sedang mendekat!",-10);
  }else if(tr&&tr.tailClear&&!tr.openedAt){
    tr.openedAt=S.G.t;
    var late=S.G.t-tr.tailAt;
    if(late<=13){ tr.openedOnTime=true; addScore(6,"Palang dibuka tepat waktu"); }
    else addScore(2,"Palang dibuka, agak lambat — antrean mengular");
    if(S.G.sirene){ S.G.sirene=false; sireneSound(false); log("Sirene mati, palang naik."); }
  }else{
    log("Tombol BUKA ditekan — palang naik.");
    if(S.G.sirene){ S.G.sirene=false; sireneSound(false); }
  }
  refreshHUD();
}
export function actBook(){
  if(!S.G||S.G.phase!=="playing"||S.G.paused) return;
  var _o=currentObjective();
  if(!_o||_o.action!=="book"||!_o.ready){ warnWrong(_o,"Belum waktunya mencatat — ikuti langkah di atas"); return; }
  audio();
  var tr=S.G.cycleTrain;
  if(tr&&tr.tailClear&&!tr.logged){
    tr.logged=true;
    if(S.G.sirene){ S.G.sirene=false; sireneSound(false); }
    sndStamp();
    addScore(6,"Buku dinas dicatat: "+tr.no+" lewat "+fmtClock(S.G.clockMin));
    log("Buku dinas: "+tr.no+" "+tr.name+" melintas aman, palang dibuka.");
    if(S.bookStampMesh) S.bookStampMesh.visible=true;
  }else if(tr&&!tr.tailClear){
    toast("Catat setelah KA lewat dan Semboyan 21 terlihat","minus");
  }else{
    toast("Buku dinas rapi. Belum ada KA baru untuk dicatat.","");
  }
  refreshHUD();
}
export function actSemboyan(){
  if(!S.G||S.G.phase!=="playing"||S.G.paused||S.G.semboyanCd>0) return;
  var _o=currentObjective();
  if(!_o||_o.action!=="semboyan"||!_o.ready){ warnWrong(_o,"Belum waktunya semboyan — ikuti langkah di atas"); return; }
  audio(); S.G.semboyanCd=0.9;
  var tr=S.G.activeTrain;
  if(S.G.cycleTrain) S.G.cycleTrain.watched=true; /* semboyan hanya bisa dari titik awas */
  var danger=!crossingClear()||!!recklessInZone()||(tr&&!tr.entered&&S.G.barrier<0.9&&tr.tArrive<12);
  if(tr&&!tr.entered&&(danger||tr.state==="stopped"||tr.state==="braking")){
    /* semboyan merah S.3 / hijau untuk jalan lagi */
    if(tr.state==="stopped"){
      if(crossingClear()&&S.G.barrier>=0.95){
        S.G.flagWave=2.6; S.G.flagColor="green";
        tr.state="resuming";
        addScore(4,"Semboyan hijau — "+tr.no+" jalan lagi dengan aman");
        log("Isyarat hijau, "+tr.no+" diberangkatkan kembali.");
      }else{
        S.G.flagWave=2.6; S.G.flagColor="red";
        toast("Belum aman: "+(!crossingClear()?"perlintasan belum bersih":"palang belum tertutup"),"minus");
      }
    }else if(tr.state==="braking"){
      S.G.flagWave=2.6; S.G.flagColor="red";
      toast("KA sedang mengerem (S.3)","");
    }else{
      S.G.flagWave=2.6; S.G.flagColor="red";
      tone(392,0.35,"square",0.06);
      tr.state="braking";
      if(!crossingClear()||recklessInZone())
        addScore(5,"Semboyan merah S.3 — KA dihentikan, nyawa diselamatkan");
      else
        addScore(-6,"Semboyan merah S.3 — KA berhenti karena palang belum tertutup",-4);
      log("S.3 diberikan, masinis mengerem "+tr.no+".");
      if(tr.tArrive<4) banner("<b>Terlambat!</b> KA terlalu dekat, pengereman mungkin tidak cukup!",true,6);
    }
    refreshHUD(); return;
  }
  if(tr&&tr.entered&&danger){
    /* KA sudah masuk perlintasan: semboyan merah tidak bisa menghentikan, jangan macet */
    S.G.flagWave=2.6; S.G.flagColor="red";
    tr.semboyanGiven=true;
    toast("KA sudah masuk — awasi sampai ekor lewat","minus");
    refreshHUD(); return;
  }
  /* semboyan hijau aman */
  S.G.flagWave=2.6; S.G.flagColor="green";
  tone(1047,0.2,"sine",0.07);
  if(tr&&!tr.semboyanGiven&&!tr.tailClear){
    if(S.G.barrier>=0.95&&crossingClear()&&S.G.sirene){
      tr.semboyanGiven=true;
      addScore(3,"Semboyan hijau: perlintasan aman untuk "+tr.no);
    }else if(!tr.entered){
      var why=S.G.barrier<0.95?"palang belum tertutup":(!crossingClear()?"ada kendaraan di rel":"sirene mati");
      addScore(-6,"Semboyan hijau padahal "+why+"!",-5);
      tr.slowUntil=S.G.t+4;
      log("Masinis ragu melihat isyarat hijau — KA melambat.");
    }
  }else if(!tr){
    toast("Semboyan hijau — perlintasan terpantau aman","");
  }
  refreshHUD();
}
export function recklessInZone(){
  var v=recklessActive();
  return v&&vehicleInZone(v)?v:null;
}
export function resolveKaretHit(v){
  if(!v||!v.reckless||v.passed) return;
  if(vehicleInZone(v)){
    v.cruise=300; v.speed=300; v.warned=false; /* sudah kena: jangan penalti lolos */
    addScore(3,"Karet gelang kena — penerobos buru-buru keluar rel");
  }else{
    v.reckless=false; v.warned=false; v.recklessPhase="stopped"; v.speed=0;
    addScore(6,"Jepretan karet gelang menghentikan motor penerobos!");
    banner("<b>Kena!</b> Motor penerobos berhenti dan mengantre seperti yang lain.",false,5);
    log("Motor penerobos dihentikan dengan karet gelang.");
  }
}
export function actKaret(){
  if(!S.G||S.G.phase!=="playing"||S.G.paused||S.G.karetCd>0) return;
  var _o=currentObjective();
  if(!_o||_o.action!=="karet"||!_o.ready){
    var rv=recklessActive();
    warnWrong(_o,rv&&rv.recklessPhase==="approach"
      ?"Motor nekat mendekat — tunggu ia mengangkat palang"
      :"Belum ada penerobos — ikuti langkah di atas");
    return;
  }
  audio(); S.G.karetCd=0.85;
  sndSnap();
  var target=recklessActive();
  if(target) S.G.karetPending={veh:target,at:S.G.t+0.32}; /* kena via logika, walau 3D gagal */
  fireKaret(); /* visual saja */
  refreshHUD();
}
export function interact(action){
  if(!S.G||S.G.phase!=="playing"||S.G.paused) return;
  audio();
  var flow=["phone","sirene","tutup","buka","book"];
  if(flow.indexOf(action)>=0){
    var o=currentObjective();
    if(!o||o.action!==action||!o.ready){ warnWrong(o); return; }
  }
  if(action==="phone") answerPhone();
  else if(action==="sirene") actSireneBtn();
  else if(action==="tutup") actTutup();
  else if(action==="stop") actStop();
  else if(action==="buka") actBuka();
  else if(action==="book") actBook();
  else if(action==="jadwal") openSchedule();
  else if(action==="dispenser") toast("Dispenser: air galon masih setengah. Kopi dulu?","");
  else if(action==="ricecooker") toast("Rice cooker: nasi untuk bekal dinas, masih hangat.","");
  else if(action==="kardus") toast("Kardus mi instan — stok darurat PJL.","");
  else if(action==="apar") toast("APAR siap pakai, segel utuh.","");
  else if(action==="cicak") toast("Cicak di plafon pos, teman setia dinas pagi.","");
  else if(action==="bendera") toast("Bendera semboyan merah & hijau — selalu di tangan.","");
  refreshHUD();
}

