// Плъзгане с един пръст + 3D изглед
(()=>{
const stage=$('stage'),ctl=$('ctl'),modes=$('modes');
const gc=document.createElement('canvas');
gc.className='hide';gc.style.cssText='position:absolute;inset:0';stage.appendChild(gc);
const b3=document.createElement('button');b3.textContent='3D';b3.dataset.v='3d';modes.insertBefore(b3,$('save'));
const row=document.createElement('div');row.className='hide';
row.innerHTML='<div class="row" style="justify-content:center"><button data-r="-90">⟲ 90°</button><button data-r="spin">▶ 360°</button><button data-r="90">⟳ 90°</button><button data-r="0">⌂</button></div><div class="row"><label>🦷</label><input id="th" type="range" min="0" max="255"></div>';
ctl.prepend(row);
let gl=null,prog,U={},tex=null,vol=null,yaw=0,pitch=0,scale=1,spin=0,raf=0,busy=false,settle=0;

const VS=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const FS=`#version 300 es
precision highp float;precision highp sampler3D;
uniform sampler3D v;uniform vec2 res;uniform vec3 ext,tx;uniform mat3 rot;uniform float th,zm,st;out vec4 o;
float S(vec3 p){return texture(v,p/ext+.5).r;}
void main(){
  vec2 q=(gl_FragCoord.xy-.5*res)/min(res.x,res.y)*1.5/zm;
  vec3 d=rot*vec3(0,1,0),ro=rot*vec3(q.x,-2.,-q.y);
  vec3 a=(-.5*ext-ro)/d,b=(.5*ext-ro)/d,n=min(a,b),f=max(a,b);
  float t=max(max(n.x,n.y),n.z),e=min(min(f.x,f.y),f.z);
  o=vec4(0,0,0,1);
  for(int i=0;i<900&&t<e;i++,t+=st){
    vec3 p=ro+d*t;
    if(S(p)>th){
      float l=t-st,h=t;
      for(int k=0;k<4;k++){float m=(l+h)*.5;if(S(ro+d*m)>th)h=m;else l=m;}
      p=ro+d*h;
      vec3 k=ext*tx*1.5;
      vec3 g=vec3(S(p+vec3(k.x,0,0))-S(p-vec3(k.x,0,0)),S(p+vec3(0,k.y,0))-S(p-vec3(0,k.y,0)),S(p+vec3(0,0,k.z))-S(p-vec3(0,0,k.z)));
      float L=max(dot(normalize(-g+1e-6),-d),0.);
      o=vec4(vec3(.93,.88,.79)*(.2+.8*L),1);return;
    }
  }
}`;

function init(){
  if(gl) return true;
  gl=gc.getContext('webgl2',{preserveDrawingBuffer:true});
  if(!gl) return false;
  prog=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){
    const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(s));
    gl.attachShader(prog,s);
  }
  gl.linkProgram(prog);gl.useProgram(prog);
  for(const n of ['res','ext','tx','rot','th','zm','st']) U[n]=gl.getUniformLocation(prog,n);
  return true;
}
function build(){
  const {px,nx,ny,nz,slope,icpt,sp,dz,inv}=V;
  const f=Math.max(1,Math.ceil(Math.max(nx,ny,nz)/256));
  const w=Math.floor(nx/f),h=Math.floor(ny/f),d=Math.floor(nz/f);
  const s=[];for(let i=0;i<px.length;i+=211) s.push(px[i]*slope+icpt);
  s.sort((a,b)=>a-b);
  const q=r=>s[Math.floor(r*(s.length-1))],lo=q(.02),hi=Math.max(q(.999),lo+1),k=255/(hi-lo);
  const data=new Uint8Array(w*h*d);
  for(let z=0,o=0;z<d;z++) for(let y=0;y<h;y++){
    let i=z*f*nx*ny+y*f*nx;
    for(let x=0;x<w;x++,i+=f,o++){const c=(px[i]*slope+icpt-lo)*k,v=c<0?0:c>255?255:c;data[o]=inv?255-v:v;}
  }
  if(tex) gl.deleteTexture(tex);
  tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,w,h,d,0,gl.RED,gl.UNSIGNED_BYTE,data);
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D,p,gl.LINEAR);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D,p,gl.CLAMP_TO_EDGE);
  const e=[nx*sp,ny*sp,nz*dz],m=Math.max(...e);
  vol={ext:e.map(v=>v/m),tx:[1/w,1/h,1/d],st:1/Math.max(w,h,d),src:px};
  // праг по подразбиране: най-плътните ~7% (зъби и кост)
  $('th').value=Math.max(20,Math.min(230,(q(.93)-lo)*k));
}
function render(){
  raf=0;if(mode!=='3d'||!vol) return;
  const r=(busy||spin)?.6:Math.min(devicePixelRatio||1,1.5);
  const W=Math.round(gc.clientWidth*r),H=Math.round(gc.clientHeight*r);
  if(gc.width!==W||gc.height!==H){gc.width=W;gc.height=H;}
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  gl.viewport(0,0,W,H);
  gl.uniform2f(U.res,W,H);gl.uniform3fv(U.ext,vol.ext);gl.uniform3fv(U.tx,vol.tx);
  // Rz(yaw)*Rx(pitch), по колони
  gl.uniformMatrix3fv(U.rot,false,[cy,sy,0, -sy*cp,cy*cp,sp, sy*sp,-cy*sp,cp]);
  gl.uniform1f(U.th,$('th').value/255);gl.uniform1f(U.zm,scale);gl.uniform1f(U.st,vol.st);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
const redraw=()=>{if(!raf) raf=requestAnimationFrame(render);};
function sharpen(){busy=true;clearTimeout(settle);settle=setTimeout(()=>{busy=false;redraw();},180);redraw();}
function loop(){if(!spin) return;yaw+=.025;render();spin=requestAnimationFrame(loop);}
function stopSpin(){if(spin){cancelAnimationFrame(spin);spin=0;sharpen();}row.querySelector('[data-r=spin]').textContent='▶ 360°';}
function clampPitch(v){return Math.max(-1.55,Math.min(1.55,v));}

function show(on){
  gc.classList.toggle('hide',!on);row.classList.toggle('hide',!on);b3.classList.toggle('on',on);
  for(const id of ['s','wc','ww']) $(id).closest('.row').classList.toggle('hide',on);
  if(on) $('angRow').classList.add('hide'); else stopSpin();
}
b3.onclick=async()=>{
  if(!V||!init()){alert('WebGL2 ✕');return;}
  mode='3d';document.querySelectorAll('[data-m]').forEach(b=>b.classList.remove('on'));
  show(true);
  if(!vol||vol.src!==V.px){b3.textContent='…';await new Promise(r=>setTimeout(r,30));build();b3.textContent='3D';yaw=0;pitch=0;scale=1;}
  redraw();
};
document.querySelectorAll('[data-m]').forEach(b=>b.addEventListener('click',()=>{show(false);setMode(b.dataset.m);}));
$('file').addEventListener('change',()=>{show(false);vol=null;});
row.addEventListener('click',e=>{
  const r=e.target.dataset.r;if(r===undefined) return;
  if(r==='spin'){if(spin) return stopSpin();e.target.textContent='⏸';spin=requestAnimationFrame(loop);return;}
  stopSpin();
  if(r==='0'){yaw=0;pitch=0;scale=1;}else yaw+=r*Math.PI/180;
  window.rebaseTilt&&rebaseTilt();sharpen();
});
$('th').oninput=sharpen;
addEventListener('resize',redraw);
$('save').onclick=()=>{
  if(mode==='3d') render();
  const a=document.createElement('a');a.href=(mode==='3d'?gc:cv).toDataURL('image/png');a.download='dcm.png';a.click();
};
window.tilt3d=(dYaw,dPitch)=>{stopSpin();yaw=dYaw;pitch=clampPitch(dPitch);sharpen();};
window.view3d=()=>({yaw,pitch});

// Жестове. Capture на родителя изпреварва старите обработчици върху платното.
const pts=new Map();let g=null,lastTap=0;
stage.addEventListener('pointerdown',e=>{
  if(!V) return;e.stopPropagation();e.target.setPointerCapture(e.pointerId);
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY});window.dragging=true;stopSpin();
  g=pts.size===1?{x:e.clientX,y:e.clientY,axis:null,s:+$('s').value,a:+$('a').value,multi:false}:{...g,multi:true};
},true);
stage.addEventListener('pointermove',e=>{
  const p=pts.get(e.pointerId);if(!p) return;e.stopPropagation();
  const dx=e.clientX-p.x,dy=e.clientY-p.y,three=mode==='3d';
  if(pts.size===2){
    const o=[...pts].find(q=>q[0]!==e.pointerId)[1];
    const d0=Math.hypot(p.x-o.x,p.y-o.y),k=d0>0?Math.hypot(e.clientX-o.x,e.clientY-o.y)/d0:1;
    if(three){scale=Math.max(.5,Math.min(6,scale*k));sharpen();}
    else{const dpr=devicePixelRatio||1;zoom=Math.max(1,Math.min(10,zoom*k));pan.x+=dx*dpr/2;pan.y+=dy*dpr/2;draw();}
  }else if(!g.multi){
    const X=e.clientX-g.x,Y=e.clientY-g.y;
    if(!g.axis&&Math.hypot(X,Y)>8) g.axis=three?'3d':(Math.abs(X)>Math.abs(Y)?'x':'y');
    if(g.axis==='3d'){yaw+=dx*.012;pitch=clampPitch(pitch-dy*.012);sharpen();}
    else if(g.axis==='x'&&mode!=='ax'){$('a').value=Math.round(g.a+X*.5);$('a').oninput();g.s=+$('s').value;}
    else if(g.axis==='y'){
      const s=$('s');s.value=Math.round(g.s-Y*(s.max-s.min)/stage.clientHeight);s.oninput();
    }
  }
  p.x=e.clientX;p.y=e.clientY;
},true);
function up(e){
  if(!pts.delete(e.pointerId)) return;e.stopPropagation();
  if(pts.size) return;
  window.dragging=false;window.rebaseTilt&&rebaseTilt();
  if(e.type==='pointerup'&&!g.axis&&!g.multi){
    const now=Date.now();
    if(now-lastTap<300){zoom=1;pan={x:0,y:0};scale=1;mode==='3d'?redraw():draw();}
    else if(mode!=='3d') tap(e.clientX,e.clientY);
    lastTap=now;
  }
}
stage.addEventListener('pointerup',up,true);
stage.addEventListener('pointercancel',up,true);
gc.style.touchAction='none';
})();
