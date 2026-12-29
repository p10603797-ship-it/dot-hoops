import {$,actionIcon} from './design.js'
export const defaultKeys={Up:'KeyW',Down:'KeyS',Left:'KeyA',Right:'KeyD',Shoot:'Space',Pass:'KeyE',Sprint:'ShiftLeft',Skill:'KeyF',Screen:'KeyQ',Guard:'KeyG',Steal:'KeyR',Block:'KeyB',Switch:'Tab','Box out':'KeyX',Dunk:'KeyV',Bank:'KeyC',Lob:'KeyL',Bounce:'KeyP'}
export const defaultPad={Shoot:0,Pass:1,Sprint:7,Screen:5,Guard:6,Steal:2,Block:3,Switch:4,Skill:8}
const codes={Shoot:1,Pass:2,Sprint:4,Screen:8,Guard:16,Steal:32,Block:64,Rebound:64,Skill:128,Call:256,'Box out':512,Dunk:1024,Lob:2048,Bounce:4096,Bank:8192}
const pad=$('#pad'),stick=$('#stick'),move=$('#move'),cap=$('#stick i'),zone=$('#controls')
export function createControls(api){
 const held=new Map(),blocked=new Set()
 let stickId=null,cx=0,cy=0,type='',mx=0,mz=0,next=0,target=-1,current=[],padKeys=new Set(),mode='',cut=0
 function layout(){
  const o=api.options()
  zone.classList.toggle('mirror',!!o.left)
  zone.style.setProperty('--alpha',o.opacity/100)
  zone.style.setProperty('--gap',o.spacing/100)
  for(const [key,value] of Object.entries(o.offsets||{})){
    const n=key==='stick'?move:pad
    n.style.translate=value.map(t=>t+'px').join(' ')
  }
 }
 function update(s,seat,n,locked=false){
   const t=s.owner===seat?'ball':s.players[seat].team===s.attack&&s.owner>=0?'attack':s.owner<0?'loose':'defend'
   const id=t+n+seat
   if(t!=='attack')cut=0
   if(id===type)return
   for(const [k,a] of held)if(a.label!=='Sprint'&&!['Left','Right','Up','Down'].includes(a.label)){
     held.delete(k);blocked.add(k)
   }
   target=-1;next=0;mode=t;type=id
   current=t==='ball'?['Shoot',n>1?'Pass':null,'Skill','Sprint',n>1?'Screen':null]:
     t==='attack'?['Call','Screen','Cut','Sprint',locked?'Block':'Switch']:
     t==='loose'?['Rebound',n>1&&!locked?'Switch':null,'Box out','Sprint','Guard']:
     ['Guard','Steal','Block','Sprint',n>1&&!locked?'Switch':'Box out']
   pad.innerHTML=current.map((a,i)=>a?`<button data-slot="${i}" aria-label="${a}">${actionIcon(a==='Cut'?'Skill':a)}<span>${a}</span></button>`:'').join('')
   $('#targets').replaceChildren()
 }
 function begin(id,label,x,y){
   if(held.has(id)||blocked.has(id)||!label)return
   if(label==='Cut'){cut=38;return}
   if(label==='Switch'){api.switch();blocked.add(id);return}
   if(label==='Shoot'&&mode!=='ball')label=mode==='attack'?'Call':mode==='loose'?'Rebound':'Block'
   if(label==='Pass'&&mode!=='ball')label=mode==='attack'?'Screen':'Steal'
   held.set(id,{label,x,y,dx:0,dy:0,since:performance.now()})
   if(label==='Pass')return
   next|=codes[label]||0
 }
 function end(id,cancel=false){
   blocked.delete(id)
   const a=held.get(id)
   held.delete(id)
   if(!a)return
   if(cancel){next=0;api.cancel();return}
   if(a.label==='Pass'){
      next|=a.dy< -48&&target===-1?2048:a.dy>48&&target===-1?4096:2
      $('#targets').replaceChildren()
   }
   if(a.label==='Skill'&&Math.abs(a.dy)>25)api.step(a.dy)
 }
 function reset(){
   mx=mz=next=cut=0;target=-1;held.clear();blocked.clear();stickId=null;padKeys.clear();center()
   $('#targets').replaceChildren();pad.querySelectorAll('.on').forEach(b=>b.classList.remove('on'));type=''
 }
 function center(){cap.style.transform='';stick.style.left=stick.style.top='50%';stick.style.opacity=''}
 zone.onpointerdown=e=>{
   if(!api.enabled())return
   e.preventDefault()
   const {pointerId:id,clientX:x,clientY:y}=e
   zone.setPointerCapture(id)
   const b=e.target.closest('button')
   if(b)begin(id,current[+b.dataset.slot],x,y)
   else if(stickId===null&&e.target.closest('#move')){
     stickId=id;cx=x;cy=y;const box=move.getBoundingClientRect()
     stick.style.left=(x-box.left)+'px';stick.style.top=(y-box.top)+'px';stick.style.opacity='1'
   }
 }
 zone.onpointermove=e=>{
   const {pointerId:id,clientX:x,clientY:y}=e
   if(id===stickId){
     const dx=x-cx,dy=y-cy,d=Math.max(1,Math.hypot(dx,dy)),r=Math.min(1,d/51)
     mx=dx/d*r;mz=dy/d*r
     cap.style.transform=`translate(${mx*45}px,${mz*45}px)`
   }else if(held.has(id)){
     const a=held.get(id);a.dx=x-a.x;a.dy=y-a.y
   }
 }
 zone.onpointerup=zone.onpointercancel=zone.onlostpointercapture=e=>{
   const id=e.pointerId
   if(id===stickId){mx=mz=0;stickId=null;center()}
   else end(id,e.type!=='pointerup')
 }
 addEventListener('keydown',e=>{
   if(!api.enabled())return
   const key=Object.entries(api.options().keys).find(([,v])=>e.code===v)?.[0]||({ArrowUp:'Up',ArrowLeft:'Left',ArrowDown:'Down',ArrowRight:'Right',ShiftRight:'Sprint'})[e.code]
   if(!key)return
   if(e.code==='Tab'&&e.shiftKey)return
   e.preventDefault();if(!e.repeat)begin(e.code,key,0,0)
 })
 addEventListener('keyup',e=>end(e.code))
 function poll(){
   const o=api.options()
   let x=mx,z=mz,bits=next
   next=0
   const gp=navigator.getGamepads?.()?.[0]
   if(gp){
     if(Math.abs(gp.axes[0])>.16)x=gp.axes[0]
     if(Math.abs(gp.axes[1])>.16)z=gp.axes[1]
     for(const [label,k] of Object.entries(o.pad)){
       const id='pad'+k,pressed=gp.buttons[k]?.pressed
       if(pressed&&!padKeys.has(id)){begin(id,label,0,0);padKeys.add(id)}
       else if(!pressed&&padKeys.has(id)){end(id);padKeys.delete(id)}
     }
   }
   for(const a of held.values()){
    if(a.label==='Pass'){
      if(performance.now()-a.since>190)target=api.aim(a.dx,a.dy)
      continue
    }
    if(a.label==='Left')x--
    if(a.label==='Right')x++
    if(a.label==='Up')z--
    if(a.label==='Down')z++
    bits|=codes[a.label]||0
    if(a.label==='Shoot'&&Math.abs(a.dx)>45)bits|=a.dx<0?16:512
    if(a.label==='Shoot'&&a.dy< -45)bits|=1024
    if(a.label==='Shoot'&&a.dy>45)bits|=8192
   }
   if(cut>0){
     cut--
     if(Math.hypot(x,z)<.3){[x,z]=api.cut();bits|=4}
   }
   if(Math.hypot(mx,mz)>o.sprint/100)bits|=4
   const d=Math.max(1,Math.hypot(x,z))
   for(const b of pad.children)b.classList.toggle('on',[...held.values()].some(a=>a.label===current[b.dataset.slot]))
   const t=target;if(bits&2)target=-1
   return [x/d,z/d,bits,t]
 }
 return {layout,update,reset,poll}
}
