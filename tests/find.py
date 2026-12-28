# Find lobbies: the button on the title screen, the list (players, ping, mode, match time), and a public battle royale that is under way: whoever comes
# watches and plays the next round. In a private one friends still get in. Needs /tmp/net.html (node tools/testbuild.mjs tests/net-hooks.js /tmp/net.html)
# and node tests/peerserver.mjs. Run it alone: the list is shared
import sys
from playwright.sync_api import sync_playwright
INIT="window.__online=true;window.__peerOpts={host:'127.0.0.1',port:9123,path:'/p',config:{iceServers:[]}};"
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    bad=[]
    def ok(w,v):
        print('ok  ' if v else 'BAD ',w,flush=True)
        if not v:bad.append(w)
    # whatever this one sends leaves 60 ms late
    SLOW="(s=>RTCDataChannel.prototype.send=function(b){const c=b.slice?b.slice():b;setTimeout(()=>{try{s.call(this,c)}catch{}},60)})(RTCDataChannel.prototype.send);"
    def page(n,w=1000,h=600,extra=''):
        g=b.new_context(viewport={'width':w,'height':h}).new_page();g.set_default_timeout(60000);g.on('pageerror',lambda e:bad.append(n+' '+str(e)[:300]));g.add_init_script(INIT+extra);g.goto('file:///tmp/net.html');g.wait_for_function("document.body.classList.contains('ready')");g.evaluate("__mp.quiet()");g.evaluate("n=>document.querySelector('#name').value=n",n);return g
    ev=lambda g,s:g.evaluate("s=>__ev(s)",s)
    inside=lambda g:g.wait_for_function("__mp.net.on&&!!__mp.state.P")
    row=lambda g,n:g.evaluate("n=>{const r=[...document.querySelectorAll('.mdG')].find(e=>e.querySelector('.mdGt b').textContent.startsWith(n));return r&&Object.fromEntries(['.mdGt small','.mdGs b','.mdGs small','.mdGc','.mdGn','.mdGi span','em'].map(c=>[c,r.querySelector(c).textContent]))}",n)
    def make(g,w,o):
        g.evaluate("([w,o])=>{void __ev('createLobby')(document.querySelector('#name').value,w,o)}",[w,o]);inside(g)
    def start(g):
        ev(g,"startLobby()");g.wait_for_function("__ev('!RO.warm')")
    D=page('Dora',1280,720)
    ev(D,"me.secs=9000;campButton();0")  # (somebody new sees Boot camp first)
    ok('Find lobbies is right under Battle royale',D.evaluate("(a=>a[1].top>=a[0].bottom&&a[1].top-a[0].bottom<20&&Math.abs(a[1].width-a[0].width)<2)(['brGo','mdFind'].map(i=>document.getElementById(i).getBoundingClientRect()))"))
    D.screenshot(path=OUT+'/title.png',timeout=90000)
    D.click('#mdFind');D.wait_for_selector('.mdNo button');ok('nobody there: open one yourself',D.is_hidden('#mdCols') and D.is_hidden('#mdTabs'))
    D.click('.mdNo button');ok('to the page for a new lobby',D.is_visible('#mpNew'));D.click('#mdBack');ok('Back: the list',D.is_visible('#openL'));D.click('#mdBack');ok('Back: title screen',D.is_visible('#brGo'))
    A,B,C=page('Anna'),page('Ben',extra=SLOW),page('Cleo')
    make(A,'br',True);make(B,'ffa',True);start(B);make(C,'br',False)
    D.click('#mdFind');D.wait_for_function("document.querySelectorAll('.mdG').length===2",timeout=30000)
    D.wait_for_function("[...document.querySelectorAll('.mdGi span')].every(e=>/^\\d+ ms$/.test(e.textContent))",timeout=30000)
    a,f=row(D,'Anna'),row(D,'Ben');print('    ',a,f)
    ok('every mode in one list, private ones not',D.locator('.mdG').count()==2)
    ok('waiting: no time, Join',a['.mdGc']=='–' and a['.mdGs b']=='Waiting to start' and a['em']=='Join' and a['.mdGn']=='1/16' and a['.mdGt small'].startswith('Battle royale'))
    ok('running Free Island: time, Join',':' in f['.mdGc'] and f['em']=='Join' and f['.mdGt small'].startswith('Free Island Mode'))
    ok('waiting ones come first',D.evaluate("document.querySelector('.mdG .mdGt b').textContent").startswith('Anna'))
    ms=lambda r:int(r['.mdGi span'].split()[0]);ok('the ping is measured: 60 ms more to Ben',50<=ms(f)-ms(a)<=110)
    D.wait_for_timeout(2500);ok('its clock runs',row(D,'Ben')['.mdGc']!=f['.mdGc'])
    ok('looking makes nobody a guest',ev(B,"net.players.size")==0 and ev(A,"net.players.size")==0)
    start(A);start(C)
    for g in(A,C):g.wait_for_function("__ev('!RO.choosing&&!RO.pick&&RO.age>2')",timeout=120000)
    D.wait_for_function("[...document.querySelectorAll('.mdG em')].some(e=>e.textContent==='Watch')",timeout=30000)
    a=row(D,'Anna');print('    ',a);ok('running battle royale: watch, play next round',a['.mdGs small']=='You play next round' and 'tanks left' in a['.mdGs b'] and ':' in a['.mdGc'])
    D.screenshot(path=OUT+'/list.png',timeout=90000)
    n=ev(A,"state.tanks.filter(t=>t.bot&&!t.dead).length")
    D.click('.mdG:has(em:text("Watch"))');inside(D);D.wait_for_timeout(3000)
    ok('in the lobby, only watching',ev(D,"RO.on&&RO.late&&state.P.dead&&!RO.pick") and ev(A,"net.players.size")==1)
    ok('no bot made room, and nobody counts them',ev(A,"state.tanks.filter(t=>t.bot&&!t.dead).length")>=n-1 and ev(A,"RO.left<=50"))
    D.wait_for_timeout(1500);print('    ',D.inner_text('#brW').replace('\n',' '));ok('the screen says so',D.is_visible('#brW') and 'You play next round' in D.inner_text('#brW'));D.screenshot(path=OUT+'/watch.png',timeout=90000)
    # the round ends, the next one begins: now they play
    ev(A,"backToWait()");D.wait_for_function("__ev('RO.warm&&!state.P.dead')");ok('back in the waiting area they have a tank',True)
    start(A);D.wait_for_function("__ev('!RO.warm')");ok('and they play the next round',ev(D,"RO.on&&!RO.late&&!state.P.dead&&RO.choosing"))
    # a private lobby, 3 seconds in: a friend with the code still plays
    E=page('Eva');E.evaluate("c=>{void __ev('joinLobby')('Eva',c)}",ev(C,"net.code"));inside(E);E.wait_for_timeout(2500)
    ok('private: a friend who is a little late plays',ev(E,"RO.on&&!RO.late&&!state.P.dead"))
    print('BAD:' if bad else 'all fine',bad);b.close()
