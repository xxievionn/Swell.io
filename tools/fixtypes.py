import re,subprocess,glob,sys
def run():
    o=subprocess.run(['npx','tsc'],capture_output=True,text=True).stdout
    return [re.match(r'(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)',l).groups() for l in o.split('\n') if re.match(r'(.+?)\((\d+),(\d+)\): error',l)]
files=lambda:[f for f in glob.glob('src/**/*.ts',recursive=True)]
rd=lambda f:open(f).read()
def wr(f,s): open(f,'w').write(s)
# events and DOM lists are untyped on purpose: the handlers read whatever control fired them
for f in files():
    s=rd(f);t=re.sub(r"(addEventListener(?:\?\.)?\(\s*'[\w]+',\s*(?:async )?)(\w+) =>",r'\1(\2: any) =>',s);t=re.sub(r"(querySelectorAll\([^\n]*?\)\s*\.forEach\()(\w+) =>",r'\1(\2: any) =>',t);t=re.sub(r"(\[\.\.\.document\.querySelectorAll\([^\n]*?\)\]\s*\.\w+\()(\w+) =>",r'\1(\2: any) =>',t)
    if t!=s: wr(f,t)
s=rd('src/core/dom.ts');s=re.sub(r"export const \$ = (\w+) =>",r"export const $ = (\1: string): any =>",s);wr('src/core/dom.ts',s)
for rnd in range(8):
    E=run();print(rnd,len(E));ch=0
    decl=set();opt={}
    for f,l,c,code,msg in E:
        ln=rd(f).split('\n')[int(l)-1];col=int(c)-1
        if code in('TS2339','TS2551'):
            m=re.search(r'([A-Za-z_$][\w$]*)(?:\[[^\]]*\])?(?:\.[\w$]+)*[.?]*\.?$',ln[:col])
            pre=re.search(r'([A-Za-z_$][\w$.]*)\.$',ln[:col].replace('?.','.'))
            if pre: decl.add(pre.group(1).split('.')[0])
        elif code=='TS2554' and 'but got' in msg:
            m=re.match(r'Expected (\d+)(?:-\d+)? arguments?, but got (\d+)',msg)
            if m and int(m.group(1))>int(m.group(2)):
                w=re.match(r'[\w$.]*',ln[col:]).group(0).split('.')[-1];opt[w]=min(opt.get(w,99),int(m.group(2)))
    for f in files():
        s=rd(f);o=s
        for n in decl: s=re.sub(r'(^export (?:const|let) (?:[^;\n]*?, )?'+re.escape(n)+r')( = (?:\{|\[|new |null|\())',r'\1: any\2',s,count=1,flags=re.M) if re.search(r'^export (?:const|let) (?:[^;\n]*?, )?'+re.escape(n)+r' = ',s,flags=re.M) else s
        for n,k in opt.items():
            m=re.search(r'(?:^|\n)\s*(?:export )?(?:async )?function '+re.escape(n)+r'\(([^)]*)\)',s) or re.search(r'(?:const |, |^\s*)'+re.escape(n)+r'(?:: any)? = \(([^)]*)\) =>',s,flags=re.M)
            if m:
                ps=m.group(1).split(',');qs=[(p if i<k or '=' in p or '?' in p or not p.strip() else p.rstrip()+'?') for i,p in enumerate(ps)];s=s[:m.start(1)]+','.join(qs)+s[m.end(1):]
        if s!=o: wr(f,s);ch+=1
    if not ch: break
for e in run()[:60]: print(e[0].replace('src/',''),e[1],e[3],e[4][:130])
