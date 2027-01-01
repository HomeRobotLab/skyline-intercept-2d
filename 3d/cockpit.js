'use strict';
/* Cockpit interior: drawn in its own scene on top of the world, lit by the same sun so shadows sweep across the panel. */
const ckS=new T3.Scene(),ck=new T3.Group(),cam2=new T3.PerspectiveCamera(62,1,.03,8);ckS.add(ck);
const ckSun=new T3.DirectionalLight(0xffffff,5);ckS.add(ckSun,ckSun.target);ckSun.castShadow=true;ckSun.shadow.mapSize.set(1024,1024);ckSun.shadow.bias=-.0008;ckSun.shadow.normalBias=.004;ckSun.shadow.radius=3;
Object.assign(ckSun.shadow.camera,{left:-1.3,right:1.3,top:1.3,bottom:-1.3,near:.5,far:6});
const C2=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');f?.(x,w,h);const t=new T3.CanvasTexture(c);t.colorSpace=T3.SRGBColorSpace;t.anisotropy=4;t.ctx=x;return t};
const grainT=(()=>{const t=C2(256,256,(x)=>{const d=x.createImageData(256,256);for(let i=0;i<65536;i++){const v=118+noise.raw[i*4+1]*.1+rnd(46);d.data.set([v,v,v,255],i*4)}x.putImageData(d,0,0)});t.colorSpace=T3.NoColorSpace;t.wrapS=t.wrapT=T3.RepeatWrapping;t.repeat.set(5,5);return t})();
const std=(c,r,m=0,o={})=>new T3.MeshStandardMaterial({color:new T3.Color(...c),roughness:r,metalness:m,...o});
const leather=std([.016,.016,.018],.86,0,{bumpMap:grainT,bumpScale:.6}),frameM=std([.05,.053,.057],.5,.35,{bumpMap:grainT,bumpScale:.25}),metalM=std([.17,.175,.18],.38,.85),blackM=std([.012,.012,.013],.55),greyM=std([.07,.076,.082],.68,.1,{bumpMap:grainT,bumpScale:.3});
const put=(g,m,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{const o=new T3.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;ck.add(o);return o};
const Bx=(w,h,d)=>new T3.BoxGeometry(w,h,d);
// Rounded-rectangle extrusion for bezels and the combiner frame.
function rr(w,h,r,d,hole){const s=new T3.Shape(),p=(s,w,h,r)=>{s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2)};p(s,w,h,r);if(hole){const q=new T3.Path();p(q,...hole);s.holes.push(q)}return new T3.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.0015,bevelThickness:.0015,bevelSegments:2,curveSegments:5})}

// Glareshield: a curved leather hood over the panel.
{const P=[],I=[],nx=40,nz_=10;for(let j=0;j<=nz_;j++)for(let i=0;i<=nx;i++){const u=i/nx*2-1,v=j/nz_;const w=.6+.04*v,x=u*w,hood=.028*(1-abs(u)**5)-.06*abs(u)**7,y=-.212+hood+.018*sin(v*PI*.5)-(v<.1?(.1-v)*.3:0);P.push(x,y-.02*abs(u)**2,-.6-.46*v+.07*u*u*(1-v))}
 for(let j=0;j<nz_;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i;I.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1)}const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(P,3));g.setAttribute('uv',new T3.Float32BufferAttribute(P.flatMap((v,i)=>i%3===0?[v*2,P[i+2]*2]:[]),2));g.setIndex(I);g.computeVertexNormals();const m=leather.clone();m.side=T3.DoubleSide;put(g,m);
 // stitched rolled lip
 const c=new T3.CatmullRomCurve3(Array.from({length:17},(_,i)=>{const u=i/8-1;return V(u*.6,-.242+.028*(1-abs(u)**5)-.06*abs(u)**7-.02*u*u,-.598+.07*u*u)}));put(new T3.TubeGeometry(c,50,.0085,10),leather)}
// Main panel, tilted toward the pilot, with a painted texture of gauges, switches and screws.
const panT=C2(1400,620,(x,W,H)=>{x.fillStyle='#33383c';x.fillRect(0,0,W,H);for(let i=0;i<5200;i++){x.fillStyle=`rgba(${rnd()<.5?'0,0,0':'255,255,255'},${rnd(.05)})`;x.fillRect(rnd(W),rnd(H),rnd(1,3),rnd(1,3))}
 const box=(a,b,w,h)=>{x.fillStyle='#24282b';x.fillRect(a,b,w,h);x.strokeStyle='#0008';x.lineWidth=3;x.strokeRect(a,b,w,h);x.strokeStyle='#ffffff18';x.lineWidth=1;x.strokeRect(a+3,b+3,w-6,h-6);for(const[i,j]of[[12,12],[w-12,12],[12,h-12],[w-12,h-12]]){x.fillStyle='#6b7074';x.beginPath();x.arc(a+i,b+j,5,0,TAU);x.fill();x.strokeStyle='#1a1c1e';x.lineWidth=2;x.beginPath();x.moveTo(a+i-4,b+j-2);x.lineTo(a+i+4,b+j+2);x.stroke()}};
 box(20,20,420,560);box(480,20,440,560);box(960,20,420,560);
 const gauge=(X,Y,R,a,t)=>{x.fillStyle='#08090a';x.beginPath();x.arc(X,Y,R,0,TAU);x.fill();x.strokeStyle='#777d82';x.lineWidth=4;x.stroke();x.strokeStyle='#dfe3e2';for(let i=0;i<=20;i++){const k=2.4+i/20*4.6,l=i%5?6:12;x.lineWidth=i%5?1.5:3;x.beginPath();x.moveTo(X+cos(k)*(R-6),Y+sin(k)*(R-6));x.lineTo(X+cos(k)*(R-6-l),Y+sin(k)*(R-6-l));x.stroke()}x.strokeStyle='#fff';x.lineWidth=4;x.beginPath();x.moveTo(X,Y);x.lineTo(X+cos(a)*(R-16),Y+sin(a)*(R-16));x.stroke();x.fillStyle='#c9cdcc';x.font='700 13px Arial';x.textAlign='center';x.fillText(t,X,Y+R*.5)};
 gauge(90,500,46,4,'OIL');gauge(200,500,46,5.2,'HYD 1');gauge(310,500,46,5,'HYD 2');gauge(1060,500,46,3.6,'FUEL');gauge(1170,500,46,4.6,'RPM L');gauge(1280,500,46,4.7,'RPM R');
 x.font='700 13px Arial';for(let i=0;i<8;i++){const X=520+i*50;x.fillStyle='#101214';x.fillRect(X-14,505,28,42);x.fillStyle='#b9bdbc';x.fillRect(X-5,508+(i*7%3)*4,10,22);x.fillStyle='#d8dbda';x.fillText(['BAT','GEN','PMP','ECS','IFF','NAV','LTS','EMG'][i],X,568)}});
const PY=-.405,PZ=-.665,TILT=-.2;put(new T3.PlaneGeometry(1.04,.4),new T3.MeshStandardMaterial({map:panT,roughness:.72,bumpMap:panT,bumpScale:.6}),0,PY-.035,PZ,TILT);
// Three displays. Left shows the city, centre the radar, right the weapons.
const mfd=[-.268,0,.268].map((x,i)=>{const s=i===1?.198:.184,t=C2(384,384),g=new T3.Group(),k=(m,g2,X,Y,Z)=>{const o=new T3.Mesh(g2,m);o.position.set(X,Y,Z);o.castShadow=o.receiveShadow=true;g.add(o)};
 k(greyM,rr(s+.046,s+.046,.012,.012,[s,s,.004]),0,0,0);k(new T3.MeshStandardMaterial({color:0,emissive:0xffffff,emissiveMap:t,emissiveIntensity:1.25,roughness:.12}),new T3.PlaneGeometry(s+.004,s+.004),0,0,.006);
 for(let j=0;j<5;j++)for(const q of[-1,1]){k(blackM,Bx(.011,.011,.008),q*(s/2+.012),(j-2)*s*.2,.016);k(blackM,Bx(.011,.011,.008),(j-2)*s*.2,q*(s/2+.012),.016)}
 const a=PY+.052+(i===1?0:.006);g.position.set(x,a,PZ+.014+(a-PY)*.2);g.rotation.x=TILT;ck.add(g);return t});
// Warning lights and up-front panel under the HUD.
const lampT=C2(512,128),lampM=new T3.MeshStandardMaterial({color:0x111111,emissive:0xffffff,emissiveMap:lampT,emissiveIntensity:2.2,roughness:.4});
put(Bx(.19,.036,.02),greyM,0,-.196,-.612,-.35);put(new T3.PlaneGeometry(.178,.028),lampM,0,-.1935,-.5995,-.35);
// Head-up display: projector, side posts and two sheets of glass.
put(Bx(.14,.03,.17),blackM,0,-.182,-.79);put(new T3.CylinderGeometry(.045,.05,.012,24),metalM,0,-.163,-.77);
for(const s of[-1,1])put(Bx(.006,.13,.022),blackM,s*.122,-.135,-.765,-.4);
const hudGl=new T3.MeshStandardMaterial({color:0x9fd8b8,roughness:.04,metalness:.2,transparent:true,opacity:.075,side:T3.DoubleSide,depthWrite:false});
{const g=new T3.PlaneGeometry(.24,.24);const a=put(g,hudGl,0,-.045,-.78,-.4);a.castShadow=false;put(rr(.247,.247,.016,.002,[.24,.24,.013]),blackM,0,-.045,-.781,-.4)}
// Canopy bow and rails.
{const bow=new T3.CatmullRomCurve3([[-.545,-.3,-.44],[-.535,-.12,-.5],[-.485,.12,-.56],[-.36,.33,-.62],[-.19,.44,-.655],[0,.475,-.665],[.19,.44,-.655],[.36,.33,-.62],[.485,.12,-.56],[.535,-.12,-.5],[.545,-.3,-.44]].map(p=>V(...p)));
 const g=new T3.TubeGeometry(bow,70,.021,12);put(g,frameM);put(new T3.TubeGeometry(bow,70,.007,8),metalM,0,-.004,.022);
 for(const s of[-1,1]){const rail=new T3.CatmullRomCurve3([[s*.47,-.235,-1],[s*.545,-.225,-.5],[s*.57,-.215,0],[s*.56,-.2,.6]].map(p=>V(...p)));put(new T3.TubeGeometry(rail,30,.03,12),frameM);put(Bx(.02,.5,1.6),greyM,s*.585,-.5,-.1);
  put(Bx(.2,.03,.9),greyM,s*.48,-.52,-.02);for(let i=0;i<5;i++)for(let j=0;j<3;j++)put(new T3.CylinderGeometry(.008,.01,.022,10),i%2?metalM:blackM,s*(.43+j*.045),-.495,-.34+i*.11);
  // grab handle and mirror on each side of the bow
  put(rr(.085,.042,.012,.008),blackM,s*.4,.245,-.575,.05,-s*.5,0);const m=put(new T3.PlaneGeometry(.078,.035),std([.8,.85,.9],.03,1),s*.4,.245,-.5645,.05,-s*.5,0);m.castShadow=false}
 // throttle and stick
 put(Bx(.05,.035,.12),blackM,-.44,-.44,-.3);put(new T3.CylinderGeometry(.01,.012,.09,10),metalM,-.44,-.48,-.3)}
const stick=new T3.Group();stick.position.set(0,-.78,-.4);ck.add(stick);{const a=(g,m,y,z=0)=>{const o=new T3.Mesh(g,m);o.position.set(0,y,z);o.castShadow=true;stick.add(o)};a(new T3.CylinderGeometry(.014,.018,.2,12),metalM,.1);a(new T3.CapsuleGeometry(.021,.085,6,14),blackM,.235);a(Bx(.046,.024,.04),blackM,.29,.004);a(new T3.SphereGeometry(.007,10,8),std([.5,.02,.01],.4),.305,.02)}
put(Bx(1.3,.02,2),blackM,0,-.95,-.2);put(Bx(1.3,.8,.02),blackM,0,-.66,-.74);put(Bx(.56,1.1,.12),leather,0,-.25,.42);
// Canopy glass: nearly invisible, but it catches the sun.
{const g=new T3.SphereGeometry(.78,40,20,0,TAU,0,PI*.56);g.scale(.74,.72,1.6);const m=new T3.MeshStandardMaterial({color:0,roughness:.16,metalness:0,transparent:true,opacity:.035,side:T3.BackSide,depthWrite:false,blending:T3.AdditiveBlending});const o=put(g,m,0,-.06,0);o.castShadow=o.receiveShadow=false}

const GR='#7dffae',AM='#ffb648',RD='#ff5440',font=s=>`700 ${s}px "B612 Mono",monospace`;
function screen(t,f){const x=t.ctx;x.setTransform(1,0,0,1,0,0);x.fillStyle='#020605';x.fillRect(0,0,384,384);x.textAlign='center';x.textBaseline='middle';x.lineWidth=2.5;f(x);t.needsUpdate=true}
function lamps(on){const x=lampT.ctx;x.fillStyle='#000';x.fillRect(0,0,512,128);['MISSILE','PULL UP','HULL','CITY'].forEach((n,i)=>{const a=on[i];x.fillStyle=a?(i===0||i===1?'#ff2a14':'#ff9a1e'):'#171512';x.fillRect(i*128+5,10,118,108);x.fillStyle=a?'#1a0500':'#57524a';x.font='700 24px "B612",Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(n,i*128+64,65)});lampT.needsUpdate=true}
function drawCockpit(q,head,sway){ck.quaternion.copy(q);cam2.quaternion.copy(q).multiply(head);cam2.position.copy(sway).applyQuaternion(q);ckS.environment=scene.environment;ckSun.color.copy(sun.color);ckSun.intensity=sun.intensity*.8;ckSun.position.copy(UN.uSun.value).multiplyScalar(3);
 cam2.fov=62;cam2.aspect=cam.aspect;cam2.updateProjectionMatrix();cam2.projectionMatrix.elements[8]=cam.projectionMatrix.elements[8];cam2.projectionMatrix.elements[9]=cam.projectionMatrix.elements[9];cam2.projectionMatrixInverse.copy(cam2.projectionMatrix).invert();gl.clearDepth();gl.render(ckS,cam2)}
