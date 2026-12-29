// Dot Hoops. Each cue is [start in seconds, duration] in the gapless court bank.
// The two stereo backgrounds have crossfaded loop points. They share the crowd fader.
const cues={
 bounce:[[.10,.61],[.80,.61],[1.50,.61],[2.20,.61]],
 pass:[[2.90,.25],[3.24,.25],[3.58,.25]],
 squeak:[[3.92,.51],[4.52,.34]],rim:[[4.95,.78],[5.82,.92]],
 board:[[6.83,.21]],swish:[[7.13,.57]],whistle:[[7.79,.97],[8.85,.63]],
 horn:[[9.57,1.85]],cheer:[[11.51,5.73]]
}
const bytes=new Map(),buffers=new Map(),voices=new Set(),picks={},times={}
let ctx,master,effects,stands,bed,primed=false,settings={},court='',paused=false
const clamp=x=>Math.min(1,Math.max(0,x))
const level=(gain,value,speed=.015)=>gain.gain.setTargetAtTime(value,ctx.currentTime,speed)
function request(name){
 if(!bytes.has(name)){
  const url='assets/'+name+'.mp3'
  const data=globalThis.DOT_ARCHIVE?Promise.resolve(globalThis.DOT_ARCHIVE(url).buffer)
   :fetch(url).then(r=>{if(!r.ok)throw Error('Audio unavailable');return r.arrayBuffer()})
  bytes.set(name,data.catch(()=>{bytes.delete(name);return null}))
 }
 return bytes.get(name)
}
function bank(name){
 if(!buffers.has(name)){
  const promise=request(name).then(a=>a?ctx.decodeAudioData(a.slice(0)):null).catch(()=>null)
  buffers.set(name,promise)
  promise.then(buffer=>{if(!buffer)buffers.delete(name)})
 }
 return buffers.get(name)
}
export function mix(o){
 settings=o
 if(!ctx)return
 level(effects,clamp((o.effects??65)/100))
 level(stands,clamp((o.crowd??50)/100))
 level(master,o.mute||document.hidden?0:1,.009)
}
export function unlock(){
 const Audio=window.AudioContext||window.webkitAudioContext
 if(!Audio)return
 if(!ctx){
  try{ctx=new Audio({latencyHint:'interactive'})}catch{return}
  master=ctx.createGain();effects=ctx.createGain();stands=ctx.createGain()
  const compressor=ctx.createDynamicsCompressor()
  compressor.threshold.value=-8;compressor.knee.value=7;compressor.ratio.value=5
  compressor.attack.value=.002;compressor.release.value=.14
  master.gain.value=0;effects.connect(master);stands.connect(master)
  master.connect(compressor);compressor.connect(ctx.destination);mix(settings)
  bank('court');setBed()
 }
 if(!document.hidden&&ctx.state!=='running')ctx.resume().catch(()=>{})
}
export function prime(){
 if(primed)return
 primed=true
 request('court')
 for(const e of ['pointerdown','touchend','keydown','click'])addEventListener(e,unlock,{capture:true,passive:true})
 document.addEventListener('visibilitychange',()=>{
  if(!ctx)return
  mix(settings)
  if(document.hidden){
   for(const v of voices)v.stop(ctx.currentTime+.03)
   ctx.suspend().catch(()=>{})
  }else if(!settings.mute)unlock()
 })
}
// The looping source is independent of simulation tick rate, including during replays.
let change=0
async function setBed(){
 const ticket=++change
 if(bed){
  level(bed.gain,0,.065);bed.source.stop(ctx.currentTime+.4);bed=null
 }
 if(!court||!ctx)return
 const buffer=await bank(court==='park'?'park':'arena')
 if(ticket!==change||!buffer)return
 const source=ctx.createBufferSource(),gain=ctx.createGain()
 source.buffer=buffer;source.loop=true;gain.gain.value=0
 source.connect(gain);gain.connect(stands);source.start(0,Math.random()*buffer.duration)
 source.onended=()=>{source.disconnect();gain.disconnect()}
 bed={source,gain}
 setRoomLevel()
}
function setRoomLevel(){
 if(bed)level(bed.gain,(paused ? .1 : 1)*({arena:.23,park:.095,training:.023}[court]||0),.11)
}
export function venue(next,quiet=false){
 paused=quiet
 if(next!==court){court=next;setBed()}
 else setRoomLevel()
}
function pluck(pitch=1,amount=1){
 const t=ctx.currentTime,g=ctx.createGain(),o=ctx.createOscillator()
 o.type='sine';o.frequency.setValueAtTime(670*pitch,t)
 o.frequency.exponentialRampToValueAtTime(165*pitch,t+.054)
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.134*amount,t+.003)
 g.gain.exponentialRampToValueAtTime(.0001,t+.082)
 o.connect(g);g.connect(effects);o.start(t);o.stop(t+.09)
 o.onended=()=>{o.disconnect();g.disconnect()}
}
function play(buffer,id,volume,pan=0,rate=1,delay=0,seconds=0){
 const list=cues[id],n=list.length
 let index=Math.floor(Math.random()*n)
 if(n>1&&picks[id]===index)index=(index+1)%n
 picks[id]=index
 const [offset,length]=list[index]
 const source=ctx.createBufferSource(),g=ctx.createGain()
 const start=ctx.currentTime+delay,end=start+Math.min(length/rate,seconds||Infinity)
 const crowd=id==='cheer'
 source.buffer=buffer;source.playbackRate.value=rate
 g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(volume,start+.003)
 g.gain.setValueAtTime(volume,Math.max(start+.004,end-(crowd?Math.min(1.35,(end-start)*.56):.022)))
 g.gain.linearRampToValueAtTime(0,end)
 let stereo
 if(pan&&ctx.createStereoPanner){
  stereo=ctx.createStereoPanner();stereo.pan.value=Math.max(-.8,Math.min(.8,pan));source.connect(stereo);stereo.connect(g)
 }else source.connect(g)
 g.connect(crowd?stands:effects);voices.add(source)
 source.onended=()=>{voices.delete(source);source.disconnect();stereo?.disconnect();g.disconnect()}
 source.start(start,offset);source.stop(end)
}
export function fx(name,x=0,weight=1){
 if(!ctx||settings.mute||document.hidden)return
 if(name==='click'||name==='checkpoint'){pluck(name==='click'?1:1.48);return}
 const now=performance.now()
 if(now-(times[name]??-1000)<({bounce:72,squeak:230,rim:78,board:98,pass:85,cheer:650}[name]??40))return
 times[name]=now
 const p=x/11,r=Math.random()-.5
 const place=court
 bank('court').then(buffer=>{
  if(!buffer||settings.mute||document.hidden||performance.now()-now>170)return
  if(place!==court&&name!=='horn'&&name!=='swish'&&name!=='make')return
  const cue=(id,gain,speed=1,d=0,duration=0,pan=p)=>play(buffer,id,gain,pan,speed,d,duration)
  if(name==='swish'||name==='make'){
   cue('swish',name==='make' ? .68 : 1,.96+.11*r)
   if(place==='arena')cue('cheer',.62*weight,1+r*.075,.084,weight>1.1?5.6:3.3,0)
   else if(place==='park')cue('cheer',.13,1.06,.11,1.14,0)
  }else if(name==='bounce')cue('bounce',.73*weight*(1+r*.18),(place==='park'?1.105:1)+.133*r,0,place==='park' ? .26 : 0)
  else if(name==='squeak')cue('squeak',(place==='park' ? .046 : .18)*weight,.91+r*.37)
  else if(name==='pass')cue('pass',.60,.98+r*.22)
  else if(name==='steal'||name==='block'){
   cue('pass',.92,.82+r*.11);cue('squeak',.125,.87,.028)
   if(place==='arena')cue('cheer',.25,1.09,.09,1.27,0)
  }else if(name==='rim')cue('rim',.94,.99+r*.09)
  else if(name==='board')cue('board',.81,.97+r*.115)
  else if(name==='horn')cue('horn',.32,1,0,0,0)
  else if(name==='whistle')cue('whistle',.24,1+r*.039,0,0,0)
  else if(name==='cheer')cue('cheer',.43,1,0,1.5,0)
 })
}
