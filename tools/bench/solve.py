# solve.py page secs rounds seeds out.json : finds the damage factor that puts every gun of a stage on the same level
import json,sys,time
from playwright.sync_api import sync_playwright
F,SEC,RN,SEEDS,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
K=['near','mid','far','pack','crates'];W=dict(near=.25,mid=.3,far=.15,pack=.15,crates=.15)
U=dict(slow=.07,leech=.12,knock=.03,pull=.05)
UT=dict(freezer=.07,jelly=.07,blizzard=.07,glacier=.07,freezeray=.09,vampire=.12,hangover=.14,hermit=.06,duck=.03,blackhole=.05,crab=.03,compass=.04,thermidor=.03,windrose=.05,lance=.04,lighthouse=.06,mower=.04,seed=.03,storm=.05,weed=.05,pinata=.04)
CAP=dict(near=1.6,mid=1.5,far=1.5,pack=1.45,crates=1.3)
fair=json.load(open(sys.argv[6])) if len(sys.argv)>6 else {}
def med(v):v=sorted(v);n=len(v);return (v[n//2]+v[(n-1)//2])/2
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    g=b.new_page(viewport={'width':300,'height':200});g.set_default_timeout(580000);er=[];g.on('pageerror',lambda e:er.append(str(e)[:300]));g.add_init_script("const q=requestAnimationFrame;window.requestAnimationFrame=f=>window.__stop?0:q(f)");g.goto('file://'+F);g.wait_for_timeout(2500);g.click('#play');g.wait_for_timeout(700);g.evaluate("window.__stop=1");g.wait_for_timeout(200)
    T={t:json.loads(g.evaluate("s=>__ev(s)","JSON.stringify(Object.keys(CL).filter(k=>CL[k].t===%d&&k!=='truck'&&k!=='gunship'))"%t)) for t in (1,2,3)}
    for rd in range(RN+1):
        g.evaluate("s=>__ev(s)","for(const k in FAIR)delete FAIR[k];Object.assign(FAIR,%s);tuneGuns();1"%json.dumps(fair))
        allr={}
        for t,ids in T.items():
            acc={i:{k:0 for k in K} for i in ids}
            for e in (55,110):
                for sd in range(SEEDS):
                    r=json.loads(g.evaluate("([a,b,e,s])=>__arena(a,b,e,s)",[ids,SEC,e,11+sd*97+rd*7]))
                    m={k:med([v[k] for v in r.values()]) or 1 for k in K}
                    for i in ids:
                        for k in K:acc[i][k]+=r[i][k]/m[k]/(2*SEEDS)
            for i in ids:
                a=acc[i];a['score']=sum(W[k]*min(CAP[k],a[k]) for k in K)*(1+UT.get(i,0));a['t']=t
            allr.update(acc)
            print('== round',rd,'stage',t,'spread of scores %.0f–%.0f %%'%(100*min(a['score'] for a in acc.values()),100*max(a['score'] for a in acc.values())),er[:1])
            if rd in (0,RN):
                for i,a in sorted(acc.items(),key=lambda kv:-kv[1]['score']):print('  %-10s %3d%%  '%(i,100*a['score'])+'  '.join('%s %3d%%'%(k,100*a[k]) for k in K)+'   x%.2f'%fair.get(i,1),flush=True)
        json.dump(dict(fair=fair,res=allr),open(OUT,'w'))
        if rd<RN:
            import math
            for t in T:
                ids=T[t]
                f={i:fair.get(i,1)*(1/max(.05,allr[i]['score']))**.85 for i in ids}
                gm=math.exp(sum(math.log(v) for v in f.values())/len(f))
                for i in ids:fair[i]=round(max(.5,min(2.2,f[i]/gm)),3)
    b.close()
print(json.dumps(fair))
