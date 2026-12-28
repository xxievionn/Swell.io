"""Boot camp from the button on the title screen to the last page, played by a driver that only uses the keys and the mouse.
Needs /tmp/live.html (node tools/testbuild.mjs tests/live.js /tmp/live.html). Pictures of every lesson go to the folder given: python3 tests/camp.py [folder] [WxH]"""
import re, sys, time
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else ''
W, H = map(int, (sys.argv[2] if len(sys.argv) > 2 else '640x360').split('x'))
# looks at the goal and drives there; shoots at whatever stands
DRIVER = r"""(()=>{
 const key=(c,on)=>{if(!!keys[c]!==on)dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:c,key:c,bubbles:true}))};
 window.__log=[];let was='',t0=performance.now(),turn=0,at=0;
 const press=c=>{if(performance.now()-at<500)return;at=performance.now();document.body.dispatchEvent(new KeyboardEvent('keydown',{code:c,key:c,bubbles:true}));document.body.dispatchEvent(new KeyboardEvent('keyup',{code:c,key:c,bubbles:true}))};
 const tick=()=>{window.__d();requestAnimationFrame(tick)};requestAnimationFrame(tick);
 window.__d=()=>{const P=state.P,s=CAMP.step;if(!P)return;
  if(s!==was){__log.push([s,+CAMP.t.toFixed(1)]);was=s;for(const c of ['KeyW','KeyA','KeyS','KeyD','ShiftLeft'])key(c,false);mouse.down=mouse.rDown=false;turn=0}
  if(window.__stop||!s)return;state.locked=mouse.on=true;
  turn++;
  if(s==='look'){state.camYaw+=.05;return}
  if(s==='keys'){const k=['KeyW','KeyA','KeyS','KeyD'][Math.floor(turn/8)%4];for(const c of ['KeyW','KeyA','KeyS','KeyD'])key(c,c===k);return}
  if(s==='stats'){if(!UW.open){if(P.pts>0)press('Tab'),uwOpen();return}
   const n=turn%14===0?ORD.findIndex(i=>!P.st[i]):-1;if(n>=0){const a=-Math.PI/2+n*Math.PI*2/9;UW.x=UW.y=0;uwMove(Math.cos(a)*UW.R*.8,Math.sin(a)*UW.R*.8);if(!window.__keep)uwClick()}else if(turn%14===1&&P.st.every(x=>x>0))uwClose();return}
  if(s==='gun'){if($('up').hidden)press('KeyF');else if(turn>40)press('Digit2');return}
  if(s==='hold'){press('KeyE');return}
  const g=campGoal();if(!g)return;
  const dx=g.x-P.x,dy=g.y-P.y,d=Math.hypot(dx,dy),foe=!CAMP.aim;
  const v=new Vector3(g.x,g.z,g.y).project(state.camera),front=new Vector3(g.x,g.z,g.y).applyMatrix4(state.camera.matrixWorldInverse).z<0;
  let e=wrapA(Math.atan2(dy,dx)-state.camYaw);if(foe&&front&&Math.abs(v.x)<1)e=v.x*.45*TP.zoom;
  state.camYaw+=Math.max(-.12,Math.min(.12,foe?e*.7:e));
  if(foe){if(front&&Math.abs(v.x)<1)TP.pitch-=Math.max(-.05,Math.min(.05,v.y*.2*TP.zoom));mouse.rDown=s==='zoom';
   if(s==='auto'){if(!AF.on)press('KeyE')}else mouse.down=Math.abs(e)<.05&&(s!=='zoom'||turn>25);
   let f=0,r=0;if(s==='exam'&&d>330){const q=toPlan(P.x,P.y),m=toMap(Math.abs(q[1]-560)>40?q[0]-60:q[0]-300,560),w=Math.atan2(m[1]-P.y,m[0]-P.x)-state.camYaw;f=Math.cos(w);r=Math.sin(w)}key('KeyW',f>.4);key('KeyS',f<-.4);key('KeyD',r>.4);key('KeyA',r<-.4);return}
  mouse.down=false;mouse.rDown=false;for(const c of ['KeyA','KeyS','KeyD'])key(c,false);
  key('KeyW',Math.abs(e)<.5);key('ShiftLeft',s==='sprint'||s==='jump');
  if(s==='jump'&&toPlan(P.x,P.y)[0]>470)press('Space');
 }})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    g = b.new_page(viewport={'width': W, 'height': H})
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)[:300]))
    g.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'ERR_' not in m.text else None)
    g.goto('file:///tmp/live.html')
    g.wait_for_function("document.body.classList.contains('ready')", timeout=120000)
    ev = lambda c: g.evaluate('c=>window.__ev(c)', c)
    g.click('#cpGo')
    g.wait_for_function("document.body.dataset.camp", timeout=60000)
    ev(DRIVER)
    if '--at' in sys.argv:  # start at this lesson
        fn, steps = re.search(r'function (start\$?\d*)\(i\) \{\s*[\w$]+ = i;\s*const s = ([\w$]+)\[', open('/tmp/live.html').read()).groups()
        ev(f"""{{const S={steps},i=S.findIndex(s=>s.id==='{sys.argv[sys.argv.index('--at') + 1]}'),a=[...S.slice(0,i)].reverse().find(s=>s.aim)?.aim??[-960,-565];
          [state.P.x,state.P.y]=toMap(a[0],a[1]);state.P.z=null;if(i>S.findIndex(s=>s.id==='gun')){{state.P.lvl=15;setClass(state.P,Object.keys(CL).find(k=>CL[k].t===1))}}{fn}(i)}}0""")
    seen, t0, said = {}, time.time(), []
    while time.time() - t0 < 240:
        s = g.evaluate("document.body.dataset.camp||''")
        if time.time() - seen.get(s, time.time()) > 70:
            print('stuck at', s, ev("JSON.stringify([state.shapes.filter(o=>o.sp===4).map(o=>[o.u,o.v,o.hp,o.r]),campGoal(),TP.pitch,state.camYaw,mouse.down,AF.on,state.paused])"))
            if OUT:
                g.screenshot(path=f'{OUT}/stuck.jpg', type='jpeg')
            break
        txt = g.evaluate("document.getElementById('sgRead').textContent")
        if txt and (not said or said[-1] != txt):
            said.append(txt)
        seen.setdefault(s, time.time())
        if OUT and s and (s, 1) not in seen and time.time() - seen[s] > (1.6 if s != 'over' else 0.8):
            seen[(s, 1)] = 1
            g.screenshot(path=f'{OUT}/{len([k for k in seen if isinstance(k, str)]):02}-{s}.jpg', type='jpeg', quality=85)
        if s == 'over' and (not OUT or (s, 1) in seen):
            break
        g.wait_for_timeout(120)
    print(g.evaluate('JSON.stringify(__log)'))
    print(ev("JSON.stringify({step:CAMP.step,t:CAMP.t,pos:toPlan(state.P.x,state.P.y),lvl:state.P.lvl,cls:state.P.cls,hp:state.P.hp,grad:!$('grad').hidden,num:$('grNum').textContent,title:$('grT').textContent})"))
    if '-v' in sys.argv:
        print('\n'.join(said))
    print('errors', errs[:6])
    ok = g.evaluate("!document.getElementById('grad').hidden")
    if ok:
        g.click('#grLeave')
        g.wait_for_timeout(2500)
        ok = ev("!CAMP.on&&!$('start').hidden&&$('sarge').hidden&&$('grad').hidden&&posts.length>30")
        print('back on the title screen', ok, g.inner_text('#cpGo'))
    b.close()
    sys.exit(0 if ok and not errs else 1)
