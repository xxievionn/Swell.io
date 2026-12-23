import sys,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for seed in sys.argv[1].split(','):
        g=b.new_context(viewport={'width':400,'height':240}).new_page();g.set_default_timeout(500000);er=[];g.on('pageerror',lambda e:er.append(str(e)[:300]))
        g.add_init_script("window.__ur=%s;const q=requestAnimationFrame;window.requestAnimationFrame=f=>window.__stop?0:q(f);try{localStorage.setItem('swell.set',JSON.stringify({v:6,aq:false}))}catch(e){}"%seed)
        g.goto('file:///tmp/live.html');g.wait_for_timeout(3500);g.click('#play');g.wait_for_timeout(1200);g.evaluate("window.__stop=1");g.wait_for_timeout(300)
        for k in ['ice','temple','wreck','farm']:
            for m in ['away','sit','fight']:print(seed,json.dumps(g.evaluate("a=>__raid(...a)",[k,m])),flush=True)
        print(er[:3],flush=True);g.close()
    b.close()
