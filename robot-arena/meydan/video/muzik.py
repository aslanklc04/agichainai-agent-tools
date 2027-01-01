import numpy as np
from scipy.signal import fftconvolve,butter,sosfilt
from scipy.io import wavfile
sr=48000;bar=2.5;T=28.0;n=int(sr*(T+3));L=np.zeros(n);R=np.zeros(n);rg=np.random.default_rng(7)
f=lambda m:440*2**((m-69)/12)
def ek(b,t,s,g,p=0.0):
    i=int(t*sr);s=s[:max(0,n-i)];b[0][i:i+len(s)]+=s*g*np.cos((p+1)*np.pi/4);b[1][i:i+len(s)]+=s*g*np.sin((p+1)*np.pi/4)
def lp(x,c,o=2): return sosfilt(butter(o,c/(sr/2),output='sos'),x)
B=(L,R);AK=[[50,57,61,64,66],[47,54,57,62,66],[43,55,59,62,66],[45,52,57,61,64]]
def ped(m,d):
    t=np.arange(int(sr*d))/sr;s=sum(2*((t*f(m)*(1+x)+rg.random())%1)-1 for x in(-.004,0,.0045));e=np.minimum(1,t/.7)*np.minimum(1,np.maximum(0,(d-t)/.9));return lp(s,950)*e
def tel(m,d=1.6,br=.5):
    N=int(sr/f(m));y=np.zeros(int(sr*d));buf=lp(rg.uniform(-1,1,N),5200);y[:N]=buf
    from scipy.signal import lfilter
    a=np.zeros(N+2);a[0]=1;a[N]=-.5*.995;a[N+1]=-.5*.995;x=np.zeros(len(y));x[:N]=buf;y=lfilter([1],a,x);t=np.arange(len(y))/sr;return y*np.minimum(1,(d-t)/.15)
for b in range(12):
    a=AK[b%4];t0=b*bar
    if t0>=T: break
    for i,m in enumerate(a[1:]): ek(B,t0,ped(m,bar+.8),.045,(-.6,-.2,.2,.6)[i])
    t=np.arange(int(sr*(bar+.1)))/sr;ek(B,t0,np.tanh(1.4*np.sin(2*np.pi*f(a[0]-12 if a[0]>45 else a[0])*t))*np.minimum(1,t/.02)*np.exp(-t*.9),.17)
    st=[0,2,3,1,4,3,2,4]
    for k in range(8):
        if b==0 and k<4: continue
        m=a[st[(k+b)%8]]+12;ek(B,t0+k*bar/8,tel(m),.23*(1 if k%2==0 else .7),(-.5,.5)[k%2])
    if b>=2 and t0<T-4:
        for k in range(4):
            t=np.arange(int(sr*.3))/sr
            if k%2==0: ek(B,t0+k*bar/4,np.sin(2*np.pi*(48*t+34*(1-np.exp(-t*32))/32*3))*np.exp(-t*13),.42)
            h=rg.normal(size=int(sr*.07));h=h-lp(h,6500);ek(B,t0+(k+.5)*bar/4,h*np.exp(-np.arange(len(h))/sr*60),.055,.25)
for t in(4.5,8.0,11.5,15.0,19.5,23.0):
    m=[78,81,83,85,81,86][int([4.5,8.0,11.5,15.0,19.5,23.0].index(t))];x=np.arange(int(sr*2))/sr;ek(B,t,(np.sin(2*np.pi*f(m)*x)+.3*np.sin(2*np.pi*f(m)*2.76*x)*np.exp(-x*5))*np.exp(-x*2.4),.05)
ir=rg.normal(size=(2,int(sr*2.2)))*np.exp(-np.arange(int(sr*2.2))/sr*2.8);o=[]
for c,i in zip(B,ir): w=fftconvolve(c,lp(i,4200))[:n];o.append(c+w*(.22*np.abs(c).max()/np.abs(w).max()))
x=np.array(o).T[:int(sr*T)];x/=np.abs(x).max();x=np.tanh(x*1.3)*.72;e=np.ones(len(x));e[-int(sr*2.2):]=np.linspace(1,0,int(sr*2.2))**1.5;x*=e[:,None]
wavfile.write('muzik.wav',sr,(x*32767).astype(np.int16))
