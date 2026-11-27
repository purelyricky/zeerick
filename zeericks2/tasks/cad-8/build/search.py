import math, itertools
A=(-70.0,40.0)
F0,K,L0,LMAX=6.0,0.25,50.0,115.0
TH=[i for i in range(0,91,3)]
H=lambda t: 40+ (0 if t<30 else 200*math.sin(math.radians((t-30)*1.5)))   # peaks mid travel
FR,FIX,DIST=150.0,90.0,330.0
def ev(px,py,th,f):
    c,s=math.cos(math.radians(th)),math.sin(math.radians(th))
    x,y=c*px-s*py,s*px+c*py
    dx,dy=A[0]-x,A[1]-y; L=math.hypot(dx,dy)
    F=F0*(1+0.15*f)+K*(1+0.10*f)*(L-L0)
    M=F*(x*A[1]-y*A[0])/L
    u=max(0,min(1,-(x*dx+y*dy)/L**2)); d=math.hypot(x+u*dx,y+u*dy)
    return M,L,d
def check(px,py,static=(2.0,3.0,1.35),f=-1,STOP=1900):
    sv,hv,sf=static
    r={}
    mins=[ev(px,py,t,f)[0] for t in TH]
    r['static']=all(2*m>=sv*FR+hv*H(t)+sf*FIX for m,t in zip(mins,TH))
    r['oneout']=all(m>=FR+H(t)+FIX for m,t in zip(mins,TH))
    r['hold']=2*mins[-1]>=3.0*DIST
    r['stop']=2*ev(px,py,90,1)[0]<=STOP
    r['len']=all(ev(px,py,t,0)[1]<=LMAX and ev(px,py,t,0)[1]>=L0+3 for t in TH)
    r['boss']=all(ev(px,py,t,0)[2]>=12.0 for t in TH)
    return r
if __name__=="__main__":
    pts=[(x*0.5,y*0.5) for x in range(-40,101) for y in range(-100,101)]
    for STOP in (1500,1700,1900,2100):
        ok=[p for p in pts if all(check(*p,STOP=STOP).values())]
        print('STOP',STOP,'feasible',len(ok))
        if ok:
            rs=[math.hypot(*p) for p in ok]; ph=[math.degrees(math.atan2(p[1],p[0])) for p in ok]
            print(' r',min(rs),max(rs),'phi',min(ph),max(ph))
    # which constraint binds
    for k in ['static','oneout','hold','stop','len','boss']:
        n=sum(1 for p in pts if all(v for kk,v in check(*p).items() if kk!=k))
        print('without',k,n)
