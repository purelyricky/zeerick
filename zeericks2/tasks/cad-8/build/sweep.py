import math, search as S
def run(A,F0,K,L0,LMAX,STOP,DIST,step=2):
    S.A,S.F0,S.K,S.L0,S.LMAX,S.DIST=A,F0,K,L0,LMAX,DIST
    pts=[(x,y) for x in range(-30,51,step) for y in range(-50,51,step) if 12<=math.hypot(x,y)<=45]
    R=[S.check(*p,STOP=STOP) for p in pts]
    n=lambda skip: sum(1 for r in R if all(v for k,v in r.items() if k!=skip))
    return n(None), {k:n(k) for k in R[0]}
res=[]
for A in [(-70,40),(-80,30),(-60,55),(-75,55),(-90,20)]:
  for K in (0.3,0.4,0.5):
    for F0 in (6,10):
      for STOP in (1900,2100,2400):
        n,w=run(A,F0,K,50,125,STOP,330,3)
        if n:
            extra=sum(1 for k,v in w.items() if v>n)
            res.append((extra,-abs(n-25),A,K,F0,STOP,n,w))
res.sort(reverse=True)
for r in res[:8]: print(r)
