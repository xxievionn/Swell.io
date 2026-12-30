# Red vs Blue, or Four-Way War, in a lobby: choosing a team, the start, what everybody sees, no friendly fire, the safe zones, coming back, joining late, the
# host leaves, the end and the next match. Needs /tmp/net.html (node tools/testbuild.mjs tests/net-hooks.js /tmp/net.html) and
# node tests/peerserver.mjs. Run it alone. python3 tests/war.py [players, at least 3] [rvb or four]
import os,sys,time
from playwright.sync_api import sync_playwright
N=max(3,int(sys.argv[1]) if len(sys.argv)>1 else 3)
WAY=sys.argv[2] if len(sys.argv)>2 else 'rvb'
T=4 if WAY=='four' else 2;SIZE=100//T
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
        big=n<2
        g=b.new_context(viewport={'width':1280,'height':720} if big else {'width':320,'height':200}).new_page();g.set_default_timeout(60000);g.on('pageerror',lambda e:bad.append(f'P{n} '+(str(e)+str(e.stack))[:500]));g.add_init_script(INIT);g.goto('file:///tmp/net.html');g.wait_for_function("document.body.classList.contains('ready')");g.evaluate("__mp.quiet()");g.evaluate("n=>document.querySelector('#name').value='P'+n",n);G.append(g);return g
    def join(g,c):g.evaluate("c=>{document.querySelector('#mpCode').value=c;document.querySelector('#mpJoin').click()}",c)
    A=page(0);ev(A,"createLobby('P0','%s',false);0"%WAY);A.wait_for_function("__mp.net.on&&!!__mp.state.P");code=A.evaluate("__mp.snap().code")
    for n in range(1,N):join(page(n),code);A.wait_for_timeout(1200 if N>4 else 300)
    for g in G:g.wait_for_function("__mp.net.on&&!!__mp.state.P")
    A.wait_for_timeout(2500);B,C=G[1],G[2]
    sides=lambda:[g.evaluate("__mp.net.side.join('')") for g in G]
    s=sides();print('   sides',s[0]);ok('spread evenly, everybody knows',len(set(s))==1 and (lambda c:max(c)-min(c)<=1)([s[0].count(str(t)) for t in range(1,T+1)]))
    ev(B,"joinSide(1);0");ev(A,"joinSide(1);0");A.wait_for_timeout(1500);s=sides();print('   sides',s[0]);ok('a wish is granted',len(set(s))==1 and s[0][:2]=='11')
    ev(C,"joinSide(2);0");A.wait_for_timeout(1000)
    ev(A,"lobbyPage();0");A.wait_for_timeout(700);A.screenshot(path='/tmp/war-lobby.png',timeout=90000)
    ev(A,"startLobby();0")
    for g in G:g.wait_for_function("__ev('WAR.on&&!!state.P&&!state.P.dead')")
    A.wait_for_timeout(4000)
    st=lambda g:ev(g,"({at:WAR.at.map(a=>+a.toFixed(4)).join(),sites:sites.length,team:state.P.team,side:sideAt(state.P.x,state.P.y),lvl:state.P.lvl,n:WAR.teams.map(k=>state.tanks.filter(t=>!t.dead&&t.team===k).length),held:WAR.held.join(),age:Math.round(WAR.age)})")
    S=[st(g) for g in G];print('  ',S[0],S[2])
    ok('same sides and bases for all',len({(q['at'],q['sites']) for q in S})==1)
    ok('everybody starts on their own side',all(q['team']==q['side'] for q in S) and S[0]['team']==1 and S[2]['team']==2)
    ok('all teams complete: %s'%S[0]['n'],S[0]['n']==[SIZE]*T)
    # what the host decides, the guests see
    ev(A,"(()=>{const F=sites.filter(s=>!s.hq);for(const s of F.slice(0,6))holds.set(s.i,{own:21,by:0,k:0,men:4});for(const s of F.slice(6,10))holds.set(s.i,{own:22,by:0,k:0,men:4});if(%d>2)for(const s of F.slice(10,13))holds.set(s.i,{own:24,by:0,k:0,men:4})})()"%T);A.wait_for_timeout(2500)
    S=[st(g) for g in G];ok('who holds what: '+S[0]['held'],len({q['held'] for q in S})==1 and S[0]['held'].split(',')[1:3]==['6','4'] and (T<3 or S[0]['held'].split(',')[4]=='3'))
    # no friendly fire, the safe zone, and a hit outside. C (blue) and B (red) shoot at A (red)
    mid="(()=>{const P=state.P,s=sites.at(-1);P.x=s.x+%d;P.y=s.y+4200;P.shieldT=0;P.z=null;return 1})()"
    hp=lambda g:g.evaluate("__mp.state.P.hp")
    hit=lambda g,n,d:ev(g,"(()=>{const o=state.tanks.find(t=>t.pl&&t.name==='%s');if(!o)return 0;state.P.shieldT=0;damage(o,%d,state.P);return 1})()"%(n,d))
    for g in(A,B,C):ev(g,"state.P.shieldT=0;dev.god=false;0")
    h=hp(A);hit(C,'P0',20);A.wait_for_timeout(700);ok('nobody is hurt in their own zone',hp(A)>=h)
    for i,g in enumerate((A,B,C)):ev(g,mid%(i*150))
    A.wait_for_timeout(900);h=hp(A);hit(B,'P0',20);A.wait_for_timeout(700);ok('no friendly fire',hp(A)>=h-9)
    h=hp(A);hit(C,'P0',30);A.wait_for_timeout(700);ok('the other team does hurt (%d to %d)'%(h,hp(A)),hp(A)<h)
    # the coloured ground of the others doesn't hurt, and their control point is locked
    ev(C,"(()=>{const [x,y]=homeOf(1),P=state.P;dev.god=false;P.x=x;P.y=y;P.z=null;P.hp=maxHp(P)*.9})()");h=hp(C);n=ev(A,"state.sold.filter(g=>g.edge&&!g.dead).length");C.wait_for_timeout(3500);print('   on red ground',h,hp(C),'soldiers on the edge',n);ok('coloured ground does not hurt',hp(C)>h*.75)
    ev(C,"(()=>{const s=sites.find(q=>q.hq===1),P=state.P;dev.god=true;P.x=s.x+150;P.y=s.y;P.z=null})()");C.wait_for_timeout(2500);ok('the control point is locked',ev(A,"(()=>{const h=holds.get(sites.find(q=>q.hq===1).i);return h.own===21&&!(h.k>0)})()"))
    ev(C,"(()=>{const s=sites.at(-1),P=state.P;dev.god=false;P.x=s.x+300;P.y=s.y+4200;P.z=null;P.hp=maxHp(P);P.shieldT=0})()");C.wait_for_timeout(900)
    # out, and back after ten seconds at level 1 on the own side
    ev(A,"setLevel(12);0");t=time.time();hit(C,'P0',1e7);A.wait_for_function("__mp.state.P.dead");t=time.time()
    A.wait_for_timeout(8000);A.screenshot(path='/tmp/war-wait.png',timeout=90000)
    A.wait_for_function("!__mp.state.P.dead");d=time.time()-t;S=st(A);ok('back after %.1f s, level %d'%(d,S['lvl']),8.5<d<14 and S['lvl']==1 and S['side']==1)
    # somebody comes while it runs
    D=page(N);join(D,code);D.wait_for_function("__ev('WAR.on&&!!state.P&&!state.P.dead')");D.wait_for_timeout(3000);q=st(D);S=st(A);print('  ',q)
    ok('late: same match, on a side',q['at']==S['at'] and q['team']==q['side'] and q['held']==S['held'] and abs(q['age']-S['age'])<3)
    A.wait_for_timeout(1500);S=st(A);ok('still complete %s'%S['n'],all(SIZE-6<=k<=SIZE for k in S['n']))
    if N>8:
        c="(()=>{const s=net.t.sent||0;return[net.up,s,net.down,performance.now()]})()"
        a=ev(A,c);A.wait_for_timeout(8000);z=ev(A,c);f=lambda i:round((z[i]-a[i])/(z[3]-a[3]),1)
        print('   host: own packets KB/s',f(0),'sends in all',f(1),'gets',f(2),'packet [ms, bytes]',A.evaluate("__mp.cost(50)"))
    # everybody at the main base: the fullest packet
    for i,g in enumerate(G):ev(g,"dev.god=true;(()=>{const P=state.P,s=sites.at(-1);P.x=s.x+%d;P.y=s.y+1500;P.z=null;for(const t of state.tanks)if(t.bot&&!t.dead&&net.host){t.x=s.x+(Math.random()-.5)*5000;t.y=s.y+(Math.random()-.5)*5000}})()"%(i*90-400))
    A.wait_for_timeout(2500);print('   all hundred at the main base: packet [ms, bytes]',A.evaluate("__mp.cost(50)"),'bots a guest sees',ev(C,"state.tanks.filter(t=>t.bot&&!t.dead).length"))
    # the host goes: somebody else carries on
    held=st(B)['held'];A.close();G.pop(0);B.wait_for_function("__mp.net.host||%d>3"%N);B.wait_for_timeout(5000)
    H=next((g for g in G if ev(g,"net.host")),None);ok('a new host',H is not None)
    S=[st(g) for g in G];print('  ',S[0]);ok('the match goes on (%s)'%held,all(q['held']==S[0]['held'] for q in S) and sum(S[0]['n'])>80)
    # the end, and back to the waiting area
    ev(H,"dev.god=false;for(const s of sites)if(!s.hq)holds.set(s.i,{own:22,by:0,k:0,men:4});0");H.wait_for_timeout(1500)
    ok('enough bases don\'t win yet, they open the control points',not ev(H,"WAR.over") and ev(H,"openTo().join()")=='2')
    # blue drives onto red's: that wins
    K=next(g for g in G if ev(g,"state.P.team===2&&!state.P.dead"))
    ev(H,"(()=>{const s=sites.find(q=>q.hq===1);for(const t of state.tanks)if(t.bot&&t.team===1&&hyp(t.x-s.x,t.y-s.y)<4000){t.x+=9000*Math.cos(WAR.at[2]);t.y+=9000*Math.sin(WAR.at[2])}holds.set(s.i,{own:21,by:22,k:.93,men:0})})()")
    ev(K,"(()=>{const s=sites.find(q=>q.hq===1),P=state.P;dev.god=true;P.x=s.x+120;P.y=s.y;P.z=null})()")
    if T>2:
        # four teams: red is out, and only red. Nobody of it comes back, who was destroyed can watch, blue has its bases, and the match goes on
        for g in G:g.wait_for_function("__ev('WAR.lost[1]===2')")
        H.wait_for_timeout(800);S=[ev(g,"({over:WAR.over,lost:WAR.lost.join(''),red:WAR.held[1],side:sideAt(...homeOf(1)),strip:$('warF').children[0].className,open:opened(1)})") for g in G];print('  ',S[0])
        ok('red is out, everybody knows, the match goes on',all(not q['over'] and q['lost']=='02000' and q['red']==0 and q['side']==0 and 'out' in q['strip'] and not q['open'] for q in S))
        R=next(g for g in G if ev(g,"state.P.team===1"));reds="state.tanks.filter(t=>t.bot&&!t.dead&&t.team===1).length"
        ev(R,"dev.god=false;0");ev(H,"(()=>{const l=state.tanks.filter(t=>t.bot&&!t.dead&&t.team===1).slice(0,9);for(const t of l){t.shieldT=0;damage(t,1e7,null)}})()");n=ev(H,reds)
        ev(R,"state.P.shieldT=0;damage(state.P,1e7,null);0");R.wait_for_function("__ev('state.P.dead')");R.wait_for_function("__ev('!$(\"over\").hidden')")
        R.wait_for_timeout(1500);R.screenshot(path='/tmp/war-out.png',timeout=90000);q=ev(R,"({word:$('overH').textContent,msg:$('overMsg').textContent,score:$('overScore').textContent,next:$('brNext').textContent,again:$('again').hidden})");print('  ',q)
        ok('the page says so',q['word']=='Taken over' and q['again'] and 'Blue' in q['msg'])
        R.click('#ovWatch');R.wait_for_timeout(11000);R.screenshot(path='/tmp/war-watch.png',timeout=90000)
        w=ev(R,"({dead:state.P.dead,bar:!$('brW').hidden,who:$('brWn').textContent,back:!$('warB').hidden,page:!$('over').hidden})");print('  ',w,'red bots',n,ev(H,reds))
        ok('nobody of red comes back, and you can watch',w['dead'] and w['bar'] and not w['back'] and not w['page'] and ev(H,reds)<=n)
        # somebody new gets a team that is still in it
        E=page(N+1);join(E,code);E.wait_for_function("__ev('WAR.on&&!!state.P&&!state.P.dead')");E.wait_for_timeout(2500);q=ev(E,"[state.P.team,WAR.lost.join('')]");ok('late: into a team that is still in it %s'%q,q[0]!=1 and q[1]=='02000')
        # the host goes, and red stays out
        G.remove(H);H.close();G[0].wait_for_function("!!__mp.net.on");G[0].wait_for_timeout(9000)
        H=next(g for g in G if ev(g,"net.host"));H.wait_for_timeout(3000);S=[ev(g,"[WAR.lost.join(''),WAR.over]") for g in G];print('  ',S,'red bots',ev(H,reds))
        ok('red stays out with a new host',all(q==['02000',False] for q in S) and ev(H,reds)<=n)
        # the other two as well: that wins
        ev(H,"for(const s of sites)if(s.hq>2)holds.set(s.i,{own:22,by:0,k:0,men:0});0")
        B=H
    for g in G:g.wait_for_function("__ev('WAR.over')")
    H.wait_for_timeout(4500);S=[ev(g,"({win:WAR.win,mine:state.P.team===WAR.win,over:!$('over').hidden,word:$('overH').textContent,show:!$('win').hidden,text:$('win').innerText.replace(/\\s+/g,' ').slice(0,60)})") for g in G]
    for q in S:print('  ',q)
    ok('everybody sees who won: the winners on show, the others their result',all(q['win']==2 and (q['show'] and not q['over'] if q['mine'] else q['over'] and q['word']=='Defeat' and not q['show']) for q in S) and any(q['mine'] for q in S))
    B.screenshot(path='/tmp/war-end.png',timeout=90000)
    for g in G:g.wait_for_function("__ev('RO.warm&&!!state.P')")
    ok('back in the waiting area',True);H.wait_for_timeout(1500);ev(H,"startLobby();0")
    for g in G:g.wait_for_function("__ev('WAR.on&&!WAR.over&&!!state.P&&!state.P.dead')")
    B.wait_for_timeout(1500);S=[st(g) for g in G];ok('the next match, other sides',len({q['at'] for q in S})==1 and S[0]['at']!=q)
    print('BAD:' if bad else 'all fine',*bad,sep='\n  ');b.close()
