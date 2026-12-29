"""Ada32: ocho particiones reproducibles del control de imagen DLLS532."""
import os
from concurrent.futures import ProcessPoolExecutor
import numpy as np
def worker(k):
 rng=np.random.default_rng(32+k)
 total=0;peak=0
 for batch in range(8):
  ce,iz,de,ar,ab=rng.random((5,16384,3),dtype=np.float32)*2**(k-3)
  if batch==0:iz=de=ar=ab=ce
  if batch==1:de=ce;iz=ce*0
  if batch==2:ar=ab=ce*0
  lo=np.minimum.reduce([ce,iz,de,ar,ab]);hi=np.maximum.reduce([ce,iz,de,ar,ab])
  def luma(x):return (.2126*x[:,0]+.7152*x[:,1]+.0722*x[:,2])[:,None]
  gx=luma(abs(iz-de));gy=luma(abs(ar-ab));p=(gy+.005)/(gx+gy+.01)
  mean=((ar+ab)*(1-p)+(iz+de)*p)*.5
  r=luma(hi-lo)/(.02+luma(hi))
  u=np.clip((r-.28)/.58,0,1)
  force=(.30+.125*batch/7)*(1-.78*u*u*(3-2*u))
  lim=np.minimum(.12*ce,(hi-lo)*.20)
  adj=np.clip(np.clip((ce-mean)*force,-lim,lim),lo-ce,hi-ce)
  out=ce+adj
  assert np.isfinite(out).all() and (out>=lo-2e-6).all() and (out<=hi+2e-6).all()
  if not batch:assert np.array_equal(out,ce)
  total+=len(out);peak=max(peak,float(abs(adj).max()))
 return os.getpid(),total,peak
if __name__=='__main__':
 with ProcessPoolExecutor(max_workers=min(8,os.cpu_count() or 1)) as pool:
  results=list(pool.map(worker,range(8)))
 print('Ada32 CPU',len(set(x[0] for x in results)),sum(x[1] for x in results),'muestras RGB verificadas')
