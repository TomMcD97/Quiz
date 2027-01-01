# put the pool in day order: nothing clashes within a day, and little repeats from one day to the next
import json,re,random,math,sys
P=json.load(open('/home/claude/world/pool.json')); plan=json.load(open('/home/claude/world/plan.json')); days=sorted(plan); N=len(days); LV={'easy':'e','medium':'m','hard':'h'}
CT=json.load(open('/home/claude/world/info.json'))['f3']['ctry']
src=open('/home/claude/world/seed.py').read(); ns={'re':re}; exec(src[src.index('STOP=set('):src.index("K={'gk'")],ns); keys=ns['keys']; ns['WORDS']|={'legs','strings','keys','oscars','grammy','brick','rubik','chocolate','coffee','wine','sugar','giraffe','lion','volleyball'}
GEN={'south','north','sea','river','hard','jump','live','bell','red','blue','mount','air','light'}
it={}
for c,Q in P['GK'].items():
    for i,q in enumerate(Q): it[('gk',c,i)]=set(keys(q[0],q[1]))
for i,q in enumerate(P['EST']): it[('est',i)]=set(keys(q[0],q[1]))
for i,q in enumerate(P['RANK']): it[('rank',i)]=set(keys(q[0],*q[1],*[v for v in q[2] if re.fullmatch(r'(19|20)\d\d',str(v))]))
for i,q in enumerate(P['HL']): it[('hl',i)]=set(keys(q[1][0],q[1][1],q[2][0],q[2][1]))
for c in CT: it[('ctry',c)]={c.lower()}|set(w.lower() for w in c.split() if len(w)>4 and w not in('South','North','United'))
yr={('est',i):P['EST'][i][2]=='year' for i in range(len(P['EST']))}; yr.update({('rank',i):bool(re.fullmatch(r'(1[5-9]|20)\d\d',str(q[2][2]))) for i,q in enumerate(P['RANK'])}); yr.update({('hl',i):q[0]=='year' for i,q in enumerate(P['HL'])})
ans={k:(P['GK'][k[1]][k[2]][1].lower() if k[0]=='gk' else None) for k in it}
# slots: (day, kind, category, level); each holds an item; spares wait in the same bucket
slots=[]; bucket={}
for d,day in enumerate(days):
    for c,l in plan[day]: slots.append((d,('gk',c,LV[l])))
    for t in ('est','est','rank','hl','ctry'): slots.append((d,(t,)))
for c,Q in P['GK'].items():
    for i,q in enumerate(Q): bucket.setdefault(('gk',c,q[5]),[]).append(('gk',c,i))
bucket[('est',)]=[('est',i) for i in range(len(P['EST']))]; bucket[('rank',)]=[('rank',i) for i in range(len(P['RANK']))]; bucket[('hl',)]=[('hl',i) for i in range(len(P['HL']))]; bucket[('ctry',)]=[('ctry',c) for c in CT]
random.seed(7); pos={}; sl={}
for b in bucket:
    random.shuffle(bucket[b]); ss=[i for i,s in enumerate(slots) if s[1]==b]; assert len(ss)<=len(bucket[b]),(b,len(ss),len(bucket[b])); sl[b]=ss
A=[None]*len(slots); spare={}
for b,ss in sl.items():
    for j,i in enumerate(ss): A[i]=bucket[b][j]
    spare[b]=bucket[b][len(ss):]
by={}
for i,s in enumerate(slots): by.setdefault(s[0],[]).append(i)
def pair(a,b,gap):
    z=it[a]&it[b]; w=0
    if z: n=sum(.25 if k in GEN else 1 for k in z); w+= 60*min(1,n) if gap==0 else {1:6,2:4,3:2.5}.get(gap,1)*min(2,n)
    if ans[a] and ans[a]==ans[b]: w+= 60 if gap==0 else 5
    return w
def slot_cost(i):
    d=slots[i][0]; a=A[i]; t=0
    for g in range(-6,7):
        for j in by.get(d+g,()):
            if j!=i: t+=pair(a,A[j],abs(g))
    return t
def ycost(d): n=sum(1 for j in by[d] if yr.get(A[j])); return {0:3,1:0,2:0,3:5,4:30}[min(n,4)]
T=14.0; cur=None; steps=int(sys.argv[1]) if len(sys.argv)>1 else 160000; ssl=[b for b in sl for _ in range(max(1,len(sl[b])))]
for st in range(steps):
    T=14*(1-st/steps)**2+.05; b=random.choice(ssl); i=random.choice(sl[b])
    if spare[b] and random.random()<.35:
        k=random.randrange(len(spare[b])); d=slots[i][0]; o=slot_cost(i)+ycost(d); A[i],spare[b][k]=spare[b][k],A[i]; n=slot_cost(i)+ycost(d)
        if n>o and random.random()>math.exp((o-n)/T): A[i],spare[b][k]=spare[b][k],A[i]
    else:
        j=random.choice(sl[b]); 
        if i==j or slots[i][0]==slots[j][0]: continue
        d,e=slots[i][0],slots[j][0]; o=slot_cost(i)+slot_cost(j)+ycost(d)+ycost(e); A[i],A[j]=A[j],A[i]; n=slot_cost(i)+slot_cost(j)+ycost(d)+ycost(e)
        if n>o and random.random()>math.exp((o-n)/T): A[i],A[j]=A[j],A[i]
same=[(days[d],it[A[i]]&it[A[j]] or ans[A[i]]) for d in by for x,i in enumerate(by[d]) for j in by[d][x+1:] if pair(A[i],A[j],0)>0]; near=sum(pair(A[i],A[j],1)>0 for d in range(N-1) for i in by[d] for j in by[d+1]); print('clashes within a day:',same); print('links to the day before:',near,'| year questions a day:',[sum(1 for j in by[d] if yr.get(A[j])) for d in range(N)])
out={'gk':{c:[] for c in P['GK']},'est':[],'rank':[],'hl':[],'ctry':[]}
for d in range(N):
    for i in by[d]:
        a=A[i]
        if a[0]=='gk': out['gk'][a[1]].append(P['GK'][a[1]][a[2]])
        elif a[0]=='ctry': out['ctry'].append(a[1])
        else: out[a[0]].append(P[a[0].upper()][a[1]])
for b,L in spare.items():
    for a in L:
        if a[0]=='gk': out['gk'][a[1]].append(P['GK'][a[1]][a[2]])
        elif a[0]=='ctry': out['ctry'].append(a[1])
        else: out[a[0]].append(P[a[0].upper()][a[1]])
json.dump(out,open('/home/claude/world/daily_world.json','w'),ensure_ascii=False); print({c:len(v) for c,v in out['gk'].items()},{k:len(out[k]) for k in ('est','rank','hl','ctry')})
