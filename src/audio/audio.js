import { S } from '../game/state.js';

/* ============ Audio (sintesis) ============ */
S.AC=null; S.soundOn=true; S.sireneNodes=null;
export function audio(){
  if(!S.AC){ try{ S.AC=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ S.AC=null; } }
  if(S.AC&&S.AC.state==="suspended"){ var p=S.AC.resume(); if(p&&p.catch) p.catch(function(){}); }
  return S.AC;
}
export function tone(freq,dur,type,vol,when,slideTo){
  if(!S.soundOn) return; var ac=audio(); if(!ac) return;
  var t0=ac.currentTime+(when||0);
  var o=ac.createOscillator(), g=ac.createGain();
  o.type=type||"sine"; o.frequency.setValueAtTime(freq,t0);
  if(slideTo) o.frequency.exponentialRampToValueAtTime(slideTo,t0+dur);
  g.gain.setValueAtTime(0.0001,t0);
  g.gain.exponentialRampToValueAtTime(vol||0.12,t0+0.02);
  g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0+dur+0.05);
}
export function sndBell(){ tone(1568,0.35,"sine",0.10); tone(2093,0.25,"sine",0.05); }
export function sndHorn(){ // S.35: satu bunyi agak panjang, dua nada suling lok
  tone(370,1.5,"sawtooth",0.055); tone(466,1.5,"sawtooth",0.055); tone(185,1.5,"triangle",0.08);
}
export function sndPeluit(){ tone(2350,0.32,"square",0.045,0,2650); tone(2350,0.2,"square",0.04,0.38,2600); }
export function sndClank(){ tone(190,0.14,"square",0.07); tone(95,0.2,"triangle",0.1); }
export function sndCrash(){ tone(70,0.9,"sawtooth",0.22,0,38); tone(1200,0.5,"square",0.06,0,300); }
export function sndPhoneRing(){ tone(1245,0.14,"square",0.05); tone(1245,0.14,"square",0.05,0.2); tone(1245,0.14,"square",0.05,0.4); }
export function sndHT(){ tone(1568,0.09,"square",0.05); tone(1175,0.12,"square",0.05,0.12); }
export function sndSnap(){ tone(1800,0.07,"square",0.07,0,700); tone(240,0.1,"triangle",0.09,0.02); }
export function sndStamp(){ tone(140,0.16,"square",0.12); tone(90,0.22,"triangle",0.14,0.02); }
export function sndStep(){ tone(880,0.14,"sine",0.09); tone(1318,0.22,"sine",0.09,0.11); }
export function sndWarn(){ tone(196,0.18,"square",0.07); tone(196,0.18,"square",0.07,0.22); }
export function sireneSound(on){
  if(!S.soundOn) on=false;
  if(on&&!S.sireneNodes){
    var ac=audio(); if(!ac) return;
    var o=ac.createOscillator(), g=ac.createGain(), lfo=ac.createOscillator(), lg=ac.createGain();
    o.type="triangle"; o.frequency.value=880;
    lfo.frequency.value=0.9; lg.gain.value=260;
    lfo.connect(lg); lg.connect(o.frequency);
    g.gain.value=0.028; o.connect(g); g.connect(ac.destination);
    o.start(); lfo.start(); S.sireneNodes={o:o,g:g,lfo:lfo};
  }else if(!on&&S.sireneNodes){
    try{S.sireneNodes.o.stop(); S.sireneNodes.lfo.stop();}catch(e){}
    S.sireneNodes=null;
  }
}

