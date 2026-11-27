import math, random, search as S
random.seed(3)
pts=[(x,y) for x in range(-30,51,2) for y in range(-50,51,2) if 12<=math.hypot(x,y)<=45]
res=[]
for it in range(1500):
    A=random.choice([(-70,40),(-80,30),(-60,55),(-75,55),(-90,20),(-80,45),(-65,70)])
    K=random.choice([0.4,0.5,0.6]); F0=random.choice([8,10,12]); STOP=random.choice([1900,2100,2400,2700]); LMAX=random.choice([115,120,125])
    FIX=random.choice([150,250,350]); HP=random.choice([60,120,200]); FR=random.choice([100,150,200]); DIST=random.choice([300,380,450,520])
    S.A,S.F0,S.K,S.L0,S.LMAX,S.DIST,S.FIX,S.FR=A,F0,K,50,LMAX,DIST,FIX,FR
    S.H=lambda t,HP=HP: 40+(0 if t<30 else HP*math.sin(math.radians((t-30)*1.5)))
    R=[S.check(*p,STOP=STOP) for p in pts]
    ok=[p for p,r in zip(pts,R) if all(r.values())]
    if not 8<=len(ok)<=60: continue
    n=len(ok)
    w={k:sum(1 for r in R if all(v for kk,v in r.items() if kk!=k)) for k in R[0]}
    extra=sum(1 for k,v in w.items() if v>n)
    res.append((extra,sum(min(v-n,6) for v in w.values()),it,A,K,F0,STOP,LMAX,FIX,HP,FR,DIST,n,w,ok[len(ok)//2]))
res.sort(reverse=True)
for r in res[:6]: print(r)
