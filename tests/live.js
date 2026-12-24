window.__ev=(s)=>eval(s);
// drive the length of the island along the roads for `secs`, watching what appears and vanishes and how near
window.__trip=(secs)=>{const dt=1/60;dev.god=true;const o={near:{crate:[],bot:[],guard:[]},gone:{crate:0,bot:0,guard:0},minGone:1e9,dens:[],bots:[],guards:[],on:[],nan:0,stuckP:0,maxStep:0,far:0,spd:[]};
 const P=state.P;let r=roads[0],i=0,dir=1,seen=new Set([...state.shapes,...state.tanks,...state.sold]),pos=new Map(),used=new Map(),sx=0,sy=0;
 const L=()=>[...state.shapes,...state.tanks,...state.sold];let go=true;
 P.x=r.pts[2][0];P.y=r.pts[2][1];lookAt(P.x,P.y);for(let k=0;k<30;k++)update(dt);seen=new Set(L());for(const q of seen)pos.set(q,[q.x,q.y]);
 for(let n=0;n<secs*60;n++){
  // follow the road to its end, then the road that starts nearest and was used least
  const q=r.pts[i];if(q&&Math.hypot(q[0]-P.x,q[1]-P.y)<160){i+=dir}
  if(i<0||i>=r.pts.length){used.set(r,(used.get(r)||0)+1);let b=null,m=1e9;for(const w of roads)for(const e of[0,w.pts.length-1]){const d=Math.hypot(w.pts[e][0]-P.x,w.pts[e][1]-P.y)*(1)+(used.get(w)||0)*4000+(w===r?6000:0);if(d<m){m=d;b=[w,e]}}r=b[0];i=b[1];dir=i?-1:1}
  const g=r.pts[i]||[P.x,P.y],a=Math.atan2(g[1]-P.y,g[0]-P.x);P.shieldT=now+5;keys.KeyW=true;mouse.on=true;locked=true;keys.ShiftLeft=true;camYaw=a;TP.lastLook=now;P.hp=1e9;
  const t0=performance.now();update(dt);dayTick(dt);const el=performance.now()-t0;if(n>200)o.maxStep=Math.max(o.maxStep,el);
  P.x+=0;const l=L();const s=new Set(l);
  for(const q of l){const d=Math.hypot(q.x-P.x,q.y-P.y);if(!seen.has(q)&&q!==P){const k=q.sh?'crate':q.sol?'guard':'bot';o.near[k].push(Math.round(d))}else{const w=pos.get(q);if(w&&Math.hypot(w[0]-q.x,w[1]-q.y)>400&&q!==P)o.near.bot.push(Math.round(d))}pos.set(q,[q.x,q.y]);if(!isFinite(q.x+q.y))o.nan++}
  for(const q of seen)if(!s.has(q)){pos.delete(q)}seen=s;
  if(n%60===0){const v=Math.hypot(P.x-sx,P.y-sy);if(n&&v<60){o.stuckP++;if(!o.where){const h=postAt(P.x,P.y,100);o.where=[Math.round(P.x),Math.round(P.y),h&&h.kind,h&&[Math.round((P.x-h.x)*h.c+(P.y-h.y)*h.s),Math.round(-(P.x-h.x)*h.s+(P.y-h.y)*h.c)],'goal '+(r.pts[i]||[]).map(Math.round),inWall(P.x,P.y,60),inRock(P.x,P.y,60),ravRaw(P.x,P.y,60)]}}if(n)o.spd.push(Math.round(v));sx=P.x;sy=P.y}
  if(n%600===0){o.dens.push(state.shapes.filter(q=>Math.hypot(q.x-P.x,q.y-P.y)<3000).length);o.bots.push(state.tanks.filter(q=>q.bot&&Math.hypot(q.x-P.x,q.y-P.y)<5000).length);o.guards.push(state.sold.length);o.on.push(posts.filter(p=>p.on).length)}
 }
 const st=a=>{a.sort((x,y)=>x-y);return a.length?{n:a.length,min:a[0],p1:a[a.length*.01|0],p5:a[a.length*.05|0],mid:a[a.length>>1]}:0};
 for(const k in o.near)o.near[k]=st(o.near[k]);o.spd=st(o.spd);o.total=[state.shapes.length,state.tanks.length,state.sold.length];return o};
// a convoy from start to end, with somebody driving along beside it who doesn't shoot
window.__convoy=(secs)=>{const dt=1/60,P=state.P;dev.god=true;HP.now=null;HP.next=1e9;P.x=roads[3].pts[8][0];P.y=roads[3].pts[8][1];lookAt(P.x,P.y);for(let i=0;i<30;i++)update(dt);
 if(!stage('convoy'))return 'no road';const l=state.tanks.filter(t=>t.cls==='truck'),g=state.tanks.filter(t=>t.esc);const o={len:l[0].ai.path.length,log:[],slow:0,esc:[],end:null,net:state.tanks.length,bots:state.tanks.filter(t=>t.bot).length};let last=l.map(t=>[t.x,t.y]);
 for(let n=0;n<secs*60;n++){const t=l.find(t=>!t.dead);if(t){const a=t.ha??t.ang;P.x=t.x-Math.sin(a)*650;P.y=t.y+Math.cos(a)*650}P.shieldT=now+5;P.vx=P.vy=0;P.hp=1e9;update(dt);
  if(!HP.now){o.end=+(n/60).toFixed(0);break}
  if(n%120===119){l.forEach((t,i)=>{if(!t.dead&&t.ai.pi<t.ai.path.length&&Math.hypot(t.x-last[i][0],t.y-last[i][1])<60){o.slow++;(o.at??=[]).push([i,Math.round(t.x),Math.round(t.y),t.ai.pi,(postAt(t.x,t.y,250)||{}).kind,inRock(t.x,t.y,70),ravRaw(t.x,t.y,60)])}last[i]=[t.x,t.y]})}
  if(n%900===899){o.log.push(l.map(t=>t.dead?'x':t.ai.pi).join('/'));o.esc.push(g.map(t=>t.dead?'x':t.esc?Math.round(Math.hypot(t.x-t.esc.x,t.y-t.esc.y)):'-').join('/'))}}
 o.left=l.filter(t=>!t.dead).length;if(o.at)o.at=o.at.slice(0,4);return o};

// a counter-attack: somebody owns an outpost and is away from it, sits in it without shooting, or fights
window.__raid=(kind,mode)=>{const dt=1/60,P=state.P;dev.god=true;HP.now=null;HP.next=1e9;const p=forts().filter(p=>p.kind===kind)[0];if(!p)return 'none';
 const put=()=>{if(mode==='gone'&&HP.now){P.x=p.x>WORLD/2?p.x-18000:p.x+18000;P.y=WORLD/2}else if(mode==='away'){P.x=p.x+2600;P.y=p.y}else{P.x=p.x;P.y=p.y}P.vx=P.vy=0};put();lookAt(P.x,P.y);for(let i=0;i<40;i++){put();update(dt)}
 for(const q of state.sold)if(q.post===p.i)q.dead=true;for(const t of state.tanks)if(t.name==='Assault')t.dead=true;holds.set(p.i,{own:1,by:0,k:0});for(let i=0;i<500;i++){put();update(dt)}setLevel(20);
 if(!stage('raid'))return 'no raid';const l=state.tanks.filter(t=>t.name==='Assault');const o={kind,mode,n:l.length,from:Math.round(Math.hypot(l[0].x-p.x,l[0].y-p.y)),in:[],stuck:0,fell:null,end:null};let last=l.map(t=>[t.x,t.y]);
 for(let n=0;n<240*60;n++){put();P.shieldT=0;P.hp=maxHp(P);update(dt);l.forEach((t,i)=>{if(o.in[i]==null&&Math.hypot(t.x-p.x,t.y-p.y)<p.r)o.in[i]=+(n/60).toFixed(0)});
  if(mode==='fight'&&n%150===149){const t=l.find(t=>!t.dead);if(t&&Math.hypot(t.x-p.x,t.y-p.y)<900)damage(t,1e9,P)}
  if(n%180===179)l.forEach((t,i)=>{if(!t.dead&&o.in[i]==null&&Math.hypot(t.x-last[i][0],t.y-last[i][1])<60)o.stuck++;last[i]=[t.x,t.y]});if(mode==='gone'&&n%600===0)(o.d??=[]).push(l.map(t=>t.dead?'x'+(t.lastSrc&&t.lastSrc.name||'')+(Math.hypot(t.x-p.x,t.y-p.y)|0):Math.hypot(t.x-p.x,t.y-p.y)|0).join('/'));
  if(o.fell==null&&!ownerOf(p.i))o.fell=+(n/60).toFixed(0);if(!HP.now){o.end=+(n/60).toFixed(0);break}}
 for(let i=0;i<120;i++){put();update(dt)}o.left=l.filter(t=>!t.dead).length;o.guards=state.sold.filter(q=>q.post===p.i&&!q.dead).map(q=>q.side).join('');o.own=ownerOf(p.i);o.msg=document.getElementById('osd')?.textContent;return o};

// the gunship against somebody who stands still, drives about, or shoots back with a plain gun and good aim
window.__ship=(mode,lvl)=>{const dt=1/60,P=state.P;dev.god=false;HP.now=null;HP.next=1e9;setLevel(lvl);P.st=[2,2,2,2,2,2,2,1,2];P.hp=maxHp(P);let last0=0;
 const p=clearSpotNear();P.x=p[0];P.y=p[1];P.z=null;lookAt(P.x,P.y);for(let i=0;i<30;i++)update(dt);for(const t of state.tanks)if(t.bot&&Math.hypot(t.x-P.x,t.y-P.y)<3500){t.x=30000;t.y=30000}
 if(!stage('gunship'))return 'none';const s=ship();const o={mode,lvl,hp:Math.round(s.hp),mine:Math.round(maxHp(P)),arrive:null,dmg:0,dead:null,down:null,end:null,shots:0,hits:0,d:[],z:[]};let last=maxHp(P)*.999,a=0;P.hp=last;const X=P.x,Y=P.y;
 for(let n=0;n<200*60;n++){const t=n/60;P.shieldT=0;P.ix=P.iy=0;
  if(mode!=='still'){a+=dt*.5;P.ix=Math.cos(a);P.iy=Math.sin(a)}
  if(mode==='fight'&&!s.dead){const D=Math.hypot(s.x-P.x,s.y-P.y);P.fire=D<900;const sp=BS*CL[P.cls].g[0].s*shotSpd(P),tt=D/sp,[z]=bodyZ(s);const wx=s.x+s.vx*tt+rnd(-25,25),wy=s.y+s.vy*tt+rnd(-25,25);P.aimQ={x:wx,y:wy,z:z+rnd(-20,20)};P.aimQT=state.now;P.ang=Math.atan2(wy-P.y,wx-P.x)}else P.fire=false;
  const f=playerInput;playerInput=()=>{};update(dt);playerInput=f;
  const d=Math.hypot(s.x-P.x,s.y-P.y);if(o.arrive==null&&d<900)o.arrive=+t.toFixed(0);if(o.arrive!=null&&n%30===0&&!s.dead){o.d.push(Math.round(d));o.z.push(Math.round(s.z))}
  if(P.hp<last){o.dmg+=last-P.hp;if(o.dead==null&&o.dmg>o.mine)o.dead=+t.toFixed(0)}P.hp=last=maxHp(P)*.999;
  if(s.dead&&o.down==null&&HP.now===null)o.down=+t.toFixed(0);if(!HP.now){o.end=+t.toFixed(0);break}}
 const q=l=>{l.sort((x,y)=>x-y);return l.length?[l[0],l[l.length>>1],l[l.length-1]]:0};o.d=q(o.d);o.z=q(o.z);o.dmg=Math.round(o.dmg);o.left=s.dead?0:Math.round(s.hp);return o};
const clearSpotNear=()=>{for(let i=0;i<500;i++){const x=rnd(9000,51000),y=rnd(9000,51000);if(clearSpot(x,y,400)&&!inBase(x,y)&&!postAt(x,y,900))return[x,y]}return[30000,36000]};

// a whole battle royale of 99 bots, with nobody watching: how many are left after each step, how high they are, and what destroyed them
window.__royale=(seed)=>{const dt=1/30,o={seed:seed,left:[],by:{},lv:[],t:[],end:null,storm:0,nat:0,stuck:0,ms:0,over:0};
RO.want=true;newWorld(seed);RO.late=true;startGame();state.P.dead=true;state.spect=state.tanks[0];
o.n0=state.tanks.filter(t=>!t.dead).length;o.crates0=state.shapes.length;o.circ=[RO.x,RO.y,RO.r].map(Math.round);
const f0=outRoyale;outRoyale=(a,b)=>{if(!RO.over){const k=b?(b.sol?'guard':b.cls==='gunship'?'ship':'tank'):(state.nature||'other');o.by[k]=(o.by[k]||0)+1;if(b&&state.nature)o.storm++;if(!b&&!a.rec)o.nat++;if(b&&b.rec)o.recK=(o.recK||0)+1;if(a.rec)o.recD=(o.recD||0)+1}f0(a,b)};let step=0,known=new Map(state.tanks.map(t=>[t,1])),pos=new Map();const t0=performance.now();let n=0;
const alive=()=>state.tanks.filter(t=>!t.dead&&t.cls!=='truck');
for(;n<30*760;n++){update(dt);dayTick(dt);
 if(RO.step!==step){step=RO.step;const l=alive(),q=l.map(t=>t.lvl).sort((a,b)=>a-b);o.left.push(l.length);o.lv.push([q[0],q[q.length>>1],q[q.length-1]]);o.cr=(o.cr||[]).concat(state.shapes.length)}
 if(n%300===299)for(const t of alive()){const w=pos.get(t);if(w&&Math.hypot(t.x-w[0],t.y-w[1])<60)o.stuck++;pos.set(t,[t.x,t.y])}
 if(RO.over&&o.over++>30)break}
o.end=Math.round(RO.age);o.win=RO.winner;const w=alive()[0];o.w=w&&[w.lvl,w.cls,w.streak,w.rec?'rec':'reg'];o.ms=+((performance.now()-t0)/n).toFixed(2);
return o};
