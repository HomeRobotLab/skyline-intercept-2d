'use strict';
/* World: renderer, lighting, shaders, terrain, water, city, clouds, particles and aircraft models.
   Units are metres. -Z is north, +X is east, the city is centred on the origin with the bay to the south. */
const T3=THREE, V=(x=0,y=0,z=0)=>new T3.Vector3(x,y,z);
const {sin,cos,abs,min,max,hypot,atan2,floor,sqrt,PI,sign,exp}=Math, TAU=PI*2;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const seeded=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const isTouch=matchMedia('(pointer:coarse)').matches;

/* ---------- renderer and shared uniforms ---------- */
const gl=new T3.WebGLRenderer({canvas:document.getElementById('game'),antialias:false,powerPreference:'high-performance'});
gl.autoClear=false;gl.toneMapping=T3.NoToneMapping;gl.shadowMap.enabled=true;gl.shadowMap.type=T3.PCFSoftShadowMap;
const scene=new T3.Scene(), cam=new T3.PerspectiveCamera(62,1,2,60000);
const sun=new T3.DirectionalLight(0xffffff,6);scene.add(sun,sun.target);
sun.castShadow=true;sun.shadow.mapSize.set(isTouch?2048:4096,isTouch?2048:4096);sun.shadow.autoUpdate=false;sun.shadow.bias=-.0006;sun.shadow.normalBias=2.5;
Object.assign(sun.shadow.camera,{left:-2500,right:2500,top:2000,bottom:-2000,near:100,far:12000});

// Tileable noise: R is soft fbm, G is finer fbm, B is billowy, A is white noise.
const NS=256;function noiseTex(){const d=new Uint8Array(NS*NS*4),r=seeded(7),lat=Array.from({length:3},()=>Float32Array.from({length:128*128},()=>r()));
 const vn=(l,x,y,p)=>{const X=floor(x),Y=floor(y),f=x-X,g=y-Y,u=f*f*(3-2*f),v=g*g*(3-2*g),a=(i,j)=>lat[l][((Y+j)%p)*128+((X+i)%p)];return lerp(lerp(a(0,0),a(1,0),u),lerp(a(0,1),a(1,1),u),v)};
 for(let y=0;y<NS;y++)for(let x=0;x<NS;x++){const i=(y*NS+x)*4;let a=0,b=0,c=0,w=.5;for(let o=0;o<5;o++){const p=4<<o;a+=w*vn(0,x/NS*p,y/NS*p,p);if(o<4)b+=w*vn(1,x/NS*p*2,y/NS*p*2,p*2);c+=w*abs(vn(2,x/NS*p,y/NS*p,p)*2-1);w/=2}
  d[i]=a*255;d[i+1]=b*265;d[i+2]=255-c*330;d[i+3]=r()*255}
 const t=new T3.DataTexture(d,NS,NS,T3.RGBAFormat);t.wrapS=t.wrapT=T3.RepeatWrapping;t.magFilter=T3.LinearFilter;t.minFilter=T3.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;t.raw=d;return t}
const noise=noiseTex();
const nz=(x,y,c=0)=>{x=((x%1)+1)%1*NS;y=((y%1)+1)%1*NS;const X=floor(x),Y=floor(y),f=x-X,g=y-Y,a=(i,j)=>noise.raw[(((Y+j)%NS)*NS+(X+i)%NS)*4+c]/255;return lerp(lerp(a(0,0),a(1,0),f),lerp(a(0,1),a(1,1),f),g)};

const BN=32,BS=130,blkData=new Uint8Array(BN*BN*4),blkTex=new T3.DataTexture(blkData,BN,BN,T3.RGBAFormat);
const UN={uSun:{value:V(0,1,0)},uSunC:{value:V(1,1,1)},uZen:{value:V()},uHor:{value:V()},uFog:{value:1e-4},uT:{value:0},uNight:{value:0},uNoise:{value:noise},uBlk:{value:blkTex}};
const COMMON=`
uniform vec3 uSun,uSunC,uZen,uHor;uniform float uFog,uT,uNight;uniform sampler2D uNoise;
vec3 skyCol(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,1.-exp(-y*3.8));float m=max(dot(d,uSun),0.),h=exp(-y*3.);
 return c+uSunC*(pow(m,5.)*.16*h+pow(m,40.)*.2+pow(m,350.)*.5);}
vec3 haze(vec3 c,vec3 wp){vec3 v=wp-cameraPosition;float d=length(v);v/=max(d,.001);float f=1.-exp(-pow(d*uFog,1.25));return mix(c,skyCol(vec3(v.x,max(v.y,.015),v.z)),f);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
`;
// Standard PBR material with world-space haze and optional hooks into the shader.
function pbr(o,k={}){const m=new T3.MeshStandardMaterial(o);m.onBeforeCompile=s=>{Object.assign(s.uniforms,UN);
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nvarying vec3 vWP,vWN,vOP;${k.vd||''}`).replace('#include <project_vertex>',`#include <project_vertex>
   {vec4 w=vec4(transformed,1.);vec3 wn=objectNormal;
   #ifdef USE_INSTANCING
   w=instanceMatrix*w;wn=mat3(instanceMatrix)*wn;
   #endif
   vWP=(modelMatrix*w).xyz;vWN=normalize(mat3(modelMatrix)*wn);vOP=position;${k.v||''}}`);
  let f=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vWP,vWN,vOP;${COMMON}${k.fd||''}`).replace('#include <opaque_fragment>','outgoingLight=haze(outgoingLight,vWP);\n#include <opaque_fragment>');
  for(const[a,b]of[['color_fragment',k.c],['roughnessmap_fragment',k.r],['metalnessmap_fragment',k.m],['emissivemap_fragment',k.e],['normal_fragment_maps',k.n]])if(b)f=f.replace(`#include <${a}>`,`#include <${a}>\n${b}`);
  s.fragmentShader=f};m.customProgramCacheKey=()=>k.key||'p';return m}
const shader=(v,f,o={})=>new T3.ShaderMaterial({uniforms:{...UN,...(o.u||{})},vertexShader:v,fragmentShader:COMMON+f,...o.m});

/* ---------- sky ---------- */
const SKYF=env=>`varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);
 ${env?'if(d.y<0.)c=mix(uHor*.45,vec3(.1,.1,.09)*(uHor+.1),smoothstep(0.,-.3,d.y));':`
 float m=dot(d,uSun);c+=uSunC*smoothstep(.99988,.99996,m)*(uNight>.5?5.:28.);
 if(d.y>.01){vec2 p=d.xz/(d.y+.09);float a=texture2D(uNoise,p*.05+uT*.0004).r,b=texture2D(uNoise,p*vec2(.12,.34)+a*.3).g;
  float k=smoothstep(.47,.8,a*.62+b*.45)*smoothstep(.01,.2,d.y);c=mix(c,uHor*.72+uSunC*(.32+.5*pow(max(m,0.),6.))*(uNight>.5?.12:1.),k*.5);}
 if(uNight>.5&&d.y>0.){vec2 sp=d.xz/(1.+d.y)*260.,q=floor(sp);float s=h21(q);vec2 o=fract(sp)-.5-(vec2(fract(s*91.),fract(s*57.))-.5)*.5;c+=vec3(.9,.95,1.)*step(.985,s)*(.15+1.1*pow(fract(s*777.),3.))*smoothstep(.2,.02,length(o))*smoothstep(0.,.25,d.y);}`}
 gl_FragColor=vec4(c,1.);}`;
const SKYV='varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const dome=new T3.Mesh(new T3.SphereGeometry(1,48,32),shader(SKYV,SKYF(0),{m:{side:T3.BackSide,depthWrite:false,depthTest:false}}));
dome.scale.setScalar(50000);dome.renderOrder=-10;dome.frustumCulled=false;scene.add(dome);
const envScene=new T3.Scene();envScene.add(new T3.Mesh(new T3.SphereGeometry(40,32,24),shader(SKYV,SKYF(1),{m:{side:T3.BackSide}})));
const pmrem=new T3.PMREMGenerator(gl);let envRT=null;

// Lighting for each time of day. Colours are linear light.
const TIMES=[
 {n:'Late afternoon',el:19,az:232,sc:[1,.78,.52],si:6.2,zen:[.075,.19,.45],hor:[.62,.62,.6],fog:6.6e-5,night:0,ex:.92,en:1},
 {n:'Sunset',el:5.5,az:248,sc:[1,.46,.17],si:5.2,zen:[.07,.13,.31],hor:[.72,.4,.25],fog:7.6e-5,night:.42,ex:1,en:1},
 {n:'Night',el:38,az:190,sc:[.5,.63,.95],si:.55,zen:[.0035,.007,.02],hor:[.03,.042,.075],fog:5.6e-5,night:1,ex:1.5,en:1},
 {n:'Morning',el:33,az:118,sc:[1,.92,.8],si:6.8,zen:[.06,.2,.52],hor:[.5,.64,.78],fog:5.4e-5,night:0,ex:.84,en:1}];
let time=TIMES[0];
function setTime(i){time=TIMES[i%4];const e=time.el*PI/180,a=time.az*PI/180;UN.uSun.value.set(cos(e)*sin(a),sin(e),-cos(e)*cos(a));UN.uSunC.value.fromArray(time.sc);UN.uZen.value.fromArray(time.zen);UN.uHor.value.fromArray(time.hor);UN.uFog.value=time.fog;UN.uNight.value=time.night;
 sun.color.setRGB(...time.sc);sun.intensity=time.si;sun.position.copy(UN.uSun.value).multiplyScalar(6000);sun.shadow.needsUpdate=true;
 const n=pmrem.fromScene(envScene,0,1,100);envRT?.dispose();envRT=n;scene.environment=n.texture}

/* ---------- terrain ---------- */
const inCity=(x,z)=>(x/1980)**2+((z+120)/1720)**2<1&&z<1430;
const fb=(x,z)=>nz(x/9000+.3,z/9000+.1)*.72+nz(x/2300,z/2300,1)*.28;
function ground(x,z){const r=hypot(x,z*1.08),n=fb(x,z),coast=1690+(nz(x/7000+.7,.3)-.5)*900*smooth(1500,4500,abs(x)),sea=smooth(coast-90,coast+330,z);
 let h=9+smooth(2300,6400,r)*max(0,n-.33)**1.15*1750+smooth(6500,15000,-z+abs(x)*.35)*(.25+nz(x/6000,z/6000,2))*1500;
 if(r>2100)h+=smooth(2100,3000,r)*(nz(x/800,z/800)-.5)*46;
 h=lerp(h,-45,sea);const op=smooth(4700,7200,z+(n-.5)*3200);return lerp(h,20+max(0,n-.3)*1000,op)}
const TC=isTouch?190:280,TR=17000;
const warp=u=>sign(u)*(abs(u)*.35+abs(u)**2.4*.65)*TR;
const tg=new T3.PlaneGeometry(1,1,TC,TC);{const p=tg.attributes.position;for(let i=0;i<p.count;i++){const x=warp(p.getX(i)*2),z=warp(-p.getY(i)*2);p.setXYZ(i,x,ground(x,z),z)}tg.computeVertexNormals()}
const roadF=`uniform sampler2D uBlk;vec4 cityCol=vec4(0.);`;
const terrain=new T3.Mesh(tg,pbr({roughness:.95,metalness:0},{key:'terrain',fd:roadF+'float tR=.95;vec3 tE=vec3(0.);',c:`{
 vec2 p=vWP.xz;float a=texture2D(uNoise,p*.00021).r,b=texture2D(uNoise,p*.0017).g,cc=texture2D(uNoise,p*.013).r,dd=texture2D(uNoise,p*.09).g,near=exp(-length(vWP-cameraPosition)*.0011);
 float sl=1.-normalize(vWN).y,h=vWP.y;
 vec3 g=mix(vec3(.062,.082,.026),vec3(.155,.138,.062),smoothstep(.3,.65,a*.6+b*.4));
 vec2 fq=mat2(.83,.55,-.55,.83)*p/vec2(330.,210.);vec2 fi=floor(fq),ff=abs(fract(fq)-.5);float fh=h21(fi);
 float flat_=smoothstep(.09,.03,sl)*smoothstep(190.,70.,h)*smoothstep(.35,.5,a+.1*fh);
 vec3 fc=mix(vec3(.075,.1,.03),vec3(.22,.18,.085),fh);fc*=.9+.2*sin((fh>.5?fq.x:fq.y)*90.)*near;fc=mix(fc,vec3(.035,.05,.018),smoothstep(.47,.49,max(ff.x,ff.y)));
 g=mix(g,fc,flat_);
 float tr=smoothstep(.47,.57,b*.55+cc*.3+a*.25-flat_*.2);g=mix(g,vec3(.02,.036,.014)*(.6+dd),tr*.9);
 g=mix(g,vec3(.17,.15,.125)*(.55+cc),smoothstep(.16,.36,sl+(cc-.5)*.2));
 g=mix(g,vec3(.8),smoothstep(820.,1100.,h+(b-.5)*500.)*smoothstep(.45,.2,sl));
 g=mix(vec3(.36,.3,.2),g,smoothstep(1.5,7.,h+b*3.));g*=.72+.56*mix(.5,dd,near);
 vec2 bi=floor(p/130.)+16.,bl=p-(bi-16.)*130.-65.;vec4 B=texture2D(uBlk,(bi+.5)/32.);
 if(B.r>.5&&all(greaterThan(bi,vec2(-.5)))&&all(lessThan(bi,vec2(31.5)))){
  vec2 q=abs(bl);float e=max(q.x,q.y);float w=fwidth(e);bool vert=q.x>q.y;float al=vert?p.y:p.x,ac=vert?bl.x:bl.y;float rd=65.-e;
  vec3 pav=vec3(.17,.165,.155)*(.7+.6*cc);vec3 park=mix(vec3(.05,.085,.022),vec3(.085,.11,.035),cc);park=mix(park,vec3(.2,.17,.12),smoothstep(3.5,2.5,abs(abs(bl.x)-abs(bl.y))));
  vec3 c=mix(pav,park,step(.5,B.g));
  c=mix(c,vec3(.25,.245,.235),smoothstep(w,-w,rd-15.));
  vec3 as=vec3(.043,.043,.046)*(.75+.5*dd);as=mix(as,vec3(.5),smoothstep(.35+w,.35,abs(rd-5.5))*step(.5,fract(al/9.))*near*step(14.,65.-min(q.x,q.y)));as=mix(as,vec3(.45,.33,.06),smoothstep(.5+w,.3,rd)*near);
  c=mix(c,as,smoothstep(w,-w,rd-11.));
  c*=1.-.8*B.b*smoothstep(.2,.7,cc+.15);g=c;
  float lane=smoothstep(2.+w,1.2,abs(rd-4.)),dir=ac>0.?1.:-1.;float cr=fract(al/41.+dir*uT*.34+h21(vec2(floor(p/130.+.5)[vert?0:1],dir)));float cp=abs(cr-.5)*41.;
  float dark=max(uNight,.0);vec3 lc=dot(vec2(dir),vert?vec2(cameraPosition.z-vWP.z):vec2(vWP.x-cameraPosition.x))>0.?vec3(1.,.9,.7):vec3(1.,.06,.03);
  g=mix(g,vec3(.25)*h21(vec2(floor(al/41.),dir)),lane*smoothstep(2.9,2.2,cp)*.9);tE+=lc*lane*smoothstep(4.,.5,cp)*dark*5.;
  float lp=abs(fract(al/32.5)-.5)*32.5;tE+=vec3(1.,.58,.22)*dark*(.55*exp(-lp*lp*.012)*exp(-pow(rd-12.,2.)*.014)+.1*smoothstep(26.,0.,rd));tR=.82;}
 diffuseColor.rgb=g;}`,r:'roughnessFactor=tR;',e:'totalEmissiveRadiance+=tE;'}));
terrain.receiveShadow=true;scene.add(terrain);

const water=new T3.Mesh(new T3.PlaneGeometry(110000,110000).rotateX(-PI/2),shader('varying vec3 vWP;void main(){vWP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.);}',`varying vec3 vWP;void main(){
 vec2 p=vWP.xz;vec3 v=vWP-cameraPosition;float d=length(v);v/=d;float k=1./(1.+d*.0011);
 vec2 w1=mat2(.8,.6,-.6,.8)*p*vec2(.0016,.0046),w2=mat2(.95,-.3,.3,.95)*p*vec2(.0052,.014),w3=p*vec2(.019,.045);
 vec2 n=(vec2(texture2D(uNoise,w1+uT*vec2(.0006,.0019)).r,texture2D(uNoise,w1.yx+uT*.0011).r)-.47)*.9+(vec2(texture2D(uNoise,w2-uT*vec2(.0021,.004)).r,texture2D(uNoise,w2.yx+uT*.0027).r)-.47)*.9+(vec2(texture2D(uNoise,w3+uT*vec2(.006,.013)).r,texture2D(uNoise,w3.yx-uT*.01).r)-.47)*1.1*k;
 float sw=texture2D(uNoise,p*.00035).r;vec3 N=normalize(vec3(n.x*.25*(.35+k),1.,n.y*.25*(.35+k)));
 float c=max(dot(-v,N),0.),F=.02+.98*pow(1.-c,5.);vec3 r=reflect(v,N);r.y=abs(r.y)+.02;
 vec3 amb=uHor*.6+uZen*.6;vec3 deep=mix(vec3(.008,.03,.04),vec3(.014,.055,.058),sw)*(amb*2.2+uSunC*uSun.y*(uNight>.9?.05:2.));
 vec3 o=mix(deep,skyCol(normalize(r)),F);float s=max(dot(normalize(r),uSun),0.);o+=uSunC*(pow(s,900.)*26.+pow(s,90.)*.5)*(uNight>.9?.12:1.)*(.25+F*2.);
 gl_FragColor=vec4(haze(o,vWP),1.);}`));scene.add(water);

/* ---------- city ---------- */
// Each building is one or more stacked boxes drawn by a single instanced mesh with a procedural facade.
const MAXI=9000,cityG=new T3.BoxGeometry(1,1,1).translate(0,.5,0),iA=new T3.InstancedBufferAttribute(new Float32Array(MAXI*4),4);cityG.setAttribute('iA',iA);
const cityM=pbr({roughness:.8,metalness:0,side:T3.DoubleSide},{key:'city',vd:'attribute vec4 iA;varying vec4 vA;varying vec3 vB,vBN,vS;',v:'vA=iA;vS=vec3(instanceMatrix[0][0],instanceMatrix[1][1],instanceMatrix[2][2]);vB=position*vS;vBN=normal;',
 fd:`varying vec4 vA;varying vec3 vB,vBN,vS;float fR=.85,fM=0.;vec3 fE=vec3(0.);float bx(float f,float a,float b,float w){return smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f));}`,
 c:`{float sd=vA.x,dm=vA.z;int st=int(vA.y+.5);bool wall=abs(vBN.y)<.5;float u=abs(vBN.x)>.5?vB.z:vB.x,hw=(abs(vBN.x)>.5?vS.z:vS.x)*.5;
 vec3 nn=texture2D(uNoise,vec2(u,vB.y)*.018+sd).rgb;
 if(dm>.01){float top=vS.y*(1.-dm*.5)-26.*dm+nn.r*44.*dm+texture2D(uNoise,vWP.xz*.03).g*30.*dm;if(vB.y>top)discard;}
 vec3 col;
 if(st==6){col=mix(vec3(.5),vec3(.6,.05,.03),step(.5,fract(vB.y/12.)));fE=vec3(6.,.3,.1)*step(vS.y-2.5,vB.y)*step(.5,fract(uT*.6+sd));}
 else if(wall){
  vec2 cl=st==1?vec2(1.7,3.9):st==2?vec2(6.4,3.7):st==3?vec2(3.4,3.3):vec2(2.9,3.6);vec2 g=vec2(u+hw,vB.y)/cl,id=floor(g),f=fract(g),w=fwidth(g)*.75;
  vec4 R=st==1?vec4(.05,.95,.1,.97):st==2?vec4(.03,.97,.36,.86):st==3?vec4(.3,.7,.24,.78):vec4(.2,.8,.26,.84);
  float av=(R.y-R.x)*(R.w-R.z),lod=clamp(max(w.x,w.y)*3.4-.35,0.,1.);float mk=mix(bx(f.x,R.x,R.y,w.x)*bx(f.y,R.z,R.w,w.y),av,lod);
  float face=vBN.x*3.+vBN.z*7.,h=h21(id+sd*91.+face),h2=h21(id*1.7+sd*13.+face),h3=h21(vec2(id.y,sd*77.));
  col=st==1?mix(vec3(.1,.11,.12),vec3(.3),step(.5,fract(sd*9.))):st==2?mix(vec3(.42,.39,.34),vec3(.55,.54,.52),fract(sd*17.)):st==3?mix(vec3(.24,.1,.065),vec3(.34,.22,.15),fract(sd*17.)):st==5?vec3(.62):mix(vec3(.26,.25,.24),vec3(.46,.4,.32),fract(sd*17.));
  col*=.72+.5*nn.r;col*=1.-.28*smoothstep(.5,.75,texture2D(uNoise,vec2(u*.05+sd,vB.y*.006)).g);
  if(vB.y>vS.y-1.6)mk=0.;
  vec3 tint=mix(vec3(.16,.2,.23),mix(vec3(.2,.34,.4),vec3(.42,.38,.3),step(.7,fract(sd*31.))),st==1?1.:.25);
  float blind=step(.72,h2)*(1.-lod)*(st==1?.35:.8);vec3 win=mix(tint*(.75+.5*h*(1.-lod)),vec3(.42,.39,.33),blind);
  col=mix(col,win,mk);fR=mix(.86,mix(.07+.1*h*(1.-lod),.6,blind),mk);fM=mix(0.,mix(st==1?.92:.7,0.,blind),mk);
  float lp=(uNight*.2+.012)*(.35+1.5*fract(sd*53.))*(st==1?.35+step(.62,h3)*2.:1.);float on=mix(step(1.-lp,h),lp,lod);
  vec3 lc=mix(vec3(1.,.62,.28),vec3(.85,.92,1.),step(.74,fract(h*57.)));fE=lc*mk*on*(1.1+1.3*h2)*(uNight>.2?1.:.5);
  float gf=step(vB.y,5.)*step(1.,sd*.0+vS.y*.1);fE+=gf*uNight*lc*1.3*bx(f.x,.1,.9,w.x)*step(.35,h2)*step(.5,vA.w);
  col*=mix(.42,1.,smoothstep(0.,34.,vB.y+vA.w*-0.));
 }else{vec3 rn=texture2D(uNoise,vWP.xz*.05).rgb;col=mix(vec3(.13),vec3(.24,.23,.215),fract(sd*23.))*(.65+.7*rn.g);float e=min(vS.x*.5-abs(vB.x),vS.z*.5-abs(vB.z));col=mix(col,vec3(.36),1.-smoothstep(.9,1.1,e));
  if(st==5&&vS.y>20.){vec2 q=abs(vB.xz);float m=min(vS.x,vS.z)*.32;if(max(q.x,q.y)<m*1.35){col=vec3(.8);if(min(q.x,q.y)<m*.33&&max(q.x,q.y)<m){col=vec3(.62,.015,.015);fE=vec3(1.5,.03,.03)*uNight;}}}}
 if(st==5&&wall&&vB.y>vS.y-17.&&vB.y<vS.y-2.){vec2 q=abs(vec2(u,vB.y-vS.y+9.5));if(max(q.x,q.y)<7.5){col=vec3(.85);fM=0.;fR=.7;fE=vec3(0.);if(min(q.x,q.y)<1.9&&max(q.x,q.y)<5.8){col=vec3(.7,.01,.01);fE=vec3(2.2,.05,.05)*(.25+uNight);}}}
 if(dm>.01){float s=smoothstep(.75-dm*.75,.95-dm*.55,nn.r*.7+.35*vB.y/vS.y+dm*.25);col=mix(col,vec3(.018,.015,.013),s);fE*=1.-min(1.,dm*2.5);fM*=1.-s;fR=mix(fR,.95,s);
  float fl=smoothstep(.56,.7,texture2D(uNoise,vec2(u*.03+sd,vB.y*.03-uT*.06)).g)*step(.05,dm)*step(dm,.97);fE+=vec3(3.2,.85,.12)*fl*s;if(!gl_FrontFacing){col=vec3(.02);fE*=.5;}}
 diffuseColor.rgb=col;}`,r:'roughnessFactor=fR;',m:'metalnessFactor=fM;',e:'totalEmissiveRadiance+=fE;'});
const city=new T3.InstancedMesh(cityG,cityM,MAXI);city.castShadow=city.receiveShadow=true;city.frustumCulled=false;scene.add(city);
const blds=[],grid=new Map(),parks=[];let nInst=0,cityW=0;const M4=new T3.Matrix4();
const gkey=(x,z)=>floor(x/BS)*100+floor(z/BS);
function setBox(i,x,y,z,w,h,d){M4.makeScale(w,h,d).setPosition(x,y,z);city.setMatrixAt(i,M4)}
function addBox(b,st,x,y,z,w,h,d,base=0){const i=nInst++;b.parts.push({i,x,y,z,w,h,d});setBox(i,x,y,z,w,h,d);iA.setXYZW(i,b.seed,st,0,base)}
{const r=seeded(20261);const Y=8;
 for(let j=0;j<BN;j++)for(let i=0;i<BN;i++){const cx=(i-16+.5)*BS,cz=(j-16+.5)*BS,o=(j*BN+i)*4;if(!inCity(cx,cz)||!inCity(cx,cz+60))continue;blkData[o]=255;
  const core=clamp(1.15-hypot(cx+100,(cz-250)*1.15)/1150,0,1),core2=clamp(.8-hypot(cx-1050,cz+500)/620,0,1)*.7,den=max(core,core2);
  const hosp=i===18&&j===18;if(!hosp&&r()<.075){blkData[o+1]=255;parks.push([cx,cz]);continue}
  const S=100;let lots=hosp?[[0,0,86,62]]:den>.45&&r()<.4?[[0,0,62+r()*26,62+r()*26]]:r()<.45?[[-26,0,44,88],[26,0,44,88]]:[[-26,-26,44,44],[26,-26,44,44],[-26,26,44,44],[26,26,44,44]];
  for(const[lx,lz,lw,ld]of lots){if(!hosp&&r()<.05)continue;const w=lw*(.82+r()*.18),d=ld*(.82+r()*.18),x=cx+lx,z=cz+lz,seed=r();
   let h=hosp?52:12+r()*22+den*den*(60+r()*225)+(r()<den*.12?90:0);const st=hosp?5:h>95?(r()<.55?1:r()<.5?2:0):(r()<.34?3:r()<.5?0:r()<.6?2:1);
   const b={x,z,w,d,h,seed,hp:100,parts:[],hosp,n:0};
   if(hosp){addBox(b,5,x,Y,z,w,34,d,1);addBox(b,5,x,Y+34,z,w*.55,18,d*.62)}
   else if(h>120&&r()<.75){const a=.45+r()*.2,c=.72+r()*.14;addBox(b,st,x,Y,z,w,h*a,d,1);addBox(b,st,x,Y+h*a,z,w*c,h*(.97-a),d*c);addBox(b,0,x,Y+h*.97,z,w*c*.5,h*.03+5,d*c*.5);if(r()<.5)addBox(b,6,x,Y+h+5,z,1.6,34+r()*30,1.6)}
   else{addBox(b,st,x,Y,z,w,h,d,1);if(h<60&&r()<.3)addBox(b,st,x+w*.12,Y+h,z-d*.1,w*.6,7+r()*9,d*.62)}
   for(let k=0;k<(isTouch?1:3);k++)if(r()<.75&&h<200&&!hosp)addBox(b,4,x+(r()-.5)*w*.66,Y+h-.2,z+(r()-.5)*d*.66,3+r()*7,2+r()*3.5,3+r()*7);
   b.wt=.5+min(h,200)/90;cityW+=b.wt;b.top=Y+h;blds.push(b);const k=gkey(x,z);(grid.get(k)||grid.set(k,[]).get(k)).push(b)}}
 city.count=nInst;iA.needsUpdate=true;blkTex.needsUpdate=true}
const hospital=blds.find(b=>b.hosp);
function showB(b){const dm=1-b.hp/100;let m=0;for(const p of b.parts){const dead=b.hp<=0;const k=dead?(p.y<9?.2:0.0001):1,y=dead?8:p.y;setBox(p.i,p.x,y,p.z,p.w,max(.01,p.h*k),p.d);iA.setZ(p.i,dead?.55:dm);m=max(m,y+p.h*k)}b.top=b.hp<=0?24:lerp(8+b.h,8+b.h*.55,dm);
 const i=floor(b.x/BS)+16,j=floor(b.z/BS)+16;if(dm>.3)blkData[(j*BN+i)*4+2]=max(blkData[(j*BN+i)*4+2],dm*255);city.instanceMatrix.needsUpdate=iA.needsUpdate=blkTex.needsUpdate=true;sun.shadow.needsUpdate=true}
function resetCity(hp){for(let k=2;k<blkData.length;k+=4)blkData[k]=0;blds.forEach((b,i)=>{b.hp=hp?hp(i):100;b.n=0;showB(b)})}
const hitBld=(x,y,z,pad=0)=>{if(y>420)return null;for(const b of grid.get(gkey(x,z))||[])if(y<b.top+pad&&abs(x-b.x)<b.w/2+pad&&abs(z-b.z)<b.d/2+pad)return b;return null};

// Trees in the parks and on the edge of town.
{const r=seeded(5),g=new T3.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=.78+.44*nz(p.getX(i)*.37+.5,p.getY(i)*.41+p.getZ(i)*.3);p.setXYZ(i,p.getX(i)*k,p.getY(i)*k*1.15,p.getZ(i)*k)}g.computeVertexNormals();
 const pos=[];for(const[x,z]of parks)for(let i=0;i<34;i++)pos.push([x+(r()-.5)*94,z+(r()-.5)*94]);for(let i=0;i<(isTouch?900:3200);i++){const a=r()*TAU,d=1900+r()*1900,x=cos(a)*d,z=sin(a)*d*.95;if(!inCity(x,z)&&ground(x,z)>8&&nz(x/900,z/900)>.47)pos.push([x,z])}
 const t=new T3.InstancedMesh(g,pbr({roughness:1},{key:'tree',c:'diffuseColor.rgb*=.55+.9*texture2D(uNoise,vWP.xz*.09+vWP.y*.05).g;'}),pos.length),c=new T3.Color();pos.forEach(([x,z],i)=>{const s=4+r()*4.5;M4.makeScale(s,s*(1+r()*.4),s).setPosition(x,ground(x,z)+s*.8,z);t.setMatrixAt(i,M4);t.setColorAt(i,c.setRGB(.035+r()*.03,.06+r()*.035,.018+r()*.01))});t.receiveShadow=true;scene.add(t)}

// Suspension bridge across the bay.
{const r=[],red=[.42,.09,.05],X=-900,z0=1250,z1=5400,deck=62,bx=(x,y,z,w,h,d)=>{const g=new T3.BoxGeometry(w,h,d);g.translate(x,y,z);r.push({g,c:red})};
 bx(X,deck,(z0+z1)/2,26,5,z1-z0);for(const z of[2150,4150]){for(const s of[-13,13])bx(X+s,120,z,8,250,11);for(const y of[120,178,236])bx(X,y,z,26,8,7)}
 for(let z=z0+150;z<z1;z+=300)if(z<2000||z>4300)bx(X,20,z,16,80,9);
 const cab=z=>z<2150?lerp(deck,243,smooth(1350,2150,z)**1.2):z>4150?lerp(243,deck,smooth(4150,4950,z)):deck+10+171*((z-3150)/1000)**2;
 for(const s of[-13,13])for(let z=1350;z<4950;z+=50){const a=cab(z),b=cab(z+50),g=new T3.BoxGeometry(1.8,1.8,hypot(50,b-a)+1);g.rotateX(-atan2(b-a,50));g.translate(X+s,(a+b)/2,z+25);r.push({g,c:red});if(a-deck>6)bx(X+s,(a+deck)/2,z,.6,a-deck,.6)}
 window._bridge=r}

/* ---------- clouds ---------- */
function puffAtlas(){const S=512,d=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const q=(x>>8)+(y>>8)*2,u=(x%256)/128-1,v=(y%256)/128-1,r=hypot(u,v),a=Math.atan2(v,u);
  const n=nz(u*.34+q*.37,v*.34+q*.21,2)*.62+nz(u*.9+q*.3,v*.9+.4,1)*.38,e=1-r*1.12,al=smooth(0,.55,e*1.35+(n-.55)*1.15*smooth(0,.5,1-e*.6)),i=(y*S+x)*4;
  d[i]=clamp(n*255,0,255);d[i+1]=d[i+2]=nz(u*1.4+q*.2,v*1.4,1)*255;d[i+3]=r>.97?0:al*255*smooth(.98,.8,r)}
 const t=new T3.DataTexture(d,S,S,T3.RGBAFormat);t.magFilter=T3.LinearFilter;t.minFilter=T3.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
const puff=puffAtlas();
const quadG=n=>{const g=new T3.InstancedBufferGeometry();g.setAttribute('position',new T3.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);const A=(k,s)=>{const a=new T3.InstancedBufferAttribute(new Float32Array(n*s),s);a.setUsage(T3.DynamicDrawUsage);g.setAttribute(k,a);return a};return{g,p:A('aP',4),c:A('aC',4),r:A('aR',2)}};
const BILL=`attribute vec4 aP,aC;attribute vec2 aR;varying vec2 vU,vQ;varying vec4 vC;varying vec3 vWP,vN;
void main(){float c=cos(aR.x),s=sin(aR.x);vec2 q=mat2(c,s,-s,c)*position.xy;vC=aC;vU=(position.xy*.495+.5+vec2(mod(aR.y,2.),floor(aR.y*.5)))*.5;vQ=position.xy;
 vec4 v=viewMatrix*vec4(aP.xyz,1.);v.xy+=q*aP.w;vec3 vn=vec3(q,.75);vN=(vec4(normalize(vn),0.)*viewMatrix).xyz;vWP=(vec4(v.xyz-viewMatrix[3].xyz,0.)*viewMatrix).xyz;gl_Position=projectionMatrix*v;}`;
const cloudQ=quadG(1400),cloudPts=[];
{const r=seeded(77);const add=(X,Y,Z,R,n,h)=>{for(let i=0;i<n;i++){const a=r()*TAU,d=sqrt(r())*R,k=1-d/R,y=r()*k*h;cloudPts.push([X+cos(a)*d,Y+y,Z+sin(a)*d*.8,(130+r()*150)*(.55+k*.6)*(R/420),.25+.75*(y/h)+r()*.1,r()*TAU,floor(r()*4)])}};
 for(let i=0;i<(isTouch?26:54);i++){const a=r()*TAU,d=1300+sqrt(r())*13000;add(cos(a)*d,1750+r()*700,sin(a)*d,330+r()*620,isTouch?12:20,260+r()*420)}
 for(let i=0;i<5;i++){const a=r()*TAU,d=2600+r()*2600;add(cos(a)*d,1020+r()*250,sin(a)*d,210+r()*110,13,110)}}
const clouds=new T3.Mesh(cloudQ.g,shader(BILL,`uniform sampler2D uPuff;varying vec2 vU,vQ;varying vec4 vC;varying vec3 vWP,vN;void main(){vec4 t=texture2D(uPuff,vU);float a=t.a;if(a<.01)discard;
 vec3 v=vWP-cameraPosition;float d=length(v);v/=d;float l=clamp(.66+.2*dot(normalize(vN),uSun)+(t.r-.5)*1.1,0.,1.)*(.35+.65*vC.x);float m=max(dot(v,uSun),0.);
 vec3 amb=uHor*.55+uZen*.75,sc=uSunC*(uNight>.9?.1:1.);vec3 c=amb*(.55+.45*vC.x)+sc*(l*1.05+pow(m,10.)*(.25+.75*vC.x)*.7);
 a*=smoothstep(30.,330.,d)*.93;gl_FragColor=vec4(haze(c,cameraPosition+v*d*.7),a);}`,{u:{uPuff:{value:puff}},m:{transparent:true,depthWrite:false}}));
clouds.frustumCulled=false;clouds.renderOrder=5;scene.add(clouds);cloudQ.g.instanceCount=cloudPts.length;
function sortClouds(){const c=cam.position;for(const p of cloudPts)p.k=(p[0]-c.x)**2+(p[1]-c.y)**2+(p[2]-c.z)**2;cloudPts.sort((a,b)=>b.k-a.k);cloudPts.forEach((p,i)=>{cloudQ.p.setXYZW(i,p[0],p[1],p[2],p[3]);cloudQ.c.setXYZW(i,p[4],0,0,1);cloudQ.r.setXY(i,p[5],p[6])});cloudQ.p.needsUpdate=cloudQ.c.needsUpdate=cloudQ.r.needsUpdate=true}

/* ---------- particles ---------- */
class Pool{constructor(n,f,add){this.n=n;this.i=0;this.a=[];this.q=quadG(n);this.m=new T3.Mesh(this.q.g,shader(BILL,f,{u:{uPuff:{value:puff}},m:{transparent:true,depthWrite:false,blending:add?T3.AdditiveBlending:T3.NormalBlending}}));this.m.frustumCulled=false;this.m.renderOrder=add?8:7;scene.add(this.m)}
 add(p,v,l,s0,s1,c,al=1,drag=.8,lift=0){const o=this.a.length<this.n?(this.a[this.a.length]={}):this.a[this.i=(this.i+1)%this.a.length];o.x=p.x;o.y=p.y;o.z=p.z;o.vx=v?v.x:0;o.vy=v?v.y:0;o.vz=v?v.z:0;o.l=o.m=l;o.s0=s0;o.s1=s1;o.c=c;o.al=al;o.d=drag;o.g=lift;o.r=rnd(TAU);o.w=rnd(-.35,.35);o.q=floor(rnd(4))}
 step(dt){for(let i=0;i<this.a.length;i++){const o=this.a[i];o.l-=dt;if(o.l<=0){const e=this.a.pop();if(e!==o){this.a[i]=e;i--}continue}const k=1-o.d*dt;o.vx*=k;o.vy=o.vy*k+o.g*dt;o.vz*=k;o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;o.r+=o.w*dt}}
 sync(){const{p,c,r}=this.q,A=this.a;for(let i=0;i<A.length;i++){const o=A[i],t=1-o.l/o.m,s=lerp(o.s0,o.s1,sqrt(t)),al=o.al*(t<.08?t/.08:1-((t-.08)/.92)**1.6);p.setXYZW(i,o.x,o.y,o.z,s);c.setXYZW(i,o.c[0],o.c[1],o.c[2],al);r.setXY(i,o.r,o.q)}this.q.g.instanceCount=A.length;p.needsUpdate=c.needsUpdate=r.needsUpdate=true}
 clear(){this.a.length=0}}
const smokeP=new Pool(isTouch?1300:2600,`uniform sampler2D uPuff;varying vec2 vU,vQ;varying vec4 vC;varying vec3 vWP,vN;void main(){vec4 t=texture2D(uPuff,vU);float a=t.a*vC.a;if(a<.004)discard;float l=clamp(.5+.5*dot(normalize(vN),uSun)+(t.r-.55)*.8,0.,1.);
 vec3 c=vC.rgb*((uHor*.6+uZen*.8+.01)+uSunC*(uNight>.9?.12:1.5)*l);float d=length(vWP-cameraPosition);gl_FragColor=vec4(haze(c,vWP),a*smoothstep(6.,40.,d));}`);
const fireP=new Pool(900,`uniform sampler2D uPuff;varying vec2 vU,vQ;varying vec4 vC;varying vec3 vWP,vN;void main(){vec4 t=texture2D(uPuff,vU);float k=clamp(1.-dot(vQ,vQ),0.,1.);float a=smoothstep(1.-vC.a,1.25-vC.a*.3,t.r*.75+k*.55)*t.a;gl_FragColor=vec4(vC.rgb*a*(.4+k*1.3),1.);}`,1);
// Round soft light: muzzle flash, flares, missile motors, afterburners.
const glowP=new Pool(500,`varying vec2 vU,vQ;varying vec4 vC;varying vec3 vWP,vN;void main(){float r=length(vQ);float a=pow(max(1.-r,0.),2.6);gl_FragColor=vec4(vC.rgb*a*vC.a,1.);}`,1);

/* ---------- aircraft ---------- */
function loft(S,seg=20,x0=0){const P=[],I=[];for(const[z,w,h,y=0,e=2]of S)for(let i=0;i<=seg;i++){const t=i/seg*TAU,c=cos(t),s=sin(t);P.push(x0+w*sign(c)*abs(c)**(2/e),y+h*sign(s)*abs(s)**(2/e),z)}
 const n=seg+1;for(let j=0;j<S.length-1;j++)for(let i=0;i<seg;i++){const a=j*n+i,b=a+1,c=a+n,d=c+1;I.push(a,c,b,b,c,d)}const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
 // weld the seam normals
 const N=g.attributes.normal;for(let j=0;j<S.length;j++){const a=j*n,b=a+seg,v=V(N.getX(a)+N.getX(b),N.getY(a)+N.getY(b),N.getZ(a)+N.getZ(b)).normalize();N.setXYZ(a,v.x,v.y,v.z);N.setXYZ(b,v.x,v.y,v.z)}return g}
// Lifting surface from a root chord to a tip chord. Chords run along +Z from the leading edge.
function surf(x0,y0,z0,c0,x1,y1,z1,c1,t0,t1=t0*.4){const n=V(-(y1-y0),x1-x0,0).normalize();if(n.y<0)n.negate();const P=[],ring=(x,y,z,c,t)=>[[0,0],[.12,.72],[.4,1],[1,0],[.4,-1],[.12,-.72]].map(([k,h])=>V(x+n.x*t*h,y+n.y*t*h,z+c*k)),A=ring(x0,y0,z0,c0,t0),B=ring(x1,y1,z1,c1,t1),mid=V((x0+x1)/2,(y0+y1)/2,0);
 const tri=(a,b,c)=>{const m=b.clone().sub(a).cross(c.clone().sub(a)),o=a.clone().add(b).add(c).divideScalar(3).sub(mid);o.z=(o.z-(z0+z1)/2-(c0+c1)/4)*.02;if(m.dot(o)<0)[b,c]=[c,b];P.push(...a,...b,...c)};
 for(let i=0;i<6;i++){const j=(i+1)%6;tri(A[i],A[j],B[i]);tri(B[i],A[j],B[j])}for(let i=1;i<5;i++)tri(B[0],B[i],B[i+1]);
 const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(P,3));g.computeVertexNormals();return g}
function merge(L){const P=[],N=[],C=[];for(let{g,c}of L){if(g.index)g=g.toNonIndexed();P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++)C.push(...c)}const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(P,3));g.setAttribute('normal',new T3.Float32BufferAttribute(N,3));g.setAttribute('color',new T3.Float32BufferAttribute(C,3));return g}
const skinM=pbr({vertexColors:true,roughness:.46,metalness:.22},{key:'skin',c:`{vec3 o=vOP;float n=texture2D(uNoise,o.xz*.045+o.y*.03).r,n2=texture2D(uNoise,o.xz*.3+o.y*.21).g;diffuseColor.rgb*=.72+.34*smoothstep(.4,.6,n)+.24*n2;
 vec2 g=abs(fract(vec2(o.z*.42,o.x*.55)+.5)-.5)/vec2(.42,.55);float w=max(fwidth(o.z),fwidth(o.x));float l=min(g.x,g.y);diffuseColor.rgb*=1.-.45*smoothstep(.035+w,.0,l)*clamp(1.-w*9.,0.,1.);}`,r:'roughnessFactor*=.8+.5*texture2D(uNoise,vOP.xz*.11).g;'});
const glassM=pbr({color:0x1a1713,roughness:.05,metalness:.9},{key:'glass'});
const nozM=new T3.MeshBasicMaterial({color:new T3.Color(5,1.7,.5)});
scene.add(Object.assign(new T3.Mesh(merge(window._bridge),pbr({vertexColors:true,roughness:.7,metalness:.1},{key:'bridge'})),{castShadow:true,receiveShadow:true}));
const both=f=>[1,-1].map(f);
function model(body,glass,noz,scale){const g=new T3.Group(),b=merge(body);g.add(new T3.Mesh(b,skinM));if(glass)g.add(new T3.Mesh(glass,glassM));for(const[x,y,z,r]of noz){const d=new T3.Mesh(new T3.CircleGeometry(r,14),nozM);d.position.set(x,y,z);g.add(d)}g.userData.noz=noz.map(n=>V(n[0],n[1],n[2]).multiplyScalar(scale));g.children.forEach(c=>{c.scale.setScalar(scale);c.position.multiplyScalar(scale)});return g}
function fighter(foe){const A=foe?[.085,.115,.15]:[.34,.36,.38],B=foe?[.05,.062,.08]:[.25,.265,.285],D=[.03,.03,.033],R=foe?[.5,.03,.02]:[.08,.16,.3],L=[];const p=(g,c=A)=>L.push({g,c});
 p(loft([[-10.2,.03,.03,-.25],[-9.4,.26,.25,-.22],[-7.8,.6,.58,-.1],[-5.8,.85,.9,.05],[-3.4,1,1.12,.15],[-.6,1.25,1.05,.1],[3,1.5,.85,.05],[6.6,1.35,.62,0],[8.8,.7,.3,0]]));
 both(s=>{p(loft([[-3.2,.62,.78,-.35,6],[-2,.66,.82,-.35,6],[1.5,.78,.8,-.25,5],[5,.8,.74,-.1,3],[8.3,.72,.7,0,2]],20,s*1.5),B);p(loft([[-3.25,.55,.7,-.35,6],[-3.21,.01,.01,-.35,6]],20,s*1.5),D);
  p(loft([[8.2,.72,.7],[9.1,.68,.66],[9.9,.56,.54]],18,s*1.5),D);
  p(surf(s*1.1,.1,-6.2,7,s*2.2,.05,-1.9,4,.1,.1));p(surf(s*1.9,.05,-2.2,7.6,s*7.1,-.05,3.1,2.1,.24));p(surf(s*6.1,-.03,2.1,3.2,s*7.1,-.05,3.1,2.1,.13,.1),B);
  p(surf(s*2,-.05,6.1,3.9,s*5,-.1,9.2,1.6,.14));p(surf(s*1.9,.5,3.6,4.2,s*(foe?2.1:2.9),4,7.2,1.9,.16),B);p(surf(s*(foe?2.07:2.75),3.4,6.55,2.25,s*(foe?2.1:2.9),4,7.2,1.9,.1,.07),R);
  for(const[x,z]of[[7.2,1.2],[4.9,2.2]]){p(loft([[z-1,.01,.01],[z-.7,.12,.12],[z+2.4,.12,.12],[z+2.45,.01,.01]],8,s*x).translate(0,x>7?0:-.65,0),[.55,.55,.53]);if(x<7)p(surf(s*x,-.55,z,1.8,s*x+s*.01,-.08,z,1.8,.05,.05),B)}});
 const gl_=loft([[-7.1,.04,.03,.55],[-6.2,.42,.42,.66],[-4.9,.56,.68,.74],[-3.4,.52,.6,.82],[-1.4,.24,.24,.95],[-.6,.03,.03,.98]],18);
 return model(L,gl_,both(s=>[s*1.5,0,9.75,.48]),foe?1.5:1.2)}
function bomber(){const A=[.13,.145,.125],B=[.075,.083,.075],D=[.03,.03,.03],L=[];const p=(g,c=A)=>L.push({g,c});
 p(loft([[-25,.15,.15,-.6],[-24.2,1,1,-.5],[-22.3,1.75,1.9,-.15],[-19,2.15,2.55],[-8,2.2,2.7],[10,2.15,2.6],[17,1.7,2,.35],[23,.8,1,.9],[25.5,.3,.35,1.1]],26));p(loft([[-6,1.2,.4,-2.6],[-4,1.8,.5,-2.6],[7,1.8,.5,-2.6],[9,1,.3,-2.6]],14),B);
 p(loft([[25.3,.35,.35,1.1],[27.2,.1,.1,1.1]],8),D);p(surf(.01,2.3,13.5,10,.02,12.5,21.5,4,.45,.2));p(surf(.011,10.6,20,5,.021,12.5,21.5,4,.28,.2),[.45,.05,.03]);
 both(s=>{p(surf(s*1.6,1.7,-10.5,11,s*13,1.1,-1.6,7.6,.85,.5));p(surf(s*13,1.1,-1.6,7.6,s*29,.3,11,3.2,.5,.15));p(surf(s*1,1.5,18,6,s*10,1.9,23.6,2.6,.3));
  for(const[x,z,y]of[[9.5,-6.2,-1.5],[18,1.6,-1.7]])for(const k of[-.95,.95]){p(loft([[z-1,.72,.72,y],[z-.4,.9,.9,y],[z+2.5,.86,.86,y],[z+5.2,.5,.5,y]],14,s*x+k),B);p(loft([[z-1.02,.66,.66,y],[z-.8,.01,.01,y]],14,s*x+k),D)}
  p(surf(s*9.5,-.9,-5.4,6,s*9.5+s*.01,1.3,-3.4,6,.16,.16),B);p(surf(s*18,-1,2.2,5,s*18+s*.01,.9,4.2,4,.14,.14),B)});
 const g=loft([[-23.2,.6,.3,1.05],[-22.3,1.25,.62,1.25],[-20.9,1.5,.5,1.75],[-20,.9,.1,2.3]],16);const nz_=[];for(const s of[1,-1])for(const[x,z,y]of[[9.5,-6.2,-1.5],[18,1.6,-1.7]])for(const k of[-.95,.95])nz_.push([s*x+k,y,z+5.3,.42]);return model(L,g,nz_,1.55)}
function wing(){const A=[.05,.054,.062],B=[.035,.037,.043],L=[];const p=(g,c=A)=>L.push({g,c});
 p(loft([[-13,.1,.1],[-11,1.4,.75,.1],[-6,2.9,1.75,.35],[2,2.8,1.7,.35],[7,1.5,.8,.15],[10.5,.2,.1]],24));
 both(s=>{p(surf(0,0,-13,23,s*9,0,-5,13,1.35,1));p(surf(s*9,0,-5,13,s*18,0,3,8.5,1,.5));p(surf(s*18,0,3,8.5,s*29,0,12.8,3.2,.5,.15));p(loft([[-5,.5,.1,.6],[-3.6,1.5,.95,.8,4],[2,1.5,.85,.75,3],[6.5,1,.1,.5]],18,s*5.2),B);p(loft([[-3.7,1.35,.55,1.1,4],[-3.5,.01,.01,1.1,4]],14,s*5.2),[.01,.01,.01])});
 const g=loft([[-10.3,.3,.1,1],[-9.2,1.3,.5,1.15],[-7.8,1.6,.3,1.75],[-7,.8,.05,2]],14);return model(L,g,both(s=>[s*5.2,.55,6.4,.6]),1.7)}
const PROTO={me:fighter(0),foe:fighter(1),bomber:bomber(),heavy:wing()};
const DIM={bomber:[46,14,40],heavy:[50,12,24]};

/* ---------- post: bloom, filmic tone curve, vignette, grain ---------- */
const rt=(s=0)=>new T3.WebGLRenderTarget(4,4,{type:T3.HalfFloatType,samples:s,depthBuffer:!!s,minFilter:T3.LinearFilter,magFilter:T3.LinearFilter});
const mainRT=rt(4),b1=rt(),b2=rt(),b3=rt(),b4=rt();mainRT.depthBuffer=true;
const fsq=new T3.Mesh(new T3.PlaneGeometry(2,2)),fsS=new T3.Scene(),fsC=new T3.Camera();fsq.frustumCulled=false;fsS.add(fsq);
const pass=(f,u)=>new T3.ShaderMaterial({uniforms:u,vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 vU;'+f,depthTest:false,depthWrite:false});
const mPre=pass(`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++)c+=min(texture2D(t,vU+(vec2(i,j)-.5)*px).rgb,vec3(14.));c/=16.;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(th,th*2.2+.01,l),1.);}`,{t:{value:null},px:{value:new T3.Vector2()},th:{value:1}});
const mBlur=pass(`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,vU).rgb*.227;c+=(texture2D(t,vU+px*1.385).rgb+texture2D(t,vU-px*1.385).rgb)*.316;c+=(texture2D(t,vU+px*3.231).rgb+texture2D(t,vU-px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`,{t:{value:null},px:{value:new T3.Vector2()}});
const mOut=pass(`uniform sampler2D t,a,b;uniform float ex,hit,dark,tm,asp;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=texture2D(t,vU).rgb+texture2D(a,vU).rgb*.42+texture2D(b,vU).rgb*.5;vec2 q=(vU-.5)*vec2(min(asp,1.4),1.);float r=dot(q,q);c*=ex*(1.-.42*smoothstep(.1,.75,r));c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*.35,dark*smoothstep(.02,.4,r));
 c=mix(c,vec3(.5,.01,.0),hit*smoothstep(.06,.5,r)*.8);c=max(mix(vec3(dot(c,vec3(.25,.65,.1))),c,1.14),0.);c=aces(c*.82);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(vU+tm,vec2(12.9898,78.233)))*43758.5)-.5)*.022;gl_FragColor=vec4(c,1.);}`,{t:{value:null},a:{value:null},b:{value:null},ex:{value:1},hit:{value:0},dark:{value:0},tm:{value:0},asp:{value:1}});
function full(m,target){fsq.material=m;gl.setRenderTarget(target);gl.render(fsS,fsC)}
let RW=0,RH=0;
function resize(w,h,pr){gl.setPixelRatio(1);RW=max(2,Math.round(w*pr));RH=max(2,Math.round(h*pr));gl.setSize(RW,RH,false);mainRT.setSize(RW,RH);const q=(r,k)=>r.setSize(max(1,RW>>k),max(1,RH>>k));q(b1,2);q(b2,2);q(b3,4);q(b4,4);mOut.uniforms.asp.value=w/h}
function renderAll(extra){UN.uT.value=performance.now()/1000%3600;dome.position.copy(cam.position);water.position.set(cam.position.x,0,cam.position.z);gl.setRenderTarget(mainRT);gl.clear();gl.render(scene,cam);extra?.();
 const blur=(a,b)=>{mBlur.uniforms.t.value=a.texture;mBlur.uniforms.px.value.set(1/a.width,0);full(mBlur,b);mBlur.uniforms.t.value=b.texture;mBlur.uniforms.px.value.set(0,1/a.height);full(mBlur,a)};
 mPre.uniforms.t.value=mainRT.texture;mPre.uniforms.px.value.set(1/RW,1/RH);mPre.uniforms.th.value=time.night===1?.5:1.15;full(mPre,b1);blur(b1,b2);mPre.uniforms.t.value=b1.texture;mPre.uniforms.px.value.set(1/b1.width,1/b1.height);mPre.uniforms.th.value=.001;full(mPre,b3);blur(b3,b4);
 mOut.uniforms.t.value=mainRT.texture;mOut.uniforms.a.value=b1.texture;mOut.uniforms.b.value=b3.texture;mOut.uniforms.ex.value=time.ex;mOut.uniforms.tm.value=UN.uT.value%7;full(mOut,null)}
