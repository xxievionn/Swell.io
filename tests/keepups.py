# python3 tests/keepups.py WxH (needs /tmp/live.html, see tools/testbuild.mjs and tests/live.js): the setting "Upgrades always open", switched on with a real click in the settings, then looked at in play
import sys
from playwright.sync_api import sync_playwright
W,H=(int(q) for q in sys.argv[1].split('x'));o=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    g=b.new_page(viewport={'width':W,'height':H});g.set_default_timeout(20000);er=[];g.on('pageerror',lambda e:er.append(str(e)[:400]))
    g.add_init_script("window.__ur=7;const q=requestAnimationFrame;window.requestAnimationFrame=f=>window.__stop?0:q(f);if(!localStorage.getItem('swell.set'))localStorage.setItem('swell.set',JSON.stringify({v:7,aq:false,loads:false,hints:false}))")
    g.goto('file:///tmp/live.html');g.wait_for_timeout(2500);g.evaluate("document.querySelector('#play').click()");g.wait_for_timeout(1500);g.evaluate("window.__stop=1");g.wait_for_timeout(300)
    ev=lambda s:g.evaluate("s=>__ev(s)","(()=>{"+s+"})()")
    fr=lambda n=20:(ev("for(let i=0;i<%d;i++){update(1/60);render3D(1/60)}hud();for(let i=0;i<9;i++)dashTick(1/60);cleanHud();spBang(true);cleanHud()"%n),g.wait_for_timeout(600))
    Q="const board=0,r=i=>{const e=$(i),b=e.getBoundingClientRect(),c=getComputedStyle(e);return e.hidden||c.visibility=='hidden'||c.opacity=='0'?null:[b.x,b.y,b.right,b.bottom].map(Math.round)};return {cls:$('sp').className,sp:r('sp'),bang:r('spBang'),gun:r('gunBang'),pres:r('pres'),dash:r('dash'),board:r('board')}"
    def look(n,pic=False):
        fr();print(o,n,ev(Q))
        if pic:g.screenshot(path=f'{o}-{n}.jpg',type='jpeg',quality=85)
    ev("dev.god=true;state.P.shieldT=0;setLevel(46);state.P.st=[4,3,6,0,10,2,1,5,3];state.P.pts=0;renderStats()")
    look('off')
    g.keyboard.press('KeyP');g.wait_for_timeout(300);g.click('#apSet');g.click('#setTabs [data-tab=game]');g.click('label:has([data-set=keepUps])');g.wait_for_timeout(500);g.screenshot(path=f'{o}-set.jpg',type='jpeg',quality=85)
    print('saved',g.evaluate("JSON.parse(localStorage['swell.set']).keepUps"));print('in menu',ev(Q));ev("resumeGame()")
    ev("state.spTouch=-1e6;setClass(state.P,Object.keys(CL).find(k=>!CL[k].next&&CL[k].n&&k!='basic')||'basic')");look('on',True)
    ev("state.P.pts=3;renderStats()");look('points',True)
    ev("pres.n=1;setClass(state.P,'basic');renderStats()");look('prestige+gun',True)
    ev("uwOpen()");look('wheel');ev("uwClose()")
    ev("state.P.hp=1");look('back')
    ev("const P=state.P;dev.god=false;P.shieldT=0;damage(P,1e9,state.tanks.find(t=>t!==P))");look('dead')
    print('errors',er[:3]);b.close()
