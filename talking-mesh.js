/* Original low-poly 3D geometry renderer. Software rasterization via Canvas 2D:
   real 3D vertices, transforms, normals, projection and depth sorting; no AI/API. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TalkingMesh=api})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const TAU=2*Math.PI,add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1)),mean=vs=>mul(vs.reduce(add,[0,0,0]),1/vs.length),rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const LIGHT=unit([-.5,.85,1]), colors={bottle:'#20b5d0',phone:'#776bea',tv:'#6157b5',laptop:'#7997c5',chair:'#cb743e',fridge:'#84c9c8',apple:'#ee4b64',banana:'#f7cf40',car:'#ec7540',cup:'#a176ec',book:'#46be91'};
const SKIN='#fba2bb', D='#28354c', WHITE='#fff8f1';
function mesh(){const faces=[];function poly(v,c,center){if(v.length<3)return;let normal=cross(sub(v[1],v[0]),sub(v[2],v[0]));if(Math.hypot(...normal)<1e-9)return;if(center&&dot(normal,sub(mean(v),center))<0)v=[...v].reverse();faces.push({v,c:rgb(c)});}
function oval(x,y,z,ax,ay,az,c,seg=10,rings=5){
 const ctr=[x,y,z],pts=[];for(let j=0;j<=rings;j++){const theta=Math.PI*j/rings;pts.push(Array.from({length:seg},(_,i)=>[x+ax*Math.sin(theta)*Math.cos(TAU*i/seg),y+ay*Math.cos(theta),z+az*Math.sin(theta)*Math.sin(TAU*i/seg)]))}
 for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){const n=(i+1)%seg;if(j===0)poly([pts[0][i],pts[j+1][i],pts[j+1][n]],c,ctr);else if(j===rings-1)poly([pts[j][i],pts[j+1][i],pts[j][n]],c,ctr);else poly([pts[j][i],pts[j+1][i],pts[j+1][n],pts[j][n]],c,ctr);}
}
function rod(a,b,r1,r2,c,seg=10){
 const axis=unit(sub(b,a)),ref=Math.abs(axis[1])>.85?[1,0,0]:[0,1,0],u=unit(cross(axis,ref)),v=cross(axis,u),ctr=mul(add(a,b),.5);
 const ring=(p,r)=>Array.from({length:seg},(_,i)=>add(p,add(mul(u,r*Math.cos(TAU*i/seg)),mul(v,r*Math.sin(TAU*i/seg)))));const p=ring(a,r1),q=ring(b,r2);
 poly(p,c,ctr);poly(q,c,ctr);for(let i=0;i<seg;i++){const j=(i+1)%seg;poly([p[i],p[j],q[j],q[i]],c,ctr);}
}
function box(x,y,z,w,h,d,c,r=.035){
 const ctr=[x,y,z],rr=Math.min(r,w*.23,h*.23),bevel=Math.min(d*.12,rr*.45);
 function ring(zz,shrink){const W=w/2-shrink,H=h/2-shrink,R=Math.max(.005,rr-shrink),points=[];
 for(const [sx,sy,a] of [[1,1,0],[-1,1,Math.PI/2],[-1,-1,Math.PI],[1,-1,Math.PI*1.5]])for(let j=0;j<=2;j++){const angle=a+j*Math.PI/4;points.push([x+sx*(W-R)+R*Math.cos(angle),y+sy*(H-R)+R*Math.sin(angle),zz])}return points;}
 const rings=[ring(z-d/2,bevel),ring(z-d/2+bevel,0),ring(z+d/2-bevel,0),ring(z+d/2,bevel)];poly(rings[0],c,ctr);poly(rings[3],c,ctr);
 for(let j=0;j<3;j++)for(let i=0;i<rings[j].length;i++){const n=(i+1)%rings[j].length;poly([rings[j][i],rings[j][n],rings[j+1][n],rings[j+1][i]],c,ctr)}
}
return {faces,oval,rod,box};}
const cached=new Map();
function body(kind){
 if(cached.has(kind))return cached.get(kind);
 const m=mesh(),{oval:o,rod:r,box:b}=m,c=colors[kind]||colors.bottle;let face=[.62,.235],arms=[.32,.63],feet=.24;
 switch(kind){
 case 'bottle':r([0,.15,0],[0,.89,0],.29,.29,c,16);r([0,.89,0],[0,1.08,0],.29,.15,c,16);r([0,1.08,0],[0,1.22,0],.15,.15,c,12);r([0,1.18,0],[0,1.32,0],.18,.18,'#29457d',12);r([0,.40,0],[0,.80,0],.296,.296,'#d2f4ed',16);face=[.64,.30];break;
 case 'phone':b(0,.70,0,.79,1.12,.28,c,.10);b(0,.71,.145,.65,.94,.025,'#b5ddff',.07);b(0,1.17,.164,.24,.04,.022,D,.015);face=[.65,.17];arms=[.40,.65];break;
 case 'tv':b(0,.65,0,1.03,.72,.47,c,.08);b(-.025,.66,.24,.86,.55,.045,'#b5daee',.04);o(.46,.64,.25,.025,.025,.025,'#8af2bb',8,4);face=[.68,.27];arms=[.49,.60];feet=.35;break;
 case 'laptop':b(0,.73,-.10,1.10,.72,.15,c,.045);b(0,.74,-.02,.94,.58,.025,'#bfdef0',.025);b(0,.30,.13,1.18,.12,.70,'#8098b5',.03);b(0,.369,.24,.88,.012,.40,D,.01);b(0,.379,.38,.28,.01,.14,'#c9def1',.015);face=[.69,0.02];arms=[.51,.54];feet=.31;break;
 case 'chair':b(0,.80,-.07,.73,.74,.20,c,.10);b(0,.41,.16,.87,.17,.58,'#b76036',.06);face=[.84,.04];arms=[.35,.68];feet=.37;break;
 case 'fridge':b(0,.72,0,.79,1.14,.53,c,.07);b(0,.96,.27,.73,.36,.04,'#c4f0e9',.045);b(0,.55,.27,.73,.45,.04,'#a8e1dd',.04);b(.30,.57,.31,.04,.22,.08,'#557d8d',.012);face=[.62,.30];arms=[.40,.63];break;
 case 'apple':o(-.15,.66,0,.35,.45,.30,c,12,7);o(.15,.66,0,.35,.45,.30,c,12,7);r([0,1.04,0],[.07,1.24,0],.045,.03,'#74452d',7);o(.19,1.19,0,.17,.06,.06,'#6ab478',10,5);face=[.69,.31];arms=[.43,.66];break;
 case 'banana':for(let i=0;i<10;i++){const a=Math.PI*(.10+i*.08);o(-Math.cos(a)*.40,.40+.53*(1-Math.sin(a)),0,.15,.17,.20,c,10,5);}r([-.38,.81,0],[-.47,.94,0],.08,.05,'#946339',8);face=[.49,.20];arms=[.40,.54];break;
 case 'car':b(0,.49,0,1.17,.51,.63,c,.12);b(0,.75,-.02,.67,.36,.51,'#91dafa',.10);for(const x of [-.38,.38])for(const z of [-.33,.33])r([x,.25,z-.05],[x,.25,z+.05],.17,.17,D,12);face=[.50,.33];arms=[.55,.51];feet=.29;break;
 case 'cup':r([0,.19,0],[0,.94,0],.31,.39,c,16);r([0,.934,0],[0,.946,0],.35,.35,'#644239',16);for(let i=0;i<10;i++){let a=-Math.PI/2+i*Math.PI/9,beta=-Math.PI/2+(i+1)*Math.PI/9;r([.36+.24*Math.cos(a),.62+.23*Math.sin(a),0],[.36+.24*Math.cos(beta),.62+.23*Math.sin(beta),0],.052,.052,c,7);}face=[.63,.40];arms=[.35,.58];break;
 case 'book':b(0,.69,0,.84,.95,.28,c,.045);b(.07,.69,.0,.69,.90,.29,'#f5e5c6',.027);b(0,.69,.17,.84,.95,.065,c,.04);b(-.34,.69,.205,.07,.86,.015,'#77d5b3',.014);face=[.69,.21];arms=[.42,.63];break;
 default:return null;
 }
 const model={faces:m.faces,face,arms,feet,color:c};cached.set(kind,model);return model;
}
function render(ctx,kind,x,base,scale,t,phase,local,speaking,em,level){
 const model=body(kind);if(!model)return false;
 const m=mesh(),{oval:o,rod:r}=m,walk=em==='walk',dance=em==='dance',laugh=em==='laugh',cry=em==='cry',surprise=em==='surprise';
 const [fy,fz]=model.face,[ax,ay]=model.arms,blink=Math.sin(t*2.3+phase)>.985;
 for(const side of [-1,1]){
   const foot=walk?Math.sin(t*9+side)*.09:0;
   r([side*.17,model.feet,0],[side*.22,.065+Math.abs(foot),foot],.039,.038,D,7);o(side*.24,.05+Math.abs(foot),.07+foot,.13,.065,.19,D,9,5);
   const wrist=[side*(ax+.20),ay-.23+(speaking?Math.sin(t*7+side)*.16:0)+(dance?.10:0),.07];
   const elbow=[side*(ax+.13),ay-.15,.02];r([side*ax,ay,0],elbow,.035,.035,D,7);r(elbow,wrist,.035,.035,D,7);o(...wrist,.077,.073,.067,model.color,9,5);
   const ey=fy+.14,ex=side*.145,eh=blink?.014:surprise?.131:.096;
   o(ex,ey,fz+.035,.095,eh,.047,WHITE,10,5);
   if(!blink){o(ex+side*.012,ey,fz+.079,.046,.053,.022,D,9,5);o(ex-.008,ey+.024,fz+.10,.014,.014,.009,'#ffffff',7,4)}
   o(side*.21,fy+.005,fz+.023,.062,.032,.018,SKIN,8,4);
   if(cry)o(ex,fy-.027,fz+.06,.024,.054,.018,'#6dcdf8',8,5);
   if(surprise)r([ex-.065,ey+.15,fz+.02],[ex+.065,ey+.16,fz+.02],.012,.012,D,6);
 }
 const speech=speaking?Math.max(.03,Math.min(1,level==null?Math.abs(Math.sin(t*13)*Math.sin(t*4))*.9:level)):0;
 const opening=Math.max(speech,laugh?.65:0,surprise?.45:0),my=fy-.15;
 if(opening>.12){o(0,my,fz+.049,.095,.033+opening*.074,.029,'#542943',12,6);o(0,my-.024,fz+.076,.053,.016,.012,'#f48ea5',8,4)}
 else{let prev=null;for(let i=0;i<8;i++){const xx=-.08+i*.16/7,yy=my+(cry?-.045:.045)*Math.pow(xx/.08,2),point=[xx,yy,fz+.05];if(prev)r(prev,point,.013,.013,'#542943',7);prev=point;}}
 const yaw=Math.sin(t*(dance?3.5:1.6)+phase)*(dance?.52:.28)+.10,roll=Math.sin(t*(dance?7:4)+phase)*(dance?.12:.022),pitch=.10;
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(pitch),sp=Math.sin(pitch),bounce=Math.sin(t*(dance?9:laugh?6:4)+phase)*(dance?.075:laugh?.04:.014);
 function transform(p){const xx=p[0]*cy+p[2]*sy,zz=-p[0]*sy+p[2]*cy,yy=p[1];const X=xx*cr-yy*sr,Y=xx*sr+yy*cr;return [X,Y*cp-zz*sp,Y*sp+zz*cp]}
 const all=[];
 for(const f of [...model.faces,...m.faces]){
   const v=f.v.map(transform),normal=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));if(normal[2]<-.02)continue;
   const shade=.58+.42*Math.max(0,dot(normal,LIGHT));const z=mean(v)[2];all.push({v,z,fill:'rgb('+f.c.map(a=>Math.min(255,Math.round(a*shade))).join(',')+')'});
 }
 all.sort((a,b)=>a.z-b.z);const px=x+(walk?Math.sin(local*2)*scale*.14:0),py=base-bounce*scale;
 ctx.save();ctx.lineJoin='round';ctx.lineWidth=.0013;
 for(const f of all){ctx.beginPath();for(let i=0;i<f.v.length;i++){const [vx,vy,vz]=f.v[i],pers=1+vz*.09,sx=px+vx*scale*pers,sy=py-vy*scale*pers;i?ctx.lineTo(sx,sy):ctx.moveTo(sx,sy)}ctx.closePath();ctx.fillStyle=f.fill;ctx.strokeStyle=f.fill;ctx.fill();ctx.stroke();}
 ctx.restore();return true;
}
return {render,body};
});
