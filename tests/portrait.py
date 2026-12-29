# python3 tests/portrait.py out WxH [t]: the painted tanks in the game (dashboard well, hit and nearly destroyed, gun cards, wheel, tree), t = phone.
# python3 tests/portrait.py sheet out.png [#colour] [ok|hit|low]: every gun on one sheet. Needs /tmp/live.html (tools/testbuild.mjs, tests/live.js)
import sys
from playwright.sync_api import sync_playwright
import base64
if sys.argv[1]=='sheet':
    out,col,mood=(sys.argv[2:]+['#7aa52f','ok'][len(sys.argv)-3:])[:3]
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page();g.goto('file:///tmp/live.html');g.wait_for_timeout(3000)
        r=g.evaluate("s=>__ev(s)","""(()=>{const L=Object.keys(CL),s=190,c=document.createElement('canvas');c.width=8*s;c.height=Math.ceil(L.length/8)*(s+14);const g=c.getContext('2d');g.fillStyle='#3a4146';g.fillRect(0,0,c.width,c.height);L.forEach((i,k)=>{const x=k%%8*s,y=(k/8|0)*(s+14);drawPortrait(g,x+s/2,y+s/2,s,i,'%s','%s');g.fillStyle='#fff';g.font='11px sans-serif';g.fillText(CL[i].n,x+4,y+s+9)});return c.toDataURL()})()"""%(col,mood))
        open(out,'wb').write(base64.b64decode(r.split(',')[1]));b.close()
    sys.exit()
o,size,touch=sys.argv[1],sys.argv[2],len(sys.argv)>3
W,H=map(int,size.split('x'))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    c=b.new_context(viewport={'width':W,'height':H},has_touch=touch,is_mobile=touch);g=c.new_page();g.set_default_timeout(60000);er=[];g.on('pageerror',lambda e:er.append(str(e)[:400]))
    g.add_init_script("window.__ur=7;const q=requestAnimationFrame;window.requestAnimationFrame=f=>window.__stop?0:q(f);if(!localStorage.getItem('swell.set'))localStorage.setItem('swell.set',JSON.stringify({v:7,aq:false,loads:false,hints:false}))")
    g.goto('file:///tmp/live.html');g.wait_for_timeout(2500);g.evaluate("document.querySelector('#play').click()");g.wait_for_timeout(1500);g.evaluate("window.__stop=1");g.wait_for_timeout(300)
    ev=lambda s:g.evaluate("s=>__ev(s)","(()=>{"+s+"})()")
    def fr(n=20):ev("for(let i=0;i<%d;i++){update(1/60);render3D(1/60)}hud();for(let i=0;i<9;i++)dashTick(1/60);cleanHud()"%n);g.wait_for_timeout(500)
    snap=lambda n:g.screenshot(path=f'{o}-{n}.jpg',type='jpeg',quality=88)
    ev("dev.god=true;state.clock=CYCLE*.2;state.P.shieldT=0;setLevel(20);state.P.pts=3;state.P.hp=maxHp(state.P);dash()");fr();snap('ok')
    ev("dash();const P=state.P;dashTick(1/60);P.hp*=.6;dashTick(1/60)");g.wait_for_timeout(60);snap('hit')
    ev("state.P.hp=maxHp(state.P)*.2;for(let i=0;i<60;i++)dashTick(1/60);dash()");g.wait_for_timeout(500);snap('low')
    print('mood',ev("return $('dash').className"))
    ev("state.P.hp=maxHp(state.P);showPicker(true);drawPickerIcons()");fr();ev("drawPickerIcons()");g.wait_for_timeout(400);snap('picker')
    if not touch:
        ev("showPicker(false);uwOpen()");fr();snap('wheel');ev("uwClose()");ev("setClass(state.P,'tesla');setLevel(46);dash();ctToggle()")
        import time
        print('tree frames ms',ev("const r=[];for(let i=0;i<60;i++){const t=performance.now();render3D(1/60);r.push(Math.round(performance.now()-t))}return r.join(' ')"));fr();snap('tree')
    ev("ctClose&&ctClose();set.drawnTanks=false;dash();dashTick(1/60)");fr();snap('off')
    print(o,'errors',er[:4]);b.close()
