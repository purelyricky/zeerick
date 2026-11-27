import math, search as S
S.A,S.F0,S.K,S.L0,S.LMAX,S.DIST,S.FIX,S.FR=(-80,30),12,0.4,50,130,350,100,150
S.H=lambda t: 40+300*max(0.0,math.sin(math.radians((t-15)*2)))
STOP=2400
def ev(p,**kw):
    c=S.check(*p,STOP=STOP,**kw); c.pop('oneout'); return c
pts=[(x*0.5,y*0.5) for x in range(-40,93) for y in range(-72,97) if 12<=math.hypot(x*0.5,y*0.5)<=45]
R={p:ev(p) for p in pts}
ok=[p for p in pts if all(R[p].values())]
print('feasible',len(ok),'x',min(p[0] for p in ok),max(p[0] for p in ok),'y',min(p[1] for p in ok),max(p[1] for p in ok))
for y in range(46,-30,-3):
    row=''
    for x in range(10,46,1):
        c=R.get((x,y))
        if c is None: row+=' '; continue
        f=[k[0] for k,v in c.items() if not v]
        row+='#' if not f else (f[0].upper() if len(f)==1 else '.')
    print('%4d %s'%(y,row))
# deepest feasible point
bad=[p for p in pts if p not in set(ok)]
deep=max(ok,key=lambda p:min(math.dist(p,q) for q in bad))
print('deep',deep,min(math.dist(deep,q) for q in bad))
for k in ['static','hold','stop','len','boss']:
    only=[p for p in pts if [kk for kk,v in R[p].items() if not v]==[k]]
    if only:
        far=max(only,key=lambda p:min(math.dist(p,q) for q in ok))
        print('only',k,len(only),far,round(min(math.dist(far,q) for q in ok),2))
for name,kw in [('nofactors',dict(static=(1,1,1))),('theory_all',dict(static=(3,3,1.5))),('nominal',dict(f=0))]:
    s=[p for p in pts if all(ev(p,**kw).values())]
    wrong=[p for p in s if p not in set(ok)]
    print(name,len(s),'wrong',len(wrong), max(wrong,key=lambda p:min(math.dist(p,q) for q in ok)) if wrong else None)
