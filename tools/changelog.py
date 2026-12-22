import sys,subprocess
v,title=sys.argv[1],sys.argv[2];body=sys.stdin.read().strip()
t=subprocess.run("TZ=America/Los_Angeles date '+%b %-d, %-I:%M %p'",shell=True,capture_output=True,text=True).stdout.strip()
p=__import__('pathlib').Path(__file__).resolve().parent.parent/'CHANGELOG.md';s=open(p).read();i=s.index('## v');s=s[:i]+f"## v{v} · {t} — {title}\n{body}\n\n"+s[i:];open(p,'w').write(s)
