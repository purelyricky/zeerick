import math, search as S
S.A,S.F0,S.K,S.L0,S.DIST,S.FIX,S.FR=(-80,30),12,0.4,50,350,100,150
S.H=lambda t: 40+300*max(0.0,math.sin(math.radians((t-15)*2)))
pts=[(x*1.0,y*1.0) for x in range(10,47) for y in range(-10,36) if math.hypot(x,y)<=45]
for STOP in (1900,2000,2100,2200):
    for LMAX in (118,121,124,130):
        S.LMAX=LMAX
        R={p:S.check(*p,STOP=STOP) for p in pts}
        for r in R.values(): r.pop('oneout')
        ok=[p for p in pts if all(R[p].values())]
        only={k:sum(1 for p in pts if [kk for kk,v in R[p].items() if not v]==[k]) for k in ['static','hold','stop','len']}
        print(STOP,LMAX,len(ok),only)
