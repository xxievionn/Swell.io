# N players in one lobby: seats, parties, a match, what it costs the host, party damage, and how a match ends
import json,sys,time
from playwright.sync_api import sync_playwright
N=int(sys.argv[1]) if len(sys.argv)>1 else 16
INIT="""window.__online=true;window.__peerOpts={host:'127.0.0.1',port:9123,path:'/p',config:{iceServers:[]}};"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    er=[];G=[]
    def page(n):
        big=n<2
        g=b.new_context(viewport={'width':1366,'height':768} if big else {'width':320,'height':200}).new_page();g.set_default_timeout(120000);g.on('pageerror',lambda e:er.append(f'P{n}: '+(str(e)+str(e.stack))[:400]));g.add_init_script(INIT);g.goto('file:///tmp/net.html');g.evaluate("__mp.quiet()");g.evaluate("n=>document.querySelector('#name').value='P'+n",n);G.append(g);return g
    ev=lambda g,s:g.evaluate("s=>__ev(s)",s)
    A=page(0);A.evaluate("document.querySelector('#mpNew').click()");A.wait_for_function("__mp.net.on&&__mp.snap().code");code=A.evaluate("__mp.snap().code")
    t=time.time()
    for n in range(1,N):
        g=page(n)
        g.evaluate("c=>{document.querySelector('#mpCode').value=c;document.querySelector('#mpJoin').click()}",code)
        A.wait_for_timeout(1500)  # sixteen at the same moment are too much for one machine
    for g in G:g.wait_for_function("__mp.net.on&&!!__mp.state.P")
    print('all in after %.0fs'%(time.time()-t),flush=True)
    A.wait_for_timeout(3000)
    print('seats',[g.evaluate("[__mp.net.idx,__mp.others().length,__mp.others().filter(p=>p.tank).length]") for g in G],flush=True)
    for n,g in enumerate(G):ev(g,f"joinParty({n//4+1});0");A.wait_for_timeout(120)
    A.wait_for_timeout(2500)
    print('parties',set(g.evaluate("__mp.net.party.join('')") for g in G),flush=True)
    ev(G[5],"joinParty(1);0");A.wait_for_timeout(1500);print('P5 asks for the full party 1:',A.evaluate("__mp.net.party.join('')"));ev(G[5],"joinParty(2);0");A.wait_for_timeout(1000)
    ev(A,"lobbyPage();0");A.wait_for_timeout(500);A.screenshot(path='/tmp/lob.png');ev(A,"resumeGame();0");A.wait_for_timeout(500);A.screenshot(path='/tmp/warm.png')
    print('17th:',end=' ');X=page(99);G.pop();X.evaluate("c=>{document.querySelector('#mpCode').value=c;document.querySelector('#mpJoin').click()}",code);X.wait_for_timeout(14000);print(X.inner_text('#stNote'),flush=True);X.close()
    def cost(w):
        S="(()=>{const s=net.t.sent||0;return[net.up,s,net.down,performance.now()]})()"
        a=ev(A,S);x=ev(G[-1],S);A.wait_for_timeout(8000);c=ev(A,S);y=ev(G[-1],S)
        f=lambda a,c,i:round((c[i]-a[i])/(c[3]-a[3]),1)
        print(w,'host own packets KB/s',f(a,c,0),'all it sends KB/s',f(a,c,1),'gets',f(a,c,2),'| guest sends',f(x,y,0),'gets',f(x,y,2),'packet',A.evaluate("__mp.cost(50)"),flush=True)
    cost('waiting area:')
    ev(A,"startLobby();0");A.wait_for_timeout(5000)
    # one of every party chooses where to land, the others come along
    for g in G[::4]:ev(g,"(()=>{for(let k=0;k<40;k++){const p=landingAt(WORLD*(.25+Math.random()*.5),WORLD*(.25+Math.random()*.5));if(p){chooseLanding(p[0],p[1]);return 0}}})()")
    A.wait_for_timeout(2500);A.screenshot(path='/tmp/land.png');print('choosing',[ev(g,"[RO.choosing,RO.pick,allMarks().length].join()") for g in G][:6])
    ev(A,"RO.landT=2;0")
    A.wait_for_function("__ev('!RO.pick')");A.wait_for_timeout(25000)
    print('crates within 170 m',[ev(g,"state.shapes.filter(s=>!s.dead&&hyp(s.x-state.P.x,s.y-state.P.y)<1700).length") for g in G])
    print('match',[ev(g,"[RO.warm,RO.left,Math.round(RO.age),state.tanks.filter(t=>!t.dead&&t.bot).length,others().filter(p=>p.tank&&!p.tank.dead).length,mates().length,Math.round(Math.max(0,...mates().map(t=>hyp(t.x-state.P.x,t.y-state.P.y))))].join()") for g in G],flush=True)
    cost('match:')
    A.screenshot(path='/tmp/match.png')
    # party damage: P1 hurts P0 (party) and P4 (not)
    for g in G:ev(g,"state.P.shieldT=0;dev.god=false;0")
    q="n=>[__mp.state.P.hp,__mp.state.P.dead]"
    h=[A.evaluate(q),G[4].evaluate(q)]
    ev(G[1],"(()=>{for(const n of['P0','P4']){const o=state.tanks.find(t=>t.pl&&t.name===n);damage(o,20,state.P)}})()");A.wait_for_timeout(1500)
    print('hurt by P1: party mate',h[0],A.evaluate(q),'other',h[1],G[4].evaluate(q),flush=True)
    # P0 is destroyed by P4: watches a mate, no result yet
    kill=lambda g,n:ev(g,"(()=>{const o=state.tanks.find(t=>t.pl&&t.name==='%s');o&&damage(o,1e9,state.P)})()"%n)
    kill(G[4],'P0');A.wait_for_timeout(5000);print('P0 is shown its killer:',ev(A,"[DEATH.stage,state.spect?.name].join()"));A.wait_for_timeout(4500);print('P0 out:',ev(A,"[state.P.dead,state.spect?.name,$('over').hidden,$('brWn').textContent,$('brWb').hidden,RO.place].join()"));A.screenshot(path='/tmp/out.png')
    for n in(1,2,3):kill(G[4],f'P{n}')
    A.wait_for_timeout(9500);print('party 1 out:',ev(A,"[$('over').hidden,$('overH').textContent,RO.place,RO.over].join()"),[ev(G[i],"[$('over').hidden,RO.place].join()") for i in range(4)],flush=True)
    # last ones: party 2 (P4 dies, rest lives) wins
    ev(A,"for(const t of state.tanks)if(t.bot&&!t.dead)kill(t,null);0")
    if N>8:
        kill(G[8],'P4');A.wait_for_timeout(9500);print('P4 watches',ev(G[4],"[state.spect?.name,RO.over].join()"))
        for i in range(8,N):kill(G[5],f'P{i}');A.wait_for_timeout(100)
    A.wait_for_timeout(9500)
    print('end',[ev(g,"[RO.over,RO.won,RO.place,$('overH').textContent,whoWon(),me.wins,me.royales].join()") for g in G],flush=True);G[1].screenshot(path='/tmp/end.png')
    A.wait_for_timeout(3000);print('winners on show',[ev(g,"[RO.won,!$('win').hidden,WIN.stage].join()") for g in G],flush=True);A.wait_for_timeout(19500);print('back',[ev(g,"[RO.warm,net.party.join(''),!!state.P&&!state.P.dead].join()") for g in G][:3])
    # the host leaves
    A.close();G=G[1:];G[0].wait_for_timeout(14000);print('host left',[ev(g,"[net.host,net.idx,others().length,net.party.join('')].join()") for g in G],flush=True)
    print('errors',len(er),er[:6]);b.close()
