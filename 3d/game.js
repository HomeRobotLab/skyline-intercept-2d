'use strict';
/* Game: flight, combat, waves, head-up display, menus and sound. */
const $=i=>document.getElementById(i),hud=$('sym'),c=hud.getContext('2d');
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const store={get(k){try{return JSON.parse(localStorage.getItem('skyline-'+k))}catch{return null}},set(k,v){try{localStorage.setItem('skyline-'+k,JSON.stringify(v))}catch{}}};
const DIFF=[{hp:.75,dmg:.5,n:.7,lives:4},{hp:1,dmg:.78,n:1,lives:3},{hp:1.25,dmg:1.12,n:1.3,lives:2}];
const S={mode:'menu',t:0,wave:0,score:0,lives:3,diff:store.get('diff')??1,full:!!store.get('full'),inv:!!store.get('inv'),muted:!!store.get('mute'),shake:0,combo:0,comboT:0,kills:0,bkills:0,queue:[],hit:0};if(!DIFF[S.diff])S.diff=1;
let P=null,U=null,foes=[],pals=[],shots=[],miss=[],bombs=[],flares=[],wrecks=[],texts=[],arcs=[];
const UP=V(0,1,0),FW=V(0,0,-1),a1=V(),a2=V(),a3=V(),q1=new T3.Quaternion(),q2=new T3.Quaternion(),E1=new T3.Euler(0,0,0,'YXZ'),headQ=new T3.Quaternion(),head={y:0,p:0},sway=V();
const freshU=()=>({dmg:1,rate:1,mMax:4,mRe:7,hull:100,turn:1,fMax:3,wing:0,sam:0});
const cityLost=()=>1-blds.reduce((a,b)=>a+b.wt*b.hp/100,0)/cityW;let cityV=1;
// The city falls once 30% of it is rubble, so the bar runs from there to intact.
const LIM=.3,cityCalc=()=>cityV=clamp(1-cityLost()/LIM,0,1);
const agl=p=>p.y-max(0,ground(p.x,p.z));

/* ---------- entities ---------- */
const lookQ=(f,u)=>{M4.lookAt(a3.set(0,0,0),f,u);return q1.setFromRotationMatrix(M4)};
function mesh(k){const m=PROTO[k].clone();m.userData.noz=PROTO[k].userData.noz;scene.add(m);return m}
function jet(team,p,f,hp){const e={team,kind:'jet',p,f:f.clone().normalize(),v:V(),up:V(0,1,0),sp:200,hp,max:hp,r:15,cd:rnd(1),brk:0,bd:V(),mcd:rnd(5,10),burst:0,t:rnd(9),turn:.62,m:mesh(team?'foe':'me')};return e}
function newPlayer(face=0){P={me:1,team:0,kind:'jet',p:V(-sin(face)*500,1000,cos(face)*500),q:new T3.Quaternion(),v:V(),f:V(),yaw:-face,pit:.0,bank:0,sp:220,hp:U.hull,max:U.hull,r:8,boost:100,ms:U.mMax,mt:0,fl:U.fMax,ft:0,gun:0,inv:3,dead:0,x:0,y:0,g:1,lk:0};E1.set(0,P.yaw,0);P.q.setFromEuler(E1);P.f.copy(FW).applyQuaternion(P.q);P.v.copy(P.f).multiplyScalar(P.sp);head.y=head.p=0}
const polar=(a,d,h)=>V(sin(a)*d,h,-cos(a)*d);
function spawn(q){const D=DIFF[S.diff],n=S.wave;if(q.k==='jet'){const p=polar(q.a+rnd(-.16,.16),6000,rnd(900,1500)),e=jet(1,p,V(-p.x,0,-p.z),(q.ace?75:40)*D.hp);e.ace=q.ace;e.turn=q.ace?.85:.56;e.sp=q.ace?232:205;foes.push(e)}
 else{const hv=q.k!=='bomber',boss=q.k==='boss',hp=(boss?1500+n*40:hv?520+n*25:230+n*14)*D.hp,p=polar(q.a,5600+(q.b||0),q.y),o=V(cos(q.a),0,sin(q.a)).multiplyScalar(q.o||0);p.add(o);const f=V(-p.x+o.x*.8,0,-p.z+o.z*.8).normalize(),m=mesh(hv?'heavy':'bomber'),sc=boss?1.55:1;m.scale.setScalar(sc);
  foes.push({team:1,kind:'bomber',hv,boss,p,y0:q.y,f,up:V(0,1,0),v:V(),sp:min(98+n*2.5,132)*(boss?.75:hv?.9:1),hp,max:hp,r:hv?50:46,sc,cd:0,gcd:2,burst:0,t:rnd(9),tr:0,m,dim:DIM[hv?'heavy':'bomber']})}}
const DN=['north','northeast','east','southeast','south','southwest','west','northwest'],dirName=a=>DN[Math.round(((a%TAU)+TAU)%TAU/(PI/4))%8];
function wipe(){for(const e of[...foes,...pals,...wrecks])scene.remove(e.m);foes=[];pals=[];wrecks=[];shots=[];miss=[];bombs=[];flares=[];arcs=[]}
function startWave(n){wipe();S.wave=n;S.mode='play';S.wt=0;S.wb=0;S.queue=[];S.endT=0;setTime(n-1);lastSort=-9;
 const D=DIFF[S.diff],r=seeded(n*7919+13);r();const A=floor(r()*8)*PI/4,A2=A+(r()<.5?1:-1)*(PI*.5+floor(r()*2)*PI/4),two=n>=3;
 const nb=clamp(Math.round((1+n*.7)*D.n),1,9),nh=n>=4?min(floor((n-1)/3),4):0,boss=n%5===0;
 for(let i=0;i<nb;i++)S.queue.push({t:1+floor(i/2)*9,k:i>=nb-nh?'heavy':'bomber',a:two&&i%3===2?A2:A,y:820+(i%3)*130+rnd(-30,30),o:(i%2?1:-1)*rnd(190,420),b:i%2*260});
 if(boss)S.queue.push({t:14,k:'boss',a:A,y:1050});const nf=clamp(Math.round((.5+n)*D.n),1,14);
 for(let i=0;i<nf;i++)S.queue.push({t:3+floor(i/2)*9+(i%2),k:'jet',a:two&&i%4>1?A2:A,ace:n>=4&&i%4===3});S.nb=nb+(boss?1:0);S.queue.sort((a,b)=>a.t-b.t);
 const hp=P&&!P.dead?P.hp:U.hull;newPlayer(A);P.hp=min(hp,U.hull);for(let i=0;i<U.wing;i++){const e=jet(0,P.p.clone().add(V((i%2?-1:1)*(60+i*30),10,70).applyQuaternion(P.q)),P.f,120);e.turn=.9;e.sp=228;pals.push(e)}
 smokeP.clear();fireP.clear();glowP.clear();cityCalc();
 banner('Wave '+n,`${S.nb} bomber${S.nb>1?'s':''} from the ${dirName(A)}${two&&nb>2?' and '+dirName(A2):''}`);snd.siren();
 store.set('run3',{wave:n,score:S.score,lives:S.lives,diff:S.diff,U,hp:P.hp,kills:S.kills,bkills:S.bkills,city:blds.map(b=>Math.ceil(b.hp/12.5)).join('')});ui()}
function newGame(run){U=run?{...freshU(),...run.U}:freshU();resetCity(run?.city?.length===blds.length?i=>run.city[i]*12.5:null);if(demoJet){scene.remove(demoJet.m);demoJet=null}P=null;S.score=run?.score||0;S.lives=run?.lives||DIFF[S.diff].lives;S.kills=run?.kills||0;S.bkills=run?.bkills||0;S.combo=0;S.hit=0;S.shake=0;texts=[];
 if(run?.hp){newPlayer();P.hp=run.hp}startWave(run?run.wave:1)}

/* ---------- effects ---------- */
const DK=[.055,.05,.048],GY=[.2,.19,.18],WT=[.75,.76,.78],DU=[.3,.26,.21],rv=s=>V(rnd(-s,s),rnd(-s,s),rnd(-s,s));
function boom(p,s=1){glowP.add(p,null,.22,70*s,120*s,[14,9,4.5],1);for(let i=0;i<10+6*s;i++){const d=rv(1).normalize().multiplyScalar(rnd(9,34)*s);fireP.add(a1.copy(p).addScaledVector(d,.25),d,rnd(.6,1.5),9*s,28*s,[6.5,2.1,.42],1,1.6,4)}
 for(let i=0;i<9+5*s;i++){const d=rv(1).normalize().multiplyScalar(rnd(6,30)*s);smokeP.add(a1.copy(p).addScaledVector(d,.3),d,rnd(2.4,5),11*s,42*s,DK,.85,1,3)}
 for(let i=0;i<14*s;i++)glowP.add(p,rv(1).normalize().multiplyScalar(rnd(60,210)*sqrt(s)),rnd(.5,1.5),2.2,1,[9,4.2,1],1,.7,-34);
 const d=p.distanceTo(cam.position);if(!calm)S.shake=min(1.4,S.shake+s*.9*max(0,1-d/900));snd.boom(s,d)}
function groundBoom(p,s=1){boom(p,s);for(let i=0;i<12;i++){const a=rnd(TAU);smokeP.add(a1.copy(p).setY(p.y+6),V(cos(a)*rnd(25,60),rnd(2,16),sin(a)*rnd(25,60)).multiplyScalar(s),rnd(3,6),14*s,52*s,DU,.6,1.1)}for(let i=0;i<7;i++)smokeP.add(p,V(rnd(-5,5),rnd(18,52)*s,rnd(-5,5)),rnd(5,9),14*s,58*s,DK,.8,.55)}
function hitCity(p,s=1){const R=92*s;let any=0;for(let i=floor((p.x-R)/BS);i<=floor((p.x+R)/BS);i++)for(let j=floor((p.z-R)/BS);j<=floor((p.z+R)/BS);j++)for(const b of grid.get(i*100+j)||[]){const d=hypot(max(0,abs(p.x-b.x)-b.w/2),max(0,abs(p.z-b.z)-b.d/2));if(d>R||b.hp<=0)continue;b.hp=max(0,b.hp-115*s*(1-d/R*.75)/(1+min(b.h,260)/420));any=1;b.burn=S.t;if(!burning.includes(b))burning.push(b);
   if(b.hp<=0){for(let k=0;k<9;k++)smokeP.add(a1.set(b.x+rnd(-b.w,b.w)*.5,rnd(10,min(b.h,120)),b.z+rnd(-b.d,b.d)*.5),V(rnd(-14,14),rnd(-6,8),rnd(-14,14)),rnd(4,8),22,62,DU,.75,.7);if(b.hosp&&S.mode==='play')banner('Hospital destroyed','Repairs between waves are now weaker')}showB(b)}if(any)cityCalc()}
let burning=[];
const say=(p,t,col='#eafff2',big)=>texts.push({p:p.clone(),t,col,big,l:1.7});
let banT;function banner(a,b){const e=$('banner');e.children[0].textContent=a;e.children[1].textContent=b||'';e.style.opacity=1;clearTimeout(banT);banT=setTimeout(()=>e.style.opacity=0,3200)}

/* ---------- combat ---------- */
function points(n,p,msg){S.combo=S.comboT>0?min(S.combo+1,5):1;S.comboT=8;const v=n*S.combo;S.score+=v;say(p,(msg?msg+' ':'')+'+'+v+(S.combo>1?' ×'+S.combo:''),msg?'#ffd08a':undefined,!!msg)}
function hurtFoe(e,d,mine,at){if(e.hp<=0)return;e.hp-=d;if(mine)S.hm=.14;if(e.hp>0)return;scene.remove(e.m);
 if(e.kind==='jet'){boom(e.p,1.1);wrecks.push({p:e.p.clone(),v:e.v.clone().multiplyScalar(.8),t:0,small:1,life:rnd(2,5),m:mesh('foe'),q:e.m.quaternion.clone(),w:V(rnd(-2,2),rnd(-1,1),rnd(-5,5))});if(mine){S.kills++;points(e.ace?250:100,e.p,e.ace?'Ace down':'Fighter down')}}
 else{boom(at||e.p,2);const m=mesh(e.hv?'heavy':'bomber');m.scale.setScalar(e.sc);wrecks.push({p:e.p.clone(),v:e.v.clone(),t:0,m,q:e.m.quaternion.clone(),w:V(-.07,rnd(-.04,.04),(rnd()<.5?-1:1)*rnd(.14,.3)),hv:e.hv,sc:e.sc});if(mine){S.bkills++;S.wb++;points(e.boss?3000:e.hv?900:500,e.p,e.boss?'Flagship down':'Bomber down')}}}
function hurtMe(d,from){if(!P||P.dead||P.inv>0||S.mode!=='play')return;P.hp-=d*DIFF[S.diff].dmg;S.hit=min(1,S.hit+d*.045);if(!calm)S.shake=min(1.2,S.shake+d*.03);snd.hit();if(from)arcs.push({d:from.clone(),l:1.2});if(P.hp<=0)die('Shot down')}
function die(why){if(P.dead)return;P.hp=0;P.dead=3.4;boom(a2.copy(P.p).addScaledVector(P.f,45),1.6);P.cp=P.p.clone().addScaledVector(P.f,-60).add(V(0,24,0));P.cp.y=max(P.cp.y,ground(P.cp.x,P.cp.z)+30);S.lives--;S.combo=0;if(S.lives>0)banner(why,S.lives===1?'Your last jet is launching':S.lives+' jets left, the next one is launching')}
function fire(e,o,d,sp,dmg,team,l){const v=d.clone().multiplyScalar(sp).add(team||!e.v?V():e.v);shots.push({p:o.clone(),o:o.clone(),v,l,team,dmg,me:e.me})}
// Direction to shoot so a bullet of speed sp meets a moving target.
function lead(from,fv,t,sp,out){const d=from.distanceTo(t.p),T=d/sp;return out.copy(t.p).addScaledVector(t.v,T).addScaledVector(fv,-T).sub(from).normalize()}
function pick(o,f,list,range,cone){let b=null,bs=9;for(const t of list){if(t.hp<=0)continue;a1.copy(t.p).sub(o);const d=a1.length();if(d>range)continue;const k=a1.angleTo(f);if(k<cone&&k+d/40000<bs){bs=k+d/40000;b=t}}return b}
function launch(o,f,t,team,me){miss.push({p:o.clone(),f:f.clone(),v:V(),sp:team?230:300,team,t,l:team?10:8,me});snd.whoosh(P?o.distanceTo(P.p):500)}
function shootMissile(){if(!P||P.dead||S.mode!=='play')return;if(P.ms<1)return snd.no();if(!P.lock){say(a1.copy(P.p).addScaledVector(P.f,300),'No lock');return snd.no()}P.ms--;P.side=-(P.side||1);launch(a2.set(P.side*6,-3,-4).applyQuaternion(P.q).add(P.p),P.f,P.lock,0,1)}
function popFlares(){if(!P||P.dead||S.mode!=='play')return;if(P.fl<1)return snd.no();P.fl--;for(let i=0;i<8;i++)flares.push({p:a2.copy(P.p).addScaledVector(P.f,-10).clone(),v:P.v.clone().multiplyScalar(.55).add(rv(34)),l:3.4});snd.flare()}

/* ---------- input ---------- */
const keys={},mouse={on:false,x:0,y:0,down:false,trav:0},joy={id:null,x0:0,y0:0,x:0,y:0},tb={};let W=1,H=1,dpr=1,CY=.5;
const DIRS={ArrowUp:[0,1],KeyW:[0,1],ArrowDown:[0,-1],KeyS:[0,-1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]};
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(S.mode==='pick'){const i=+e.key-1;if(offer[i]&&performance.now()-pickAt>400)choose(i);return}
 if(S.mode==='play'){if(DIRS[e.code]||['Space','Enter','Tab'].includes(e.code))e.preventDefault();if(DIRS[e.code]){mouse.on=false;mouse.trav=0}if(!e.repeat){if(['KeyE','KeyX','Enter'].includes(e.code))shootMissile();if(['KeyF','KeyQ'].includes(e.code))popFlares()}}
 if(!e.repeat){if(e.code==='KeyP'||e.code==='Escape')pause(S.mode==='play');if(e.code==='KeyM')mute()}keys[e.code]=1});
addEventListener('keyup',e=>{keys[e.code]=0});
const clearIn=()=>{for(const k in keys)keys[k]=0;for(const k in tb)tb[k]=0;mouse.down=false;joy.id=null;document.querySelectorAll('#touch .on').forEach(b=>b.classList.remove('on'))};
addEventListener('blur',()=>{clearIn();if(S.mode==='play')pause(true)});document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.mode==='play')pause(true)});
addEventListener('contextmenu',e=>{if(S.mode==='play')e.preventDefault()});
const isT=()=>document.body.classList.contains('touch');if(isTouch)document.body.classList.add('touch');
const cv=$('game');cv.addEventListener('pointerdown',e=>{if(S.mode!=='play')return;if(e.pointerType==='touch'){if(!isT()){document.body.classList.add('touch');help();$('touch').hidden=false}mouse.on=false;if(joy.id===null){joy.id=e.pointerId;joy.x0=joy.x=e.clientX;joy.y0=joy.y=e.clientY;try{cv.setPointerCapture(e.pointerId)}catch{}}return}
 mouse.on=true;mouse.x=e.clientX;mouse.y=e.clientY;if(e.button===2)shootMissile();else if(e.button===0)mouse.down=true});
addEventListener('pointermove',e=>{if(e.pointerId===joy.id){joy.x=e.clientX;joy.y=e.clientY;const dx=joy.x-joy.x0,dy=joy.y-joy.y0,d=hypot(dx,dy);if(d>60){joy.x0=joy.x-dx/d*60;joy.y0=joy.y-dy/d*60}return}if(e.pointerType==='touch')return;mouse.trav+=hypot(e.clientX-mouse.x,e.clientY-mouse.y);mouse.x=e.clientX;mouse.y=e.clientY;if(mouse.trav>60&&!Object.keys(DIRS).some(k=>keys[k]))mouse.on=true});
for(const t of['pointerup','pointercancel'])addEventListener(t,e=>{if(e.pointerId===joy.id)joy.id=null;if(e.pointerType!=='touch'&&e.button!==2)mouse.down=false});
for(const[id,k]of[['tGun','gun'],['tBoost','boost'],['tMis','m'],['tFlare','f'],['tLook','look']]){const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}tb[k]=1;b.classList.add('on');if(k==='m')shootMissile();if(k==='f')popFlares()});for(const t of['pointerup','pointercancel'])b.addEventListener(t,()=>{tb[k]=0;b.classList.remove('on')})}
const curve=v=>{const a=max(0,abs(v)-.04)/.96;return sign(v)*min(1,a**1.45)};
function stickIn(){let x=0,y=0,k=0;for(const d in DIRS)if(keys[d]){x+=DIRS[d][0];y+=DIRS[d][1];k=1}
 if(!k&&joy.id!==null){x=curve((joy.x-joy.x0)/60);y=curve(-(joy.y-joy.y0)/60)}else if(!k&&mouse.on){const R=min(W,H)*.44;x=curve(clamp((mouse.x-W/2)/R,-1,1));y=curve(clamp(-(mouse.y-H*CY)/R,-1,1))}
 if(S.bot)[x,y]=S.bot;return[clamp(x,-1,1),clamp(S.inv?-y:y,-1,1)]}

/* ---------- simulation ---------- */
function stepPlayer(dt){if(P.dead){P.dead-=dt;if(P.dead<=0){if(S.lives<=0)return gameOver('You are out of jets');const b=foes.find(f=>f.kind==='bomber')||foes[0];newPlayer(b?atan2(b.p.x,-b.p.z):0);ui()}return}
 P.inv=max(0,P.inv-dt);const[ix,iy]=stickIn(),k=1-exp(-dt*7);P.x+=(ix-P.x)*k;P.y+=(iy-P.y)*k;let y=P.y;
 const want=(keys.ShiftLeft||keys.ShiftRight||tb.boost)&&P.boost>0&&!P.bcd,brake=keys.KeyC;P.on=want;if(want){P.boost=max(0,P.boost-22*dt);if(!P.boost)P.bcd=1}else{P.boost=min(100,P.boost+13*dt);if(P.boost>22)P.bcd=0}
 const top=((want?430:brake?135:225)*(1+(U.turn-1)*.5))-P.f.y*55;P.sp+=(top-P.sp)*(1-exp(-dt*(want?1.3:.85)));
 const ag=agl(P.p),tr=U.turn*(want?.75:brake?1.15:1);P.low=ag+P.v.y*2.6<45&&P.v.y<4;
 if(!S.full){ // assisted: the stick points the nose, the jet banks itself and avoids the ground
  if(P.p.y+P.f.y*P.sp*2.4-ground(P.p.x+P.v.x*2.4,P.p.z+P.v.z*2.4)<55)y=max(y,.95);if(P.p.y>2900)y=min(y,-.3);
  P.yaw-=P.x*.72*tr*dt/max(.35,cos(P.pit));P.pit=clamp(P.pit+y*.8*tr*dt,-1.2,1.2);P.bank+=(-P.x*1.2-P.bank)*(1-exp(-dt*4));const R=hypot(P.p.x,P.p.z);if(R>8200){let d=atan2(P.p.x,P.p.z)-P.yaw;d=atan2(sin(d),cos(d));P.yaw+=clamp(d,-1,1)*dt*.9}
  E1.set(P.pit,P.yaw,P.bank);P.q.setFromEuler(E1);P.g=1+abs(P.x)*4.6*tr+y*3.4}
 else{q2.setFromAxisAngle(a1.set(0,0,1),-P.x*3*dt);P.q.multiply(q2);q2.setFromAxisAngle(a1.set(1,0,0),y*.98*tr*dt);P.q.multiply(q2).normalize();P.g=1+y*6.5*tr;
  E1.setFromQuaternion(P.q);P.yaw=E1.y;P.pit=E1.x;P.bank=E1.z;if(P.p.y>4200)P.p.y=4200}
 P.f.copy(FW).applyQuaternion(P.q);P.v.copy(P.f).multiplyScalar(P.sp);P.p.addScaledVector(P.v,dt);
 if(ag<4||hitBld(P.p.x,P.p.y,P.p.z,3)){P.inv=0;const b=hitBld(P.p.x,P.p.y,P.p.z,3);die(b?'You hit a building':'You hit the ground');return}
 if(P.ms<U.mMax&&(P.mt+=dt)>U.mRe){P.mt=0;P.ms++}if(P.fl<U.fMax&&(P.ft+=dt)>13){P.ft=0;P.fl++}
 const t=pick(P.p,P.f,foes,4200,isT()?.34:.27);if(t!==P.cand){P.cand=t;P.lk=0;P.lock=null}if(t&&(P.lk+=dt)>.45&&!P.lock){P.lock=t;snd.lock()}
 P.gun-=dt;if((keys.Space||mouse.down||tb.gun)&&P.gun<=0){P.gun+=max(.065/U.rate,dt);if(P.gun<0)P.gun=0;const d=a2.copy(P.f),as=isT()?.085:.055;let g=null,bk=as;for(const e of[...foes,...bombs]){if(e.hp<=0||e.p.distanceToSquared(P.p)>1900*1900)continue;lead(P.p,P.v,e,1100,a3);const k=a3.angleTo(P.f);if(k<bk){bk=k;g=a3.clone()}}if(g)d.copy(g);
  d.add(rv(.0028)).normalize();const o=a1.set(1.6,-1.5,-9).applyQuaternion(P.q).add(P.p);fire(P,o,d,1100,10*U.dmg,0,1.7);P.fl_=.05;snd.gun(1);if(!calm)S.shake=max(S.shake,.09)}}
function turn(e,to,rate,dt){const an=e.f.angleTo(to);if(an>.0005){a1.copy(e.f);const k=min(1,rate*dt/an);if(an>3)to=a3.copy(to).add(rv(.1));e.f.lerp(to,k*(an<.5?1:an/2/Math.tan(an/2)||1)).normalize();a1.subVectors(e.f,a1).multiplyScalar(3.2/max(dt,.001)/1).add(UP)}else a1.copy(UP);e.up.lerp(a1.normalize(),1-exp(-dt*2.6)).normalize()}
function place(e){e.m.position.copy(e.p);e.m.quaternion.copy(lookQ(e.f,e.up))}
function aiJet(e,dt){e.t+=dt;const fr=e.team===0;let t=null,bd=1e9;for(const o of fr?foes:[...pals,...(P&&!P.dead&&S.mode==='play'?[P]:[])]){if(o.hp<=0)continue;const d=o.p.distanceTo(e.p)*(o.me?.8:1);if(d<bd){bd=d;t=o}}
 e.brk-=dt;e.cd-=dt;e.mcd-=dt;const to=V().copy(e.f);if(t){const d=t.p.distanceTo(e.p);lead(e.p,fr?e.v:a2.set(0,0,0),t,fr?1100:880,to);
  if(e.brk>0)to.copy(e.bd);else if(d<(t.kind==='bomber'?420:190)){e.brk=rnd(2.2,4);e.bd.copy(e.f).add(rv(1.3)).setY(rnd(-.1,.65)).normalize()}
  const an=e.f.angleTo(to);if(e.brk<=0&&e.cd<=0&&d<(fr?1100:850)&&an<.07){fire(e,a1.copy(e.p).addScaledVector(e.f,16),V().copy(to).add(rv(fr?.012:e.ace?.013:.018)).normalize(),fr?1100:880,fr?8:5.5,e.team,1.5);snd.gunAt(e.p);if(++e.burst>(e.ace?9:6)){e.burst=0;e.cd=e.ace?rnd(1,1.8):rnd(1.7,3)}else e.cd=.09}
  if(!fr&&(e.ace||S.wave>=3)&&e.mcd<=0&&t.me&&d<2400&&d>700&&an<.35&&miss.filter(m=>m.team).length<2){e.mcd=rnd(11,18);launch(e.p,e.f,t,1)}}
 else if(fr&&P&&!P.dead)to.copy(P.p).add(a2.set(60,8,60).applyQuaternion(P.q)).sub(e.p).normalize();
 if(e.p.y+e.f.y*520<max(0,ground(e.p.x,e.p.z))+(inCity(e.p.x,e.p.z)?400:180))to.y=max(to.y,.55);if(e.p.y>2600)to.y=min(to.y,-.1);to.normalize();
 turn(e,to,e.turn,dt);e.v.copy(e.f).multiplyScalar(e.sp);e.p.addScaledVector(e.v,dt);place(e);if(e.hp<e.max*.5&&rnd()<dt*26)smokeP.add(e.p,a1.copy(e.v).multiplyScalar(.3),1.8,4,14,DK,.6);
 if(e.p.distanceToSquared(cam.position)<9e6)for(const n of e.m.userData.noz)if(rnd()<.5)glowP.add(a1.copy(n).applyQuaternion(e.m.quaternion).add(e.p),e.v,.05,2.6,4.5,[4,1.6,.5],.7,0)}
const G=20;
function aiBomber(e,dt){e.t+=dt;e.v.copy(e.f).multiplyScalar(e.sp);e.p.addScaledVector(e.v,dt);e.p.y=e.y0+sin(e.t*.5)*7;e.up.set(sin(e.t*.43)*.035*e.f.z,1,-sin(e.t*.43)*.035*e.f.x);place(e);e.cd-=dt;e.gcd-=dt;
 if((e.tr-=dt)<0){e.tr=.17;const z=e.m.userData.noz,far=e.p.distanceToSquared(cam.position)>2.5e7;if(!far)for(const n of[z[0],z[z.length-1]])smokeP.add(a1.copy(n).applyQuaternion(e.m.quaternion).add(e.p),a2.copy(e.v).multiplyScalar(.12),3.6,2.6*e.sc,11*e.sc,WT,.2,.5);
  const f=e.hp/e.max;if(f<.66)for(const s of f<.33?[-1,1]:[1]){a1.set(s*17*e.sc,0,9).applyQuaternion(e.m.quaternion).add(e.p);smokeP.add(a1,a2.copy(e.v).multiplyScalar(.25),4.5,6,32,DK,.75,.6,2);if(f<.5)fireP.add(a1,a2.copy(e.v).multiplyScalar(.8),.5,6,11,[6,2,.4],1)}}
 const T=sqrt(2*max(1,e.p.y-20)/G),ix=e.p.x+e.v.x*T,iz=e.p.z+e.v.z*T;
 if(S.mode==='play'&&e.cd<=0&&inCity(ix,iz)){e.cd=e.boss?.55:e.hv?.95:1.5;bombs.push({kind:'bomb',p:V(rnd(-3,3),-7*e.sc,rnd(-6,6)).applyQuaternion(e.m.quaternion).add(e.p),v:e.v.clone().add(V(rnd(-4,4),0,rnd(-4,4))),hp:1,r:13});snd.whistle(e.p)}
 if(e.gcd<=0&&P&&!P.dead&&S.mode==='play'){const d=P.p.distanceTo(e.p);if(d<1150){lead(e.p,a2.set(0,0,0),P,800,a3);fire(e,a1.copy(e.p).addScaledVector(a3,e.r*.5),V().copy(a3).add(rv(.021)).normalize(),800,4.5,1,1.7);snd.gunAt(e.p);if(++e.burst>(e.hv?8:5)){e.burst=0;e.gcd=rnd(1.8,3)}else e.gcd=.11}}
 if(hypot(e.p.x,e.p.z)>6400&&e.p.x*e.f.x+e.p.z*e.f.z>0){e.hp=0;scene.remove(e.m);if(S.mode==='play')banner('A bomber got away','It finished its run over the city')}}
// Closest distance from point t to the segment a-b.
function segD(a,b,t){const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,l=x*x+y*y+z*z||1,k=clamp(((t.x-a.x)*x+(t.y-a.y)*y+(t.z-a.z)*z)/l,0,1);return hypot(a.x+x*k-t.x,a.y+y*k-t.y,a.z+z*k-t.z)}
function hitsFoe(e,p,pad=0){if(e.kind==='jet')return p.distanceTo(e.p)<e.r+pad;const r=e.r*e.sc+pad;if(p.distanceToSquared(e.p)>r*r*1.3)return false;a3.copy(p).sub(e.p).applyQuaternion(q1.copy(e.m.quaternion).invert());const d=e.dim;return (a3.x/(d[0]*e.sc+pad))**2+(a3.y/(d[1]*e.sc+pad))**2+(a3.z/(d[2]*e.sc+pad))**2<1}
let samT=0;
function step(dt){S.t+=dt;S.hit=max(0,S.hit-dt*1.1);S.shake=max(0,S.shake-dt*1.7);S.hm=max(0,(S.hm||0)-dt);
 if(S.mode==='play'){S.wt+=dt;if(S.comboT>0&&(S.comboT-=dt)<=0)S.combo=0;while(S.queue.length&&S.queue[0].t<=S.wt&&(S.queue[0].k!=='jet'||foes.filter(f=>f.kind==='jet').length<6))spawn(S.queue.shift());stepPlayer(dt);if(S.mode!=='play')return;
  if(U.sam&&(samT-=dt)<=0){const t=foes.find(f=>f.kind==='bomber'&&hypot(f.p.x,f.p.z)<2900);if(t){samT=9/U.sam;const b=blds[floor(rnd(blds.length))];launch(V(b.x,b.top+6,b.z),V(0,1,0),t,0,1)}else samT=.5}}
 for(const e of foes)e.kind==='jet'?aiJet(e,dt):aiBomber(e,dt);for(const e of pals){aiJet(e,dt);if(e.hp<=0&&!e.gone){e.gone=1;scene.remove(e.m);boom(e.p,1);say(e.p,'Wingman down','#ff9a86',1)}}
 for(const b of shots){b.o.copy(b.p);b.p.addScaledVector(b.v,dt);b.l-=dt;if(b.l<=0)continue;
  if(b.team===0){const n=ceilSeg(b);out:for(let i=1;i<=n;i++){a2.lerpVectors(b.o,b.p,i/n);for(const e of foes)if(e.hp>0&&hitsFoe(e,a2)){b.l=0;if(e.kind==='bomber')a2.lerp(a1.set(a2.x,e.p.y+rnd(-3,3),a2.z),.6);for(let j=0;j<3;j++)glowP.add(a2,rv(45).add(e.v),rnd(.1,.35),1.6,.6,[9,5,1.6],1);smokeP.add(a2,e.v,.5,1.5,5,GY,.5);hurtFoe(e,b.dmg,b.me,a2.clone());break out}}
   if(b.l>0)for(const m of bombs)if(m.hp>0&&segD(b.o,b.p,m.p)<m.r){m.hp=0;b.l=0;boom(m.p,.8);if(b.me)points(50,m.p);break}}
  else{if(P&&!P.dead&&segD(b.o,b.p,P.p)<P.r){b.l=0;hurtMe(b.dmg,a1.copy(b.v).negate().normalize())}else for(const p of pals)if(p.hp>0&&segD(b.o,b.p,p.p)<13){p.hp-=b.dmg;b.l=0;break}}
  if(b.l>0&&b.p.y<330&&(b.p.y<ground(b.p.x,b.p.z)||hitBld(b.p.x,b.p.y,b.p.z))){b.l=0;smokeP.add(b.o,V(0,8,0),.9,2,9,DU,.6)}}
 for(const m of miss){m.l-=dt;if(m.team&&flares.length&&!m.fooled){let n=null,bd=900;for(const f of flares){const d=f.p.distanceTo(m.p);if(d<bd){bd=d;n=f}}if(n){if(rnd()<.94)m.t=n;m.fooled=1}}
  const ok=m.t&&!m.t.dead&&(m.t.hp===undefined?m.t.l>0:m.t.hp>0);if(!ok)m.t=m.team?null:pick(m.p,m.f,foes,3000,1);if(m.t){const d=m.t.p.distanceTo(m.p);a2.copy(m.t.p).addScaledVector(m.t.v,min(d/m.sp,2.5)*.85).sub(m.p).normalize();turnM(m,a2,(m.team?.78:2.3)*dt)}
  m.sp=min(m.sp+(m.team?170:420)*dt,m.team?440:760);m.v.copy(m.f).multiplyScalar(m.sp);a1.copy(m.p);m.p.addScaledVector(m.v,dt);for(let i=0;i<2;i++)smokeP.add(a2.lerpVectors(a1,m.p,i/2),rv(1.5),2.6,1.5,6.5,WT,.6,.5);glowP.add(m.p,m.v,.05,7,4,[11,6.5,3],1,0);
  if(m.p.y<330&&(m.p.y<ground(m.p.x,m.p.z)||(m.l<7.2&&hitBld(m.p.x,m.p.y,m.p.z))))m.l=0;
  if(m.team){if(P&&!P.dead&&segD(a1,m.p,P.p)<15){hurtMe(34,a2.copy(m.f).negate());m.l=0}for(const f of flares)if(f.p.distanceTo(m.p)<20){f.l=0;m.l=0}}else for(const e of foes)if(e.hp>0&&(hitsFoe(e,m.p,9)||segD(a1,m.p,e.p)<12)){hurtFoe(e,110,m.me,m.p.clone());m.l=0;break}
  if(m.l<=0)boom(m.p,.9)}
 for(const b of bombs){b.v.y-=G*dt;b.p.addScaledVector(b.v,dt);if(b.hp>0&&b.p.y<340&&(b.p.y<max(1,ground(b.p.x,b.p.z))||hitBld(b.p.x,b.p.y,b.p.z))){b.hp=0;const p=b.p.clone();p.y=max(p.y,8);groundBoom(p,1.35);hitCity(p)}}
 for(const f of flares){f.l-=dt;f.v.y-=16*dt;f.v.multiplyScalar(1-.5*dt);f.p.addScaledVector(f.v,dt);glowP.add(f.p,f.v,.07,10*min(1,f.l),7,[13,9,5],1,0);if(rnd()<.5)smokeP.add(f.p,rv(2),2,1.5,7,WT,.5)}
 for(const w of wrecks){w.t+=dt;w.v.y-=(w.small?22:min(26,4+w.t*7))*dt;w.p.addScaledVector(w.v,dt);q2.setFromEuler(new T3.Euler(w.w.x*dt*(1+w.t*.4),w.w.y*dt,w.w.z*dt*(1+w.t*.25)));w.q.multiply(q2);w.m.position.copy(w.p);w.m.quaternion.copy(w.q);const s=w.small?.35:w.sc||1;
  for(let i=0;i<(w.small?1:2);i++){a1.set(rnd(-22,22)*s,rnd(-2,4),rnd(-16,24)*s).applyQuaternion(w.q).add(w.p);fireP.add(a1,a2.copy(w.v).multiplyScalar(.6),rnd(.4,.8),9*s+2,17*s+2,[6,2,.4],1);if(rnd()<.6)smokeP.add(a1,a2.copy(w.v).multiplyScalar(.2),rnd(3,5.5),9*s+3,40*s+6,DK,.8,.6,2)}
  if(!w.small&&rnd()<dt*.9)boom(a1.set(rnd(-24,24),0,rnd(-18,18)).applyQuaternion(w.q).add(w.p).clone(),.8);
  const g=max(0,ground(w.p.x,w.p.z));if(w.small&&w.t>w.life){w.done=1;boom(w.p,.8)}else if(w.p.y<g+4||(w.p.y<330&&hitBld(w.p.x,w.p.y,w.p.z))){w.done=1;const p=w.p.clone();p.y=max(p.y,g+8);groundBoom(p,w.small?1:2.6);hitCity(p,w.small?.35:1.15)}if(w.done)scene.remove(w.m)}
 for(const t of texts){t.l-=dt;t.p.y+=9*dt}for(const a of arcs)a.l-=dt;
 burning=burning.filter(b=>S.t-b.burn<75&&b.hp<100);for(const b of burning){const k=1-(S.t-b.burn)/75;if(rnd()<dt*(1.5+2.2*k)*min(1,26/burning.length)){a1.set(b.x+rnd(-b.w,b.w)*.35,b.top-4,b.z+rnd(-b.d,b.d)*.35);smokeP.add(a1,V(rnd(3,9),rnd(9,17),rnd(-3,3)),rnd(6,10),11,62,DK,.7*k+.15,.12,1);if(rnd()<.6)fireP.add(a1,V(0,9,0),rnd(.7,1.3),8,15,[5,1.5,.28],.9)}}
 smokeP.step(dt);fireP.step(dt);glowP.step(dt);
 foes=foes.filter(e=>e.hp>0);pals=pals.filter(e=>e.hp>0);shots=shots.filter(b=>b.l>0);miss=miss.filter(m=>m.l>0);bombs=bombs.filter(b=>b.hp>0);flares=flares.filter(f=>f.l>0);wrecks=wrecks.filter(w=>!w.done);texts=texts.filter(t=>t.l>0);arcs=arcs.filter(a=>a.l>0);
 if(P&&P.lock&&P.lock.hp<=0)P.lock=P.cand=null;
 if(S.mode==='play'){if(cityV<=0)gameOver('The city has fallen');else if(!S.queue.length&&!foes.length&&!bombs.length&&!wrecks.length&&!P.dead){if((S.endT+=dt)>1.6)waveDone()}else S.endT=0}}
const ceilSeg=b=>b.o.distanceToSquared(P?P.p:b.o)>4e6?1:3;
function turnM(m,to,r){const a=m.f.angleTo(to);if(a>.001)m.f.lerp(to,min(1,r/a)).normalize()}

/* ---------- tracers and bombs as instances ---------- */
const trG=new T3.CylinderGeometry(.5,.5,1,6).rotateX(PI/2),trM=new T3.InstancedMesh(trG,new T3.MeshBasicMaterial({transparent:true,blending:T3.AdditiveBlending,depthWrite:false}),420);trM.frustumCulled=false;trM.renderOrder=9;scene.add(trM);const col=new T3.Color();trM.setColorAt(0,col);
const boM=new T3.InstancedMesh(merge([{g:loft([[-3.4,.05,.05],[-2.9,.55,.55],[-1,.85,.85],[1.2,.8,.8],[3,.3,.3],[3.6,.25,.25]],12),c:[.06,.07,.05]},...[0,1].map(i=>({g:new T3.BoxGeometry(i?.1:2.4,i?2.4:.1,1.3).translate(0,0,3.1),c:[.06,.07,.05]}))]),skinM,90);boM.frustumCulled=false;scene.add(boM);const one=V(1.5,1.5,1.5);
function syncInst(){let n=0;for(const b of shots){if(n>=420)break;if(b.me&&b.p.distanceToSquared(P?P.p:b.p)<900)continue;const d=b.p.distanceTo(cam.position),w=max(.28,d*.0011);a1.copy(b.v).normalize();M4.compose(b.p,q1.setFromUnitVectors(a2.set(0,0,1),a1),a3.set(w,w,26));trM.setMatrixAt(n,M4);trM.setColorAt(n++,b.team?col.setRGB(9,2.2,.7):col.setRGB(9,6.3,2))}trM.count=n;trM.instanceMatrix.needsUpdate=trM.instanceColor.needsUpdate=true;
 n=0;for(const b of bombs){if(n>=90)break;M4.compose(b.p,lookQ(a1.copy(b.v).normalize(),UP),one);boM.setMatrixAt(n++,M4)}boM.count=n;boM.instanceMatrix.needsUpdate=true;smokeP.sync();fireP.sync();glowP.sync()}

/* ---------- camera ---------- */
let demoJet=null,lastSort=-9,fov=62,menuA=2.75;
function setCam(f,sx,sy){cam.fov=f;cam.aspect=W/H;cam.updateProjectionMatrix();cam.projectionMatrix.elements[8]=-sx;cam.projectionMatrix.elements[9]=-sy;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();CY=.5-sy/2}
function camera(dt){if(S.mode==='menu'){if(!demoJet){demoJet={m:mesh('me')}}if(!calm)menuA-=dt*.016;const a=menuA,R=2750,p=a1.set(sin(a)*R,390+sin(S.t*.5)*3,-cos(a)*R).clone(),f=V(-cos(a),.02,-sin(a));demoJet.m.position.copy(p);demoJet.m.quaternion.copy(lookQ(f,V(-sin(a)*.28+0,1,cos(a)*.28)));
  const wide=W>760;cam.position.copy(p).add(V(sin(a)*(wide?31:46),8.5,-cos(a)*(wide?31:46))).addScaledVector(f,wide?17:20);cam.up.copy(UP);cam.lookAt(a2.copy(p).addScaledVector(f,-1).add(V(0,2.2,0)));setCam(46,wide?min(.42,430/W):0,wide?0:.48);if(!calm&&demoJet)for(const n of demoJet.m.userData.noz)glowP.add(a2.copy(n).applyQuaternion(demoJet.m.quaternion).add(p),null,.04,1.5,2.4,[4,1.8,.7],.8,0);return}
 if(!P)return;const sh=calm?0:S.shake,port=W<H;if(P.dead){cam.position.copy(P.cp);cam.up.copy(UP);cam.lookAt(P.p);cam.rotateZ((rnd()-.5)*sh*.04);setCam(58,0,0);return}
 let hy=0,hp=0;const look=keys.KeyV||tb.look;if(look){const t=P.look&&P.look.hp>0?P.look:(P.look=foes.filter(f=>f.kind==='bomber').concat(foes).reduce((b,f)=>!b||(f.kind==='bomber')>(b.kind==='bomber')||((f.kind===b.kind)&&f.p.distanceTo(P.p)<b.p.distanceTo(P.p))?f:b,null));if(t){a1.copy(t.p).sub(P.p).applyQuaternion(q1.copy(P.q).invert());hy=clamp(atan2(-a1.x,-a1.z),-1.75,1.75);hp=clamp(atan2(a1.y,hypot(a1.x,a1.z)),-.35,1.1)}}else P.look=null;
 const k=1-exp(-dt*8);head.y+=(hy-head.y)*k;head.p+=(hp-head.p)*k;E1.set(head.p+(rnd()-.5)*sh*.02,head.y+(rnd()-.5)*sh*.02,(rnd()-.5)*sh*.012);headQ.setFromEuler(E1);cam.position.copy(P.p);cam.quaternion.copy(P.q).multiply(headQ);
 const vb=calm?0:P.on?.0016:.0004;sway.lerp(a1.set(-P.x*.012,clamp(-(P.g-1)*.0035,-.03,.02),P.on?.025:0),1-exp(-dt*5));fov+=((P.on?70:62)-fov)*(1-exp(-dt*3));setCam(port?fov+12:fov,0,port?.1:.17);sway.y+=rnd(-vb,vb)}

/* ---------- head-up display ---------- */
const HG='#6dffa6',pr=V();
const proj=p=>{pr.copy(p).project(cam);const z=a3.copy(p).sub(cam.position).dot(a2.copy(FW).applyQuaternion(cam.quaternion));return{x:(pr.x+1)/2*W,y:(1-pr.y)/2*H,b:z<1}};
const dirP=d=>proj(pr.copy(cam.position).addScaledVector(d,1000).clone());
const cracks=(()=>{const r=seeded(31),o=[];for(const[x,y]of[[.2,.3],[.77,.2],[.64,.5]]){const L=[];for(let i=0;i<11;i++){let a=i/11*TAU+r()*.4,X=x,Y=y;const l=[[X,Y]];for(let k=0;k<5;k++){a+=(r()-.5)*.8;const s=.012+r()*.03;X+=cos(a)*s;Y+=sin(a)*s*1.7;l.push([X,Y])}L.push(l)}o.push(L)}return o})();
function drawHud(){c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);if(S.mode!=='play'&&S.mode!=='pause'||!P||P.dead)return;const sm=W<760||H<480,fs=sm?12:15;c.lineJoin='round';c.textBaseline='middle';
 const hp=P.hp/U.hull;if(hp<.62){c.strokeStyle='#ffffff';c.lineWidth=1.1;cracks.slice(0,hp<.2?3:hp<.42?2:1).forEach(L=>{c.globalAlpha=.42;for(const l of L){c.beginPath();l.forEach(([x,y],i)=>i?c.lineTo(x*W,y*H):c.moveTo(x*W,y*H));c.stroke()}const[x,y]=L[0][0];c.globalAlpha=.8;c.fillStyle='#050505';c.beginPath();c.arc(x*W,y*H,5,0,TAU);c.fill();c.stroke()});c.globalAlpha=1}
 c.strokeStyle=c.fillStyle=HG;c.lineWidth=1.8;c.shadowColor='#00000088';c.shadowBlur=3;c.font=font(fs);const look=abs(head.y)+abs(head.p)>.12,X=W/2,Y=H*CY;
 if(!look){ // flight symbology stays fixed to the jet's nose
  c.beginPath();c.arc(X,Y,7,0,TAU);c.moveTo(X-22,Y);c.lineTo(X-7,Y);c.moveTo(X+7,Y);c.lineTo(X+22,Y);c.moveTo(X,Y-7);c.lineTo(X,Y-15);c.stroke();
  const yw=atan2(-P.f.x,-P.f.z),pt=Math.asin(clamp(P.f.y,-1,1))*180/PI,lim=min(W,H)*.3;
  for(let a=-90;a<=90;a+=10){if(abs(a-pt)>17)continue;const e=a*PI/180,D=o=>dirP(V(-sin(yw+o)*cos(e),sin(e),-cos(yw+o)*cos(e)).clone()),w=a?.1:.2,g=.04,L=D(w),l=D(g),r=D(-g),R=D(-w);if(L.b||R.b||hypot((l.x+r.x)/2-X,(l.y+r.y)/2-Y)>lim)continue;c.globalAlpha=.8;c.setLineDash(a<0?[7,5]:[]);c.beginPath();c.moveTo(L.x,L.y);c.lineTo(l.x,l.y);c.moveTo(r.x,r.y);c.lineTo(R.x,R.y);c.stroke();c.setLineDash([]);if(a){c.textAlign='center';c.fillText(abs(a),L.x+(L.x-l.x)*.22,L.y+(L.y-l.y)*.22)}}c.globalAlpha=1;
  const dx=min(W*.36,sm?150:270),bxs=(x,t,l)=>{const w=sm?54:74;c.strokeRect(x-w/2,Y-13,w,26);c.textAlign='center';c.font=font(sm?14:18);c.fillText(t,x,Y+1);c.font=font(sm?10:12);c.fillText(l,x,Y-24)};
  bxs(X-dx,Math.round(P.sp*1.944),'KNOTS');bxs(X+dx,Math.round(P.p.y*3.281/10)*10,'FEET');c.textAlign='center';c.fillText('G '+P.g.toFixed(1),X-dx,Y+27);c.fillText('RADAR '+Math.round(max(0,agl(P.p))*3.281),X+dx,Y+27);
  const hd=((-yw*180/PI)%360+360)%360,hy=max(sm?124:86,Y-min(H*.3,230));c.save();c.beginPath();c.rect(X-110,hy-24,220,40);c.clip();for(let a=floor(hd/5)*5-30;a<=hd+35;a+=5){const x=X+(a-hd)*5;c.beginPath();c.moveTo(x,hy+12);c.lineTo(x,hy+(a%10?7:3));c.stroke();const k=((a%360)+360)%360;if(k%30===0)c.fillText({0:'N',90:'E',180:'S',270:'W'}[k]||String(k/10).padStart(2,'0'),x,hy-7)}c.restore();c.beginPath();c.moveTo(X,hy+15);c.lineTo(X-5,hy+23);c.lineTo(X+5,hy+23);c.closePath();c.stroke();
  const wy=Y+min(H*.19,130);c.textAlign='center';c.font=font(sm?11:13);c.fillText(`MSL ${P.ms}   FLR ${P.fl}${P.on?'   AB':''}`,X,wy)}
 // targets
 const marks=[...foes.map(e=>[e,e.kind==='bomber'?RD:AM]),...bombs.slice(0,24).map(e=>[e,'#ffffff']),...pals.map(e=>[e,'#7fd8ff']),...miss.filter(m=>m.team).map(e=>[e,'#ff2a14'])];
 const nb=foes.filter(f=>f.kind==='bomber').sort((a,b)=>a.p.distanceToSquared(P.p)-b.p.distanceToSquared(P.p))[0];
 for(const[e,cl]of marks){const s=proj(e.p),d=e.p.distanceTo(P.p),on=!s.b&&s.x>0&&s.x<W&&s.y>0&&s.y<H;c.strokeStyle=c.fillStyle=cl;c.lineWidth=2;
  if(on){const jetK=e.kind==='jet',k=H/2/Math.tan(cam.fov*PI/360)/d;if(e.kind==='bomb'){c.globalAlpha=.85;c.beginPath();c.moveTo(s.x-5,s.y-12);c.lineTo(s.x+5,s.y-12);c.lineTo(s.x,s.y-5);c.closePath();c.fill();c.globalAlpha=1;continue}
   const r=clamp((jetK?18:e.kind==='bomber'?e.dim[0]*e.sc*1.08:6)*k,jetK?9:11,min(W,H)*.2),h=e.kind==='bomber'?max(9,r*.5):r,q=min(9,r*.5,h*.6);c.beginPath();for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]]){c.moveTo(s.x+i*r,s.y+j*(h-q));c.lineTo(s.x+i*r,s.y+j*h);c.lineTo(s.x+i*(r-q),s.y+j*h)}c.stroke();
   if(e.team===1&&(e===nb||e===P.cand||d<1600)){c.font=font(sm?10:12);c.textAlign='center';c.fillText((e.boss?'FLAGSHIP ':e.hv?'HEAVY ':e.kind==='bomber'?'BOMBER ':e.ace?'ACE ':'')+(d/1000).toFixed(1)+' km',s.x,s.y+h+11)}
   if(e.hp<e.max&&e.team){c.fillStyle='#0009';c.fillRect(s.x-22,s.y-h-11,44,5);c.fillStyle=cl;c.fillRect(s.x-22,s.y-h-11,44*e.hp/e.max,5)}
   if(e===P.lock){const g=min(r+9,46);c.strokeStyle=HG;c.beginPath();c.moveTo(s.x,s.y-g);c.lineTo(s.x+g,s.y);c.lineTo(s.x,s.y+g);c.lineTo(s.x-g,s.y);c.closePath();c.stroke()}
   if(e.team===1&&d<1750&&e.kind){const l=dirP(lead(P.p,P.v,e,1100,V()));if(!l.b){c.strokeStyle=HG;c.setLineDash([3,4]);c.beginPath();c.moveTo(s.x,s.y);c.lineTo(l.x,l.y);c.stroke();c.setLineDash([]);c.beginPath();c.arc(l.x,l.y,11,0,TAU);c.stroke();c.fillStyle=HG;c.fillRect(l.x-1.5,l.y-1.5,3,3)}}}
  else if(e.kind!=='bomb'&&e.team!==0){a1.copy(e.p).sub(P.p).applyQuaternion(q1.copy(cam.quaternion).invert());const a=atan2(-a1.y,a1.x),R=min(W,H)*(sm?.31:.33),x=X+cos(a)*R*1.15,y=Y+sin(a)*R*.8,z=e.kind==='bomber'?12:8;c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(z,0);c.lineTo(-z*.7,-z*.75);c.lineTo(-z*.3,0);c.lineTo(-z*.7,z*.75);c.closePath();c.fill();c.restore();if(e===nb){c.font=font(sm?10:12);c.textAlign='center';c.fillText((d/1000).toFixed(1)+' km',x-cos(a)*28,y-sin(a)*20)}}}
 if(hospital.hp>0){const s=proj(a1.set(hospital.x,hospital.top+34,hospital.z).clone());if(!s.b&&s.x>0&&s.x<W&&s.y>0&&s.y<H){c.fillStyle='#fff';c.fillRect(s.x-8,s.y-8,16,16);c.fillStyle='#d8201a';c.fillRect(s.x-2,s.y-6,4,12);c.fillRect(s.x-6,s.y-2,12,4)}}
 if(S.hm>0){c.strokeStyle='#fff';c.lineWidth=2.4;c.beginPath();for(const[i,j]of[[1,1],[1,-1],[-1,1],[-1,-1]]){c.moveTo(X+i*12,Y+j*12);c.lineTo(X+i*20,Y+j*20)}c.stroke()}
 for(const t of texts){const s=proj(t.p);if(s.b)continue;c.globalAlpha=min(1,t.l*1.5);c.fillStyle=t.col;c.textAlign='center';c.font=`700 ${t.big?(sm?17:21):15}px "B612",sans-serif`;c.fillText(t.t,clamp(s.x,90,W-90),clamp(s.y-34,70,H-90))}c.globalAlpha=1;
 for(const a of arcs){a1.copy(a.d).applyQuaternion(q1.copy(P.q).invert());const k=atan2(a1.z,a1.x);c.globalAlpha=min(1,a.l);c.strokeStyle='#ff3a22';c.lineWidth=7;c.beginPath();c.arc(X,Y,min(W,H)*.25,k-.28,k+.28);c.stroke()}c.globalAlpha=1;c.shadowBlur=0;
 if(mouse.on&&joy.id===null){c.strokeStyle='#ffffffcc';c.lineWidth=1.6;c.beginPath();c.arc(mouse.x,mouse.y,5,0,TAU);c.stroke()}
 if(joy.id!==null){c.strokeStyle='#ffffff66';c.lineWidth=2;c.beginPath();c.arc(joy.x0,joy.y0,60,0,TAU);c.stroke();c.fillStyle='#ffffff77';c.beginPath();c.arc(joy.x,joy.y,25,0,TAU);c.fill()}}
let mi=0;function drawMfd(){const inc=miss.some(m=>m.team&&m.t===P);mi=(mi+1)%4;if(mi===3)return lamps([inc&&S.t%.3<.16,P.low&&S.t%.4<.2,P.hp<U.hull*.35,cityV<.35]);
 if(mi===1)screen(mfd[1],x=>{x.save();x.translate(192,215);const k=150/6000,yw=atan2(-P.f.x,-P.f.z),rot=(wx,wz)=>{const X=(wx-P.p.x)*k,Z=(wz-P.p.z)*k;return[X*cos(yw)-Z*sin(yw),X*sin(yw)+Z*cos(yw)]};x.strokeStyle='#1f6b42';for(const r of[50,100,150]){x.beginPath();x.arc(0,0,r,0,TAU);x.stroke()}
  const[cx,cy]=rot(0,-120);x.fillStyle='#14483a';x.beginPath();x.ellipse(cx,cy,1980*k,1720*k,yw,0,TAU);x.fill();x.strokeStyle='#3fae7c';x.stroke();
  for(const b of bombs){const[a,d]=rot(b.p.x,b.p.z);x.fillStyle='#fff';x.fillRect(a-1.5,d-1.5,3,3)}for(const e of[...pals,...foes]){let[a,d]=rot(e.p.x,e.p.z);const l=hypot(a,d);if(l>160){a*=160/l;d*=160/l}x.fillStyle=e.team?e.kind==='bomber'?RD:AM:'#7fd8ff';if(e.kind==='bomber')x.fillRect(a-8,d-8,16,16);else{x.beginPath();x.arc(a,d,6,0,TAU);x.fill()}}
  x.fillStyle=GR;x.beginPath();x.moveTo(0,-13);x.lineTo(9,10);x.lineTo(0,4);x.lineTo(-9,10);x.fill();x.restore();x.fillStyle=GR;x.font=font(22);x.fillText('RADAR 6 KM',192,24)});
 else if(mi===0)screen(mfd[0],x=>{const k=8.6,o=192-16*k;for(let j=0;j<BN;j++)for(let i=0;i<BN;i++){const q=(j*BN+i)*4;if(!blkData[q])continue;const d=blkData[q+2];x.fillStyle=d>150?'#a3261a':d>60?'#a86c1c':blkData[q+1]?'#154a2b':'#2b8f60';x.fillRect(o+i*k,58+j*k,k-1.4,k-1.4)}x.fillStyle='#fff';x.fillRect(o+18*k-2,58+18*k-2,k+3,k+3);x.fillStyle='#e02018';x.fillRect(o+18*k+2,58+18*k-1,2.5,k);x.fillRect(o+18*k-1,58+18*k+2,k,2.5);
  for(const e of foes)if(e.kind==='bomber'){const X=192+e.p.x/130*k,Y=58+(16+e.p.z/130)*k;x.strokeStyle=x.fillStyle=RD;x.beginPath();x.moveTo(X,Y);x.lineTo(X+e.f.x*40,Y+e.f.z*40);x.stroke();x.fillRect(X-6,Y-6,12,12)}x.fillStyle=cityV<.35?RD:GR;x.font=font(26);x.fillText(`CITY ${Math.round(cityV*100)}%`,192,30);x.font=font(18);x.fillStyle=GR;x.fillText(`BOMBERS ${foes.filter(f=>f.kind==='bomber').length+S.queue.filter(q=>q.k!=='jet').length}`,192,360)});
 else screen(mfd[2],x=>{x.fillStyle=GR;x.font=font(22);x.fillText('WEAPONS',192,24);x.strokeStyle=GR;x.beginPath();for(const s of[1,-1]){x.moveTo(192,62);x.lineTo(192+s*16,110);x.lineTo(192+s*20,150);x.lineTo(192+s*96,212);x.lineTo(192+s*96,232);x.lineTo(192+s*24,222);x.lineTo(192+s*22,246);x.lineTo(192+s*50,272);x.lineTo(192+s*48,284);x.lineTo(192,276)}x.stroke();const n=U.mMax;for(let i=0;i<n;i++){const s=i%2?1:-1,X=192+s*(36+floor(i/2)*17);x.fillStyle=i<P.ms?GR:'#1c4a30';x.fillRect(X-3,178+floor(i/2)*9,7,40)}
  x.fillStyle=GR;x.font=font(24);x.textAlign='left';x.fillText('MSL '+P.ms,24,318);x.fillText('FLR '+P.fl,24,352);x.textAlign='right';x.fillStyle=P.hp<U.hull*.35?RD:GR;x.fillText('HULL '+Math.round(P.hp),362,318);x.fillStyle=GR;x.fillText('GUN RDY',362,352)})}

/* ---------- loop ---------- */
let qual=store.get('q')||(isTouch?.75:1),slow=0,fast=0,last=0,acc=0,frames=0;
function size(){W=max(2,innerWidth);H=max(2,innerHeight);dpr=min(devicePixelRatio||1,2);hud.width=W*dpr;hud.height=H*dpr;resize(W,H,min(dpr,1.6)*qual)}
addEventListener('resize',size);
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;let dt=min(raw,.06);
 if(['play','menu','over'].includes(S.mode)){acc+=dt;while(acc>=1/60){step(1/60);acc-=1/60}camera(dt)}
 if(S.mode!=='menu'&&(S.mode==='pause'||S.mode==='pick')&&frames++%6)return; // idle screens need few frames
 render();snd.engine();
 // trade sharpness for speed when the machine is struggling
 if(raw<.25){if(raw>.026)slow++;else slow=max(0,slow-.5);if(raw<.0185)fast++;else fast=0;if(slow>45&&qual>.45){qual=max(.45,qual*.84);slow=0;fast=0;size();store.set('q',qual)}else if(fast>1500&&qual<1){qual=min(1,qual*1.1);fast=0;size();store.set('q',qual)}}}
function render(){if(abs(S.t-lastSort)>.5){sortClouds();lastSort=S.t}syncInst();const live=P&&!P.dead&&S.mode!=='menu'&&S.mode!=='over';if(live){const n=Math.ceil(hypot(P.x,P.y)*0);stick.rotation.set(-P.y*.22,0,-P.x*.25);if(S.mode==='play')drawMfd();if((P.fl_=(P.fl_||0)-.016)>0)glowP.add(a1.set(1.8,-1.7,-10).applyQuaternion(P.q).add(P.p),P.v,.03,1.3,2.4,[7,4.5,1.6],1,0)}
 const u=mOut.uniforms;u.hit.value=max(S.hit,live&&P.hp<U.hull*.25?.22+.12*sin(S.t*6):0);u.dark.value=live?clamp((P.g-6.2)*.28,0,.55):0;renderAll(live?()=>drawCockpit(P.q,headQ,sway):null);drawHud();if(S.mode==='play')hudTick()}

/* ---------- interface ---------- */
const bar=(id,v)=>{const e=$(id);e.style.width=clamp(v,0,1)*100+'%';e.classList.toggle('low',v<.3&&id!=='bBoost')};let hk='';
function hudTick(){bar('bCity',cityV);bar('bHull',P.hp/U.hull);bar('bBoost',P.boost/100);$('score').textContent=S.score.toLocaleString('en-US');const k=[S.wave,S.lives,P.ms,P.fl].join();if(k!==hk){hk=k;$('sub').textContent=`Wave ${S.wave}, ${S.lives} jet${S.lives===1?'':'s'}`;$('tMis').textContent='Missile '+P.ms;$('tFlare').textContent='Flares '+P.fl}
 const inc=!P.dead&&miss.some(m=>m.team&&m.t===P),R=hypot(P.p.x,P.p.z),w=$('warn'),msg=P.dead?'':inc?(P.fl?(isT()?'Missile incoming, drop flares':'Missile incoming, press F for flares'):'Missile incoming, turn hard'):P.low?'Pull up':R>7600?'Turn back to the city':'';w.hidden=!msg;if(w.textContent!==msg)w.textContent=msg;if(inc||P.low)snd.warn(inc)}
function show(w){$('menu').hidden=w!=='menu';$('dlg').hidden=w!=='dlg';const h=w==='hud';$('hud').hidden=w==='menu';$('touch').hidden=!(h&&isT());document.body.classList.toggle('fly',h);if(!h)$('warn').hidden=true}
function ui(){hk='';show('hud');document.activeElement?.blur?.()}
const btn=(t,f,go)=>{const b=document.createElement('button');b.textContent=t;if(go)b.className='go';b.onclick=f;return b};
function dialog(t,p,stats,btns){$('dT').textContent=t;$('dP').textContent=p;$('stats').innerHTML=(stats||[]).map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('');$('cards').innerHTML='';$('dB').replaceChildren(...btns);$('banner').style.opacity=0;clearIn();show('dlg')}
function pause(on){if(on&&S.mode==='play'){S.mode='pause';dialog('Paused','The bombers will wait.',null,[btn('Resume',()=>pause(false),1),btn(S.full?'Switch to assisted flight':'Switch to full control',e=>{S.full=!S.full;if(!S.full){P.bank=clamp(P.bank,-1.2,1.2);P.pit=clamp(P.pit,-1.2,1.2)}store.set('full',S.full);pause(false)}),btn('Quit to menu',toMenu)])}else if(!on&&S.mode==='pause'){S.mode='play';ui()}}
const I={gun:'M4 20h34v14H4zM40 15h16v24H40zM10 36h16v14H10z',mis:'M30 2c6 6 8 12 8 20v20l8 10H34l-4 8-4-8H14l8-10V22c0-8 2-14 8-20z',hull:'M30 3l22 8v16c0 14-9 24-22 30C17 51 8 41 8 27V11z',eng:'M6 20h26l14 6v10l-14 6H6zM48 27l12 4-12 5z',flare:'M30 4l5 18 18-6-13 14 13 14-18-6-5 18-5-18-18 6 13-14L7 16l18 6z',wing:'M58 30L36 24 24 6h-7l5 18H12L7 17H3l3 13-3 13h4l5-7h10l-5 18h7l12-18z',city:'M4 56V26h12V12h14v44zM34 56V4h14v18h8v34z',sam:'M8 56h44v-8H8zM26 46l-6-16L42 6l8 6-16 24 2 10z'};
const UPS=[{n:'Heavier cannon',d:'Gun damage up 30%.',i:'gun',f:()=>U.dmg*=1.3,l:()=>`Now ${Math.round(U.dmg*100)}%`},{n:'Faster cannon',d:'Fires 25% more rounds.',i:'gun',ok:()=>U.rate<2.2,f:()=>U.rate*=1.25,l:()=>`Now ${Math.round(U.rate*100)}%`},{n:'Missile rack',d:'Carry two more missiles.',i:'mis',ok:()=>U.mMax<10,f:()=>U.mMax+=2,l:()=>`Now ${U.mMax}`},{n:'Faster reload',d:'Missiles come back 30% sooner.',i:'mis',ok:()=>U.mRe>2.5,f:()=>U.mRe*=.7,l:()=>`Now every ${U.mRe.toFixed(1)}s`},{n:'Armor plating',d:'30 more hull and a full repair.',i:'hull',f:()=>{U.hull+=30;P.hp=U.hull},l:()=>`Now ${U.hull}`},{n:'Engine tuning',d:'Turn 15% tighter and fly faster.',i:'eng',ok:()=>U.turn<1.7,f:()=>U.turn*=1.15,l:()=>`Now ${Math.round(U.turn*100)}%`},{n:'Flare pods',d:'Carry two more sets of flares.',i:'flare',ok:()=>U.fMax<7,f:()=>U.fMax+=2,l:()=>`Now ${U.fMax}`},{n:'Wingman',d:'A friendly jet joins you each wave.',i:'wing',ok:()=>U.wing<3,f:()=>U.wing++,l:()=>`Now ${U.wing}`},{n:'Rooftop missiles',d:'The city fires at bombers overhead.',i:'sam',ok:()=>U.sam<3,f:()=>U.sam++,l:()=>`Level ${U.sam}`},{n:'Rebuilding crews',d:'Repair 40% of the damage to every building.',i:'city',ok:()=>cityV<.93,f:()=>{blds.forEach(b=>{if(b.hp<100){b.hp+=(100-b.hp)*.4;showB(b)}});cityCalc()},l:()=>`City at ${Math.round(cityV*100)}%`}];
let offer=[],pickAt=0;
function waveDone(){S.mode='pick';pickAt=performance.now();const pc=Math.round(cityV*100),bonus=pc*5*S.wave;S.score+=bonus;const h=hospital.hp>0;P.hp=min(U.hull,P.hp+U.hull*(h?.6:.25));dialog(`Wave ${S.wave} cleared`,h?'The hospital is standing, so you get a strong repair. Pick one upgrade.':'With the hospital gone you get only a small repair. Pick one upgrade.',[[pc+'%','city standing'],['+'+bonus.toLocaleString('en-US'),'city bonus'],[S.wb+' of '+S.nb,'bombers you shot down']],[]);
 offer=UPS.filter(u=>!u.ok||u.ok()).sort(()=>rnd()-.5).slice(0,3);if(cityV<.55&&!offer.includes(UPS[9]))offer[2]=UPS[9];offer.forEach((u,i)=>{const b=document.createElement('button');b.innerHTML=`<svg viewBox="0 0 60 60" aria-hidden="true"><path d="${I[u.i]}"/></svg><b>${u.n}</b><span>${u.d}</span><small>${u.l()}</small>`;b.onclick=()=>choose(i);$('cards').append(b)});snd.win()}
function choose(i){if(S.mode!=='pick')return;offer[i].f();offer=[];startWave(S.wave+1)}
function gameOver(why){S.mode='over';if(!P.cp){P.cp=V(-900,620,2700);P.p=V(0,60,0);P.dead=1}store.set('run3',null);const b=store.get('best3')||{},rec=S.score>(b.score||0);if(rec)store.set('best3',{score:S.score,wave:S.wave});
 dialog(why,rec?'That is your best score so far.':b.score?`Your best is ${b.score.toLocaleString('en-US')}.`:'Better luck on the next flight.',[[S.score.toLocaleString('en-US'),'score'],[S.wave,'wave reached'],[S.bkills,'bombers shot down'],[S.kills,'fighters shot down']],[btn('Fly again',()=>newGame(),1),btn('Main menu',toMenu)])}
function help(){$('help').innerHTML=(isT()?[['Steer','Drag anywhere on the left'],['Guns','Hold, aim at the green circle'],['Missile','Fires at the locked target'],['Flares','Fool enemy missiles'],['Look','Hold to look at the nearest bomber']]:[['Steer','Mouse, WASD or arrow keys'],['Guns','Left click or Space'],['Missile','Right click or E, once locked'],['Flares','F, to fool enemy missiles'],['Boost, brake','Shift, C'],['Look at bomber','Hold V'],['Pause, sound','P, M']]).map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}
function press(){document.querySelectorAll('#diff button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.d===S.diff));document.querySelectorAll('#mode button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.m==='1')===S.full));$('inv').checked=S.inv;$('mNote').textContent=S.full?'You control roll and pitch directly, loops included, with no ground avoidance.':'The jet banks for you and pulls up before it hits the ground.'}
function toMenu(){wipe();S.mode='menu';P=null;texts=[];burning=[];smokeP.clear();fireP.clear();glowP.clear();resetCity();setTime(1);lastSort=-9;S.hit=S.shake=0;menuA=2.75;press();help();const b=store.get('best3');$('best').textContent=b?`Best score ${b.score.toLocaleString('en-US')}, wave ${b.wave}`:'';const r=store.get('run3');$('cont').hidden=!r;if(r)$('cont').textContent='Continue wave '+r.wave;show('menu')}
document.querySelectorAll('#diff button').forEach(b=>b.onclick=()=>{S.diff=+b.dataset.d;store.set('diff',S.diff);press()});document.querySelectorAll('#mode button').forEach(b=>b.onclick=()=>{S.full=b.dataset.m==='1';store.set('full',S.full);press()});$('inv').onchange=e=>{S.inv=e.target.checked;store.set('inv',S.inv)};
$('start').onclick=()=>{snd.init();newGame()};$('cont').onclick=()=>{const r=store.get('run3');snd.init();if(!r)return newGame();S.diff=DIFF[r.diff]?r.diff:1;newGame(r)};$('pau').onclick=()=>pause(true);$('snd').onclick=()=>{snd.init();mute();$('snd').blur()};
function icon(){$('snd').innerHTML=`<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z"/>${S.muted?'<path d="M15.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2"/>':'<path d="M16 8q3 4 0 8M18.5 5.5q5 6.5 0 13" fill="none" stroke="currentColor" stroke-width="2"/>'}</svg>`}
function mute(){S.muted=!S.muted;store.set('mute',S.muted);icon();snd.vol()}

/* ---------- sound, all synthesized ---------- */
const snd=(()=>{let A,out,nz_,eg,ef,wg,wf,tg_,to_,gt=0,ga=0,bt=0,wt=0;const env=(v,d,t=A.currentTime)=>{const g=A.createGain();g.gain.setValueAtTime(max(.0009,v),t);g.gain.exponentialRampToValueAtTime(.0008,t+d);g.connect(out);return g};
 const noi=(v,d,f0,f1,type='lowpass',del=0)=>{const s=A.createBufferSource(),f=A.createBiquadFilter(),t=A.currentTime+del;s.buffer=nz_;f.type=type;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+d);s.connect(f).connect(env(v,d,t));s.start(t,rnd(1));s.stop(t+d)};
 const tone=(type,f0,f1,v,d,del=0)=>{const o=A.createOscillator(),t=A.currentTime+del;o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);o.connect(env(v,d,t));o.start(t);o.stop(t+d)};const ok=()=>A&&!S.muted&&S.mode!=='menu'&&A.state==='running';
 const loop=(type,f,q)=>{const s=A.createBufferSource(),b=A.createBiquadFilter(),g=A.createGain();s.buffer=nz_;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(out);s.start();return[g,b]};
 return{init(){if(A){A.resume?.();return}try{A=new(window.AudioContext||window.webkitAudioContext)();out=A.createGain();out.connect(A.createDynamicsCompressor()).context;const cp=A.createDynamicsCompressor();out.disconnect();out.connect(cp);cp.connect(A.destination);nz_=A.createBuffer(1,A.sampleRate*2,A.sampleRate);const d=nz_.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=rnd(-1,1);[eg,ef]=loop('lowpass',200,.7);[wg,wf]=loop('bandpass',900,.6);to_=A.createOscillator();to_.type='sawtooth';to_.frequency.value=160;tg_=A.createGain();tg_.gain.value=0;to_.connect(tg_).connect(out);to_.start();this.vol()}catch{A=null}},
  vol(){if(A)out.gain.value=S.muted?0:.6},engine(){if(!A)return;const on=S.mode==='play'&&P&&!P.dead,t=A.currentTime,g=(p,v)=>p.setTargetAtTime(v,t,.15);g(eg.gain,on?(P.on?.6:.3):0);g(ef.frequency,on?(P.on?520:170+P.sp*.35):80);g(wg.gain,on?clamp((P.sp-100)/2600+(P.g-1)*.012,0,.2):0);g(wf.frequency,on?600+P.sp*3:400);g(tg_.gain,on&&P.cand&&!P.lock?.035:0)},
  gun(v){if(!ok()||A.currentTime-gt<.045)return;gt=A.currentTime;noi(.4*v,.09,2400,260);tone('square',120,48,.16*v,.07)},gunAt(p){if(!ok()||A.currentTime-ga<.07)return;const v=clamp(1-p.distanceTo(cam.position)/1500,0,1);if(v<.05)return;ga=A.currentTime;noi(.2*v,.08,1500,300)},
  boom(s,d){if(!ok()||A.currentTime-bt<.05)return;bt=A.currentTime;const v=clamp(1.1-d/3600,.05,1),del=min(d/1400,1.2);noi(min(.95,.6*s)*v,.8+.7*s,clamp(1600-d*.4,180,1600),40,'lowpass',del);tone('sine',90,24,.6*v*min(s,1.5),.5+.4*s,del)},
  hit(){if(ok()){noi(.5,.14,1500,200,'bandpass');tone('triangle',240,70,.3,.12)}},whoosh(d){if(ok())noi(.5*clamp(1-d/2500,.04,1),1.1,300,2600,'bandpass')},flare(){if(ok())for(let i=0;i<4;i++)noi(.25,.12,1800,500,'bandpass',i*.07)},no(){if(ok())tone('square',180,150,.08,.13)},lock(){if(ok()){tone('sine',1050,1050,.14,.09);tone('sine',1400,1400,.14,.16,.1)}},
  whistle(p){if(!ok())return;const v=clamp(1-p.distanceTo(cam.position)/1500,0,1)*.06;if(v>.006)tone('sine',1100,380,v,2.2)},warn(m){if(ok()&&A.currentTime-wt>(m?.2:.5)){wt=A.currentTime;m?tone('square',1250,1250,.07,.09):tone('sawtooth',520,980,.12,.34)}},siren(){if(ok())for(let i=0;i<2;i++)tone('sawtooth',310,600,.05,1.1,i*1.2)},win(){if(ok())[392,523,659,784].forEach((f,i)=>tone('triangle',f,f,.14,.32,i*.12))}}})();

icon();size();toMenu();lamps([0,0,0,0]);$('load').hidden=true;$('start').disabled=false;
window.skyline={S,step,camera,render,newGame,choose,shootMissile,popFlares,keys,blds,hitCity,setTime,get P(){return P},get foes(){return foes},get miss(){return miss},get bombs(){return bombs},get city(){return cityV},V};
if(!window.NOLOOP)requestAnimationFrame(t=>{last=t;frame(t)});
