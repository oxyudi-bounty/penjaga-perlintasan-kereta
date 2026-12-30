import { POS, ROAD_W, ROAD_X, S, ZONE_BOT, ZONE_TOP } from '../game/state.js';
import { $, addScore, banner } from '../ui/dom.js';

/* ============ Pemain first-person ============ */
S.keysDown={}; S.joyVec={x:0,y:0};
export function insidePos(){
  return S.G&&S.G.pjlX>POS.x0+4&&S.G.pjlX<POS.x1-4&&S.G.pjlY>POS.y0+4&&S.G.pjlY<POS.y1-4;
}
/* dinding & perabot sebagai kotak penghalang (koordinat logika) */
export const BLOCKS=[
  [536,618,544,712],          /* dinding barat pos */
  [646,618,654,712],          /* dinding timur pos */
  [536,704,654,712],          /* dinding selatan pos */
  [536,618,558,626],          /* dinding utara pos, kiri pintu */
  [596,618,654,626],          /* dinding utara pos, kanan pintu (pintu x558..596) */
  [544,636,568,700],          /* meja panel */
  [618,676,650,708],          /* dispenser + kardus mi */
  [572,690,618,708],          /* kabinet + rice cooker */
  [50,110,150,190],           /* rumah barat laut */
  [570,122,680,206],          /* warung kopi */
  [42,238,132,312],           /* rumah barat */
  [640,300,740,380],          /* rumah timur */
  [40,352,130,428],           /* bangunan barat tengah */
  [650,388,745,462],          /* bangunan timur tengah */
  [70,760,170,840],           /* musholla */
  [590,736,690,818]           /* rumah tenggara */
];
export function blockedAt(x,y){
  var r=6;
  for(var i=0;i<BLOCKS.length;i++){
    var b=BLOCKS[i];
    if(x>b[0]-r&&x<b[2]+r&&y>b[1]-r&&y<b[3]+r) return true;
  }
  return false;
}
export function movePlayer(dt){
  var ix=S.joyVec.x, iz=-S.joyVec.y;
  if(S.keysDown["a"]||S.keysDown["arrowleft"]) ix-=1;
  if(S.keysDown["d"]||S.keysDown["arrowright"]) ix+=1;
  if(S.keysDown["w"]||S.keysDown["arrowup"]) iz+=1;
  if(S.keysDown["s"]||S.keysDown["arrowdown"]) iz-=1;
  var len=Math.hypot(ix,iz);
  if(len>1){ ix/=len; iz/=len; len=1; }
  var run=S.keysDown["shift"]?1.65:1;
  var speed=98*run*len;
  S.G.speedNow=speed;
  if(speed>0){
    var fx=-Math.sin(S.G.yaw), fy=-Math.cos(S.G.yaw);   /* maju */
    var rx=Math.cos(S.G.yaw), ry=-Math.sin(S.G.yaw);    /* kanan */
    var vx=(rx*ix+fx*iz)*speed, vy=(ry*ix+fy*iz)*speed;
    var nx=Math.max(66,Math.min(668,S.G.pjlX+vx*dt));
    var ny=Math.max(88,Math.min(842,S.G.pjlY+vy*dt));
    if(!blockedAt(nx,S.G.pjlY)) S.G.pjlX=nx;
    if(!blockedAt(S.G.pjlX,ny)) S.G.pjlY=ny;
    S.G.walkPhase+=dt*speed*0.055;
  }
  /* mengawasi dari luar pos */
  var tr=S.G.cycleTrain;
  if(tr&&!tr.tailClear&&!insidePos()&&(tr.entered||tr.tArrive<20)){
    tr.watched=true;
  }
  /* berdiri di area rel saat KA melintas = berbahaya */
  var at=S.G.activeTrain;
  if(at&&at.entered&&!at.tailClear&&S.G.warnedTrackFor!==at.idx&&
     S.G.pjlY>ZONE_TOP&&S.G.pjlY<ZONE_BOT&&S.G.pjlX>ROAD_X-ROAD_W/2-30&&S.G.pjlX<ROAD_X+ROAD_W/2+30){
    S.G.warnedTrackFor=at.idx;
    addScore(-10,"Berdiri di area rel saat KA melintas — berbahaya!",-8);
    banner("<b>Minggir dari rel!</b> Awasi dari tempat aman di samping perlintasan.",true,5);
  }
}
export function initJoystick(){
  var base=$("joy"), knob=$("joyKnob"); if(!base) return;
  var active=null;
  function setKnob(dx,dy){ knob.style.transform="translate("+dx+"px,"+dy+"px)"; }
  function move(e){
    var r=base.getBoundingClientRect();
    var dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2);
    var max=r.width/2-10, len=Math.hypot(dx,dy);
    if(len>max){ dx*=max/len; dy*=max/len; len=max; }
    setKnob(dx,dy);
    if(len<7){ S.joyVec.x=0; S.joyVec.y=0; }
    else{ S.joyVec.x=dx/max; S.joyVec.y=dy/max; }
  }
  base.addEventListener("pointerdown",function(e){
    active=e.pointerId; base.setPointerCapture(active); move(e); e.preventDefault(); e.stopPropagation();
  });
  base.addEventListener("pointermove",function(e){ if(e.pointerId===active) move(e); });
  function end(e){
    if(e.pointerId!==active) return;
    active=null; S.joyVec.x=0; S.joyVec.y=0; setKnob(0,0);
  }
  base.addEventListener("pointerup",end);
  base.addEventListener("pointercancel",end);
  base.addEventListener("lostpointercapture",end);
}

