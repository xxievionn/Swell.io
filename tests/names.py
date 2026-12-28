# Hidden names and the looks of bots, in a lobby: P0 and P1 in a party, P2 on their own. Needs /tmp/net.html
# (node tools/testbuild.mjs tests/net-hooks.js /tmp/net.html) and node tests/peerserver.mjs. python3 tests/names.py
import os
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
    def page(n):
        g=b.new_context(viewport={'width':640,'height':400}).new_page();g.set_default_timeout(60000);g.on('pageerror',lambda e:bad.append(f'P{n} '+(str(e)+str(e.stack))[:500]));g.add_init_script(INIT);g.goto('file:///tmp/net.html');g.wait_for_function("document.body.classList.contains('ready')");g.evaluate("__mp.quiet()");g.evaluate("n=>document.querySelector('#name').value='Pilot'+n",n);G.append(g);return g
    A=page(0);ev(A,"createLobby('Pilot0','ffa',false);0");A.wait_for_function("__mp.net.on&&!!__mp.state.P");code=A.evaluate("__mp.snap().code")
    for n in (1,2):page(n).evaluate("c=>{document.querySelector('#mpCode').value=c;document.querySelector('#mpJoin').click()}",code)
    for g in G:g.wait_for_function("__mp.net.on&&!!__mp.state.P")
    A.wait_for_timeout(2000);ev(A,"joinParty(1);0");ev(G[1],"joinParty(1);0");A.wait_for_timeout(1000)
    ev(A,"if(RO.warm)startLobby();0")
    for g in G:g.wait_for_function("__ev('!RO.warm&&!!state.P&&!state.P.dead')")
    # everybody in one place, so that they are drawn
    s=ev(A,"[state.P.x,state.P.y]")
    # (still for a moment, and nobody shoots: the bots are only looked at)
    for i,g in enumerate(G):ev(g,"dev.god=true;state.P.x=%f;state.P.y=%f;0"%(s[0]+i*150,s[1]+i*60))
    A.wait_for_timeout(9000)
    people="Object.fromEntries(state.tanks.filter(t=>t.pl).map(t=>[t.name,[called(t),TM.get(t.id)?.name?.userData.txt??'']]))"
    a,c=ev(A,people),ev(G[2],people);print('  ',a,c)
    ok('your party has names','Pilot1' in a and a['Pilot1'][0]=='Pilot1' and 'Pilot1' in a['Pilot1'][1])
    ok('the others have none',set(c)=={'Pilot0','Pilot1'} and all('Pilot' not in x for v in c.values() for x in v) and 'Pilot' not in ''.join(a['Pilot2']))
    drawn="[...TM].map(([id,m])=>[state.tanks.find(t=>t.id===id),m]).filter(([t,m])=>t?.sk&&m.name).map(([t,m])=>[t.name,m.name.userData.txt])"
    ok('no bot shows its name',all(n not in x for n,x in ev(A,drawn)))
    txt="[...document.querySelectorAll('#board,#kf,#plist')].map(e=>e.textContent).join(' ')"
    t=[ev(g,txt) for g in G];print('  ',t[2][:300]);ok('nor do the lists',all('Pilot0' not in q and 'Pilot1' not in q for q in t[2:]) and 'Pilot2' not in t[0] and 'Pilot1' in t[0])
    looks="Object.fromEntries(state.tanks.filter(t=>t.bot&&!t.dead&&t.sk).map(t=>[t.nid,t.col+JSON.stringify(t.look)]))"
    x,y=ev(A,looks),ev(G[2],looks);same=[k for k in x if k in y];print('  ',len(x),len(y),len(same),len(set(x.values())))
    ok('every bot has its own look, the same on both screens',len(same)>20 and sum(x[k]!=y[k] for k in same)<=2 and len(set(x.values()))>=len(x)-1)
    # one of them in a bush: you see it there (docs/bushes.md), but not who it is
    ev(A,"(()=>{const P=state.P,o=state.obs.filter(o=>!o.rock).sort((a,b)=>hyp(a.x-P.x,a.y-P.y)-hyp(b.x-P.x,b.y-P.y))[0];P.x=o.x-260;P.y=o.y;state.camYaw=0;const t=state.tanks.find(t=>t.sk&&!t.dead);window.__t=t;window.__k=setInterval(()=>{t.x=o.x;t.y=o.y;t.vx=t.vy=0;t.hp=maxHp(t)*.6;t.fire=false;P.x=o.x-260;P.y=o.y;P.hp=maxHp(P)},5)})()")
    A.wait_for_timeout(2500)
    v=ev(A,"(()=>{clearInterval(__k);const t=__t,m=TM.get(t.id);return [!!t.bush,m?.name?.visible,m?.name?.userData.txt,t.name]})()");print('  ',v)
    ok('nor in a bush',v[0] and v[2] and v[3] not in v[2] and v[2].startswith('Lv '))
    b.close()
    print('all fine' if not bad else bad)
