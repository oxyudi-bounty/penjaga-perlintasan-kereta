import { H, LANE_DOWN, LANE_UP, S, STOP_DOWN, STOP_UP, VEH_COLORS, ZONE_BOT, ZONE_TOP } from './state.js';
import { addScore, banner, isTouchDevice, log } from '../ui/dom.js';

/* ============ Kendaraan ============ */
export function spawnVehicle(opts){
  opts=opts||{};
  var dir=opts.dir||(Math.random()<0.5?1:-1);
  var kind=opts.kind||(Math.random()<0.52?"motor":(Math.random()<0.82?"mobil":"truk"));
  var len=kind==="motor"?52:(kind==="mobil"?80:112);
  var wid=kind==="motor"?26:(kind==="mobil"?46:52);
  var y=dir>0?-len: H+len;
  // jangan spawn menumpuk
  for(var i=0;i<S.G.vehicles.length;i++){
    var v=S.G.vehicles[i];
    if(v.dir===dir&&Math.abs(v.y-y)<len+40) return null;
  }
  var v={
    dir:dir,kind:kind,len:len,wid:wid,
    x:dir>0?LANE_DOWN:LANE_UP, y:y,
    speed:0, cruise:kind==="motor"?185:(kind==="mobil"?155:125),
    color:VEH_COLORS[Math.floor(Math.random()*VEH_COLORS.length)],
    reckless:!!opts.reckless, recklessPhase:opts.reckless?"approach":null, liftTimer:0,
    warned:false, waitTime:0, passed:false
  };
  S.G.vehicles.push(v); return v;
}
export function vehicleInZone(v){
  return (v.y+v.len/2>ZONE_TOP+6)&&(v.y-v.len/2<ZONE_BOT-6);
}
export function crossingClear(){
  for(var i=0;i<S.G.vehicles.length;i++) if(vehicleInZone(S.G.vehicles[i])) return false;
  return true;
}
export function mustStopTraffic(){
  var tr=S.G.activeTrain;
  return S.G.sirene||S.G.barrier>0.04||(tr&&tr.entered&&!tr.tailClear);
}
export function updateVehicles(dt){
  var stop=mustStopTraffic();
  var tr=S.G.activeTrain;
  S.G.spawnTimer-=dt;
  if(S.G.spawnTimer<=0){
    S.G.spawnTimer=2.1*(0.7+Math.random()*0.7);
    if(S.G.vehicles.length<13) spawnVehicle();
  }
  for(var i=S.G.vehicles.length-1;i>=0;i--){
    var v=S.G.vehicles[i];
    var front=v.y+v.dir*v.len/2;
    var stopLine=v.dir>0?STOP_DOWN:STOP_UP;
    var distToLine=(stopLine-front)*v.dir;
    var enteredZone=vehicleInZone(v)||distToLine<0;
    var want=v.cruise;
    /* antre di belakang kendaraan sejalur */
    for(var j=0;j<S.G.vehicles.length;j++){
      var o=S.G.vehicles[j]; if(o===v||o.dir!==v.dir||v.reckless) continue;
      var gap=((o.y-v.y)*v.dir)-(o.len+v.len)/2;
      if(gap>-4&&gap<46){ want=Math.min(want,Math.max(0,o.speed*(gap/46))); if(gap<16) want=0; }
    }
    if(v.reckless&&!v.passed){
      if(v.recklessPhase==="approach"){
        if(stop&&distToLine<190&&distToLine>0&&!v.warned){
          v.warned=true;
          banner(isTouchDevice()?"<b>Motor nekat!</b> Siapkan tombol KARET GELANG":"<b>Motor nekat!</b> Siapkan karet (K)",true,3);
          log("Motor nekat mendekati palang tertutup.");
        }
        if(S.G.barrier>0.85&&distToLine<=26&&distToLine>-10){
          v.recklessPhase="lift"; v.liftTimer=0; want=0;
          banner(isTouchDevice()?"<b>Palang diangkat!</b> Tekan tombol KARET GELANG!":"<b>Palang diangkat!</b> Jepret karet (K)!",true,3);
          log("Penerobos mengangkat palang!");
        }else if(stop&&!enteredZone){
          if(distToLine<150) want=Math.min(want,Math.max(38,distToLine*1.7));
        }
      }else if(v.recklessPhase==="lift"){
        want=0; v.liftTimer+=dt;
        if(v.liftTimer>1.7){
          v.recklessPhase="cross"; v.cruise=88;
          log("Penerobos masuk perlintasan!");
        }
      }else if(v.recklessPhase==="cross"){
        want=v.cruise;
      }
    }else if(stop&&!enteredZone){
      if(distToLine<140) want=Math.min(want,Math.max(0,distToLine*1.6));
      if(distToLine<=3){ want=0; v.waitTime+=dt; }
    }
    var accel=want>v.speed?150:460;
    v.speed+=Math.max(-accel*dt,Math.min(accel*dt,want-v.speed));
    v.y+=v.dir*v.speed*dt;
    v.x=(v.dir>0?LANE_DOWN:LANE_UP)+(v.reckless&&v.recklessPhase==="approach"&&stop?Math.sin(S.G.t*7+i)*11:0);
    if(!v.passed&&((v.dir>0&&v.y-v.len/2>ZONE_BOT)||(v.dir<0&&v.y+v.len/2<ZONE_TOP))){
      v.passed=true;
      if(v.reckless&&v.warned) addScore(-8,"Penerobos lolos — keselamatan terancam",-8);
    }
    if(v.y<-180||v.y>H+180) S.G.vehicles.splice(i,1);
  }
}

