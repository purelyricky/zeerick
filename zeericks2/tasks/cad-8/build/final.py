import math
A=(-80.0,30.0); F0,K,L0,LMAX,STOP=12.0,0.4,50.0,122.5,1950.0
HAR=[(0,40),(15,40),(30,190),(45,300),(60,340),(75,300),(90,190)]
BOX=(-35,-5,48,62)
def H(t):
    for (a,va),(b,vb) in zip(HAR,HAR[1:]):
        if a<=t<=b: return va+(vb-va)*(t-a)/(b-a)
def ev(p,t,f):
    c,s=math.cos(math.radians(t)),math.sin(math.radians(t))
    x,y=c*p[0]-s*p[1],s*p[0]+c*p[1]; dx,dy=A[0]-x,A[1]-y; L=math.hypot(dx,dy)
    F=F0*(1+.15*f)+K*(1+.1*f)*(L-L0)
    u=max(0,min(1,-(x*dx+y*dy)/L**2))
    return F*(x*A[1]-y*A[0])/L, L, math.hypot(x+u*dx,y+u*dy), (x,y)
def boxdist(q):
    return math.hypot(max(BOX[0]-q[0],0,q[0]-BOX[1]),max(BOX[2]-q[1],0,q[1]-BOX[3]))
def travel(p):
    worst=1e9
    for t in range(0,91,2):
        x,y=ev(p,t,0)[3]
        for i in range(21):
            u=i/20; worst=min(worst,boxdist((u*x,u*y))-(8+(5-8)*u))
    return worst
def check(p,static=(2.0,3.0,1.35),f=-1):
    th=range(0,91,3)
    r={}
    r['static']=all(2*ev(p,t,f)[0]>=static[0]*150+static[1]*H(t)+static[2]*100 for t in th)
    r['hold']=2*ev(p,90,f)[0]>=3*350
    r['stop']=2*ev(p,90,1 if f<0 else f)[0]<=STOP
    r['len']=all(53<=ev(p,t,0)[1]<=LMAX for t in th)
    r['boss']=all(ev(p,t,0)[2]>=12 for t in th)
    r['travel']=travel(p)>=2
    return r
pts=[(x*0.5,y*0.5) for x in range(16,93) for y in range(-30,71) if math.hypot(x*.5,y*.5)<=45]
R={p:check(p) for p in pts}
ok=[p for p in pts if all(R[p].values())]
bad=[p for p in pts if p not in set(ok)]
def depth(p,S): return min(math.dist(p,q) for q in S)
print('feasible',len(ok),'deepest',max(ok,key=lambda p:depth(p,bad)),max(depth(p,bad) for p in ok))
okset=set(ok)
for k in ['static','hold','stop','len','boss','travel']:
    only=[p for p in pts if [kk for kk,v in R[p].items() if not v]==[k]]
    best=max(only,key=lambda p:depth(p,[q for q in pts if k in [] or R[q][k]])) if only else None
    print('only',k,len(only),best,best and round(depth(best,[q for q in pts if R[q][k]]),2),best and {kk:vv for kk,vv in R[best].items() if not vv})
# spread valid points with some depth
inner=[p for p in ok if depth(p,bad)>=0.7]
for key in (lambda p:p[0],lambda p:-p[0],lambda p:p[1],lambda p:-p[1]):
    print('valid',min(inner,key=key))
