import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { S } from '../game/state.js';
import { $ } from '../ui/dom.js';
import { buildStaticScene, glowSprite } from './scene.js';

/* ============ Inisialisasi renderer + menengok ============ */
export function init3D(){
  var cv=$("game");
  try{
    S.renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});
  }catch(e){
    showErr("WebGL tidak tersedia di perangkat ini, tampilan 3D tidak bisa dimuat.");
    return;
  }
  S.renderer.shadowMap.enabled=true;
  S.renderer.shadowMap.type=THREE.PCFShadowMap;
  S.renderer.outputColorSpace=THREE.SRGBColorSpace;
  S.renderer.toneMapping=THREE.ACESFilmicToneMapping;
  S.renderer.toneMappingExposure=1.2;
  S.scene=new THREE.Scene();
  S.scene.background=new THREE.Color(0x8fc7e8);
  S.scene.fog=new THREE.Fog(0x8fc7e8,110,260);
  S.camera=new THREE.PerspectiveCamera(68,0.6,0.08,520);
  S.scene.add(S.camera);
  S.raycaster=new THREE.Raycaster();
  S.hemiLight=new THREE.HemisphereLight(0xcfe8ff,0x5d7a4a,0.95);
  S.scene.add(S.hemiLight);
  S.sunLight=new THREE.DirectionalLight(0xfff2d8,2.5);
  S.sunLight.castShadow=true;
  var shadowSize=(window.innerWidth<900)?1024:2048;
  S.sunLight.shadow.mapSize.set(shadowSize,shadowSize);
  S.sunLight.shadow.camera.left=-62; S.sunLight.shadow.camera.right=62;
  S.sunLight.shadow.camera.top=62; S.sunLight.shadow.camera.bottom=-62;
  S.sunLight.shadow.camera.near=5; S.sunLight.shadow.camera.far=240;
  S.sunLight.shadow.bias=-0.0006;
  S.scene.add(S.sunLight); S.scene.add(S.sunLight.target);
  S.vehGroup=new THREE.Group(); S.scene.add(S.vehGroup);
  S.smokeGroup=new THREE.Group(); S.smokeGroup.visible=false; S.scene.add(S.smokeGroup);
  for(var i=0;i<10;i++){
    var s=glowSprite(0x555c63,3); s.material.opacity=0.4; S.smokeGroup.add(s);
  }
  buildStaticScene();
  resize3D();
  window.addEventListener("resize",resize3D);
  /* seret = menengok; ketuk tanpa seret = pakai objek di titik bidik */
  var drag=null;
  cv.addEventListener("pointerdown",function(e){
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0};
    cv.setPointerCapture(e.pointerId);
    audio();
  });
  cv.addEventListener("pointermove",function(e){
    if(!drag||e.pointerId!==drag.id||!S.G) return;
    var dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    drag.moved+=Math.abs(dx)+Math.abs(dy);
    drag.x=e.clientX; drag.y=e.clientY;
    S.lastLookAt=performance.now();
    S.G.yaw-=dx*0.0046;
    S.G.pitch=Math.max(-1.15,Math.min(1.15,S.G.pitch-dy*0.0042));
  });
  function endDrag(e){
    if(!drag||e.pointerId!==drag.id) return;
    drag=null; /* seret = menengok saja; aksi lewat tombol besar */
  }
  cv.addEventListener("pointerup",endDrag);
  cv.addEventListener("pointercancel",function(){ drag=null; });
}
export function resize3D(){
  if(!S.renderer) return;
  var cv=$("game");
  var w=window.innerWidth||cv.clientWidth, h=window.innerHeight||cv.clientHeight;
  cv.style.width=w+"px"; cv.style.height=h+"px";
  var dpr=Math.min(1.75,window.devicePixelRatio||1);
  S.renderer.setPixelRatio(dpr);
  S.renderer.setSize(w,h,false);
  S.camera.aspect=w/h;
  S.camera.fov=S.camera.aspect<0.75?74:(S.camera.aspect<1.1?68:62);
  S.camera.updateProjectionMatrix();
}
var errShownAt=0, errTimer=null;
export function showErr(msg){
  var el=$("errOverlay");
  if(!el||!el.hidden) return;
  if(Date.now()-errShownAt<30000) return; /* jangan menetap / muncul berulang */
  errShownAt=Date.now();
  el.hidden=false; el.textContent=msg;
  clearTimeout(errTimer);
  errTimer=setTimeout(function(){ el.hidden=true; },5000);
}
window.addEventListener("error",function(e){
  if(e&&e.message) showErr("Ada kendala tampilan: "+e.message);
});

