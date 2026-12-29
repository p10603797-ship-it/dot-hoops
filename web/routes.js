// Author and save first-possession movement for both wings.
import {$,icon} from './design.js'
export function drawPlay({profile,save,page,play},back='training'){
 const defaults=[[-2.1,-11.9],[6.95,-11.5]]
 const marks=(profile.playbook||defaults).map(p=>p.slice())
 const ball=[0,-5],wing=[[-4.3,-6.5],[4.3,-6.5]]
 page('designer','Draw a play',`<div class="stack">
 <p>Drag either numbered target. Each wing cuts to its mark when you get the ball. You control the orange player.</p>
 <svg id="board" role="group" aria-label="Opening play targets" viewBox="-8 -14.7 16 15" style="background:#1b3539;touch-action:none;max-height:44dvh;width:100%;border-radius:14px">
 <g stroke="#fff6d580" fill="none" stroke-width=".06">
 <path d="M-7.62 0V-14.33H7.62V0ZM-2.44 -14.3V-8.53H2.44V-14.3M-6.7 -14.3V-10A7.24 7.24 0 0 0 6.7 -10V-14.3"/>
 <circle r="1.83" cy="-8.53"/><circle r=".23" cy="-12.73" stroke="#ff7733" stroke-width=".12"/>
 <path d="M-.9 -13.1H.9"/></g><circle cy="-5" r=".46" fill="#ff7033"/>
 ${marks.map(([x,z],i)=>`<circle cx="${wing[i][0]}" cy="-6.5" r=".45" fill="#65dabe"/>
 <path id="route${i}" stroke="#f3ffeb" stroke-width=".11" stroke-dasharray=".21 .17" fill="none"/>
 <g tabindex="0" role="button" data-wing="${i}" aria-label="Wing ${i+1}, use arrow keys to move"><circle r="1.04" fill="transparent"/><circle r=".7" fill="#f7f2df" stroke="#07131c" stroke-width=".07"/><text y=".26" text-anchor="middle" font-size=".81" font-weight="bold" fill="#202832">${i+1}</text></g>`).join('')}</svg>
 <div class="row"><button id="clearPlay" class="secondary">Reset</button><button id="savePlay" class="secondary">Save play</button></div>
 <button class="primary" id="tryPlay">Try with 6.8 seconds ${icon('play')}</button></div>`,'scroll',back)
 const svg=$('#board')
 function redraw(){
   marks.forEach(([x,y],i)=>{
     svg.querySelector('[data-wing="'+i+'"]').setAttribute('transform','translate('+x+','+y+')')
     $('#route'+i).setAttribute('d',`M${wing[i][0]} -6.5L${x} ${y}`)
   })
 }
 function position(i,x,z){marks[i]=[Math.max(-7.1,Math.min(7.1,x)),Math.max(-13.65,Math.min(-.7,z))];redraw()}
 let selected=null
 svg.onpointerdown=e=>{
   const t=e.target.closest('[data-wing]');if(!t)return
   selected=+t.dataset.wing;svg.setPointerCapture(e.pointerId)
 }
 svg.onpointermove=e=>{
   if(selected==null)return
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
   position(selected,p.x,p.y)
 }
 svg.onlostpointercapture=()=>{selected=null}
 svg.onkeydown=e=>{
   const el=e.target.closest('[data-wing]');if(!el)return
   const n=+el.dataset.wing,[x,y]=marks[n]
   if(e.key.startsWith('Arrow')){e.preventDefault();position(n,x+.3*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),y+.3*((e.key==='ArrowDown')-(e.key==='ArrowUp')))}
 }
 $('#clearPlay').onclick=()=>{marks[0]=defaults[0];marks[1]=defaults[1];redraw()}
 $('#savePlay').onclick=()=>{profile.playbook=marks.map(a=>a.slice());save();$('#savePlay').textContent='Play saved'}
 $('#tryPlay').onclick=()=>{$('#savePlay').click();play({mode:'Last Possession',n:3,seconds:7,target:0,routes:marks})}
 redraw()
}
