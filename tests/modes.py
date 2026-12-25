# From the title screen into lobbies, with real clicks: open and private ones, before and after the start. Needs /tmp/net.html
# (node tools/testbuild.mjs tests/net-hooks.js /tmp/net.html) and node tests/peerserver.mjs. Run it alone: the list is shared
import sys,time
from playwright.sync_api import sync_playwright
INIT="window.__online=true;window.__peerOpts={host:'127.0.0.1',port:9123,path:'/p',config:{iceServers:[]}};"
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    bad=[]
    def ok(what,v):
        print('ok  ' if v else 'BAD ',what,flush=True)
        if not v:bad.append(what)
    def page(n,hash=''):
        g=b.new_context(viewport={'width':1280,'height':720}).new_page();g.set_default_timeout(45000);g.on('pageerror',lambda e:bad.append(n+' '+str(e)[:300]));g.add_init_script(INIT);g.goto('file:///tmp/net.html'+hash);g.wait_for_function("document.body.classList.contains('ready')");g.evaluate("__mp.quiet()")
        g.evaluate("n=>document.querySelector('#name').value=n",n);return g
    snap=lambda g:g.evaluate("(s=>({on:s.on,host:s.host,mode:s.mode,code:s.code,n:s.players.length,tanks:s.players.filter(p=>p.tank).length}))(__mp.snap())")
    warm=lambda g:g.evaluate("__ev('RO.warm')")
    way=lambda g:g.evaluate("__ev('wayOf()')")
    inside=lambda g:g.wait_for_function("__mp.net.on&&!!__mp.state.P")
    def to(g,w,then):
        g.click('#mdGo');g.click(f'#mdDots [data-w="{w}"]');g.wait_for_timeout(900)
        g.click('#mdNext');g.click(then)
    A,B,C,E=page('Anna'),page('Ben'),page('Cleo'),page('Eva')
    # a public lobby of a mode that is not the usual one
    to(A,'ffa','#mdMake');A.click('#mdOpen [data-o="1"]');A.click('#mpNew');inside(A)
    ok('public lobby: waiting area, mode kept',warm(A) and way(A)=='ffa' and A.is_hidden('#modes'))
    # a private one beside it, opened by Cleo
    to(C,'team','#mdMake');C.click('#mdOpen [data-o="0"]');C.click('#mpNew');inside(C);cc=snap(C)['code']
    ok('private lobby: waiting area, mode kept',warm(C) and way(C)=='team')
    # Ben comes for battle royale, finds nobody there, looks at all modes
    to(B,'br','#mdJoin');B.wait_for_selector('.mdG,.mdNo button');B.wait_for_timeout(5000)
    if B.query_selector('.mdNo button'):B.click('.mdNo button')
    B.wait_for_selector('.mdG');B.screenshot(path=OUT+'/list.png',timeout=90000);t=B.inner_text('#openL').replace('\n',' | ');print('   list:',t)
    ok('the list has the public lobby and not the private one',B.locator('.mdG').count()==1 and 'Anna' in t and 'Waiting to start' in t)
    B.click('.mdG');inside(B);B.wait_for_timeout(2500)
    ok('joined from the list before the start',warm(B) and snap(A)['tanks']==1 and snap(B)['tanks']==1)
    # a wrong code, then the right one, both before the start
    to(E,'team','#mdJoin');E.fill('#mpCode','zzzzz');E.click('#mpJoin');E.wait_for_function("__mp.snap().phase==='off'&&__mp.snap().note");ok('wrong code: '+E.inner_text('#mpNote'),E.is_visible('#modes'))
    E.fill('#mpCode','bcdfg');E.click('#mpJoin');E.click('#mdBack');ok('Back cancels joining',snap(E)['on']==False and E.evaluate("__mp.snap().phase")=='off')
    if E.is_hidden('#mpForm'):E.click('#mdJoin')
    E.fill('#mpCode',cc);E.keyboard.press('Enter');inside(E);E.wait_for_timeout(2000);ok('joined with the code before the start',warm(E) and snap(C)['tanks']==1)
    # the host changes the mode, then starts. Somebody comes by invite link while it runs
    A.evaluate("__ev('lobbyPage()')");ok('lobby page has the modes',A.locator('#lobMode button').count()>=4);A.click('#lobMode [data-m="br"]');A.wait_for_timeout(1200);ok('mode change reaches the guest',way(B)=='br')
    A.screenshot(path=OUT+'/lobby.png',timeout=90000)
    A.click('#lobStart');B.wait_for_function("__ev('!RO.warm')");ok('the match starts for both',not warm(A) and not warm(B))
    E.close();D=page('Dora','#'+snap(A)['code']);ok('invite link: straight to the code',D.is_visible('#mpForm') and D.input_value('#mpCode')==snap(A)['code']);D.screenshot(path=OUT+'/invite.png',timeout=90000)
    D.click('#mpJoin');inside(D);D.wait_for_timeout(2500);ok('joined while the match runs',not warm(D) and snap(A)['n']==2)
    # leaving brings back the title screen
    D.evaluate("__ev('leaveLobby()')");D.wait_for_function("!document.querySelector('#start').hidden");ok('back on the title screen',D.is_visible('#mdGo') and D.is_hidden('#modes'))
    D.click('#mdGo');D.click('#mdDots [data-w="ffa"]');D.wait_for_timeout(900);D.click('#mdNext');D.click('#mdAlone');D.wait_for_function("!!__mp.state.P");ok('Free Island Mode alone',not snap(D)['on'] and D.is_hidden('#start'))
    print('BAD:' if bad else 'all fine',bad);b.close()
