# Blitz Royale in a lobby: opened, joined from the list, played by both, joined late, and an ordinary battle royale after it. Needs /tmp/net.html
# (node tools/testbuild.mjs tests/net-hooks.js /tmp/net.html) and node tests/peerserver.mjs. Run it alone
from playwright.sync_api import sync_playwright
INIT="window.__online=true;window.__peerOpts={host:'127.0.0.1',port:9123,path:'/p',config:{iceServers:[]}};"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    bad=[]
    def ok(w,v):
        print('ok  ' if v else 'BAD ',w,flush=True)
        if not v:bad.append(w)
    def page(n):
        g=b.new_context(viewport={'width':1000,'height':600}).new_page();g.set_default_timeout(60000);g.on('pageerror',lambda e:bad.append(n+' '+str(e)[:300]));g.add_init_script(INIT);g.goto('file:///tmp/net.html');g.wait_for_function("document.body.classList.contains('ready')");g.evaluate("__mp.quiet()");g.evaluate("n=>document.querySelector('#name').value=n",n);return g
    ev=lambda g,s:g.evaluate("s=>__ev(s)",s)
    inside=lambda g:g.wait_for_function("__mp.net.on&&!!__mp.state.P")
    A,B=page('Anna'),page('Ben')
    A.click('#mdGo');A.click('#mdDots [data-w="blitz"]');A.wait_for_timeout(900);A.click('#mdNext');A.click('#mdMake');ok('make page has Blitz chosen',A.get_attribute('#mdModes [data-w="blitz"]','aria-pressed')=='true');A.click('#mdOpen [data-o="1"]');A.click('#mpNew');inside(A)
    ok('waiting area by the usual rules',ev(A,"RO.warm&&!RO.blitz&&BR.ring===0&&!ringOn()&&wayOf()==='blitz'&&state.P.lvl===15"))
    B.click('#mdGo');B.click('#mdDots [data-w="blitz"]');B.wait_for_timeout(900);B.click('#mdNext');B.click('#mdJoin');B.wait_for_selector('.mdG');ok('list says Blitz Royale','Blitz Royale' in B.inner_text('#openL'));B.click('.mdG');inside(B);B.wait_for_timeout(2000)
    ok('guest knows the mode',ev(B,"wayOf()")=='blitz')
    ev(A,"startLobby()");B.wait_for_function("__ev('!RO.warm')")
    q="JSON.stringify([RO.blitz,BR.choose,RO.x0,RO.y0,RO.r0,RO.nx,RO.ny,RO.nr,state.P.lvl].map(v=>+(+v).toFixed(0)))"
    a,c=ev(A,q),ev(B,q);print('    ',a,c);ok('same circles, level 15 for both',a==c and a.startswith('[1,12,') and a.endswith(',15]'))
    for g in(A,B):g.wait_for_function("__ev('!RO.choosing&&!RO.pick')",timeout=90000)
    ok('both drop',ev(A,"!!state.P.drop")and ev(B,"!!state.P.drop"));A.wait_for_timeout(1500)
    ok('50 tanks',ev(B,"RO.left")==50)
    C=page('Cleo');C.evaluate("c=>{__ev('joinLobby')('Cleo',c)}",ev(A,"net.code"));inside(C);C.wait_for_timeout(2500)
    print('    ',ev(C,q),ev(C,"[RO.age,RO.late,RO.pick]"));ok('public lobby: whoever comes late is in Blitz, but watches',ev(C,"RO.blitz&&RO.late&&state.P.dead&&ringOn()"))
    ev(A,"RO.t=1e4;0");B.wait_for_function("__ev('RO.step>=1')");B.wait_for_timeout(800);ok('next step reaches the guest',ev(A,"[RO.step,Math.round(RO.nr)].join()")==ev(B,"[RO.step,Math.round(RO.nr)].join()"))
    A.wait_for_timeout(300);ev(A,"backToWait()");B.wait_for_function("__ev('RO.warm')");ok('waiting area again, usual rules',ev(B,"BR.ring===0&&!RO.blitz&&wayOf()==='blitz'"))
    ev(A,"setMode('br')");A.wait_for_timeout(1200);ev(A,"startLobby()");B.wait_for_function("__ev('!RO.warm')");ok('then an ordinary battle royale: level 1, no circle',ev(B,"!RO.blitz&&!ringOn()&&state.P.lvl===1&&BR.choose===20")and ev(A,"state.P.lvl===1&&BR.steps.length===8"))
    print('BAD:' if bad else 'all fine',bad);b.close()
