import math, random, search as S
random.seed(7)
pts=[(x,y) for x in range(-20,47,3) for y in range(-36,49,3) if 12<=math.hypot(x,y)<=45]
best=(0,0)
for it in range(900):
    A=random.choice([(-80,45),(-75,55),(-80,30),(-65,70),(-90,20)])
    K=random.choice([0.4,0.5,0.6]); F0=random.choice([8,10,12]); STOP=random.choice([1900,2100,2400]); LMAX=random.choice([120,125,130])
    FIX=random.choice([100,150,250,350,450]); HP=random.choice([120,180,240,300]); FR=random.choice([100,150,200]); DIST=random.choice([200,250,300,350])
    S.A,S.F0,S.K,S.L0,S.LMAX,S.DIST,S.FIX,S.FR=A,F0,K,50,LMAX,DIST,FIX,FR
    S.H=lambda t,HP=HP: 40+HP*max(0.0,math.sin(math.radians((t-15)*2)))
    R=[S.check(*p,STOP=STOP) for p in pts]
    n=sum(1 for r in R if all(r.values()))
    if not 4<=n<=30: continue
    w={k:sum(1 for r in R if all(v for kk,v in r.items() if kk!=k)) for k in R[0]}
    extra=sum(1 for k,v in w.items() if v>n)
    key=(extra,min(w['static']-n,8)+min(w['hold']-n,8)+min(w['stop']-n,8))
    if w['static']>n and w['hold']>n and key>best:
        best=key; print(it,A,K,F0,STOP,LMAX,FIX,HP,FR,DIST,n,w,flush=True)
