import { sireneSound, sndCrash, sndHT, sndHorn, sndPhoneRing, tone } from '../audio/audio.js';
import { insidePos } from '../controls/player.js';
import { recklessInZone } from './actions.js';
import { PHONE_ETA, ROAD_W, ROAD_X, S, STOP_DOWN, TRACK_Y, W } from './state.js';
import { warnWrong } from './update.js';
import { crossingClear, spawnVehicle, vehicleInZone } from './vehicles.js';
import { $, addScore, banner, fmtClock, isTouchDevice, log, toast } from '../ui/dom.js';
import { endShift } from '../ui/hud.js';

/* ============ Kereta ============ */
export function trainLength(tr){ return 150+tr.wagons*118; }
export function trainTrackY(tr){ return tr.dir>0?TRACK_Y[0]:TRACK_Y[1]; }
export function frontDistToCrossing(tr){ // jarak moncong ke tepi perlintasan terdekat (px)
  return tr.dir>0 ? (ROAD_X-ROAD_W/2)-tr.frontX : tr.frontX-(ROAD_X+ROAD_W/2);
}
export function tailX(tr){ return tr.frontX-tr.dir*trainLength(tr); }
export function tailPassed(tr){
  var tx=tailX(tr);
  return tr.dir>0 ? tx>ROAD_X+ROAD_W/2+10 : tx<ROAD_X-ROAD_W/2-10;
}

/* ============ Kereta: jadwal, telepon PPKA, alur tugas ============ */
export function trainDist(tr){ /* jarak moncong ke tepi perlintasan (px logika) */
  if(tr.entered) return -Math.abs(tr.frontX-(tr.dir>0?ROAD_X-ROAD_W/2:ROAD_X+ROAD_W/2));
  var frac=Math.max(0,tr.tArrive/PHONE_ETA);
  return 1550*Math.pow(frac,1.35);
}
export function placeTrainFront(tr){
  var edge=tr.dir>0?ROAD_X-ROAD_W/2:ROAD_X+ROAD_W/2;
  if(!tr.entered) tr.frontX=edge-tr.dir*trainDist(tr);
}
export function startRinging(tr){
  tr.state="ringing"; tr.tArrive=PHONE_ETA; tr.eta=PHONE_ETA; tr.ringAt=S.G.t;
  S.G.phoneRingAcc=0;
  if(S.G.barrierState==="closed"&&!tr.closedAt) tr.closedAt=S.G.t;
  S.G.activeTrain=tr; S.G.cycleTrain=tr;
  if(S.G.sirene) tr.sireneDone=true;
  if(S.bookStampMesh) S.bookStampMesh.visible=false;
  S.G.clockMin=Math.max(S.G.clockMin,tr.time-3);
  placeTrainFront(tr);
  banner("<b>Telepon berdering!</b>",false,5);
  log("Telepon PPKA berdering untuk "+tr.no+".");
  sndPhoneRing();
}
export function answerPhone(){
  var tr=S.G.cycleTrain;
  var _o=currentObjective();
  if(!_o||_o.action!=="phone"||!_o.ready){ warnWrong(_o,"Belum waktunya angkat telepon — ikuti langkah di atas"); return; }
  if(!tr||tr.state==="done"||tr.phoneAnswered){
    toast(tr?("PPKA: belum ada KA baru. Jadwal berikutnya lihat "+(isTouchDevice()?"tombol ☰.":"Tab.")):"PPKA: jalur kosong, tetap waspada.","");
    return;
  }
  if(tr.phoneMissed){ toast("Telepon sudah berhenti berdering — KA keburu dekat!","minus"); return; }
  tr.phoneAnswered=true; tr.answeredAt=S.G.t;
  if(tr.state==="ringing") tr.state="approaching";
  sndHT();
  banner("<b>PPKA:</b> "+tr.no+" berangkat dari "+tr.from,false,6);
  log("PPKA: "+tr.no+" berangkat dari "+tr.from+".");
  addScore(6,"Telepon PPKA dijawab");
}
export function updateTrain(dt){
  var tr=S.G.activeTrain;
  if(!tr) return;
  if(tr.state==="ringing"||tr.state==="approaching"||tr.state==="braking"||tr.state==="stopped"||tr.state==="resuming"){
    /* pengereman semboyan merah memperlambat hitung mundur kedatangan */
    if(tr.state==="braking"){
      tr.brakeRate=Math.max(0,tr.brakeRate-dt*0.55);
      if(tr.brakeRate<=0.02&&tr.tArrive>1.5){
        tr.state="stopped"; tr.brakeRate=0;
        log(tr.no+" berhenti sebelum perlintasan.");
        banner("<b>"+tr.no+" berhenti.</b> Bersihkan perlintasan, tutup palang, lalu beri semboyan hijau.",false,7);
      }
    }else if(tr.state==="resuming"){
      tr.brakeRate=Math.min(1,tr.brakeRate+dt*0.4);
      if(tr.brakeRate>=1) tr.state="approaching";
    }
    var rate=tr.state==="stopped"?0:tr.brakeRate;
    if(S.G.t<tr.slowUntil) rate*=0.55; /* masinis ragu */
    tr.tArrive-=dt*rate;
    tr.eta=Math.max(0,tr.tArrive);
    tr.curSpeed=tr.passSpeed*rate;
    placeTrainFront(tr);
    /* telepon berhenti berdering bila tidak dijawab */
    if(tr.state==="ringing"){
      S.G.phoneRingAcc+=dt;
      if(S.G.phoneRingAcc>1.7){ S.G.phoneRingAcc=0; sndPhoneRing(); }
      if(tr.tArrive<9){
        tr.phoneMissed=true; tr.state="approaching";
        banner("<b>Telepon tidak dijawab!</b> "+tr.no+" sudah dekat — segera sirene + tutup palang!",true,7);
        log("Telepon PPKA tidak terjawab untuk "+tr.no+".");
      }
    }
    /* motor penerobos muncul saat palang menutup/tertutup */
    if(!tr.recklessSpawned&&tr.tArrive<21&&tr.tArrive>10&&(S.G.barrierState==="closing"||S.G.barrierState==="closed"||S.G.sirene)){
      if(spawnReckless()) tr.recklessSpawned=true;
    }
    if(!tr.hornDone&&trainDist(tr)<720){
      tr.hornDone=true; sndHorn();
      log("S.35 — suling lokomotif "+tr.no+" minta perhatian.");
    }
    if(tr.tArrive<=0&&!tr.entered){
      tr.entered=true; tr.enteredAt=S.G.t; tr.state="passing";
      var edge=tr.dir>0?ROAD_X-ROAD_W/2:ROAD_X+ROAD_W/2;
      tr.frontX=edge;
      scoreClosure(tr);
    }
  }else if(tr.state==="passing"){
    tr.curSpeed=tr.passSpeed;
    tr.frontX+=tr.dir*tr.passSpeed*dt;
    tr.eta=0;
    /* tabrakan bila ada kendaraan tepat di rel yang dilalui */
    if(!tr.tailClear){
      for(var i=0;i<S.G.vehicles.length;i++){
        var v=S.G.vehicles[i];
        if(vehicleInZone(v)&&Math.abs(v.y-trainTrackY(tr))<62){
          var lo=Math.min(tr.frontX,tailX(tr)), hi=Math.max(tr.frontX,tailX(tr));
          if(hi>ROAD_X-ROAD_W/2-6&&lo<ROAD_X+ROAD_W/2+6){ crash(tr,v); return; }
        }
      }
    }
    if(!tr.tailClear&&tailPassed(tr)){
      tr.tailClear=true; tr.tailAt=S.G.t;
      tr.resolveBy=S.G.t+34;
      sndHT();
      banner("<b>PPKA:</b> jalur kosong · Semboyan 21 lewat",false,6);
      log("Semboyan 21 "+tr.no+" lewat, rangkaian lengkap, jalur kosong.");
      tone(880,0.25,"sine",0.08); tone(1175,0.35,"sine",0.08,0.22);
    }
    var tx=tailX(tr);
    if(tr.tailClear&&((tr.dir>0&&tx>W+60)||(tr.dir<0&&tx<-60))){
      tr.state="done"; S.G.served++;
      S.G.activeTrain=null;
    }
  }
}
export function scoreClosure(tr){
  if(tr.scoredClose) return; tr.scoredClose=true;
  if(S.G.barrier>=0.95){
    var early=tr.closedAt?tr.enteredAt-tr.closedAt:99;
    if(early>=2&&early<=34){
      tr.closedOnTime=true;
      addScore(8,"Palang tertutup tepat waktu untuk "+tr.no);
    }else if(early>30){
      addScore(3,"Palang tertutup terlalu awal — antrean panjang");
    }else{
      addScore(2,"Palang tertutup mepet sekali!",-3);
    }
  }else if(S.G.barrier>0.4){
    addScore(-18,tr.no+" masuk, palang belum tertutup penuh!",-10);
  }else{
    addScore(-35,tr.no+" lewat dengan palang TERBUKA!",-22);
  }
  if(!S.G.sirene) addScore(-8,"Sirene mati saat KA melintas",-6);
  if(tr.watched&&!tr.watchAwarded){
    tr.watchAwarded=true;
    addScore(6,"Mengawasi "+tr.no+" dari luar pos");
  }
}
export function crash(tr,v){
  S.G.phase="crashed"; S.G.shake=16; sndCrash(); sireneSound(false);
  S.G.crashInfo={train:tr,veh:v};
  $("objective").hidden=true; $("btnAction").hidden=true;
  banner("<b>TABRAKAN!</b> "+tr.no+" menghantam "+v.kind+" di perlintasan.",true,99);
  log("TABRAKAN "+tr.no+" dengan "+v.kind+"!");
  var crashedGame=S.G;
  setTimeout(function(){
    if(S.G!==crashedGame||S.G.phase!=="crashed") return; /* dinas sudah diulang: jangan bunuh game baru */
    endShift(false,"Tabrakan di JPL 147: "+tr.no+" menghantam "+v.kind+" di rel. Dinas dihentikan untuk investigasi — perlu mengulang.");
  },1700);
}
export function spawnReckless(){
  var spot=null;
  [STOP_DOWN-520,STOP_DOWN-640,STOP_DOWN-780].forEach(function(y){
    if(spot!==null) return;
    var clear=true;
    for(var i=0;i<S.G.vehicles.length;i++){
      var o=S.G.vehicles[i];
      if(o.dir===1&&Math.abs(o.y-y)<110){ clear=false; break; }
    }
    if(clear) spot=y;
  });
  if(spot===null) return false;
  var v=spawnVehicle({dir:1,kind:"motor",reckless:true});
  if(!v) return false;
  v.y=spot; v.speed=v.cruise=150;
  v.recklessPhase="approach"; v.liftTimer=0;
  return true;
}
/* ===== Alur linear per KA: 1 telepon, 2 sirine, 3 tutup, 4 awasi+semboyan,
   5 buka, 6 catat. Satu langkah saja setiap saat; tidak bisa dilompati. ===== */
export const TARGET_POS={
  phone:{x:559,y:694,label:"telepon merah"},
  panel:{x:556,y:660,label:"panel"},
  book:{x:561,y:685,label:"buku dinas"},
  watch:{x:502,y:592,label:"lingkaran kuning"}
};
export function distTo(p){ return Math.hypot(S.G.pjlX-p.x,S.G.pjlY-p.y); }
export function etaHint(tr){
  return (!tr.entered&&tr.tArrive<20)?"KA tiba "+Math.ceil(Math.max(0,tr.tArrive))+" dtk · ":"";
}
export function currentObjective(){
  if(!S.G||S.G.phase!=="playing") return null;
  var tr=S.G.cycleTrain;
  if(!tr){
    var nx=S.G.trains[S.G.nextIdx];
    if(!nx) return {step:6,task:"Semua KA selesai",hint:"",action:"wait",btn:"Selesai",ready:false,target:null,kind:"green"};
    return {step:0,task:"Tunggu telepon berdering",
      hint:"KA berikutnya "+fmtClock(nx.time)+" "+nx.name+" — tetap di dalam pos",
      action:"wait",btn:"Tunggu telepon",ready:false,target:"phone",needMove:false,kind:"amber"};
  }
  var urgent=!tr.entered&&tr.tArrive<11, eta=etaHint(tr), near;
  if(!tr.tailClear&&!tr.phoneAnswered&&!tr.phoneMissed){
    near=distTo(TARGET_POS.phone)<=90;
    return {step:1,task:"Angkat telepon",hint:eta+(near?"Tekan tombol besar di kanan bawah":"Jalan ke telepon merah, ikuti panah"),
      action:"phone",btn:near?"Angkat telepon":"Ke telepon dulu",ready:near,target:"phone",needMove:!near,danger:urgent,kind:"red"};
  }
  if(!tr.tailClear&&!tr.sireneDone){ /* KA sudah lewat: jangan macet di langkah sirine */
    near=distTo(TARGET_POS.panel)<=90;
    return {step:2,task:"Tekan SIRINE",hint:eta+(near?"Tombol biru di panel menyala — tekan tombol besar":"Jalan ke panel, ikuti panah"),
      action:"sirene",btn:near?"Sirine":"Ke panel dulu",ready:near,target:"panel",needMove:!near,danger:urgent,kind:"blue"};
  }
  if(!tr.tailClear&&!tr.entered&&S.G.barrierState!=="closed"){
    if(S.G.barrierState==="closing")
      return {step:3,task:"Palang sedang turun…",hint:eta+"Tunggu sampai tertutup penuh",
        action:"closing",btn:"Palang turun…",ready:false,target:"panel",needMove:false,danger:urgent,kind:"red"};
    near=distTo(TARGET_POS.panel)<=90;
    return {step:3,task:"Tekan TUTUP",hint:eta+(near?"Tombol merah di panel menyala — tekan tombol besar":"Jalan ke panel, ikuti panah"),
      action:"tutup",btn:near?"Tutup palang":"Ke panel dulu",ready:near,target:"panel",needMove:!near,danger:urgent,kind:"red"};
  }
  if(!tr.tailClear){
    var rv=recklessActive();
    if(rv&&(rv.recklessPhase==="lift"||rv.recklessPhase==="cross"))
      return {step:4,task:"Motor menerobos!",hint:"Tekan tombol besar KARET GELANG sekarang",
        action:"karet",btn:"Karet gelang",ready:true,target:"reckless",needMove:false,danger:true,kind:"orange"};
    var atWatch=!insidePos()&&distTo(TARGET_POS.watch)<=78;
    if(!atWatch)
      return {step:4,task:"Keluar pos, awasi kereta",
        hint:insidePos()?(isTouchDevice()?"Jalan pakai joystick, ikuti panah ke lingkaran kuning":"Jalan pakai WASD, ikuti panah ke lingkaran kuning"):"Jalan ke lingkaran kuning di samping perlintasan",
        action:"watch",btn:"Ke lingkaran kuning",ready:false,target:"watch",needMove:true,danger:false,kind:"green"};
    if(!tr.semboyanGiven||tr.state==="stopped"||tr.state==="braking"){
      var red=!crossingClear()||!!recklessInZone()||(tr.state!=="stopped"&&S.G.barrier<0.9);
      return {step:4,task:red?"Beri semboyan MERAH":"Beri semboyan HIJAU",
        hint:red?"Ada bahaya di rel — hentikan kereta":"Perlintasan aman — tekan tombol besar di kanan bawah",
        action:"semboyan",btn:red?"Semboyan merah":"Semboyan hijau",ready:true,target:"watch",needMove:false,danger:red,kind:red?"red":"green"};
    }
    return {step:4,task:"Awasi kereta lewat",
      hint:tr.entered?"Tunggu Semboyan 21 di ekor kereta":"Kereta mendekat — tetap di titik aman ini",
      action:"awasi",btn:"Awasi kereta…",ready:false,target:null,needMove:false,danger:false,kind:"green"};
  }
  if(S.G.barrierState!=="open"){
    if(S.G.barrierState==="opening")
      return {step:5,task:"Palang sedang naik…",hint:"Tunggu sampai terbuka penuh",
        action:"opening",btn:"Palang naik…",ready:false,target:"panel",needMove:false,kind:"green"};
    near=distTo(TARGET_POS.panel)<=78;
    return {step:5,task:"Tekan BUKA",hint:near?"Jalur kosong — tombol hijau di panel menyala":"Masuk pos lagi, jalan ke panel",
      action:"buka",btn:near?"Buka palang":"Ke panel dulu",ready:near,target:"panel",needMove:!near,kind:"green"};
  }
  if(!tr.logged){
    near=distTo(TARGET_POS.book)<=90;
    return {step:6,task:"Catat buku dinas",hint:near?"Tekan tombol besar CATAT":"Jalan ke buku di meja pos, ikuti panah",
      action:"book",btn:near?"Catat":"Ke buku dulu",ready:near,target:"book",needMove:!near,kind:"amber"};
  }
  return {step:6,task:"Beres!",hint:"",action:"wait",btn:"Beres",ready:false,target:null,kind:"green"};
}
export function recklessActive(){
  if(!S.G) return null;
  for(var i=0;i<S.G.vehicles.length;i++){
    var v=S.G.vehicles[i];
    if(v.reckless&&!v.passed) return v;
  }
  return null;
}
export function resolveCycleIfDone(){
  var tr=S.G.cycleTrain;
  if(!tr||!tr.tailClear) return;
  var opened=S.G.barrierState==="open";
  if((opened&&tr.logged)||S.G.t>tr.resolveBy){
    if(!opened){
      log("Palang terlambat dibuka setelah "+tr.no+".");
      if(S.G.barrierState!=="open") S.G.barrierState="opening"; /* jangan wariskan palang tertutup ke KA berikut */
    }
    if(!tr.logged) log("Buku dinas tidak dicatat untuk "+tr.no+".");
    if(S.G.sirene){ S.G.sirene=false; sireneSound(false); }
    S.G.cycleTrain=null;
    S.G.nextIdx++;
    if(S.G.nextIdx>=S.G.trains.length&&S.G.phase==="playing"){
      endShift(true);
    }
  }
}

