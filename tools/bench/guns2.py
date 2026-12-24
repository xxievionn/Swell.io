# how much every gun really does to a dodging tank: level 60, a plain build, an average player's aim (off by about a tank's width).
# damage per second at three distances, as % of the median gun of the same tier.  guns.py [file] [tier]
import json,sys
from playwright.sync_api import sync_playwright
J="""((IDS,ERR,NB,SEC)=>{const P=state.P,out={};dev.god=true;set.rivals=false;state.shapes=[];state.sold=[];state.obs=[];dev.noBots=true;dev.freeze=true;HP.next=1e9;P.shieldT=0;
 let C=null;for(let i=0;i<6000&&!C;i++){const x=Math.random()*WORLD,y=Math.random()*WORLD;if(state.ISL.onLand(x,y,1700)&&!inWall(x,y,1300)&&!inRock(x,y,1300)&&!ravRaw(x,y,1300))C=[x,y]}
 setLevel(60);const T=mkTank(true,60,'Dummy');T.st=T.st.map(()=>0);const old=playerInput;let ox=0,oy=0,ot=0;
 playerInput=d=>{P.ix=P.iy=0;P.x=C[0];P.y=C[1];P.vx=P.vy=0;const dx=T.x-P.x,dy=T.y-P.y,D=Math.hypot(dx,dy)||1,sv=BS*CL[P.cls].g[0].s*shotSpd(P),tt=D/sv;
  if((ot-=d)<=0){ot=.35;const g=()=>(Math.random()+Math.random()+Math.random()-1.5)/.5*ERR*Math.min(1.6,.6+D/900);ox=g();oy=g()}
  const wx=T.x+(T.vx||0)*tt*.75+ox,wy=T.y+(T.vy||0)*tt*.75+oy;P.aimQ={x:wx,y:wy,z:bodyZ(T)[0]};P.aimQT=state.now;P.aimP=Math.atan2(bodyZ(T)[0]-((P.z||0)+rad(P)*.95),D);P.ang=turnTo(P.ang,Math.atan2(wy-P.y,wx-P.x),d*7);P.fire=true};
 const X=[];for(let k=0;k<NB;k++){const q=mkTank(true,60,'By'+k);q.st=q.st.map(()=>0);X.push(q)}
 for(const id of IDS){if(!CL[id]){out[id]=[0,0];continue}setClass(P,id);P.st=[5,8,8,5,5,5,8,5,5];const r=[];
  for(const D of [300,600]){state.tanks=[P,T,...X];state.bullets.length=0;let dir=1,dt0=1,y=0,sum=0;T.dead=false;
   for(let i=0;i<60*SEC;i++){state.shapes.length=0;state.sold.length=0;if((dt0-=1/60)<=0){dir*=-1;dt0=.8+Math.random()*1.1}if(Math.abs(y)>420)dir=-Math.sign(y);y+=dir*250/60;T.x=C[0]+D;T.y=C[1]+y;T.vx=0;T.vy=dir*250;T.hp=maxHp(T);T.stuckT=0;X.forEach((q,k)=>{const a=k*2.1+i/400,R=150+60*Math.sin(i/170+k*1.7);q.x=T.x+Math.cos(a)*R;q.y=T.y+Math.sin(a)*R;q.vx=q.vy=0;q.hp=maxHp(q);q.dead=false;q.stuckT=0});HP.next=1e9;state.paused=false;state.P=P;P.hp=maxHp(P);update(1/60);sum+=Math.max(0,maxHp(T)-T.hp);for(const q of X)sum+=Math.max(0,maxHp(q)-q.hp)}
   r.push(sum/SEC)}
  out[id]=r}
 playerInput=old;return JSON.stringify(out)})"""
# guns2.py file ids,ids bystanders seconds [ids for the median]
F=sys.argv[1];ids=sys.argv[2].split(',');nb=int(sys.argv[3]);sec=int(sys.argv[4])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    g=b.new_page(viewport={'width':300,'height':200});g.set_default_timeout(560000);er=[];g.on('pageerror',lambda e:er.append(str(e)[:300]));g.add_init_script("window.__ur=5;const q=requestAnimationFrame;window.requestAnimationFrame=f=>window.__stop?0:q(f)");g.goto('file://'+F);g.wait_for_timeout(3000);g.click('#play');g.wait_for_timeout(800);g.evaluate("window.__stop=1")
    if ids[0].startswith('t'):
        if ids[0] in('t1','t2','t3'):ids=json.loads(g.evaluate("s=>__ev(s)","JSON.stringify(Object.keys(CL).filter(k=>CL[k].t===%s&&k!=='truck'&&k!=='gunship'))"%ids[0][1]))[(int(sys.argv[5]) if len(sys.argv)>5 else 0)::(int(sys.argv[6]) if len(sys.argv)>6 else 1)]
    r=json.loads(g.evaluate("s=>__ev(s)",J+"(%s,55,%d,%d)"%(json.dumps(ids),nb,sec)));m=[sorted(v[i] for v in r.values())[len(r)//2] or 1 for i in range(2)]
    print('median at 30 and 60 m',[round(x,1) for x in m],'bystanders',nb,er[:1])
    for k,v in sorted(r.items(),key=lambda kv:-sum(x/y for x,y in zip(kv[1],m))):print('  %-10s'%k,[round(x,1) for x in v],['%d%%'%round(100*x/y) for x,y in zip(v,m)],flush=True)
    b.close()
