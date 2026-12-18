"""Bilateral two-port calculations on the original frequency grid only."""
import hashlib
from pathlib import Path
import numpy as np
import skrf as rf
import pandas as pd
from scipy.optimize import least_squares
F0=1.9e9
HASH='9b87bc24f24d02053f61d944e928a7cc8cedeEce131cac2e7f060bed5a3015a7'.lower()
def device(path='models/bfu.s2p'):
    blob=Path(path).read_bytes()
    if hashlib.sha256(blob).hexdigest()!=HASH: raise ValueError('Unverified model digest')
    lines=blob.decode().splitlines()
    assert next(x.strip() for x in lines if x.startswith('#'))=='# MHz S MA R 50'
    assert any('S11-mag  S11-arg   S21-mag  S21-arg   S12-mag' in l for l in lines)
    a=np.array([list(map(float,l.split())) for l in lines if len(l.split())==9 and l[0]!='!'])
    n=rf.Network(path)
    assert n.noisy and np.allclose(n.z0,50) and len(a)==len(n.f)==37 and np.all(np.diff(n.f)>0)
    assert n.f.min()==400e6 and n.f.max()==2e9 and F0 in n.f and np.array_equal(n.f,n.noise_freq.f)
    assert np.allclose(a[:,0]*1e6,n.f)
    check=a[:,1::2]*np.exp(1j*np.deg2rad(a[:,2::2]))
    assert np.allclose(check,n.s.transpose(0,2,1).reshape(-1,4))
    return n

def stability(s):
    a,b,c,d=s.reshape(-1,4).T
    delta=a*d-b*c
    k=(1-abs(a)**2-abs(d)**2+abs(delta)**2)/(2*abs(b*c))
    mu=(1-abs(a)**2)/(abs(d-delta*a.conj())+abs(b*c))
    mup=(1-abs(d)**2)/(abs(a-delta*d.conj())+abs(b*c))
    return delta,k,mu,mup
def db(s):return 20*np.log10(abs(s))
def noise(n,g):
    return 10*np.log10(n.nfmin+4*n.rn/50*abs(g-n.g_opt)**2/((1-abs(g)**2)*abs(1+n.g_opt)**2))
def matching(f,x,r,q=1,reverse=False):
    # from a 50 ohm termination: series reactance, shunt susceptance, series R, device
    # x is normalized to 50 ohm or 1/50 S at F0
    a,b=x
    h=f/F0
    z=abs(a)*(1/(45*q) if a>=0 else 1/(120*q))+1j*a*(h if a>=0 else 1/h)
    y=abs(b)*(1/(120*q) if b>=0 else 1/(45*q))+1j*b*(h if b>=0 else 1/h)
    A=1+0*z if reverse else 1+z*y; B=z+A*r/50; C=y; D=(1+z*y if reverse else 1)+C*r/50
    denom=A+B+C+D
    return np.array([[(A+B-C-D)/denom,2/denom],[2/denom,(-A+B-C+D)/denom]]).transpose(2,0,1)
def join(a,b):
    aa,ab,ac,ad=a.reshape(-1,4).T
    ba,bb,bc,bd=b.reshape(-1,4).T
    den=1-ad*ba
    return np.stack([aa+ab*ba*ac/den,ab*bb/den,ac*bc/den,bd+bc*ad*bb/den],axis=-1).reshape(-1,2,2)
def cascade(n,x,r,q=1):
    l=matching(n.f,x[:2],r,q,True)
    t=matching(n.f,x[2:],r,q)[:,::-1,::-1]
    return join(join(l,n.s),t),l,t
def optimize(n,r,wide):
    use=n.f>=1.5e9 if wide else n.f==F0
    def fun(x):
        s,*_=cascade(n,x,r)
        w=s[use]
        return np.r_[abs(w[:,0,0]),abs(w[:,1,1])]
    best=None
    for seed in np.random.default_rng(79).uniform(-2,2,(12,4)):
        out=least_squares(fun,seed,bounds=(-5,5),max_nfev=240)
        if best is None or best.cost>out.cost:best=out
    return best.x
def parts(x):
    result=[]
    for j,u in enumerate(x):
        w=2*np.pi*F0
        if u==0: result.append(('open',0));continue
        if j%2==0: result.append(('series L nH',u*50/w*1e9) if u>0 else ('series C pF',-1e12/(u*50*w)))
        else:result.append(('shunt C pF',u/50/w*1e12) if u>0 else ('shunt L nH',-50/(u*w)*1e9))
    return result
def frame(n,s,g):
    delta,k,mu,mp=stability(s)
    return pd.DataFrame(dict(MHz=n.f/1e6,K=k,mu=mu,mu_prime=mp,abs_delta=abs(delta),
        unconditional=(k>1)&(abs(delta)<1),GT_dB=db(s[:,1,0]),RL_in_dB=-db(s[:,0,0]),RL_out_dB=-db(s[:,1,1]),
        transistor_NF_dB=noise(n,g)))
def study():
    n=device(); i=np.where(n.f==F0)[0][0]
    d,k,*_=stability(n.s)
    assert np.allclose(k,n.stability)
    bare=frame(n,n.s,np.zeros(len(n.f)))
    print(n.s[i],d[i],k[i],n.g_opt[i],n.rn[i],n.nfmin_db[i])
    for row in range(2):
        for col in range(2):
            key=f'S{row+1}{col+1}'
            bare[key+'_dB']=db(n.s[:,row,col])
            bare[key+'_deg']=np.angle(n.s[:,row,col],deg=True)
    bare.to_csv('data/bare.csv',index=False)
    mc=[]; components=[]; networks={}
    for name,r,wide in [('focus',4,False),('wide',12,True)]:
        opt=optimize(n,r,wide)
        print('Continuous solution, not implemented',name,parts(opt))
        # Snap to coarse realizable values. Drop the 0.059 pF shunt in focus.
        w=2*np.pi*F0
        x=np.array([w*1.7e-9/50,50*w*1.8e-12,w*4.2e-9/50,50*w*.3e-12] if wide else
                   [-1/(w*2.9e-12*50),-50/(w*2.7e-9),w*5.1e-9/50,0.])
        print(name,r,x,parts(x))
        for j,(label,value) in enumerate(parts(x)):
            components.append(dict(design=name,side='input' if j<2 else 'output',element=label,value=value,normalized=x[j],series_damping_ohm_per_side=r))
        s,l,t=cascade(n,x,r)
        # independent network connection and bilateral gain
        check=rf.Network(frequency=n.frequency,s=l,z0=50)**rf.Network(frequency=n.frequency,s=n.s,z0=50)**rf.Network(frequency=n.frequency,s=t,z0=50)
        assert np.allclose(s,check.s,rtol=1e-8)
        networks[name]=(s,l,t)
        df=frame(n,s,l[:,1,1])
        df['ideal_Q_GT_dB']=db(cascade(n,x,r,1e9)[0][:,1,0])
        df.to_csv('data/'+name+'.csv',index=False)
        print(df.iloc[i].to_dict(),df.loc[(df.RL_in_dB>=10)&(df.RL_out_dB>=10)&(df.GT_dB>=df.GT_dB.iloc[i]-3),'MHz'].tolist())
        for trial,var in enumerate(np.random.default_rng(189).uniform(.95,1.05,(250,5))):
            vals=x*np.where(x>=0,var[:4],1/var[:4])
            a=cascade(n,vals,r*var[4])[0]
            mc.append(dict(design=name,trial=trial,GT_dB=db(a[i,1,0]),RL_in_dB=-db(a[i,0,0]),RL_out_dB=-db(a[i,1,1]),min_mu=stability(a)[2].min()))
    pd.DataFrame(mc).to_csv('data/tolerance.csv',index=False)
    pd.DataFrame(components).to_csv('data/matching.csv',index=False)
    return n,networks
if __name__=='__main__': study()



