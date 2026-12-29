# The events of the lands in a lobby: the host starts each of the fifteen, a guest does what there is to do and is paid for it, and both see the same.
# Then the host leaves in the middle of one. Needs /tmp/net.html (node tools/testbuild.mjs tests/net-hooks.js /tmp/net.html) and node tests/peerserver.mjs
import sys
from playwright.sync_api import sync_playwright
INIT="window.__peerOpts={host:'127.0.0.1',port:9123,path:'/p',config:{iceServers:[]}};"
KINDS=['ice','snowball','plow','caps','cell','plant','crabs','mines','hunt','rally','mowers','range','digger','devils','mirage']
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    bad=[]
    def ok(w,v,more=''):
        print('ok  ' if v else 'BAD ',w,more,flush=True)
        if not v:bad.append(w)
    P=[]
    for n in 'AB':
        g=b.new_context(viewport={'width':320,'height':200}).new_page();g.set_default_timeout(60000);g.on('pageerror',lambda e,n=n:bad.append(n+' '+str(e)[:300]));g.add_init_script(INIT);g.goto('file:///tmp/net.html');g.wait_for_function("document.body.classList.contains('ready')");g.evaluate("__mp.quiet()");P.append(g)
    A,B=P;ev=lambda g,s:g.evaluate("s=>JSON.parse(JSON.stringify(__ev(s)??null))",s)
    A.evaluate("()=>{void __ev('createLobby')('Anna','ffa',false)}");A.wait_for_function("__mp.net.on&&!!__mp.state.P")
    B.evaluate("c=>{void __ev('joinLobby')('Ben',c)}",ev(A,"net.code"));B.wait_for_function("__mp.net.on&&!!__mp.state.P")
    if ev(A,"RO.warm"):ev(A,"startLobby()")
    B.wait_for_timeout(2500)
    for g in P:ev(g,"setLevel(20),dev.god=true,HP.next=1e9,1")
    # the guest goes to the land, the host starts the event next to it
    LAND="""(()=>{const k='%s',L=LANDS[k].bio;for(let i=0;i<4000;i++){const a=Math.random()*6.283,d=L==='beach'?31000+Math.random()*3500:Math.random()*(L==='desert'?8000:33000),x=WORLD/2+Math.cos(a)*d,y=WORLD/2+Math.sin(a)*d;if(state.ISL.biomeAt(x,y)!==L||!clearSpot(x,y,150)||inBase(x,y)||townAt(x,y,900)||(L==='beach'&&state.ISL.inland(x,y)>900))continue;goTo_(x,y);return[x,y]}})()"""
    for g in P:ev(g,"window.goTo_=(x,y)=>{const P=state.P;P.x=x;P.y=y;P.z=topZ(x,y);P.vx=P.vy=P.vz=0;P.air=false},1")
    # what the guest does, five times a second
    DO={'cell':"e.who===NO_ONE?goTo_(e.x,e.y):goTo_(...e.pts[0])",'hunt':"goTo_(...e.pts[0])",'rally':"goTo_(...gateFor(e))",'devils':"goTo_(...devilAt(e,(goW_.n++)%6))",'mirage':"goTo_(...e.pts[realOne(e)])",'plow':"goTo_(e.x+150,e.y+90)",
        'caps':"s&&goTo_(s.x,s.y)",'mines':"s&&(goTo_(s.x+420,s.y),damage(s,40,state.P))",'range':"s&&(goTo_(s.x+700,s.y),damage(s,40,state.P))",'digger':"s&&(goTo_(s.x+180,s.y),damage(s,200,state.P))",'plant':"s&&(goTo_(s.x+180,s.y),damage(s,200,state.P))",'snowball':"s&&(goTo_(s.x+240,s.y),damage(s,90,state.P))"}
    def act(k,secs):
        ev(B,"(()=>{clearInterval(window.goW_?.t);window.goW_={n:0};goW_.t=setInterval(()=>{const e=HP.now;if(!e||e.k!=='%s')return;const s=state.shapes.filter(q=>!q.dead&&q.sp===LANDS[e.k].sp).sort((a,b)=>hyp(a.x-state.P.x,a.y-state.P.y)-hyp(b.x-state.P.x,b.y-state.P.y))[0];%s},200);return 1})()"%(k,DO.get(k,"s&&(goTo_(s.x+250,s.y),damage(s,90,state.P))")))
        B.wait_for_timeout(secs*1000)
        ev(B,"clearInterval(goW_.t),1")
    see="(()=>{const e=HP.now;return e&&[e.k,Math.round(e.x),Math.round(e.y),(e.pts||[]).map(q=>q.map(Math.round)),state.shapes.filter(s=>!s.dead&&s.sp===LANDS[e.k]?.sp).length,e.lvl,document.querySelector('#evtN').textContent]})()"
    only=sys.argv[1].split(',') if len(sys.argv)>1 else KINDS+['leave']
    for k in only:
        if k=='leave':continue
        done=0
        for _ in range(6):
            at=ev(B,LAND%k);ev(A,"goTo_(%f,%f),1"%(at[0]+300,at[1]));B.wait_for_timeout(700)
            done=ev(A,"(()=>{HP.now=null;HP.loot=[];HP.next=1e9;for(const s of state.shapes)if(s.sp>3)s.dead=true;for(let i=0;i<8;i++)if(stage('%s'))return 1;return 0})()"%k)
            if done:break
        if not done:ok(k+': there is room for it',False);continue
        B.wait_for_timeout(1300)
        a,c=ev(A,see),ev(B,see)
        near=lambda u,v,r:abs(u-v)<=r
        same=bool(a and c and a[0]==c[0]==k and near(a[1],c[1],90) and near(a[2],c[2],90) and len(a[3])==len(c[3]) and all(near(x[0],y[0],3) and near(x[1],y[1],3) for x,y in zip(a[3],c[3])) and a[4]==c[4] and a[5]==c[5] and a[6]==c[6])
        x0=ev(B,"state.P.xp");y0=ev(A,"state.P.xp")
        ev(A,"goTo_(state.P.x+3000,state.P.y+3000),1") if k in('plow','devils') else 0
        act(k,{'digger':9,'plant':12,'rally':6,'range':9,'plow':5}.get(k,5))
        got=ev(B,"state.P.xp")-x0;over=ev(A,"!HP.now")
        ok(k+': both see the same, the guest is paid',same and got>40,'%d XP%s'%(got,'' if over else ', still on')+('' if same else ' '+str(a)+' '+str(c)))
    if 'leave' in only:
        # the host leaves in the middle of it
        at=ev(B,LAND%'mowers');ev(A,"goTo_(%f,%f),1"%(at[0]+300,at[1]));B.wait_for_timeout(700)
        ev(A,"(()=>{HP.now=null;HP.loot=[];for(let i=0;i<20;i++)if(stage('mowers'))return 1;return 0})()");B.wait_for_timeout(1500);A.close();B.wait_for_function("__mp.net.host",timeout=60000);B.wait_for_timeout(500)
        x=ev(B,"HP.now&&[HP.now.k,HP.loot.length,Math.round(HP.now.x),Math.round(HP.now.y)]");B.wait_for_timeout(2000);y=ev(B,"HP.now&&[HP.now.k,HP.loot.length,Math.round(HP.now.x),Math.round(HP.now.y)]")
        ok('the host left: they drive on',bool(x and y and x[0]=='mowers' and x[1]>=6 and x[2:]!=y[2:]),str(x)+str(y))
    print('BAD: '+str(bad) if bad else 'all fine');b.close()
