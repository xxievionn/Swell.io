const gridNear=(...a)=>near(...a);
window.__labx=1;window.__lab=(o)=>{
 dev.freeze=true;dev.noShapes=true;dev.noBots=true;dev.god=true;P.shieldT=0;
 if(!window.__labSpot){rav=[];buildDecks();for(let i=0;i<20000;i++){const x=rnd(1500,WORLD-1500),y=rnd(1500,WORLD-1500);if(Math.hypot(x-WORLD/2,y-WORLD/2)<1900)continue;let ok=true;for(let a=0;a<24&&ok;a++)for(const r of[0,300,600,700]){const px=x+Math.cos(a/24*6.283)*r,py=y+Math.sin(a/24*6.283)*r;if(!ISL.onLand(px,py,60)){ok=false;break}}if(ok){window.__labSpot=[x,y];break}}}
 if(!window.__labSpot)return 'no spot';
 obs=[];decor=[];const gs=()=>{let u=0;while(!u)u=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(6.283*Math.random())};
 for(const k in (o.set||{}))set[k]=o.set[k];if(o.cls)setClass(P,o.cls);
 const res={n:0,hit:0,dmg:0,over:0,under:0,side:0,vz:[],lat:[]};const[sx,sy]=window.__labSpot,dt=1/60;
 const step=()=>{updateCam(dt)};
 for(let i=0;i<o.n;i++){
  shapes.length=0;bullets.length=0;sold.length=0;fx.length=0;
  P.x=sx;P.y=sy;P.vx=P.vy=0;P.z=0;P.dead=false;const th=Math.random()*6.283;
  const tg=mkTank(true,o.lvl||8,'T');tg.x=sx+Math.cos(th)*o.d;tg.y=sy+Math.sin(th)*o.d;tg.z=0;tg.shieldT=0;tanks.length=0;tanks.push(P,tg);
  const sg=i%2?1:-1,rad0=o.radial,vx=rad0?Math.cos(th)*o.v*rad0:-Math.sin(th)*o.v*sg,vy=rad0?Math.sin(th)*o.v*rad0:Math.cos(th)*o.v*sg;
  const g=CL[P.cls].g[0],h=BS*g.s*shotSpd(P);let T=o.d/h;for(let k=0;k<4;k++)T=Math.max(0,Math.hypot(tg.x+vx*T-sx,tg.y+vy*T-sy)-rad(P)*1.9)/h;
  const lk=o.lk==null?1:o.lk,Q=[tg.x+vx*T*lk,bodyZ(tg)[0]+(o.up||0),tg.y+vy*T*lk];
  camYaw=Math.atan2(Q[2]-sy,Q[0]-sx);TP.pitch=.15;TP.ready=false;TP.lastLook=now;const D=camera.position.clone();
  for(let k=0;k<5;k++){for(let j=0;j<25;j++)step();camera.getWorldDirection(D);const p=camera.position,hd=Math.hypot(Q[0]-p.x,Q[2]-p.z);camYaw+=wrapA(Math.atan2(Q[2]-p.z,Q[0]-p.x)-Math.atan2(D.z,D.x));TP.pitch+=Math.atan2(p.y-Q[1],hd)-Math.asin(-D.y);TP.pitch=Math.max(-.5,Math.min(.75,TP.pitch));TP.lastLook=now}
  camYaw+=gs()*o.ex/57.3;TP.pitch+=gs()*o.ey/57.3;for(let j=0;j<25;j++)step();camera.updateMatrixWorld();
  tg.vx=vx;tg.vy=vy;P.ang=tpsAimAngle(P);P.el=P.aimP;P.aimQT=now;let dm=0;
  CL[P.cls].g.forEach(q=>shoot(P,q,P.ang));
  const tr=new Map();for(const b of bullets){if(b.z==null)initBZ(b);tr.set(b,{d:1e9})}
  for(let k=0;k<150;k++){tg.x+=vx*dt;tg.y+=vy*dt;tg.vx=tg.vy=0;P.x=sx;P.y=sy;const X=tg.x,Y=tg.y;tg.hp=maxHp(tg);const h1=tg.hp;update(dt);tg.x=X;tg.y=Y;if(tg.hp<h1)dm+=h1-tg.hp;tg.dead=false;if(!tanks.includes(tg))tanks.push(tg);
   for(const[b,m]of tr){const d=Math.hypot(b.x-tg.x,b.y-tg.y);if(d<m.d){m.d=d;m.z=b.z-bodyZ(tg)[0]}}if(!bullets.length)break}
  let anyHit=false;for(const[b,m]of tr){res.n++;const ht=b.hits.has(tg);if(ht){res.hit++;anyHit=true}else{const hh=bodyZ(tg)[1]+b.r;if(m.d<rad(tg)+b.r*1.2+8){m.z>hh*.8?res.over++:res.under++}else res.side++;res.vz.push(m.z);res.lat.push(m.d)}}
  if(dm>.01)res.dmgd=(res.dmgd||0)+1;res.dmg+=dm;
 }
 const md=a=>{a.sort((x,y)=>x-y);return a.length?Math.round(a[a.length>>1]):null};
 return{hitPct:Math.round(100*res.hit/res.n),dmgPct:Math.round(100*(res.dmgd||0)/o.n),dmgAvg:+(res.dmg/o.n).toFixed(2),n:res.n,missOver:res.over,missUnder:res.under,missSide:res.side,medZ:md(res.vz),medLat:md(res.lat),range:Math.round(gunRange(P)),life:+(BL*CL[P.cls].g[0].life*lifeMul(P)).toFixed(2),v:Math.round(BS*CL[P.cls].g[0].s*shotSpd(P))}};

window.__splT=()=>{dev.freeze=true;dev.noBots=true;P.shieldT=0;const r={};
     const mk=(x)=>({x,y:P.y,z:0,vx:0,vy:0,r:10,dmg:7,own:P,hits:new Map(),pierce:1});
     const t=mkTank(true,8,'T');t.x=P.x+300;t.y=P.y;t.z=topZ(t.x,t.y);tanks.length=0;tanks.push(P,t);
     for(const gap of [2,20,40,54,60]){t.hp=maxHp(t);const b=mk(t.x-rad(t)-gap);b.z=t.z;splash(b);r['gap'+gap]=+(maxHp(t)-t.hp).toFixed(2)}
     const wall=mk(t.x-rad(t)-10);wall.z=t.z+120;t.hp=maxHp(t);splash(wall);r.highAbove=+(maxHp(t)-t.hp).toFixed(2);
     const q={sol:1,x:P.x+100,y:P.y,vx:0,vy:0,r:29,hp:50,mhp:50,dead:false,lastHit:-9};sold.length=0;sold.push(q);const g=mk(q.x-29-10);g.z=topZ(q.x,q.y);splash(g);r.guard=50-q.hp;
     const eb=mk(P.x-20);eb.own=t;eb.z=P.z;const h=P.hp;splash(eb);r.botSplashOnYou=h-P.hp;r.padBotVsYou=padR(eb,P);r.padYouVsBot=+padR(g,t).toFixed(1);return r};

window.__duel=(o)=>{
 if(!window.__labSpot)__lab({n:0,d:300,v:0,ex:0,ey:0});dev.freeze=false;dev.noShapes=true;dev.noBots=true;dev.god=false;obs=[];decor=[];
 for(const k in (o.set||{}))set[k]=o.set[k];
 const[sx,sy]=window.__labSpot,dt=1/60;let shots=0,hits=0,ttk=[],first=[],dsum=0,dn=0;
 for(let i=0;i<o.n;i++){
  shapes.length=0;bullets.length=0;sold.length=0;fx.length=0;P.x=sx;P.y=sy;P.vx=P.vy=0;P.z=0;P.dead=false;P.shieldT=0;P.lvl=o.plvl||8;P.st=P.st.map(()=>0);P.hp=maxHp(P);P.lastHit=-99;
  const th=Math.random()*6.283,bt=mkTank(true,o.lvl||8,'T');if(o.bcls){setClass(bt,o.bcls)}bt.x=sx+Math.cos(th)*o.d;bt.y=sy+Math.sin(th)*o.d;bt.z=0;bt.shieldT=0;bt.provBy=P;bt.provT=now+1e6;bt.ai.aggr=true;tanks.length=0;tanks.push(P,bt);
  if(o.noStat)bt.st=bt.st.map(()=>0);
  let dir=1,dT=0,t=0,dmg=0,ft=null;const mh=maxHp(P),seen=new Set();
  while(t<(o.T||20)){
   camYaw=Math.atan2(bt.y-P.y,bt.x-P.x);for(const k of['KeyA','KeyD','KeyW','KeyS'])keys[k]=false;
   if(o.move){if((dT-=dt)<=0){dir*=-1;dT=(o.move===2?4+Math.random()*3:.7+Math.random()*1.1)}keys[dir>0?'KeyD':'KeyA']=true}
   bt.hp=maxHp(bt);P.hp=mh;P.dead=false;const h0=P.hp;update(dt);t+=dt;
   for(const b of bullets)if(b.own===bt&&!seen.has(b)){seen.add(b);shots++}
   if(P.hp<h0-.3){dmg+=h0-P.hp;hits++;if(ft==null)ft=t}
   dsum+=Math.hypot(P.x-bt.x,P.y-bt.y);dn++;
   if(dmg>=mh)break;}
  ttk.push(dmg>=mh?t:99);if(ft!=null)first.push(ft)}
 for(const k of['KeyA','KeyD'])keys[k]=false;
 ttk.sort((a,b)=>a-b);first.sort((a,b)=>a-b);
 return{shots,hits,acc:Math.round(100*hits/Math.max(1,shots)),ttkMed:+ttk[ttk.length>>1].toFixed(1),firstHit:first.length?+first[first.length>>1].toFixed(1):null,dist:Math.round(dsum/dn)}};
window.__pz=()=>({paused,now,sh:(P&&P.shieldT||0)-now});

window.__sceneAt=(kind)=>{ // stage a view
 dev.freeze=true;P.shieldT=0;for(let i=0;i<4000;i++){const x=rnd(1500,WORLD-1500),y=rnd(1500,WORLD-1500);if(ISL.onLand(x,y,500)&&ISL.biomeAt(x,y)===kind&&!ravRaw(x,y,250)&&!obs.some(o=>Math.hypot(o.x-x,o.y-y)<o.r+260)&&!decor.some(o=>Math.hypot(o.x-x,o.y-y)<(o.r||60)+120)){P.x=x;P.y=y;P.z=0;P.vx=P.vy=0;TP.ready=false;return[x|0,y|0]}}return null};
window.__pitch=(p,y)=>{TP.pitch=p;if(y!=null)camYaw=y;TP.lastLook=now+100};
window.__info=()=>{const a=arcReach(P);return{ar:a&&{off:Math.round(a.off),blocked:a.blocked},dirt:DIRT.length,q:P.aimQ&&Math.round(Math.hypot(P.aimQ.x-P.x,P.aimQ.y-P.y))}};

window.__soak=(secs,opt)=>{opt=opt||{};dev.freeze=false;dev.noShapes=false;dev.noBots=false;dev.god=true;const dt=1/60,S=new Map(),out={nan:0,stuck:{},inWall:{},inRamp:{},soldInRamp:0,soldInWall:0,soldN:0,crateInRamp:0,crateInWall:0,ravine:0,maxBul:0,maxFx:0,kills:0,sample:[],ms:0,bdeaths:0};
 const t0=performance.now();let n=0;P.x=opt.x||P.x;P.y=opt.y||P.y;
 const stuckAt=[];
 for(let i=0;i<secs*60;i++){P.shieldT=now+5;P.hp=maxHp(P);update(dt);dayTick(dt);n++;
  out.maxBul=Math.max(out.maxBul,bullets.length);out.maxFx=Math.max(out.maxFx,fx.length);
  if(i%30)continue;
  for(const t of tanks){if(t===P||t.dead)continue;if(!isFinite(t.x+t.y+(t.z||0)+t.ang+t.hp)){out.nan++;continue}
   let q=S.get(t);if(!q)S.set(t,q={x:t.x,y:t.y,k:0});const mv=Math.hypot(t.ix,t.iy),d=Math.hypot(t.x-q.x,t.y-q.y);
   if(mv>.5&&d<12)q.k++;else{q.k=0;q.x=t.x;q.y=t.y}
   if(q.k===10){const near=[];wallNear(t.x,t.y,rad(t)+20,(r,w)=>near.push(w.kind));if(decksAt(t.x,t.y)&&solidAt(t.x,t.y,(t.z||0)+14,rad(t)+20))near.push('ramp');if(ravNear)ravNear(t.x,t.y,rad(t)+30,()=>near.push('ravine'));for(const o of obs)if(o.rock&&Math.hypot(o.x-t.x,o.y-t.y)<o.r+rad(t)+15)near.push('rock:'+o.kind);const k=near.length?[...new Set(near)].sort().join('+'):'open';out.stuck[k]=(out.stuck[k]||0)+1;if(stuckAt.length<14){const e=t.ai.e,c=t.ai.s;let nb=[];gridNear(t.x,t.y,rad(t)+30,o=>nb.push('crate@'+Math.round(Math.hypot(o.x-t.x,o.y-t.y)-o.r-rad(t))));for(const u of tanks)if(u!==t&&!u.dead&&Math.hypot(u.x-t.x,u.y-t.y)<rad(t)+rad(u)+25)nb.push('tank');stuckAt.push({k,xy:[Math.round(t.x),Math.round(t.y)],role:t.ai.role,cls:t.cls,lvl:t.lvl,run:!!t.ai.run,hide:!!t.ai.hideT,e:e&&Math.round(Math.hypot(e.x-t.x,e.y-t.y)),c:c&&Math.round(Math.hypot(c.x-t.x,c.y-t.y)-c.r),cdead:c&&c.dead,pref:Math.round(t.ai.pref),i:[+t.ix.toFixed(2),+t.iy.toFixed(2)],v:Math.round(Math.hypot(t.vx,t.vy)),slow:+(t.slowT||0).toFixed(1),inl:Math.round(ISL.inland(t.x,t.y)),nb})}}
   if((t.z||0)<5){let w=null;wallNear(t.x,t.y,-6,(r,ww)=>w=ww);if(inWall(t.x,t.y,-8))out.inWall[w?w.kind:'?']=(out.inWall[w?w.kind:'?']||0)+1}
   if(ZON&&solidAt(t.x,t.y,(t.z||0)+20,-6))out.inRamp.n=(out.inRamp.n||0)+1;
   if(ravRaw(t.x,t.y,-20)&&!topZ(t.x,t.y))out.ravine++}
  for(const q of sold){if(q.dead)continue;out.soldN++;if(ZON&&solidAt(q.x,q.y,10,-6))out.soldInRamp++;if(inWall(q.x,q.y,-6))out.soldInWall++}
  if(i%600===0)for(const s of shapes){if(s.dead)continue;if(ZON&&solidAt(s.x,s.y,10,-8))out.crateInRamp++;if(inWall(s.x,s.y,-8))out.crateInWall++}
 }
 out.stuckAt=stuckAt;out.ms=+((performance.now()-t0)/n).toFixed(2);out.tanks=tanks.length;out.shapes=shapes.length;return out};

window.__gunDps=(o)=>{ // hold fire on one target for T seconds with a sensible lead; real reloads, spread, sweep
 if(!window.__labSpot)__lab({n:0,d:300,v:0,ex:0,ey:0});dev.freeze=true;dev.noShapes=true;dev.noBots=true;dev.god=true;obs=[];decor=[];
 const[sx,sy]=window.__labSpot,dt=1/60;let tot=0,TT=0,first=[];const D=camera.position.clone();
 for(let i=0;i<o.n;i++){shapes.length=0;bullets.length=0;sold.length=0;fx.length=0;tanks.length=0;P.lvl=o.lvl||45;P.st=P.st.map(()=>0);setClass(P,o.cls);P.cd=P.cd?P.cd.map(()=>0):P.cd;P.x=sx;P.y=sy;P.z=0;P.dead=false;P.shieldT=0;
  const tg=mkTank(true,o.lvl||45,'T');setClass(tg,'basic');tg.st=tg.st.map(()=>0);const th=Math.random()*6.283;let bx=sx+Math.cos(th)*o.d,by=sy+Math.sin(th)*o.d;tg.z=0;tanks.push(P,tg);let ph=Math.random()*6.283;TP.ready=false;
  const g=CL[P.cls].g[0],h=BS*g.s*shotSpd(P);let ft=null;camYaw=th;TP.pitch=.15;
  for(let k=0;k<o.T*60;k++){const t=k*dt,A=o.v?90:0,w=o.v?o.v/90:0,off=A*Math.sin(ph+w*t),vel=A*w*Math.cos(ph+w*t);
   const px=-Math.sin(th),py=Math.cos(th);tg.x=bx+px*off;tg.y=by+py*off;tg.vx=0;tg.vy=0;P.x=sx;P.y=sy;P.vx=P.vy=0;
   const T=Math.min(1.2,Math.max(0,o.d-rad(P)*1.9)/h),lead=vel*T*.85;const Q=[tg.x+px*lead,bodyZ(tg)[0]+4,tg.y+py*lead];
   updateCam(dt);camera.updateMatrixWorld();camera.getWorldDirection(D);const p=camera.position;camYaw+=wrapA(Math.atan2(Q[2]-p.z,Q[0]-p.x)-Math.atan2(D.z,D.x))*.35;TP.pitch=Math.max(-.5,Math.min(.75,TP.pitch+(Math.atan2(p.y-Q[1],Math.hypot(Q[0]-p.x,Q[2]-p.z))-Math.asin(-D.y))*.35));TP.lastLook=now;
   if(k<20){update(0.0001);continue}
   mouse.down=true;locked=true;mouse.on=true;tg.vx=px*vel;tg.vy=py*vel;tg.hp=maxHp(tg);const X=tg.x,Y=tg.y,h1=tg.hp;update(dt);tg.x=X;tg.y=Y;if(tg.hp<h1){tot+=h1-tg.hp;if(ft==null)ft=t}tg.dead=false;if(!tanks.includes(tg))tanks.push(tg);if(P.cls!==o.cls)setClass(P,o.cls)}
  TT+=o.T;if(ft!=null)first.push(ft)}
 mouse.down=false;let paper=0;for(const g of CL[o.cls].g)paper+=g.n*BD*g.d/Math.max(.02,reload(P,g));
 return{dps:+(tot/TT).toFixed(1),paper:+paper.toFixed(1),hitPct:Math.round(100*tot/TT/paper)}};
window.__classes=()=>Object.values(CL).map(c=>[c.id,c.n,c.t]);
window.__sets=s=>Object.assign(set,s);

window.__camTour=(secs,mode)=>{ // mode 'base' or 'bridge'
 dev.freeze=true;dev.noBots=true;dev.noShapes=true;dev.god=true;shapes.length=0;const dt=1/60,C=WORLD/2;tanks.length=0;tanks.push(P);sold.length=0;
 const out={frames:0,jump:0,maxJump:0,inside:0,blocked:0,air:0,maxZ:0,ex:[],stuckF:0,yjump:0};let wp=null,wT=0,lp=null,lx=P.x,ly=P.y,st=0,yawT=0;
 const ramps=DECKS.filter(d=>d.kind==='ramp'),brs=DECKS.filter(d=>d.kind==='arch');let route=[];
 const next=()=>{if(!route.length){if(mode==='base'){const d=ramps[Math.random()*ramps.length|0];route=[[d.x-d.nx*(d.len/2+120),d.y-d.ny*(d.len/2+120)],[d.x+d.nx*(d.len/2+60),d.y+d.ny*(d.len/2+60)],[d.x+d.nx*(d.len/2+120)+d.tx*rnd(-60,60),d.y+d.ny*(d.len/2+120)+d.ty*rnd(-60,60)],[C+rnd(-BH*.8,BH*.8),C+rnd(-BH*.8,BH*.8)]];
    const f=route[0];P.x=f[0];P.y=f[1];P.z=0;P.vx=P.vy=0;lp=null;camYaw=Math.atan2(d.ny,d.nx);TP.ready=false;for(let i=0;i<30;i++)updateCam(dt)}
   else{const d=brs[Math.random()*brs.length|0],s=Math.random()<.5?1:-1;route=[[d.x-d.nx*s*(d.len/2+160),d.y-d.ny*s*(d.len/2+160)],[d.x+d.nx*s*(d.len/2+160),d.y+d.ny*s*(d.len/2+160)],[d.x+d.nx*s*(d.len/2+160)+d.tx*200,d.y+d.ny*s*(d.len/2+160)+d.ty*200]];const f=route[0];P.x=f[0];P.y=f[1];P.z=0;P.vx=P.vy=0;lp=null;camYaw=Math.atan2(d.ny*s,d.nx*s);TP.ready=false;for(let i=0;i<30;i++)updateCam(dt)}}
  wp=route.shift();wT=7};
 next();
 for(let i=0;i<secs*60;i++){
  const dx=wp[0]-P.x,dy=wp[1]-P.y,d=Math.hypot(dx,dy);if(d<40||(wT-=dt)<0){next();continue}
  const wa=Math.atan2(dy,dx);if((yawT-=dt)<=0){yawT=rnd(.5,2.5);out._yo=rnd(-1,1)*(Math.random()<.25?2.5:.4)}
  camYaw+=wrapA(wa+(out._yo||0)-camYaw)*Math.min(1,dt*4);TP.lastLook=now;
  const rel=wrapA(wa-camYaw);for(const k of['KeyW','KeyA','KeyS','KeyD'])keys[k]=false;if(Math.cos(rel)>.38)keys.KeyW=true;if(Math.cos(rel)<-.38)keys.KeyS=true;if(Math.sin(rel)>.38)keys.KeyD=true;if(Math.sin(rel)<-.38)keys.KeyA=true;
  P.hp=maxHp(P);update(dt);uiDt=dt;updateCam(dt);out.frames++;out.maxZ=Math.max(out.maxZ,P.z||0);
  const c=camera.position;if(lp){const j=Math.hypot(c.x-lp[0],c.y-lp[1],c.z-lp[2]);out.maxJump=Math.max(out.maxJump,Math.round(j));if(Math.abs(c.y-lp[1])>25){out.jump++;if(out.ex.length<8)out.ex.push(['jump',Math.round(j),Math.round(c.y-lp[1]),P.x|0,P.y|0,Math.round(P.z)])}{const dy=Math.abs(c.y-lp[1]);if(dy>14)out.yjump++;out.maxY=Math.max(out.maxY||0,Math.round(dy))}}lp=[c.x,c.y,c.z];
  if(inSolid(c.x,c.z,c.y))out.inside++;else{let w=false;wallNear(c.x,c.z,0,(r,ww)=>{if(c.y<ww.h)w=true});if(w){out.inside++;if(out.ex.length<8)out.ex.push(['inwall',c.x|0,c.z|0,c.y|0,P.x|0,P.y|0,Math.round(P.z)])}}
  const R0=rad(P),tx=P.x,ty=(P.z||0)+R0*1.3,tz=P.y;let bl=false;for(let k=1;k<24&&!bl;k++){const f=k/24,x=c.x+(tx-c.x)*f,y=c.y+(ty-c.y)*f,z=c.z+(tz-c.z)*f;if(inSolid(x,z,y))bl='deck';else wallNear(x,z,0,(r,ww)=>{if(y<ww.h)bl='wall'})}
  if(bl){out.blocked++;if(out.ex.length<14&&out.blocked%25===1)out.ex.push(['block',bl,P.x|0,P.y|0,Math.round(P.z),+camYaw.toFixed(1),+TP.pitch.toFixed(2)])}
  if(Math.hypot(P.x-lx,P.y-ly)<.3)st++;else{if(st>120)out.stuckF++;st=0}lx=P.x;ly=P.y;
 }
 for(const k of['KeyW','KeyA','KeyS','KeyD'])keys[k]=false;delete out._yo;return out};

window.__spots=()=>{const w=walls.find(w=>w.kind==='hq'),R=rad(P),out=[],r=DECKS.filter(d=>d.kind==='ramp');
 const dx=w.bx-w.ax,dy=w.by-w.ay,L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,cx=(w.ax+w.bx)/2,cy=(w.ay+w.by)/2;
 for(const s of[1,-1]){const x=cx-uy*s*(w.hw+R+4)+ux*70,y=cy+ux*s*(w.hw+R+4)+uy*70;if(!solidAt(x,y,10,R)){out.push([x,y,0,Math.atan2(ux*s,-uy*s)]);break}}
 const d=r[0];out.push([d.x+d.tx*(d.w/2+R),d.y+d.ty*(d.w/2+R),0,Math.atan2(d.ty,d.tx)]);
 out.push([d.x-d.nx*d.len*.2+d.tx*(d.w/2+R),d.y-d.ny*d.len*.2+d.ty*(d.w/2+R),0,Math.atan2(d.ty,d.tx)]);
 out.push([d.x+d.nx*d.len*.3,d.y+d.ny*d.len*.3,deckZ(d,d.len*.3),Math.atan2(-d.ny,-d.nx)]);
 out.push([d.x,d.y,deckZ(d,0),Math.atan2(d.ny,d.nx)]);out.push([cx,cy,w.h+10,.7]);return out};
window.__goto=(x,y,z,yaw)=>{P.shieldT=0;dev.god=true;P.x=x;P.y=y;P.z=z;P.vx=P.vy=0;P.ang=yaw;camYaw=yaw;TP.pitch=.11;TP.ready=false;TP.lastLook=now+50};
window.__camInfo=()=>({dist:Math.round(TP.dist),lift:Math.round(TP.lift),cy:Math.round(camera.position.y),z:Math.round(P.z)});

// a scripted "average player": drives, fights the nearest enemy or crate, imperfect aim + lead, spends points, evolves randomly. Plays whole lives, reports what happened.
window.__life=(o)=>{const dt=1/60;dev.freeze=false;dev.noBots=false;dev.noShapes=false;dev.god=false;const res=[];
 for(let r=0;r<o.runs;r++){
  document.getElementById('again').click();AF.on=false;let wp=null,wT=0,ax=0,ay=0,eT=0,strafe=1,sT=0,t=0,tk=0,sk=0,ck=0,shots0=TEL.cur?TEL.cur.shots:0,lvT=[];const lv0={};let lastL=1,dmgIn=0,hpL=P.hp,srcs={},evo=[];
  while(!P.dead&&t<o.max){
   // choose target
   let tg=null,bd=620;for(const q of tanks)if(q!==P&&!q.dead&&!hidden(q,P)){const d=Math.hypot(q.x-P.x,q.y-P.y);if(d<bd){bd=d;tg=q}}
   if(!tg){let cd=520;near(P.x,P.y,520,s=>{const d=Math.hypot(s.x-P.x,s.y-P.y);if(d<cd){cd=d;tg=s}});bd=cd}
   if(!wp||Math.hypot(wp[0]-P.x,wp[1]-P.y)<150||(wT-=dt)<0){for(let i=0;i<40;i++){const a=Math.random()*6.283,d=500+Math.random()*1200,x=P.x+Math.cos(a)*d,y=P.y+Math.sin(a)*d;if(ISL.onLand(x,y,350)&&!inBase(x,y)){wp=[x,y];wT=9;break}}}
   if((eT-=dt)<=0){eT=.25+Math.random()*.3;ax=(Math.random()+Math.random()-1)*o.err/57.3;ay=(Math.random()+Math.random()-1)*o.err*.6/57.3}
   if((sT-=dt)<=0){sT=.8+Math.random()*1.5;strafe*=-1}
   const flee=P.hp<maxHp(P)*.3&&tg&&!tg.sh;
   if(tg){const g=CL[P.cls].g[0],h=BS*g.s*shotSpd(P),T=Math.min(1.2,bd/h)*.8,qx=tg.x+(tg.vx||0)*T,qy=tg.y+(tg.vy||0)*T,c=camera.position,want=Math.atan2(qy-c.z,qx-c.x)+ax;const dy=wrapA(want-camYaw);camYaw=wrapA(camYaw+Math.sign(dy)*Math.min(Math.abs(dy)*.25,5*dt));
    const z=bodyZ(tg)[0],p2=Math.atan2(c.y-z,Math.hypot(qx-c.x,qy-c.z))-Math.atan2(TP.lift||0,TP.dist+1)+ay;TP.pitch+=(Math.max(-.5,Math.min(.75,p2))-TP.pitch)*.2;TP.lastLook=now;keys.Space=Math.abs(dy)<.12}
   else{const dy=wrapA(Math.atan2(wp[1]-P.y,wp[0]-P.x)-camYaw);camYaw=wrapA(camYaw+dy*.06);TP.pitch+=(.12-TP.pitch)*.05;keys.Space=false;TP.lastLook=now}
   let mx,my;if(tg&&!tg.sh){const u=[(tg.x-P.x)/bd,(tg.y-P.y)/bd],k=flee?-1:bd>380?.8:bd<220?-.6:0;mx=u[0]*k-u[1]*strafe*.8;my=u[1]*k+u[0]*strafe*.8}else{const d=Math.hypot(wp[0]-P.x,wp[1]-P.y);mx=(wp[0]-P.x)/d;my=(wp[1]-P.y)/d}
   const rel=wrapA(Math.atan2(my,mx)-camYaw);keys.KeyW=Math.cos(rel)>.38;keys.KeyS=Math.cos(rel)<-.38;keys.KeyD=Math.sin(rel)>.38;keys.KeyA=Math.sin(rel)<-.38;keys.ShiftLeft=!!flee;
   if(P.pts>0&&Math.random()<.05){const pr=[7,8,2];for(const i of o.stats||[0,1,2,3,4,5])if(P.st[i]<7){addStat(i);break}}
   if(canEvolve()&&Math.random()<.02){const k=CL[P.cls].k,id=k[Math.random()*k.length|0];P.path.push(id);setClass(P,id);evo.push(id);document.getElementById('up').hidden=true}
   update(dt);dayTick(dt);uiDt=dt;updateCam(dt);t+=dt;
   if(P.hp<hpL-.05){dmgIn+=hpL-P.hp;const s=P.lastSrc;const k=s?(s===BASE||s.base?'guards':s.sh?'crate':'tank'):'crate/other';srcs[k]=(srcs[k]||0)+hpL-P.hp}hpL=P.hp;
   if(P.lvl!==lastL){lastL=P.lvl;if([5,10,15,30,45].includes(P.lvl)||P.lvl%15===0)lv0[P.lvl]=Math.round(t)}
  }
  for(const k of['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft'])keys[k]=false;
  const K=TEL.cur?TEL.cur.kills:(TEL.runs[TEL.runs.length-1]||{}).kills||[];const c={};for(const x of K)c[x.kind]=(c[x.kind]||0)+1;
  res.push({t:Math.round(t),lvl:P.lvl,cls:P.cls,dead:!!P.dead,by:P.dead?String(killer).slice(0,30):'',kills:c,at:lv0,took:Object.fromEntries(Object.entries(srcs).map(([k,v])=>[k,Math.round(v)]))})}
 return res};

window.__income=(o)=>{ // the scripted player of __life, held at one level for a while: XP a minute there, and from what
 const dt=1/60;dev.freeze=false;dev.noBots=false;dev.noShapes=false;dev.god=false;const res=[];
 for(const L of o.lvls){let got=0,dead=0,t=0,tail={};const src={},n={};
  const f0=addXp;addXp=(k,x)=>{if(k===P){got+=x;return}f0(k,x)};
  const fresh=()=>{document.getElementById('again').click();AF.on=false;setLevel(L);const st=[0,0,0,0,0,0,0,0,0];let p=pointsAt(L);while(p>0&&st.some(v=>v<10)){const i=Math.random()*9|0;if(st[i]<10){st[i]++;p--}}P.st=st;P.pts=0;let g=0;while(canEvolve()&&g++<4){const k=CL[P.cls].k,id=k[Math.random()*k.length|0];P.path.push(id);setClass(P,id)}P.hp=maxHp(P);document.getElementById('up').hidden=true};
  fresh();let wp=null,wT=0,ax=0,ay=0,eT=0,strafe=1,sT=0,warm=20;const kinds=TEL.cur?TEL.cur.kills.length:0;let kl=0;
  while(t<o.secs+warm){
   if(P.dead){dead++;for(let i=0;i<60;i++)update(dt);fresh()}
   if(t>=warm&&!kl){kl=1;got=0;dead=0;const w0=worth;worth=(q,by)=>{const v=w0(q,by);if(by===P){const k=q.sh?'crate':q.sol?'guard':q.lvl<=REC_TOP?'recruit':'tank';src[k]=(src[k]||0)+v*xpBoost(P);n[k]=(n[k]||0)+1}return v};tail.back=()=>{worth=w0}}
   // choose target
   let tg=null,bd=620;for(const q of tanks)if(q!==P&&!q.dead&&!hidden(q,P)){const d=Math.hypot(q.x-P.x,q.y-P.y);if(d<bd){bd=d;tg=q}}
   if(!tg){let cd=520;near(P.x,P.y,520,s=>{const d=Math.hypot(s.x-P.x,s.y-P.y);if(d<cd){cd=d;tg=s}});bd=cd}
   if(!wp||Math.hypot(wp[0]-P.x,wp[1]-P.y)<150||(wT-=dt)<0){for(let i=0;i<40;i++){const a=Math.random()*6.283,d=500+Math.random()*1200,x=P.x+Math.cos(a)*d,y=P.y+Math.sin(a)*d;if(ISL.onLand(x,y,350)&&!inBase(x,y)){wp=[x,y];wT=9;break}}}
   if((eT-=dt)<=0){eT=.25+Math.random()*.3;ax=(Math.random()+Math.random()-1)*o.err/57.3;ay=(Math.random()+Math.random()-1)*o.err*.6/57.3}
   if((sT-=dt)<=0){sT=.8+Math.random()*1.5;strafe*=-1}
   const flee=P.hp<maxHp(P)*.3&&tg&&!tg.sh;
   if(tg){const g=CL[P.cls].g[0],h=BS*g.s*shotSpd(P),T=Math.min(1.2,bd/h)*.8,qx=tg.x+(tg.vx||0)*T,qy=tg.y+(tg.vy||0)*T,c=camera.position,want=Math.atan2(qy-c.z,qx-c.x)+ax;const dy=wrapA(want-camYaw);camYaw=wrapA(camYaw+Math.sign(dy)*Math.min(Math.abs(dy)*.25,5*dt));
    const z=bodyZ(tg)[0],p2=Math.atan2(c.y-z,Math.hypot(qx-c.x,qy-c.z))-Math.atan2(TP.lift||0,TP.dist+1)+ay;TP.pitch+=(Math.max(-.5,Math.min(.75,p2))-TP.pitch)*.2;TP.lastLook=now;keys.Space=Math.abs(dy)<.12}
   else{const dy=wrapA(Math.atan2(wp[1]-P.y,wp[0]-P.x)-camYaw);camYaw=wrapA(camYaw+dy*.06);TP.pitch+=(.12-TP.pitch)*.05;keys.Space=false;TP.lastLook=now}
   let mx,my;if(tg&&!tg.sh){const u=[(tg.x-P.x)/bd,(tg.y-P.y)/bd],k=flee?-1:bd>380?.8:bd<220?-.6:0;mx=u[0]*k-u[1]*strafe*.8;my=u[1]*k+u[0]*strafe*.8}else{const d=Math.hypot(wp[0]-P.x,wp[1]-P.y);mx=(wp[0]-P.x)/d;my=(wp[1]-P.y)/d}
   const rel=wrapA(Math.atan2(my,mx)-camYaw);keys.KeyW=Math.cos(rel)>.38;keys.KeyS=Math.cos(rel)<-.38;keys.KeyD=Math.sin(rel)>.38;keys.KeyA=Math.sin(rel)<-.38;keys.ShiftLeft=!!flee;
   update(dt);dayTick(dt);uiDt=dt;updateCam(dt);t+=dt;
  }
  for(const k of['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft'])keys[k]=false;tail.back&&tail.back();addXp=f0;
  const m=o.secs/60;res.push({L,xpMin:Math.round(got/m),dead,per:Object.fromEntries(Object.entries(n).map(([k,v])=>[k,+(v/m).toFixed(1)])),xp:Object.fromEntries(Object.entries(src).map(([k,v])=>[k,Math.round(v/m)])),lv:tanks.filter(q=>q!==P&&!q.dead&&Math.hypot(q.x-P.x,q.y-P.y)<4000).map(q=>q.lvl).sort((x,y)=>x-y)})}
 return res};

window.__fuzz=(o)=>{ // random abuse: every class change, random settings flips, restarts, tree/evolve/settings open/close, pause, weird input, checking invariants
 const out={steps:0,nan:0,err:[],camNaN:0,fell:0,hpNeg:0,types:{}};const dt=1/60,ids=Object.keys(CL),sw=[...document.querySelectorAll('[data-set]')].filter(e=>!['zAxis','aq','diepTiers'].includes(e.dataset.set));const K=['KeyW','KeyA','KeyS','KeyD','ShiftLeft','Space'];
 const press=c=>{dispatchEvent(new KeyboardEvent('keydown',{code:c,key:c,bubbles:true}));if(Math.random()<.8)dispatchEvent(new KeyboardEvent('keyup',{code:c,bubbles:true}))};
 const acts={cls:()=>{if(alive())setClass(P,ids[Math.random()*ids.length|0])},lvl:()=>{if(alive())setLevel(1+Math.random()*50|0)},flip:()=>sw[Math.random()*sw.length|0].click(),key:()=>press(['KeyT','Tab','KeyF','KeyE','KeyE','KeyI','KeyP','KeyC','KeyY','Digit1','Digit4','Digit9','KeyM','Escape'][Math.random()*12|0]),
  tele:()=>{if(alive()){const d=DECKS[Math.random()*DECKS.length|0];if(d){P.x=d.x+rnd(-80,80);P.y=d.y+rnd(-80,80);P.z=null}}},die:()=>{if(alive()&&Math.random()<.3)kill(P,tanks.find(t=>t!==P)||null)},again:()=>{if(!alive())document.getElementById('again').click()},blur:()=>dispatchEvent(new Event('blur')),resume:()=>document.getElementById('apGo').click(),look:()=>{camYaw+=rnd(-3,3);TP.pitch=rnd(-.5,.75)},xp:()=>{if(alive()&&typeof gainXp==='function')gainXp(P,rnd(5,400))},evo:()=>{const b=document.querySelector('#upGrid .ut');if(b&&!document.getElementById('up').hidden)b.click()},night:()=>{clock=CYCLE*Math.random()}};
 const names=Object.keys(acts);
 for(let i=0;i<o.n;i++){
  if(Math.random()<.05){const a=names[Math.random()*names.length|0];try{acts[a]();out.types[a]=(out.types[a]||0)+1}catch(e){if(out.err.length<8)out.err.push(a+': '+e.message)}}
  for(const k of K)if(Math.random()<.03)keys[k]=Math.random()<.5;
  try{if(!paused){update(dt);dayTick(dt)}uiDt=dt;if(i%6===0)render3D(dt);if(i%15===0){hud();lockHint();spBang()}}catch(e){if(out.err.length<8)out.err.push('frame: '+e.message+' '+(e.stack||'').split('\n')[1])}
  out.steps++;if(P&&!isFinite(P.x+P.y+(P.z||0)+P.hp+P.ang))out.nan++;const c=camera.position;if(!isFinite(c.x+c.y+c.z))out.camNaN++;if(P&&(P.z||0)<-5)out.fell++}
 for(const k of K)keys[k]=false;return out};

window.__mem=(n)=>{const out=[],r=renderer;const snap=()=>[r.info.memory.geometries,r.info.memory.textures,TM.size,scene.children.length,document.querySelectorAll('*').length];out.push(snap());for(let k=0;k<n;k++){for(let i=0;i<900;i++){P.shieldT=now+5;update(1/30);if(i%12===0)render3D(1/30);if(i%60===0&&tanks.length>5)damage(tanks[1+Math.random()*(tanks.length-1)|0],1e9,P)}kill(P,tanks[1]);document.getElementById('again').click();out.push(snap())}return out};

window.__roof=(o)=>{ // sit on a roof: do guards/bots still threaten you, can you hit them, do shots clear the edge?
 dev.freeze=false;dev.noBots=true;dev.noShapes=true;dev.god=false;const w=walls.find(w=>w.kind==='hq'),ux0=w.bx-w.ax,uy0=w.by-w.ay,L0=Math.hypot(ux0,uy0)||1,nx0=-uy0/L0,ny0=ux0/L0,sg0=solidAt((w.ax+w.bx)/2+nx0*(w.hw+90),(w.ay+w.by)/2+ny0*(w.hw+90),20,0)?-1:1,cx=(w.ax+w.bx)/2+nx0*sg0*(w.hw-12),cy=(w.ay+w.by)/2+ny0*sg0*(w.hw-12),dt=1/60;tanks.length=0;tanks.push(P);bullets.length=0;P.lvl=20;P.st=P.st.map(()=>2);setClass(P,'basic');P.shieldT=0;P.hp=maxHp(P);const r={};let dmg=0;
 sold.length=0;while(sold.length<34){const a=Math.random()*6.283,d=260+Math.random()*350;const x=WORLD/2+Math.cos(a)*d,y=WORLD/2+Math.sin(a)*d;if(!inWall(x,y,30)&&!solidAt(x,y,-1,30))sold.push({sol:1,x,y,vx:0,vy:0,r:29,hp:SOLD_HP,mhp:SOLD_HP,ang:0,cd:1,tx:x,ty:y,t:0,col:'#59603e',dead:false,ph:0,lastHit:-9})}
 const n0=sold.length;let kills=0,shots=0;const seen=new Set();
 for(let i=0;i<o.T*60;i++){P.x=cx;P.y=cy;P.vx=P.vy=0;P.z=w.h+10;let tg=null,bd=1e9;for(const q of sold)if(!q.dead){const d=Math.hypot(q.x-P.x,q.y-P.y);if(d>150&&d<bd&&d<560&&((q.x-P.x)*nx0*sg0+(q.y-P.y)*ny0*sg0)/d>.5){bd=d;tg=q}}
  if(tg&&o.shoot){const c=camera.position,g=CL.basic.g[0],T=bd/(BS*g.s*shotSpd(P))*.8,qx=tg.x+tg.vx*T,qy=tg.y+tg.vy*T;camYaw+=wrapA(Math.atan2(qy-c.z,qx-c.x)-camYaw)*.3;TP.pitch+=(Math.max(-.5,Math.min(.75,Math.atan2(c.y-bodyZ(tg)[0],Math.hypot(qx-c.x,qy-c.z))))-TP.pitch)*.3;TP.lastLook=now;keys.Space=true}
  const h=P.hp;P.hp=maxHp(P);const h1=P.hp;update(dt);uiDt=dt;updateCam(dt);if(i===600)r.dbg={ar:arcReach(P),aim:P.aimQ,tg:!!tg,fire:P.fire,ang:+wrapA(P.ang-camYaw).toFixed(2),sold:sold.length,inT:tanks.includes(P),up:!document.getElementById("up").hidden,z:P.z,pit:+TP.pitch.toFixed(2),cd:P.cd[0]};if(P.hp<h1)dmg+=h1-P.hp;if(P.dead){P.dead=false;if(!tanks.includes(P))tanks.unshift(P)}for(const b of bullets)if(b.own===P&&!seen.has(b)){seen.add(b);shots++}}
 keys.Space=false;const H=TEL.cur?JSON.stringify(TEL.cur.hits)+' sp '+(TEL.cur.splash||0):'',K=TEL.cur?TEL.cur.kills.filter(k=>k.kind==='soldier').length:0;return{dmgPerSec:+(dmg/o.T).toFixed(1),guardKills:K,shots,hits:H,hw:w.hw,L:Math.round(L0),dbg:r.dbg}};

window.__watchStart=()=>{ // realtime version of the scripted player, runs inside the normal frame loop
 let ax=0,ay=0,eT=0,strafe=1,sT=0,wp=null,wT=0;dev.god=true;document.getElementById('lockHint').hidden=true;setLevel(16);let last=performance.now();
 setInterval(()=>{const n=performance.now(),dt=Math.min(.1,(n-last)/1000);last=n;if(!alive()||paused)return;
  let tg=null,bd=620;for(const q of tanks)if(q!==P&&!q.dead&&!hidden(q,P)){const d=Math.hypot(q.x-P.x,q.y-P.y);if(d<bd){bd=d;tg=q}}if(!tg){let cd=520;near(P.x,P.y,520,s=>{const d=Math.hypot(s.x-P.x,s.y-P.y);if(d<cd){cd=d;tg=s}});bd=cd}
  if(!wp||Math.hypot(wp[0]-P.x,wp[1]-P.y)<150||(wT-=dt)<0){for(let i=0;i<40;i++){const a=Math.random()*6.283,d=700+Math.random()*1500,x=P.x+Math.cos(a)*d,y=P.y+Math.sin(a)*d;if(ISL.onLand(x,y,350)){wp=[x,y];wT=9;break}}}
  if((eT-=dt)<=0){eT=.3;ax=(Math.random()+Math.random()-1)*.05;ay=(Math.random()-.5)*.03}if((sT-=dt)<=0){sT=1+Math.random()*1.5;strafe*=-1}
  if(tg){const g=CL[P.cls].g[0],h=BS*g.s*shotSpd(P),T=Math.min(1.2,bd/h)*.8,qx=tg.x+(tg.vx||0)*T,qy=tg.y+(tg.vy||0)*T,c=camera.position,dy=wrapA(Math.atan2(qy-c.z,qx-c.x)+ax-camYaw);camYaw=wrapA(camYaw+dy*.4);const p2=Math.atan2(c.y-bodyZ(tg)[0],Math.hypot(qx-c.x,qy-c.z))-Math.atan2(TP.lift||0,TP.dist+1)+ay;TP.pitch+=(Math.max(-.5,Math.min(.75,p2))-TP.pitch)*.4;keys.Space=true}else{camYaw=wrapA(camYaw+wrapA(Math.atan2(wp[1]-P.y,wp[0]-P.x)-camYaw)*.2);TP.pitch+=(.12-TP.pitch)*.2;keys.Space=false}TP.lastLook=now;
  let mx,my;if(tg&&!tg.sh){const u=[(tg.x-P.x)/bd,(tg.y-P.y)/bd],k=bd>380?.8:bd<220?-.6:0;mx=u[0]*k-u[1]*strafe*.8;my=u[1]*k+u[0]*strafe*.8}else{const d=Math.hypot(wp[0]-P.x,wp[1]-P.y);mx=(wp[0]-P.x)/d;my=(wp[1]-P.y)/d}
  const rel=wrapA(Math.atan2(my,mx)-camYaw);keys.KeyW=Math.cos(rel)>.38;keys.KeyS=Math.cos(rel)<-.38;keys.KeyD=Math.sin(rel)>.38;keys.KeyA=Math.sin(rel)<-.38;
  if(P.pts>0)addStat(Math.random()*6|0);if(!document.getElementById('up').hidden&&Math.random()<.02){const b=document.querySelectorAll('#upGrid .ut');b[Math.random()*b.length|0].click()}},50)};
window.__watchInfo=()=>({cls:P.cls,lvl:P.lvl,streak:P.streak,kills:TEL.cur&&TEL.cur.kills.length});

window.__sideBridge=()=>{const out={n:0,sunk:0,frames:0,maxStep:0};dev.freeze=true;dev.noBots=true;tanks.length=0;tanks.push(P);sold.length=0;const dt=1/60;shapes.length=0;dev.noShapes=true;
 for(const d of DECKS.filter(d=>d.kind==='arch'))for(const e of[-1,1])for(const sd of[-1,1])for(const f of[.32,.4,.46]){const ax=d.x+d.nx*e*d.len*f,ay=d.y+d.ny*e*d.len*f;P.x=ax+d.tx*sd*(d.w/2+70);P.y=ay+d.ty*sd*(d.w/2+70);if(ravRaw(P.x,P.y,10)||inRock(P.x,P.y,30))continue;P.z=0;P.vx=P.vy=0;out.n++;let pz=0,s=false;
  for(let i=0;i<150;i++){const tx=i<60?ax:d.x,ty=i<60?ay:d.y,a=Math.atan2(ty-P.y,tx-P.x);camYaw=a;keys.KeyW=Math.hypot(tx-P.x,ty-P.y)>12;update(dt);out.frames++;out.maxStep=Math.max(out.maxStep,Math.abs(P.z-pz));pz=P.z;if(topZ(P.x,P.y)-P.z>7)s=true}if(s&&topZ(P.x,P.y)-P.z>3)out.sunk++}
 keys.KeyW=false;return out};
window.__logchk=()=>{const r=LOG.all[LOG.all.length-1];return [r?r.split(',').length:0,'t,fps,x,y,ang,camYaw,camVel,ix,iy,leftStick,aimX,aimY,mouseLock,mouse,fire,auto,rotCam,lvl,cls,thumbDx,thumbDy,edgeTurn,pitch,xhair,hp,z'.split(',').length,r]};window.__toBase=()=>{const C=WORLD/2;P.x=C-600;P.y=C+200;P.z=null;setLevel(31);document.getElementById('up').hidden=true};

window.__ringN=()=>fx.filter(f=>f.ring&&f.t<.2&&f.t>.06).length;
window.__near=()=>{const t=mkTank(true,8,'Target'),a=P.ang;t.x=P.x+Math.cos(a+.22)*262;t.y=P.y+Math.sin(a+.22)*262;t.z=0;tanks.push(t)};

window.__catch=()=>new Promise(res=>{const t0=performance.now();const iv=setInterval(()=>{if(fx.some(f=>f.ring&&f.t>.1&&f.t<.26)||performance.now()-t0>9000){paused=true;clearInterval(iv);res(fx.filter(f=>f.ring).map(f=>[+f.t.toFixed(2),Math.round(f.r),Math.round(f.z),f.al,Math.round(Math.hypot(f.x-P.x,f.y-P.y))]))}},4)});
window.__unp=()=>{paused=false};

window.__roles=(secs,on)=>{set.botRoles=on;dev.freeze=false;dev.noBots=false;dev.noShapes=false;dev.god=true;const dt=1/60,S={},k0=new Map();const rk=t=>{const c=CL[t.cls];return c.g.some(g=>g.orbit)?'spinner':STYLE_ROLE[gunStyle(t.cls)]};
 P.x=WORLD/2;P.y=60;P.lvl=1;
 for(const t of tanks)if(t!==P&&t.lvl<16){addXp(t,need(16+Math.random()*30|0)-t.xp)}
 const g=(r)=>S[r]||(S[r]={n:0,eng:0,dist:0,spd:0,flip:0,run:0,bush:0,still:0,kills:0,deaths:0,crate:0});const st=new Map();const ok=kill;let last=new Set(tanks);
 for(let i=0;i<secs*60;i++){P.shieldT=now+9;P.hp=maxHp(P);P.x=WORLD/2;P.y=WORLD/2;P.z=0;P.bush=null;const before=tanks.slice();update(dt);dayTick(dt);
  for(const t of before)if(t.dead&&t!==P&&!k0.has(t)){k0.set(t,1);g(rk(t)).deaths++;const s=t.lastSrc;if(s&&s!==P&&s.ai)g(rk(s)).kills++}
  if(i%6)continue;for(const t of tanks){if(t===P||t.dead)continue;const q=g(rk(t));q.n++;const sp=Math.hypot(t.vx,t.vy);q.spd+=sp;if(sp<25)q.still++;const e=t.ai.e;const o=st.get(t);if(o!=null&&o!==t.ai.str)q.flip++;st.set(t,t.ai.str);if(t.ai.run)q.run++;if(t.bush&&t.ai.hideT)q.bush++;if(e&&e!==P&&!e.dead&&t.fire){const d=Math.hypot(e.x-t.x,e.y-t.y);if(d<900){q.eng++;q.dist+=d}}else if(t.fire)q.crate++}}
 const out={};for(const r in S){const q=S[r];out[r]={time:Math.round(q.n/10)+'s',fightDist:q.eng?Math.round(q.dist/q.eng):null,'fighting%':Math.round(100*q.eng/q.n),'crates%':Math.round(100*q.crate/q.n),speed:Math.round(q.spd/q.n),'still%':Math.round(100*q.still/q.n),flipsPerMin:Math.round(q.flip/(q.n/600)),'fleeing%':Math.round(100*q.run/q.n),'hiding%':Math.round(100*q.bush/q.n),kd:q.kills+'/'+q.deaths}}return out};
window.__unfreeze=()=>{dev.freeze=false;for(let i=0;i<7;i++){const t=mkTank(true,18+Math.random()*25|0,['Rook','Vex','Dune','Koda','Ash','Fern','Jinx'][i]);const a=i/7*6.283;t.x=P.x+Math.cos(a)*(480+i*40);t.y=P.y+Math.sin(a)*(480+i*40);tanks.push(t)}};

window.__trace=(secs)=>{dev.freeze=false;dev.noShapes=false;dev.noBots=false;const dt=1/60,S=new Map();for(let i=0;i<secs*60;i++){P.shieldT=now+5;P.hp=maxHp(P);update(dt);if(i%30)continue;
 for(const t of tanks){if(t===P||t.dead)continue;let q=S.get(t);if(!q)S.set(t,q={x:t.x,y:t.y,k:0});if(Math.hypot(t.ix,t.iy)>.5&&Math.hypot(t.x-q.x,t.y-q.y)<12)q.k++;else{q.k=0;q.x=t.x;q.y=t.y}
  if(q.k===9){const out=[];for(let j=0;j<40;j++){update(dt);const c=t.ai.s;out.push([+t.ix.toFixed(2),+t.iy.toFixed(2),Math.round(t.vx),Math.round(t.vy),t.ai.str,c?Math.round(Math.hypot(c.x-t.x,c.y-t.y)):0,c&&shapes.indexOf(c),+(t.ai.t).toFixed(2),t.fire?1:0])}return{role:t.ai.role,lvl:t.lvl,range:Math.round(t.ai.range),out}}}}return 'none'};

window.__trace2=(secs)=>{dev.freeze=false;dev.noShapes=false;dev.noBots=false;const dt=1/60,C=new Map(),hist=new Map();const found=[];for(let i=0;i<secs*60&&found.length<4;i++){P.shieldT=now+5;P.hp=maxHp(P);const pre=new Map(tanks.map(t=>[t,[t.x,t.y]]));update(dt);
 for(const t of tanks){if(t===P||t.dead||!pre.has(t))continue;const[px,py]=pre.get(t),sp=Math.hypot(t.x-px,t.y-py)/dt;let h=hist.get(t);if(!h)hist.set(t,h=[]);const c=t.ai.s;h.push([+t.ix.toFixed(2),+t.iy.toFixed(2),Math.round(t.vx),Math.round(t.vy),Math.round(sp),t.ai.str,c?Math.round(Math.hypot(c.x-t.x,c.y-t.y)):0,c?shapes.indexOf(c):-1]);if(h.length>70)h.shift();
  let k=C.get(t)||0;k=sp<30&&Math.hypot(t.ix,t.iy)>.45?k+1:0;C.set(t,k);if(k===45){const near2=[];for(const o of obs){const d=Math.hypot(o.x-t.x,o.y-t.y)-o.r-rad(t);if(d<90)near2.push([o.kind,!!o.rock,Math.round(d)])}found.push({role:t.ai.role,lvl:t.lvl,near2,h:h.slice(-40).filter((_,i)=>i%4===0)})}}}return found};
window.__ev=s=>eval(s);
