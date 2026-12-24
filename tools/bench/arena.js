// every gun in the same tests, on an empty field. Only what a shell needs is run, so an hour of shooting takes a minute.
window.__arena=(IDS,SEC,ERR,SEED)=>{
 let sd=SEED||7;const mr=Math.random;Math.random=()=>(sd=sd*16807%2147483647)/2147483647;
 const P=state.P,out={},dt=1/60;dev.god=false;P.shieldT=0;set.assist=false;
 let C=null;for(let R=1200;R>=500&&!C;R-=100)for(let i=0;i<6000&&!C;i++){const x=Math.random()*WORLD,y=Math.random()*WORLD;if(state.ISL.onLand(x+450,y,900)&&!inWall(x+450,y,R)&&!inRock(x+450,y,R)&&!ravRaw(x+450,y,R)){C=[x,y];window.__R=R}}
 state.obs=[];state.sold=[];state.shapes=[];const G=(s=1)=>(Math.random()+Math.random()+Math.random()-1.5)/.5*s;
 const ST={0:[1,2,1,1,1,2,1,0,2],1:[1,4,2,1,1,3,2,1,4],2:[2,6,4,2,3,4,4,2,6],3:[4,8,5,4,4,5,6,3,8]},LV={0:12,1:22,2:36,3:60};
 for(const id of IDS){const c=CL[id],tr=c.t,r={};setLevel(LV[tr]);setClass(P,id);P.st=ST[tr].slice();P.pres=0;P.path=[];
  const mk=n=>{const q=mkTank(true,LV[tr],n);q.st=q.st.map(()=>0);q.rec=0;return q};
  // one test: targets, how they move, how long
  const run=(D,nb,sec,rush)=>{const T=mk('T'),X=[];for(let k=0;k<nb;k++)X.push(mk('X'+k));state.tanks=[P,T,...X];state.bullets.length=0;state.shapes=[];state.fx.length=0;
   let dir=1,t0=1,y=0,ox=0,oy=0,ot=0,sum=0;const all=[T,...X],HP=all.map(q=>1e7);
   P.x=C[0];P.y=C[1];P.z=null;P.vx=P.vy=0;P.ang=0;P.dead=false;P.cd=c.g.map(g=>g.ph);
   for(let i=0;i<60*sec;i++){state.now+=dt;state.frameN++;
    if((t0-=dt)<=0){dir*=-1;t0=.7+Math.random()*1.1}if(Math.abs(y)>380)dir=-Math.sign(y);
    const sp=T.slowT>0?105:210;y+=dir*sp*dt;
    const put=(q,x,yy)=>{q.x=x;q.y=yy;q.z=null;q.vx=0;q.vy=0;q.ix=q.iy=0;q.dead=false;q.bush=0;q.stuckT=0};
    put(T,C[0]+D,C[1]+y);T.vy=dir*sp;X.forEach((q,k)=>{const a=k*2.1+i/400,R=150+60*Math.sin(i/170+k*1.7);put(q,T.x+Math.cos(a)*R,T.y+Math.sin(a)*R)});
    all.forEach((q,k)=>{q.hp=HP[k];q.shieldT=0});P.hp=maxHp(P);P.x=C[0];P.y=C[1];P.vx=P.vy=0;P.z=null;
    const dx=T.x-P.x,dy=T.y-P.y,Q=Math.hypot(dx,dy)||1,sv=BS*c.g[0].s*shotSpd(P),tt=Q/sv;
    if((ot-=dt)<=0){ot=.35;const e=ERR*Math.min(1.6,.6+Q/900);ox=G(e);oy=G(e)}
    const wx=T.x+ox,wy=T.y+dir*sp*tt*.75+oy;P.aimQ={x:wx,y:wy,z:bodyZ(T)[0]};P.aimQT=state.now;P.aimP=Math.atan2(bodyZ(T)[0]-((P.z||0)+rad(P)*.95),Q);P.ang=turnTo(P.ang,Math.atan2(wy-P.y,wx-P.x),dt*7);P.fire=true;
    buildGrid();markCrowd();fireTank(P,dt);
    for(const q of all){if(q.slowT>0)q.slowT-=dt;if(q.burnT>0){q.burnT-=dt;q.hp-=(q.burnD||0)*dt}}
    for(let k=0;k<state.bullets.length;k++)moveShell(state.bullets[k],dt);
    compactDead(state.bullets);state.fx.length=0;
    all.forEach((q,k)=>{if(i>60)sum+=Math.max(0,HP[k]-q.hp)})}
   return sum/(sec-1)};
  r.near=run(180,0,SEC);r.mid=run(450,0,SEC);r.far=run(850,0,SEC);r.pack=run(420,3,SEC*.7);
  // crates: a field of them ahead, always the nearest one next
  {state.tanks=[P];state.bullets.length=0;const F=[];const put=()=>{const a=(Math.random()-.5)*1.6,R=220+Math.random()*420,s=makeCrate(Math.random()<.6?0:Math.random()<.75?1:2,C[0]+Math.cos(a)*R,C[1]+Math.sin(a)*R);s.vx=s.vy=0;s.dead=false;return s};
   for(let k=0;k<14;k++)F.push(put());let got=0,cur=null;P.ang=0;P.cd=c.g.map(g=>g.ph);const sec=SEC*.8;
   for(let i=0;i<60*sec;i++){state.now+=dt;state.frameN++;for(let k=0;k<F.length;k++)if(F[k].dead){got+=F[k].mhp||F[k].max||F[k].hp0||0;F[k]=put();if(!F[k].mhp)F[k].mhp=F[k].hp}else{if(!F[k].mhp)F[k].mhp=F[k].hp;F[k].vx=F[k].vy=0}
    state.shapes=F.slice();P.x=C[0];P.y=C[1];P.vx=P.vy=0;P.z=null;P.hp=maxHp(P);
    if(!cur||cur.dead||!F.includes(cur)){cur=F.reduce((a,b)=>Math.abs(wrapA(Math.atan2(b.y-P.y,b.x-P.x)-P.ang))*500+Math.hypot(b.x-P.x,b.y-P.y)<Math.abs(wrapA(Math.atan2(a.y-P.y,a.x-P.x)-P.ang))*500+Math.hypot(a.x-P.x,a.y-P.y)?b:a)}
    const Q=Math.hypot(cur.x-P.x,cur.y-P.y);P.aimQ={x:cur.x,y:cur.y,z:bodyZ(cur)[0]};P.aimQT=state.now;P.aimP=Math.atan2(bodyZ(cur)[0]-((P.z||0)+rad(P)*.95),Q);P.ang=turnTo(P.ang,Math.atan2(cur.y-P.y,cur.x-P.x),dt*7);P.fire=true;
    buildGrid();markCrowd();fireTank(P,dt);for(let k=0;k<state.bullets.length;k++)moveShell(state.bullets[k],dt);compactDead(state.bullets);state.fx.length=0;P.xp=need(LV[tr]);P.lvl=LV[tr]}
   r.crates=got/sec}
  out[id]=r}
 Math.random=mr;return JSON.stringify(out)};
