// multiplayer test hooks
window.__ev=(s,...A)=>eval(s);
window.__q={AQ,GFX,rates,STEPS};
window.__aim={mouseGain,mouseMoved,mouseLook,lockedNow,captureMouse,mouse,set,TP};
window.__skin={BODIES,BARRELS,HATS,cleanLook,buildTank0};
window.__mp={openGarage,closeGarage,looks,GA,heart,rad,bodyZ,lowHealthTick,net,lobby,state,standings,mapPrint,others,humans,
 quiet(){renderer.render=()=>{};},
 snap(){const near=(o)=>[Math.round(o.x),Math.round(o.y)];return{on:net.on,host:net.host,idx:net.idx,gen:net.gen,mode:net.mode,phase:lobby.phase,note:lobby.note,code:net.code,players:others().map(p=>({i:p.idx,n:p.name,d:p.dead,tank:!!p.tank&&!p.tank.dead,delay:Math.round(p.delay),k:p.kills,de:p.deaths,xp:p.xp})),
  me:state.P&&{x:Math.round(state.P.x),y:Math.round(state.P.y),hp:+state.P.hp.toFixed(1),dead:state.P.dead,lvl:state.P.lvl,xp:Math.round(state.P.xp),sh:+((state.P.shieldT||0)-state.now).toFixed(1)},
  bots:state.tanks.filter(t=>t.bot&&!t.dead).length,guards:state.sold.filter(q=>!q.dead).length,crates:state.shapes.filter(s=>!s.dead).length,evs:net.evs.length,k:net.kills,d:net.deaths,map:mapPrint()}},
 world(){const b={},c={},g={},h={};for(const t of state.tanks)if(!t.dead){if(t.bot)b[t.nid]=[Math.round(t.x),Math.round(t.y),t.lvl,t.cls,+(t.hp/maxHp(t)).toFixed(2),t.name,t.col];else h[t.nid]=[Math.round(t.x),Math.round(t.y),t.lvl,t.cls,+(t.hp/maxHp(t)).toFixed(2),t.name]}for(const s of state.shapes)if(!s.dead)c[s.nid]=[Math.round(s.x),Math.round(s.y),s.k,s.bio];for(const q of state.sold)if(!q.dead)g[q.nid]=[Math.round(q.x),Math.round(q.y),+(q.hp/50).toFixed(2)];return{b,c,g,h,clock:state.clock%CYCLE}},
 spot(far=900){for(let i=0;i<40000;i++){const x=1500+Math.random()*(WORLD-3000),y=1500+Math.random()*(WORLD-3000);if(Math.hypot(x-WORLD/2,y-WORLD/2)<2300)continue;let ok=true;for(let q=0;q<16&&ok;q++)for(const r of[0,150,300,450]){const X=x+Math.cos(q/16*6.28)*r,Y=y+Math.sin(q/16*6.28)*r;if(!state.ISL.onLand(X,Y,60)||inRock(X,Y,60)||ravRaw(X,Y,60)){ok=false;break}}if(ok&&!state.tanks.some(t=>t.bot&&Math.hypot(t.x-x,t.y-y)<far))return[x,y]}return null},
 auto(on=true){clearInterval(window.__apT);if(!on)return;let wp=null,wt=0,sk=0;window.__apT=setInterval(()=>{const P=state.P;if(!P||P.dead){if(P&&!document.querySelector('#over').hidden)document.querySelector('#again').click();return}
   if(P.pts>0)addStat([1,2,3,0,6][Math.floor(Math.random()*5)]);
   const opts=Object.values(CL).filter(c=>c.p&&c.p.includes(P.cls));if(opts.length&&P.lvl>=tiers()[opts[0].t-1])setClass(P,opts[Math.floor(Math.random()*opts.length)].id);
   let g=null,gd=900;for(const t of state.tanks)if(t!==P&&!t.dead&&!friends(t,P)){const d=Math.hypot(t.x-P.x,t.y-P.y);if(d<gd){gd=d;g=t}}
   if(!g){gd=600;for(const q of state.shapes)if(!q.dead){const d=Math.hypot(q.x-P.x,q.y-P.y);if(d<gd){gd=d;g=q}}}
   if(!wp||(wt-=.05)<0||Math.hypot(wp[0]-P.x,wp[1]-P.y)<150){for(let i=0;i<30;i++){const a=Math.random()*6.283,d=500+Math.random()*1200,x=P.x+Math.cos(a)*d,y=P.y+Math.sin(a)*d;if(state.ISL.onLand(x,y,300)){wp=[x,y];wt=8;break}}}
   if(g){state.camYaw=Math.atan2(g.y-P.y,g.x-P.x);TP.pitch=.12;TP.lastLook=state.now;P.aimQ={x:g.x,y:g.y,z:g.sh?20:bodyZ(g)[0]};P.aimQT=state.now}
   mouse.down=!!g;mouse.on=true;const rel=wrap(Math.atan2(wp[1]-P.y,wp[0]-P.x)-state.camYaw),f=Math.cos(rel),r=Math.sin(rel);keys.KeyW=f>.38;keys.KeyS=f<-.38;keys.KeyD=r>.38;keys.KeyA=r<-.38},50)},
 rec(on=true){window.__rec={};const T=()=>performance.timeOrigin+performance.now();const f=()=>{if(!window.__recOn)return;for(const t of state.tanks)if(!t.dead&&t.nid!=null)(__rec[t.nid]??=[]).push([T(),t.x,t.y,t.ang]);requestAnimationFrame(f)};window.__recOn=on;if(on)f()},
 cost(n=400){const t0=performance.now();let b;const e=net.evs.slice();for(let i=0;i<n;i++)b=buildPacket(3000);const t1=performance.now();net.evs=e;return[+((t1-t0)/n).toFixed(3),b.length]},
 god(v){dev.god=v},put(x,y){const P=state.P;P.x=x;P.y=y;P.vx=P.vy=0},noshield(){state.P.shieldT=0},
 shootAt(nid){const o=state.tanks.find(t=>t.nid===nid&&!t.dead);if(!o)return null;const P=state.P;P.aimQ={x:o.x,y:o.y,z:bodyZ(o)[0]};P.aimQT=state.now;P.aimP=null;for(let i=0;i<CL[P.cls].g.length;i++)netShoot(P,i,Math.atan2(o.y-P.y,o.x-P.x));return state.bullets.filter(b=>b.own===P).length},
 hurt(nid,a){const o=state.tanks.find(t=>t.nid===nid&&!t.dead);if(!o)return null;damage(o,a,state.P);return o.hp},
 lvl(l){setLevel(l)},cls(c){setClass(state.P,c)},ev(){return{evs:net.evs.length,gone:net.gone.size,later:net.later.length}},CL,CYCLE};
// looks: every body, barrel and hat against the rules in skins.ts
window.__looks=()=>{const bad=[],box=o=>{const v=new o.position.constructor(),r={x0:9,x1:-9,y1:-9,z:0,flat:0};o.updateMatrixWorld(true);o.traverse(q=>{if(!q.isMesh)return;const p=q.geometry.attributes.position;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(q.matrixWorld);if(!(v.x*0===0&&v.y*0===0&&v.z*0===0))bad.push('NaN');r.x0=Math.min(r.x0,v.x);r.x1=Math.max(r.x1,v.x);r.y1=Math.max(r.y1,v.y);r.z=Math.max(r.z,Math.abs(v.z));r.flat=Math.max(r.flat,Math.hypot(v.x,v.z))}});return r};
 const mk=(cls,l)=>buildTank0({cls,look:l,col:l&&l.c||'#6f8a34',bot:!l},true),base=mk('basic',null),b0=box(base.hull),out={hull:[],hat:[]};
 for(let b=0;b<BODIES.length;b++){const m=mk('basic',cleanLook({b})),h=box(m.hull);out.hull.push([BODIES[b],+h.x0.toFixed(2),+h.x1.toFixed(2),+h.z.toFixed(2)]);if(h.z>1.01||h.x1>1.2||h.x0<-1.2)bad.push('body '+BODIES[b]+' '+JSON.stringify(h))}
 for(let h=1;h<HATS.length;h++){const m=mk('basic',cleanLook({h})),q=box(m.hat.g);out.hat.push([HATS[h],+q.y1.toFixed(2),+q.flat.toFixed(2)]);if(q.flat>1.05||q.y1>2.15)bad.push('hat '+HATS[h]+' '+JSON.stringify(q))}
 let n=0,worst=0;const tip=m=>m.tur.children.filter(o=>o.isGroup&&(!m.hat||o!==m.hat.g)).map(o=>{const ry=o.rotation.y;o.removeFromParent();o.rotation.y=0;const r=box(o).x1;o.rotation.y=ry;return r});
 for(const c in CL){const t0=tip(mk(c,null));for(let g=0;g<BARRELS.length;g++){const t=tip(mk(c,cleanLook({g})));n++;t.forEach((x,i)=>{const d=Math.abs(x-t0[i]);worst=Math.max(worst,d);if(d>.06)bad.push('barrel '+BARRELS[g]+' on '+c+' off by '+d.toFixed(3))})}}
 return{bad:bad.slice(0,20),nbad:bad.length,combos:n,worst:+worst.toFixed(3),...out}};
// the same shot at the same tank with and without a look
window.__hitSame=()=>{const P=state.P,R=[];for(const l of[null,...HATS.map((_,h)=>({b:h%7,g:h%8,h,c:'',t:'',m:'',a:''}))]){const o=state.tanks.find(t=>t.bot);o.look=l;R.push(JSON.stringify([rad(o),bodyZ(o),o.x,o.y]))}return new Set(R).size};
window.__boss=()=>{const t=state.tanks.find(t=>t.boss&&!t.dead);return t&&[t.nid,t.name,+rad(t).toFixed(1),Math.round(maxHp(t)),t.lvl,t.col]};
window.__w={posts,SIGHTS,HP,POST,begin:stage,happen,postAt,guardsWanted,NBOT,NSHAPE,WORLD,crownBoss,TP};
window.__log=()=>LOG.ev;

// a sheet of models: scenery kinds in a grid
window.__gal=(names,cols,W,H,sz=2.6)=>{const sc=new Scene();sc.background=new Color('#9fb0a0');const R=new WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(W,H,false);const sun=new DirectionalLight('#fff4e0',2.6);sun.position.set(-4,7,5);sc.add(sun,new HemisphereLight('#dfe8f0','#6a6a50',1.6));const rows=Math.ceil(names.length/cols);names.forEach((n,i)=>{const o=SA.build(n,{});o.position.set((i%cols-(cols-1)/2)*sz,0,(Math.floor(i/cols)-(rows-1)/2)*sz*1.25);o.rotation.y=.5;sc.add(o)});const g=new Mesh(new PlaneGeometry(200,200).rotateX(-Math.PI/2),new MeshLambertMaterial({color:'#8f9a78'}));g.position.y=-.02;sc.add(g);const c=new PerspectiveCamera(24,W/H,.1,200),d=Math.max(cols*sz,rows*sz*2)*1.5;c.position.set(0,d*.55,d);c.lookAt(0,.7,0);R.render(sc,c);return R.domElement.toDataURL('image/jpeg',.9)};
