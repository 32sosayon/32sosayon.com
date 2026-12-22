'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),zlib=require('node:zlib');
const {localFile,pngPixels,installProbe}=require('./mobile-qa.cjs');
test('local asset route pins origin, permits only test query and local known MIME',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'ia32-qa-'));
 try{
  fs.writeFileSync(path.join(root,'index.html'),'<html>');
  fs.writeFileSync(path.join(root,'tile.glb'),'x');
  assert.equal(localFile(root,'/signal27/','http://127.0.0.1:8765/signal27/index.html?test=1').type,'text/html; charset=utf-8');
  assert.equal(localFile(root,'/signal27/','http://127.0.0.1:8765/signal27/tile.glb').type,'model/gltf-binary');
  for(const url of ['https://example.invalid/signal27/tile.glb','http://127.0.0.1:8765/signal27/tile.glb?x=1','http://127.0.0.1:8765/lafnn/tile.glb','http://127.0.0.1:8765/signal27/%2e%2e/tile.glb','http://127.0.0.1:8765/signal27/%2fetc/passwd'])assert.throws(()=>localFile(root,'/signal27/',url));
  fs.symlinkSync('/etc/passwd',path.join(root,'outside.html'));
  assert.throws(()=>localFile(root,'/signal27/','http://127.0.0.1:8765/signal27/outside.html'));
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
test('PNG screenshot parser checks actual variance/opacity and rejects non-PNG',()=>{
 function pngChunk(type,body){const l=Buffer.alloc(4);l.writeUInt32BE(body.length);return Buffer.concat([l,Buffer.from(type),body,Buffer.alloc(4)])}
 const header=Buffer.alloc(13);header.writeUInt32BE(2);header.writeUInt32BE(2,4);header[8]=8;header[9]=6;
 const raw=Buffer.from([0,255,0,0,255,0,255,0,255,0,0,0,255,255,255,255,255,255]);
 const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),pngChunk('IHDR',header),pngChunk('IDAT',zlib.deflateSync(raw)),pngChunk('IEND',Buffer.alloc(0))]);
 assert.deepEqual(pngPixels(png),{width:2,height:2,quantizedColors:4,opaqueFraction:1});
 assert.throws(()=>pngPixels(Buffer.from('no')));
});
test('probe never invents WebGL2: fake implementation not instanceof real constructor',()=>{
 const vm=require('node:vm');
 let actualCalls=0;
 class Canvas{constructor(){this.id='view'}getContext(){actualCalls++;return {drawArrays(){}}}}
 function Real(){}
 const globals={HTMLCanvasElement:Canvas,WebGL2RenderingContext:Real,window:{}};
 vm.runInNewContext('('+installProbe.toString()+')({denyWebGL:false})',globals);
 const c=new Canvas();const gl=c.getContext('webgl2');gl.drawArrays();
 const r=globals.window.__artistQaGLProof('view');
 assert.equal(actualCalls,1);assert.equal(r.records[0].draws,1);assert.equal(r.records[0].realWebGL2,false);
});
