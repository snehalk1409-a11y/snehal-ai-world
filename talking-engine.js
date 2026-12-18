/* Snehal AI World: original procedural cartoon renderer. No network or paid API. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TalkingEngine=api})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const kinds=['bottle','phone','tv','laptop','chair','fridge','apple','banana','car','cup','book','photo'];
const palettes={bottle:['#7ee4fa','#0988ae'],phone:['#a0b8ff','#344373'],tv:['#b2a5f6','#372c72'],laptop:['#d0e1f8','#637594'],chair:['#ffbe8e','#ae593e'],fridge:['#d0f2ef','#73aaa9'],apple:['#ff8587','#cb243e'],banana:['#fff399','#df9f24'],car:['#ffa66a','#cd493e'],cup:['#d1adff','#7e4caf'],book:['#8fe6bd','#348b65'],photo:['#dbe5f8','#8799bc']};
const names={bottle:'Bottle',phone:'Phone',tv:'TV',laptop:'Laptop',chair:'Chair',fridge:'Fridge',apple:'Apple',banana:'Banana',car:'Car',cup:'Cup',book:'Book',photo:'Photo'};
function parse(script){const lines=script.trim().split(/\r?\n/).filter(x=>x.trim());if(!lines.length||lines.length>24)throw Error('Enter 1–24 dialogue lines.');return lines.map(line=>{const m=/^([ABCD]):\s*(?:\[(talk|laugh|cry|dance|walk|surprise)\]\s*)?(.+)$/i.exec(line.trim());if(!m||m[3].length>180)throw Error('Use A:, B:, C: or D: followed by up to 180 characters per line.');return {who:m[1].toUpperCase(),emotion:(m[2]||'talk').toLowerCase(),text:m[3].trim()}})}
function timeline(lines,durations=[]){let offset=0;return lines.map((line,i)=>{const duration=durations[i]||Math.max(2.5,Math.min(9,Array.from(line.text).length/12+1));const start=offset;offset+=duration;return {...line,start,duration,end:offset}})}
function activeAt(scenes,t){return scenes.find(s=>t<s.end)||scenes[scenes.length-1]}
function draw(ctx,canvas,scene,t,config,level){const W=canvas.width,H=canvas.height,U=Math.min(W,H),w=W/U,h=H/U;ctx.save();ctx.scale(U,U);ctx.clearRect(0,0,w,h);
const gradient=(x,y,X,Y,a,b)=>{const g=ctx.createLinearGradient(x,y,X,Y);g.addColorStop(0,a);g.addColorStop(1,b);return g};
function rr(x,y,ww,hh,r,fill){ctx.beginPath();ctx.roundRect(x,y,ww,hh,r);ctx.fillStyle=fill;ctx.fill()}
function ellipse(x,y,rx,ry,fill){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()}
function line(points,color,width){ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=color;ctx.stroke()}
const bg=({room:['#fff1c7','#dd9d7b'],studio:['#e3d8ff','#a8b5e8'],garden:['#e0f5c0','#77b6a7']})[config.background]||['#e3d8ff','#a8b5e8'];ctx.fillStyle=gradient(0,0,w,h,...bg);ctx.fillRect(0,0,w,h);
const floor=h*.69;ctx.fillStyle=gradient(0,floor,0,h,'#d2b3a1','#a38990');ctx.fillRect(0,floor,w,h-floor);
rr(w*.07,h*.08,w*.23,h*.29,.03,'#ffffff45');rr(w*.09,h*.10,w*.19,h*.25,.02,'#f6fbff70');line([[w*.185,h*.1],[w*.185,h*.35]],'#fff8',.008);
ellipse(w*.83,h*.21,.065,.065,'#fff8');ellipse(w*.83,h*.21,.048,.048,'#fff3');
for(let i=0;i<6;i++){line([[0,floor+i*.09],[w,floor+i*.09]],'#654f6018',.002)}
const castCount=Math.max(2,Math.min(4,Number(config.castCount)||2));const stacked=castCount>2&&w/h<1.25;const scale=castCount===2?Math.min(w*(config.style==='mesh'?.36:.30),h*.38):stacked?Math.min(w*.24,h*.205):Math.min(w*.17,h*.32);
if(stacked){rr(w*.06,h*.39,w*.88,h*.018,.008,'#bca9b7');}
const fontFor=text=>/[\u0900-\u097f]/.test(text)?'"Noto Sans Devanagari", sans-serif':/[\u0c80-\u0cff]/.test(text)?'"Noto Sans Kannada", sans-serif':'Arial, sans-serif';
function object(kind,photo,who,x,phase,baseY=floor-.04){const speaking=scene?.who===who,local=scene?t-scene.start:0,em=speaking?scene.emotion:'talk';const swing=Math.sin(t*5+phase),dance=em==='dance',walk=em==='walk',laugh=em==='laugh';const bounce= Math.sin(t*(dance?9:4)+phase)*(dance?.08:laugh?.045:.018);const px=x+(walk?Math.sin(local*2)*scale*.16:0);const base=baseY;
ellipse(px,base+.018,scale*.50,scale*.085,'#352e4430');
if(config.style==='mesh'&&globalThis.TalkingMesh?.render(ctx,kind,x,base,scale,t,phase,local,speaking,em,level)){
const label=config['name'+who]||names[kind];ctx.font='700 '+Math.min(.048,w*.045)+'px '+fontFor(label);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#282b42';ctx.fillText(label,px,base+scale*.36,scale*1.45);return
}ctx.save();ctx.translate(px,base+bounce*scale);ctx.scale(scale,scale);ctx.rotate(swing*(dance?.15:.028));
const [light,dark]=palettes[kind]||palettes.photo;const body=config.style==='flat'?dark:gradient(-.44,-.95,.42,.15,light,dark);const limb='#313244',hands=light;
for(const side of [-1,1]){const foot=walk?Math.sin(t*9+side)*.12:0;line([[side*.18,-.16],[side*.22,.025+foot],[side*.26,.10+foot]],limb,.075);ellipse(side*.26,.10+foot,.14,.065,'#343042');
const armY=speaking?Math.sin(t*7+side)*.13-.24:-.10;line([[side*.32,-.48],[side*.49,-.34],[side*.64,armY]],limb,.061);ellipse(side*.64,armY,.085,.079,hands)}
let faceY=-.53,faceWidth=.16;
switch(kind){
case 'bottle':rr(-.30,-1.10,.60,.95,.15,body);rr(-.18,-1.24,.36,.25,.06,body);rr(-.20,-1.31,.40,.15,.04,'#216488');rr(-.28,-.78,.56,.45,.07,'#f1feffad');rr(-.23,-1.02,.045,.18,.02,'#fff8');break;
case 'phone':rr(-.40,-1.22,.80,1.17,.12,body);rr(-.34,-1.12,.68,.96,.075,'#b1d5f5');rr(-.12,-1.17,.24,.03,.012,'#263149');ellipse(0,-.105,.05,.018,'#fff9');break;
case 'tv':rr(-.54,-.94,1.08,.72,.1,body);rr(-.46,-.87,.85,.56,.07,'#bad9ed');ellipse(.46,-.70,.025,.025,'#fff');line([[-.28,-.19],[-.36,-.08]],limb,.06);line([[.28,-.19],[.36,-.08]],limb,.06);faceY=-.63;break;
case 'laptop':rr(-.52,-.99,1.04,.75,.06,body);rr(-.46,-.93,.92,.60,.04,'#c3e0f4');rr(-.60,-.27,1.20,.18,.035,'#61728e');rr(-.21,-.23,.42,.07,.02,'#e1e8f2');faceY=-.64;break;
case 'chair':rr(-.38,-1.14,.76,.75,.13,body);rr(-.45,-.43,.90,.18,.06,'#8d5135');break;
case 'fridge':rr(-.38,-1.27,.76,1.13,.08,body);line([[-.36,-.89],[.36,-.89]],'#5b8f90',.025);rr(.24,-.81,.06,.26,.02,'#486f79');break;
case 'apple':ellipse(-.17,-.61,.33,.45,body);ellipse(.17,-.61,.33,.45,body);line([[0,-1],[.04,-1.18]],'#6d4a2e',.07);ellipse(.16,-1.12,.17,.07,'#4c9a5d');break;
case 'banana':ctx.beginPath();ctx.moveTo(-.42,-.99);ctx.bezierCurveTo(-.36,-.29,.16,-.25,.42,-1.08);ctx.bezierCurveTo(.67,-.12,-.63,.18,-.42,-.99);ctx.fillStyle=body;ctx.fill();rr(-.47,-1.04,.12,.15,.03,'#856b2c');faceY=-.40;break;
case 'car':rr(-.56,-.68,1.12,.54,.18,body);rr(-.31,-.94,.63,.38,.11,'#a4d7ec');ellipse(-.32,-.19,.13,.13,'#323547');ellipse(.32,-.19,.13,.13,'#323547');faceY=-.47;break;
case 'cup':ellipse(.43,-.60,.19,.22,dark);ellipse(.43,-.60,.11,.14,'#e7d3c0');rr(-.40,-.96,.8,.78,.13,body);ellipse(0,-.96,.38,.09,'#5c3c42');break;
case 'book':rr(-.46,-1.09,.92,.91,.09,body);rr(-.44,-1.06,.12,.85,.025,'#ffffff55');rr(-.33,-.99,.67,.08,.02,'#fff8');break;
case 'photo':if(photo){const r=Math.min(.94/photo.width,1.05/photo.height),iw=photo.width*r,ih=photo.height*r;ctx.save();ctx.beginPath();ctx.roundRect(-iw/2,-.18-ih,iw,ih,.06);ctx.clip();ctx.drawImage(photo,-iw/2,-.18-ih,iw,ih);ctx.restore();faceY=-.18-ih*.56;faceWidth=Math.min(.16,iw*.22)}else rr(-.4,-1.04,.8,.86,.1,body);break;
}
const blink=Math.sin(t*2.3+phase)>.985,eyeH=blink?.014:em==='surprise'?.14:.10;
for(let side of [-1,1]){const ex=side*faceWidth;ellipse(ex,faceY-.13,.097,eyeH,'#fff');if(!blink){ellipse(ex+side*.009,faceY-.12,.046,.059,'#262940');ellipse(ex-.012,faceY-.145,.014,.017,'#fff')};ellipse(side*faceWidth*1.45,faceY+.018,.059,.032,'#fca1a9bb');if(em==='cry')ellipse(ex,faceY+.085,.026,.06,'#67bdf8');if(em==='surprise')line([[ex-.06,faceY-.31],[ex+.06,faceY-.32]],limb,.025)}
const mouth=speaking?Math.max(.02,Math.min(1,level==null?Math.abs(Math.sin(t*13)*Math.sin(t*4))*.8:level)):0;
if(em==='cry'){ctx.beginPath();ctx.arc(0,faceY+.20,.075,Math.PI,2*Math.PI,false);ctx.strokeStyle='#532440';ctx.lineWidth=.025;ctx.stroke()}else if(mouth>.1||laugh||em==='surprise'){ellipse(0,faceY+.11,.10,.034+Math.max(mouth,laugh?.7:0)*.09,'#542444');ellipse(0,faceY+.14,.056,.023,'#fa859c')}else{ctx.beginPath();ctx.arc(0,faceY+.055,.085,Math.PI*.15,Math.PI*.85,false);ctx.strokeStyle='#542444';ctx.lineWidth=.028;ctx.stroke()}
ctx.restore();const label=config['name'+who]||names[kind];ctx.font='700 '+Math.min(.048,w*.045)+'px '+fontFor(label);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#282b42';ctx.fillText(label,px,base+scale*.36,scale*1.45)
}
const cast=['A','B','C','D'].slice(0,castCount);cast.forEach((who,i)=>{const x=stacked?w*(i%2===0?.255:.745):w*(i+.5)/castCount;const base=stacked?h*(i<2?.38:.69):floor-.04;object(config['kind'+who]||'bottle',config['photo'+who],who,x,i*1.6,base)});
if(scene&&config.captions!==false){const y=h*.80;const label=config['name'+scene.who]||names[config['kind'+scene.who]]||scene.who;const full=label+': '+scene.text,words=full.split(/\s+/);let fs=Math.min(.046,h*.033),rows=[];
function wrap(){ctx.font='600 '+fs+'px '+fontFor(full);rows=[];let row='';for(const word of words){if(ctx.measureText(row+' '+word).width>w*.86&&row){rows.push(row);row=word}else row=(row+' '+word).trim()}if(row)rows.push(row)}
wrap();while(rows.length*fs*1.25+.055>h*.19&&fs>.014){fs*=.92;wrap()}
const boxH=Math.min(h*.19,rows.length*fs*1.25+.055);rr(w*.04,y,w*.92,boxH,.035,'#25243fe8');ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';rows.slice(0,Math.max(1,Math.floor((boxH-.03)/(fs*1.25)))).forEach((r,i)=>ctx.fillText(r,w*.50,y+.0275+fs*(i*1.25+.5),w*.85))}

ctx.restore();
}
return {kinds,names,parse,timeline,activeAt,draw};
});
