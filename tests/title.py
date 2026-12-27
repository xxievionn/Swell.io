# The big Battle royale button of the title screen: the page of the mode, the way back, and playing alone. Needs /tmp/net.html and the peerserver
import sys
from playwright.sync_api import sync_playwright
INIT="window.__online=true;window.__peerOpts={host:'127.0.0.1',port:9123,path:'/p',config:{iceServers:[]}};"
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    bad=[]
    def ok(what,v):
        print('ok  ' if v else 'BAD ',what,flush=True)
        if not v:bad.append(what)
    def page(hash=''):
        g=b.new_context(viewport={'width':1280,'height':720}).new_page();g.set_default_timeout(45000);g.on('pageerror',lambda e:bad.append(str(e)[:300]));g.add_init_script(INIT);g.goto('file:///tmp/net.html'+hash);g.wait_for_function("document.body.classList.contains('ready')");g.evaluate("__mp.quiet()");return g
    G=page();h=lambda:G.evaluate("document.querySelector('#mdH').textContent")
    title=lambda:G.is_visible('#brGo') and G.is_hidden('#modes')
    G.click('#brGo');ok('the page of the mode, no match',h()=='Battle royale' and G.is_visible('#mdJoin') and G.is_visible('#mdMake') and G.is_visible('#mdAlone') and not G.evaluate("!!__mp.state.P"))
    G.wait_for_timeout(500);G.screenshot(path=OUT+'/title-br.png',timeout=90000)
    G.click('#mdBack');ok('Back: title screen',title())
    G.click('#mdGo');G.click('#mdDots [data-w="ffa"]');G.wait_for_timeout(900);G.click('#mdNext');G.click('#mdBack');ok('from the list, Back leads to the list',G.is_visible('#mdStrip'));G.click('#mdBack')
    G.click('#brGo');ok('Battle royale again after looking at another mode',h()=='Battle royale')
    G.click('#mdJoin');ok('join',G.is_visible('#mpForm') and G.inner_text('#mdOne').lower()=='battle royale');G.click('#mdBack')
    G.click('#mdMake');ok('open a lobby, mode chosen',G.get_attribute('#mdModes [data-w="br"]','aria-pressed')=='true');G.click('#mdBack')
    G.keyboard.press('Escape');ok('Esc: title screen',title())
    G.focus('#name');G.keyboard.press('Enter');ok('Enter in the name does the same',h()=='Battle royale' and G.is_visible('#mdAlone'))
    G.click('#mdAlone');G.wait_for_function("!!__mp.state.P");ok('alone: a battle royale',G.evaluate("__ev('RO.on&&!net.on')") and G.is_hidden('#start'));G.close()
    G=page('#!royale');G.wait_for_function("!!__mp.state.P");ok('a page that reloads for the next match goes straight on',G.evaluate("__ev('RO.on')"))
    print('BAD:' if bad else 'all fine',bad);b.close()
