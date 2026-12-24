window.__ev=(s)=>eval(s);
// frame hitches: drive and fight for n frames at 144 a second with the picture itself stubbed out, timing each part of our own code
window.__hitch=(n,hz)=>{const R=window.__realNow||(()=>performance.now()),dt=1/hz,U=[],D=[],H=[],T=[],big=[];
 const or=renderer.render.bind(renderer);let sub=0;
 renderer.render=(s,c)=>{s.updateMatrixWorld&&0};
 dev.god=true;setLevel(30);document.getElementById('up').hidden=true;
 let goal=0;const L=[];let hudc=0;
 for(let i=0;i<n;i++){
  P.shieldT=0;if(i%(hz*4)===0)goal=Math.random()*6.28;
  if(i%(hz*20)===0){const e=tanks.find(t=>t.bot&&!t.dead);if(e){P.x=e.x+200;P.y=e.y}}
  camYaw+=wrapA(goal-camYaw)*dt;keys.KeyW=true;mouse.on=true;locked=true;mouse.down=(i%(hz*3))<hz*2;TP.lastLook=now;
  if(window.__clock!=null)window.__clock+=1000*dt;
  const a=R();update(dt);dayTick(dt);const b=R();render3D(dt);const c=R();
  logTick(dt);telTick(dt);if((hudc-=dt)<=0){hud();lockHint();spBang();hudc=.25}eventBar();const d=R();
  U.push(b-a);D.push(c-b);H.push(d-c);T.push(d-a);if(d-a>4)big.push([i,+(b-a).toFixed(1),+(c-b).toFixed(1),+(d-c).toFixed(1)]);
 }
 renderer.render=or;const st=a=>{const s=[...a].sort((x,y)=>x-y),q=p=>+s[Math.floor(s.length*p)].toFixed(2);return{avg:+(s.reduce((x,y)=>x+y,0)/s.length).toFixed(2),p50:q(.5),p95:q(.95),p99:q(.99),p999:q(.999),max:+s[s.length-1].toFixed(2)}};
 return{update:st(U),draw:st(D),hud:st(H),all:st(T),big:big.length,first:big.slice(0,25)}};
