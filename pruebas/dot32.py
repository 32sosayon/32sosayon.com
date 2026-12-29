import numpy as np,os,time,json
from concurrent.futures import ProcessPoolExecutor
def run(k):
 j=np.arange(k,31*36*56*51,100)
 g=(j//102816)/1000; net=np.maximum(0,(j//2856)%36+20-(j//51)%56)*.0032
 inv=(j%51)/1000
 base=np.full(j.shape,10**1.3); n=np.ones_like(base);bank=base*0
 streak=np.zeros(len(j),int); win=streak+101
 error=0.
 for year in range(1,101):
  base*=1+g
  gross=base+n*net
  slots=np.minimum(n,32-n)
  cost=np.minimum(gross*inv,np.maximum(0,slots*3000-bank)/8760)
  p=gross-cost
  avail=bank+cost*8760
  new=np.minimum(slots,np.floor((avail+1e-8)/3000))
  n+=new
  left=np.maximum(0,avail-new*3000)
  error=max(error,float(abs((gross-p)*8760+bank-left-new*3000).max()))
  bank=left
  streak=(streak+1)*(p>=10**1.4)
  win=np.where((win==101)&(streak>=3),year,win)
 assert error<1e-6 and n.max()<=32
 mask=(j//51==((10*36+20)*56+12))
 return [os.getpid(),len(j),int(sum(win<=100)),error,dict(zip((j[mask]%51).tolist(),win[mask].tolist()))]
if __name__=='__main__':
 t=time.perf_counter()
 with ProcessPoolExecutor(9) as pool:r=list(pool.map(run,range(100)))
 a={i:v for s in r for i,v in s[4].items()}
 data=dict(procesos=len(set(s[0] for s in r)),lotes=len(r),segundos=round(time.perf_counter()-t,2),planes=sum(s[1] for s in r),exitos=sum(s[2] for s in r),error=max(s[3] for s in r),base=a[15],optimo=min(a.values()),inversion=min(i for i,v in a.items() if v==min(a.values()))/10)
 assert data['exitos']==1473030+1473015 and len(a)==51 and data['optimo']==14
 print(data);json.dump(data,open('resultado.json','w'))
