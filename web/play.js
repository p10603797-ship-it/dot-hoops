import {$,esc,icon,clock,crest,teams,roster,pad} from './design.js'
import {net} from './net.js'
import {fx,venue} from './sound.js'
import {createControls} from './controls.js'

export function gameEngine(w,scene,ui){
 let s,prev,o,seat=0,side=0,desc=[],paused=false,live=false,ready=false,rem=0,last=0,send=0,arrived=0
 let replay=null,frames=[],shots=[],recorded=-100,lastSound=-1,lastEvent=-1,notice='',until=-1,online=false,opening=0,guard,softX=0,softZ=0
 let stepAt=-1,footwork=null,venueName=''
 const labels={squeak:'Shoes squeak',steal:'Steal',block:'Shot blocked',rim:'Rim clang',board:'Backboard',pass:'Pass',bounce:'Ball bounces',swish:'Swish',make:'Basket',whistle:'Whistle',horn:'Buzzer'}
 let step=0,stepDir=0,debug=false,tip='',soundTimer,toasts,modeTime=0,displayAt=0,frameStats=[],lastFrame=0,pauseFlag=false,statsOn=false
 const config=ui.options,score=$('#score'),panel=$('#panel'),meter=$('#meter'),guide=$('#guide'),feedback=$('#feedback')
 const set=(el,x)=>{if(el.textContent!==x)el.textContent=x}
 const controls=createControls({
  enabled:()=>live&&ready&&!paused&&!replay&&!o.watch&&(!online||!net.friends||net.connected),options:config,
  cancel:()=>{if(online)net.cancel();else w._dh_cancel(seat)},
  cut:()=>{
    const p=s.players[seat],dir=side&&o.full?-1:1
    return [-p.x*dir,-12.72-p.z*dir]
  },
  switch:()=>switchSeat(),step:dy=>{step=11;stepDir=Math.sign(dy)},
  aim:(dx,dy)=>{
   if(!s)return -1
   let best=.26,t=-1
   const origin=scene.project(s.players[seat])
   const allies=s.players.map((p,i)=>{
    if(i===seat||p.team!==side)return null
    const pos=scene.project(p,2.2),x=pos.x-origin.x,y=pos.y-origin.y
    const val=(dx*x+dy*y)/Math.max(1,Math.hypot(x,y)*Math.hypot(dx,dy))
    if(Math.hypot(dx,dy)>24&&val>best){best=val;t=i}
    return {pos,i}
   }).filter(Boolean)
   $('#targets').innerHTML=allies.map(({pos,i})=>`<span style="left:${pos.x}px;top:${pos.y}px;${t===i?'background:#da5427':''}">${desc[i].number}</span>`).join('')
   return t
  }
 })
 function switchSeat(to){
   if(online||o.lock||o.n<2){ui.toast('Player locked');return}
   let pick=to??(side*o.n+(seat+1)%o.n)
   if(seat===pick)return
   updateSeat(seat,0);seat=pick;updateSeat(seat,1);controls.reset()
 }
 function updateSeat(i,h){const p=desc[i];w._dh_player(i,p.height,p.hand,h);w._dh_build(i,p.weight||85,p.reach||p.height+.06,p.style||0)}
 function setup(options){
   let p=ui.profile(),team=options.team??p.team,opponent=options.opponent??((team+1)%8)
   if(opponent===team)opponent=(team+1)%8
   const opts={n:1,full:false,target:0,seconds:0,away:!options.online&&!!p.away,seed:Math.floor(Math.random()*2147483646)+1,difficulty:1,quarters:1,mode:'Quick Game',...options,team,opponent}
   const side=opts.seat!=null?Number(opts.seat>=opts.n):Number(!!opts.side)
   const seat=opts.seat??(side*opts.n+(opts.slot||0))
   const desc=[]
   for(let i=0;i<Math.max(1,opts.n*2);i++){
     const teamIndex=opts.n&&i>=opts.n?opponent:team
     const j=opts.lineups?.[i]??(i%Math.max(1,opts.n))
     const remote=opts.players?.find(a=>a.seat===i)
     const pick=i<opts.n&&opts.roster?.[j]||i>=opts.n&&opts.opponentRoster?.[j]||remote||(i===seat&&!opts.watch?(opts.build||p):null)
     const d={...roster(teamIndex,j),...pick,team:teamIndex,bot:!!(!remote&&(i!==seat||opts.watch)),away:!!(opts.away?i<opts.n:i>=opts.n&&opts.n)}
     if(!d.name)d.name=remote?.handle||'Player'
     if(remote&&(net.friends?i===seat:remote.id===net.user?.id))for(const k of ['skin','hair','hairColor','sleeve','shoes','face','frame','shape'])d[k]=p[k]
     if(i>=opts.n&&opts.n&&desc[0]?.team!==undefined){
        const brightness=(c)=>{const [r,g,b]=c.slice(1).match(/../g).map(x=>parseInt(x,16));return .21*r+.72*g+.07*b}
        const home=brightness(teams[team][opts.away?3:2]),away=brightness(teams[opponent][d.away?3:2])
        if(Math.abs(away-home)<56&&Math.abs(brightness(teams[opponent][d.away?2:3])-home)>65)d.away=!d.away
     }
     for(const key of ['history','week','day','builds','seasons','xp','best'])delete d[key]
     desc.push(d)
   }
   const used=[new Set(),new Set()]
   for(const i of [seat,...desc.map((_,j)=>j).filter(j=>j!==seat)]){
     const team=used[opts.n&&i>=opts.n?1:0],d=desc[i]
     if(!d)continue
     while(d.bot&&team.has(d.number))d.number=(+d.number+1)%100
     team.add(d.number)
   }
   return {o:opts,desc,seat,side}
 }
 function initGame(o,desc,seat){
   w._dh_reset(o.n,+o.full,o.target,o.seconds,o.difficulty,o.seed)
   w._dh_rules(+!!o.strict,+!!o.oneTwo,o.quarters,+!!(config().assist||net.lobby.guideUntil>Date.now()))
   w._dh_team?.(0,o.club??o.team);w._dh_team?.(1,o.opponent)
   desc.forEach((p,i)=>{
     w._dh_player(i,p.height,p.hand,+(i===seat&&!o.watch))
     w._dh_build?.(i,p.weight||85,p.reach||p.height+.06,p.style||0)
   })
   if(o.mode==='Last Possession')w._dh_situation(19,21,408,0,408)
   if(o.routes)o.routes.forEach(([x,z],i)=>w._dh_route?.(i+1,x,z))
 }
 const snapshot=()=>JSON.parse(w.UTF8ToString(w._dh_state()))
 function sim(options){
   const {o,desc,seat}=setup({...options,watch:true});initGame(o,desc,seat)
   let state=snapshot()
   for(let j=0;j<7200&&!state.over;j++){
    for(let k=0;k<60;k++)w._dh_tick()
    state=snapshot()
   }
   return state
 }
 async function start(options,record){
   const my=++opening
   ;({o,seat,side,desc}=record?{o:record.options,seat:record.seat,side:record.side,desc:record.desc}:setup(options))
   replay=record||null;online=!!o.online&&!record;live=true;paused=false;ready=false;s=prev=null;rem=send=0;softX=softZ=0
   frames=[];shots=[];recorded=-1;lastSound=lastEvent=-1;until=-1;notice='';tip='';modeTime=0;frameStats=[];lastFrame=0
   controls.reset();controls.layout()
   document.body.className='playing';$('#game').hidden=false;$('#invite').innerHTML='';panel.hidden=true
   score.innerHTML='';guide.textContent='Opening court…';feedback.textContent='';meter.hidden=true;$('#caption').textContent=''
   $('#controls').hidden=!!(o.watch||replay);$('#stam').hidden=$('#controls').hidden
   $('#pause').innerHTML=icon(replay?'close':'pause')
   try{
    await scene.start(desc,{...o,court:o.outdoor?'Outdoor':o.court,view:o.full?side:0})
    if(my!==opening)return
    if(replay){s=replay.frames[0];modeTime=-.15}
    else if(!online){initGame(o,desc,seat);s=snapshot()}
    venueName=o.outdoor||o.court==='Outdoor'?'park':o.n?'arena':'training'
    venue(venueName);stepAt=-1;footwork=null
    ready=true;last=performance.now()
    if(online&&net.friends)net.loaded(o.id)
    if(s)display()
   }catch(e){console.error(e);close();ui.home();ui.toast('Court did not load. Reconnect and retry.')}
 }
 function state(value){
   if(!live||!online||value.id!==o.id||s?.tick>=value.tick&&!value.over)return
   prev=s;s=value;arrived=performance.now();softX*=.5;softZ*=.5
   if(ready)changed()
 }
 function sounds(){
   const dir=side&&o.full?-1:1,player=s.players[seat]
   const call=(name,x,weight=1)=>{
     fx(name,x*dir,weight)
     if(!config().captions)return
     set($('#caption'),'['+(labels[name]||name)+']');clearTimeout(soundTimer)
     soundTimer=setTimeout(()=>set($('#caption'),''),720)
   }
   if(s.soundId!==lastSound&&s.sound){
     lastSound=s.soundId
     const big=s.release?.value===3||s.shotType==='Dunk'||s.event==='At the buzzer'
     const gain=s.sound==='bounce'?Math.max(.45,Math.min(1.16,Math.abs(s.ball.vy||3)/3.6))
       :/^(make|swish)$/.test(s.sound)?big?1.22:.87:1
     call(s.sound,s.ball.x,gain)
   }
   if(s.eventId!==lastEvent&&s.event==='Blocked')call('block',s.ball.x)
   // A plant, pivot or quick stop is audible even without using the skill button.
   if(player&&!s.dead&&(!footwork||s.tick-footwork.tick>=8)){
     if(footwork&&s.tick>stepAt){
       const delta=Math.hypot(player.vx-footwork.x,player.vz-footwork.z)
       if(delta>2.85&&Math.hypot(footwork.x,footwork.z)>2.6){
         call('squeak',player.x,Math.min(1,delta/5))
         stepAt=s.tick+25
       }
     }
     footwork={tick:s.tick,x:player.vx,z:player.vz}
   }
 }
 function changed(){
   if(!s||!live)return
   sounds()
   if(s.eventId!==lastEvent&&s.event){lastEvent=s.eventId;notice=s.event;until=s.tick+88}
   const shot=s.release
   if(shot?.tick>0&&shot.resolved&&shot.tick!==recorded){
      shots.push({...shot});recorded=shot.tick
   }
   if(!online&&!replay&&!o.lock&&!o.watch&&s.owner>=0&&s.players[s.owner].team===side&&s.owner!==seat)switchSeat(s.owner)
   if(!replay&&(frames.length===0||s.tick-frames.at(-1).tick>=5||s.over)){
    frames.push(s);if(frames.length>192)frames.shift()
   }
   if(s.over&&!replay)return finish()
 }
 function sample(){
   const ms=frameStats.slice().filter(x=>x>0).sort((a,b)=>a-b)
   if(ms.length<2)return null
   const n=ms.length,perc=x=>ms[Math.min(n-1,Math.floor(x*n))]
   const worst=ms.slice(Math.floor(n*.99))
   const c=$('#court')
   return {frames:n,median:+(1000/perc(.5)).toFixed(1),p95:+perc(.95).toFixed(1),low:+(1000*worst.length/worst.reduce((x,y)=>x+y,0)).toFixed(1),resolution:c.width+' × '+c.height,quality:config().quality}
 }
 function metrics(){
   const p=sample()
   if(!p)return ''
   return '<small>'+p.frames+' frames · '+p.resolution+' · '+p.quality+'<br>Median '+p.median+' FPS · 1% low '+p.low+' FPS · P95 '+p.p95+' ms</small>'
 }
 let lastScore=''
 function display(){
   if(!s||!live||!ready)return
   const p=s.players[seat],a=o.team,b=o.opponent
   if(!p)return
   controls.update(s,seat,o.n,o.lock||online)
   const time=o.seconds?clock(s.clock):o.target?'TO '+o.target:'FREE'
   const shot=o.n?Math.max(0,Math.ceil(s.shot)):''
   const stamp=`${a} ${b} ${time} ${shot} ${s.period} ${s.score} ${s.attack} ${o.n} ${p.attempts} ${p.made}`
   if(stamp!==lastScore||!score.children.length){
    lastScore=stamp
    const team=(i,id)=>`<div style="box-shadow:inset 0 -3px ${s.attack===i?teams[id][4]:'transparent'}">${crest(id)}<span>${teams[id][1]}</span><b class="num">${s.score[i]}</b></div>`
    score.innerHTML=team(0,a)+(o.n?team(1,b):`<div>FG <b class="num">${p.made}/${p.attempts}</b></div>`)+`<div>${o.quarters>1?'Q'+s.period+' ':''}<span class="num">${time}</span></div>`+(o.n?`<div class="count"><b class="num">${pad(shot)}</b></div>`:'')
   }
   meter.hidden=!config().meter||p.charge<=0||!!replay
   if(!meter.hidden){
     const xy=scene.project(p,2.3)
     meter.style.left=clamp(xy.x,93,innerWidth-93)+'px';meter.style.top=clamp(xy.y,92,innerHeight-66)+'px';$('#meter i').style.width=p.charge*100+'%'
   }
   $('#stam i').style.width=100*p.stamina+'%'
   const recent=s.tick-s.release?.tick
   set(feedback,s.freeLeft?'Free throw · '+s.freeLeft+' left':s.mustClear&&s.attack===side?'Clear the arc':s.release?.player===seat&&recent>=0&&recent<100&&s.feedback?s.feedback:s.tick<until?notice:'')
   if(replay)tip='REPLAY  /  '+o.mode
   else if(o.mode==='Lesson'){
     const lessons=['Move with the left stick or WASD.','Push to the edge or hold Shift to sprint.','Tap Skill or F to cross over.','Hold Shoot or Space. Release in the green.','Drive close and swipe Shoot up to dunk.','Bank it off the glass. Swipe Shoot down.']
     tip=lessons[Math.min(5,Math.floor((60-s.clock)/10))]
   }else if(o.mode==='Three-Point Contest')tip='Stay outside the arc · '+p.threes+' threes'
   else if(o.mode==='Dunk Contest')tip='Drive close and swipe Shoot up'
   else if(o.mode==='Skills Course')tip=course()
   else if(o.mode==='Passing Drill')tip='Pass with E or tap Pass. Call for the return · '+p.assists+' AST'
   else if(o.mode==='Last Possession')tip='Down two · beat the buzzer'
   else if(o.watch)tip='Watching · AI vs AI'
   else if(debug)tip='Bot · '+(s.players.find(q=>!q.human)?.decision||'Solo')
   else if(!o.n&&!p.attempts)tip='Hold Shoot or Space · release in the green'
   else if(s.tick<165&&o.n)tip=online?(net.friends?'1v1 · vs '+desc[1-seat].name:'Online · '+o.mode):desc[seat].name+'  •  '+o.mode+'  •  vs AI'
   else tip=''
   if(statsOn&&frameStats.length)tip=`${(1000/(frameStats.slice(-60).reduce((a,b)=>a+b,0)/Math.min(60,frameStats.length))).toFixed(0)} FPS · ${scene.info.calls} draws`
   set(guide,online&&net.friends&&net.notice||tip)
 }
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
 let checkpoints=0
 function course(){
   const marks=[[-4,-6],[4,-6],[0,-12],[0,-5]],p=s.players[seat]
   const [x,z]=marks[checkpoints%4],a=scene.project({x,y:.02,z})
   if(Math.hypot(p.x-x,p.z-z)<1.25){checkpoints++;fx('checkpoint')}
   $('#targets').innerHTML=`<span style="left:${a.x}px;top:${a.y}px;background:#cf491e">${checkpoints+1}</span>`
   return 'Dribble to each marker · '+checkpoints
 }
 function advance(now,dt){
   if(!ready||!live||paused&&!online)return
   if(lastFrame)frameStats.push(now-lastFrame);lastFrame=now;if(frameStats.length>120000)frameStats.shift()
   if(replay){
     modeTime+=dt
     const t=replay.frames[0].tick+Math.max(0,modeTime)*60
     const at=replay.frames.findIndex(f=>f.tick>=t)
     if(at===-1){if(t>replay.frames.at(-1).tick+30)return leave();return}
     s=replay.frames[at];prev=replay.frames[Math.max(0,at-1)]
     sounds();lastEvent=s.eventId
     scene.render(s,dt,seat,(t-prev.tick)/Math.max(1,s.tick-prev.tick),prev);display();return
   }
   if(!s){set(guide,online&&net.friends&&net.notice||'Waiting for players…');return}
   rem=Math.min(.2,rem+dt)
   let alpha=1
   while(rem>=1/60&&live){
     rem-=1/60
     let [x,z,bits,to]=paused||o.watch?[0,0,0,-1]:controls.poll()
     const dir=side&&o.full?-1:1
     if(step>0){z=stepDir;step--}
     if(o.mode==='Last Possession'&&s.tick===30)bits|=o.playcall===1?8:o.playcall===2?2:0
     if(online){
      net.input(x*dir,z*dir,bits,to)
      softX=clamp(softX*.83+x*dir*.034,-.17,.17);softZ=clamp(softZ*.83+z*dir*.034,-.17,.17)
     }else{
      if(!o.watch)w._dh_input(seat,x*dir,z*dir,bits,to)
      w._dh_tick();prev=s;s=snapshot();changed()
     }
   }
   if(!live)return
   alpha=online?(now-arrived)/50:rem*60
   scene.render(s,dt,seat,alpha,prev,online?{x:softX,z:softZ}:null)
   display()
 }
 function close(){
   venue('');clearTimeout(soundTimer);set($('#caption'),'')
   ++opening;live=ready=paused=false;controls.reset();$('#game').hidden=true;document.body.classList.remove('playing');checkpoints=0;step=0
 }
 function finish(){
   const result={performance:sample(),options:o,players:s.players,score:s.score,desc,frames,seat,side,shots,forfeit:s.forfeit,won:s.forfeit==null?s.score[side]>s.score[1-side]:s.forfeit!==side,checkpoints,tick:s.tick}
   if(frames.at(-1)?.tick!==s.tick)frames.push(s)
   close();ui.finish(result)
 }
 function leave(){
  if(!live)return
  const record=replay
  if(online)net.leave()
  close();if(record)ui.replayed(record);else if(o.mode==='Build test')ui.finish({options:o,players:[],seat:0});else ui.home()
 }
 function cancel(){
   controls.reset()
   if(live&&!replay){if(online)net.cancel();else w._dh_cancel(seat)}
 }
 function pause(force=false){
   if(!live||!ready)return
   if(replay)return leave()
   if(force&&paused)return
   paused=!paused;venue(venueName,paused);lastFrame=0;cancel()
   panel.hidden=!paused
   if(!paused)return
   const available=!online&&!o.watch&&o.n>1&&s
   panel.innerHTML=`<div class="overlay stack"><h2>${online?'Live game':'Paused'}</h2>
   <p>${online?'The clock keeps running. ':''}${esc(o.mode)} · ${online?'Online':'Local'}${o.n&&!online?' · AI opponents':''}</p>
   ${metrics()}
   <button class="primary" data-p="resume">Resume ${icon('play')}</button>
   <div class="row"><button class="secondary" data-p="camera">${esc(config().camera)}</button>
   <button class="secondary" data-p="volume">Sound ${config().mute?'off':'on'}</button></div>
   ${available?'<div class="row"><button class="secondary" data-p="timeout">Timeout</button><button class="secondary" data-p="sub">Substitute</button></div>':''}
   ${online&&!net.friends?'<div class="row"><button class="secondary" data-p="call">Screen left</button><button class="secondary" data-p="retry">Reconnect</button></div><div class="row"><button class="secondary" data-p="open">I’m open</button><button class="secondary" data-p="swap">Switch</button></div>':''}
   <div class="row"><button class="secondary" data-p="stats">FPS ${statsOn?'on':'off'}</button>${online&&net.friends?'<button class="secondary" data-p="retry">Reconnect</button>':'<button class="secondary" data-p="debug">Bot tips '+(debug?'on':'off')+'</button>'}</div>
   <p>Move with the stick or WASD. Hold Shoot or Space for half a second. ${online&&net.friends?'Guard with G, steal with R and block with B.':'Pass with E, screen with Q, guard with G and block with B.'}</p>
   ${!o.n?'<button class="secondary" data-p="finish">Finish training</button>':''}
   <button class="quiet" data-p="quit">${online?'Leave match':'Quit to home'}</button></div>`
 }
 $('#pause').onclick=()=>pause()
 panel.onclick=e=>{
   const id=e.target.closest('button')?.dataset.p
   if(!live||!id)return
   if(id==='quit')return leave()
   if(id==='finish')return finish()
   if(id==='camera'){const list=['Broadcast','Follow','Tactical'];config().camera=list[(1+list.indexOf(config().camera))%3];ui.save()}
   if(id==='timeout')ui.toast(w._dh_timeout?.(side)?'Timeout called':'No timeout available')
   if(id==='sub'){
    if(!s.dead&&!w._dh_timeout?.(side)){ui.toast('Substitute during a stoppage');return}
    const i=side*o.n+o.n-1,j=desc[i].bench?o.n-1:5
    desc[i]={...roster(side?o.opponent:o.team,j),away:desc[i].away,bot:i!==seat,bench:j===5}
    updateSeat(i,+(i===seat));scene.remodel(i,desc[i]);ui.toast(desc[i].name+' checks in')
   }
   if(id==='call')net.call('Screen left')
   if(id==='open')net.call('I’m open')
   if(id==='swap')net.call('Switch')
   if(id==='retry')net.retry()
   if(id==='debug')debug=!debug
   if(id==='stats')statsOn=!statsOn
   if(id==='volume')ui.sound()
   pause()
 }
 addEventListener('keydown',e=>{if(e.code==='Escape'&&live)pause()})
 addEventListener('blur',()=>{cancel();if(live&&!online&&!replay)pause(true)})
 document.addEventListener('visibilitychange',()=>{cancel();if(document.hidden&&live&&!online&&!replay)pause(true);last=performance.now();rem=0})
 function animate(now){
   const dt=Math.min(.2,(now-last)/1000||.016);last=now
   if(live)advance(now,dt)
   else if(now-displayAt>(config().motion?300:1000/30)){scene.pose(Math.min(.1,(now-displayAt)*.001),now*.001);displayAt=now}
   requestAnimationFrame(animate)
 }
 return {start,sim,state,leave,pause,animate,close,cancel,attributes:d=>JSON.parse(w.UTF8ToString(w._dh_attributes(d.height,d.weight,d.reach))),get live(){return live},get online(){return online&&live},get stats(){return frameStats.slice()}}
}
