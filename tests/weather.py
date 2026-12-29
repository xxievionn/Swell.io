# The weather cycle in a lobby of three: the same sky for everybody, also for who comes late and when the host leaves. Needs /tmp/net.html
# (node tools/testbuild.mjs tests/net-hooks.js /tmp/net.html) and node tests/peerserver.mjs. Run it alone. python3 tests/weather.py
from playwright.sync_api import sync_playwright
INIT="window.__online=true;window.__peerOpts={host:'127.0.0.1',port:9123,path:'/p',config:{iceServers:[]}};"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    bad=[]
    def ok(w,v):
        print('ok  ' if v else 'BAD ',w,flush=True)
        if not v:bad.append(w)
    ev=lambda g,s:g.evaluate("s=>__ev(s)",s)
    def page(n):
        g=b.new_context(viewport={'width':480,'height':300}).new_page();g.set_default_timeout(60000);g.on('pageerror',lambda e:bad.append(n+' '+str(e)[:300]));g.add_init_script(INIT);g.goto('file:///tmp/net.html');g.wait_for_function("document.body.classList.contains('ready')");g.evaluate("__mp.quiet()");g.evaluate("n=>document.querySelector('#name').value=n",n);return g
    inside=lambda g:g.wait_for_function("__mp.net.on&&!!__mp.state.P")
    A,B=page('Anna'),page('Ben');ev(A,"createLobby('Anna','free',false);0");inside(A);code=A.evaluate("__mp.snap().code")
    # day five, so the count of the days has to come over too
    ev(A,"state.clock=CYCLE*5+100;0")
    join=lambda g:g.evaluate("c=>{document.querySelector('#mpCode').value=c;document.querySelector('#mpJoin').click()}",code)
    join(B);inside(B);B.wait_for_timeout(2500)
    clk=lambda g:ev(g,"((state.clock%WEATHER_SPAN)+WEATHER_SPAN)%WEATHER_SPAN")
    sky=lambda g:ev(g,"Object.values(FRONT).map(v=>+v.toFixed(2))")
    def same(what,l):
        c=[clk(g) for g in l];s=[sky(g) for g in l];d=max(c)-min(c);e=max(abs(x-y) for q in s for x,y in zip(q,s[0]));print('    ',[round(x,1) for x in c],s);ok(what,d<2 and e<.12)
    same('same day, same sky',[A,B])
    # into the rain
    ev(A,"(()=>{for(let t=0;t<WEATHER_SPAN;t++)if([t-12,t,t+12,t+20].every(q=>frontAt(q).wet>.4))return state.clock=t})();0");A.wait_for_timeout(9000)
    same('jump into the rain',[A,B]);ok('it rains',sky(B)[1]>.3)
    C=page('Cleo');join(C);inside(C);C.wait_for_timeout(4000);same('who comes late',[A,B,C])
    A.close();B.wait_for_function("__mp.net.host||%s"%'true');B.wait_for_timeout(6000);same('the host has left',[B,C]);ok('somebody is host',ev(B,"net.host") or ev(C,"net.host"))
    print('BAD:' if bad else 'all fine',bad);b.close()
