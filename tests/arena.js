// bot tournaments for balancing upgrades: many bots of one level, each with a different favourite upgrade, fight and farm on the real island.
window.__EVEN=EVEN;
window.__arena=(o)=>{
 dev.noBots=true;dev.freeze=false;dev.god=true;P.dead=true;P.shieldT=0;window.__allHuman=o.human!==false;
 for(const k in (o.set||{}))set[k]=o.set[k];Object.assign(EVEN,o.even||{});
 const G=o.builds.length,R=o.builds.map(()=>({k:0,d:0,dg:0,xp:0,time:0,dealt:0,taken:0,shots:0}));
 if(!window.__arA){window.__arA=1;const a0=addXp;addXp=(t,x)=>{if(t.__g>=0)window.__arR[t.__g].xp+=x;else if(t.__g==null)a0(t,x)};const k0=onTankKill;onTankKill=(t,s)=>{const R=window.__arR;if(s&&s.__g!=null&&s!==t){if(t.__g>=0)R[t.__g].d++;if(s.__g>=0)R[s.__g].k++}else if(t.__g>=0)R[t.__g].dg++};const r0=roleMove;roleMove=(t,tg,d,ux,uy,dt)=>t.__g>=0&&window.__smart&&!tg.sh?window.__drive(t,tg,d,ux,uy,dt):r0(t,tg,d,ux,uy,dt)}
 window.__arR=R;
 const cl=o.cls||['basic'];let ci=0;
 window.__smart=o.smart!==false;const mb=()=>{const t=mkTank(true,1,'bot');t.lvl=o.lvl;t.pts=0;t.__g=-1;t.st=[0,0,0,0,0,0,0,0,0];for(let n=o.pts??Math.min(90,o.lvl-1);n>0;n--){let i=Math.floor(Math.random()*9);while(t.st[i]>=10)i=(i+1)%9;t.st[i]++}setClass(t,cl[Math.floor(Math.random()*cl.length)]);t.hp=maxHp(t);t.shieldT=now+1;return t};
 const mk=g=>{if(g<0)return mb();const t=mkTank(true,1,'g'+g);t.lvl=o.lvl;t.pts=0;t.st=o.builds[g].slice();t.__g=g;t.__c=(t.__cn=(R[g].cn=(R[g].cn??-1)+1))%cl.length;setClass(t,cl[t.__c]);t.path=[cl[t.__c]];t.hp=maxHp(t);t.shieldT=now+1;return t};
 tanks.length=0;bullets.length=0;for(let i=0;i<(o.per||6);i++)for(let g=0;g<G;g++)tanks.push(mk(g));
 for(let i=0;i<(o.bots??0);i++)tanks.push(mb());
 const dt=1/60,N=Math.round(o.secs*60),live=tanks.slice();
 for(let i=0;i<N;i++){update(dt);
  for(let j=0;j<live.length;j++){const t=live[j];if(t.dead||!tanks.includes(t)){const n=mk(t.__g);live[j]=n;tanks.push(n)}else if(t.__g>=0)R[t.__g].time+=dt}}
 return{R,n:tanks.length,sh:shapes.length};
};
window.__cls=()=>Object.values(CL).map(c=>[c.id,c.n,c.t,gunStyle(c.id),c.g[0].trap?"trap":c.g[0].orbit?"orbit":c.g[0].boom?"boom":"",c.g[0].home||0,c.g[0].pierce]);

// a stand-in for a person: strafes unevenly, uses extra range to stay out of reach, runs when badly hurt and comes back healed
window.__drive=(t,tg,d,ux,uy,dt)=>{const a=t.ai,hf=t.hp/maxHp(t),R=a.range,E=(tg.ai&&tg.ai.range)||650;
 if(!a.rn&&hf<.35)a.rn=now+14;if(a.rn&&(hf>.7||now>a.rn))a.rn=0;
 if((a.sT=(a.sT||0)-dt)<=0){a.sT=.8+Math.random()*1.5;a.str=-a.str}
 if(a.rn)return[-ux-uy*a.str*.35,-uy+ux*a.str*.35];
 const kite=E<650&&R*.9>E*1.06,want=kite?Math.min(R*.9,E*1.12):Math.min(R*.62,420),k=d>want+40?.9:d<want-60?-.75:0;
 return[ux*k-uy*a.str*.85,uy*k+ux*a.str*.85]};
