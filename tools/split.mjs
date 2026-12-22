// one-time converter: v0.42's single script -> modules (kept for reference; the .ts files are the source from here on)
import fs from 'fs';import path from 'path';import {createRequire} from 'module';import * as acorn from 'acorn';import MagicString from 'magic-string';
const rq=createRequire(import.meta.url),es=rq('eslint-scope');
const src=fs.readFileSync('/tmp/s1.js','utf8'),OUT=process.argv[2]||'src';
const ast=acorn.parse(src,{ecmaVersion:2022,ranges:true,locations:true});const blk=ast.body[0];
const sm=es.analyze(ast,{ecmaVersion:2022,sourceType:'script'});const sc=sm.scopes.find(s=>s.block===blk&&s.type==='block');
// line ranges -> module
const MAP=`3-6 core/dom|7-9 core/math|11-73 data/guns|76-89 data/stats|92-124 data/guns|127-128 data/stats|131-134 data/world|135-138 core/state|142-148 world/ravines|155-195 world/height|204-230 sim/ballistics|233-260 world/ravines|269-283 world/walls|285-291 sim/guards|314-316 world/cover|320-327 world/obstacles|354-359 world/grid|361-375 world/crates|376-399 sim/tanks|401-429 game/session|433-437 render/muzzle|441-461 sim/shooting|473-473 sim/combat|485-497 ui/killfeed|503-567 sim/combat|572-606 sim/bots|658-660 world/daytime|663-663 core/version|673-675 input/devices|676-679 core/settings|680-739 input/bindings|741-746 ui/pause|747-748 input/bindings|749-792 input/aim|793-793 input/bindings|797-800 input/aim|801-894 input/player|895-895 sim/effects|897-912 world/rocks|919-1003 sim/physics|1016-1016 sim/update|1041-1047 ui/draw2d|1078-1083 render/engine|1104-1104 render/init|1167-1167 render/terrain|1178-1254 render/fast|1264-1287 render/base|1328-1340 render/obstacles|1341-1346 render/labels|1349-1396 render/tanks|1401-1401 render/tanks|1402-1404 render/engine|1406-1411 render/light|1433-1569 render/camera|1571-1605 render/ghosts|1614-1635 render/frame|1744-1750 render/dirt|1754-1754 sim/ballistics|1760-1778 ui/overlay|1803-1816 ui/minimap|1825-1827 ui/hud|1841-1868 ui/treeList|1872-1886 ui/settingsPanel|1888-1911 dev/log|1915-1940 dev/panel|1942-1942 game/gameover|1955-1961 ui/screen|1963-1978 game/loop|1988-2020 ui/upgrades|2021-2025 ui/screen|2026-2033 ui/settingsPanel|2035-2037 ui/pops|2040-2067 ui/evolve|2073-2164 ui/tree|2167-2171 ui/crosshair|2181-2208 ui/crosshair|2216-2242 ui/droneHud|2276-2276 world/walls|2279-2373 dev/telemetry|2375-2376 ui/tree|2378-2453 audio/sfx|2454-2461 game/boot`.split('|').map(x=>{const[r,m]=x.split(' '),[a,b]=r.split('-').map(Number);return{a,b,m}});
// run at load, not from init (they only finish building their own module's data)
const INLINE=new Set([72,73,136,678,1803]);
const DROP=new Set([4,317]);
const modOf=l=>{const e=MAP.find(q=>l>=q.a&&l<=q.b);if(!e)throw new Error('no module for line '+l);return e.m};
const st=[];let seenRR=false,seenBody=false;
for(const n of blk.body){const l=n.loc.start.line;if(DROP.has(l)||n.type==='EmptyStatement')continue;
 if(n.type==='FunctionDeclaration'&&n.id.name==='rr'&&!seenRR){seenRR=true;continue}
 st.push({n,l,m:modOf(l),decl:n.type==='FunctionDeclaration'||n.type==='VariableDeclaration'})}
const home=new Map();for(const s of st){if(s.n.type==='FunctionDeclaration')home.set(s.n.id.name,s.m);else if(s.n.type==='VariableDeclaration')for(const d of s.n.declarations)for(const v of sc.variables)if(v.defs.some(q=>q.node===d))home.set(v.name,s.m)}
home.set('SA','world/assets');
const stOf=pos=>st.find(s=>pos>=s.n.start&&pos<s.n.end);
// which lets need to be shared state
const FORCE=new Set('P tanks shapes bullets fx marks sold obs decor rav walls piers ISL now uid paused clock camYaw camVel spect auto killer locked cam best lastName frameN aimLock aimWant'.split(' '));
const shared=new Set();
for(const v of sc.variables){const w=v.references.filter(r=>r.isWrite()&&!r.init);if(!w.length)continue;const h=home.get(v.name);if(FORCE.has(v.name)||w.some(r=>{const s=stOf(r.identifier.start);return s&&s.m!==h}))shared.add(v.name)}
console.log('shared state:',[...shared].join(' '));
const SN='S';const localS=new Set();for(const s of sm.scopes)if(s!==sc)for(const v of s.variables)localS.add(v.name);
let NAME=['S','G','state','gs','world','game','app'].find(n=>!localS.has(n)&&!sc.set.has(n));console.log('state object name:',NAME);
const ms=new MagicString(src);
// shorthand positions
const short=new Set();(function w(n){if(!n||typeof n.type!=='string')return;if(n.type==='Property'&&n.shorthand&&n.value)short.add((n.value.type==='AssignmentPattern'?n.value.left:n.value).start);for(const k in n){const c=n[k];if(Array.isArray(c))c.forEach(w);else if(c&&typeof c.type==='string')w(c)}})(ast);
const uses=new Map(); // module -> Set(names)
const use=(m,nm)=>{if(!uses.has(m))uses.set(m,new Set());uses.get(m).add(nm)};
const early=new Map(); // evaluated while the module loads
for(const v of sc.variables){for(const r of v.references){const s=stOf(r.identifier.start);if(!s)continue;const nm=v.name;
  if(shared.has(nm)){if(r.init&&r.identifier.start>=s.n.start&&s.n.type==='VariableDeclaration'&&s.n.declarations.some(d=>d.id.start===r.identifier.start))continue;
   ms.overwrite(r.identifier.start,r.identifier.end,(short.has(r.identifier.start)?nm+':':'')+NAME+'.'+nm);use(s.m,NAME)}
  else{use(s.m,nm)}
  let f=r.from;while(f&&f!==sc&&f.type!=='function')f=f.upper;if(f===sc&&home.get(nm)!==s.m&&(s.decl||INLINE.has(s.l))&&s.n.type!=='FunctionDeclaration'){const k=s.m;if(!early.has(k))early.set(k,new Set());early.get(k).add((shared.has(nm)?NAME+'.':'')+nm+'@'+home.get(nm))}
 }}
// THREE and SA (globals for the script)
for(const s of sm.scopes)for(const r of s.references){const nm=r.identifier.name;if((nm==='THREE'||nm==='SA')&&!(r.resolved&&r.resolved.scope!==sc&&nm!=='SA')){const q=stOf(r.identifier.start);if(q)use(q.m,nm)}}
// assemble
const mods=new Map();const shInit=[];let prev=blk.start+1;
const nice=m=>'init'+m.split('/').pop().replace(/^./,c=>c.toUpperCase());
for(const n of blk.body){const s=st.find(q=>q.n===n);let lead=src.slice(prev,n.start);prev=n.end;if(!s)continue;
 lead=lead.replace(/^[;\s]*\n?/,'').trimEnd();if(!/^\s*\/\//.test(lead.trim())&&lead.trim()&&!lead.trim().startsWith('/*'))lead=lead.trim()?'// '+lead.trim().replace(/^\/\/\s*/,''):'';
 if(!mods.has(s.m))mods.set(s.m,{body:[],init:[]});const M=mods.get(s.m);const c=lead.trim()?lead.trim()+'\n':'';
 if(n.type==='FunctionDeclaration')M.body.push(c+'export '+ms.slice(n.start,n.end));
 else if(n.type==='VariableDeclaration'){const keep=[];for(const d of n.declarations){if(d.id.type==='Identifier'&&shared.has(d.id.name)){shInit.push([d.id.name,d.init?ms.slice(d.init.start,d.init.end):'undefined',s.l])}else keep.push(ms.slice(d.start,d.end))}
  if(keep.length)M.body.push(c+'export '+n.kind+' '+keep.join(',')+';');else if(c)M.body.push(c.trim())}
 else if(INLINE.has(s.l))M.body.push(c+ms.slice(n.start,n.end)+';');
 else M.init.push(c+ms.slice(n.start,n.end)+';')}
const rel=(a,b)=>{let r=path.posix.relative(path.posix.dirname(a),b);return r.startsWith('.')?r:'./'+r};
fs.rmSync(OUT,{recursive:true,force:true});
const inits=[];
for(const[m,q]of mods){const by=new Map();for(const nm of uses.get(m)||[]){if(nm==='THREE')continue;const h=nm===NAME?'core/state':nm==='SA'?'world/assets':home.get(nm);if(!h)throw new Error('no home '+nm);if(h===m)continue;if(!by.has(h))by.set(h,[]);by.get(h).push(nm)}
 let t='';if((uses.get(m)||new Set()).has('THREE'))t+="import * as THREE from 'three';\n";
 for(const[h,l]of[...by].sort())t+=`import {${l.sort().join(', ')}} from '${rel(m,h)}';\n`;
 t+='\n';if(m==='core/state')t+=`// Everything that changes while the game runs and is shared between modules.\nexport const ${NAME}:any={\n${shInit.map(([k,v])=>' '+k+':'+v).join(',\n')}\n};\n`;
 t+=q.body.join('\n')+'\n';if(q.init.length){inits.push([m,nice(m)]);t+=`\nexport function ${nice(m)}(){\n${q.init.join('\n')}\n}\n`}
 const f=path.join(OUT,m+'.ts');fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,t)}
fs.writeFileSync('/tmp/early.json',JSON.stringify([...early].map(([k,v])=>[k,[...v]]),null,0));
console.log('modules',mods.size,'inits',inits.map(x=>x[0]).join(' '));
const sm2=shInit.map(x=>x[0]);fs.writeFileSync('/tmp/shared.json',JSON.stringify({name:NAME,vars:sm2}));
fs.writeFileSync(path.join(OUT,'main.ts'),inits.map(([m,n])=>`import {${n}} from './${m}';`).join('\n')+'\n\n'+inits.map(([m,n])=>n+'();').join('\n')+'\n');
