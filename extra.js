(()=>{
const L={
bg:{open:'Отвори .dcm',ax:'Отгоре',co:'Отпред',sa:'Отстрани',s:'Срез',a:'Завъртане',wc:'Яркост',ww:'Контраст',tilt:'Наклон',
 hint:'1 пръст: ↕ срезове, ↔ въртене (3D: върти модела) · 2 пръста: увеличение и местене · докосване: кръст. Не е за диагноза.',
 pick:'Избери .dcm файл.<br>Файлът остава на устройството и не се качва никъде.',load:'Зареждане…',err:'Файлът не може да се отвори.',
 no:'Телефонът не дава данни за наклон.'},
en:{open:'Open .dcm',ax:'Top',co:'Front',sa:'Side',s:'Slice',a:'Rotation',wc:'Brightness',ww:'Contrast',tilt:'Tilt',
 hint:'1 finger: ↕ slices, ↔ rotate (3D: turn the model) · 2 fingers: zoom and pan · tap: crosshair. Not for diagnosis.',
 pick:'Choose a .dcm file.<br>It stays on your device and is never uploaded.',load:'Loading…',err:'This file cannot be opened.',
 no:'This phone gives no tilt data.'},
el:{open:'Άνοιγμα .dcm',ax:'Πάνω',co:'Μπροστά',sa:'Πλάγια',s:'Τομή',a:'Περιστροφή',wc:'Φωτεινότητα',ww:'Αντίθεση',tilt:'Κλίση',
 hint:'1 δάχτυλο: ↕ τομές, ↔ περιστροφή (3D: γυρίστε το μοντέλο) · 2 δάχτυλα: ζουμ και μετακίνηση · άγγιγμα: σταυρόνημα. Όχι για διάγνωση.',
 pick:'Επιλέξτε αρχείο .dcm.<br>Μένει στη συσκευή σας και δεν ανεβαίνει πουθενά.',load:'Φόρτωση…',err:'Το αρχείο δεν ανοίγει.',
 no:'Το τηλέφωνο δεν δίνει δεδομένα κλίσης.'},
tr:{open:'.dcm aç',ax:'Üstten',co:'Önden',sa:'Yandan',s:'Kesit',a:'Döndürme',wc:'Parlaklık',ww:'Kontrast',tilt:'Eğim',
 hint:'1 parmak: ↕ kesitler, ↔ döndürme (3D: modeli çevirin) · 2 parmak: yakınlaştır ve kaydır · dokun: imleç. Teşhis için değildir.',
 pick:'Bir .dcm dosyası seçin.<br>Dosya cihazınızda kalır, hiçbir yere yüklenmez.',load:'Yükleniyor…',err:'Dosya açılamıyor.',
 no:'Telefon eğim verisi vermiyor.'},
de:{open:'.dcm öffnen',ax:'Oben',co:'Vorne',sa:'Seite',s:'Schicht',a:'Drehung',wc:'Helligkeit',ww:'Kontrast',tilt:'Neigen',
 hint:'1 Finger: ↕ Schichten, ↔ drehen (3D: Modell drehen) · 2 Finger: Zoom und Verschieben · Tippen: Fadenkreuz. Nicht zur Diagnose.',
 pick:'Wähle eine .dcm-Datei.<br>Sie bleibt auf dem Gerät und wird nicht hochgeladen.',load:'Lädt…',err:'Datei kann nicht geöffnet werden.',
 no:'Dieses Telefon liefert keine Neigungsdaten.'}};
let lang=(navigator.language||'en').slice(0,2);
try{lang=localStorage.getItem('dcmLang')||lang;}catch(e){}
if(!L[lang]) lang='en';

const openText=$('file').parentNode.firstChild,msg=$('msg'),modes=$('modes');
const tiltBtn=document.createElement('button');modes.appendChild(tiltBtn);modes.style.flexWrap='wrap';
const sel=document.createElement('select');
sel.style.cssText='float:right;background:#2a2a2a;color:#eee;border:1px solid #444;border-radius:8px;padding:6px';
for(const [k,n] of [['bg','БГ'],['en','EN'],['el','ΕΛ'],['tr','TR'],['de','DE']]) sel.add(new Option(n,k));
document.querySelector('header').prepend(sel);

let state=V?'done':'pick';
function apply(){
  const t=L[lang];document.documentElement.lang=lang;sel.value=lang;
  openText.textContent=t.open;
  document.querySelectorAll('[data-m]').forEach(b=>b.textContent=t[b.dataset.m]);
  for(const id of ['s','a','wc','ww']) $(id).previousElementSibling.textContent=t[id];
  document.querySelector('#ctl > div:last-child').textContent=t.hint;
  tiltBtn.textContent='📱 '+t.tilt;
  if(state==='pick') msg.innerHTML=t.pick;
  else if(state==='load') msg.textContent=t.load;
  else if(state==='err') msg.textContent=t.err;
}
sel.onchange=()=>{lang=sel.value;try{localStorage.setItem('dcmLang',lang);}catch(e){}apply();};
new MutationObserver(()=>{
  const x=msg.textContent;
  if(x==='Зареждане…'){state='load';if(lang!=='bg') msg.textContent=L[lang].load;}
  else if(!Object.values(L).some(t=>x===t.load||x===t.err||x===t.pick.replace('<br>',''))){state='err';if(lang!=='bg') msg.textContent=L[lang].err;}
}).observe(msg,{childList:true});

// Наклон: напред/назад сменя среза, наляво/надясно върти.
let on=false,base=null,f=null,raf=0,timer=0;
const dead=v=>Math.abs(v)<2?0:v-Math.sign(v)*2;
// посока на екрана спрямо света: работи и изправен, и легнал телефон (пълни 360°)
function heading(e){
  const r=Math.PI/180,a=(e.alpha||0)*r,b=e.beta*r,g=e.gamma*r;
  return Math.atan2(Math.sin(a)*Math.cos(g)+Math.cos(a)*Math.sin(b)*Math.sin(g),Math.cos(a)*Math.cos(g)-Math.sin(a)*Math.sin(b)*Math.sin(g));
}
function onTilt(e){
  if(e.beta===null||e.gamma===null||!V) return;
  clearTimeout(timer);
  if(window.dragging) return;
  if(mode==='3d'){
    const h=heading(e),v=window.view3d();
    if(!base||base.mode!==mode){base={mode,h,turn:0,p:e.beta,yaw:v.yaw,pitch:v.pitch};return;}
    let d=h-base.h;d-=Math.round(d/(2*Math.PI))*2*Math.PI;
    base.h=h;base.turn+=d;
    return tilt3d(base.yaw+base.turn,base.pitch+(e.beta-base.p)*Math.PI/180);
  }
  const o=(screen.orientation&&screen.orientation.angle)||0;
  let p=e.beta,r=e.gamma;
  if(o===90){p=-e.gamma;r=e.beta;}else if(o===270){p=e.gamma;r=-e.beta;}
  f=f?{p:f.p+(p-f.p)*.25,r:f.r+(r-f.r)*.25}:{p,r};
  if(!base||base.mode!==mode) base={mode,p:f.p,r:f.r,s:+$('s').value,a:+$('a').value};
  if(!raf) raf=requestAnimationFrame(move);
}
function move(){
  raf=0;if(!on||!base||mode==='3d') return;
  const s=$('s'),a=$('a');
  if(mode!=='ax'){
    const na=Math.round(base.a+dead(f.r-base.r)*2);
    if(na!==+a.value){a.value=na;a.oninput();base.s=+s.value;base.p=f.p;}
  }
  const ns=Math.round(base.s+dead(f.p-base.p)*(s.max-s.min)/80);
  if(ns!==+s.value){s.value=ns;s.oninput();}
}
function stop(){on=false;base=f=null;clearTimeout(timer);removeEventListener('deviceorientation',onTilt);tiltBtn.classList.remove('on');}
tiltBtn.onclick=async()=>{
  if(on) return stop();
  try{
    const D=window.DeviceOrientationEvent;
    if(!D||(D.requestPermission&&await D.requestPermission()!=='granted')) throw 0;
  }catch(e){return alert(L[lang].no);}
  on=true;tiltBtn.classList.add('on');
  addEventListener('deviceorientation',onTilt);
  timer=setTimeout(()=>{stop();alert(L[lang].no);},1500);
};
$('file').addEventListener('change',stop);
window.rebaseTilt=()=>{base=null;f=null;};
const v3=document.createElement('script');v3.src='view3d.js';document.body.appendChild(v3);
apply();
})();
