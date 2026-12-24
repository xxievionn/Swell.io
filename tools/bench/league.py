# league.py file tier fights seed : computer players duel in an open field, every gun against random others of its stage. Share of fights won
import json,sys
from playwright.sync_api import sync_playwright
J="""((T3,N,LV,SEED)=>{let sd=SEED;Math.random=()=>(sd=sd*16807%2147483647)/2147483647;const P=state.P;dev.god=true;set.rivals=false;state.shapes=[];state.sold=[];state.obs=[];dev.noBots=true;HP.next=1e9;P.shieldT=0;
 let C=null;for(let i=0;i<9000&&!C;i++){const x=Math.random()*WORLD,y=Math.random()*WORLD;if(state.ISL.onLand(x,y,1700)&&!inWall(x,y,1300)&&!inRock(x,y,1300)&&!ravRaw(x,y,1300))C=[x,y]}
 const ids=Object.keys(CL).filter(k=>CL[k].t===T3&&k!=='truck'&&k!=='gunship'),W={},F={},R={};ids.forEach(k=>{W[k]=0;F[k]=0});let draws=0,time=0;
 const old=playerInput;playerInput=()=>{P.ix=P.iy=0;P.fire=false};const S=T3===3?[4,8,5,4,4,5,6,3,8]:[2,6,4,2,3,4,4,2,6];
 const order=[];for(let r=0;r<N;r++){const a=ids.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}for(let i=0;i+1<a.length;i+=2)order.push([a[i],a[i+1]])}
 for(const pr of order){const q=pr.map((k,i)=>{const t=mkTank(true,LV,'B'+i);setClass(t,k);t.ai.rc=k;t.ai.role="hunter";t.ai.temper={n:"steady",w:3,flee:1,eng:1};t.st=S.slice();t.pts=0;t.x=C[0]+(i?330:-330);t.y=C[1]+(Math.random()-.5)*200;t.z=null;t.vx=t.vy=0;t.shieldT=0;t.hp=maxHp(t);t.col=i?"#ff0000":"#0000ff";return t});
  state.tanks=[P,...q];state.bullets.length=0;let i=0;
  for(;i<60*45;i++){state.shapes.length=0;state.sold.length=0;P.x=C[0]+1250;P.y=C[1]+1250;P.hp=maxHp(P);P.vx=P.vy=0;HP.next=1e9;state.paused=false;state.P=P;
   for(const t of q){t.shieldT=0;t.pts=0;if(t.lastHit!==undefined&&state.now-t.lastHit>3)t.lastHit=state.now-3;const dx=t.x-C[0],dy=t.y-C[1],d=Math.hypot(dx,dy);if(d>900){t.x=C[0]+dx*900/d;t.y=C[1]+dy*900/d}}
   update(1/60);if(q[0].dead||q[1].dead||q[0].hp<=0||q[1].hp<=0)break}
  const a=Math.max(0,q[0].dead?0:q[0].hp/maxHp(q[0])),b=Math.max(0,q[1].dead?0:q[1].hp/maxHp(q[1]));F[pr[0]]++;F[pr[1]]++;time+=i/60;
  const s=q[0].dead||q[1].dead?(a>b?1:a<b?0:.5):.5+Math.max(-.5,Math.min(.5,(a-b)));if(!(q[0].dead||q[1].dead))draws++;W[pr[0]]+=s;W[pr[1]]+=1-s}
 return JSON.stringify({w:Object.fromEntries(ids.map(k=>[k,[W[k]/F[k],F[k]]])),draws,n:order.length,sec:time/order.length})})"""
F=sys.argv[1];T=int(sys.argv[2]);N=int(sys.argv[3]);SD=int(sys.argv[4])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    g=b.new_page(viewport={'width':300,'height':200});g.set_default_timeout(1700000);er=[];g.on('pageerror',lambda e:er.append(str(e)[:300]));g.add_init_script("window.__ur=5;const q=requestAnimationFrame;window.requestAnimationFrame=f=>window.__stop?0:q(f)");g.goto('file://'+F);g.wait_for_timeout(3000);g.click('#play');g.wait_for_timeout(800);g.evaluate("window.__stop=1")
    r=json.loads(g.evaluate("s=>__ev(s)",J+"(%d,%d,%d,%d)"%(T,N,{1:22,2:36,3:60}[T],SD)))
    print('stage',T,'fights',r['n'],'undecided',r['draws'],'seconds a fight %.1f'%r['sec'],er[:1])
    for k,v in sorted(r['w'].items(),key=lambda kv:-kv[1][0]):print('  %-10s wins %3d%% of %d'%(k,100*v[0],v[1]),flush=True)
    b.close()
