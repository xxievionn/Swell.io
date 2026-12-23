// test page: same code as one readable script with test hooks injected into its scope.  node tools/testbuild.mjs <hooks.js|-> <out.html> [128|188]
import {build} from 'vite';import fs from 'fs';import {createRequire} from 'module';import * as acorn from 'acorn';import MagicString from 'magic-string';
const rq=createRequire(import.meta.url),es=rq('eslint-scope');const[,,hooks,out,ver='188']=process.argv;
const r=await build({logLevel:'error',configFile:false,build:{write:false,assetsInlineLimit:1e8,minify:false,cssMinify:false,target:'es2022',modulePreload:false,rollupOptions:{treeshake:false,optimization:{inlineConst:false},external:ver==='128'?['three']:[],output:{format:'iife',globals:{three:'THREE'}}}}});
const o=(Array.isArray(r)?r[0]:r).output;let html=o.find(f=>f.fileName.endsWith('.html')).source,js=o.find(f=>f.type==='chunk').code,css=o.filter(f=>f.fileName.endsWith('.css')).map(f=>f.source).join('\n');
const ren=[...new Set(js.match(/\b[A-Za-z_]\w*\$\d+\b/g)||[])];if(ver==='128')console.log('renamed by bundler:',ren.join(' ')||'none');
if(hooks&&hooks!=='-'){let h=fs.readFileSync(hooks,'utf8');const names=new Set(js.match(/var state = \{([\s\S]*?)\n\};/)?.[1].match(/^\t(\w+):/gm)?.map(x=>x.trim().slice(0,-1))||[...js.matchAll(/^\s+(\w+):/gm)].map(x=>x[1]).slice(0,0));
 const sh=JSON.parse(fs.readFileSync(new URL('./state-names.json',import.meta.url)));for(const n of sh)names.add(n);
 const ast=acorn.parse(h,{ecmaVersion:2023,ranges:true});const sm=es.analyze(ast,{ecmaVersion:2022});const ms=new MagicString(h);const short=new Set();(function w(n){if(!n||typeof n.type!=='string')return;if(n.type==='Property'&&n.shorthand)short.add(n.value.start);for(const k in n){const c=n[k];Array.isArray(c)?c.forEach(w):c&&typeof c.type==='string'&&w(c)}})(ast);
 for(const s of sm.scopes)for(const q of s.references)if(!q.resolved&&names.has(q.identifier.name))ms.overwrite(q.identifier.start,q.identifier.end,(short.has(q.identifier.start)?q.identifier.name+':':'')+'state.'+q.identifier.name);
 const at=js.search(/^\s*function start\(d\) ?\{/m);if(at<0)throw new Error('no start()');js=js.slice(0,at)+'\n'+ms.toString()+'\n'+js.slice(at)}
html=html.replace(/<script type="module"[^>]*><\/script>\s*/,'').replace(/<link rel="stylesheet"[^>]*>\s*/g,'').replace('</head>',()=>'<style>'+css+'</style></head>');
js=js.replace(/Math\.random\(\) \* 0xffffffff|Math\.random\(\) \* 4294967295/g,'(window.__ur=((window.__ur||1)*16807)%2147483647)/2147483647*4294967295');
const t3=ver==='128'?'<script src="file://'+(process.env.THREE128||'/tmp/three_bn.min.js')+'"></script>':'';
html=html.replace('</body>',()=>t3+'<script>'+js.replace(/<\/script/g,'<\\/script')+'</script></body>');// the game catches mistakes and carries on; a test has to see them
html=html.replace('<head>',()=>'<head><script>{const c=console.error;console.error=(...a)=>{c(...a);if(a[0] instanceof Error)setTimeout(()=>{throw a[0]})}}</script>');
fs.writeFileSync(out,html);console.log(out,Math.round(html.length/1024)+' KB');
