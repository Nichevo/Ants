/* Undersoil: 3D mockup scenes. Three.js r147 (global THREE). */
(function(){
'use strict';
const T=window.THREE;
if(!T){document.querySelectorAll('.stage').forEach(s=>s.classList.add('nogl'));return}
if(T.ColorManagement)T.ColorManagement.legacyMode=false;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPH=new T.SphereGeometry(1,20,14), CYL=new T.CylinderGeometry(1,1,1,8), UP=V(0,1,0);
const mat=(c,r=.5,m=0,x={})=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:r,metalness:m},x));
function part(g,m,sx,sy,sz,x,y,z){const o=new T.Mesh(g,m);o.scale.set(sx,sy,sz);o.position.set(x,y,z);o.castShadow=true;return o}
function seg(a,b,r,m){const d=V().subVectors(b,a),L=d.length(),o=new T.Mesh(CYL,m);o.scale.set(r,L,r);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(UP,d.normalize());o.castShadow=true;return o}
let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;

/* ---------- creature builders ---------- */
function addLegs(B,o){ // o:{hips:[x..], y, z, reach, knee, r, m, n(legs per side), spread}
 const legs=[];o.hips.forEach((hx,i)=>[-1,1].forEach(s=>{
  const P=new T.Group();P.position.set(hx,o.y,s*o.z);
  const sp=o.spread[i],kn=V(sp*.5*o.reach,o.knee,s*.6*o.reach),ft=V(sp*1.05*o.reach,-o.y,s*1.15*o.reach);
  P.add(seg(V(0,0,0),kn,o.r,o.m));P.add(seg(kn,ft,o.r*.8,o.m));B.add(P);
  legs.push({P,ph:((i+(s>0?1:0))%2)*Math.PI,y:o.y})}));
 return legs;
}
function makeAnt(o={}){
 const c=o.color??0x2a221d,h=o.h||1,g=o.g||1,L=o.l||1,m=o.m||0;
 const body=o.bodyMat||mat(c,.3,.12,{envMapIntensity:1.2}),headM=o.headc?mat(o.headc,.35,.1):body,legM=mat(o.legc??0x17100a,.6),eye=mat(0x050505,.15,.2);
 const A=new T.Group(),B=new T.Group();A.add(B);
 const gm=o.gasterMat||body;
 B.add(part(SPH,gm,.74*g,.56*g,.6*g,-1.05-.36*g,.6+.1*g,0));
 B.add(part(SPH,body,.16,.15,.15,-.42,.55,0));
 B.add(part(SPH,body,.52,.28,.28,0,.6,0));
 B.add(part(SPH,headM,.4*h,(o.flat?.2:.33)*h,(o.flat?.5:.38)*h,.56+.3*h,.66,0));
 [-1,1].forEach(s=>{
  B.add(part(SPH,eye,.09*h,.09*h,.09*h,.62+.42*h,.74+.08*h,s*.27*h));
  const hx=.7+.4*h,a0=V(hx,.78,s*.1),a1=V(hx+.4,1.25,s*.34),a2=V(hx+.95,1.1,s*.55);
  B.add(seg(a0,a1,.03,legM));B.add(seg(a1,a2,.026,legM));
  if(m){const bx=.6+.66*h,b0=V(bx,.6,s*.17*h),b1=V(bx+.45*m,.58,s*.22*h),b2=V(bx+.62*m,.58,s*.02);B.add(seg(b0,b1,.055,legM));B.add(seg(b1,b2,.045,legM))}
 });
 if(o.glow)B.add(part(SPH,mat(o.glow,.3,0,{emissive:o.glow,emissiveIntensity:1.4}),.2,.2,.2,-1.05-1.1*g,.62+.1*g,0));
 if(o.plate)B.add(part(SPH,headM,.18*h,.34*h,.62*h,.85+.5*h,.72,0));
 if(o.wings)[-1,1].forEach(s=>{const w=new T.Mesh(new T.CircleGeometry(1,24),mat(0xdfeaf2,.1,0,{transparent:true,opacity:.35,side:T.DoubleSide}));w.scale.set(1.5,.45,1);w.rotation.x=-Math.PI/2;w.rotation.z=s*.35;w.position.set(-1.1,.95,s*.9);B.add(w)});
 const legs=addLegs(B,{hips:[.25,0,-.25],y:.5,z:.18,reach:L,knee:.35,r:.055*(o.lt||1),m:legM,spread:[.7,0,-.75]});
 let crumb=null;if(o.carry){crumb=part(new T.DodecahedronGeometry(1,0),mat(o.cc||0xe8c27a,.7),.38,.32,.38,1.9*h,.75,0);crumb.visible=false;B.add(crumb)}
 A.userData={B,legs,ph:rnd()*6,crumb};A.scale.setScalar(o.s||1);
 return A;
}
function makeBeetle(){
 const A=new T.Group(),B=new T.Group();A.add(B);
 const shell=mat(0x1f3c48,.22,.55,{envMapIntensity:1.6}),dark=mat(0x0f1a1f,.4,.3),leg=mat(0x0c1214,.5,.2);
 const hs=new T.SphereGeometry(1,28,18,0,Math.PI*2,0,Math.PI/2);
 [-1,1].forEach(s=>{const e=new T.Mesh(hs,shell);e.scale.set(2.6,1.5,1.05);e.position.set(-.6,.9,s*.98);e.castShadow=true;B.add(e)});
 B.add(part(SPH,dark,2.5,.6,1.9,-.6,.95,0));
 B.add(part(SPH,shell,1.05,.75,1.5,2.2,1.1,0));
 B.add(part(SPH,dark,.75,.55,.85,3.3,1,0));
 [-1,1].forEach(s=>{B.add(seg(V(3.8,1,s*.35),V(4.7,.9,s*.6),.14,leg));B.add(seg(V(4.7,.9,s*.6),V(5.1,.85,s*.1),.1,leg));B.add(seg(V(3.8,1.3,s*.4),V(5,2,s*1),.04,leg));B.add(part(SPH,mat(0x050505,.1),.16,.16,.16,3.7,1.25,s*.6))});
 const legs=addLegs(B,{hips:[1.6,.4,-.8],y:.95,z:.7,reach:2.2,knee:.9,r:.13,m:leg,spread:[.7,.05,-.7]});
 A.userData={B,legs,ph:rnd()*6};return A;
}
function makeSpider(){
 const A=new T.Group(),B=new T.Group();A.add(B);
 const fur=mat(0x4e3b29,.95),dk=mat(0x2c2117,.9),eye=mat(0x000000,.05,.4,{envMapIntensity:3});
 B.add(part(SPH,fur,2,1.4,1.6,-2.4,1.9,0));
 B.add(part(SPH,dk,1.2,.9,.4,-2.6,2.6,0));
 B.add(part(SPH,fur,1.3,.8,1.1,.2,1.8,0));
 [[1.4,2.2,.28,.3],[1.4,2.2,-.28,.3],[1.2,2.5,.5,.16],[1.2,2.5,-.5,.16],[1.45,1.95,.12,.12],[1.45,1.95,-.12,.12]].forEach(([x,y,z,r])=>B.add(part(SPH,eye,r,r,r,x,y,z)));
 const legs=[];[1,.4,-.2,-.8].forEach((hx,i)=>[-1,1].forEach(s=>{const P=new T.Group();P.position.set(hx*.6+.2,1.7,s*.6);const sp=[.9,.35,-.25,-.85][i];
  const k=V(sp*1.2,1.6,s*1.6),f=V(sp*2.8,-1.7,s*3.2);P.add(seg(V(0,0,0),k,.24,fur));P.add(seg(k,f,.17,dk));B.add(P);legs.push({P,ph:((i+(s>0?1:0))%2)*Math.PI,y:1.7})}));
 A.userData={B,legs,ph:0};return A;
}
function stripeTex(a,b,n){const c=document.createElement('canvas');c.width=8;c.height=256;const x=c.getContext('2d');for(let i=0;i<n;i++){x.fillStyle=i%2?b:a;x.fillRect(0,i*256/n,8,256/n)}const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t}
function spotTex(){const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');x.fillStyle='#d42a1c';x.fillRect(0,0,256,128);x.fillStyle='#111';[[40,40],[90,70],[150,35],[200,80],[60,95],[230,30],[128,100]].forEach(([a,b])=>{x.beginPath();x.arc(a,b,13,0,7);x.fill()});const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t}
function makeWasp(){
 const A=new T.Group(),B=new T.Group();A.add(B);
 const y=mat(0xf2c21a,.35,.05),k=mat(0x15110c,.4),wm=mat(0xeaf4ff,.05,0,{transparent:true,opacity:.32,side:T.DoubleSide,envMapIntensity:2});
 const ab=new T.Mesh(SPH,mat(0xffffff,.35,.05,{map:stripeTex('#f2c21a','#15110c',7)}));ab.scale.set(.75,1.6,.75);ab.rotation.z=Math.PI/2;ab.position.set(-2.1,0,0);ab.castShadow=true;B.add(ab);
 B.add(part(SPH,k,.85,.7,.7,0,.1,0));B.add(part(SPH,y,.62,.6,.68,1.25,.15,0));
 [-1,1].forEach(s=>{B.add(part(SPH,k,.25,.32,.2,1.45,.3,s*.42));B.add(seg(V(1.7,.5,s*.15),V(2.4,1.2,s*.5),.04,k))});
 const wings=[];[-1,1].forEach(s=>[0,1].forEach(j=>{const P=new T.Group();P.position.set(.1-j*.3,.55,s*.3);const w=new T.Mesh(new T.CircleGeometry(1,24),wm);w.scale.set(1.9-j*.5,.5,1);w.rotation.x=-Math.PI/2;w.position.set(-1.1+j*.2,0,s*1.4);P.add(w);B.add(P);wings.push({P,s})}));
 [.4,0,-.4].forEach((hx,i)=>[-1,1].forEach(s=>{B.add(seg(V(hx,-.2,s*.3),V(hx-.3+i*.1,-1.2,s*.9),.06,y));B.add(seg(V(hx-.3+i*.1,-1.2,s*.9),V(hx-.7,-2,s*1),.05,k))}));
 A.userData={B,wings,legs:[],ph:0};return A;
}
function makeLadybug(){
 const A=new T.Group(),B=new T.Group();A.add(B);
 const d=new T.Mesh(new T.SphereGeometry(1,28,18,0,Math.PI*2,0,Math.PI/2),mat(0xffffff,.18,.05,{map:spotTex(),envMapIntensity:1.5}));d.scale.set(1.5,1.1,1.3);d.position.y=.35;d.castShadow=true;B.add(d);
 B.add(part(SPH,mat(0x111111,.4),.6,.5,.75,1.35,.5,0));[-1,1].forEach(s=>B.add(part(SPH,mat(0xf4f0e4,.4),.18,.14,.18,1.5,.75,s*.38)));
 A.userData={B,legs:addLegs(B,{hips:[.5,0,-.5],y:.35,z:.6,reach:1,knee:.2,r:.06,m:mat(0x111111,.5),spread:[.7,0,-.7]}),ph:0};return A;
}
function animate(a,t,spd){const u=a.userData,w=t*9*Math.max(spd,.15)+u.ph,on=spd>0?1:.25;
 u.legs.forEach(l=>{l.P.rotation.y=Math.sin(w+l.ph)*.38*on;l.P.position.y=l.y+Math.max(0,Math.sin(w+l.ph))*.08*on});
 if(u.B)u.B.position.y=Math.abs(Math.sin(w))*.035*on;
 if(u.wings)u.wings.forEach(k=>k.P.rotation.x=k.s*(Math.sin(t*60)*.7));}
function ring(c,r=1.25){const m=new T.Mesh(new T.RingGeometry(r*.82,r,40),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.9,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.06;m.renderOrder=2;return m}

/* ---------- env + renderer helpers ---------- */
function makeRenderer(canvas,alpha){const r=new T.WebGLRenderer({canvas,antialias:true,alpha:!!alpha,preserveDrawingBuffer:!!alpha});r.setPixelRatio(Math.min(devicePixelRatio,2));r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.outputEncoding=T.sRGBEncoding;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1;return r}
function skyEnv(r){const s=new T.Scene(),g=new T.SphereGeometry(50,32,16),cols=[];const p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)/50,c=new T.Color().lerpColors(new T.Color(0x6a4a2c),new T.Color(y>0?0xbfe3ff:0x6a4a2c),Math.max(0,y)*1.2+.2);if(y>.6)c.lerp(new T.Color(0xffffff),(y-.6)*1.6);c.multiplyScalar(.5);cols.push(c.r,c.g,c.b)}g.setAttribute('color',new T.Float32BufferAttribute(cols,3));s.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));const pm=new T.PMREMGenerator(r);const e=pm.fromScene(s,.04).texture;pm.dispose();return e}
function sun(scene,pos,ext,size){const d=new T.DirectionalLight(0xfff0d8,2.2);d.position.copy(pos);d.castShadow=true;d.shadow.mapSize.set(size,size);const c=d.shadow.camera;c.left=-ext;c.right=ext;c.top=ext;c.bottom=-ext;c.near=1;c.far=200;d.shadow.bias=-.0004;d.shadow.normalBias=.03;scene.add(d);scene.add(new T.HemisphereLight(0xd8ecff,0x5a4026,.6));return d}
function grassField(spots,n){
 const g=new T.PlaneGeometry(.55,1,1,6);g.translate(0,.5,0);const p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);p.setX(i,p.getX(i)*Math.pow(1-y,.7));p.setZ(i,y*y*.35)}g.computeVertexNormals();
 const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.6,side:T.DoubleSide});const uT={value:0};
 m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 wp=instanceMatrix*vec4(0.,0.,0.,1.);float hh=position.y;transformed.x+=sin(uT*1.4+wp.x*.25+wp.z*.2)*hh*hh*.18;transformed.z+=cos(uT*1.1+wp.x*.2)*hh*hh*.08;')};
 const im=new T.InstancedMesh(g,m,n);im.castShadow=true;im.receiveShadow=true;const M=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),C=new T.Color();
 for(let i=0;i<n;i++){const [x,y,z,r]=spots(i);e.set((rnd()-.5)*.3,rnd()*6.3,(rnd()-.5)*.3);q.setFromEuler(e);const h=4+rnd()*6;M.compose(V(x,y,z),q,V(.9+rnd()*.8,h,1));im.setMatrixAt(i,M);C.setHSL(.24+rnd()*.06,.55+rnd()*.2,.32+rnd()*.16);im.setColorAt(i,C)}
 im.userData.uT=uT;return im;
}
function samplePath(pts){const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+pts[i].distanceTo(pts[i-1]));const tot=L[L.length-1];
 return{len:tot,at(u,out){const d=((u%1)+1)%1*tot;let i=1;while(i<L.length-1&&L[i]<d)i++;const k=(d-L[i-1])/((L[i]-L[i-1])||1);return out.lerpVectors(pts[i-1],pts[i],k)}}}
function labels(stage){const lay=stage.querySelector('.lbls');const items=[];return{add(text,pos,cls){const d=document.createElement('div');d.className='lb '+(cls||'');d.textContent=text;lay.appendChild(d);items.push({d,pos});return items[items.length-1]},
 update(cam,w,h){const v=V(),pl=stage.classList.contains('planning'),slc=stage.classList.contains('slicing');items.forEach(it=>{const pp=typeof it.pos==='function'?null:it.pos;if((pl&&!it.plan)||(it.on&&!it.on())||(slc&&(!it.slice&&(!pp||pp.z>stage._cut-.5)))){it.d.style.display='none';return}v.copy(typeof it.pos==='function'?it.pos():it.pos).project(cam);const vis=v.z<1&&v.x>-1.05&&v.x<1.05&&v.y>-1.05&&v.y<1.05;it.d.style.display=vis?'':'none';if(vis)it.d.style.transform=`translate(${((v.x+1)/2*w).toFixed(1)}px,${((1-v.y)/2*h).toFixed(1)}px) translate(-50%,-100%)`})}}}
function runStage(stage,scene,cam,ctl,update,lb){
 const cv=stage.querySelector('canvas'),r=stage._r;let vis=true,w=1,h=1;
 const fit=()=>{w=cv.clientWidth;h=cv.clientHeight;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};
 const ro=new ResizeObserver(fit);ro.observe(cv);fit();
 const io=new IntersectionObserver(es=>{vis=es[0].isIntersecting});io.observe(stage);
 const clock=new T.Clock();let t=0;
 const loop=()=>{requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.05)*(stage._speed||1);if(!vis)return;if(!reduce||t===0)t+=reduce?.01:dt;update(t,dt);ctl&&ctl.update();r.render(scene,cam);lb&&lb.update(cam,w,h)};loop();
}
function camTween(cam,ctl,pos,tgt){const p0=cam.position.clone(),t0=ctl.target.clone();let k=0;ctl.autoRotate=false;const step=()=>{k=Math.min(1,k+.025);const e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;cam.position.lerpVectors(p0,pos,e);ctl.target.lerpVectors(t0,tgt,e);if(k<1)requestAnimationFrame(step)};step()}

/* ================= SURFACE BATTLE ================= */
function surface(stage){
 const cv=stage.querySelector('canvas');const r=makeRenderer(cv);stage._r=r;
 const scene=new T.Scene();scene.background=new T.Color(0x241912);scene.fog=new T.Fog(0x241912,170,330);scene.environment=skyEnv(r);
 const cam=new T.PerspectiveCamera(38,2,.5,600);cam.position.set(-6,44,46);
 const ctl=new T.OrbitControls(cam,cv);ctl.target.set(3,0,0);ctl.enableDamping=true;ctl.enableZoom=false;ctl.enablePan=false;ctl.minPolarAngle=.25;ctl.maxPolarAngle=1.15;ctl.autoRotate=!reduce;ctl.autoRotateSpeed=.35;ctl.addEventListener('start',()=>ctl.autoRotate=false);
 sun(scene,V(-40,70,30),70,2048);
 const N=V(-24,0,-3),P=V(6,0,6),PIT=V(-8,0,13),D=V(9,0,-15),TW=V(-13,0,1),PEB=V(15,0,15),BAT=V(25,0,-3);
 const sm=(e0,e1,x)=>{const t=Math.min(1,Math.max(0,(x-e0)/(e1-e0)));return t*t*(3-2*t)};const HX=60,HZ=42;
 let dig=0;
 function H(x,z,noDig){const ef=sm(0,5,Math.min(HX-Math.abs(x),HZ-Math.abs(z)));let y=.3*Math.sin(x*.32)*Math.cos(z*.28)+.16*Math.sin(x*.9+z*.7)+.07*Math.sin(x*2.3)*Math.sin(z*1.9);
  const dn=Math.hypot(x-N.x,(z-N.z)*1.15);y+=4.2*(1-sm(0,11,dn))-1.2*(1-sm(0,1.6,Math.hypot(x-N.x-1,z-N.z+.5)));
  const dp=Math.hypot((x-P.x)/10,(z-P.z)/6.2);y-=1.1*(1-sm(.75,1.05,dp));
  y-=2.6*(1-sm(.3,3.2,Math.hypot(x-PIT.x,z-PIT.z)));
  y+=1.6*(1-sm(0,4,Math.hypot(x-TW.x,z-TW.z)))*0;
  if(!noDig){const dd=Math.hypot(x-D.x,z-D.z);y-=dig*(1-sm(.5,3.4,dd));y+=dig*1.05*Math.exp(-(((x-D.x-7)**2)+((z-D.z-2)**2))/4)}
  return y*ef}
 // terrain
 const tg=new T.PlaneGeometry(HX*2,HZ*2,180,126);tg.rotateX(-Math.PI/2);const tp=tg.attributes.position,cols=[],digIdx=[];
 const soil=new T.Color(0x7d5734),soil2=new T.Color(0x5b3e22),moss=new T.Color(0x56702a),mnd=new T.Color(0x8a4f2c),wet=new T.Color(0x3d2a17),C=new T.Color();
 for(let i=0;i<tp.count;i++){const x=tp.getX(i),z=tp.getZ(i);tp.setY(i,H(x,z));
  C.copy(soil).lerp(soil2,.5+.5*Math.sin(x*.7+z*.4)*Math.sin(z*.9-x*.2));
  const mo=Math.sin(x*.11+1)*Math.cos(z*.13)+.4*Math.sin(x*.4+z*.3);if(mo>.75)C.lerp(moss,Math.min(1,(mo-.75)*2.5));
  const dn=Math.hypot(x-N.x,(z-N.z)*1.15);if(dn<11)C.lerp(mnd,(1-dn/11)*.9);
  const dp=Math.hypot((x-P.x)/10,(z-P.z)/6.2);if(dp<1.35)C.lerp(wet,(1.35-dp)*1.6>1?1:(1.35-dp)*1.6);
  {const dq=Math.hypot(x-PIT.x,z-PIT.z);if(dq<3.4)C.lerp(new T.Color(0xc9a66b),.85);if(dq<1.1)C.lerp(wet,.8)}
  C.offsetHSL(0,0,(rnd()-.5)*.04);cols.push(C.r,C.g,C.b);
  if(Math.hypot(x-D.x-3.5,z-D.z-1)<9.5)digIdx.push(i)}
 tg.setAttribute('color',new T.Float32BufferAttribute(cols,3));tg.computeVertexNormals();
 const ter=new T.Mesh(tg,mat(0xffffff,.95,0,{vertexColors:true}));ter.receiveShadow=true;scene.add(ter);
 const gy=(x,z)=>H(x,z);
 // ---- antarium: soil walls seen through glass, glass tank, frame, table ----
 const FL=-22;
 function strata(wu){const c=document.createElement('canvas');c.width=Math.round(wu*12);c.height=264;const x=c.getContext('2d');const L=[[0,'#6e4a2a'],[.27,'#94703f'],[.5,'#93573a'],[.77,'#5b412e']];
  L.forEach(([y,col],i)=>{const y2=L[i+1]?L[i+1][0]:1;x.fillStyle=col;x.beginPath();x.moveTo(0,y*264);for(let k=0;k<=c.width;k+=20)x.lineTo(k,y*264+(i?Math.sin(k*.01+i*2)*7:0));x.lineTo(c.width,264);x.lineTo(0,264);x.fill()});
  for(let i=0;i<c.width*2;i++){x.fillStyle=rnd()<.5?'rgba(0,0,0,.2)':'rgba(255,235,200,.14)';x.beginPath();x.arc(rnd()*c.width,rnd()*264,1+rnd()*2.4,0,7);x.fill()}
  x.strokeStyle='#160d06';x.lineCap='round';x.lineWidth=12;for(let k=0;k<3;k++){x.beginPath();let px=rnd()*c.width,py=20+rnd()*120;x.moveTo(px,py);for(let j=0;j<5;j++){px+=(rnd()-.3)*90;py+=rnd()*30;x.lineTo(px,py)}x.stroke()}
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t}
 [[HX*2,0,HZ,0],[HX*2,0,-HZ,Math.PI],[HZ*2,HX,0,Math.PI/2],[HZ*2,-HX,0,-Math.PI/2]].forEach(([w,x,z,ry])=>{const m=new T.Mesh(new T.PlaneGeometry(w,-FL),mat(0xffffff,.95,0,{map:strata(w)}));m.position.set(x,FL/2,z);m.rotation.y=ry;m.receiveShadow=true;scene.add(m)});
 const GT=16,GB=FL-.6,glass=new T.MeshPhysicalMaterial({color:0xe4f1ff,roughness:.03,metalness:0,transparent:true,opacity:.13,envMapIntensity:2.4,clearcoat:1,side:T.DoubleSide,depthWrite:false});
 [[HZ*2+1,HX+.5,0,0],[HZ*2+1,-HX-.5,0,0],[HX*2+1,0,HZ+.5,1],[HX*2+1,0,-HZ-.5,1]].forEach(([w,cx,cz,ax])=>{const g=new T.Mesh(new T.BoxGeometry(ax?w:.25,GT-GB,ax?.25:w),glass);g.position.set(ax?0:cx,(GT+GB)/2,ax?cz:0);g.renderOrder=5;scene.add(g)});
 const frm=mat(0x1d1a17,.35,.7);const lowBars=[];[[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([a,b])=>{const m=new T.Mesh(new T.BoxGeometry(1.4,GT-GB+1,1.4),frm);m.position.set(a*(HX+.6),(GT+GB)/2,b*(HZ+.6));m.castShadow=true;scene.add(m)});
 [GT,GB].forEach(y=>{[[HX*2+2.6,0,HZ+.6],[HX*2+2.6,0,-HZ-.6]].forEach(([w,x,z])=>{const m=new T.Mesh(new T.BoxGeometry(w,1.2,1.2),frm);m.position.set(x,y,z);scene.add(m);if(y<0)lowBars.push(m)});[[HX+.6],[-HX-.6]].forEach(([x])=>{const m=new T.Mesh(new T.BoxGeometry(1.2,1.2,HZ*2+2.6),frm);m.position.set(x,y,0);scene.add(m);if(y<0)lowBars.push(m)})});
 const table=new T.Mesh(new T.PlaneGeometry(600,600),mat(0x4a3020,.55,0));table.rotation.x=-Math.PI/2;table.position.y=GB-.6;table.receiveShadow=true;scene.add(table);
 // ---- X-ray: tunnels and chambers under the surface ----
 const xr=new T.Group();xr.visible=false;scene.add(xr);let xray=false;
 const tunM=mat(0x2a1608,.9,0,{emissive:0xff7a1a,emissiveIntensity:.32,side:T.DoubleSide}),chM=mat(0x3a1e08,.8,0,{emissive:0xffa040,emissiveIntensity:.55});
 const tl=[[V(-23,2,-3.5),V(-22,-3,-2),V(-19,-7,1),V(-13.5,-9.5,3.5)],[V(-22,-3,-2),V(-27,-5,-6),V(-30.5,-6.4,-9)],[V(-19,-7,1),V(-25,-10,6),V(-28.5,-11.3,9.5)]];
 const tcur=tl.map(p=>new T.CatmullRomCurve3(p));tcur.forEach(c=>xr.add(new T.Mesh(new T.TubeGeometry(c,40,.95,10),tunM)));
 [[-10,-9.8,4,4.5,1.8,3.2],[-33,-6.6,-10,3.6,1.5,2.8],[-31,-11.6,10,3.6,1.5,3]].forEach(([x,y,z,a,b,c])=>xr.add(part(SPH,chM,a,b,c,x,y,z)));
 const xq=makeAnt({g:2.6,h:1.2,s:.7});xq.position.set(-10,-11.4,4);xr.add(xq);
 for(let i=0;i<8;i++)xr.add(part(SPH,mat(0xf4ecda,.4),.4,.28,.28,-33+i*.8,-11.9,9.4+(i%2)*.8));
 const tpaths=tcur.map(c=>samplePath(c.getSpacedPoints(40).map(v=>v.clone().setY(v.y-.85))));const xa=[];
 for(let i=0;i<6;i++){const a=makeAnt({s:.55,carry:true});a.userData.p=tpaths[i%3];a.userData.u=rnd();a.userData.d=i%2?1:-1;xr.add(a);xa.push(a)}
 const xbt=stage.querySelector('[data-xray]');const setX=on=>{xray=on;xbt&&xbt.setAttribute('aria-pressed',xray);xr.visible=xray;const m=ter.material;m.transparent=xray;m.opacity=xray?.32:1;m.depthWrite=!xray;m.needsUpdate=true;stones.visible=!xray;hole.visible=hole2.visible=!xray;lowBars.forEach(b=>b.visible=!xray);table.visible=!xray};if(xbt)xbt.addEventListener('click',()=>setX(!xray));
 // nest entrance + spoil crumbs
 const hole=new T.Mesh(new T.CircleGeometry(2,28),mat(0x0d0805,1));hole.rotation.x=-Math.PI/2;hole.position.set(N.x+1,gy(N.x+1,N.z-.5)+.35,N.z-.5);scene.add(hole);
 const hole2=hole.clone();hole2.scale.setScalar(.6);hole2.position.set(N.x-5,gy(N.x-5,N.z+5)+.08,N.z+5);hole2.rotation.x=-1.35;scene.add(hole2);
 const stones=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat(0xffffff,.85),700);const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler();
 for(let i=0;i<700;i++){let x,z;const near=i<220;if(near){const a=rnd()*6.3,d=2+rnd()*9;x=N.x+Math.cos(a)*d;z=N.z+Math.sin(a)*d*.85}else{x=(rnd()-.5)*112;z=(rnd()-.5)*78}
  if(Math.hypot((x-P.x)/10,(z-P.z)/6.2)<1.05){i--;continue}const s=near?.18+rnd()*.25:.12+rnd()*.35;E.set(rnd()*3,rnd()*3,rnd()*3);Q.setFromEuler(E);M.compose(V(x,gy(x,z)+s*.3,z),Q,V(s,s*.7,s));stones.setMatrixAt(i,M);
  stones.setColorAt(i,C.setHSL(.08,.2+rnd()*.2,near?.3+rnd()*.12:.18+rnd()*.2))}
 stones.castShadow=true;stones.receiveShadow=true;scene.add(stones);
 // big pebbles
 function pebble(x,z,r,col){const g=new T.IcosahedronGeometry(1,3),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=V(p.getX(i),p.getY(i),p.getZ(i));v.multiplyScalar(1+(Math.sin(v.x*3.1)+Math.sin(v.y*2.7+v.z*2))*.05);p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();
  const m=new T.Mesh(g,mat(col,.55,.05));m.scale.set(r,r*.62,r*.85);m.position.set(x,gy(x,z)+r*.25,z);m.rotation.y=rnd()*3;m.castShadow=m.receiveShadow=true;scene.add(m);return m.position.y+r*.6}
 const pebTop=pebble(PEB.x,PEB.z,3.4,0xa39d92);pebble(-2,-8,2.4,0x8e877b);pebble(36,16,4,0x9a9286);pebble(-40,-20,3,0xb0a898);
 // water
 const water=new T.Mesh(new T.CircleGeometry(1,72),new T.MeshPhysicalMaterial({color:0x2f8cc0,roughness:.04,metalness:0,clearcoat:1,transparent:true,opacity:.82,envMapIntensity:1.8}));
 water.scale.set(10.2,6.3,1);water.rotation.x=-Math.PI/2;water.position.set(P.x,-.45,P.z);water.receiveShadow=true;scene.add(water);
 const rip=[];for(let i=0;i<6;i++){const m=new T.Mesh(new T.RingGeometry(.9,1,48),new T.MeshBasicMaterial({color:0xe6f6ff,transparent:true,opacity:0,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=-.4;scene.add(m);rip.push({m,t:i/6})}
 // twig bridge
 const Ta=V(-4,0,13),Tb=V(17.5,0,-1.5);Ta.y=gy(Ta.x,Ta.z)+.6;Tb.y=gy(Tb.x,Tb.z)+.6;
 const bark=mat(0x76502e,.9);const tw=seg(Ta,Tb,.85,bark);tw.receiveShadow=true;scene.add(tw);
 scene.add(seg(V(5,Ta.y+.2,6.2).lerp(Ta,.2),V(3,4,3),.32,bark));scene.add(seg(Tb.clone().lerp(Ta,.15),V(18,3.2,-6),.28,bark));
 // fallen leaf
 const ls=new T.Shape();ls.moveTo(0,0);ls.quadraticCurveTo(5,4.5,12,0);ls.quadraticCurveTo(5,-4.5,0,0);const lg=new T.ShapeGeometry(ls,24);lg.rotateX(-Math.PI/2);const lp=lg.attributes.position;for(let i=0;i<lp.count;i++){const x=lp.getX(i),z=lp.getZ(i);lp.setY(i,Math.abs(z)*.25+Math.sin(x*.5)*.3)}lg.computeVertexNormals();
 const leaf=new T.Mesh(lg,mat(0x8aa33a,.6,0,{side:T.DoubleSide}));leaf.position.set(-44,gy(-44,18)+.5,18);leaf.rotation.y=.5;leaf.castShadow=leaf.receiveShadow=true;scene.add(leaf);
 scene.add(seg(V(-44,leaf.position.y+.4,18),V(-33,leaf.position.y+.4,12.6),.12,mat(0x6c8a2a,.6)));
 // cherry prize
 const ch=new T.Mesh(new T.SphereGeometry(4.6,40,28),new T.MeshPhysicalMaterial({color:0xa5121a,roughness:.18,clearcoat:1,clearcoatRoughness:.1}));ch.scale.y=.9;ch.position.set(34,gy(34,-20)+3.6,-20);ch.castShadow=true;scene.add(ch);
 scene.add(seg(V(34,ch.position.y+3.6,-20),V(31,ch.position.y+9,-23),.22,mat(0x5a6a24,.6)));
 // crumbs (food)
 const CR=V(-7,0,-17);const crm=mat(0xe2b86a,.75);for(let i=0;i<9;i++){const a=rnd()*6.3,d=rnd()*2.4,s=.6+rnd()*.9;const m=part(new T.DodecahedronGeometry(1,0),crm,s,s*.75,s,CR.x+Math.cos(a)*d,0,CR.z+Math.sin(a)*d);m.position.y=gy(m.position.x,m.position.z)+s*.5;m.rotation.set(rnd(),rnd()*3,rnd());m.receiveShadow=true;scene.add(m)}
 // tower
 const prof=[];for(let i=0;i<=12;i++){const k=i/12;prof.push(new T.Vector2(3.2*(1-k*.55)+Math.sin(k*9)*.18,k*6.5))}prof.push(new T.Vector2(.9,6.8));prof.push(new T.Vector2(0,6.8));
 const tg2=new T.LatheGeometry(prof,28);const towM=mat(0x9b6f43,.92);const tower=new T.Mesh(tg2,towM);tower.position.set(TW.x,gy(TW.x,TW.z)-.4,TW.z);tower.castShadow=tower.receiveShadow=true;scene.add(tower);
 [[1.8,2.6],[.5,4.4]].forEach(([a,y])=>{const hm=new T.Mesh(new T.CircleGeometry(.6,16),mat(0x0d0805,1));const rr=3.2*(1-y/6.5*.55);hm.position.set(TW.x+Math.cos(a)*rr*1.01,tower.position.y+y,TW.z+Math.sin(a)*rr*1.01);hm.lookAt(V(TW.x,hm.position.y,TW.z).multiplyScalar(1));hm.rotateY(Math.PI);scene.add(hm)});
 const tg3=makeAnt({g:1.5,color:0x5d3a1f,glow:0x9dff3a,s:.75});tg3.position.set(TW.x,tower.position.y+6.6,TW.z);tg3.rotation.y=-.6;scene.add(tg3);
 // resin wall
 const rc=new T.CatmullRomCurve3([V(-21,0,9),V(-17,0,13.5),V(-12,0,16.5),V(-7,0,18)].map(v=>(v.y=gy(v.x,v.z)+.45,v)));
 const resin=new T.Mesh(new T.TubeGeometry(rc,40,.95,12),new T.MeshPhysicalMaterial({color:0xd99a2b,roughness:.12,clearcoat:1,transparent:true,opacity:.9,emissive:0x5a2c00,emissiveIntensity:.35}));resin.castShadow=true;scene.add(resin);
 // dig ring
 const dr=new T.Mesh(new T.RingGeometry(4.1,4.5,48),new T.MeshBasicMaterial({color:0xf5a623,transparent:true,opacity:.75,depthWrite:false}));dr.rotation.x=-Math.PI/2;dr.position.set(D.x,gy(D.x,D.z,1)+.2,D.z);scene.add(dr);
 // grass
 const clumps=[[-44,-30,8],[2,-34,8],[44,26,8],[-34,30,8],[48,-4,7],[-50,6,6],[20,33,7],[-16,-34,6]];
 const grass=grassField(i=>{const c=clumps[i%clumps.length],a=rnd()*6.3,d=Math.sqrt(rnd())*c[2];const x=c[0]+Math.cos(a)*d,z=c[1]+Math.sin(a)*d;return[x,gy(x,z)-.1,z]},900);scene.add(grass);

 /* --- creatures --- */
 const BLK=0x2b231e,RED=0xb3301c,GRN=0x8bcf4f,REDR=0xe2513a,ants=[];
 const add=(a,x,z,ry)=>{a.position.set(x,gy(x,z),z);a.rotation.y=ry||0;scene.add(a);return a};
 // workers
 const trail=new T.CatmullRomCurve3([V(N.x+1.5,0,N.z-1.5),V(N.x+6,0,N.z-7),V(-14,0,-15),V(CR.x-1.5,0,CR.z+.5)]);const tpts=trail.getSpacedPoints(80).map(v=>(v.y=gy(v.x,v.z),v));const TP=samplePath(tpts);
 const workers=[];for(let i=0;i<16;i++){const a=makeAnt({carry:true,s:.62,g:.9});a.userData.off=(rnd()-.5)*1.6;a.userData.u=i/16;scene.add(a);workers.push(a)}
 // pheromone trail glow
 const pg=new T.TubeGeometry(new T.CatmullRomCurve3(tpts.map(v=>V(v.x,v.y+.08,v.z))),80,.35,6);const pher=new T.Mesh(pg,new T.MeshBasicMaterial({color:0x9cf06a,transparent:true,opacity:.22,depthWrite:false}));scene.add(pher);
 // squad crossing the twig
 const sq=[];const route=[V(-10,0,17),V(-6,0,14.2)];route.forEach(v=>v.y=gy(v.x,v.z));for(let i=0;i<=12;i++){const p=V().lerpVectors(Ta,Tb,i/12);p.y+=.72;route.push(p)}[V(20.5,0,-2.5),V(23,0,-3)].forEach(v=>{v.y=gy(v.x,v.z);route.push(v)});const SP=samplePath(route);
 for(let i=0;i<6;i++){const a=makeAnt(i%3==0?{h:1.6,m:1.1,s:.75,plate:true,flat:true}:{h:1.15,m:.8,s:.7});a.add(ring(GRN,1.9));a.userData.u=i*.085;scene.add(a);sq.push(a)}
 // battle cluster
 const fighters=[];
 for(let i=0;i<7;i++){const mine=i<3,a=makeAnt(mine?{h:1.15,m:.8,s:.7}:{color:RED,h:i%3?1.05:1.5,m:1,s:.72});a.add(ring(mine?GRN:REDR,1.9));
  const ang=i*.9,x=BAT.x+(mine?-1.8:1.8)+Math.cos(ang)*1.6,z=BAT.z+Math.sin(ang)*2.6;add(a,x,z,mine?0:Math.PI);a.userData.base=a.position.clone();a.userData.dir=mine?1:-1;fighters.push(a)}
 // pebble gunners (high ground)
 const gun=[];for(let i=0;i<2;i++){const a=makeAnt({g:1.5,color:0x5d3a1f,glow:0x9dff3a,s:.7});a.add(ring(GRN,1.9));a.position.set(PEB.x-1+i*2,pebTop-.4,PEB.z-.5+i);a.lookAt(BAT.x,a.position.y,BAT.z);a.rotateY(-Math.PI/2);scene.add(a);gun.push(a)}
 // raiders at the nest + pit
 const raid=[];[[-5,10],[-3,7.5],[-6.5,7]].forEach(([x,z],i)=>{const a=makeAnt({color:RED,m:1,s:.72});a.add(ring(REDR,1.9));add(a,x,z,Math.atan2(-(TW.z-z),TW.x-x));a.userData.base=a.position.clone();raid.push(a)});
 const guards=[];[[-9.5,5.5],[-8,3.5]].forEach(([x,z])=>{const a=makeAnt({h:1.15,m:.8,s:.7});a.add(ring(GRN,1.9));add(a,x,z,-.6);a.userData.base=a.position.clone();guards.push(a)});
 const stuck=makeAnt({color:RED,m:1,s:.72});stuck.add(ring(REDR,1.9));add(stuck,PIT.x,PIT.z);
 // ---- aphid farm: plant, herd, honeydew carriers, ladybug raid ----
 const AF=V(-24,0,-19);AF.y=gy(AF.x,AF.z);
 const stemC=new T.CatmullRomCurve3([V(AF.x,AF.y-.2,AF.z),V(AF.x+.6,AF.y+5,AF.z+.3),V(AF.x-.4,AF.y+10,AF.z),V(AF.x+.8,AF.y+14,AF.z-.4)]);
 const stemM=mat(0x5f9a2c,.55);const stem=new T.Mesh(new T.TubeGeometry(stemC,40,.55,10),stemM);stem.castShadow=true;scene.add(stem);
 const lsh=new T.Shape();lsh.moveTo(0,0);lsh.quadraticCurveTo(3,2.6,8,0);lsh.quadraticCurveTo(3,-2.6,0,0);const lfg=new T.ShapeGeometry(lsh,16);lfg.rotateX(-Math.PI/2);
 [[.35,0,.3],[.55,2.2,.1],[.75,4,.35],[.95,1,-.2]].forEach(([k,ry,tilt])=>{const p=stemC.getPoint(k);const l=new T.Mesh(lfg,mat(0x79b83a,.6,0,{side:T.DoubleSide}));l.position.copy(p);l.rotation.set(tilt,ry,-.35);l.castShadow=l.receiveShadow=true;scene.add(l)});
 function makeAphid(){const g=new T.Group(),m=mat(0x9fd84a,.35,0,{envMapIntensity:1.3});g.add(part(SPH,m,.75,.55,.55,-.3,.45,0));g.add(part(SPH,m,.3,.28,.3,.45,.45,0));[-1,1].forEach(sd=>{g.add(seg(V(-.7,.6,sd*.2),V(-1.1,.9,sd*.32),.06,mat(0x4a6a20,.5)));[.1,-.2,-.5].forEach(x=>g.add(seg(V(x,.35,sd*.3),V(x,-.05,sd*.65),.035,mat(0x4a6a20,.5))))});return g}
 const aph=[],drops=[];const hdM=new T.MeshStandardMaterial({color:0xf5b23a,emissive:0xd07a10,emissiveIntensity:.6,roughness:.1});
 for(let i=0;i<11;i++){const k=.12+i*.07,p=stemC.getPoint(k),tn=stemC.getTangent(k);const a=makeAphid();const ang=i*2.1;a.position.copy(p).add(V(Math.cos(ang)*.6,0,Math.sin(ang)*.6));a.quaternion.setFromUnitVectors(V(1,0,0),tn);a.rotateX(ang);a.scale.setScalar(.75);scene.add(a);aph.push(a);
  if(i%3===0){const d=new T.Mesh(SPH,hdM);d.scale.setScalar(.22);d.position.copy(a.position).add(V(Math.cos(ang)*.5,-.2,Math.sin(ang)*.5));scene.add(d);drops.push(d)}}
 const tend=[];for(let i=0;i<3;i++){const a=makeAnt({s:.5});scene.add(a);tend.push({a,k:.2+i*.25,ph:i*2})}
 const herders=[];[[AF.x+3,AF.z+3.5,-2.4],[AF.x-2.5,AF.z+3.8,-.6]].forEach(([x,z,ry])=>{const a=makeAnt({h:1.55,m:1.35,g:1.1,s:.65});a.add(ring(0x8bcf4f,1.9));add(a,x,z,ry);herders.push(a)});
 const lady=makeLadybug();lady.scale.setScalar(.9);scene.add(lady);
 const hpath=samplePath([V(AF.x+1,0,AF.z+1.5),V(-25,0,-12),V(N.x+1,0,N.z-1.5)].map(v=>(v.y=gy(v.x,v.z),v)));
 const hcar=[];for(let i=0;i<4;i++){const a=makeAnt({carry:true,cc:0xf5b23a,s:.6,g:.9});a.userData.u=i/4;scene.add(a);hcar.push(a)}
 // soil haulers: every grain dug is carried to the spoil heap
 const haul=[];for(let i=0;i<5;i++){const a=makeAnt({carry:true,cc:0x4e3019,s:.6,g:.9});a.userData.u=i/5;scene.add(a);haul.push(a)}
 // sapper
 const sap=makeAnt({h:1.3,g:1.1,m:.6,color:0x4a3524,s:.75,lt:1.4});sap.add(ring(GRN,1.9));scene.add(sap);
 // beetle, wasp, spider
 const beetle=makeBeetle();beetle.scale.setScalar(.95);scene.add(beetle);
 const wasp=makeWasp();wasp.scale.setScalar(.8);scene.add(wasp);
 const spider=makeSpider();spider.scale.setScalar(1.2);add(spider,41,-9,2.6);
 // acid shots
 const shots=[];const sg=new T.SphereGeometry(.28,10,8),smt=new T.MeshStandardMaterial({color:0xb6ff4a,emissive:0x8cff2a,emissiveIntensity:1.6});
 const splG=new T.RingGeometry(.2,.9,24);
 function shoot(from,to){const s=shots.find(s=>!s.on)||(()=>{const m=new T.Mesh(sg,smt);const sp=new T.Mesh(splG,new T.MeshBasicMaterial({color:0xb6ff4a,transparent:true,depthWrite:false}));sp.rotation.x=-Math.PI/2;scene.add(m,sp);const o={m,sp};shots.push(o);return o})();
  s.on=true;s.k=0;s.a=from.clone();s.b=to.clone();s.sk=0;s.m.visible=true}
 // dirt particles
 const NP=90,dirt=new T.InstancedMesh(new T.BoxGeometry(.3,.3,.3),mat(0x6b4526,.9),NP);dirt.castShadow=true;scene.add(dirt);const dp=[];for(let i=0;i<NP;i++)dp.push({p:V(0,-99,0),v:V(),l:0});
 let pi=0;
 // ---- planning mode: blueprints, drop zone, defense ghosts, squad battle plans ----
 const plan=new T.Group();plan.visible=false;scene.add(plan);let planOn=false;
 const ghost=new T.MeshBasicMaterial({color:0x6ad1ff,transparent:true,opacity:.35,depthWrite:false}),ghostW=new T.MeshBasicMaterial({color:0xbdf0ff,wireframe:true,transparent:true,opacity:.5});
 const gAdd=(g)=>{plan.add(new T.Mesh(g,ghost));plan.add(new T.Mesh(g,ghostW))};
 gAdd(new T.TubeGeometry(new T.CatmullRomCurve3([V(-30.5,-6.4,-9),V(-35,-6,-13),V(-39,-6.2,-16)]),24,.95,10));
 {const g=new T.SphereGeometry(1,20,12);g.scale(4.2,1.6,3);g.translate(-42.5,-6.4,-18.5);gAdd(g)}
 gAdd(new T.TubeGeometry(new T.CatmullRomCurve3([V(-10,-9.4,4.5),V(-7,-6,8),V(-5,-2.5,10),V(-4,1.2,11)]),30,.95,10));
 const dropC=new T.CatmullRomCurve3([V(-38,0,-14),V(-40,0,-4),V(-38,0,7)].map(v=>(v.y=gy(v.x,v.z)+.6,v)));
 const dropM=new T.MeshBasicMaterial({color:0xf5a623,transparent:true,opacity:.4,depthWrite:false});plan.add(new T.Mesh(new T.TubeGeometry(dropC,30,1.1,10),dropM));
 const dz=new T.Mesh(new T.RingGeometry(5.2,5.8,48),new T.MeshBasicMaterial({color:0xf5a623,transparent:true,opacity:.8,depthWrite:false}));dz.rotation.x=-Math.PI/2;dz.scale.set(1.1,2.4,1);dz.position.set(-39,gy(-39,-3)+.4,-3);plan.add(dz);
 {const gt=tg2.clone();gt.translate(3,gy(3,-1)-.4,-1);gAdd(gt)}
 {const pr=new T.Mesh(new T.RingGeometry(1.6,2.6,32),ghost);pr.rotation.x=-Math.PI/2;pr.position.set(-2,gy(-2,22)+.3,22);plan.add(pr)}
 const arrowM=[new T.MeshBasicMaterial({color:0x8bcf4f,transparent:true,opacity:.9,depthWrite:false}),new T.MeshBasicMaterial({color:0x4fd1ff,transparent:true,opacity:.9,depthWrite:false})];
 const cone=new T.ConeGeometry(.9,2.2,14);
 function arrow(pts,m){const c=new T.CatmullRomCurve3(pts.map(([x,z])=>V(x,gy(x,z)+.5,z)));plan.add(new T.Mesh(new T.TubeGeometry(c,60,.32,8),m));const e=c.getPoint(1),d=c.getTangent(1);const a=new T.Mesh(cone,m);a.position.copy(e);a.quaternion.setFromUnitVectors(UP,d);plan.add(a);
  pts.slice(1,-1).forEach(([x,z])=>{const w=new T.Mesh(new T.CircleGeometry(.9,20),m);w.rotation.x=-Math.PI/2;w.position.set(x,gy(x,z)+.55,z);plan.add(w)});return c}
 arrow([[17.5,-1.5],[21,-1],[24.5,-3]],arrowM[0]);
 arrow([[-15,-9],[-6,-12],[4,-8],[16,-8],[22,-7],[26.5,-4.5]],arrowM[1]);
 const sqB=[];for(let i=0;i<6;i++){const a=makeAnt({h:1.55,m:1.35,g:1.1,s:.7});a.add(ring(0x4fd1ff,1.9));const x=-17+(i%3)*1.8,z=-10.5+Math.floor(i/3)*2;a.position.set(x,gy(x,z),z);a.rotation.y=-.2;plan.add(a);sqB.push(a)}
 const pbt=stage.querySelector('[data-plan]');
 if(pbt)pbt.addEventListener('click',()=>{planOn=!planOn;pbt.setAttribute('aria-pressed',planOn);plan.visible=planOn;stage.classList.toggle('planning',planOn);stage._speed=planOn?.25:1;setX(planOn);if(planOn)camTween(cam,ctl,V(-10,74,66),V(-8,-4,-2))});
 // ---- slice view with fog of war ----
 r.localClippingEnabled=true;const cutP=new T.Plane(V(0,0,-1),4);let slicing=false;stage._cut=4;
 const OWNCH=[[-10,-9.8,4,4.5,1.8,3.2],[-33,-6.6,-10,3.6,1.5,2.8],[-31,-11.6,10,3.6,1.5,3]];
 const enemyT=[new T.CatmullRomCurve3([V(36,1,-20),V(32,-4,-14),V(26,-7,-6),V(18,-8,2),V(10,-8.5,8)]),new T.CatmullRomCurve3([V(32,-4,-14),V(38,-9,-6),V(42,-11,6)])];
 const ENCH=[[44,-11.4,8,3.6,1.5,3.2]];
 const own=[];tcur.forEach(c=>c.getSpacedPoints(60).forEach(p=>own.push(p)));OWNCH.forEach(([x,y,z])=>own.push(V(x,y,z)));own.push(V(N.x,0,N.z));
 const known=(x,y,z)=>{if(y>gy(x,z)-3.5&&x<24)return true;for(const p of own)if((p.x-x)**2+(p.y-y)**2+(p.z-z)**2<49)return true;return false};
 const fogTile=document.createElement('canvas');fogTile.width=fogTile.height=64;{const fx=fogTile.getContext('2d');fx.fillStyle='#0f0a07';fx.fillRect(0,0,64,64);for(let i=0;i<60;i++){fx.fillStyle=`rgba(${60+rnd()*40|0},${40+rnd()*30|0},25,.35)`;fx.fillRect(rnd()*64,rnd()*64,2,2)}fx.strokeStyle='rgba(120,90,60,.25)';fx.lineWidth=2;fx.beginPath();fx.moveTo(0,64);fx.lineTo(64,0);fx.stroke()}
 const SC=10,cc=document.createElement('canvas');cc.width=120*SC;cc.height=28*SC;const cx=cc.getContext('2d');const ctex=new T.CanvasTexture(cc);ctex.encoding=T.sRGBEncoding;ctex.repeat.set(1/120,1/28);ctex.offset.set(.5,22/28);
 const CX=x=>(x+60)*SC,CY=y=>(6-y)*SC;const fc2=document.createElement('canvas'),fm2=document.createElement('canvas');fc2.width=fm2.width=cc.width;fc2.height=fm2.height=cc.height;
 function drawCap(z){cx.clearRect(0,0,cc.width,cc.height);
  [[6,'#6e4a2a'],[-6,'#94703f'],[-11,'#93573a'],[-17,'#5b412e']].forEach(([y,c])=>{cx.fillStyle=c;cx.fillRect(0,CY(y),cc.width,cc.height)});
  let sd=7;const rr=()=>(sd=sd*16807%2147483647)/2147483647;for(let i=0;i<2600;i++){cx.fillStyle=rr()<.5?'rgba(0,0,0,.2)':'rgba(255,235,200,.13)';cx.beginPath();cx.arc(rr()*cc.width,rr()*cc.height,1+rr()*2.2,0,7);cx.fill()}
  const hole=(x,y,rx,ry,warm)=>{cx.fillStyle='#120a05';cx.beginPath();cx.ellipse(CX(x),CY(y),(rx+.2)*SC,(ry+.2)*SC,0,0,7);cx.fill();const g=cx.createRadialGradient(CX(x),CY(y),2,CX(x),CY(y),rx*SC);g.addColorStop(0,warm?'#7a4a1e':'#4a2a14');g.addColorStop(1,'#24150a');cx.fillStyle=g;cx.beginPath();cx.ellipse(CX(x),CY(y),rx*SC,ry*SC,0,0,7);cx.fill()};
  const tubeCut=(c,col)=>c.getSpacedPoints(160).forEach(p=>{const d=Math.abs(p.z-z);if(d<.95){const rad=Math.sqrt(.9-d*d);hole(p.x,p.y,rad,rad,col)}});
  const chCut=([x,y,cz,a,b,c],w)=>{const d=(z-cz)/c;if(Math.abs(d)<1){const k=Math.sqrt(1-d*d);hole(x,y,a*k,b*k,w)}};
  tcur.forEach(c=>tubeCut(c,1));OWNCH.forEach(c=>chCut(c,1));enemyT.forEach(c=>tubeCut(c,0));ENCH.forEach(c=>chCut(c,0));
  // fog of war over unknown soil
  fc2.getContext('2d').clearRect(0,0,fc2.width,fc2.height);const fx2=fc2.getContext('2d');fx2.fillStyle='#fff';for(let gx=-60;gx<60;gx+=1)for(let gyy=-22;gyy<6;gyy+=1){if(!known(gx+.5,gyy+.5,z))fx2.fillRect(CX(gx)-2,CY(gyy+1)-2,SC+4,SC+4)}
  fm2.getContext('2d').clearRect(0,0,fm2.width,fm2.height);const mx=fm2.getContext('2d');mx.filter='blur(6px)';mx.drawImage(fc2,0,0);mx.filter='none';mx.globalCompositeOperation='source-in';mx.fillStyle=cx.createPattern(fogTile,'repeat');mx.fillRect(0,0,fm2.width,fm2.height);mx.globalCompositeOperation='source-over';cx.drawImage(fm2,0,0);
  // vibration pings where enemy digging is heard inside the fog
  enemyT.forEach(c=>c.getSpacedPoints(160).forEach((p,i)=>{if(i%40===20&&Math.abs(p.z-z)<6&&!known(p.x,p.y,z)){[1,2,3].forEach(k=>{cx.strokeStyle=`rgba(255,90,60,${.9-k*.22})`;cx.lineWidth=3;cx.beginPath();cx.arc(CX(p.x),CY(p.y),k*1.3*SC,0,7);cx.stroke()})}}));
  ctex.needsUpdate=true}
 const capM=mat(0xffffff,.95,0,{map:ctex,emissive:0x2a1a10,emissiveIntensity:.25});let cap=null;
 function buildCap(z){if(cap){scene.remove(cap);cap.geometry.dispose()}const sh=new T.Shape();sh.moveTo(-60,-22);for(let x=-60;x<=60;x+=.75)sh.lineTo(x,gy(x,z)+.02);sh.lineTo(60,-22);sh.lineTo(-60,-22);
  cap=new T.Mesh(new T.ShapeGeometry(sh),capM);cap.position.z=z-.05;cap.receiveShadow=true;scene.add(cap);drawCap(z)}
 const sl=stage.querySelector('#slz'),sbt=stage.querySelector('[data-slice]');
 function setSlice(on){slicing=on;sbt&&sbt.setAttribute('aria-pressed',on);stage.classList.toggle('slicing',on);r.clippingPlanes=on?[cutP]:[];table.visible=!on;lowBars.forEach(b=>b.visible=!on);if(on){if(planOn)pbt.click();if(xray)setX(false);buildCap(stage._cut);camTween(cam,ctl,V(0,18,stage._cut+74),V(0,-8,stage._cut))}else if(cap){scene.remove(cap)}}
 if(sbt)sbt.addEventListener('click',()=>setSlice(!slicing));
 if(sl)sl.addEventListener('input',()=>{const z=+sl.value;stage._cut=z;cutP.constant=z;if(slicing)buildCap(z);stage.querySelector('#slzv').textContent=(z>=0?'+':'')+z});
 // labels
 const lb=labels(stage);const L=(t,x,y,z,c)=>lb.add(t,typeof x==='function'?x:V(x,y,z),c);
 L('Your nest',N.x,6.5,N.z);L('Spitter tower',TW.x,9,TW.z,'y');L('Pit trap',PIT.x,1.5,PIT.z);L('Resin wall',-15,3,15,'y');{const q=L('Squad of 6',()=>sq[2].position.clone().setY(sq[2].position.y+2.6),'g');q.on=()=>!planOn}L('Twig bridge',()=>V().lerpVectors(Ta,Tb,.32).setY(Ta.y+2.4));
 L('Gunners on high ground',PEB.x,pebTop+2,PEB.z,'g');L('Red raiders',BAT.x+3,3.5,BAT.z-2.5,'r');L('Ground beetle',()=>beetle.position.clone().setY(5),'r');L('Wasp',()=>wasp.position.clone().setY(wasp.position.y+2.5),'r');
 L('Sapper digging',D.x,3.2,D.z,'y');L('Crumbs: food',CR.x,3,CR.z);L('Fallen cherry: the prize',34,12,-20);L('Wolf spider lurking',()=>spider.position.clone().setY(6),'r');L('Puddle',P.x-6,1,P.z-3,'b');L('Aphid farm: honeydew',AF.x,AF.y+16.5,AF.z,'g');L('Ladybug raid',()=>lady.position.clone().setY(lady.position.y+2.6),'r');
 {[['Your royal chamber',-10,-6.4,'y',4],['Explored: tunnels your ants know',-30,-1,''],['Unknown soil',38,-18,''],['Digging heard here',20,-3.5,'r']].forEach(([t,x,y,c,cz])=>{const q=L(t,()=>V(x,y,stage._cut+.3),c);q.slice=true;q.on=()=>slicing&&(cz===undefined||Math.abs(stage._cut-cz)<3)})}L('Spoil heap: dug soil goes here',D.x+7,4.5,D.z+2,'y');L('Glass wall: the edge of the map',0,GT+1,HZ+.6);
 {const it=L('Royal chamber (X-ray)',-10,-6.5,4,'y');it.on=()=>xray;const i2=L('Tunnels under the surface',-27,-2.5,-6);i2.on=()=>xray&&!planOn;
  [['1. Planned granary',-42.5,-3.5,-18.5,'b'],['2. Exit tunnel to the surface',-4,3.5,11,'b'],['Drop zone: dug soil becomes a wall',-39,3.5,-3,'y'],['Planned spitter tower',3,9,-1,'b'],['Planned pit trap',-2,2.5,22,'b'],['Squad A: attack',21,3,-1,'g'],['Squad B: flank, then attack together on Go',-4,3,-13,'b']].forEach(([t,x,y,z,c])=>{const q=L(t,x,y,z,c);q.on=()=>planOn;q.plan=true})}
 // camera buttons
 const views={overview:[V(0,128,150),V(0,-8,0)],battle:[V(-6,44,46),V(3,0,0)],close:[V(13,9,8),V(22,1,-3)]};
 stage.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{stage.querySelectorAll('[data-view]').forEach(x=>x.setAttribute('aria-pressed',x===b));const v=views[b.dataset.view];camTween(cam,ctl,v[0],v[1])}));
 const lbt=stage.querySelector('[data-lbl]');if(lbt){const set=on=>{stage.classList.toggle('nolbl',!on);lbt.setAttribute('aria-pressed',on)};set(innerWidth>640);lbt.addEventListener('click',()=>set(stage.classList.contains('nolbl')))}

 const tmp=V(),prev=V();let lastShot=0,lastShot2=0,digT=0,lastNorm=0;
 function update(t,dt){
  grass.userData.uT.value=t;
  // workers
  workers.forEach((a,i)=>{const u=a.userData;u.u=(u.u+dt*.025)%1;const out=u.u<.5,k=out?u.u*2:2-u.u*2;TP.at(k,tmp);TP.at(out?k+.01:k-.01,prev);
   const dx=prev.x-tmp.x,dz=prev.z-tmp.z,l=Math.hypot(dx,dz)||1;const x=tmp.x+(-dz/l)*u.off,z=tmp.z+(dx/l)*u.off;
   a.position.set(x,gy(x,z),z);a.rotation.y=Math.atan2(-dz,dx);u.crumb.visible=!out;animate(a,t,1)});
  // squad
  sq.forEach(a=>{const u=a.userData;u.u=(u.u+dt*.03)%1;SP.at(u.u,tmp);SP.at(u.u+.004,prev);a.position.copy(tmp);a.rotation.y=Math.atan2(-(prev.z-tmp.z),prev.x-tmp.x);
   const f=Math.min(1,u.u/.05,(1-u.u)/.05);a.scale.setScalar(.72*Math.max(.001,f));animate(a,t,1)});
  // fighters lunge
  fighters.concat(raid,guards).forEach((a,i)=>{const u=a.userData;const s=Math.sin(t*5+u.ph);a.position.x=u.base.x+(u.dir||Math.cos(a.rotation.y))*Math.max(0,s)*.5;a.rotation.z=.12+Math.max(0,s)*.25;animate(a,t,.2)});
  stuck.rotation.y=Math.sin(t*3)*1.2;stuck.rotation.z=.4+Math.sin(t*7)*.15;animate(stuck,t,1);
  // sapper dig cycle
  digT=(t%16);dig=digT<12?digT/12*2.4:2.4*(1-(digT-12)/4);
  if(t-lastNorm>.06){digIdx.forEach(i=>tp.setY(i,H(tp.getX(i),tp.getZ(i))));tp.needsUpdate=true;tg.computeVertexNormals();lastNorm=t}
  const sa=t*.6;sap.position.set(D.x+Math.cos(sa)*1.6,gy(D.x+Math.cos(sa)*1.6,D.z+Math.sin(sa)*1.6)+.1,D.z+Math.sin(sa)*1.6);sap.rotation.set(0,-sa+Math.PI,.5+Math.sin(t*10)*.12);animate(sap,t,.6);
  if(digT<12&&!reduce)for(let j=0;j<2;j++){const p=dp[pi++%NP];p.p.set(D.x+(rnd()-.5),gy(D.x,D.z)+.3,D.z+(rnd()-.5));const a=rnd()*6.3;p.v.set(Math.cos(a)*2+3,5+rnd()*4,Math.sin(a)*2-1);p.l=1.3}
  dp.forEach((p,i)=>{if(p.l>0){p.l-=dt;p.v.y-=15*dt;p.p.addScaledVector(p.v,dt);const gyv=gy(p.p.x,p.p.z);if(p.p.y<gyv){p.p.y=gyv;p.v.set(0,0,0)}}
   M.compose(p.l>0?p.p:V(0,-99,0),Q.set(0,0,0,1),V(1,1,1));dirt.setMatrixAt(i,M)});dirt.instanceMatrix.needsUpdate=true;
  tend.forEach(o=>{const k=o.k+Math.sin(t*.4+o.ph)*.08,p=stemC.getPoint(k),tn=stemC.getTangent(k);o.a.position.copy(p).add(V(Math.cos(o.ph)*.65,0,Math.sin(o.ph)*.65));o.a.quaternion.setFromUnitVectors(V(1,0,0),tn.clone().multiplyScalar(Math.cos(t*.4+o.ph)>0?1:-1));animate(o.a,t,.6)});
  aph.forEach((a,i)=>{a.children[0].scale.y=.55+Math.sin(t*2+i)*.03});drops.forEach((d,i)=>d.scale.setScalar(.18+.06*Math.sin(t*2+i)));
  {const lt=(t*.05)%1,lx=AF.x+9-lt*6,lz=AF.z+8-lt*4.5;lady.position.set(lx,gy(lx,lz),lz);lady.rotation.y=Math.atan2(4.5,-6)+Math.PI;animate(lady,t,.5);herders.forEach((h,j)=>{h.lookAt(lady.position.x,h.position.y,lady.position.z);h.rotateY(-Math.PI/2);h.rotation.z=.15+Math.max(0,Math.sin(t*5+j))*.2;animate(h,t,.2)})}
  hcar.forEach(a=>{const u=a.userData;u.u=(u.u+dt*.035)%1;const go=u.u<.5,k=go?u.u*2:2-u.u*2;hpath.at(k,tmp);hpath.at(go?k+.01:k-.01,prev);a.position.copy(tmp);a.rotation.y=Math.atan2(-(prev.z-tmp.z),prev.x-tmp.x);u.crumb.visible=go;animate(a,t,1)});
  haul.forEach((a,i)=>{const u=a.userData;u.u=(u.u+dt*.12)%1;const go=u.u<.5,k=go?u.u*2:2-u.u*2;const ax=D.x+2.4,az=D.z+.4+(i-2)*.5,bx=D.x+6.2,bz=D.z+2+(i-2)*.4;
   const x=ax+(bx-ax)*k,z=az+(bz-az)*k;a.position.set(x,gy(x,z),z);a.rotation.y=Math.atan2(-(bz-az)*(go?1:-1),(bx-ax)*(go?1:-1));u.crumb.visible=go;animate(a,t,1)});
  if(xray)xa.forEach(a=>{const u=a.userData;u.u=(u.u+dt*.06*u.d+1)%1;u.p.at(u.u,tmp);u.p.at(u.u+.02*u.d,prev);a.position.copy(tmp);a.lookAt(prev);a.rotateY(-Math.PI/2);u.crumb.visible=u.d<0;animate(a,t,1)});
  // beetle
  const ba=t*.12;beetle.position.set(31+Math.cos(ba)*6,0,8+Math.sin(ba)*4);beetle.position.y=gy(beetle.position.x,beetle.position.z);beetle.rotation.y=-ba-Math.PI/2+Math.PI;animate(beetle,t,.45);
  beetle.rotation.y=Math.atan2(-(Math.cos(ba)*4),-Math.sin(ba)*6);
  // wasp figure 8
  const wa=t*.45,wx=10+Math.sin(wa)*16,wz=-2+Math.sin(wa*2)*7;const nx=10+Math.sin(wa+.02)*16,nz=-2+Math.sin((wa+.02)*2)*7;wasp.position.set(wx,13+Math.sin(t*2)*.8,wz);wasp.rotation.y=Math.atan2(-(nz-wz),nx-wx);wasp.rotation.z=Math.sin(t*2)*.1;animate(wasp,t,0);
  animate(spider,t,.05);
  // water ripples
  rip.forEach(r=>{r.t+=dt*.25;if(r.t>1){r.t=0;const a=rnd()*6.3,d=rnd()*.7;r.m.position.x=P.x+Math.cos(a)*d*9;r.m.position.z=P.z+Math.sin(a)*d*5.5}const s=.3+r.t*2.6;r.m.scale.set(s,s,s);r.m.material.opacity=(1-r.t)*.5});
  // shots
  if(t-lastShot>.9){lastShot=t;const g=gun[Math.floor(rnd()*2)],f=fighters[3+Math.floor(rnd()*4)];shoot(g.position.clone().setY(g.position.y+.8),f.position.clone())}
  if(t-lastShot2>1.3){lastShot2=t;const f=raid[Math.floor(rnd()*3)];shoot(V(TW.x,tower.position.y+7.3,TW.z),f.position.clone())}
  shots.forEach(s=>{if(!s.on){if(s.sk>0){s.sk-=dt;const k=1-s.sk/.5;s.sp.scale.setScalar(.5+k*2);s.sp.material.opacity=(1-k)*.8}else s.sp.visible=false;return}
   s.k+=dt*1.1;const k=Math.min(1,s.k);s.m.position.lerpVectors(s.a,s.b,k);s.m.position.y+=Math.sin(k*Math.PI)*6;
   if(k>=1){s.on=false;s.m.visible=false;s.sp.visible=true;s.sp.position.copy(s.b).setY(s.b.y+.15);s.sk=.5}});
 }
 runStage(stage,scene,cam,ctl,update,lb);
}

/* ================= UNDERGROUND CUTAWAY ================= */
function underground(stage){
 const cv=stage.querySelector('canvas');const r=makeRenderer(cv);stage._r=r;
 const scene=new T.Scene();scene.background=new T.Color(0x1a120c);scene.environment=skyEnv(r);
 const cam=new T.PerspectiveCamera(36,2,.5,300);cam.position.set(-16,16,46);
 const ctl=new T.OrbitControls(cam,cv);ctl.target.set(0,-8,-3);ctl.enableDamping=true;ctl.enableZoom=false;ctl.enablePan=false;ctl.minAzimuthAngle=-.8;ctl.maxAzimuthAngle=.8;ctl.minPolarAngle=.12;ctl.maxPolarAngle=1.75;
 const d=sun(scene,V(-25,40,45),40,2048);d.intensity=1.6;
 const W=60,Hh=26,S=30,cw=W*S,chh=Hh*S;const X=x=>(x+W/2)*S,Y=y=>-y*S;
 const tun=[ [[-18,.6],[-18,-3],[-16,-6],[-17,-9],[-14,-12],[-10,-13.6]], [[-17,-9],[-21,-10],[-23,-12.3]], [[-18,-3],[-22,-4.6]], [[-16,-6],[-11,-6.6],[-6,-7.6]], [[-8,.6],[-9,-3],[-11,-6.6]], [[-24,-15],[-23,-19],[-20,-21.2]], [[12.5,.6],[12,-3],[14,-6.5],[17.5,-9.6]] ];
 const FLOOD=[[12.5,.6],[12,-3],[14,-6.5],[17.5,-9.6],[19.5,-10.8]],RC=[20.5,-10.6,3.4,1.6];
 const cham=[[-8,-14.6,5.2,2.3],[-24.5,-13.6,4,1.9],[-24.5,-5,3.6,1.7],[-2.5,-8.1,4.2,1.9],[20.5,-10.6,3.4,1.6]];
 const enemy=[[25,.6],[23,-3],[19,-6],[13,-8],[7,-8.6],[1.6,-8.3]];
 const base=document.createElement('canvas');base.width=cw;base.height=chh;const b=base.getContext('2d');
 const bumpC=document.createElement('canvas');bumpC.width=cw;bumpC.height=chh;const bb=bumpC.getContext('2d');
 const lay=[[0,'#6e4a2a'],[-6,'#94703f'],[-11,'#93573a'],[-17,'#5b412e'],[-21.8,'#2c5574']];
 lay.forEach(([y,c],i)=>{const y2=lay[i+1]?lay[i+1][0]:-26;b.fillStyle=c;b.beginPath();b.moveTo(0,Y(y));for(let x=0;x<=cw;x+=30)b.lineTo(x,Y(y)+(i?Math.sin(x*.004+i)*14:0));b.lineTo(cw,chh);b.lineTo(0,chh);b.fill()});
 bb.fillStyle='#808080';bb.fillRect(0,0,cw,chh);
 for(let i=0;i<5000;i++){const x=rnd()*cw,y=rnd()*chh*.84,r=1+rnd()*3.5;b.fillStyle=rnd()<.5?'rgba(0,0,0,.18)':'rgba(255,235,200,.12)';b.beginPath();b.arc(x,y,r,0,7);b.fill();bb.fillStyle=rnd()<.5?'#6a6a6a':'#a0a0a0';bb.beginPath();bb.arc(x,y,r,0,7);bb.fill()}
 // rock + roots
 const rock=(ctx,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(X(9),Y(-15));ctx.quadraticCurveTo(X(12),Y(-12.5),X(16),Y(-14));ctx.quadraticCurveTo(X(18.5),Y(-17),X(14),Y(-18.6));ctx.quadraticCurveTo(X(9),Y(-18.5),X(9),Y(-15));ctx.fill()};rock(b,'#7d776d');rock(bb,'#d0d0d0');
 const root=(ctx,c,w)=>{ctx.strokeStyle=c;ctx.lineCap='round';ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(X(6),0);ctx.bezierCurveTo(X(7),Y(-5),X(4),Y(-9),X(6),Y(-15));ctx.moveTo(X(5.2),Y(-7));ctx.bezierCurveTo(X(8),Y(-8),X(10),Y(-9),X(11),Y(-11));ctx.stroke()};root(b,'#c8a77a',14);root(bb,'#c0c0c0',14);
 const path=(ctx,pts,n)=>{ctx.beginPath();ctx.moveTo(X(pts[0][0]),Y(pts[0][1]));const ps=pts.slice(1,n);ps.forEach(p=>ctx.lineTo(X(p[0]),Y(p[1])))};
 const drawT=(ctx,pts,w,c,n)=>{ctx.strokeStyle=c;ctx.lineWidth=w*S;ctx.lineCap=ctx.lineJoin='round';path(ctx,pts,n||pts.length);ctx.stroke()};
 tun.forEach(p=>{drawT(b,p,2.6,'#120a05');drawT(bb,p,2.6,'#000')});cham.forEach(([x,y,rx,ry])=>{[b,bb].forEach((c,j)=>{c.fillStyle=j?'#000':'#120a05';c.beginPath();c.ellipse(X(x),Y(y),(rx+.25)*S,(ry+.25)*S,0,0,7);c.fill()})});
 tun.forEach(p=>drawT(b,p,2.1,'#2b1b0e'));
 cham.forEach(([x,y,rx,ry])=>{const g=b.createRadialGradient(X(x),Y(y),5,X(x),Y(y),rx*S);g.addColorStop(0,'#6b4521');g.addColorStop(1,'#26170b');b.fillStyle=g;b.beginPath();b.ellipse(X(x),Y(y),rx*S,ry*S,0,0,7);b.fill()});
 // flooded dead end
 b.save();b.beginPath();b.rect(0,Y(-18.2),cw,chh);b.clip();drawT(b,tun[5],2.1,'#3b86b8');b.restore();
 const fc=document.createElement('canvas');fc.width=cw;fc.height=chh;const f=fc.getContext('2d');
 const tex=new T.CanvasTexture(fc);tex.encoding=T.sRGBEncoding;tex.anisotropy=4;const bump=new T.CanvasTexture(bumpC);
 let lastN='';function paint(n,wf,fl){const key=n+'|'+wf+'|'+fl;if(key===lastN)return;lastN=key;f.drawImage(base,0,0);const pts=[];const sp=samplePath(enemy.map(p=>V(p[0],p[1],0)));for(let i=0;i<=n;i++){sp.at(i/100*.999,tmp);pts.push([tmp.x,tmp.y])}if(pts.length>1){drawT(f,pts,2.5,'#120a05');drawT(f,pts,2,'#3a1d12')}
  if(wf>0){const fp=samplePath(FLOOD.map(p=>V(p[0],p[1],0))),wp=[];for(let i=0;i<=wf;i++){fp.at(i/100*.999,tmp);wp.push([tmp.x,tmp.y])}if(wp.length>1){drawT(f,wp,1.7,'#3f9ad0');drawT(f,wp,.6,'#9fd9f5')}}
  if(fl>0){const [x,y,rx,ry]=RC,lvl=y-ry+fl/20*ry*2;f.save();f.beginPath();f.rect(0,Y(lvl),cw,chh);f.clip();f.fillStyle='#3b86b8';f.beginPath();f.ellipse(X(x),Y(y),rx*S,ry*S,0,0,7);f.fill();f.fillStyle='rgba(200,235,255,.6)';f.fillRect(X(x-rx),Y(lvl),rx*2*S,3);f.restore()}
  tex.needsUpdate=true}
 const tmp=V();
 const front=mat(0xffffff,.95,0,{map:tex,bumpMap:bump,bumpScale:3});const sideM=mat(0x5a3d22,.95),topM=mat(0x6d7a34,.9);
 const box=new T.Mesh(new T.BoxGeometry(W,Hh,10),[sideM,sideM,topM,sideM,front,sideM]);box.position.set(0,-Hh/2,-5);box.receiveShadow=true;scene.add(box);
 paint(0,0,0);
 const gl2=new T.Mesh(new T.BoxGeometry(W+.6,Hh+6,.25),new T.MeshPhysicalMaterial({color:0xe4f1ff,roughness:.03,transparent:true,opacity:.1,envMapIntensity:2.4,clearcoat:1,depthWrite:false}));gl2.position.set(0,-Hh/2+3,.45);gl2.renderOrder=5;scene.add(gl2);
 const fr2=mat(0x1d1a17,.35,.7);[[0,3.3,W+2.2,1],[0,-Hh-.5,W+2.2,1]].forEach(([x,y,w,h])=>{const m=new T.Mesh(new T.BoxGeometry(w,h,1.2),fr2);m.position.set(x,y,.3);scene.add(m)});[-1,1].forEach(a=>{const m=new T.Mesh(new T.BoxGeometry(1,Hh+5,1.2),fr2);m.position.set(a*(W/2+.6),-Hh/2+1.4,.3);m.castShadow=true;scene.add(m)});
 const v2={surface:[V(0,46,14),V(0,0,-5)],both:[V(-16,16,46),V(0,-8,-3)],under:[V(0,-11,54),V(0,-11,0)]};
 stage.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{stage.querySelectorAll('[data-view]').forEach(x=>x.setAttribute('aria-pressed',x===b));const v=v2[b.dataset.view];camTween(cam,ctl,v[0],v[1])}));
 // surface details
 const mound=new T.Mesh(new T.SphereGeometry(1,32,16,0,Math.PI*2,0,Math.PI/2),mat(0x9a7046,.95));mound.scale.set(5,2.2,4.2);mound.position.set(-18,0,-3);mound.castShadow=mound.receiveShadow=true;scene.add(mound);
 const pud=new T.Mesh(new T.CircleGeometry(1,40),new T.MeshPhysicalMaterial({color:0x2f8cc0,roughness:.05,clearcoat:1}));pud.scale.set(6,3.5,1);pud.rotation.x=-Math.PI/2;pud.position.set(15,.05,-5);scene.add(pud);
 const grass=grassField(i=>{let x=(rnd()-.5)*W*.98,z=-rnd()*9.6-.2;if(Math.abs(x+18)<5.5&&z>-7)x+=12;if(Math.hypot((x-15)/6,(z+5)/3.5)<1.1)x-=14;return[x,0,z]},420);grass.scale.y=.55;scene.add(grass);
 // surface traffic on top, so both levels move at once
 const top=[];for(let i=0;i<6;i++){const a=makeAnt({s:.5,carry:true});a.userData.u=rnd();a.userData.d=i%2?1:-1;scene.add(a);top.push(a)}
 // ants in tunnels
 const ZF=.75,crew=[];const routes=[tun[0],tun[3],[...tun[0].slice(0,4),...tun[1].slice(1)],tun[4]].map(p=>samplePath(p.map(q=>V(q[0],q[1]-.95,ZF))));
 for(let i=0;i<12;i++){const a=makeAnt({carry:true,s:.5,g:.9});a.userData.r=routes[i%4];a.userData.u=rnd();a.userData.sp=.04+rnd()*.03;a.userData.dir=i%2?1:-1;scene.add(a);crew.push(a)}
 const queen=makeAnt({g:2.7,h:1.25,s:.78,wings:false});queen.position.set(-7,-14.6-2.3+.05,ZF+.3);scene.add(queen);
 const atts=[];[[-11.2,-16.85,0],[-3.6,-16.85,Math.PI],[-9.8,-16.85,0]].forEach(([x,y,ry])=>{const a=makeAnt({s:.45});a.position.set(x,y,ZF+.9);a.rotation.y=ry;scene.add(a);atts.push(a)});
 const egg=mat(0xf4ecda,.35);for(let i=0;i<9;i++){const e=part(SPH,egg,.42,.28,.28,-27.5+i*.75,-15.2+((i%3)?.0:.25),ZF+.2+(i%2)*.4);e.rotation.z=.3*(rnd()-.5);scene.add(e)}
 const fm=mat(0xe2b86a,.7);for(let i=0;i<10;i++){const s=.38+rnd()*.25;scene.add(part(new T.DodecahedronGeometry(1,0),fm,s,s,s,-5.5+i*.62,-9.7+s+((i%3)*.3),ZF+.3+(i%2)*.4))}
 const hallA=[];for(let i=0;i<3;i++){const a=makeAnt({s:.45});a.position.set(-26.5+i*1.6,-6.6,ZF+.4);a.rotation.y=i%2?Math.PI:0;scene.add(a);hallA.push(a)}
 [[-8,-14.6],[-24.5,-13.6],[-2.5,-8.1],[-24.5,-5]].forEach(([x,y])=>{const p=new T.PointLight(0xffb45a,1.3,14,2);p.position.set(x,y,3);scene.add(p)});
 // enemy sappers
 const reds=[0,1,2].map(i=>{const a=makeAnt({color:0xb3301c,m:1,s:.5,h:i?1:1.3});scene.add(a);return a});const esp=samplePath(enemy.map(p=>V(p[0],p[1]-.95,ZF)));
 const NP=40,dirt=new T.InstancedMesh(new T.BoxGeometry(.22,.22,.22),mat(0x8a5a32,.9),NP);scene.add(dirt);const dp=[];for(let i=0;i<NP;i++)dp.push({p:V(0,-99,0),v:V(),l:0});let pi=0;const MM=new T.Matrix4(),QQ=new T.Quaternion();
 const floaters=[0,1,2].map(i=>{const a=makeAnt({color:0xb3301c,s:.45,m:1});a.position.set(18.6+i*1.6,-12,ZF+.3);a.rotation.y=i%2?Math.PI:0;scene.add(a);return a});
 const lb=labels(stage);const L=(t,x,y,c)=>lb.add(t,typeof x==='function'?x:V(x,y,1),c);
 L('Royal chamber: the queen',-8,-11.8);L('Nursery',-24.5,-11.2);L('Living hall',-24.5,-2.9);L('Granary',-2.5,-5.8);L('Red sappers tunneling in',()=>reds[0].position.clone().setY(reds[0].position.y+2.6),'r');L('Root highway',4.6,-12.6);L('Bedrock',13.4,-19.4);L('Water table: dig here and it floods',-12,-22.9,'b');L('Flood channel dug from the puddle',9.5,-1.6,'b');L('Rival chamber fills from the bottom up',20.5,-7.4,'r');
 const prevV=V();
 function update(t,dt){grass.userData.uT.value=t;
  crew.forEach(a=>{const u=a.userData;u.u=(u.u+dt*u.sp*u.dir+1)%1;u.r.at(u.u,tmp);u.r.at(u.u+.01*u.dir,prevV);a.position.copy(tmp);const dx=prevV.x-tmp.x,dy=prevV.y-tmp.y;
   const ang=Math.atan2(dy,Math.abs(dx));a.rotation.set(0,dx<0?Math.PI:0,ang);u.crumb.visible=u.dir<0;animate(a,t,1)});
  top.forEach(a=>{const u=a.userData;u.u=(u.u+dt*.02*u.d+1)%1;const x=-18+u.u*30;a.position.set(x,.02,-1.5-(u.d>0?0:1.4));a.rotation.y=u.d>0?0:Math.PI;u.crumb.visible=u.d<0;animate(a,t,1)});
  animate(queen,t,.08);queen.userData.B.position.y=Math.sin(t*1.5)*.03;atts.forEach(a=>{animate(a,t,.2);a.rotation.z=Math.sin(t*3+a.userData.ph)*.1});hallA.forEach(a=>animate(a,t,.05));
  const cyc=t%26,k=Math.min(1,cyc/20);const fc=t%18,wf=fc<3?0:Math.min(100,Math.floor((fc-3)/5*100)),fl=fc<7?0:Math.min(20,Math.floor((fc-7)/7*20));paint(Math.floor(k*100),wf,fl);
  pud.scale.set(6-fl*.1,3.5-fl*.06,1);floaters.forEach((a,i)=>{const lvl=RC[1]-RC[3]+fl/20*RC[3]*2;a.position.y=Math.max(RC[1]-RC[3]+.02,lvl-.25+Math.sin(t*2+i)*.1);a.rotation.z=fl>4?Math.sin(t*1.5+i)*.4:0;animate(a,t,fl>4?1.4:.1)});
  reds.forEach((a,i)=>{const kk=Math.max(0,k-i*.06);esp.at(kk*.999,tmp);esp.at(Math.max(0,kk*.999-.01),prevV);a.position.copy(tmp);a.position.z=ZF+.1*i;const dx=tmp.x-prevV.x,dy=tmp.y-prevV.y;a.rotation.set(0,dx<0?Math.PI:0,Math.atan2(dy,Math.abs(dx)||.001));a.visible=cyc<23;animate(a,t,k<1?.7:.15)});
  if(k<1&&!reduce){const p=dp[pi++%NP];p.p.copy(reds[0].position).add(V(-.8,.6,.2));p.v.set(1+rnd()*2,2+rnd()*2,rnd());p.l=.8}
  dp.forEach((p,i)=>{if(p.l>0){p.l-=dt;p.v.y-=9*dt;p.p.addScaledVector(p.v,dt)}MM.compose(p.l>0?p.p:V(0,-99,0),QQ,V(1,1,1));dirt.setMatrixAt(i,MM)});dirt.instanceMatrix.needsUpdate=true;
 }
 runStage(stage,scene,cam,ctl,update,lb);
}

/* ================= PORTRAITS ================= */
function portraits(){
 const imgs=[...document.querySelectorAll('img[data-p]')];if(!imgs.length)return;
 const cv=document.createElement('canvas');const r=makeRenderer(cv,true);r.setPixelRatio(1);r.setClearColor(0x000000,0);
 const scene=new T.Scene();scene.environment=skyEnv(r);const d=sun(scene,V(-6,14,10),12,1024);d.intensity=2.4;
 const fill=new T.DirectionalLight(0xffd9a8,.7);fill.position.set(8,4,-6);scene.add(fill);
 const fl=new T.Mesh(new T.PlaneGeometry(80,80),new T.ShadowMaterial({opacity:.4}));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;scene.add(fl);
 const cam=new T.PerspectiveCamera(30,1,.1,200);
 const BLK=0x2b231e;
 const defs={
  scout:()=>makeAnt({l:1.35,g:.7,h:.9}),soldier:()=>makeAnt({h:1.55,m:1.35,g:1.1,lt:1.3}),guard:()=>makeAnt({h:1.15,m:.8}),shield:()=>makeAnt({h:1.7,m:1.1,plate:true,flat:true,g:1.1}),
  gunner:()=>makeAnt({g:1.5,color:0x5d3a1f,glow:0x9dff3a}),leaper:()=>makeAnt({h:1.15,m:1.9,l:1.2}),sapper:()=>makeAnt({h:1.3,g:1.1,m:.6,color:0x4a3524,lt:1.5}),
  bridger:()=>makeAnt({l:1.7,g:.9}),honeypot:()=>makeAnt({g:2.2,h:.85,gasterMat:new T.MeshPhysicalMaterial({color:0xe69a1e,roughness:.12,clearcoat:1,transmission:0,emissive:0x5a2a00,emissiveIntensity:.3})}),
  red:()=>makeAnt({color:0xb3301c,h:1.5,m:1}),carver:()=>makeAnt({color:0x8a5a24,headc:0x3a2414,h:1.2,m:.8}),horde:()=>makeAnt({color:0x4a2a66,h:1.25,m:1.3,l:1.2}),
  termite:()=>makeAnt({color:0xeadfc6,headc:0xb8742e,g:1.25,h:1.05,m:.7}),beetle:makeBeetle,spider:makeSpider,wasp:()=>{const w=makeWasp();w.position.y=2.2;return w},ladybug:makeLadybug,queen:()=>makeAnt({g:2.7,h:1.25,wings:true})
 };
 const COL={black:0x2b231e,red:0xb3301c,amber:0xc98a2e,violet:0x5a3080};
 Object.entries(COL).forEach(([k,c])=>{defs['soldier-'+k]=()=>makeAnt({color:c,h:1.55,m:1.35,g:1.1,lt:1.3});
  defs['sq-'+k]=()=>{const g=new T.Group();const a=makeAnt({color:c,h:1.55,m:1.35,g:1.1,lt:1.3}),b=makeAnt({color:c,h:1.7,m:1.1,plate:true,flat:true,g:1.1}),d=makeAnt({color:c,g:1.5,glow:0x9dff3a});
   a.position.set(0,0,0);b.position.set(-2.8,0,-2.6);d.position.set(-2.6,0,2.8);b.rotation.y=.25;d.rotation.y=-.25;[a,b,d].forEach(x=>{animate(x,.4,1);g.add(x)});
   g.userData={};return g}});
 const box=new T.Box3(),sz=V(),ct=V();
 function shot(key,w,h){const o=defs[key]();scene.add(o);o.updateMatrixWorld(true);if(o.userData&&o.userData.legs)animate(o,.3,1);if(o.userData&&o.userData.wings)o.userData.wings.forEach(k=>k.P.rotation.x=k.s*.3);
  box.setFromObject(o);box.getSize(sz);box.getCenter(ct);const rad=Math.max(sz.x,sz.z*1.1,sz.y*1.6)*.44;
  r.setSize(w,h,false);cam.aspect=w/h;const dist=rad/Math.tan(cam.fov*Math.PI/360)/Math.min(1,cam.aspect)*1.05;
  cam.position.set(ct.x+dist*.55,ct.y+dist*.55,ct.z+dist*.7);cam.lookAt(ct);cam.updateProjectionMatrix();d.target=o;
  r.render(scene,cam);const url=cv.toDataURL('image/png');scene.remove(o);return url}
 imgs.forEach(im=>{try{im.src=shot(im.dataset.p,+im.getAttribute('width')||480,+im.getAttribute('height')||300)}catch(e){}});
 // lineup
 const lu=document.getElementById('lineup');
 if(lu){const keys=['soldier-black','soldier-red','soldier-amber','soldier-violet','termite','ladybug','beetle','wasp','spider'];const names=['Your soldier','Red soldier','Amber soldier','Violet soldier','Termite','Ladybug','Ground beetle','Wasp','Wolf spider'];
  const g=new T.Group();let x=0;const objs=keys.map((k,i)=>{const o=defs[k]();const bx=new T.Box3().setFromObject(o),s=V();bx.getSize(s);o.rotation.y=-.5;x+=Math.max(s.x,5)*.5+1.6;o.position.x=x;x+=Math.max(s.x,5)*.5+1.6;g.add(o);if(o.userData.legs)animate(o,.3+i,1);return{o,x:o.position.x}});
  scene.add(g);g.position.x=-x/2;const w=1600,h=320;r.setSize(w,h,false);cam.aspect=w/h;cam.fov=22;const dd=(x/2+1)/(Math.tan(11*Math.PI/180)*(w/h))*1.02;cam.position.set(0,dd*.42,dd*.9);cam.lookAt(0,1.6,0);cam.updateProjectionMatrix();r.render(scene,cam);lu.querySelector('img').src=cv.toDataURL('image/png');
  const cap=lu.querySelector('.names');const v=V();cap.innerHTML='';objs.forEach((o,i)=>{v.set(o.x-x/2,0,0).project(cam);const s=document.createElement('span');s.textContent=names[i];s.style.left=((v.x+1)/2*100).toFixed(2)+'%';cap.appendChild(s)});scene.remove(g)}
 r.dispose();r.forceContextLoss&&r.forceContextLoss();
}

function start(){
 try{portraits()}catch(e){console.error(e)}
 const s1=document.getElementById('stage1');if(s1)try{surface(s1)}catch(e){console.error(e);s1.classList.add('nogl')}
 const s2=document.getElementById('stage2');if(s2)try{underground(s2)}catch(e){console.error(e);s2.classList.add('nogl')}
}
start();
})();
