import test from "node:test";
import assert from "node:assert/strict";
import { FrameCapture, summarize } from "../src/perf-probe.js";
test("percentiles p50/p95/p99 y promedio, no inventa muestras", () => {
  assert.deepEqual(summarize([16,17,30,-3,null]),{n:3,avg:21,p50:17,p95:30,p99:30,max:30});
  assert.equal(summarize([null,NaN]).p99,null);
});
test("no registra antes de comenzar ni confunde el primer rAF con el arranque",()=>{
  const p=new FrameCapture(100);
  assert.equal(p.before(200,true,true),false);
  p.start(1000);
  assert.equal(p.before(1010,true,true),true);p.after(4,5,12,1280,720,.7);
  assert.equal(p.before(1040,true,true),true);p.after(9,10,22,1100,600,.6);
  const r=p.report();
  assert.equal(r.rafMs.p95,30);
  assert.equal(r.frames[0].rafMs,null);
  assert.equal(r.cpuDrawSubmitMs.avg,7.5);
  assert.equal(r.gpuMs,null);
  assert.equal(r.scaleMin,.6);
  assert.deepEqual(r.resolution,["1280×720","1100×600"]);
});
test("el final de la muestra no traga una pausa larga",()=>{
  const p=new FrameCapture(100);
  p.start(1000);
  p.before(1020,true,true);p.after(4,5,12,1280,720,.7);
  p.before(1040,true,true);p.after(4,5,12,1280,720,.7);
  assert.equal(p.before(2300,true,true),false);
  assert.equal(p.report().boundaryGapMs,1260);
  assert.equal(p.report().rafMs.max,20);
});
test("una pestaña oculta corta la muestra, no fabrica tirones",()=>{
  const p=new FrameCapture(100);
  p.start(0);
  assert.equal(p.before(20,false,true),false);
  assert.equal(p.report().reason,"pestaña-oculta");
  assert.equal(p.report().sampleCount,0);
});
