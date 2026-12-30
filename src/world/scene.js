import * as THREE from 'three';
import { S, STOP_DOWN, STOP_UP, TRACK_Y, WATCH_SPOT, ZONE_BOT, ZONE_TOP } from '../game/state.js';
import { recklessActive, tailX, trainTrackY } from '../game/trains.js';
import { vehicleInZone } from '../game/vehicles.js';
import { addScore, banner, log } from '../ui/dom.js';

/* ============ Adegan 3D (Three.js, low-poly orisinal) ============ */
/* Pemetaan koordinat logika 2D -> dunia 3D:
   x logika 0..720  -> X3D -36..36 ; y logika 0..900 -> Z3D -45..45.
   Jalan membujur sumbu Z, rel membujur sumbu X. Semua posisi kendaraan,
   kereta, palang, dan karakter PJL dibaca dari state logika yang sama. */
export function mX(x){return (x-360)/10;}
export function mZ(y){return (y-450)/10;}
S.renderer=null; S.scene=null; S.camera=null; S.sunLight=null; S.hemiLight=null;
S.barrierPivots=[]; S.signLamps=[];
S.interactables=[]; S.phoneMesh=null; S.phoneGlow=null; S.bookStampMesh=null;
S.panelLamps={}; S.panelBtnMats={}; S.markerSprite=null; S.markerRing=null; S.markerBeam=null; S.markerCone=null; S.bookGlow=null;
S.handsGroup=null; S.handFlag=null; S.handFlagMat=null; S.handBand=null; S.karetProj=null;
S.currentTarget=null; /* tidak dipakai lagi: tanpa membidik */
S.vehGroup=null; S.trainGroup=null; S.builtTrain=null; S.trainParts=null;
S.vehMeshes=[]; // {v, mesh}
S.nightLampLights=[]; S.windowMats=[]; S.cloudGroup=null; S.smokeGroup=null;
S.raycaster=null;
export const reducedMotion=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function mat3(color,rough,metal){
  return new THREE.MeshStandardMaterial({color:color,roughness:rough==null?0.85:rough,metalness:metal||0});
}
export function box3(parent,w,h,d,x,y,z,color,opts){
  opts=opts||{};
  var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),opts.mat||mat3(color,opts.rough,opts.metal));
  m.position.set(x,y,z);
  if(opts.rx)m.rotation.x=opts.rx; if(opts.ry)m.rotation.y=opts.ry; if(opts.rz)m.rotation.z=opts.rz;
  m.castShadow=opts.shadow!==false; m.receiveShadow=true;
  parent.add(m); return m;
}
export function cyl3(parent,r1,r2,h,x,y,z,color,opts){
  opts=opts||{};
  var m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,opts.seg||12),opts.mat||mat3(color,opts.rough,opts.metal));
  m.position.set(x,y,z);
  if(opts.rx)m.rotation.x=opts.rx; if(opts.ry)m.rotation.y=opts.ry; if(opts.rz)m.rotation.z=opts.rz;
  m.castShadow=opts.shadow!==false; m.receiveShadow=true;
  parent.add(m); return m;
}
export function sph3(parent,r,x,y,z,color,opts){
  opts=opts||{};
  var m=new THREE.Mesh(new THREE.SphereGeometry(r,opts.seg||14,opts.seg||11),opts.mat||mat3(color,opts.rough,opts.metal));
  m.position.set(x,y,z);
  if(opts.sx||opts.sy||opts.sz)m.scale.set(opts.sx||1,opts.sy||1,opts.sz||1);
  m.castShadow=opts.shadow!==false; m.receiveShadow=true;
  parent.add(m); return m;
}
export function textTexture(lines,bg,fg,w,h,fontPx){
  var c=document.createElement("canvas"); c.width=w||256; c.height=h||128;
  var g=c.getContext("2d");
  g.fillStyle=bg; g.fillRect(0,0,c.width,c.height);
  g.fillStyle=fg; g.textAlign="center"; g.textBaseline="middle";
  g.font="700 "+(fontPx||52)+"px 'Barlow Condensed',sans-serif";
  lines.forEach(function(t,i){
    g.fillText(t,c.width/2,c.height*(i+0.5)/lines.length);
  });
  var tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4;
  return tex;
}
export function glowSprite(color,scale){
  var c=document.createElement("canvas"); c.width=c.height=128;
  var g=c.getContext("2d");
  var grad=g.createRadialGradient(64,64,2,64,64,64);
  grad.addColorStop(0,"rgba(255,255,255,0.9)");
  grad.addColorStop(0.35,"rgba(255,255,255,0.35)");
  grad.addColorStop(1,"rgba(255,255,255,0)");
  g.fillStyle=grad; g.fillRect(0,0,128,128);
  var tex=new THREE.CanvasTexture(c);
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,color:color,transparent:true,opacity:0.85,depthWrite:false}));
  sp.scale.set(scale,scale,1);
  return sp;
}

export function buildStaticScene(){
  // ---- tanah & petak sawah ----
  var ground=new THREE.Mesh(new THREE.PlaneGeometry(460,460),mat3(0x6f9e5f,1));
  ground.rotation.x=-Math.PI/2; ground.position.y=-0.06; ground.receiveShadow=true;
  S.scene.add(ground);
  var plots=[
    [-52,-52,64,64,0x7fae62],[52,-52,64,64,0x86b368],[-52,54,64,66,0x74a45c],[54,56,62,62,0x9db45e],
    [-52,-14,64,14,0x8fbc72],[52,-14,64,14,0x7fae62],[-52,16,64,12,0xa8bd63],[52,15,64,12,0x86b368],
    [-30,-38,26,20,0xb9c46a],[32,38,24,18,0x6f9e5f]
  ];
  plots.forEach(function(p){
    var m=box3(S.scene,p[2],0.12,p[3],p[0],0,p[1],p[4],{shadow:false});
    m.receiveShadow=true;
  });
  // petak berair (pantulan langit)
  box3(S.scene,30,0.14,20,-34,0.02,34,0x7fb3a8,{shadow:false,rough:0.25,metal:0.1});
  // bukit jauh
  [[-120,-150,70,26],[30,-170,90,32],[130,-130,64,22],[-160,-40,60,20],[160,60,70,18]].forEach(function(h){
    sph3(S.scene,h[2],h[0],-h[2]+h[3],h[1],0x4d7a52,{shadow:false,sy:0.55,seg:20});
  });
  // awan
  S.cloudGroup=new THREE.Group(); S.scene.add(S.cloudGroup);
  var cloudMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,transparent:true,opacity:0.92});
  for(var ci=0;ci<9;ci++){
    var cl=new THREE.Group();
    var cx=-110+ci*27+(ci%3)*7, cy=42+(ci%4)*5, cz=-95+(ci%5)*34;
    for(var cj=0;cj<4;cj++)
      sph3(cl,5+((ci+cj)%3)*2,cj*5.5-8,(cj%2)*1.4,(cj%3)-1,0xffffff,{mat:cloudMat,shadow:false,sy:0.45});
    cl.position.set(cx,cy,cz); S.cloudGroup.add(cl);
  }

  // ---- jalan raya (sumbu Z) ----
  box3(S.scene,19,0.22,190,0,0.05,0,0x3a3f45,{shadow:false,rough:0.95});
  box3(S.scene,17.4,0.24,190,0,0.06,0,0x454b52,{shadow:false,rough:0.95});
  // bahu jalan & trotoar dekat perlintasan
  box3(S.scene,2.2,0.3,64,-10.6,0.08,0,0x9aa0a4,{shadow:false});
  box3(S.scene,2.2,0.3,64,10.6,0.08,0,0x9aa0a4,{shadow:false});
  // marka tepi
  box3(S.scene,0.4,0.06,190,-8.6,0.2,0,0xe8e4da,{shadow:false});
  box3(S.scene,0.4,0.06,190,8.6,0.2,0,0xe8e4da,{shadow:false});
  // marka tengah putus-putus
  var dashGeo=new THREE.BoxGeometry(0.55,0.06,2.8);
  var dashMat=mat3(0xf2f2ea,0.9);
  var dashes=new THREE.InstancedMesh(dashGeo,dashMat,40);
  var dummy=new THREE.Object3D(), di=0;
  for(var dz=-92;dz<=92&&di<40;dz+=5.2){
    if(dz>mZ(ZONE_TOP)-5&&dz<mZ(ZONE_BOT)+3) continue;
    dummy.position.set(0,0.2,dz); dummy.rotation.set(0,0,0); dummy.updateMatrix();
    dashes.setMatrixAt(di++,dummy.matrix);
  }
  dashes.count=di; dashes.receiveShadow=true; S.scene.add(dashes);
  // garis berhenti
  box3(S.scene,7.6,0.07,0.7,4.4,0.2,mZ(STOP_DOWN),0xffffff,{shadow:false});
  box3(S.scene,7.6,0.07,0.7,-4.4,0.2,mZ(STOP_UP),0xffffff,{shadow:false});
  // panel beton perlintasan
  box3(S.scene,19,0.34,mZ(ZONE_BOT)-mZ(ZONE_TOP),0,0.1,(mZ(ZONE_TOP)+mZ(ZONE_BOT))/2,0x565d63,{shadow:false,rough:0.9});

  // ---- rel ganda (sumbu X) ----
  TRACK_Y.forEach(function(ty){
    var tz=mZ(ty);
    box3(S.scene,190,0.5,6.8,0,0.12,tz,0x6e6257,{shadow:false,rough:1});       // balas
    box3(S.scene,190,0.56,5.6,0,0.14,tz,0x7d7062,{shadow:false,rough:1});
    var slGeo=new THREE.BoxGeometry(0.55,0.22,3.4);
    var sleepers=new THREE.InstancedMesh(slGeo,mat3(0x4a3b2c,1),120);
    var si=0;
    for(var sx=-94;sx<=94&&si<120;sx+=1.6){
      dummy.position.set(sx,0.48,tz); dummy.rotation.set(0,0,0); dummy.updateMatrix();
      sleepers.setMatrixAt(si++,dummy.matrix);
    }
    sleepers.count=si; sleepers.receiveShadow=true; S.scene.add(sleepers);
    [-0.78,0.78].forEach(function(off){
      box3(S.scene,190,0.3,0.2,0,0.68,tz+off,0xb9bec6,{shadow:false,rough:0.32,metal:0.9});
    });
  });
  // portal listrik aliran atas (KRL) + kawat kontak
  [-30,30].forEach(function(px){
    cyl3(S.scene,0.22,0.28,7.6,px,3.8,-9.5,0x5a6068,{rough:0.6,metal:0.5});
    cyl3(S.scene,0.22,0.28,7.6,px,3.8,9.5,0x5a6068,{rough:0.6,metal:0.5});
    box3(S.scene,0.3,0.35,19.6,px,7.4,0,0x5a6068,{rough:0.6,metal:0.5});
  });
  var wireMat=new THREE.LineBasicMaterial({color:0x2c3036});
  TRACK_Y.forEach(function(ty){
    var pts=[new THREE.Vector3(-95,6.9,mZ(ty)),new THREE.Vector3(95,6.9,mZ(ty))];
    S.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),wireMat));
  });
  // tiang listrik sepanjang jalan + kabel
  var poleTops=[];
  for(var pz=-56;pz<=56;pz+=16){
    if(Math.abs(pz)<13) continue;
    cyl3(S.scene,0.18,0.24,9,12.6,4.5,pz,0x6b5138,{rough:1});
    box3(S.scene,2.6,0.22,0.22,12.6,8.5,pz,0x6b5138,{});
    poleTops.push(pz);
  }
  [-1.1,1.1].forEach(function(off){
    var pts=poleTops.map(function(z){return new THREE.Vector3(12.6+off,8.55,z);});
    S.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),wireMat));
  });
  // lampu jalan dekat perlintasan
  [[-11.5,-16],[11.5,16]].forEach(function(p){
    cyl3(S.scene,0.14,0.18,7.6,p[0],3.8,p[1],0x444a50,{rough:0.6,metal:0.5});
    box3(S.scene,p[0]<0?2.4:-2.4,0.18,0.18,p[0]+(p[0]<0?1.1:-1.1),7.55,p[1],0x444a50,{});
    var bulbMat=new THREE.MeshStandardMaterial({color:0xfff2c4,emissive:0xffd98a,emissiveIntensity:0});
    sph3(S.scene,0.34,p[0]+(p[0]<0?2.2:-2.2),7.35,p[1],0xfff2c4,{mat:bulbMat,shadow:false});
    var pl=new THREE.PointLight(0xffd98a,0,34,1.6);
    pl.position.set(p[0]+(p[0]<0?2.2:-2.2),7.2,p[1]); S.scene.add(pl);
    S.nightLampLights.push({light:pl,mat:bulbMat,max:60});
  });

  buildBuildings();
  buildTrees();
  buildAndreas(mX(492),mZ(318),Math.PI);   // kanan-atas, menghadap kendaraan turun
  buildAndreas(mX(228),mZ(584),0);          // kiri-bawah, menghadap kendaraan naik
  buildBarrier(mX(472),mZ(ZONE_TOP-14),-1); // menutup jalur turun
  buildBarrier(mX(248),mZ(ZONE_BOT+14),1);  // menutup jalur naik
  buildPosInterior();
  buildHands();
}

export function roofPyramid(parent,w,h,d,x,y,z,color){
  var m=new THREE.Mesh(new THREE.ConeGeometry(1,h,4),mat3(color,0.9));
  m.scale.set(w*0.72,1,d*0.72); m.rotation.y=Math.PI/4;
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true;
  parent.add(m); return m;
}
export function building(x,z,w,h,d,wall,roof,signLines,signBg){
  var g=new THREE.Group(); g.position.set(x,0,z); S.scene.add(g);
  box3(g,w,h,d,0,h/2,0,wall,{rough:0.95});
  roofPyramid(g,w+1.6,h*0.55,d+1.6,0,h+h*0.27,0,roof);
  // jendela menyala malam hari
  var wm=new THREE.MeshStandardMaterial({color:0x9fd4e8,roughness:0.25,metalness:0.1,emissive:0xffc266,emissiveIntensity:0});
  S.windowMats.push(wm);
  var nw=Math.max(2,Math.floor(w/3));
  for(var i=0;i<nw;i++){
    var wx=-w/2+(i+0.5)*(w/nw);
    box3(g,1.5,1.7,0.14,wx,h*0.55,-d/2-0.05,0x9fd4e8,{mat:wm,shadow:false});
    box3(g,1.5,1.7,0.14,wx,h*0.55,d/2+0.05,0x9fd4e8,{mat:wm,shadow:false});
  }
  box3(g,1.7,h*0.62,0.16,w*0.28,h*0.31,-d/2-0.06,0x7a4a2b,{shadow:false});
  if(signLines){
    var tex=textTexture(signLines,signBg||"#0e6b4f","#ffffff",512,128,64);
    var sign=new THREE.Mesh(new THREE.PlaneGeometry(w*0.92,1.7),
      new THREE.MeshStandardMaterial({map:tex,roughness:0.8}));
    sign.position.set(0,h-0.4,-d/2-0.12); sign.rotation.y=Math.PI; g.add(sign);
    var sign2=sign.clone(); sign2.position.z=d/2+0.12; sign2.rotation.y=0; g.add(sign2);
  }
  return g;
}
export function buildBuildings(){
  // rumah warga barat laut + warung kopi timur laut
  building(-26,-30,10,5,8,0xe6ddc8,0xa44a32,null);
  building(26,-29,10.5,4.8,8,0xe8d9b8,0x22577a,["WARUNG KOPI"],"#22577a");
  building(-27,27,9,4.6,7.5,0xdfe4da,0x7a4a2b,null);
  building(30,34,10,5.2,8,0xe2d4c2,0x8c5a3c,null);
  building(-34,-8,9,4.6,7,0xe8e0cc,0x5d7a4a,null);
  building(36,-6,9.5,5,7.5,0xded8c8,0xa44a32,null);
  // musholla kecil barat daya: kubah + menara
  var mu=new THREE.Group(); mu.position.set(-25,0,40); S.scene.add(mu);
  box3(mu,8,4.6,8,0,2.3,0,0xf2f2ea,{rough:0.95});
  var dome=sph3(mu,3.4,0,4.6,0,0x2e8b6e,{sy:0.85});
  dome.scale.y=0.85;
  cyl3(mu,0.7,0.9,9.5,5.2,4.75,3.4,0xf2f2ea,{});
  var mroof=new THREE.Mesh(new THREE.ConeGeometry(1.25,2.4,10),mat3(0x2e8b6e,0.85));
  mroof.position.set(5.2,10.7,3.4); mroof.castShadow=true; mu.add(mroof);
  var wm=new THREE.MeshStandardMaterial({color:0x9fd4e8,roughness:0.25,emissive:0xffc266,emissiveIntensity:0});
  S.windowMats.push(wm);
  box3(mu,1.6,2.6,0.14,0,2.2,-4.06,0x9fd4e8,{mat:wm,shadow:false});
}
export function buildTrees(){
  var seed=7;
  function rnd(){ seed=(seed*16807)%2147483647; return seed/2147483647; }
  var greens=[0x2e6b3e,0x3a7d4b,0x4a8a4f,0x35704a,0x5d9a52];
  var placed=0,tries=0;
  while(placed<46&&tries<400){
    tries++;
    var x=-62+rnd()*124, z=-62+rnd()*124;
    if(Math.abs(x)<14.5) continue;                       // jalan
    if(Math.abs(z-mZ(TRACK_Y[0]))<8||Math.abs(z-mZ(TRACK_Y[1]))<8) continue; // rel
    if(Math.abs(x-23.5)<10&&Math.abs(z-21.5)<9) continue; // pos
    if(Math.abs(x+26)<8&&Math.abs(z+30)<7) continue;
    if(Math.abs(x-26)<8&&Math.abs(z+29)<7) continue;
    var s=0.8+rnd()*0.9, g=new THREE.Group();
    g.position.set(x,0,z); S.scene.add(g);
    cyl3(g,0.22*s,0.34*s,2.4*s,0,1.2*s,0,0x6b4a2e,{rough:1});
    var col=greens[Math.floor(rnd()*greens.length)];
    if(rnd()<0.3){
      var cone=new THREE.Mesh(new THREE.ConeGeometry(2.1*s,5.2*s,9),mat3(col,0.95));
      cone.position.y=4.6*s; cone.castShadow=true; g.add(cone);
    }else{
      sph3(g,2.3*s,0,4.1*s,0,col,{rough:0.95});
      sph3(g,1.6*s,1.2*s,3.2*s,0.6*s,col,{rough:0.95});
      sph3(g,1.4*s,-1.2*s,3.4*s,-0.5*s,greens[Math.floor(rnd()*greens.length)],{rough:0.95});
    }
    placed++;
  }
  // semak dekat perlintasan
  [[-14,-14],[14.5,-15],[-14.5,15],[15,13.5],[-16,8],[16.5,-8]].forEach(function(p){
    sph3(S.scene,1.15,p[0],0.8,p[1],0x3a7d4b,{rough:0.95,sy:0.75});
  });
}
export function buildAndreas(x,z,faceY){
  var g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=faceY; S.scene.add(g);
  cyl3(g,0.16,0.2,6.4,0,3.2,0,0x444a50,{rough:0.6,metal:0.5});
  // papan silang Andreas merah-putih
  var boardTex=textTexture([""],"#ffffff","#c0272d",256,64,10);
  var bg=boardTex.image.getContext("2d");
  bg.strokeStyle="#c0272d"; bg.lineWidth=14; bg.strokeRect(4,4,248,56);
  boardTex.needsUpdate=true;
  var boardMat=new THREE.MeshStandardMaterial({map:boardTex,roughness:0.7});
  [0.62,-0.62].forEach(function(rz){
    var b=box3(g,4.6,0.85,0.14,0,6.15,0,0xffffff,{mat:boardMat});
    b.rotation.z=rz;
  });
  // kotak lampu ganda
  box3(g,3.1,1.5,0.8,0,4.35,0,0x22262b,{rough:0.7});
  [-0.82,0.82].forEach(function(off,i){
    var lm=new THREE.MeshStandardMaterial({color:0x5c1a20,emissive:0xff2233,emissiveIntensity:0,roughness:0.4});
    sph3(g,0.52,off,4.35,-0.42,0x5c1a20,{mat:lm,shadow:false,sy:1,sz:0.55});
    cyl3(g,0.6,0.66,0.55,off,4.72,-0.5,0x22262b,{rx:Math.PI/2.6,shadow:false});
    var glow=glowSprite(0xff3344,3.4); glow.position.set(off,4.35,-0.8); glow.visible=false; g.add(glow);
    S.signLamps.push({mat:lm,glow:glow,phase:i});
  });
  // papan kecil JPL
  var jplTex=textTexture(["JPL 147"],"#17302a","#ffcf3f",256,96,58);
  var jp=new THREE.Mesh(new THREE.PlaneGeometry(2.4,0.9),
    new THREE.MeshStandardMaterial({map:jplTex,roughness:0.8,side:THREE.DoubleSide}));
  jp.position.set(0,3.1,-0.1); jp.rotation.y=Math.PI; g.add(jp);
}
export function buildBarrier(x,z,sign){
  var g=new THREE.Group(); g.position.set(x,0,z); S.scene.add(g);
  box3(g,1.7,2.5,1.4,0,1.25,0,0xe8e4da,{rough:0.8});          // mesin palang
  box3(g,1.74,0.55,1.44,0,1.7,0,0xc0272d,{shadow:false});
  box3(g,1.9,0.35,1.6,0,0.18,0,0x9aa0a4,{shadow:false});
  var lm=new THREE.MeshStandardMaterial({color:0x5c1a20,emissive:0xff2233,emissiveIntensity:0,roughness:0.4});
  sph3(g,0.34,0,2.85,0,0x5c1a20,{mat:lm,shadow:false});
  var glow=glowSprite(0xff3344,2.6); glow.position.set(0,2.85,0); glow.visible=false; g.add(glow);
  S.signLamps.push({mat:lm,glow:glow,phase:sign>0?0:1});
  var pivot=new THREE.Group(); pivot.position.set(0,2.35,0); g.add(pivot);
  cyl3(pivot,0.42,0.42,0.9,0,0,0,0x22262b,{rx:Math.PI/2});
  var segLen=11.7/6;
  for(var i=0;i<6;i++){
    box3(pivot,segLen,0.34,0.2,sign*(i+0.5)*segLen,0,0,i%2===0?0xe63946:0xffffff,{rough:0.6});
  }
  box3(pivot,1.1,0.9,0.5,-sign*1.0,0,0,0x3a3f45,{});           // pemberat
  var tipMat=new THREE.MeshStandardMaterial({color:0x5c1a20,emissive:0xff2233,emissiveIntensity:0});
  sph3(pivot,0.3,sign*11.7,0,0,0x5c1a20,{mat:tipMat,shadow:false});
  var tipGlow=glowSprite(0xff3344,2.2); tipGlow.position.set(sign*11.7,0,0); tipGlow.visible=false; pivot.add(tipGlow);
  S.signLamps.push({mat:tipMat,glow:tipGlow,phase:sign>0?1:0});
  S.barrierPivots.push({pivot:pivot,sign:sign,lift:0});
}

/* ============ Interior pos jaga + panel + tangan pemain ============ */
S.hitMat=null;
export function addInteract(root,action,label){
  root.traverse(function(o){ o.userData.interact={action:action,label:label}; });
  S.interactables.push(root);
  return root;
}
export function hitBox(parent,w,h,d,x,y,z,action,label){
  if(!S.hitMat) S.hitMat=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false});
  var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),S.hitMat);
  m.position.set(x,y,z); parent.add(m);
  return addInteract(m,action,label);
}
export function labelPlane(parent,text,w,h,x,y,z,ry,bg,fg){
  var tex=textTexture([text],bg||"#17302a",fg||"#ffffff",512,128,64);
  var m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshStandardMaterial({map:tex,roughness:0.75}));
  m.position.set(x,y,z); m.rotation.y=ry||0; parent.add(m);
  return m;
}
export function buildPosInterior(){
  var g=new THREE.Group(); S.scene.add(g);
  var wall=0xf0e9d6, wallIn=0xf6efdc, trim=0x0e6b4f;
  /* lantai + apron beton */
  box3(g,13,0.24,10.5,23.5,0.02,21.5,0x9aa0a4,{shadow:false,rough:0.95});
  box3(g,10.8,0.3,8.3,23.5,0.1,21.5,0xcbbfa5,{shadow:false,rough:0.9});
  /* dinding barat (jendela besar menghadap perlintasan) */
  box3(g,0.35,2.2,8.5,18,1.1,21.5,wall,{rough:0.95});
  box3(g,0.35,1.0,8.5,18,5.1,21.5,wall,{rough:0.95});
  box3(g,0.35,2.4,1.75,18,3.4,18.12,wall,{rough:0.95});
  box3(g,0.35,2.4,1.75,18,3.4,24.88,wall,{rough:0.95});
  /* dinding utara (pintu + jendela) */
  box3(g,1.8,5.6,0.35,18.9,2.8,17.25,wall,{rough:0.95});
  box3(g,0.4,5.6,0.35,23.8,2.8,17.25,wall,{rough:0.95});
  box3(g,1.0,5.6,0.35,28.5,2.8,17.25,wall,{rough:0.95});
  box3(g,3.8,1.3,0.35,21.7,4.95,17.25,wall,{rough:0.95});
  box3(g,4.0,2.2,0.35,26,1.1,17.25,wall,{rough:0.95});
  box3(g,4.0,1.0,0.35,26,5.1,17.25,wall,{rough:0.95});
  /* dinding timur + selatan */
  box3(g,0.35,5.6,8.5,29,2.8,21.5,wall,{rough:0.95});
  box3(g,11,5.6,0.35,23.5,2.8,25.75,wall,{rough:0.95});
  /* plafon + atap */
  box3(g,11.2,0.22,8.7,23.5,5.62,21.5,0xe8e0cc,{rough:0.95});
  roofPyramid(g,13.2,3.0,10.7,23.5,7.15,21.5,0x0e6b4f);
  /* lis merah + papan nama luar */
  box3(g,0.14,0.7,8.6,17.78,0.75,21.5,0xc0272d,{shadow:false});
  box3(g,11.1,0.7,0.14,23.5,0.75,17.03,0xc0272d,{shadow:false});
  labelPlane(g,"POS JPL 147",6.4,1.25,23.5,5.0,17.02,Math.PI,"#0e6b4f","#ffffff");
  labelPlane(g,"POS JPL 147",5.6,1.1,17.78,5.05,21.5,-Math.PI/2,"#0e6b4f","#ffffff");
  /* kaca + kusen jendela */
  var glassMat=new THREE.MeshStandardMaterial({color:0xbfe3f2,transparent:true,opacity:0.18,roughness:0.15,metalness:0.1,side:THREE.DoubleSide,depthWrite:false});
  var gw=new THREE.Mesh(new THREE.PlaneGeometry(5.0,2.4),glassMat);
  gw.position.set(18,3.4,21.5); gw.rotation.y=Math.PI/2; g.add(gw);
  var gn=new THREE.Mesh(new THREE.PlaneGeometry(4.0,2.4),glassMat);
  gn.position.set(26,3.4,17.25); g.add(gn);
  [19.0,20.25,21.5,22.75,24.0].forEach(function(z){
    box3(g,0.16,2.5,0.16,18,3.4,z,trim,{shadow:false});
  });
  box3(g,0.16,0.16,5.1,18,4.62,21.5,trim,{shadow:false});
  box3(g,0.16,0.16,5.1,18,2.18,21.5,trim,{shadow:false});
  [24.0,25.33,26.66,28.0].forEach(function(x){
    box3(g,0.16,2.5,0.16,x,3.4,17.25,trim,{shadow:false});
  });
  /* daun pintu terbuka menempel dinding luar */
  var door=box3(g,3.4,4.25,0.14,18.55,2.12,16.92,0x7a4a2b,{rough:0.85});
  box3(g,2.2,1.5,0.06,18.55,3.3,16.83,0x9fd4e8,{shadow:false,rough:0.25});
  sph3(g,0.13,19.95,2.1,16.8,0xd8dee2,{shadow:false,rough:0.3,metal:0.8});
  /* lampu plafon + cahaya interior */
  cyl3(g,0.5,0.7,0.35,23.5,5.35,21.5,0xfff2c4,{shadow:false});
  var inLight=new THREE.PointLight(0xffe2b0,42,26,1.7);
  inLight.position.set(23.5,4.8,21.5); g.add(inLight);

  /* ---- meja panel ---- */
  var desk=new THREE.Group(); g.add(desk);
  box3(desk,2.2,2.3,6.4,19.5,1.15,21.8,0x33544a,{rough:0.8});
  box3(desk,2.45,0.18,6.65,19.5,2.38,21.8,0x7a4a2b,{rough:0.7});
  var console1=box3(desk,0.32,2.5,4.6,18.95,3.45,20.95,0x17302a,{rough:0.55});
  console1.rotation.z=0.36;
  /* papan indikator */
  box3(desk,0.18,1.15,4.9,18.55,4.95,20.95,0x10241f,{rough:0.6});
  var lampDefs=[
    ["kaBarat","KA BARAT",19.35],["kaTimur","KA TIMUR",20.55],
    ["tertutup","TERTUTUP",21.75],["listrik","LISTRIK",22.95]
  ];
  lampDefs.forEach(function(d){
    var lm=new THREE.MeshStandardMaterial({color:0x3a3f45,emissive:0xffb627,emissiveIntensity:0,roughness:0.4});
    sph3(desk,0.21,18.72,4.82,d[2],0x3a3f45,{mat:lm,shadow:false});
    S.panelLamps[d[0]]=lm;
    labelPlane(desk,d[1],1.12,0.34,18.66,5.28,d[2],Math.PI/2,"#10241f","#ffcf3f");
  });
  /* empat tombol besar: SIRINE biru, TUTUP merah, STOP kuning, BUKA hijau */
  var btnDefs=[
    ["sirene","SIRINE",0x22577a,0x3399ff,22.6],
    ["tutup","TUTUP",0xc0272d,0xff2233,21.5],
    ["stop","STOP",0xd9a514,0xffb627,20.4],
    ["buka","BUKA",0x0e7a4c,0x22c55e,19.3]
  ];
  btnDefs.forEach(function(d){
    var bm=new THREE.MeshStandardMaterial({color:d[2],emissive:d[3],emissiveIntensity:0.35,roughness:0.4});
    S.panelBtnMats[d[0]]=bm;
    cyl3(desk,0.42,0.48,0.3,19.42,3.28,d[4],d[2],{mat:bm,rz:-1.21,shadow:false,seg:20});
    labelPlane(desk,d[1],1.05,0.4,19.58,4.02,d[4],Math.PI/2,"#10241f","#ffffff");
    hitBox(desk,1.7,1.9,1.12,19.75,3.45,d[4],d[0],"Tekan "+d[1]);
  });

  /* ---- telepon merah ---- */
  var phone=new THREE.Group(); phone.position.set(19.9,2.47,24.35); phone.rotation.y=0.5; g.add(phone);
  box3(phone,1.15,0.42,1.5,0,0.21,0,0xc0272d,{rough:0.45});
  var dial=cyl3(phone,0.34,0.34,0.12,0,0.48,0.18,0xf2f2ea,{rx:0.5,shadow:false});
  box3(phone,0.34,0.3,1.55,0,0.62,-0.1,0xa4133c,{rough:0.45}); /* gagang */
  sph3(phone,0.26,0,0.62,0.62,0xa4133c,{shadow:false});
  sph3(phone,0.26,0,0.62,-0.82,0xa4133c,{shadow:false});
  S.phoneMesh=phone;
  S.phoneGlow=glowSprite(0xff3344,2.6); S.phoneGlow.position.set(0,0.9,0); S.phoneGlow.visible=false; phone.add(S.phoneGlow);
  hitBox(g,1.9,1.8,1.9,19.9,3.1,24.35,"phone","Angkat telepon PPKA");

  /* ---- buku dinas ---- */
  var book=new THREE.Group(); book.position.set(20.05,2.5,23.45); book.rotation.y=-0.35; g.add(book);
  box3(book,1.7,0.12,1.25,0,0.02,0,0x17302a,{shadow:false});
  var pageL=box3(book,0.8,0.07,1.12,-0.4,0.12,0,0xfdfaf0,{shadow:false});
  pageL.rotation.z=0.09;
  var pageR=box3(book,0.8,0.07,1.12,0.4,0.12,0,0xfdfaf0,{shadow:false});
  pageR.rotation.z=-0.09;
  for(var li=0;li<4;li++){
    box3(book,0.62,0.02,0.07,-0.4,0.17,-0.36+li*0.24,0x8aa39a,{shadow:false});
    box3(book,0.62,0.02,0.07,0.4,0.17,-0.36+li*0.24,0x8aa39a,{shadow:false});
  }
  S.bookStampMesh=labelPlane(book,"TERCATAT",0.95,0.34,0.38,0.22,0.28,0,"rgba(0,0,0,0)","#c0272d");
  S.bookStampMesh.rotation.x=-Math.PI/2; S.bookStampMesh.visible=false; S.bookStampMesh.material.transparent=true;
  cyl3(book,0.05,0.05,0.85,0.95,0.14,0.3,0x22577a,{rz:Math.PI/2.3,shadow:false}); /* pulpen */
  hitBox(g,1.9,1.6,1.7,20.05,3.0,23.45,"book","Catat buku dinas");
  S.bookGlow=glowSprite(0xffd60a,2.6); S.bookGlow.position.set(20.05,3.7,23.45); S.bookGlow.visible=false; g.add(S.bookGlow);

  /* ---- jadwal kertas di dinding ---- */
  function jadwalPaper(x,y,z,ry){
    var c=document.createElement("canvas"); c.width=256; c.height=340;
    var ctx=c.getContext("2d");
    ctx.fillStyle="#fdfaf0"; ctx.fillRect(0,0,256,340);
    ctx.fillStyle="#17302a"; ctx.textAlign="center";
    ctx.font="700 30px 'Barlow Condensed',sans-serif";
    ctx.fillText("JADWAL KA",128,42); ctx.fillText("JPL 147",128,76);
    ctx.font="600 25px Barlow,sans-serif"; ctx.textAlign="left";
    ctx.fillText("07.14  Commuter",22,132);
    ctx.fillText("07.28  Jarak Jauh",22,182);
    ctx.fillText("07.42  Peti Kemas",22,232);
    ctx.fillStyle="#c0272d"; ctx.font="700 22px Barlow,sans-serif";
    ctx.fillText("Waspada Semboyan 21!",22,292);
    var tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
    var m=new THREE.Mesh(new THREE.PlaneGeometry(1.9,2.5),
      new THREE.MeshStandardMaterial({map:tex,roughness:0.9}));
    m.position.set(x,y,z); m.rotation.y=ry; g.add(m);
    return m;
  }
  jadwalPaper(18.9,3.55,17.46,0);
  hitBox(g,1.9,2.7,0.7,18.9,3.55,17.6,"jadwal","Baca jadwal KA");

  /* poster semboyan + jam dinding */
  labelPlane(g,"S.3 BERHENTI · HIJAU AMAN",4.6,0.9,28.78,4.2,21.5,-Math.PI/2,"#17302a","#ffcf3f");
  var clockFace=cyl3(g,0.75,0.75,0.14,23.5,4.5,25.5,0xfdfaf0,{rx:Math.PI/2,shadow:false});
  cyl3(g,0.82,0.82,0.1,23.5,4.5,25.56,0x17302a,{rx:Math.PI/2,shadow:false});

  /* ---- dispenser + galon ---- */
  var disp=new THREE.Group(); disp.position.set(28.15,0,24.75); g.add(disp);
  box3(disp,1.25,2.5,1.25,0,1.25,0,0xd8dee2,{rough:0.5});
  box3(disp,1.0,0.7,0.14,0,1.95,-0.66,0x22577a,{shadow:false});
  sph3(disp,0.13,-0.28,1.62,-0.7,0xc0272d,{shadow:false});
  sph3(disp,0.13,0.28,1.62,-0.7,0x22577a,{shadow:false});
  var gallonMat=new THREE.MeshStandardMaterial({color:0x7fc4e8,transparent:true,opacity:0.75,roughness:0.2});
  cyl3(disp,0.52,0.58,1.5,0,3.3,0,0x7fc4e8,{mat:gallonMat,seg:16});
  cyl3(disp,0.2,0.34,0.45,0,4.25,0,0x7fc4e8,{mat:gallonMat,seg:12});
  hitBox(g,1.7,4.6,1.7,28.15,2.3,24.75,"dispenser","Dispenser air");

  /* ---- kabinet + rice cooker + mug ---- */
  box3(g,4.4,2.1,1.5,24.6,1.05,24.85,0x8a6a48,{rough:0.85});
  var rc=new THREE.Group(); rc.position.set(23.6,2.1,24.8); g.add(rc);
  cyl3(rc,0.72,0.78,0.95,0,0.48,0,0xf2f2ea,{rough:0.4,seg:18});
  sph3(rc,0.72,0,0.95,0,0xd8dee2,{sy:0.45,rough:0.4});
  box3(rc,0.5,0.22,0.14,0,0.55,-0.78,0xc0272d,{shadow:false});
  hitBox(g,1.9,1.9,1.9,23.6,2.9,24.8,"ricecooker","Rice cooker");
  cyl3(g,0.24,0.2,0.5,25.6,2.35,24.7,0xe86a17,{shadow:false}); /* mug */

  /* ---- kardus mi instan ---- */
  var kardus=new THREE.Group(); kardus.position.set(26.9,0,24.9); kardus.rotation.y=0.18; g.add(kardus);
  box3(kardus,1.9,1.25,1.5,0,0.62,0,0xb98a56,{rough:0.95});
  box3(kardus,1.75,1.15,1.4,0.08,1.82,0,0xc49a64,{rough:0.95});
  labelPlane(kardus,"MI INSTAN",1.5,0.55,0,0.68,-0.77,Math.PI,"#b98a56","#7a2b12");
  labelPlane(kardus,"MI INSTAN",1.4,0.5,0.08,1.86,-0.72,Math.PI,"#c49a64","#7a2b12");
  hitBox(g,2.2,2.8,2.0,26.9,1.4,24.9,"kardus","Kardus mi instan");

  /* ---- APAR dekat pintu ---- */
  var apar=new THREE.Group(); apar.position.set(23.55,0,17.85); g.add(apar);
  cyl3(apar,0.34,0.38,1.5,0,0.75,0,0xc0272d,{rough:0.4,seg:14});
  cyl3(apar,0.1,0.1,0.4,0,1.68,0,0x22262b,{shadow:false});
  box3(apar,0.55,0.5,0.08,0,0.85,-0.37,0xfdfaf0,{shadow:false});
  hitBox(g,1.2,2.2,1.2,23.55,1.1,17.85,"apar","APAR");

  /* ---- bendera semboyan cadangan di sudut ---- */
  var flagStand=new THREE.Group(); flagStand.position.set(28.25,0,18.15); g.add(flagStand);
  cyl3(flagStand,0.4,0.5,0.5,0,0.25,0,0x33544a,{});
  [[-0.22,0xef233c],[0.22,0x22c55e]].forEach(function(f){
    var pole=cyl3(flagStand,0.045,0.045,3.4,f[0],2.1,0,0x7a4a2b,{shadow:false});
    pole.rotation.z=f[0]*0.55;
    var fl=new THREE.Mesh(new THREE.PlaneGeometry(1.05,0.7),
      new THREE.MeshStandardMaterial({color:f[1],roughness:0.85,side:THREE.DoubleSide}));
    fl.position.set(f[0]+(f[0]<0?-0.72:0.72),3.35,0); fl.castShadow=true; flagStand.add(fl);
  });
  hitBox(g,2.4,4.0,1.4,28.25,2.0,18.15,"bendera","Bendera semboyan");

  /* kursi + HT di meja */
  var chair=new THREE.Group(); chair.position.set(21.8,0,24.1); chair.rotation.y=-Math.PI/2+0.4; g.add(chair);
  box3(chair,1.35,0.16,1.35,0,1.35,0,0x7a4a2b,{rough:0.85});
  box3(chair,1.35,1.7,0.16,0,2.35,-0.62,0x7a4a2b,{rough:0.85});
  [[-0.55,-0.55],[0.55,-0.55],[-0.55,0.55],[0.55,0.55]].forEach(function(p){
    cyl3(chair,0.07,0.07,1.35,p[0],0.67,p[1],0x5d4028,{shadow:false});
  });
  box3(g,0.42,0.95,0.3,20.15,2.95,20.1,0x22262b,{rough:0.6}); /* HT */
  cyl3(g,0.035,0.035,0.85,20.02,3.8,20.1,0x22262b,{shadow:false});

  /* ---- cicak di plafon ---- */
  var cicak=new THREE.Group(); cicak.position.set(24.6,5.46,20.2); cicak.rotation.y=0.7; g.add(cicak);
  var cicakMat=mat3(0xd8cdb4,0.9);
  var cbody=sph3(cicak,0.3,0,0,0,0xd8cdb4,{mat:cicakMat,shadow:false});
  cbody.scale.set(0.55,0.28,1.5);
  sph3(cicak,0.17,0,0,0.52,0xd8cdb4,{mat:cicakMat,shadow:false}).scale.set(0.8,0.4,1);
  for(var ci=0;ci<4;ci++){
    var tailSeg=cyl3(cicak,0.055-ci*0.011,0.045-ci*0.011,0.42,Math.sin(ci*0.9)*0.12,0,-0.55-ci*0.38,0xd8cdb4,{mat:cicakMat,rx:Math.PI/2,shadow:false});
  }
  [[-0.3,0.35],[0.3,0.35],[-0.3,-0.35],[0.3,-0.35]].forEach(function(p){
    var leg=cyl3(cicak,0.035,0.035,0.5,p[0],0,p[1],0xd8cdb4,{mat:cicakMat,rz:Math.PI/2,shadow:false});
  });
  hitBox(g,1.8,0.9,2.6,24.6,5.2,20.2,"cicak","Cicak di plafon");

  /* bangku + jalan setapak ke titik awas */
  box3(g,4.6,0.22,7.5,14.6,0.06,14.6,0xb9b2a2,{shadow:false,rough:1});
  box3(g,3.4,0.18,1.1,15.8,0.85,17.6,0x7a4a2b,{rough:0.9});
  box3(g,0.22,0.85,1.0,14.4,0.42,17.6,0x5d4028,{shadow:false});
  box3(g,0.22,0.85,1.0,17.2,0.42,17.6,0x5d4028,{shadow:false});

  /* penanda target tugas: tiang cahaya tembus dinding + panah melayang + cincin */
  S.markerSprite=glowSprite(0xffd60a,3.2); S.markerSprite.visible=false; S.scene.add(S.markerSprite);
  S.markerBeam=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.55,15,14,1,true),
    new THREE.MeshBasicMaterial({color:0xffd60a,transparent:true,opacity:0.32,depthWrite:false,depthTest:false,side:THREE.DoubleSide}));
  S.markerBeam.renderOrder=998; S.markerBeam.visible=false; S.scene.add(S.markerBeam);
  S.markerCone=new THREE.Mesh(new THREE.ConeGeometry(0.85,1.7,4),
    new THREE.MeshBasicMaterial({color:0xffd60a,depthTest:false,transparent:true,opacity:0.95}));
  S.markerCone.rotation.x=Math.PI; S.markerCone.renderOrder=999; S.markerCone.visible=false; S.scene.add(S.markerCone);
  S.markerRing=new THREE.Mesh(new THREE.RingGeometry(1.5,1.85,40),
    new THREE.MeshBasicMaterial({color:0xffd60a,transparent:true,opacity:0.8,side:THREE.DoubleSide,depthWrite:false}));
  S.markerRing.rotation.x=-Math.PI/2; S.markerRing.visible=false; S.scene.add(S.markerRing);
}

/* tangan pemain (viewmodel): kanan pegang karet gelang, kiri bendera */
export function buildHands(){
  S.handsGroup=new THREE.Group();
  S.handsGroup.position.set(0,-0.66,-1.25);
  S.handsGroup.scale.setScalar(0.52);
  S.camera.add(S.handsGroup);
  var skin=0xc98a5e, sleeve=0x7fb2d9;
  /* tangan kanan + karet gelang */
  var hr=new THREE.Group(); hr.position.set(0.54,-0.1,0); hr.rotation.set(0.25,-0.35,0.15); S.handsGroup.add(hr);
  var armR=cyl3(hr,0.13,0.16,0.85,0.16,-0.34,0.34,sleeve,{rx:1.15,rz:-0.5,shadow:false});
  box3(hr,0.3,0.16,0.34,0.02,-0.1,0.1,0xe86a17,{shadow:false}); /* manset rompi */
  var handR=sph3(hr,0.17,0,0,0,skin,{shadow:false,rough:0.65});
  handR.scale.set(0.9,0.75,1.15);
  box3(hr,0.09,0.09,0.3,-0.1,0.1,-0.14,skin,{shadow:false});  /* telunjuk */
  box3(hr,0.09,0.09,0.26,0.13,0.08,-0.1,skin,{shadow:false}); /* ibu jari */
  S.handBand=new THREE.Mesh(new THREE.TorusGeometry(0.13,0.02,8,26),mat3(0xd9b36a,0.7));
  S.handBand.position.set(0.01,0.12,-0.2); S.handBand.scale.set(1.45,1,1);
  S.handBand.rotation.set(0.5,0.25,0.2); hr.add(S.handBand);
  /* tangan kiri + bendera semboyan */
  S.handFlag=new THREE.Group(); S.handFlag.position.set(-0.72,-0.42,0.08); S.handsGroup.add(S.handFlag);
  cyl3(S.handFlag,0.13,0.16,0.8,-0.14,-0.3,0.32,sleeve,{rx:1.15,rz:0.5,shadow:false});
  var handL=sph3(S.handFlag,0.17,0,0,0,skin,{shadow:false,rough:0.65});
  handL.scale.set(0.9,0.75,1.15);
  cyl3(S.handFlag,0.028,0.028,1.15,0,0.42,-0.05,0x7a4a2b,{rz:0.22,shadow:false});
  S.handFlagMat=new THREE.MeshStandardMaterial({color:0x22c55e,roughness:0.85,side:THREE.DoubleSide});
  var fl=new THREE.Mesh(new THREE.PlaneGeometry(0.52,0.36,6,1),S.handFlagMat);
  fl.position.set(0.17,0.82,-0.05); fl.rotation.z=0.1; S.handFlag.add(fl);
  S.handFlag.userData.flagMesh=fl;
  /* proyektil karet gelang */
  S.karetProj=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.03,8,22),mat3(0xd9b36a,0.7));
  S.karetProj.visible=false; S.scene.add(S.karetProj);
}
S.karetAnim=null;
export function fireKaret(){
  if(!S.camera) return;
  var dir=new THREE.Vector3();
  S.camera.getWorldDirection(dir);
  var from=S.camera.position.clone().add(dir.clone().multiplyScalar(1.2));
  from.y-=0.35;
  var rv=recklessActive();
  var hit=false, to=null;
  if(rv){
    var center=new THREE.Vector3(mX(rv.x),2.1,mZ(rv.y));
    hit=true; to=center; /* jepretan selalu diarahkan ke motor penerobos */
  }
  if(!to) to=S.camera.position.clone().add(dir.multiplyScalar(46));
  S.karetAnim={t:0,dur:hit?0.32:0.5,from:from,to:to,hitVeh:hit?rv:null,done:false};
  if(S.handBand) S.handBand.visible=false;
}
export function resolveKaretHit(v){
  if(!v.reckless||v.passed) return;
  if(vehicleInZone(v)){
    v.cruise=300; v.speed=300;
    addScore(3,"Karet gelang kena — penerobos buru-buru keluar rel");
  }else{
    v.reckless=false; v.warned=false; v.recklessPhase="stopped"; v.speed=0;
    addScore(6,"Jepretan karet gelang menghentikan motor penerobos!");
    banner("<b>Kena!</b> Motor penerobos berhenti dan mengantre seperti yang lain.",false,5);
    log("Motor penerobos dihentikan dengan karet gelang.");
  }
}
export function wheel(parent,x,y,z,r,w){
  var m=cyl3(parent,r,r,w,x,y,z,0x1c1e22,{rz:Math.PI/2,rough:0.9,seg:16});
  cyl3(m,r*0.45,r*0.45,w+0.06,0,0,0,0x9aa0a8,{rough:0.4,metal:0.6,shadow:false});
  return m;
}
export function buildVehicleMesh(v){
  var g=new THREE.Group();
  var col=new THREE.Color(v.color).getHex();
  var wheels=[], hazards=[];
  var headMat=new THREE.MeshStandardMaterial({color:0xfff6c9,emissive:0xffe9a0,emissiveIntensity:0.35});
  var tailMat=new THREE.MeshStandardMaterial({color:0x7a1420,emissive:0xff2233,emissiveIntensity:0.25});
  if(v.kind==="motor"){
    wheels.push(wheel(g,0,0.62,1.85,0.62,0.34));
    wheels.push(wheel(g,0,0.62,-1.85,0.62,0.34));
    box3(g,0.85,0.55,3.1,0,1.05,-0.2,col,{rough:0.45});
    var shield=box3(g,0.95,1.5,0.4,0,1.55,1.35,col,{rough:0.45}); shield.rotation.x=-0.35;
    box3(g,0.8,0.35,1.5,0,1.55,-1.15,0x2b2f36,{});                    // jok
    box3(g,1.7,0.16,0.16,0,2.15,1.55,0x2b2f36,{shadow:false});        // stang
    sph3(g,0.3,0,1.95,1.72,0xfff6c9,{mat:headMat,shadow:false,sz:0.6});
    box3(g,0.5,0.3,0.14,0,1.35,-2.15,0x7a1420,{mat:tailMat,shadow:false});
    // pengendara
    var rider=new THREE.Group(); rider.position.set(0,1.7,-0.55); g.add(rider);
    var torso=box3(rider,0.95,1.35,0.6,0,0.72,0,0x2b3a67,{rough:0.9}); torso.rotation.x=0.22;
    sph3(rider,0.46,0,1.78,0.18,0xc98a5e,{rough:0.65});
    var helm=sph3(rider,0.54,0,1.9,0.14,0xf2c14e,{rough:0.4,sy:0.82});
    helm.scale.y=0.82;
    [-0.62,0.62].forEach(function(off){
      var arm=box3(rider,0.34,1.15,0.36,off,0.72,0.62,0x2b3a67,{rough:0.9});
      arm.rotation.x=-0.85;
      var leg=box3(rider,0.4,1.1,0.42,off*0.85,-0.35,0.35,0x333a44,{rough:0.95});
      leg.rotation.x=-0.7;
    });
  }else if(v.kind==="mobil"){
    [[-1.95,2.45],[1.95,2.45],[-1.95,-2.45],[1.95,-2.45]].forEach(function(p){
      wheels.push(wheel(g,p[0],0.78,p[1],0.78,0.55));
    });
    box3(g,4.5,1.25,7.9,0,1.15,0,col,{rough:0.38,metal:0.15});
    box3(g,4.3,0.5,7.5,0,1.85,0,col,{rough:0.38,metal:0.15});
    var glass=mat3(0x20303a,0.18,0.4);
    box3(g,4.05,1.15,4.3,0,2.55,-0.35,0x20303a,{mat:glass});
    box3(g,4.15,0.22,4.5,0,3.2,-0.35,col,{rough:0.4});
    [-1.45,1.45].forEach(function(off){
      sph3(g,0.34,off,1.35,3.96,0xfff6c9,{mat:headMat,shadow:false,sz:0.5});
      box3(g,0.85,0.34,0.14,off,1.4,-3.96,0x7a1420,{mat:tailMat,shadow:false});
      var hz=new THREE.MeshStandardMaterial({color:0x8c5a00,emissive:0xffb627,emissiveIntensity:0});
      box3(g,0.5,0.3,0.14,off*1.32,1.05,3.96,0x8c5a00,{mat:hz,shadow:false});
      hazards.push(hz);
    });
    box3(g,1.5,0.5,0.1,0,0.85,3.98,0xf2f2ea,{shadow:false});
  }else{ // truk
    [[-2.05,4.1],[2.05,4.1],[-2.05,-2.6],[2.05,-2.6],[-2.05,-4.4],[2.05,-4.4]].forEach(function(p){
      wheels.push(wheel(g,p[0],0.85,p[1],0.85,0.6));
    });
    box3(g,4.7,0.6,11.2,0,1.15,0,0x33383f,{rough:0.8});
    box3(g,4.6,2.5,2.9,0,2.65,4.05,col,{rough:0.45});
    box3(g,4.3,1.25,0.16,0,3.25,5.52,0x20303a,{rough:0.18,metal:0.4,shadow:false});
    box3(g,4.85,3.3,7.4,0,3.2,-1.55,0xe8e4da,{rough:0.75});
    box3(g,4.9,0.5,7.45,0,4.55,-1.55,col,{rough:0.6,shadow:false});
    [-1.55,1.55].forEach(function(off){
      sph3(g,0.36,off,1.85,5.52,0xfff6c9,{mat:headMat,shadow:false,sz:0.5});
      box3(g,0.8,0.36,0.14,off,1.5,-5.62,0x7a1420,{mat:tailMat,shadow:false});
    });
  }
  // cincin peringatan (penerobos / mogok)
  var ring=new THREE.Mesh(new THREE.RingGeometry(2.6,3.05,36),
    new THREE.MeshBasicMaterial({color:0xff2233,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2; ring.position.y=0.22;
  if(v.kind!=="motor") ring.scale.setScalar(1.45);
  g.add(ring);
  g.userData={wheels:wheels,ring:ring,hazards:hazards,headMat:headMat};
  S.vehGroup.add(g);
  return g;
}

/* ---- kereta 3D (lokomotif + gerbong, Semboyan 21 di ekor) ---- */
export function bogies(parent,x0,x1,w){
  [x0,x1].forEach(function(bx){
    box3(parent,3.4,0.9,w-0.7,bx,0.85,0,0x22262b,{rough:0.85});
    [-1.15,1.15].forEach(function(off){
      [-0.78,0.78].forEach(function(zo){
        cyl3(parent,0.52,0.52,0.3,bx+off,0.52,zo,0x33383f,{rx:Math.PI/2,rough:0.5,metal:0.6,seg:14});
      });
    });
  });
}
export function wagonSideTexture(tr){
  var c=document.createElement("canvas"); c.width=512; c.height=160;
  var g=c.getContext("2d");
  if(tr.type==="brg"){
    var cols=["#2e6da4","#c96a2e","#3f7d4e","#8a4a3a","#5d6d7e","#b03a3a"];
    g.fillStyle=cols[tr.idx%cols.length]; g.fillRect(0,0,512,160);
    g.fillStyle="rgba(0,0,0,0.22)";
    for(var i=0;i<16;i++) g.fillRect(10+i*31,6,12,148);
    g.fillStyle="#ffffff"; g.font="700 44px 'Barlow Condensed',sans-serif";
    g.textAlign="center"; g.fillText(tr.name.indexOf("Semen")>=0?"SEMEN NUSANTARA":"PETI KEMAS",256,92);
  }else{
    g.fillStyle=tr.type==="krl"?"#c8ccd2":"#dfe3e6"; g.fillRect(0,0,512,160);
    g.fillStyle=tr.type==="krl"?"#c0272d":"#0e6b4f"; g.fillRect(0,108,512,30);
    g.fillStyle="#20303a";
    for(var j=0;j<8;j++){ g.beginPath(); g.roundRect(22+j*60,26,44,52,7); g.fill(); }
    g.fillStyle="#17302a"; g.font="700 30px 'Barlow Condensed',sans-serif"; g.textAlign="left";
    g.fillText(tr.no,20,152);
  }
  var tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4;
  return tex;
}
export function buildTrainMesh(tr){
  if(S.trainGroup){ S.scene.remove(S.trainGroup); }
  S.trainGroup=new THREE.Group(); S.scene.add(S.trainGroup);
  var locoLen=tr.type==="krl"?11.8:15, wagonLen=11.8, Wd=4.5;
  var sideTex=wagonSideTexture(tr);
  var sideMat=new THREE.MeshStandardMaterial({map:sideTex,roughness:0.55});
  var endMat=mat3(tr.type==="brg"?0x6e6257:0xb9bec6,0.7);
  var roofMat=mat3(0x8a9098,0.8);
  // gerbong: dari belakang lokomotif ke ekor (sumbu -X)
  for(var i=0;i<tr.wagons;i++){
    var cx=-(locoLen+i*wagonLen+wagonLen/2)+0.4;
    var wg=new THREE.Group(); wg.position.x=cx; S.trainGroup.add(wg);
    if(tr.type==="brg"){
      box3(wg,wagonLen-0.6,0.55,Wd-0.4,0,1.45,0,0x33383f,{rough:0.85});
      var cont=new THREE.Mesh(new THREE.BoxGeometry(wagonLen-1.1,3.5,Wd-0.5),
        [endMat,endMat,roofMat,endMat,sideMat,sideMat]);
      cont.position.y=3.55; cont.castShadow=true; cont.receiveShadow=true; wg.add(cont);
    }else{
      var body=new THREE.Mesh(new THREE.BoxGeometry(wagonLen-0.5,3.9,Wd),
        [endMat,endMat,roofMat,endMat,sideMat,sideMat]);
      body.position.y=3.35; body.castShadow=true; body.receiveShadow=true; wg.add(body);
      box3(wg,wagonLen-1.4,0.5,Wd-0.9,0,5.5,0,0x9aa0a8,{rough:0.8});
      if(tr.type==="krl"&&i%2===0){ // pantograf
        [-0.9,0.9].forEach(function(off){
          var arm=box3(wg,2.6,0.14,0.14,off*0.4,6.25,0,0x33383f,{shadow:false});
          arm.rotation.z=off>0?0.5:-0.5;
        });
        box3(wg,2.2,0.14,1.6,0,6.85,0,0x33383f,{shadow:false});
      }
    }
    bogies(wg,-3.6,3.6,Wd);
  }
  // lokomotif / kereta penggerak: moncong di x=0
  var loco=new THREE.Group(); loco.position.x=-locoLen/2; S.trainGroup.add(loco);
  var headMat=new THREE.MeshStandardMaterial({color:0xfff3b0,emissive:0xffdf80,emissiveIntensity:0.9});
  if(tr.type==="krl"){
    var kbody=new THREE.Mesh(new THREE.BoxGeometry(locoLen-0.5,3.9,Wd),
      [endMat,endMat,roofMat,endMat,sideMat,sideMat]);
    kbody.position.y=3.35; kbody.castShadow=true; loco.add(kbody);
    box3(loco,0.3,1.7,Wd-1.1,locoLen/2-0.2,4.15,0,0x20303a,{rough:0.18,metal:0.4,shadow:false});
    box3(loco,0.32,0.8,Wd-0.6,locoLen/2-0.2,2.5,0,0xc0272d,{shadow:false});
    sph3(loco,0.34,locoLen/2+0.05,3.1,0,0xfff3b0,{mat:headMat,shadow:false,sx:0.55});
    [-0.9,0.9].forEach(function(off){
      var arm=box3(loco,2.6,0.14,0.14,off*0.4,6.25,0,0x33383f,{shadow:false});
      arm.rotation.z=off>0?0.5:-0.5;
    });
    box3(loco,2.2,0.14,1.6,0,6.85,0,0x33383f,{shadow:false});
  }else{
    box3(loco,locoLen-0.4,0.8,Wd-0.3,0,1.6,0,0x33383f,{rough:0.8});           // rangka
    box3(loco,locoLen-4.6,3.1,Wd-0.7,-1.9,3.55,0,0xe8e4da,{rough:0.5});       // ruang mesin
    box3(loco,locoLen-4.6,0.85,Wd-0.62,-1.9,4.85,0,0xc0272d,{shadow:false,rough:0.5});
    box3(loco,locoLen-4.6,0.55,Wd-0.62,-1.9,2.35,0,0x0e6b4f,{shadow:false,rough:0.5});
    box3(loco,3.6,3.9,Wd-0.4,locoLen/2-2.4,3.95,0,0xe8e4da,{rough:0.5});      // kabin masinis
    box3(loco,3.7,0.7,Wd-0.3,locoLen/2-2.4,5.95,0,0xc0272d,{rough:0.5});
    box3(loco,0.24,1.5,Wd-1.3,locoLen/2-0.55,4.7,0,0x20303a,{rough:0.18,metal:0.4,shadow:false});
    [-1,1].forEach(function(s){
      box3(loco,2.6,1.4,0.16,locoLen/2-2.4,4.7,s*(Wd/2-0.12),0x20303a,{rough:0.18,metal:0.4,shadow:false});
      var noTex=textTexture([tr.no],"#e8e4da","#17302a",256,96,64);
      var noPlane=new THREE.Mesh(new THREE.PlaneGeometry(3.6,1.35),
        new THREE.MeshStandardMaterial({map:noTex,roughness:0.6}));
      noPlane.position.set(-2.4,3.7,s*((Wd-0.7)/2+0.06));
      if(s<0) noPlane.rotation.y=Math.PI;
      loco.add(noPlane);
    });
    cyl3(loco,0.42,0.5,0.9,-4.6,5.5,0,0x33383f,{});                            // cerobong
    cyl3(loco,0.34,0.42,0.8,-6.2,5.45,0,0x33383f,{});
    sph3(loco,0.42,locoLen/2+0.05,3.3,0,0xfff3b0,{mat:headMat,shadow:false,sx:0.55});
    [-1.45,1.45].forEach(function(off){
      sph3(loco,0.26,locoLen/2+0.02,2.2,off,0xfff3b0,{mat:headMat,shadow:false,sx:0.55});
    });
  }
  bogies(loco,-locoLen/2+2.6,locoLen/2-2.6,Wd);
  var headGlow=glowSprite(0xffe9a0,5.5); headGlow.position.set(0.7,3.3,0); S.trainGroup.add(headGlow);
  var headLight=new THREE.SpotLight(0xffe9a0,0,70,0.42,0.55,1.2);
  headLight.position.set(0,3.3,0);
  headLight.target.position.set(40,0.5,0);
  S.trainGroup.add(headLight); S.trainGroup.add(headLight.target);
  // Semboyan 21 di ujung ekor
  var tailX=-(locoLen+tr.wagons*wagonLen)+0.4;
  var s21Mat=new THREE.MeshStandardMaterial({
    map:textTexture(["21"],"#e63946","#ffffff",128,160,84),
    emissive:0xff2233,emissiveIntensity:0.25,roughness:0.6});
  var s21=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.9),s21Mat);
  s21.position.set(tailX-0.35,3.5,0); s21.rotation.y=-Math.PI/2; S.trainGroup.add(s21);
  var s21Glow=glowSprite(0xff3344,4); s21Glow.position.set(tailX-0.8,3.5,0); S.trainGroup.add(s21Glow);
  S.trainParts={headMat:headMat,headGlow:headGlow,headLight:headLight,s21Mat:s21Mat,s21Glow:s21Glow};
  S.builtTrain=tr;
}

/* ---- pencahayaan menurut jam shift ---- */
export const DAY_KEYS=[
  {h:0,   sky:0x0d1830,sun:0.14,sunCol:0x9db8e8,hemi:0.34,lamp:1},
  {h:4.8, sky:0x101e38,sun:0.14,sunCol:0x9db8e8,hemi:0.36,lamp:1},
  {h:6.2, sky:0xf6c491,sun:1.45,sunCol:0xffc08a,hemi:0.85,lamp:0.3},
  {h:8,   sky:0x8fc7e8,sun:2.7, sunCol:0xfff2d8,hemi:1.18,lamp:0},
  {h:15.5,sky:0x8fc7e8,sun:2.7, sunCol:0xfff2d8,hemi:1.18,lamp:0},
  {h:17.4,sky:0xf2995c,sun:1.8, sunCol:0xff9a52,hemi:0.85,lamp:0.25},
  {h:18.8,sky:0x3a4470,sun:0.35,sunCol:0x8fa8d8,hemi:0.45,lamp:0.9},
  {h:20,  sky:0x0d1830,sun:0.14,sunCol:0x9db8e8,hemi:0.34,lamp:1},
  {h:24,  sky:0x0d1830,sun:0.14,sunCol:0x9db8e8,hemi:0.34,lamp:1}
];
export const _c1=new THREE.Color(),_c2=new THREE.Color();
export function applyLighting(hour){
  var a=DAY_KEYS[0],b=DAY_KEYS[DAY_KEYS.length-1];
  for(var i=0;i<DAY_KEYS.length-1;i++){
    if(hour>=DAY_KEYS[i].h&&hour<=DAY_KEYS[i+1].h){a=DAY_KEYS[i];b=DAY_KEYS[i+1];break;}
  }
  var t=(hour-a.h)/Math.max(0.001,b.h-a.h);
  _c1.setHex(a.sky); _c2.setHex(b.sky); _c1.lerp(_c2,t);
  S.scene.background.copy(_c1); S.scene.fog.color.copy(_c1);
  _c1.setHex(a.sunCol); _c2.setHex(b.sunCol); _c1.lerp(_c2,t);
  S.sunLight.color.copy(_c1);
  S.sunLight.intensity=a.sun+(b.sun-a.sun)*t;
  S.hemiLight.intensity=a.hemi+(b.hemi-a.hemi)*t;
  var lamp=a.lamp+(b.lamp-a.lamp)*t;
  // posisi matahari: terbit timur, terbenam barat; malam = cahaya bulan
  var dayT=(hour-6)/12;
  if(dayT>0&&dayT<1){
    var ang=dayT*Math.PI;
    S.sunLight.position.set(Math.cos(ang)*80,Math.max(26,Math.sin(ang)*85),58);
  }else{
    S.sunLight.position.set(-45,70,-35);
  }
  S.nightLampLights.forEach(function(n){
    n.light.intensity=n.max*lamp;
    n.mat.emissiveIntensity=2.2*lamp;
  });
  S.windowMats.forEach(function(m){ m.emissiveIntensity=1.15*lamp; });
  if(S.cloudGroup) S.cloudGroup.children.forEach(function(cl){
    cl.children.forEach(function(s){ s.material.opacity=0.92-0.55*lamp; });
  });
  return lamp;
}

/* ---- sinkronisasi adegan dari state logika ---- */

/* ============ Sinkronisasi adegan dari state logika ============ */
export const MARKER_POS={
  phone:[19.9,4.6,24.35], panel:[19.6,5.05,20.95], book:[20.05,4.3,23.45],
  watch:[mX(WATCH_SPOT.x),1.2,mZ(WATCH_SPOT.y)]
};
export function syncScene(dt,nowMs){
  if(!S.scene) return;
  var hour=S.G?(S.G.clockMin/60)%24:7.15;
  var lamp=applyLighting(hour);
  var barrier=S.G?S.G.barrier:0, sirene=S.G&&S.G.sirene;
  S.barrierPivots.forEach(function(bp,i){
    var lift=S.G?S.G.barrierLift[i]:0;
    bp.pivot.rotation.z=bp.sign*((1-barrier)*(Math.PI/2-0.05)+lift*barrier);
  });
  var blink=Math.floor(nowMs/380)%2===0;
  S.signLamps.forEach(function(sl){
    var lit=sirene&&((sl.phase===0)===blink);
    sl.mat.emissiveIntensity=lit?2.6:0;
    sl.glow.visible=!!lit;
  });
  /* indikator panel */
  var tr=S.G?S.G.cycleTrain:null;
  var kaActive=tr&&!tr.tailClear;
  function setLamp(name,on,color){
    var m=S.panelLamps[name]; if(!m) return;
    m.emissive.setHex(color); m.emissiveIntensity=on?2.4:0.04;
  }
  setLamp("listrik",true,0x2fbf71);
  setLamp("tertutup",barrier>0.95,0xffb627);
  setLamp("kaBarat",kaActive&&tr.dir>0&&blink,0xff2233);
  setLamp("kaTimur",kaActive&&tr.dir<0&&blink,0xff2233);
  var stepAction=S.G?S.G.objectiveAction:null;
  function btnGlow(name,active){
    if(!S.panelBtnMats[name]) return;
    S.panelBtnMats[name].emissiveIntensity=stepAction===name?(blink?2.3:1.1):(active?0.7:0.05);
  }
  btnGlow("sirene",sirene);
  btnGlow("tutup",S.G&&S.G.barrierState==="closing");
  btnGlow("stop",false);
  btnGlow("buka",S.G&&S.G.barrierState==="opening");
  /* telepon berdering: bergetar + menyala */
  var ringing=tr&&tr.state==="ringing";
  if(S.phoneMesh){
    S.phoneMesh.position.y=2.47+(ringing&&!reducedMotion?Math.abs(Math.sin(nowMs/45))*0.05:0);
    S.phoneMesh.rotation.y=0.5+(ringing&&!reducedMotion?Math.sin(nowMs/45)*0.06:0);
  }
  if(S.phoneGlow) S.phoneGlow.visible=!!(S.G&&S.G.objectiveAction==="phone")&&blink;
  if(S.bookGlow) S.bookGlow.visible=!!(S.G&&S.G.objectiveAction==="book")&&blink;
  /* penanda target tugas */
  var target=S.G?S.G.objectiveTarget:null;
  var mpos=target?MARKER_POS[target]:null;
  if(target==="reckless"){
    var rv=recklessActive();
    mpos=rv?[mX(rv.x),4.6,mZ(rv.y)]:null;
  }
  var showMarker=!!(S.G&&S.G.phase==="playing"&&mpos);
  var mcol=S.G&&S.G.objectiveDanger?0xff4455:0xffd60a;
  if(S.markerSprite){
    S.markerSprite.visible=showMarker;
    if(showMarker){
      S.markerSprite.material.color.setHex(mcol);
      S.markerSprite.position.set(mpos[0],mpos[1]+Math.sin(nowMs/300)*0.22,mpos[2]);
      var ms=2.7+Math.sin(nowMs/300)*0.5;
      S.markerSprite.scale.set(ms,ms,1);
    }
  }
  if(S.markerBeam){
    S.markerBeam.visible=showMarker&&S.G.objectiveAction!=="semboyan";
    if(S.markerBeam.visible){
      S.markerBeam.material.color.setHex(mcol);
      S.markerBeam.position.set(mpos[0],7.5,mpos[2]);
    }
  }
  if(S.markerCone){
    S.markerCone.visible=showMarker&&S.G.objectiveAction!=="semboyan";
    if(S.markerCone.visible){
      S.markerCone.material.color.setHex(mcol);
      S.markerCone.position.set(mpos[0],mpos[1]+1.9+(reducedMotion?0:Math.sin(nowMs/260)*0.35),mpos[2]);
      S.markerCone.rotation.y=nowMs/700;
    }
  }
  if(S.markerRing){
    S.markerRing.visible=showMarker&&(target==="watch"||target==="reckless");
    if(S.markerRing.visible){
      S.markerRing.material.color.setHex(mcol);
      S.markerRing.position.set(mpos[0],0.22,mpos[2]);
      var rs=1+(reducedMotion?0:Math.sin(nowMs/300)*0.08);
      S.markerRing.scale.set(rs,rs,1);
    }
  }
  /* kendaraan */
  var alive=S.G?S.G.vehicles:[];
  for(var i=S.vehMeshes.length-1;i>=0;i--){
    if(alive.indexOf(S.vehMeshes[i].v)<0){
      S.vehGroup.remove(S.vehMeshes[i].mesh);
      S.vehMeshes.splice(i,1);
    }
  }
  alive.forEach(function(v){
    var rec=null;
    for(var j=0;j<S.vehMeshes.length;j++) if(S.vehMeshes[j].v===v){rec=S.vehMeshes[j];break;}
    if(!rec){ rec={v:v,mesh:buildVehicleMesh(v)}; S.vehMeshes.push(rec); }
    var m=rec.mesh;
    m.position.set(mX(v.x),0.18,mZ(v.y));
    m.rotation.y=v.dir>0?0:Math.PI;
    var wrecked=S.G&&S.G.crashInfo&&S.G.crashInfo.veh===v;
    m.rotation.z=wrecked?0.55:0;
    m.position.y=wrecked?0.75:0.18;
    m.userData.wheels.forEach(function(w){ w.rotation.x+=v.speed/10*dt/0.75; });
    var ring=m.userData.ring;
    if(v.reckless&&(v.recklessPhase==="lift"||v.recklessPhase==="cross"||v.warned)&&!v.passed){
      ring.material.color.setHex(0xff2233);
      ring.material.opacity=0.55+Math.sin(nowMs/140)*0.35;
    }else ring.material.opacity=0;
    m.userData.headMat.emissiveIntensity=0.3+1.8*lamp;
  });
  /* kereta */
  var tr2=S.G?S.G.activeTrain:null;
  if(tr2&&tr2!==S.builtTrain) buildTrainMesh(tr2);
  if(S.trainGroup){
    if(tr2){
      S.trainGroup.visible=true;
      S.trainGroup.position.set(mX(tr2.frontX),0.35,mZ(trainTrackY(tr2)));
      S.trainGroup.rotation.y=tr2.dir>0?0:Math.PI;
      if(S.trainParts){
        var s21blink=Math.floor(nowMs/420)%2===0;
        S.trainParts.s21Mat.emissiveIntensity=s21blink?1.5:0.25;
        S.trainParts.s21Glow.visible=s21blink;
        S.trainParts.headLight.intensity=260*lamp+40;
        S.trainParts.headGlow.material.opacity=0.35+0.6*lamp;
      }
    }else S.trainGroup.visible=false;
  }
  /* asap tabrakan */
  if(S.smokeGroup){
    var showSmoke=S.G&&S.G.crashInfo&&(S.G.phase==="crashed"||S.G.phase==="ended");
    S.smokeGroup.visible=!!showSmoke;
    if(showSmoke){
      var cv=S.G.crashInfo.veh;
      S.smokeGroup.position.set(mX(cv.x),3.4,mZ(cv.y));
      S.smokeGroup.children.forEach(function(s,i){
        var cyc=((nowMs/1600)+i/S.smokeGroup.children.length)%1;
        s.position.set(Math.sin(i*2.4)*1.2+cyc*2.2,cyc*7,Math.cos(i*1.9)*1.2);
        var sc=2.5+cyc*6; s.scale.set(sc,sc,1);
        s.material.opacity=0.5*(1-cyc);
      });
    }
  }
  if(S.cloudGroup&&!reducedMotion){
    S.cloudGroup.children.forEach(function(cl,i){
      cl.position.x+=dt*(0.55+i*0.05);
      if(cl.position.x>140) cl.position.x=-140;
    });
  }
  /* kamera orang pertama */
  var px=S.G?S.G.pjlX:612, py=S.G?S.G.pjlY:652;
  var bob=S.G&&S.G.speedNow>8&&!reducedMotion?Math.sin(S.G.walkPhase*2)*0.09:0;
  var shake=S.G&&S.G.shake>0&&!reducedMotion?S.G.shake/60:0;
  S.camera.position.set(
    mX(px)+(shake?(Math.random()-0.5)*shake:0),
    3.55+bob+(shake?(Math.random()-0.5)*shake:0),
    mZ(py)
  );
  S.camera.rotation.order="YXZ";
  S.camera.rotation.y=S.G?S.G.yaw:1.85;
  S.camera.rotation.x=S.G?S.G.pitch:-0.04;
  S.camera.rotation.z=0;
  /* tangan: ayunan jalan, bendera terangkat saat semboyan, karet kembali */
  if(S.handsGroup){
    var moving=S.G&&S.G.speedNow>8;
    S.handsGroup.position.y=-0.66+(moving&&!reducedMotion?Math.sin(S.G.walkPhase*2)*0.035:Math.sin(nowMs/1100)*0.008);
    S.handsGroup.position.x=moving&&!reducedMotion?Math.sin(S.G.walkPhase)*0.02:0;
    var waving=S.G&&S.G.flagWave>0;
    var targetY=waving?0.34:-0.42, targetX=waving?-0.4:-0.72;
    S.handFlag.position.y+=(targetY-S.handFlag.position.y)*Math.min(1,dt*9);
    S.handFlag.position.x+=(targetX-S.handFlag.position.x)*Math.min(1,dt*9);
    S.handFlag.rotation.z=waving?Math.sin(nowMs/95)*0.5:0.08;
    S.handFlagMat.color.setHex(S.G&&S.G.flagColor==="red"?0xef233c:0x22c55e);
    var fl=S.handFlag.userData.flagMesh;
    if(fl){
      var fp=fl.geometry.attributes.position;
      for(var fi=0;fi<fp.count;fi++){
        var fx=fp.getX(fi);
        fp.setZ(fi,Math.sin(nowMs/130+fx*9)*0.045*(fx+0.26));
      }
      fp.needsUpdate=true;
    }
    if(S.handBand&&!S.karetAnim) S.handBand.visible=true;
  }
  /* proyektil karet gelang */
  if(S.karetAnim&&S.karetProj){
    S.karetAnim.t+=dt;
    var k=Math.min(1,S.karetAnim.t/S.karetAnim.dur);
    S.karetProj.visible=true;
    S.karetProj.position.lerpVectors(S.karetAnim.from,S.karetAnim.to,k);
    S.karetProj.position.y+=Math.sin(k*Math.PI)*0.7;
    S.karetProj.rotation.x+=dt*22; S.karetProj.rotation.y+=dt*17;
    if(k>=1){
      if(S.karetAnim.hitVeh&&!S.karetAnim.done){ S.karetAnim.done=true; resolveKaretHit(S.karetAnim.hitVeh); }
      S.karetProj.visible=false;
      S.karetAnim=null;
    }
  }
}
