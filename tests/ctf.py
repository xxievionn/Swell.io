# Capture the Flag in a lobby: a guest takes a flag, everybody sees it, it stays where the carrier was destroyed, its team brings it back,
# points, level 1 after a defeat and no prestige, coming late, the host leaves while somebody has a flag, the end and the next match.
# Needs /tmp/net.html (node tools/testbuild.mjs tests/net-hooks.js /tmp/net.html) and node tests/peerserver.mjs. Run it alone. python3 tests/ctf.py
import os,time
from playwright.sync_api import sync_playwright
CH=os.environ.get('CHROME','/usr/bin/google-chrome')
INIT="window.__online=true;window.__peerOpts={host:'127.0.0.1',port:9123,path:'/p',config:{iceServers:[]}};"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CH,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    bad=[];G=[]
    def ok(what,v):
        print('ok  ' if v else 'BAD ',what,flush=True)
        if not v:bad.append(what)
    ev=lambda g,s:g.evaluate("s=>__ev(s)",s)
    wait=lambda g,s:g.wait_for_function("s=>__ev(s)",arg=s)
    def page(n):
        g=b.new_context(viewport={'width':1280,'height':720} if n<1 else {'width':320,'height':200}).new_page();g.set_default_timeout(40000);g.on('pageerror',lambda e:bad.append(f'P{n} '+(str(e)+str(e.stack))[:500]));g.add_init_script(INIT);g.goto('file:///tmp/net.html');g.wait_for_function("document.body.classList.contains('ready')");g.evaluate("__mp.quiet()");g.evaluate("n=>document.querySelector('#name').value='P'+n",n);G.append(g);return g
    def join(g,c):g.evaluate("c=>{document.querySelector('#mpCode').value=c;document.querySelector('#mpJoin').click()}",c)
    A=page(0);ev(A,"createLobby('P0','ctf',false);0");A.wait_for_function("__mp.net.on&&!!__mp.state.P");code=A.evaluate("__mp.snap().code")
    for n in (1,2):join(page(n),code)
    for g in G:g.wait_for_function("__mp.net.on&&!!__mp.state.P")
    A,B,C=G;A.wait_for_timeout(2000)
    for i,g in enumerate(G):ev(g,"joinSide(%d);0"%(i+1))
    A.wait_for_timeout(1500);ok('everybody in the team they asked for',{ev(g,"net.side.slice(0,3).join('')") for g in G}=={'123'})
    ev(A,"lobbyPage();0");A.wait_for_timeout(500);A.screenshot(path='/tmp/ctf-lobby.png',timeout=90000)
    ev(A,"startLobby();0")
    for g in G:wait(g,'CTF.on&&!!state.P&&!state.P.dead')
    A.wait_for_timeout(2500)
    F="CTF.flags.map(f=>[f.team,f.st,f.by&&f.by.name||'',Math.round(f.x/20),Math.round(f.y/20)].join()).join(' ')"
    flags=lambda g:ev(g,F)
    ok('the same stands for all, one per team',len({flags(g) for g in G})==1 and ev(A,"CTF.flags.length===4&&CTF.flags.every(f=>!sideAt(f.hx,f.hy))"))
    # (the bots stay out of it, so that only the three of them touch flags)
    ev(A,"dev.freeze=true;for(const t of state.tanks)if(t.bot){const [x,y]=homeOf(t.team);t.x=x;t.y=y}0")
    to="(()=>{const P=state.P,f=CTF.flags[%d];P.x=f.%s+%d;P.y=f.%s;P.z=null;P.vx=P.vy=0;P.shieldT=0;return 1})()"
    go=lambda g,i,home=False,d=0:ev(g,to%(i,'hx' if home else 'x',d,'hy' if home else 'y'))
    # B (blue) takes the red flag
    go(B,0)
    for g in G:wait(g,"CTF.flags[0].st===1&&CTF.flags[0].by&&CTF.flags[0].by.name==='P1'")
    ok('a guest takes a flag, everybody sees who has it',True)
    go(C,3);wait(C,"CTF.flags[3].st===1&&CTF.flags[3].by===state.P");go(C,1);C.wait_for_timeout(700);ok('only one flag at a time',ev(A,"CTF.flags[1].st")==0)
    # B drives off and is destroyed by C: the flag stays there
    spot="(()=>{const P=state.P,f=CTF.flags[0],a=WAR.at[1]+Math.PI;for(let r=1750;r<5000;r+=50){const x=f.hx+Math.cos(a)*r,y=f.hy+Math.sin(a)*r;if(clearSpot(x,y,150)){P.x=x;P.y=y;P.z=null;P.shieldT=0;return [x,y]}}})()"
    x,y=ev(B,spot);ev(B,"setLevel(12);dev.god=false;0");B.wait_for_timeout(900)
    ev(C,"(()=>{const o=state.tanks.find(t=>t.pl&&t.name==='P1');state.P.x=o.x+400;state.P.y=o.y;state.P.shieldT=0;damage(o,1e7,state.P)})()");t0=time.time()
    B.wait_for_function("__mp.state.P.dead")
    for g in G:wait(g,"CTF.flags[0].st===2")
    d=ev(A,"Math.hypot(CTF.flags[0].x-%f,CTF.flags[0].y-%f)"%(x,y));ok('it lies where the carrier was destroyed (%.0f away)'%d,d<220)
    pos=flags(A)
    B.wait_for_function("!__mp.state.P.dead");ok('back after %.0f s at level 1, nothing kept'%(time.time()-t0),ev(B,"state.P.lvl===1&&state.P.pts===0&&state.P.st.every(n=>!n)"))
    ok('it is still there',flags(A).split(' ')[0]==pos.split(' ')[0])
    ok('no prestige here',ev(B,"(setLevel(60),canPrestige())")==False)
    # A (red) touches it: back on its stand
    go(A,0)
    for g in G:wait(g,"CTF.flags[0].st===0")
    ok('its own team brings it back with a touch, no point for that',ev(C,"CTF.pts.join()")=='0,0,0,0,0')
    # C still has the yellow one, and brings it home
    go(C,2,True)
    for g in G:wait(g,"CTF.pts[3]===1&&CTF.flags[3].st===0")
    C.wait_for_timeout(400);ok('a point for green, everybody knows',ev(C,"tally.flags")==1)
    # another team takes a flag that was dropped. (A is out of the way, or it would touch its own flag)
    ev(A,"(()=>{const [x,y]=homeOf(1);state.P.x=x;state.P.y=y;state.P.z=null})()");A.wait_for_timeout(300)
    go(B,0);wait(A,"CTF.flags[0].st===1");B.wait_for_timeout(300);ev(B,spot);B.wait_for_timeout(700);ev(B,"kill(state.P,null);0");wait(C,"CTF.flags[0].st===2");ev(C,"dev.god=true;0");go(C,0) # (red soldiers and tanks shoot at whoever stands there)
    for g in G:wait(g,"CTF.flags[0].st===1&&CTF.flags[0].by.name==='P2'")
    ok('another team picks it up where it lies',True)
    A.screenshot(path='/tmp/ctf-hud.png',timeout=90000)
    # somebody comes late
    D=page(3);join(D,code);wait(D,"CTF.on&&!!state.P&&!state.P.dead");D.wait_for_timeout(2500);ok('late: same flags and points',flags(D)==flags(C) and ev(D,"CTF.pts.join()")=='0,0,0,1,0')
    # the host leaves
    A.close();G.remove(A);H=None;t=time.time()
    while time.time()-t<40 and not H:H=next((g for g in G if g.evaluate("__mp.net.host")),None);B.wait_for_timeout(300)
    H.wait_for_timeout(2000);ok('the host left: C still has the flag',ev(H,"CTF.flags[0].st===1&&CTF.flags[0].by.name==='P2'&&CTF.pts[3]===1"))
    ev(H,"dev.freeze=true;CTF.pts[3]=CTF.goal-1;0");go(C,2,True)
    for g in G:wait(g,"WAR.over&&WAR.win===3")
    ok('the last point ends it for everybody',True)
    at=ev(H,"WAR.at.join()")
    for g in G:wait(g,"!$('over').hidden||RO.warm")
    print('  ',ev(B,"[$('overScore').textContent,$('overMsg').textContent,$('oSum').textContent,$('again').textContent].join(' / ')"))
    H.wait_for_function("__ev('RO.warm')",timeout=60000);H.wait_for_timeout(1500);ev(H,"startLobby();0")
    for g in G:wait(g,"CTF.on&&!WAR.over&&!!state.P&&!state.P.dead")
    B.wait_for_timeout(1500);ok('the next match: other sides, no points',ev(B,"WAR.at.join()")!=at and ev(B,"CTF.pts.join()")=='0,0,0,0,0' and len({flags(g) for g in G})==1)
    print('BAD:' if bad else 'all fine',*bad,sep='\n  ');b.close()
