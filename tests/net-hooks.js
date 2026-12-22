// multiplayer test hooks
window.__ev=(s,...A)=>eval(s);
window.__mp={net,lobby,state,standings,mapPrint,others,humans,
 quiet(){renderer.render=()=>{};},
 snap(){const near=(o)=>[Math.round(o.x),Math.round(o.y)];return{on:net.on,host:net.host,idx:net.idx,gen:net.gen,mode:net.mode,phase:lobby.phase,note:lobby.note,code:net.code,players:others().map(p=>({i:p.idx,n:p.name,d:p.dead,tank:!!p.tank&&!p.tank.dead,delay:Math.round(p.delay),k:p.kills,de:p.deaths,xp:p.xp})),
  me:state.P&&{x:Math.round(state.P.x),y:Math.round(state.P.y),hp:+state.P.hp.toFixed(1),dead:state.P.dead,lvl:state.P.lvl,xp:Math.round(state.P.xp),sh:+((state.P.shieldT||0)-state.now).toFixed(1)},
  bots:state.tanks.filter(t=>t.bot&&!t.dead).length,guards:state.sold.filter(q=>!q.dead).length,crates:state.shapes.filter(s=>!s.dead).length,evs:net.evs.length,k:net.kills,d:net.deaths,map:mapPrint()}},
 world(){const b={},c={},g={},h={};for(const t of state.tanks)if(!t.dead){if(t.bot)b[t.nid]=[Math.round(t.x),Math.round(t.y),t.lvl,t.cls,+(t.hp/maxHp(t)).toFixed(2),t.name,t.col];else h[t.nid]=[Math.round(t.x),Math.round(t.y),t.lvl,t.cls,+(t.hp/maxHp(t)).toFixed(2),t.name]}for(const s of state.shapes)if(!s.dead)c[s.nid]=[Math.round(s.x),Math.round(s.y),s.k,s.bio];for(const q of state.sold)if(!q.dead)g[q.nid]=[Math.round(q.x),Math.round(q.y),+(q.hp/50).toFixed(2)];return{b,c,g,h,clock:state.clock%CYCLE}},
 spot(far=900){for(let i=0;i<40000;i++){const x=1500+Math.random()*(WORLD-3000),y=1500+Math.random()*(WORLD-3000);if(Math.hypot(x-WORLD/2,y-WORLD/2)<2300)continue;let ok=true;for(let q=0;q<16&&ok;q++)for(const r of[0,150,300,450]){const X=x+Math.cos(q/16*6.28)*r,Y=y+Math.sin(q/16*6.28)*r;if(!state.ISL.onLand(X,Y,60)||inRock(X,Y,60)||ravRaw(X,Y,60)){ok=false;break}}if(ok&&!state.tanks.some(t=>t.bot&&Math.hypot(t.x-x,t.y-y)<far))return[x,y]}return null},
 god(v){dev.god=v},put(x,y){const P=state.P;P.x=x;P.y=y;P.vx=P.vy=0},noshield(){state.P.shieldT=0},
 shootAt(nid){const o=state.tanks.find(t=>t.nid===nid&&!t.dead);if(!o)return null;const P=state.P;P.aimQ={x:o.x,y:o.y,z:bodyZ(o)[0]};P.aimQT=state.now;P.aimP=null;for(let i=0;i<CL[P.cls].g.length;i++)netShoot(P,i,Math.atan2(o.y-P.y,o.x-P.x));return state.bullets.filter(b=>b.own===P).length},
 hurt(nid,a){const o=state.tanks.find(t=>t.nid===nid&&!t.dead);if(!o)return null;damage(o,a,state.P);return o.hp},
 lvl(l){setLevel(l)},cls(c){setClass(state.P,c)},ev(){return{evs:net.evs.length,gone:net.gone.size,later:net.later.length}},CL,CYCLE};
