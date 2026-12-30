/* State bersama: variabel mutable lintas modul disimpan di objek S. */
export const S = {};
/* ============ Konstanta dunia (koordinat logika) ============ */
export const W=720,H=900;
export const ROAD_X=360, ROAD_W=190;
export const LANE_DOWN=408, LANE_UP=312;
export const TRACK_Y=[408,494];
export const ZONE_TOP=356, ZONE_BOT=546;
export const STOP_DOWN=348, STOP_UP=554;
/* pos jaga: 3D x 18..29, z 17.25..25.75 -> logika x 540..650, y 622..708 */
export const POS={x0:540,x1:650,y0:622,y1:708};
export const WATCH_SPOT={x:502,y:592};

/* ============ State ============ */
S.G=null;
export const SCHEDULE=[
  {time:7*60+14,no:"KRL 514",name:"Commuter Line",type:"krl",dir:1,wagons:6,passSpeed:190,from:"Stasiun Barat"},
  {time:7*60+28,no:"KA 12",name:"KA Jarak Jauh",type:"pnp",dir:-1,wagons:5,passSpeed:175,from:"Stasiun Timur"},
  {time:7*60+42,no:"KA 247",name:"KA Peti Kemas",type:"brg",dir:1,wagons:7,passSpeed:155,from:"Stasiun Barat"}
];
export const VEH_COLORS=["#c94f4f","#4f7dc9","#e0a83c","#5da85f","#8a8f98","#e8e4da","#3c3f45","#7a5fa8","#d97b3f","#4fb3b0"];
export const PHONE_ETA=32; /* detik nyata dari telepon berdering sampai KA masuk perlintasan */

export function newGame(){
  var trains=SCHEDULE.map(function(s,i){
    return {
      idx:i,time:s.time,no:s.no,name:s.name,type:s.type,dir:s.dir,from:s.from,
      wagons:s.wagons,passSpeed:s.passSpeed,
      state:"waiting", /* waiting|ringing|approaching|braking|stopped|resuming|passing|done */
      tArrive:999, eta:999, frontX:-9999, curSpeed:0, brakeRate:1, slowUntil:0,
      hornDone:false, entered:false, tailClear:false,
      ringAt:0, answeredAt:0, phoneAnswered:false, phoneMissed:false,
      sireneDone:false, closedAt:0, enteredAt:0, tailAt:0, openedAt:0,
      closedOnTime:false, openedOnTime:false, watched:false, watchAwarded:false,
      semboyanGiven:false, logged:false, scoredClose:false, warnedOpen:false,
      recklessSpawned:false, resolveBy:0
    };
  });
  return {
    phase:"playing", paused:false, pausedManual:false, pausedBySchedule:false, pausedByRotate:false, t:0,
    clockMin:7*60,
    score:0, safety:100, violations:0, served:0,
    barrier:0, barrierState:"open", barrierClosedSince:0, /* open|closing|closed|opening|stopped */
    barrierLift:[0,0], /* angkatan palang oleh penerobos: [utara, selatan] */
    sirene:false, sireneSince:0,
    flagWave:0, flagColor:"green",
    pjlX:612, pjlY:652, yaw:1.85, pitch:-0.03, walkPhase:0, speedNow:0, warnedTrackFor:-1,
    vehicles:[], spawnTimer:0.4, trains:trains,
    activeTrain:null, cycleTrain:null, nextIdx:0,
    karetCd:0, karetPending:null, semboyanCd:0, flowPenaltyAcc:0, crashInfo:null,
    bannerUntil:0, shake:0, phoneRingAcc:0, objective:"", objectiveDanger:false,
    helpUntil:0, tutorialToastShown:false /* petunjuk langkah: hanya kereta pertama, lalu hilang; ? menampilkannya sesaat */
  };
}
