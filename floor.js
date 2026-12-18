import * as T from '/three.module.js'

const canvas=document.querySelector('#scene'),host=canvas.parentElement,overlay=document.querySelector('#seats')
const colors=['#639fe3','#4ac19e','#f48f74','#a58ae0']
const dark='#23344b',wood='#db9c69',cream='#fff0ce',ink='#192434'
const rooms=[]
const scene=new T.Scene(),camera=new T.OrthographicCamera(-12,12,10,-10,.1,180)
let renderer
try{
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
}catch{}
scene.add(new T.HemisphereLight(0xfffaf0,0xadbddd,1.9))
const sun=new T.DirectionalLight(0xffeed9,2.1)
sun.position.set(-7,17,9);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-30,right:30,top:31,bottom:-31,near:.1,far:50})
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.023
scene.add(sun)
const rim=new T.DirectionalLight(0xbdeaff,1.1);rim.position.set(6,7,-10);scene.add(rim)
const cube=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.82})
// The studio has its own motion preference shared by the main view and pop-out.
const motionButton=document.querySelector('#motion')
let paused=localStorage.getItem('officeMotion')==='off'
let stoppedAt=paused?performance.now():null,timePaused=0
function sceneTime(ms=performance.now()){
 return ((stoppedAt??ms)-timePaused)/1000
}
function motionLabel(){
 motionButton.textContent=paused?'Play scene':'Pause scene'
 motionButton.title=paused?'Resume office animations':'Pause office animations without stopping work'
}
motionLabel()
const hint=document.querySelector('#sceneHint'),toggle=document.querySelector('#bubbles')
let bubbles=localStorage.getItem('officeBubbles')!=='off'
toggle.setAttribute('aria-pressed',bubbles)
toggle.onclick=()=>{
 bubbles=!bubbles;localStorage.setItem('officeBubbles',bubbles?'on':'off')
 toggle.setAttribute('aria-pressed',bubbles)
 layout()
}
const labels=new Map()
function labelButton(key,className){
 let b=labels.get(key)
 if(!b){
  b=document.createElement('button');b.className=className
  overlay.append(b);labels.set(key,b)
 }
 return b
}
let actors=[],moving=[],hit=null,part='',hover=null
let world,ox=0,oz=0,blocks=[],pins=[],team=[],focus='All',last='',angle=-.23,zoom=1
function box(x,y,z,w,h,d,c,rotation=0,tilt=0){
 const o=new T.Object3D()
 o.position.set(x+ox,y,z+oz);o.scale.set(w,h,d);o.rotation.set(tilt,rotation,0);o.updateMatrix()
 blocks.push([o.matrix,c,hit,part])
}
function plant(x,z,h=1,y=0){
 box(x,y+.24*h,z,.52*h,.48*h,.52*h,'#b35b45')
 box(x,y+.45*h,z,.59*h,.13*h,.59*h,'#f8bc85')
 for(let i=0;i<6;i++){
  const a=i*2.39
  box(x+Math.sin(a)*.19*h,y+(.76+i*.05)*h,z+Math.cos(a)*.19*h,.21*h,(.66+i*.054)*h,.24*h,['#288776','#52b984','#94cb6b'][i%3],a,.44)
 }
}
// Heights are measured from the finished floor. Stack adjacent layers edge to edge.
function slab(x,z,w,d,c,plank=.09){
 const trimTop=-plank,trimBottom=trimTop-.11
 box(x,(trimBottom-.14-1.82)/2,z,w,1.82+trimBottom-.14,d,'#905745')
 box(x,trimBottom-.07,z,w,.14,d,dark)
 box(x,trimTop-.055,z,w,.11,d,c)
}
function chair(x,z,c,floor=.065,facing=1){
 box(x,floor+.29,z,.15,.42,.15,dark)
 box(x,floor+.05,z,.68,.1,.68,ink)
 box(x,floor+.585,z,.83,.17,.77,c)
 box(x,floor+1.055,z-facing*.35,.85,.77,.15,c)
}
function person(x,z,a,c){
 const {skin,hair,shirt,style,specs,headset,beard}=employeeLook(a.seat)
 c=shirt
 part='leg'
 for(const sign of [-1,1]){
  box(x+sign*.2,.45,z,.29,.69,.32,dark)
  box(x+sign*.2,.114,z+.08,.31,.2,.48,ink)
 }
 part='thigh'
 for(const s of [-1,1])box(s*.2,.75,.19,.28,.17,.6,dark)
 part='body'
 box(x,1.14,z,.68,.86,.46,c)
 box(x,1.1,z+.237,.065,.66,.02,cream)
 box(x+.19,1.33,z+.24,.14,.09,.024,['working','chat'].includes(a.status)?'#72ffc4':dark)
 part='head'
 box(x,1.79,z,.81,.76,.72,skin)
 box(x,2.16,z-.04,.88,.26,.8,hair)
 box(x,1.93,z-.3,.86,.53,.26,hair)
 for(const s of [-1,1]){
  part='head'
  box(x+s*.36,2,z+.03,.14,.33,.62,hair)
  part='eye'
  if(!specs)box(x+s*.17,1.79,z+.37,.086,.12,.04,ink)
  part='arm'
  box(x+s*.38,1.21,z+.28,.19,.25,.6,c)
  box(x+s*.36,1.18,z+.63,.2,.19,.25,skin)
 }
 part='head'
 if(style===1||style===7){
  const side=style===1?.15:-.32
  box(x+side,2.38,z-.21,.43,.38,.43,hair)
  if(style===7)box(x-.34,1.87,z-.48,.26,.72,.24,hair)
 }
 if(style===0){
  box(x,2.28,z,.91,.2,.87,c)
  box(x,2.16,z+.49,.93,.095,.35,c)
  box(x,2.285,z+.438,.13,.11,.025,cream)
 }
 if(style===2||style===3){
  for(let j=0;j<4;j++)box(x-.36+j*.24,2.18+.08*(j%2),z+.23,.29,style===3?.46:.32,.36,hair,.08)
  if(style===3)for(const s of [-1,1])box(x+s*.43,2.01,z-.03,.21,.53,.73,hair)
 }
 if(style===4){
  for(const s of [-1,1])box(x+s*.37,1.68,z-.13,.17,.64,.41,hair)
  box(x-.04,2.28,z,1.01,.26,.92,c,0,.1)
  box(x-.09,2.44,z,.105,.15,.1,c)
 }
 if(style===5)for(let j=0;j<4;j++)box(x-.29+j*.18,2.2-j*.038,z+.31,.23,.26,.21,hair,0,-.17)
 if(style===6){
  box(x,2.31,z,.84,.29,.82,c)
  box(x,2.14,z,.94,.13,.89,'#ffdea3')
 }
 if(beard)box(x,1.47,z+.045,.75,.19,.68,hair)
 box(x,1.58,z+.371,.16,.042,.03,'#8e4a3f')
 if(specs){
  box(x,1.81,z+.403,.14,.036,.034,ink)
  for(const s of [-1,1]){
   box(x+s*.18,1.8,z+.4,.294,.233,.049,ink)
   box(x+s*.18,1.8,z+.43,.235,.174,.017,'#add9dd')
   box(x+s*.17,1.79,z+.448,.067,.095,.02,ink)
  }
 }
 if(headset){
  box(x,style===0?2.395:2.32,z-.06,.99,.085,.14,dark)
  for(const s of [-1,1]){
   box(x+s*.48,2.15,z-.06,.076,.49,.13,dark)
   box(x+s*.47,1.88,z-.03,.18,.39,.39,dark)
   box(x+s*.565,1.88,z-.03,.036,.2,.21,c)
  }
 }
}
const counterFaces=[],counterPlane=new T.PlaneGeometry(1.09,.49)
function deskCounter(x,z,a){
 const stars=a.stars??0,deskHit=hit
 hit={...hit,label:a.name+' · '+stars+(stars===1?' star':' stars')}
 const tilt=-.39
 box(x,1.135,z+.07,1.04,.07,.19,ink)
 box(x,1.445,z,1.16,.56,.11,'#ebac46',0,tilt)
 const face=document.createElement('canvas')
 face.width=512;face.height=230
 const ctx=face.getContext('2d')
 ctx.fillStyle='#13202b';ctx.fillRect(0,0,512,230)
 ctx.fillStyle='#ffcb45'
 ctx.beginPath()
 for(let i=0;i<10;i++){
  const angle=i*Math.PI/5-Math.PI/2,r=i%2?46:104
  ctx.lineTo(117+r*Math.cos(angle),118+r*Math.sin(angle))
 }
 ctx.closePath();ctx.fill()
 ctx.font='900 222px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.fillStyle='#fff5cb';ctx.fillText(String(stars),360,128,265)
 const map=new T.CanvasTexture(face)
 map.colorSpace=T.SRGBColorSpace
 const panel=new T.Mesh(counterPlane,new T.MeshBasicMaterial({map}))
 panel.rotation.x=tilt
 panel.position.set(ox+x,1.445-.057*Math.sin(tilt),oz+z+.057*Math.cos(tilt))
 scene.add(panel);counterFaces.push(panel)
 hit=deskHit
}
function desk(x,z,a,c,t){
 chair(x,z-.95,dark)

 for(const sign of [-1,1])box(x+sign*1.07,.5025,z,.13,.875,.92,dark)
 box(x,1.02,z,2.7,.16,1.3,wood)
 box(x,1.12,z-.28,.81,.06,.29,dark)
 box(x,1.195,z+.16,.12,.17,.13,dark)
 box(x,1.68,z+.17,1.26,.78,.12,ink)
 const active=a&&['working','chat'].includes(a.status)
 box(x,1.69,z+.25,1.12,.64,.04,active?'#12314b':a?'#224059':'#506278')
 if(active){
  // Decorative glyphs only. Never display project or conversation text.
  const first=blocks.length
  for(let row=0;row<4;row++){
   box(x-.46,1.89-row*.135,z+.286,.065,.067,.028,c)
   box(x-.1,1.89-row*.135,z+.286,.54,.063,.028,['#8efad0','#ffcf80','#a7d6ff','#f6a4dd'][row])
  }
  box(x,1.485,z+.29,.045,.099,.03,cream)
  box(x,1.4,z+.285,1.04,.028,.03,'#5dffbf')
  moving.push({kind:'monitor',idx:first,id:a.id,seat:a.seat,chat:a.status==='chat'})
 }else if(a)box(x,1.7,z+.283,.25,.055,.025,c)
 box(x+.88,1.26,z-.23,.22,.33,.22,cream)
 if(a)deskCounter(x+.71,z+.465,a)
 if(t===0)box(x-.98,1.38,z+.15,.36,.57,.65,dark)
 else plant(x-.99,z+.16,.44,1.1)
}
function wallBoard(c,i){
 hit={type:'board',dept:departments[i],label:departments[i]+' board'}
 box(1.63,2.01,i<2?-2.9225:-2.9025,3.56,1.99,i<2?.125:.085,dark)
 box(1.63,2.01,-2.825,3.38,1.82,.07,'#fff5db')
 const cards=state.board.filter(t=>t.department===departments[i])
 const columns=[['Backlog'],['Todo'],['Working','Blocked'],['Review','Done']]
 const boardHit=hit
 for(let i=0;i<4;i++){
  hit=boardHit
  box(.43+i*.79,2.68,-2.775,.52,.085,.03,dark)
  const pile=cards.filter(t=>columns[i].includes(t.stage)&&!team.some(a=>a.status==='walking'&&a.ticket===t.id)).sort((a,b)=>columns[i].indexOf(a.stage)-columns[i].indexOf(b.stage)||a.priority-b.priority||a.number-b.number)
  pile.slice(0,3).forEach((t,j)=>{
   hit={type:'ticket',id:t.id,label:'#'+t.number+' · '+t.title}
   box(.43+i*.79,2.32-j*.42,-2.765,.46,.31,.05,t.stage==='Blocked'?'#ff746d':[c,'#ffc35e','#fd9079','#67c69f'][i])
  })
 }
 hit=null
}
function decor(i,c){
 if(i===0){
  for(const x of [-3.34,-2.38]){
   box(x,1.31,-2.31,.91,2.62,.92,dark)
   for(let j=0;j<7;j++){
    box(x,.31+j*.33,-1.84,.77,.27,.06,ink)
    box(x+.21,.31+j*.33,-1.79,.16,.07,.03,j%3?c:'#8affbc')
   }
  }
 }else if(i===1){
  for(const x of [-3.27,-2.16]){
   box(x,1.06,-2.2,1,2.12,1,ink)
   box(x,1.56,-1.69,.8,.67,.06,c)
   box(x,1.52,-1.65,.33,.18,.04,cream)
   box(x,1.13,-1.56,.95,.16,.53,dark)
   box(x-.24,1.31,-1.45,.12,.28,.13,'#ed5a59')
   box(x,2.16,-2.12,1.04,.28,1.1,'#ffb450')
  }
 }else if(i===2){
  for(const x of [-3.35,-2.22])box(x,1.14,-2.1,.12,2.35,.17,wood)
  box(-2.78,1.74,-2,1.68,1.9,.17,cream)
  box(-2.78,1.79,-1.9,1.45,1.48,.06,'#91cee7')
  box(-2.46,2.12,-1.85,.45,.45,.05,'#ffca50')
  box(-2.78,1.43,-1.79,1.45,.76,.09,c)
  box(-3.13,1.58,-1.72,.72,.69,.07,'#755f96')
  box(-2.78,.86,-1.86,1.88,.15,.46,wood)
 }else{
  box(-2.65,1.12,-2.44,2.15,2.24,.81,'#7c5343')
  for(let j=0;j<3;j++){
   box(-2.65,.22+j*.69,-2,2.18,.09,.13,wood)
   for(let k=0;k<8;k++)box(-3.48+k*.23,.49+j*.69,-2.02,.19,.37+(k%3)*.07,.35,[c,cream,'#4e8d96','#de7c54'][(k+j)%4])
  }
 }
}
const stagger=6.6
function footprint(){
 return {north:Math.max(...rooms.map(r=>3.2-r.z)),south:Math.max(...rooms.map(r=>r.z+r.depth-3.2))}
}
function measureRooms(){
 // Keep all desks at human scale. Larger teams extend their wing away from the hall.
 for(let i=0;i<4;i++){
  const n=team.filter(a=>a.department===departments[i]).length
  const depth=11.85+Math.max(0,Math.ceil(n/4)-2)*3.65
  const reach=[6,5,7,5.5][i],span=[5.7,5,6.2,5.4][i]
  const start=[-3.2,depth-3.2-span,(depth-span)/2-3.2,-3.2][i]
  rooms[i]={reach,span,start,door:i<2?depth-4.62:-1.07,boardOffset:i<2?0:1.75,side:i%2?1:-1,x:i%2?11:-11,z:(i<2?3.2-depth:3.2)-(i%2?stagger:0),depth}
 }
}
function lounge(i,c,z){
 // Two spare desk bays become a reading nook, a pin-up space or a meeting table.
 box(0,.0275,z,10.96,.055,2.77,c)
 box(0,.06,z,10.65,.01,2.53,['#426892','#338a83','#cc6556','#7661a2'][i])
 for(const s of [-1,1]){
  const x=s*3.48
  if(i===3||i===0&&s===1){
   box(x,.4975,z,.94,.865,.65,dark)
   box(x,1.02,z,3.54,.18,1.11,wood)
   for(const dx of [-.97,.97]){
    chair(x+dx,z-.94,dark)
    box(x+dx,1.13,z,.59,.04,.39,cream,.14)
   }
   plant(x,z,.5,1.1)
  }else{
   box(x,.3375,z-.18,3.59,.545,1.21,dark)
   box(x,1.1,z-.77,3.54,.98,.31,c)
   for(const dx of [-1,0,1])box(x+dx,.745,z-.08,.95,.27,1.05,c)
   for(const dx of [-1.62,1.62])box(x+dx,.87,z-.12,.31,.52,1.29,c)
   box(x+.97,1.21,z-.41,.64,.63,.29,cream,0,-.1)
   box(x,.39,z+1.01,2.17,.18,.65,wood)
   for(const dx of [-.83,.83])box(x+dx,.1825,z+1.01,.16,.235,.45,dark)
   box(x+.55,.535,z+1,.57,.11,.41,'#fbd08d',.28)
  }
 }
}
// Extend one edge of the room into a furnished bay, open to the desk floor.
function sideBay(r,i,c){
 const {reach:w,span:d,start:a,side:s}=r
 const x=s*(7+w/2),z=a+d/2,edge=s*(7+w-.14)
 slab(x,z,w,d,c)
 const strips=Math.ceil(d/.52)
 for(let j=0;j<strips;j++)box(x,-.045,a+(j+.5)*d/strips,w,.09,d/strips-.013,j%2?'#ecc69c':'#f3d0a6')
 box(x,1.675,a+.125,w,3.35,.25,c)
 box(x,3.41,a+.125,w,.12,.29,cream)
 box(edge,s<0?1.675:.175,z+.125,.26,s<0?3.35:.35,d-.25,c)
 box(edge,s<0?3.41:.41,z+.135,.32,.12,d-.27,cream)
 box(x-s*.14,.18,a+d-.1,w-.28,.36,.19,cream)
 for(const dx of [-1,1]){
  box(x+dx*w*.22,1.94,a+.27,w*.39,2.18,.12,cream)
  box(x+dx*w*.22,1.94,a+.36,w*.35,1.94,.09,'#afe4ef')
 }
 box(x,.035,z,w-.95,.07,d-1,c)
 if(i===3){
  box(x,.545,z,1.4,.95,1,dark)
  box(x,1.1,z,3.2,.16,1.44,wood)
  for(const dx of [-.85,.85])for(const dz of [-1.25,1.25])chair(x+dx,z+dz,dark,.07,-Math.sign(dz))
 }else if(i===2){
  for(const dx of [-1.55,1.55]){
   ox+=x+dx+2.78;oz+=z+1.65
   decor(i,dx<0?c:'#348c91')
   ox-=x+dx+2.78;oz-=z+1.65
   chair(x+dx,z+1.02,wood,.07,-1)
  }
 }else{
  box(x,.485,z-.93,3.55,.83,1.16,dark)
  box(x,1.34,z-1.42,3.55,.88,.29,dark)
  for(const dx of [-.83,.83])box(x+dx,1.01,z-.81,1.58,.22,.93,cream)
  box(x,.3875,z+.85,.93,.635,.59,dark)
  box(x,.78,z+.85,2.18,.15,1.06,wood)
  plant(x+.59,z+.85,.48,.86)
 }
 plant(edge-s*.91,a+d-.99,1.32,.07)
}
function buildRoom(i){
 const r=rooms[i],d=r.depth
 ox=r.x;oz=r.z
 const c=colors[i],people=team.filter(a=>a.department===departments[i])
 const mid=d/2-3.2,front=d-3.2
 hit={type:'room',dept:departments[i],label:'Enter '+departments[i]}
 slab(0,mid,14,d,c)
 const boards=Math.ceil(d/.52)
 for(let j=0;j<boards;j++)box(0,-.045,(j+.5)*d/boards-3.2,14,.09,d/boards-.013,j%2?'#ecc69c':'#f3d0a6')
 // Entry portals open onto the shared east-west passage.
 if(i<2)box(0,1.67,-3.085,13.94,3.34,.2,c)
 else{
  for(const s of [-1,1])box(s*4,1.66,-3.06,5.94,3.42,.23,c)
  box(0,3.01,-3.06,2.06,.66,.23,c)
  for(const x of [-1.04,1.04])box(x,1.31,-3.035,.12,2.62,.33,cream)
  box(0,2.69,-3.035,2.18,.14,.33,cream)
 }
 box(0,3.4,i<2?-3.085:-3.055,13.96,.12,.227,cream)
 sideBay(r,i,c)
 const end=r.start+r.span
 const outer=[[-3.2,r.start],[end,front]].filter(([a,b])=>b-a>.01)
 const cut=i%2===1,door=r.door
 const walls=!cut?outer:[[-3.2,door-1.02],[door+1.02,front]]
 for(const [a,b] of walls){
  const start=Math.max(a,i<2?-2.985:-2.945)
  box(-6.84,1.67,(start+b)/2,.26,3.34,b-start,c)
  box(-6.66,.16,(start+b)/2,.1,.32,b-start-.025,cream)
 }
 for(const [a,b] of cut?[[-3.2,front]]:outer)box(-6.84,3.405,(a+b)/2,.33,.13,b-a-.018,cream)
 if(cut){
  box(-6.84,3,door,.26,.7,2.04,c)
  for(const s of [-1,1])box(-6.84,1.345,door+s*1.04,.36,2.67,.12,cream)
 }
 for(let z=-1.42;z<front-.95;z+=2.55){
  if(cut?Math.abs(z-door)<2.13:z+1.17>r.start&&z-1.17<end)continue
  box(-6.68,2.01,z,.1,2.25,2.25,cream)
  box(-6.61,2.02,z,.07,2.05,2,'#afe4ef')
  box(-6.54,1.71,z,.07,.08,2.1,cream)
  box(-6.54,2.04,z,.07,2.1,.07,cream)
  box(-6.46,.88,z,.48,.12,2.34,cream)
 }
 ox+=r.boardOffset;wallBoard(c,i);ox-=r.boardOffset
 const decorZ=i===1?-.22:0
 ox-=1.85;oz+=decorZ
 decor(i,c)
 ox+=1.85;oz-=decorZ
 // Espresso counter beside the board, clear of the pickup aisle.
 box(-2.22,.53,-2.54,1.58,1.06,.8,dark)
 box(-2.22,1.13,-2.52,1.68,.14,.84,wood)
 box(-2.32,1.64,-2.68,.95,.9,.49,'#cc5541')
 box(-2.32,1.58,-2.42,.74,.66,.08,ink)
 box(-2.32,1.99,-2.28,.97,.22,.38,cream)
 box(-2.32,1.79,-2.22,.14,.21,.17,dark)
 box(-2.05,1.99,-2.08,.12,.08,.04,'#65ffab')
 for(let j=0;j<3;j++)box(-1.68,1.3+j*.14,-2.46,.24,.18,.24,cream)
 plant(5.75,-2.5,1.49)
 if(i!==1)plant(-6.09,front-.82,1.06)
 if(i!==0)plant(6.11,front-.82,1.24)
 // Low front and side parapets make the cutaway readable from the street.
 if(i>=2)for(const s of [-1,1])box(s*3.86,.18,front-.1,5.6,.36,.19,cream)
 for(const [a,b] of i%2?outer:[[-3.2,door-1.02],[door+1.02,front]]){
  const start=Math.max(a,i<2?-2.985:-2.945)
  box(6.89,.19,(start+b)/2,.19,.38,b-start,cream)
 }
 const bays=[-1.85,1.85,-4.95,4.95]
 const n=Math.max(4,people.length),rows=Math.ceil(n/4)
 for(let k=0;k<rows;k++){
  const z=1.09+k*3.65
  for(const s of [-1,1]){
   box(s*3.42,.02,z,6.11,.04,2.94,c)
   box(s*3.42,.0525,z,5.85,.025,2.69,['#426892','#338a83','#cc6556','#7661a2'][i])
  }
 }
 if(rows===1)lounge(i,c,4.76)
 for(let j=0;j<n;j++){
  const x=bays[j%4],z=1.17+Math.floor(j/4)*3.65,a=people[j]
  hit=a?{type:'desk',id:a.id,label:a.name+' · '+label(a)}:{type:'hire',dept:departments[i],label:'Hire in '+departments[i]}
  desk(x,z,a,c,i)
  if(a)addActor(a,x,z-.95,1,c,i)
  hit=null
 }
 if(focus==='All')pin(departments[i],0,i<2?3.95:.28,i<2?-3.2:front,c,null,people.length)
}
function pin(name,x,y,z,c,id,count){
 const b=labelButton('room:'+name,'pin');b.style.setProperty('--pin',c)
 b.textContent=name+(id?'':'  ·  '+count)
 if(id)b.dataset.id=id
 else b.dataset.room=name
 pins.push({b,p:new T.Vector3(ox+x,y,oz+z)})
}
let traffic
const cars=[]
function pedestrians(z,phase){
 for(let j=0;j<12;j++){
  const first=blocks.length,s=j%2?1:-1
  const lane=z+s*(j%4<2?4.65:5.02)
  const jacket=['#df695b','#3e90b1','#f5ae45','#8d65b2','#37967f'][(j+phase)%5]
  const skin=['#ac6548','#ffc495','#dc935b'][j%3]
  part='coat'
  box(0,.1,lane,.47,.79,.63,jacket)
  box(0,.83,lane,.64,.65,.64,skin)
  box(-s*.04,1.14,lane,.71,.24,.71,j%2?ink:wood)
  if(j%3===0)box(s*.31,1.08,lane,.51,.1,.76,jacket)
  else box(-s*.3,.13,lane,.25,.64,.54,'#884e39')
  for(const a of [-1,1]){
   part='foot'
   box(0,-.52,lane+a*.16,.23,.55,.23,dark)
   box(s*.06,-.8,lane+a*.16,.35,.15,.23,ink)
   part='sleeve'
   box(0,.07,lane+a*.37,.21,.56,.18,jacket)
   box(0,-.25,lane+a*.37,.17,.18,.17,skin)
  }
  if(j%4===0){
   part='pup'
   box(s*1.72,-.37,lane,.88,.42,.41,'#cd7741')
   box(s*2.08,-.13,lane,.48,.49,.5,wood)
   box(s*2.34,-.16,lane,.16,.13,.22,ink)
   box(s*1.96,-.27,lane,.11,.4,.51,'#e54934')
   for(const a of [-1,1]){
    box(s*1.99,.02,lane+a*.22,.23,.35,.14,'#754631')
    box(s*(1.72+a*.29),-.715,lane,.16,.32,.33,'#f8e6ca')
   }
   part='tail'
   box(s*1.23,-.17,lane,.14,.53,.15,cream,0,s*.49)
  }
  part=''
  cars.push({parts:blocks.splice(first),speed:s*1.65,offset:j*16.5+phase*13+3*Math.sin(j),lane})
 }
}
function street(z,phase){
 pedestrians(z,phase)
 box(0,-1.10,z,200,.43,7.2,'#455362')
 for(let j=-48;j<=48;j++)box(j*2,-.86,z,1.08,.03,.095,cream)
 for(const s of [-1,1]){
  box(0,-1.005,z+s*4.51,199.9,.26,1.66,'#d7cbbc')
  box(0,-.92,z+s*3.64,199.8,.15,.08,cream)
  for(let j=-4;j<=4;j++){
   const x=j*11+s*3.6
   box(x,.3,z+s*3.91,.12,2.35,.12,dark)
   box(x,1.92,z+s*3.91,.45,.17,.45,dark)
   box(x,1.655,z+s*3.91,.34,.36,.34,'#ffe590')
  }
 }
 for(const x of [-24,0,24])for(let j=-5;j<=5;j++)box(x,-.85,z+j*.59,2,.03,.31,'#ebe7cf')
 // Each lane moves at one speed to preserve the gaps between cars.
 for(const s of [-1,1])for(let j=0;j<9;j++){
  const first=blocks.length,c=['#f56c50','#67bfd6','#ffbe40','#fff2da','#629583','#ae87db'][(j+phase+s+1)%6]
  const lane=z+s*1.67
  box(0,-.826,lane,3.54,.01,1.62,'#303b4b')
  box(0,-.4,lane,3.72,.62,1.62,c)
  box(-s*.12,.16,lane,2.15,.62,1.42,'#294459')
  box(-s*.12,.5,lane,2.12,.14,1.45,c)
  box(-s*.12,.17,lane,.13,.62,1.48,c)
  for(const a of [-1,1]){
   for(const b of [-1,1])box(a*1.14,-.595,lane+b*.8,.58,.58,.21,ink)
   box(s*1.87,-.33,lane+a*.52,.06,.21,.38,cream)
   box(-s*1.87,-.33,lane+a*.52,.06,.21,.32,'#ff4242')
  }
  cars.push({parts:blocks.splice(first),speed:s>0?4.7:-3.8,offset:j*22+phase*7+s*5+Math.sin(j*3.7)*6})
 }
}
function drive(t){
 if(!traffic)return
 let idx=0
 for(const car of cars){
  const x=((car.offset+t*car.speed)%198+198)%198-99
  for(const [m,,,part] of car.parts){
   local.copy(m)
   const e=local.elements
   e[12]+=x
   if(car.lane!==undefined){
    const step=Math.sin(t*7+car.offset)
    const side=Math.sign(e[14]-car.lane)
    if(part==='foot'){e[12]+=side*step*.22;e[13]+=Math.max(0,side*step)*.12}
    if(part==='sleeve')e[12]-=side*step*.21
    if(part==='coat')e[13]+=Math.abs(step)*.075
    if(part==='pup'||part==='tail')e[13]+=Math.abs(Math.sin(t*10))*.105
    if(part==='tail')e[14]+=.21*Math.sin(t*14)
   }
   traffic.setMatrixAt(idx++,local)
  }
 }
 traffic.instanceMatrix.needsUpdate=true
}
const townWidth=55,outerRow=37.8
function neighbourhood(back,shore,pine){
 box(0,-1.69,0,210,1.42,210,'#83ba76')
 street(shore+5.25,1)
 street(back-5.25,2)
 // Separate moving vehicles from the cached shadows of the buildings.
 traffic=new T.InstancedMesh(cube,mat,cars.reduce((n,car)=>n+car.parts.length,0))
 let idx=0
 for(const car of cars)for(const [,color] of car.parts)traffic.setColorAt(idx++,new T.Color(color))
 traffic.frustumCulled=false
 scene.add(traffic)
 drive(sceneTime())
 function house(x,z,j,s){
  const h=j%3===0?5.8:3.26
  const c=['#efb77d','#87b7b0','#ef987c','#b7abc9','#f4ddaa'][j%5]
  const roof=['#525c76','#b45741','#447476'][j%3]
  box(x,h/2-.91,z,7,h,5.6,c)
  box(x,-.7,z,7.16,.45,5.76,cream)
  for(let k=0;k<6;k++)box(x,h-.78+k*.29,z,7.62,.31,6.35-k*1.06,roof)
  box(x+2,h+.54,z-.7,.76,1.84,.81,'#a85c4c')
  box(x,.21,z+s*2.85,1.28,2.21,.2,dark)
  box(x,-.9175,z+s*4.09,1.68,.125,2.55,'#eed4b3')
  for(let y=.63;y<h-1;y+=2.54)for(const a of [-1,1]){
   box(x+a*2.21,y,z+s*2.83,1.6,1.56,.14,cream)
   box(x+a*2.21,y,z+s*2.93,1.35,1.31,.1,j%2?'#91c9dc':'#ffe19a')
   box(x+a*2.21,y,z+s*3,.1,1.35,.08,cream)
   box(x+a*3.52,y,z, .14,1.46,2,'#92c6d9')
  }
  pine(x+4.54,z+s*2,3.65+j%2)
  box(x-2.54,-.48,z+s*4.4,3.12,.88,.82,'#46895a')
 }
 for(let row=0;row<3;row++){
  const offset=outerRow-(2-row)*11
  for(let j=0;j<13;j++){
   const x=(j-6)*10
   house(x,back-offset,j+row*7,1)
   house(x,shore+offset,j+3+row*4,-1)
  }
  if(row)for(const z of [back-offset+5.9,shore+offset-5.9])
   box(0,-.94,z,132,.09,1.34,'#e1ceac')
 }
 for(const s of [-1,1]){
  box(s*29,-.92,(back+shore)/2,2,.1,shore-back,'#e1ceac')
  for(let x=35;x<=townWidth;x+=10){
   if(x>35)box(s*(x-5),-.94,(back+shore)/2,1.4,.09,shore-back,'#e1ceac')
   for(let z=back+5.5,j=0;z<shore-4;z+=10,j++)house(s*x,z,j+s+1+(x-35)/5,1)
  }
 }
}
const commons=[{name:'Kitchen',z:-13.4,c:'#df9350'},{name:'Game room',z:6.8,c:'#7562b2'}]
function visitRoom(z){
 resetView('All')
 const {north,south}=footprint()
 angle=.1;panZ=z-(south-north)/2;zoom=goalZoom=4
 paint()
}
function sharedRoom({name,z,c},game){
 oz=z
 hit={type:'common',label:name,z}
 slab(0,0,8,7,c,.08)
 for(let j=0;j<14;j++)box(0,-.04,-3.25+j*.5,7.98,.08,.49,j%2?'#f2ce9f':'#eec393')
 box(0,.035,.51,6.78,.07,4.5,game?'#473f76':'#8fc5b2')
 for(const s of [-1,1]){
  box(s*3.89,.34,0,.2,.68,7,c)
  box(s*2.52,1.59,-3.37,2.95,3.18,.24,c)
  box(s*2.52,3.2,-3.37,3,.12,.3,cream)
  box(s*2.4,.18,3.38,2.78,.36,.19,cream)
 }
 if(!game){
  box(0,1.6,-3.37,2.14,3.2,.25,c)
  box(0,2.14,-3.2,3.6,1.6,.15,cream)
  box(0,2.14,-3.1,3.32,1.42,.09,'#95dce1')
  box(0,2.14,-3,.12,1.49,.12,cream)
  for(let j=0;j<4;j++){
   box(-1.6+j*1.43,.57,-2.62,1.4,1.14,1.06,'#2d726b')
   box(-1.6+j*1.43,.88,-2.05,.44,.07,.07,cream)
  }
  box(.54,1.2,-2.6,5.84,.17,1.25,cream)
  box(-3,1.38,-2.46,1.37,2.76,1.36,'#d7e5df')
  box(-3,1.96,-1.77,1.38,.072,.07,dark)
  box(-2.51,1.44,-1.74,.09,.63,.1,wood)
  box(-1.4,1.8,-2.58,1.05,1.05,.84,'#dd5243')
  box(-1.4,1.73,-2.11,.82,.69,.19,dark)
  box(-1.4,1.48,-1.98,.31,.35,.29,cream)
  box(.65,1.31,-2.56,1.38,.1,.76,'#66848f')
  box(.65,1.68,-2.87,.11,.73,.11,dark)
  box(.65,1.99,-2.64,.11,.11,.5,dark)
  plant(2.84,-2.52,.98,1.29)
  box(-2.38,.61,1.17,1.26,1.08,2.96,'#2d726b')
  box(-2.38,1.2,1.17,1.65,.18,3.26,wood)
  for(let i=0;i<3;i++)box(-2.42,1.45,.42+i*.36,.32,.32,.31,['#d94331','#ffbd32','#85b73c'][i],.4)
  for(const x of [1.48,2.84])chair(x,2.32,c,.07,-1)
 }else{
  for(const s of [-1,1]){
   const x=s*2.55,accent=s<0?'#ff7b99':'#50ead4'
   box(x,1.22,-2.33,1.61,2.34,1.38,ink)
   box(x,2.62,-2.23,1.78,.5,1.64,accent)
   box(x,1.74,-1.61,1.31,1.12,.1,'#275175')
   for(let j=0;j<5;j++)box(x+(j-2)*.21,1.55+j%3*.21,-1.54,.18,.18,.06,j%2?cream:accent)
   box(x,1.1,-1.37,1.66,.19,.66,c)
   box(x-.42,1.32,-1.31,.13,.42,.13,cream)
   box(x-.42,1.56,-1.31,.25,.23,.25,'#fe5359')
   box(x+.4,1.25,-1.3,.24,.14,.24,accent)
  }
  box(0,.54,1.79,2.75,.94,1.43,dark)
  box(0,1.12,1.79,3.65,.22,1.97,wood)
  box(0,1.24,1.79,3.42,.06,1.75,'#218765')
  for(let i=0;i<6;i++)box(-1+i*.36,1.38,1.55+(i%3)*.26,.19,.19,.19,[cream,c,'#ffa933'][i%3],.3)
  for(const s of [-1,1])plant(3.21,2.51,1.42,.07)
 }
 const b=labelButton('shared:'+name,'pin')
 b.textContent=name;b.style.setProperty('--pin',c);b.onclick=()=>visitRoom(z)
 pins.push({b,p:new T.Vector3(0,3.7,z-3.1)})
 oz=0;hit=null
}
function coast(){
 ox=oz=0;hit=null
 // Shared rooms open onto the north and south ends of the hall.
 const {north,south}=footprint()
 const back=-north-2.55,shore=south+2.55,mid=(shore+back)/2,len=shore-back
 // Two landings and a continuous runner join the staggered department entrances.
 for(const z of [0,-stagger]){
  slab(0,z,8,6.6,'#edc28b',.08)
  for(let j=0;j<12;j++)box(0,-.04,z-3.025+.55*j,8,.08,.54,'#fae1b5')
 }
 // Each runner ends inside the clear opening, on the same axis used for walks.
 for(const room of rooms){
  const inner=.78,outer=4.05
  box(Math.sign(room.x)*(inner+outer)/2,.019,room.z+room.door,outer-inner,.038,1.54,'#416c78')
 }
 box(0,.019,-stagger/2,1.56,.038,6.6+stagger,'#416c78')
 for(const s of [-1,1]){
  for(const z of [-3.1-stagger,3.1]){
   box(3.77*s,1.42,z,.37,2.84,.37,cream)
   box(3.77*s,2.95,z,.56,.27,.54,wood)
  }
  box(2.93*s,1.49,-3.05-stagger,1.52,2.78,.16,'#a8e7ec')
  box(2.08*s,1.47,-3.05-stagger,.17,2.94,.17,cream)
  plant(2.92*s,-2.48-stagger,1.07)
  const counter=s<0?-4.9:-1.9
  box(2.66*s,.56,counter,2.09,1.12,.86,wood)
  box(2.66*s,1.16,counter,2.27,.13,.98,cream)
  plant(3.12*s,counter,.4,1.23)
  for(let j=0;j<5;j++)box(s*.82,-.0885-j*.177,10.525+j*.45,1.64,.177,.45,cream)
 }
 box(0,3,-3.09-stagger,7.81,.22,.33,wood)
 box(0,-1.69,mid,55,1.4,len,'#ac8c68')
 box(0,-.98,mid,55.05,.19,len+.08,'#74b670')
 box(0,-.8975,shore+.8,2.65,.165,1.6,'#fedb9e')
 const pathLength=shore-12.55
 const tiles=Math.ceil(pathLength/.82)
 for(let j=0;j<tiles;j++)box(0,-.85,12.55+(j+.5)*pathLength/tiles,2.6,.07,pathLength/tiles-.02,'#fedb9e')
 commons.forEach(sharedRoom)
 function pine(x,z,h){
  box(x,-.98+h*.265,z,.28,h*.53,.28,'#745042')
  for(let k=0;k<4;k++){
   const w=h*(.52-.096*k)
   box(x,-.9+h*(.38+.175*k),z,w,h*.26,w,['#146254','#207f64','#3e9b65','#75b765'][k],.12)
  }
 }
 for(const s of [-1,1]){
  for(let z=back+1;z<shore-1;z+=3.21)pine(26.2*s,z,3.5+Math.cos(z)*1.1)
  for(const x of [3.3,6.6,8.9,12.7,16.9,20.2,23.6])pine(s*x,back+1,3.9)
  if(shore>16)pine(s*2.99,14,3.4)
  for(let i=0;i<34;i++){
   const x=s*(2.9+i*.69)
   box(x,-.64,shore-1.11,.67,.49,.74,i%2?'#3c9766':'#6eb859')
   if(i%3)box(x,-.32,shore-1.11,.25,.15,.26,i%2?'#ffcd55':'#ff9673')
  }
  box(s*1.76,.04,shore-.57,.13,1.92,.13,dark)
  box(s*1.76,1,shore-.57,.39,.5,.39,'#ffec9f');box(s*1.76,1.3,shore-.57,.52,.11,.52,dark)
 }
 // Orchard and picnic terrace beside the shorter wing.
 const terrace=rooms[3].z+rooms[3].depth-3.2
 for(let j=0;j<12;j++)box(9,-.85,terrace+.28+j*.46,10,.16,.44,j%2?'#cc905e':'#dfaa77')
 for(const x of [6.4,11.4]){
  for(const z of [-1,0,1]) {
   const underside=(z?-.36:.02)-.085
   for(const dx of [-.93,.93])box(x+dx,(underside-.77)/2,terrace+2.7+z,.18,underside+.77,.32,wood)
   box(x,z?-.36:.02,terrace+2.7+z,2.67,.17,z?.48:1.04,cream)
  }
 }
 for(const x of [15.3,17.4])for(const z of [1.6,4.6])pine(x,terrace+z,3.9)
 neighbourhood(back,shore,pine)
 for(let i=0;i<5;i++){
  const x=0,z=mid
  moving.push({idx:blocks.length,kind:'bird',s:0,i})
  box(x,6,z,.82,.22,.29,cream)
  for(const s of [-1,1]){
   const idx=blocks.length
   box(x,6,z+s*.47,.39,.095,.8,cream)
   moving.push({idx,kind:'bird',s,i})
  }
 }
}
function addActor(a,x,z,scale,c,i){
 const first=blocks.length
 const bx=ox,bz=oz
 ox=oz=0
 person(0,0,a,c)
 part='mug'
 box(.36,1.36,.74,.28,.32,.28,cream)
 box(.36,1.53,.74,.23,.015,.23,'#733921')
 box(.54,1.36,.74,.13,.14,.09,cream)
 part='steam'
 for(let j=0;j<3;j++)box(.36,1.65+j*.15,.74,.07,.09,.07,cream)
 part='ticket'
 box(.41,1.58,.71,.56,.47,.049,'#ffca4c')
 box(.41,1.66,.74,.36,.045,.02,dark)
 box(.37,1.55,.74,.28,.036,.02,dark)
 part=''
 ox=bx;oz=bz
 const b=labelButton(a.id,'speech');b.dataset.id=a.id;b.style.setProperty('--pin',c)
 if(!b.childElementCount)b.append(document.createElement('b'),document.createElement('span'))
 actors.push({id:a.id,first,end:blocks.length,x,z,bx,bz,scale,b,p:new T.Vector3(),i})
}
const root=new T.Matrix4(),local=new T.Matrix4(),result=new T.Matrix4(),v=new T.Vector3()
// Walk behind the chair and along the main aisle to this department's hall door.
function hallPath(actor){
 const {x,z,bx,bz,i}=actor
 const door=bz+rooms[i].door
 const aisle=bz+z-1.18
 const exit=bx+x-Math.sign(x)*1.03
 return [[bx+x,bz+z],[exit,bz+z],[exit,aisle],[bx,aisle],[bx,door],[0,door]]
}
function sharedTrip(actor,a,t,now){
 if(focus!=='All'||a.status==='walking')return
 const recent=state.scrum.feed.find(m=>now>=m.at&&now-m.at<30000&&
  (m.from===a.name||m.to===a.name)&&team.some(p=>p.name===m.from)&&team.some(p=>p.name===m.to)&&m.from!==m.to)
 let path,activity,age,game=false,kitchen=false
 if(recent){
  if(recent.to===a.name)return {receiving:true}
  const other=actors.find(p=>p.id===team.find(member=>member.name===recent.to).id)
  const destination=hallPath(other).reverse().slice(0,-2)
  path=hallPath(actor).concat(destination)
  activity='Visiting '+recent.to
  age=(now-recent.at)/1000
 }else{
  if(a.status!=='idle'||a.ticket||a.question||actor.turn<0)return
  const clock=t+actor.i*6
  const round=Math.floor(clock/36)
  if(round%actor.count!==actor.turn)return
  age=clock%36
  if(age>30)return
  game=(Math.floor(round/actor.count)+actor.i)%2===1
  kitchen=!game
  activity=game?'Arcade break':'Kitchen break'
  const right=actor.i%2?1:-1
  // Stay on the centreline until the full character has cleared the jambs.
  path=hallPath(actor)
  const inside=game?6.25:-14.42
  path.push([0,inside],[right*(game?(actor.i<2?2.95:2.05):(actor.i<2?.55:1.62)),inside])
 }
 const points=path.filter(([x,z],i)=>!i||x!==path[i-1][0]||z!==path[i-1][1]).map(([x,z])=>[x-actor.bx,z-actor.bz])
 return {points,age,game,kitchen,activity}
}
function pose(actor,a,now,t){
 const {first,end,x,z,bx,bz,scale}=actor
 const walk=a.status==='walking'&&!paused,live=['working','chat'].includes(a.status)
 const visit=sharedTrip(actor,a,t,now)
 const visiting=!!visit?.points
 const free=!visit&&!a.question&&['idle','review'].includes(a.status)
 const routine=free?(t+actor.i*5+2):0
 const slot=Math.floor(routine/23),elapsed=routine%23
 const outing=visiting||(focus!=='All'&&free&&actor.turn===slot%actor.count&&elapsed<18)
 const stroll=!visiting&&outing&&actor.lounge&&Math.floor(slot/actor.count)%2===1
 const coffee=visiting?visit.kitchen:outing&&!stroll
 const idle=free&&!outing?(t+a.seat*4.3)%15:0
 const f=visiting?visit.age/30:outing?elapsed/18:walk?Math.min(1,Math.max(0,(now-a.walk)/5400)):0
 const aisled=z>1,side=0
 const target=coffee?-2.32:(x<0?.85:2.43)+rooms[actor.i].boardOffset
 const path=visiting?visit.points:stroll?[[x,z],[x,-.96],[0,-.96],[0,4.87]]:aisled?[[x,z],[x,z-.96],[side,z-.96],[side,-1.38],[target,-1.38],[target,-2.03]]:[[x,z],[x,-1.23],[target,-1.23],[target,-2.03]]
 if(coffee&&!visiting){
  path.pop()
  path[path.length-1][1]=-1.26
 }
 if(!visiting){
  const exit=x-Math.sign(x)*1.03
  path[1]=[exit,z-1.18]
  path.splice(1,0,[exit,z])
 }
 const lengths=path.slice(1).map(([dx,dz],i)=>Math.hypot(dx-path[i][0],dz-path[i][1]))
 const distance=lengths.reduce((sum,n)=>sum+n,0)
 const duration=T.MathUtils.clamp(distance/2.5,1.1,6.3)
 const trip=visiting?Math.min(1,Math.min(f,1-f)/.39):outing?T.MathUtils.clamp((9-Math.abs(elapsed-9)-(6.3-duration))/duration,0,1):T.MathUtils.clamp((Math.min(f,1-f)-.04)/.37,0,1)
 const stride=trip>0&&trip<1
 actor.breaking=trip>0&&outing
 actor.activity=visiting&&!visit.kitchen&&!visit.game?visit.activity:''
 const stretch=stroll&&trip===1?Math.sin((elapsed-6.3)*Math.PI/5.4):idle>4&&idle<7?Math.sin((idle-4)*Math.PI/3):0
 const wave=idle>10&&idle<12?Math.sin((idle-10)*Math.PI/2):0
 let d=trip*distance,px=x,pz=z,angle=0
 if(walk||actor.breaking)for(let k=0;k<lengths.length;k++){
  const [u,w]=path[k],dx=path[k+1][0]-u,dz=path[k+1][1]-w
  const p=Math.min(1,d/lengths[k])
  px=u+dx*p;pz=w+dz*p
  angle=Math.atan2(dx,dz)+(f>.5?Math.PI:0)
  if(d<=lengths[k])break
  d-=lengths[k]
 }
 if(trip===1)angle=Math.PI*(1-T.MathUtils.smoothstep(f,.5,.59))
 if(visiting&&trip===1)angle=visit.game?Math.PI:.2*Math.sin(t*3)
 if(trip===0)angle=0
 if(stroll&&trip===1)angle=.35*Math.sin(t*1.6)
 if(coffee&&trip===1)angle=Math.PI*(1-T.MathUtils.smoothstep(f,.44,.51))
 const sip=coffee&&f>.51&&f<.64?Math.sin((f-.51)*Math.PI/.13):0
 if(idle>0)angle=.32*Math.sin(idle*1.7)*Math.sin(idle*Math.PI/15)
 const beat=Math.sin(t*(outing?8:13)+a.seat)
 const breath=Math.sin(t*2.7+a.seat)*.023
 const height=(trip===0?.07:.025)+(stride?Math.abs(beat)*.105:0)
 const size=scale+(1-scale)*T.MathUtils.smoothstep(trip,.72,1)
 root.makeRotationY(angle).scale(v.setScalar(size)).setPosition(bx+px,height,bz+pz)
 actor.p.set(bx+px,height+size*2.62,bz+pz)
 for(let k=first;k<end;k++){
  const [m,,,body]=blocks[k],sign=Math.sign(m.elements[12])
  local.copy(m)
  const q=local.elements
  if(body==='leg'){
   if(trip===0)q[14]+=.49
   if(stride){q[14]+=sign*beat*.32;q[13]+=Math.max(0,sign*beat)*.17}
  }else if(body==='thigh'){
   if(trip!==0)local.makeScale(0,0,0)
  }else if(body==='mug'||body==='steam'){
   if(!coffee||f<.4||trip===0)local.makeScale(0,0,0)
   else{
    q[12]-=.29*sip;q[13]+=.27*sip;q[14]-=.22*sip
    if(body==='steam'){
     const rise=((m.elements[13]-1.65)+t*.51)%.48
     q[13]=1.64+rise+.27*sip
     q[12]+=.09*Math.sin(t*5+rise*9)
    }
   }
  }else if(body==='ticket'){
   if(!walk||f>.96)local.makeScale(0,0,0)
   else if(f<.5){
    // Slide the assigned note from the wall into the raised hand.
    const lift=T.MathUtils.smoothstep(f,.415,.5)
    local.setPosition(bx+target-.41,m.elements[13]+.71-.64*lift,bz-2.67-.07*lift+(m.elements[14]-.71))
    world.setMatrixAt(k,local)
    continue
   }else{
    q[13]+=beat*.03
    // Keep the carried note visible at the employee's side on the return trip.
    q[12]+=.2*T.MathUtils.smoothstep(f,.5,.59)
   }
  }else if(body==='arm'){
   if(actor.breaking&&(!stroll||stride)){
    if(coffee&&sign>0&&f>=.4){q[12]-=.29*sip;q[13]+=.27*sip;q[14]-=.22*sip}
    else if(visiting&&trip===1){q[13]+=.12+sign*.13*Math.sin(t*(visit.game?10:4))}
    else if(stride){q[13]-=.22;q[14]-=sign*beat*.26}
   }else if(free){
    const lift=stretch+(sign>0?wave:0)
    q[12]+=sign*lift*(.29+wave*.18*Math.sin(t*12))
    q[13]+=lift*(.61+q[14]*.8);q[14]*=1-.77*lift
   }else if(walk){
    q[13]+=trip===1?.49:f>.5&&sign===1?.28:-.24
    q[14]+=stride?-sign*beat*.24:0
   }else if(live)q[13]+=Math.max(0,beat*sign)*.12
  }else if(body==='head'||body==='eye'){
   q[13]+=breath+.08*stretch
   q[14]+=.09*sip
   q[14]+=live?.05:0
   q[12]+=.055*Math.sin(t*.96+a.seat)
   if(body==='eye'&&(t+a.seat)%4.2<.15)q[5]*=.1
  }
  world.setMatrixAt(k,result.multiplyMatrices(root,local))
 }
}
function message(a,now){
 const ticket=state.board.find(t=>t.id===a.ticket)
 const last=a.log?.at(-1)
 const recent=last&&last.kind!=='you'&&now-last.at<45000?last.text:''
 const title=ticket?'#'+ticket.number+' '+ticket.title:''
 if(a.status==='walking')return (now-a.walk<2700?'Picking up ':'Taking back ')+title
 if(a.status==='chat'||((a.chatWait||[]).length&&!['working','walking'].includes(a.status)))return a.chatLive||(a.chatKind==='ticket'?'Writing a ticket…':'Replying…')
 if(a.question)return a.question
 if(a.status==='review')return title?'Ready for review · '+title:'Report ready'
 if(a.status==='blocked')return 'Blocked · '+(title||last?.text||'Check desk')
 if(a.status==='paused')return 'Paused · '+title
 if(a.status==='working')return a.live||recent||title||'Working on a direct request'
 return a.live||'Available for pickup'
}
function layout(){
 if(!world||!host.clientWidth)return
 const w=host.clientWidth,h=host.clientHeight,now=Date.now()
 host.classList.toggle('crowded',focus!=='All'&&actors.length>3)
 const occupied=[]
 function place(b,p,speech=false){
  const pos=p.clone().project(camera),cx=(1+pos.x)*w/2,cy=(1-pos.y)*h/2
  // Use visibility, not display:none. Even a colliding label keeps its dimensions.
  const bw=b.offsetWidth,bh=b.offsetHeight
  const base=speech?cy-bh-7:cy-bh/2
  const clamp=(n,max)=>Math.max(5,Math.min(max-5,n))
  const offsets=speech?[[0,0],[0,-30],[-bw*.33,0],[bw*.33,0],[-bw*.42,0],[bw*.42,0],[0,-56],[-bw*.35,-56],[bw*.35,-56],[0,9],[-bw*.4,-30],[bw*.4,-30],[-bw*.4,9],[bw*.4,9],[0,-82],[-bw*.39,-85],[bw*.39,-85],[0,-110]]:[[0,0],[0,22],[0,-22]]
  if(cx>=0&&cx<=w&&cy>=0&&cy<=h)for(const [dx,dy] of offsets){
   const left=clamp(cx-bw/2+dx,w-bw),top=Math.max(47,Math.min(h-bh-52,base+dy))
   if(occupied.some(r=>left<r.right+4&&left+bw>r.left-4&&top<r.bottom+4&&top+bh>r.top-4))continue
   occupied.push({left,top,right:left+bw,bottom:top+bh})
   b.style.left=Math.round(left+bw/2)+'px';b.style.top=Math.round(top+bh/2)+'px'
   if(speech)b.style.setProperty('--tail',Math.min(bw-13,Math.max(13,cx-left))+'px')
   b.style.visibility='visible'
   return true
  }
  b.style.visibility='hidden'
  return false
 }
 const candidates=actors.map(actor=>{
  const a=team.find(b=>b.id===actor.id)
  const rank=a.status==='walking'?0:actor.breaking?2:['working','chat'].includes(a.status)?1:a.status==='idle'?3:2
  return {actor,a,rank}
 }).sort((a,b)=>a.rank-b.rank||a.a.seat-b.a.seat)
 const spoken=new Set()
 function speak({actor,a,rank}){
  const {b,p,i}=actor
  if(a.status==='idle'&&!a.question&&!actor.activity&&!(a.chatWait||[]).length){
   b.style.visibility='hidden'
   b.lastChild.textContent=''
   return
  }
  const show=bubbles&&(focus!=='All'||(rank<3&&!spoken.has(i)))
  if(!show&&focus==='All'){b.style.visibility='hidden';return}
  b.classList.toggle('compact',!show)
  const text=show?(actor.activity||message(a,now)).replace(/\s+/g,' ').slice(0,180):''
  if(b.lastChild.textContent!==text)b.lastChild.textContent=text
  if(b.firstChild.textContent!==a.name)b.firstChild.textContent=a.name
  b.title=a.name+' · '+(actor.activity||message(a,now))
  if(place(b,p,true))spoken.add(i)
 }
 candidates.filter(x=>x.rank===0).forEach(speak)
 for(const {b,p} of pins)place(b,p)
 candidates.filter(x=>x.rank>0).forEach(speak)
}
let previous=0,lastLayout=0,frameId=0
function wakeScene(){
 cancelAnimationFrame(frameId)
 previous=lastLayout=-Infinity
 if(!document.hidden)frameId=requestAnimationFrame(animate)
}
function setMotion(value){
 if(value===paused)return
 const now=performance.now()
 if(value)stoppedAt=now
 else{timePaused+=now-stoppedAt;stoppedAt=null}
 paused=value
 motionLabel()
 wakeScene()
}
motionButton.onclick=()=>{
 setMotion(!paused)
 localStorage.setItem('officeMotion',paused?'off':'on')
}
window.addEventListener('storage',e=>{
 if(e.key==='officeMotion')setMotion(e.newValue==='off')
})
document.addEventListener('visibilitychange',wakeScene)
window.addEventListener('pageshow',wakeScene)
canvas.addEventListener('webglcontextrestored',()=>{
 renderer.shadowMap.needsUpdate=true
 wakeScene()
})
function drawScreen({idx,id,seat,chat},t){
 const actor=actors.find(a=>a.id===id)
 const clock=(actor?.breaking?0:t)*(chat?1.55:1.04)+seat*1.73
 const line=Math.floor(clock),phase=clock-line
 const shift=T.MathUtils.smoothstep(phase,.84,1)*.135
 let end=0
 for(let row=0;row<4;row++){
  const n=idx+row*2
  const width=(.32+.46*(.5+.5*Math.sin((line+row)*17.2)))*(row===3?Math.ceil(Math.min(1,phase/.8)*12)/12:1)
  for(let j=0;j<2;j++){
   local.copy(blocks[n+j][0])
   const e=local.elements
   e[13]+=shift
   if(row===0)e[5]*=1-shift/.135
   if(j){
    e[12]+=(width-e[0])/2
    e[0]=width
    end=e[12]+width/2
   }
   world.setMatrixAt(n+j,local)
  }
 }
 local.copy(blocks[idx+8][0])
 local.elements[12]=end+.045
 local.elements[13]+=shift
 if(phase>.84||Math.floor(clock*5)%2)local.elements[0]=0
 world.setMatrixAt(idx+8,local)
 local.copy(blocks[idx+9][0])
 const progress=(clock%5)/5
 local.elements[12]-=.52*(1-progress)
 local.elements[0]*=progress
 world.setMatrixAt(idx+9,local)
}
function animate(ms){
 frameId=requestAnimationFrame(animate)
 if(world&&host.clientWidth&&goalZoom!==zoom){
  const next=Math.abs(goalZoom-zoom)<.002?goalZoom:zoom+(goalZoom-zoom)*.32
  shift(anchorX*(1-zoom/next),anchorY*(1-zoom/next))
  zoom=next
  paint()
 }
 if(!renderer||!world||document.hidden||!host.clientWidth||renderer.getContext().isContextLost())return
 const walking=team.some(a=>a.status==='walking')||actors.some(a=>a.breaking)
 if(ms-previous<(paused?250:33))return
 previous=ms
 const now=Date.now(),t=sceneTime(ms)
 for(const actor of actors)pose(actor,team.find(a=>a.id===actor.id),now,t)
 drive(t)
 for(const item of moving){
  const {idx,kind,s,i}=item
  if(kind==='monitor'){
   drawScreen(item,t)
   continue
  }
  const m=blocks[idx][0]
  local.copy(m)
  const e=local.elements
  if(kind==='bird'){
   const phase=t*.17+i*.06
   const flap=Math.sin(t*8+i)*(.22+.58*Math.max(0,Math.sin(t*1.4+i)))
   const radius=30+i%3*1.35
   const yaw=Math.atan2(-radius*Math.sin(phase),20*Math.cos(phase))-Math.PI/2
   const wing=s*.46*Math.cos(flap)
   local.makeRotationY(yaw)
   if(s)local.multiply(result.makeRotationX(-s*flap))
   local.scale(v.set(m.elements[0],m.elements[5],m.elements[10]))
   local.setPosition(radius*Math.cos(phase)+wing*Math.sin(yaw),
    6+i*.34+Math.sin(t*1.5+i)*.37+Math.abs(s)*.42*Math.sin(flap),
    m.elements[14]-s*.47+20*Math.sin(phase)+wing*Math.cos(yaw))
  }
  world.setMatrixAt(idx,local)
 }
 world.instanceMatrix.needsUpdate=true
 if(walking&&ms-lastLayout>75)renderer.shadowMap.needsUpdate=true
 renderer.render(scene,camera)
 if(ms-lastLayout>(walking?65:1500)){layout();lastLayout=ms}
}
function rebuild(){
 for(const panel of counterFaces.splice(0)){
  scene.remove(panel);panel.material.map.dispose();panel.material.dispose()
 }
 if(traffic){scene.remove(traffic);traffic.dispose();traffic=null;cars.length=0}
 pins=[];blocks=[];actors=[];moving=[];hover=null;hint.hidden=true
 if(world){scene.remove(world);world.dispose()}
 if(!renderer){
  overlay.replaceChildren();overlay.className='fallback'
  departments.forEach((name,i)=>{const b=document.createElement('button');b.dataset.room=name;b.textContent=name;b.style.color=colors[i];overlay.append(b)})
  return
 }
 measureRooms()
 if(focus==='All')coast()
 for(let i=0;i<4;i++)if(focus==='All'||focus===departments[i])buildRoom(i)
 const active=new Set([...actors,...pins].map(item=>item.b))
 for(const [key,b] of labels)if(!active.has(b)){b.remove();labels.delete(key)}
 world=new T.InstancedMesh(cube,mat,blocks.length)
 blocks.forEach(([m,c],i)=>{world.setMatrixAt(i,m);world.setColorAt(i,new T.Color(c))})
 for(const actor of actors){
  const peers=actors.filter(other=>other.i===actor.i&&team.some(a=>a.id===other.id&&!a.question&&(focus==='All'?a.status==='idle'&&!a.ticket:['idle','review'].includes(a.status))))
  actor.lounge=actors.filter(other=>other.i===actor.i).length<=4
  actor.turn=peers.indexOf(actor);actor.count=peers.length||1
  pose(actor,team.find(a=>a.id===actor.id),Date.now(),sceneTime())
 }
 world.frustumCulled=false
 world.castShadow=world.receiveShadow=true
 scene.add(world);renderer.shadowMap.needsUpdate=true
 paint()
}
const homePitch=Math.atan2(47.8,49)
const homeAngle=dept=>dept==='All'?-.23:.32
let panX=0,panZ=0,pitch=homePitch,goalZoom=1,anchorX=0,anchorY=0,minZoom=.65,minPitch=.32
function resetView(dept){
 angle=homeAngle(dept)
 pitch=homePitch
 panX=panZ=0
 goalZoom=zoom=1
}
// Map screen pixels to the floor plane at the current orbit and scale.
function shift(dx,dy){
 const unit=2*camera.top/host.clientHeight
 const right=dx*unit,forward=dy*unit/Math.sin(pitch)
 panX+=right*Math.cos(angle)+forward*Math.sin(angle)
 panZ+=forward*Math.cos(angle)-right*Math.sin(angle)
}
function paint(){
 const w=host.clientWidth,h=host.clientHeight
 if(!renderer||!world||!w||!h)return
 if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false)
 const r=rooms[departments.indexOf(focus)]
 const {north,south}=footprint()
 const x=r?r.x+r.side*r.reach/2:0,z=r?r.z+r.depth/2-3.2:(south-north)/2
 const center=new T.Vector3(x,1.2,z)
 const radius=68.45*Math.cos(pitch)
 camera.position.set(x+Math.sin(angle)*radius,1.2+68.45*Math.sin(pitch),z+Math.cos(angle)*radius);camera.lookAt(center)
 const halfX=r?7.2+r.reach/2:31,halfZ=r?r.depth/2+.24:(north+south)/2+5.9
 // Fit the home view only. Orbiting changes the silhouette, never the zoom.
 const yaw=Math.abs(homeAngle(focus)),sin=Math.sin(yaw),cos=Math.cos(yaw)
 const width=2*(halfX*cos+halfZ*sin)
 const depth=2*(halfX*sin+halfZ*cos)
 const projectedHeight=depth*Math.sin(homePitch)+4.62*Math.cos(homePitch)
 const fit=Math.max(projectedHeight*h/Math.max(1,h-106),width*h/Math.max(1,w-42))
 let height=fit/zoom
 minZoom=.65;minPitch=.32
 if(!r){
  // Keep the ground-plane diagonal inside the town at every yaw. Reserve
  // space for the offset between the orbit target and street level.
  const townDepth=(north+south)/2+2.55+outerRow
  const aspect=w/h,range=Math.min(townWidth,townDepth)-4
  const maxHeight=2*range/Math.hypot(aspect,1/Math.sin(pitch))
  const baseHeight=Math.min(fit,maxHeight*4)
  minZoom=Math.max(.65,baseHeight/maxHeight)
  zoom=Math.max(zoom,minZoom);goalZoom=Math.max(goalZoom,minZoom)
  height=baseHeight/zoom
  const limit=2*range/(baseHeight/Math.min(zoom,goalZoom))
  minPitch=Math.max(.32,Math.asin(Math.min(1,1/Math.sqrt(limit*limit-aspect*aspect))))
  const dx=height*aspect/2,dz=height/(2*Math.sin(pitch))
  const u=Math.sin(angle),v=Math.cos(angle),offset=2.18/Math.tan(pitch)
  const marginX=townWidth-dx*Math.abs(v)-dz*Math.abs(u)
  const marginZ=townDepth-dx*Math.abs(u)-dz*Math.abs(v)
  panX=T.MathUtils.clamp(panX,offset*u-marginX,offset*u+marginX)
  panZ=T.MathUtils.clamp(panZ,offset*v-marginZ,offset*v+marginZ)
 }
 panX=T.MathUtils.clamp(panX,-halfX,halfX)
 panZ=T.MathUtils.clamp(panZ,-halfZ,halfZ)
 camera.position.x+=panX;camera.position.z+=panZ
 camera.updateMatrixWorld()
 camera.left=-height*w/h/2;camera.right=-camera.left;camera.top=height/2;camera.bottom=-camera.top
 camera.updateProjectionMatrix()
 renderer.render(scene,camera)
 layout()
}
window.updateFloor=(members,dept)=>{
 const key=JSON.stringify([dept,members.map(a=>[a.id,a.name,a.department,a.status,a.seat,a.walk,a.ticket,a.stars,!!a.question]),state.board.map(t=>[t.id,t.title,t.department,t.priority,t.stage])])
 team=members
 if(key===last){if(!canvas.clientWidth)return;paint();return}
 if(dept!==focus)resetView(dept)
 last=key;team=members;focus=dept;rebuild()
}
new ResizeObserver(paint).observe(host)
const bind=(id,fn)=>document.getElementById(id).onclick=()=>{fn();paint()}
bind('rotL',()=>angle-=Math.PI/8);bind('rotR',()=>angle+=Math.PI/8)
function zoomTo(value,x=0,y=0){
 goalZoom=T.MathUtils.clamp(value,minZoom,4)
 anchorX=x;anchorY=y
}
bind('plus',()=>zoomTo(goalZoom*1.2));bind('minus',()=>zoomTo(goalZoom/1.2))
bind('homeView',()=>resetView(focus))
canvas.addEventListener('wheel',e=>{
 if(e.ctrlKey||!world)return
 e.preventDefault()
 hint.hidden=true
 const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?host.clientHeight:1)
 zoomTo(goalZoom*Math.exp(-T.MathUtils.clamp(delta*.0015,-.5,.5)),e.offsetX-host.clientWidth/2,e.offsetY-host.clientHeight/2)
},{passive:false})
let orbit=false
bind('cameraMode',()=>{
 orbit=!orbit
 const button=document.getElementById('cameraMode')
 button.textContent=orbit?'Orbit':'Pan'
 button.setAttribute('aria-pressed',String(orbit))
})
const ray=new T.Raycaster()
function target(e){
 if(!world)return null
 const rect=canvas.getBoundingClientRect()
 ray.setFromCamera({x:(e.clientX-rect.left)/rect.width*2-1,y:1-(e.clientY-rect.top)/rect.height*2},camera)
 for(const point of ray.intersectObject(world,false)){
  const item=blocks[point.instanceId][2]
  if(item)return item
 }
 return null
}
function interact(item){
 if(!item)return
 if(item.type==='common')visitRoom(item.z)
 if(item.type==='board')go('boards',item.dept)
 if(item.type==='ticket')taskModal(state.board.find(t=>t.id===item.id))
 if(item.type==='room')go('floor',item.dept)
 if(item.type==='desk')choose(item.id)
 if(item.type==='hire'){
  if(free()<0)return toast('All desks are occupied.')
  go('floor',item.dept);hire(free())
 }
}
let start,lastMove=0
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(start||!world)return
 canvas.setPointerCapture(e.pointerId)
 goalZoom=zoom
 start={id:e.pointerId,x:e.clientX,y:e.clientY,rotate:e.button===2||e.shiftKey||orbit&&e.button===0,drag:false}
 hint.hidden=true
}
canvas.onpointermove=e=>{
 if(start){
  if(e.pointerId!==start.id)return
  const dx=e.clientX-start.x,dy=e.clientY-start.y
  if(!start.drag&&Math.hypot(dx,dy)<5)return
  start.drag=true
  start.x=e.clientX;start.y=e.clientY
  canvas.style.cursor='grabbing'
  if(start.rotate){
   angle+=dx*.008
   pitch=T.MathUtils.clamp(pitch+dy*.006,minPitch,1.49)
  }else shift(-dx,-dy)
  paint()
  return
 }
 if(e.timeStamp-lastMove<55)return
 lastMove=e.timeStamp
 const item=target(e)
 canvas.style.cursor=item?'pointer':'grab'
 if(item!==hover)hover=item
 hint.hidden=!item||item.type==='room'
 if(!hint.hidden){
  hint.textContent=item.label
  hint.style.left=Math.max(6,Math.min(host.clientWidth-hint.offsetWidth-6,e.offsetX+12))+'px'
  hint.style.top=Math.max(6,e.offsetY-hint.offsetHeight-10)+'px'
 }
}
canvas.onpointerup=e=>{
 if(start?.id!==e.pointerId)return
 const click=!start.drag&&e.button===0&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<5
 start=null
 canvas.style.cursor='grab'
 if(click)interact(target(e))
}
canvas.onpointerleave=()=>{hint.hidden=true;hover=null}
canvas.onlostpointercapture=e=>{if(start?.id===e.pointerId)start=null}
wakeScene()
if(typeof state!=='undefined'&&state)window.updateFloor(state.team.filter(visible),room)
