import re
h=open('/home/claude/swell/index.html',encoding='utf8').read()
css=[m.group(1).strip('\n') for m in re.finditer(r'<style>([\s\S]*?)</style>',h)]
names=['base','menus','hud','settings','tree','mobile','pc']
import os;os.makedirs('src/styles',exist_ok=True)
for n,c in zip(names,css): open(f'src/styles/{n}.css','w').write(c+'\n')
s0=re.findall(r'<script>([\s\S]*?)</script>',h)[0]
a=s0.index('(function(){')+len('(function(){');b=s0.rindex('window.SwellAssets=');body=s0[a:b];exp=s0[b+len('window.SwellAssets='):s0.index('};',b)+1]
hd=s0[s0.index('/*'):s0.index('*/')+2]
open('src/world/assets.ts','w').write("import * as THREE from 'three';\n\n"+hd.replace('(Three.js r128, UMD build)','(Three.js)').replace('SwellAssets.','SA.')+'\n'+body.strip('\n')+'\nexport const SA:any='+exp+';\n')
b=re.sub(r'<style>[\s\S]*?</style>\n?','',h);b=re.sub(r'<script[^>]*src="https://cdnjs[^>]*></script>\n?','',b);parts=re.split(r'<script>[\s\S]*?</script>\n?',b);print(len(parts),[len(p) for p in parts])
b=parts[0]+parts[1]+'<script type="module" src="/src/main.ts"></script>\n'+''.join(parts[2:])
open('index.html','w').write(b)
m=open('src/main.ts').read();open('src/main.ts','w').write(''.join(f"import './styles/{n}.css';\n" for n in names)+m)
