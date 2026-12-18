const assert=require('node:assert/strict'),fs=require('node:fs');
const {createCanvas,GlobalFonts}=require('@napi-rs/canvas');
globalThis.TalkingMesh=require('../talking-mesh.js');
const E=require('../talking-engine.js'),M=globalThis.TalkingMesh;
for(const kind of E.kinds.filter(k=>k!=='photo')){const b=M.body(kind);assert(b?.faces.length>20,kind);for(const f of b.faces)assert(f.v.every(p=>p.length===3&&p.every(Number.isFinite)),kind)}
GlobalFonts.registerFromPath('/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf','Noto Sans Devanagari');
const c=createCanvas(1080,1920),ctx=c.getContext('2d'),scene={who:'A',emotion:'talk',text:'अरे मोबाईल, तू कसा आहेस?',start:0},cfg={castCount:2,kindA:'bottle',kindB:'phone',nameA:'बॉटल',nameB:'मोबाईल',style:'mesh',background:'studio',captions:true};
E.draw(ctx,c,scene,1,cfg,.5);const a=c.toBuffer('image/png');fs.writeFileSync('/tmp/saw-mesh-preview.png',a);
E.draw(ctx,c,scene,2,cfg,.1);const b=c.toBuffer('image/png');assert(!a.equals(b),'animation frames identical');assert(a.length>20000,'blank output');
const start=performance.now();for(let i=0;i<20;i++)E.draw(ctx,c,scene,i/24,cfg,.4);
console.log('PASS 11 mesh object types, finite 3D geometry, animated frames, 1080x1920 output; average draw ms',((performance.now()-start)/20).toFixed(1));
