import {drawPlay} from './routes.js'
import {clubs as leagueNet} from './clubs.js'
import {$,esc,icon,teams,roster,positions,skin,crest,pad,clock} from './design.js'
import {net} from './net.js'
import {mix,prime,unlock,fx} from './sound.js'
import {createScene} from './scene.js'
import loadGame from './game.js'
import {gameEngine} from './play.js'
import {defaultKeys,defaultPad} from './controls.js'

const defaults={camera:'Broadcast',quality:'Auto',effects:65,crowd:50,opacity:92,sprint:90,spacing:100,offsets:{},left:false,assist:true,meter:true,captions:false,motion:matchMedia('(prefers-reduced-motion: reduce)').matches,mute:false,keys:{...defaultKeys},pad:{...defaultPad}}
const fresh=()=>({...roster(0,1),name:'',number:23,team:0,position:'PG',shape:1,weight:85,height:1.91,reach:1.98,style:0,skin:1,hair:1,hand:1,face:0,frame:0,sleeve:'None',shoes:'#fffaf3',builds:[],history:[],xp:0,best:{},day:{},week:{}})
let options={...defaults},profile=fresh(),screen='load',db,scene,game,menuMode,season,build,identity='device',stats,teamChoice=0,inviteMode='duel',rooms=2,onlineStatus='',pending,backPage,record,guestMode=false
let toastTimer,skipped=false,loadTime=0,count=0
const menu=$('#menu'),hero=$('#hero'),view=$('#game'),loader=$('#load')
const title=m=>`<div class="eyebrow">${esc(m)}</div>`
const btn=(act,name,cls='secondary',sym='')=>`<button type="button" class="${cls}" data-do="${esc(act)}">${name}${sym?icon(sym):''}</button>`
const big=(act,name,sym='right')=>btn(act,name,'primary',sym)
const field=(label,id,control)=>`<div class="field"><label for="${id}">${esc(label)}</label>${control}</div>`
const select=(id,label,items,pick)=>field(label,id,`<select id="${id}">${items.map((a,i)=>{const [k,n]=Array.isArray(a)?a:[a,a];return `<option value="${esc(k)}" ${String(pick)===String(k)?'selected':''}>${esc(n)}</option>`}).join('')}</select>`)
const yes=(id,label,enabled)=>`<label class="bar check"><input type="checkbox" id="${id}" ${enabled?'checked':''}>${esc(label)}</label>`
const range=(id,label,v,min,max,step=1)=>field(label+'  ·  '+v,id,`<input type="range" min="${min}" max="${max}" step="${step}" id="${id}" value="${v}" data-label="${esc(label)}">`)
const list=(act,label,details,sym,cls='')=>btn(act,`${sym?.startsWith('<')?sym:icon(sym)}<span><strong>${esc(label)}</strong>${details?'<small>'+esc(details)+'</small>':''}</span>${icon('next')}`,'list '+cls)
const tile=(act,name,sym)=>btn(act,icon(sym)+'<b>'+esc(name)+'</b>','tile')
const teamsList=teams.map((a,i)=>[i,a[0]])
const val=id=>$('#'+id)?.value,num=id=>Number(val(id)),on=id=>!!$('#'+id)?.checked
function toast(text){
 clearTimeout(toastTimer);$('#toasts').textContent=text
 toastTimer=setTimeout(()=>$('#toasts').textContent='',3100)
}
async function openDB(){
 return new Promise((ok,no)=>{
  const q=indexedDB.open('Dot Hoops',1)
  q.onupgradeneeded=()=>q.result.createObjectStore('court')
  q.onsuccess=()=>{db=q.result;ok()};q.onerror=()=>no(q.error)
 })
}
function read(k){
 return new Promise(ok=>{
   if(!db)return ok(null)
   const q=db.transaction('court').objectStore('court').get(k)
   q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)
 })
}
function write(k,x){
 return new Promise(ok=>{
   if(!db)return ok()
   try{
     const t=db.transaction('court','readwrite')
     t.objectStore('court').put(x,k);t.oncomplete=()=>ok()
     t.onabort=()=>{toast('Storage full. This change could not be saved.');ok()}
   }catch{toast('Device storage unavailable');ok()}
 })
}
function save(){
 mix(options)
 if(profile.name&&!guestMode)write('profile/'+identity,profile)
 write('settings',options)
}
const linkBuild=()=>{if(net.user&&profile.name)net.build({height:profile.height,hand:profile.hand,weight:profile.weight,reach:profile.reach,style:profile.style,skin:profile.skin,hair:profile.hair,hairColor:profile.hairColor,face:profile.face,frame:profile.frame,shape:profile.shape,sleeve:profile.sleeve,shoes:profile.shoes,name:profile.name,number:profile.number,team:profile.team})}
function sound(){
 options.mute=!options.mute;volume();save();if(!options.mute)fx('click')
}
function volume(){$('#audio').innerHTML=icon(options.mute?'mute':'sound');$('#audio').setAttribute('aria-label',options.mute?'Enable sound':'Mute sound')}
function advance(){
 if(loader.hidden||loader.dataset.error||count>=9)return
 const pct=Math.round(++count*100/9)
 $('#bar').value=pct;$('#loadpercent').textContent=pct+'%'
 $('#loadtext').textContent=pct===100?'Court ready':pct>=78?'Setting the lineup':pct>=44?'Preparing the court':'Warming up the court'
}
function show(where,html,layout='',d=profile){
 screen=where
 document.body.className=(where==='profile'?'profile ':layout.startsWith('wide')?'expanded ':layout.startsWith('full')?'dim ':'')+(options.motion?'reduced':'')
 view.hidden=true
 menu.innerHTML=`<div class="${layout}">${html}</div>`;menu.scrollTop=0
 hero.innerHTML=layout.startsWith('full')?'':`<button type="button" class="rotate" data-do="rotate">${icon('rotate')} Rotate player</button>`
 scene.show(d)
}
function page(where,t,html,layout='',back='home',d=profile){
 show(where,`<div class="titlebar">${btn(back,icon('left')+' Back','quiet')}<span>Dot Hoops</span></div><h2>${esc(t)}</h2>${html}`,layout,d)
}
function profilePage(){
 const d=profile
 show('profile',`${title('Player setup')}<h1>Make it<br>yours<em>.</em></h1>
 <form id="create">
 <div class="namebox">${field('Player name','name',`<input type="text" autocomplete="off" maxlength="22" id="name" placeholder="Enter your name" value="${esc(d.name)}" required>`)}${field('Number','number',`<input type="text" maxlength="2" inputmode="numeric" pattern="[0-9]{1,2}" id="number" value="${d.number}" required>`)}</div>
 <div class="field"><div class="sub" style="margin-bottom:8px">Choose your jersey</div><div class="row" id="jerseys">${teams.slice(0,2).map((t,i)=>`<button type="button" class="team" aria-pressed="${i===d.team}" data-jersey="${i}">${crest(i)}<span>${t[0].replace(' ','<br>')}</span></button>`).join('')}</div></div>
 <button class="primary" type="submit">Create profile ${icon('right')}</button>
 <div class="under"><span>${icon(net.user?'online':'lock')} ${net.user?'Linked for online play':/iPad/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'Only on this iPad':'Only on this device'}</span>${net.user?'@'+esc(net.user.handle):net.enabled?btn('login','Sign in','link'):''}</div>
 </form>`,'narrow',d)
 $('#create').onsubmit=e=>{
   e.preventDefault();const name=val('name').trim()
   if(!name){toast('Please enter a player name');return}
   Object.assign(profile,{name,number:num('number')})
   guestMode=false;save();linkBuild();home()
 }
 const refresh=()=>scene.show({...d,name:val('name'),number:val('number')||0})
 $('#number').oninput=e=>{e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,2);refresh()}
 $('#jerseys').onclick=e=>{
   const b=e.target.closest('[data-jersey]');if(!b)return
   d.team=Number(b.dataset.jersey)
   for(const k of $('#jerseys').children)k.setAttribute('aria-pressed',k===b)
   refresh()
 }
}
function home(){
 if(!profile.name)return profilePage()
 if(net.friends&&net.inviteCode)return online()
 if((net.match||net.friends)&&!game?.live)net.leave()
 const t=teams[profile.team]
 show('home',`<div class="summary">${crest(profile.team)}<div style="min-width:0"><div class="tag">${t[0]} · #${profile.number} · ${profile.position}</div><h1 class="playerlabel">${esc(profile.name)}</h1><small>${net.user?'@'+esc(net.user.handle)+' · Linked for online play':'Only on this device'} · ${profile.xp} XP</small></div></div>
 <div class="stack">${big('play','Play','play')}<div class="grid">${tile('online','Online','online')}${tile('player','My Player','user')}${tile('teams','Teams','teams')}${tile('training','Training','target')}${season?tile('Career','Career','trophy')+tile('League','League','cup'):''}${tile('history','Replay room','clock')}${tile('settings','Settings','settings')}</div></div>`)
 invitations()
}
function playPage(){
 page('play','Play',`<div class="stack">
 ${list('setup:Quick Game','Quick Game','Choose teams, lineups and rules','court')}
 ${list('setup:Head to Head','Head to Head','1v1 · Half court · First to 21','target')}
 ${net.friends?list('online','Online 1v1','Create a room or join with a code','online'):list('online:coop','Run Together','Invite a teammate to face bots','online')}
 ${list('setup:Pickup','Pickup','1v1 to 5v5 · Indoor or outdoor','teams')}
 ${list('setup:Last Possession','Last Possession','6.8 seconds · Down two','clock')}
 ${season?'<div class="grid">'+tile('Cup','Cup Nights','cup')+tile('Squad','Squad','teams')+tile('Eras','Eras','clock')+tile('courtside','Courtside','court')+'</div>':''}
 ${list('training','Training','Free shoot, lessons and skills','trophy')}</div>`,'scroll')
}
function setup(mode){
 menuMode=mode
 const duel=mode==='Head to Head',pickup=mode==='Pickup',last=mode==='Last Possession',n=duel?1:pickup?2:last?3:5,team=profile.team
 page('setup',mode,`<form id="setupForm">
 <div class="row">${select('team','Home',teamsList,team)}${select('opponent','Away · AI',teamsList,team===0?1:0)}</div>
 <div class="row">${last?'':select('difficulty','AI level',[[0,'Beginner'],[1,'Standard'],[2,'Expert']],1)}
 ${duel?select('target','Win by two',[[21,'21 · Cap 25'],[11,'11 · Cap 15'],[5,'5 · Cap 9']],21):last?select('coverage','Defence',[[0,'Soft closeout'],[1,'Standard'],[2,'Pressure']],1):select('n','Players',Array.from({length:5},(_,i)=>[i+1,(i+1)+'v'+(i+1)]),n)}</div>
 <div class="row">${select('surface','Court',['Indoor','Outdoor'],pickup?'Outdoor':'Indoor')}
 ${select('rules','Rules',[[0,'Arcade · 2s & 3s'],[1,'Street · 1s & 2s'],[2,'Strict · fouls']],0)}</div>
 ${duel?'':last?select('playcall','Opening play',[[0,'Isolation'],[1,'High screen'],[2,'Quick pass'],...(profile.playbook?[[3,'My saved play']]:[])],profile.playbook?3:0)+btn('draw','Draw a play','quiet'):`<div class="row">${select('full','Floor',[[1,'Full court'],[0,'Half court']],pickup?0:1)}
 ${pickup?select('target','Target',[[5,'5 points'],[11,'11 points'],[21,'21 points']],11):select('seconds','Period length',[[30,'30 seconds'],[60,'1 minute'],[120,'2 minutes'],[300,'5 minutes']],60)}</div>
 <div class="row">${select('side','Your side',[[0,'Home'],[1,'Away']],0)}
 ${pickup?'':select('quarters','Periods',[[1,'Single'],[2,'Halves'],[4,'Quarters']],1)}</div>
 <div class="row">${select('slot','Lineup spot',positions.map((x,i)=>[i,x]),0)}${select('control','Control',[[0,'Team'],[1,'Player lock'],[2,'Watch AI']],0)}</div>`}
  ${mode==='Quick Game'?'<details class="callout" style="margin-bottom:14px"><summary>Starting lineups</summary><div id="lineup" style="margin-top:14px"></div></details>':''}
 <div class="callout" style="margin-bottom:14px"><small>${duel?'Check after dead balls. Clear the arc on a steal or defensive rebound.':last?'Score a three to win. A tie forces overtime.':'Arcade uses a 24-second clock and automatic restarts. Strict adds travelling, backcourt and free throws.'}</small></div>
 <button class="primary" type="submit">Start game ${icon('play')}</button></form>`,'wide scroll','play')
 function lineup(){
   if(!$('#lineup'))return
   const size=num('n'),side=num('side')*size+num('slot')
   $('#lineup').innerHTML=Array.from({length:size},(_,j)=>{
     const col=(team,i)=>i===side&&num('control')!==2?'<div class="field"><label>Your slot</label><span>'+esc(profile.name)+'</span></div>':select('pos'+i,teams[team][1]+' · '+positions[j],Array.from({length:8},(_,k)=>[k,roster(team,k).name+' · '+roster(team,k).position]),j)
     return '<div class="row">'+col(num('team'),j)+col(num('opponent'),j+size)+'</div>'
   }).join('')
 }
 for(const k of ['team','opponent','side','n','control','slot'])if($('#'+k))$('#'+k).onchange=lineup
 lineup()
 $('#setupForm').onsubmit=e=>{
   e.preventDefault()
   const team=num('team'),opponent=num('opponent')
   if(team===opponent)return toast('Pick two different teams')
   const size=num('n')||n
   if(num('slot')>=size)return toast('Choose a spot in your lineup')
   const params={mode,team,opponent,n:size,full:!!num('full'),court:val('surface'),strict:num('rules')===2,oneTwo:num('rules')===1,seconds:last?7:num('seconds')||0,target:num('target')||0,quarters:num('quarters')||1,difficulty:last?num('coverage'):num('difficulty'),side:num('side')||0,slot:num('slot')||0,lock:num('control')===1,watch:num('control')===2,playcall:num('playcall')||0,routes:num('playcall')===3?profile.playbook:null}
   if($('#lineup')){
      params.lineups=Array.from({length:size*2},(_,i)=>$('#pos'+i)?num('pos'+i):-1)
      for(const offset of [0,size])if(new Set(params.lineups.slice(offset,offset+size)).size!==size)return toast('Pick a different player for each lineup spot')
      params.lineups=params.lineups.map((j,i)=>j<0?i%size:j)
   }
   game.start(params)
 }
}
function training(){
 page('training','Training',`<div class="stack">${big('practice:Free Shoot','Free shoot','play')}
 ${list('practice:Lesson','60-second lesson','Learn the stick, gather and release','clock')}
 ${list('practice:Three-Point Contest','Three-point contest','60 seconds · Count made threes','target')}
 ${list('practice:Dunk Contest','Dunk contest','45 seconds · Finish above the rim','trophy')}
 ${list('practice:Skills Course','Skills course','60 seconds · Dribble through the gates','court')}
 ${list('practice:Passing Drill','Passing drill','2v2 · Find a teammate in 60 seconds','teams')}
 ${list('draw','Play designer','Set an opening cut for both wings','court')}
 ${list('keys','Controls','Touch, keyboard and gamepad','settings')}</div>`,'scroll')
}
function practice(mode){
 const passing=mode==='Passing Drill'
 game.start({mode,n:passing?2:0,lock:passing,seconds:mode==='Free Shoot'?0:mode==='Dunk Contest'?45:60,difficulty:0,team:profile.team,opponent:(profile.team+1)%8})
}
function customization(tab='Body',start=false){
 if(start||!build)build={...profile}
 const d=build
 const opts=(id,label,list)=>select(id,label,list,d[id])
 const m=(id,t,lo,hi,step)=>range(id,t,d[id],lo,hi,step)
 const tabs=['Body','Kit','Style','Builds']
 let html=''
 if(tab==='Body')html=`<div class="row">${opts('position','Position',positions)}${opts('hand','Dominant hand',[[1,'Right'],[-1,'Left']])}</div>
 <div class="row">${opts('frame','Frame',[[0,'A'],[1,'B']])}${opts('shape','Physique',[[0,'Lean'],[1,'Balanced'],[2,'Strong']])}</div>
 ${m('height','Height (m)',1.65,2.22,.01)}${m('reach','Wingspan (m)',Math.max(1.5,+(d.height-.08).toFixed(2)),+(d.height+.2).toFixed(2),.01)}${m('weight','Weight (kg)',58,132,1)}
 <div class="row callout" id="attributes"></div>`
 if(tab==='Kit')html=`<div class="row">${field('Name','name',`<input id="name" maxlength="22" value="${esc(d.name)}">`)}${field('Jersey','number',`<input id="number" maxlength="2" inputmode="numeric" value="${d.number}">`)}</div>
 ${opts('team','Team',teamsList)}<div class="row">${opts('away','Jersey',[[0,'Home'],[1,'Away']])}${opts('sleeve','Sleeve',['None','Left','Right','Both'])}</div>
 ${opts('shoes','Shoes',[['#fffaf3','Ivory'],['#14171b','Black'],['#f26021','Ember'],['#1e937f','Sea glass'],...(profile.dayReward?[["#bbef4a","Lime · Daily reward"]]:[]),...(profile.weekReward?[["#daa648","Gold · Weekly reward"]]:[])])}`
 if(tab==='Style')html=`<div class="row">${opts('face','Face',[[0,'01'],[.5,'02'],[1,'03']])}${opts('hair','Hair',[[0,'Crop'],[1,'Curls'],[2,'Braids']])}</div>
 ${opts('hairColor','Hair colour',[['#251b18','Dark'],['#57321f','Brown'],['#ac6e44','Copper'],['#d3ab78','Blonde']])}
 <div class="sub" style="margin-bottom:8px">Skin tone</div><div class="bar tones">${skin.map((c,i)=>`<button class="round" aria-label="Tone ${i+1}" data-tone="${i}" style="background:${c}" aria-pressed="${d.skin===i}"></button>`).join('')}</div>
 ${opts('style','Shooting style',[[0,'Balanced'],[1,'Quick'],[2,'High']])}`
 if(tab==='Builds')html=`<p>Your saved builds stay on this device.</p><div class="stack section">${profile.builds.map((v,i)=>list('restore:'+i,v.name,'#'+v.number+' · '+v.position+' · '+v.height+' m',crest(v.team))).join('')}${btn('storeBuild','Save another build')}</div>`
 page('player','My Player',`<div class="bar tabs">${tabs.map(x=>btn('tab:'+x,x,'small '+(x===tab?'selected':''))).join('')}</div><div id="custom">${html}</div>
 <div class="row section">${btn('testBuild','Try on court')}${big('saveBuild','Save','check')}</div>`,'scroll','discard',build)
 const c=$('#custom')
 function refresh(){
    for(const el of c.querySelectorAll('input,select')){
      const k=el.id
      if(k==='number'){el.value=el.value.replace(/\D/g,'').slice(0,2);d.number=+el.value}
      else d[k]=['position','sleeve','shoes','hairColor','name'].includes(k)?el.value:Number(el.value)
    }
    if($('#attributes')){
      $('#reach').min=(d.height-.08).toFixed(2);$('#reach').max=(d.height+.2).toFixed(2)
      $('#weight').min=Math.ceil(d.height*35);$('#weight').max=Math.floor(d.height*61)
      for(const k of ['reach','weight']){const el=$('#'+k);d[k]=Number(el.value);el.previousElementSibling.textContent=el.dataset.label+' · '+el.value}
      const {power:strength,span:reach,speed}=game.attributes(d)
      $('#attributes').innerHTML=[['Speed',speed],['Power',strength],['Reach',reach]].map(([k,x])=>`<div class="stat"><b>${x}</b><small>${k}</small></div>`).join('')
    }
    scene.show(d)
 }
 c.oninput=refresh
 c.onclick=e=>{
   const k=e.target.closest('[data-tone]')
   if(k){d.skin=+k.dataset.tone;for(const el of c.querySelectorAll('[data-tone]'))el.setAttribute('aria-pressed',el===k);refresh()}
 }
 refresh()
}
function teamPage(i=profile.team,j=-1){
 teamChoice=i
 const d=j<0?{...profile,team:i,away:false}:roster(i,j)
 page('teams','Teams',`<div class="bar">
 ${btn('team:'+((i+7)%8),icon('prev'),'round')}<div class="bar" style="flex:1">${crest(i)}<div><strong>${teams[i][0]}</strong><small style="display:block">${teams[i][6]} · ${teams[i][5]}</small></div></div>${btn('team:'+((i+1)%8),icon('next'),'round')}</div>
 <div class="section">${big('joinTeam','Wear this jersey','check')}</div>
 <div class="grid roster">${Array.from({length:8},(_,k)=>{const r=roster(i,k);return btn('preview:'+k,`<span class="shirt">${pad(r.number)}</span><span>${r.name}<small>${k<5?r.position:'Bench'} · ${r.height.toFixed(2)} m · ${r.rating}</small></span>`,'tile '+(j===k?'selected':''))}).join('')}</div>`,'scroll','home',d)
}
function settings(){
 page('settings','Settings',`<div id="settings"><div class="row">${select('camera','Camera',['Broadcast','Follow','Tactical'],options.camera)}${select('quality','Graphics',['Auto','Performance','Balanced','Quality'],options.quality)}</div>
 <div class="row">${range('effects','Effects',options.effects,0,100)}${range('crowd','Crowd & ambience',options.crowd,0,100)}</div>
 <div class="row">${range('opacity','Opacity',options.opacity,40,100)}${range('spacing','Spacing',options.spacing,95,130)}</div>
 ${range('sprint','Sprint threshold (%)',options.sprint,60,101)}
 <div class="grid">${[['left','Left-handed'],['meter','Shot meter'],['motion','Reduced motion'],['captions','Captions'],['assist','Practice assist'],['mute','Mute sound']].map(([k,n])=>yes(k,n,options[k])).join('')}</div>
 <div class="row section">${btn('edit','Move controls')}${btn('keys','Remap keys')}</div>${big('apply','Done','check')}</div>`,'wide scroll')
 $('#settings').onchange=e=>{
   const t=e.target
   if(!t.id)return
   options[t.id]=t.type==='checkbox'?t.checked:t.type==='range'?Number(t.value):t.value
   volume();save()
   if(t.id==='effects')fx('bounce')
   if(t.id==='crowd')fx('cheer')
 }
}
function editor(){
 const move=$('#move'),pad=$('#pad'),controls=$('#controls')
 show('editor',`<div class="editorBar">${btn('apply','Save','secondary')}${btn('resetLayout','Reset','quiet')}</div>`,'narrow')
 view.hidden=false;document.body.classList.add('edit')
 pad.innerHTML=['Shoot','Pass','Skill','Sprint','Screen'].map((x,i)=>`<button data-slot="${i}">${x}</button>`).join('')
 controls.classList.toggle('mirror',options.left);controls.style.setProperty('--gap',options.spacing/100)
 let active
 for(const [k,el] of [['stick',move],['pad',pad]]){
   el.style.translate=(options.offsets[k]||[0,0]).map(x=>x+'px').join(' ')
   el.onpointerdown=e=>{
    e.stopPropagation();el.setPointerCapture(e.pointerId);active={x:e.clientX,y:e.clientY,pos:options.offsets[k]||[0,0],r:el.getBoundingClientRect()}
   }
   el.onpointermove=e=>{
    if(!active||!el.hasPointerCapture(e.pointerId))return
    const r=active.r,dx=Math.max(-r.left,Math.min(innerWidth-r.right,e.clientX-active.x)),dy=Math.max(-r.top,Math.min(innerHeight-r.bottom,e.clientY-active.y))
    options.offsets[k]=[active.pos[0]+dx,active.pos[1]+dy];el.style.translate=options.offsets[k].map(x=>x+'px').join(' ')
   }
   el.onpointerup=()=>{active=null}
 }
}
function cleanupEditor(){
 for(const el of [$('#move'),$('#pad')])el.onpointerup=el.onpointermove=el.onpointerdown=null
}
function keys(){
 page('keys','Controls',`<div class="callout"><p>Hold Shoot and release at the green band. Swipe up for a dunk, down for a bank, or sideways to finish with either hand. Hold Pass to aim, then slide toward a teammate. A quick swipe up lobs the pass. Swipe down to bounce it.</p><p>Flick Skill to cross over or step back. On defence use Guard, Steal and Block. When the ball is loose, Block becomes Rebound. Press Esc to pause.</p></div>
 <div class="titlebar section">Key bindings ${btn('resetKeys','Reset','quiet')}</div><div class="grid">${Object.entries(options.keys).map(([k,v])=>`<div class="bar callout"><strong>${k}</strong>${btn('map:'+k,v.replace('Key',''),'small right')}</div>`).join('')}</div>
 <div class="titlebar section">Gamepad · left stick moves</div><div class="grid">${Object.entries(options.pad).map(([k,v])=>select('gp'+k,k,Array.from({length:16},(_,i)=>[i,'Button '+i]),v)).join('')}</div>`,'full scroll','settings')
 menu.querySelectorAll('select').forEach(el=>el.onchange=()=>{options.pad[el.id.slice(2)]=+el.value;save()})
}
function chart(r){
 if(!r.shots?.length)return ''
 return `<svg class="chart" viewBox="-8 -14.8 16 15.5" aria-label="Shot chart for this match"><g stroke="#ffffff77" fill="none" stroke-width=".065">
 <path d="M-7.62 0V-14.33H7.62V0ZM-2.44 -14.3V-8.53H2.44V-14.3M-6.7 -14.3V-10A7.24 7.24 0 0 0 6.7 -10V-14.3"/><circle r=".23" cy="-12.73"/></g>${r.shots.map(a=>`<circle cx="${a.x}" cy="${-Math.abs(a.z)}" r=".235" fill="${a.made?'#62e3ba':'#ff7444'}" stroke="#141b23" stroke-width=".06"/>`).join('')}</svg>`
}
function finish(r){
 const o=r.options,p=r.players[r.seat],mode=o.mode
 if(mode==='Build test'){customization();return}
 const metric=mode==='Three-Point Contest'?p.threes:mode==='Dunk Contest'?r.shots.filter(s=>s.made&&/dunk/i.test(s.type)).length:mode==='Skills Course'?r.checkpoints:mode==='Passing Drill'?p.assists:p.points
 r.date=Date.now();r.metric=metric
 const solo=!o.online&&!o.watch
 if(solo){
   const xp=5+Math.min(40,p.points+2*p.assists)+Number(r.won&&!!o.n)*10
   r.xp=xp;profile.xp+=xp
   profile.best[mode]=Math.max(profile.best[mode]||0,metric)
   const day=new Date().toISOString().slice(0,10),week=Math.floor(Date.now()/604800000)
   if(profile.day.id!==day)profile.day={id:day,made:0}
   if(profile.week.id!==week)profile.week={id:week,wins:0}
   profile.day.made+=p.made
   if(r.won&&o.n)profile.week.wins++
   if(profile.day.made>=5&&!profile.dayReward){profile.dayReward=true;toast('Lime shoes unlocked · My Player')}
   if(profile.week.wins>=3&&!profile.weekReward){profile.weekReward=true;toast('Gold shoes unlocked · My Player')}
   if(season&&['Career','League','Eras','Cup','Squad'].includes(mode))r.note=season.finish(r)
 }else if(o.watch&&season&&o.meta)r.note=season.finish(r)
 if(o.online&&profile.history.some(x=>x.options.id===o.id))return results(r)
 const {frames,...compact}=r
 profile.history.unshift(compact);profile.history=profile.history.slice(0,25)
 write('recent/'+identity,r);save();results(r)
}
function results(r,archive=false){
 record=r
 const o=r.options,p=r.players[r.seat],human=o.players?.find(q=>q.id!==net.user?.id),vs=o.n>0
 const heading=r.forfeit!==undefined?(r.won?'Forfeit win':'Forfeit loss'):o.watch?'Final score':vs?r.won?'Victory':'Defeat':'Training complete'
 const details=vs?`<div class="bar finalscore">${crest(o.team)} <strong>${r.score[0]}</strong><em>–</em><strong>${r.score[1]}</strong> ${crest(o.opponent)}</div>`:`<div class="bar finalscore"><strong>${r.metric}</strong><small>${({'Dunk Contest':'dunks','Three-Point Contest':'threes','Skills Course':'gates'})[o.mode]||'points'} · Best ${profile.best[o.mode]??r.metric}</small></div>`
 const seasonal=['Career','League','Eras','Cup','Squad'].includes(o.mode)
 show('results',`${title(o.mode+'  /  '+(o.online?'Online':o.watch?'AI vs AI':'Solo'))}<h2>${heading}</h2>${details}
 <div class="row callout">${[['FG',p.made+'/'+p.attempts],['PTS',p.points],['AST',p.assists],['REB',p.rebounds],['STL',p.steals]].map(([label,n])=>`<div class="stat"><b>${n}</b><small>${label}</small></div>`).join('')}</div>
 <div class="section">${r.xp?'<span class="tag">+'+r.xp+' XP · Solo</span>':''}${r.note?'<p>'+esc(r.note)+'</p>':''}</div>
 <div class="stack">
 ${!archive&&human&&!net.friends?big('together','Team up','teams'):''}
 ${archive?'':o.online&&net.friends?big('online','New 1v1','online'):seasonal?big(o.mode,'Continue'):human?btn('rematch','Rematch'):big('rematch',o.n?'Rematch':'Run it back','rotate')}
 <div class="row">${r.frames?.length?btn('replay','Replay'):''}${btn('box','Box score')}${btn(archive?'history':'home',archive?'History':'Home')}</div></div>
 ${vs?'<p class="section">'+r.desc.map(d=>esc(d.name)+(d.bot?' (AI)':'')).join(' · ')+'</p>':''}`,'scroll')
 record.archive=archive
 invitations()
}
async function history(online=false){
 const d=new Date().toISOString().slice(0,10),week=Math.floor(Date.now()/604800000)
 page('history','Replay room',`<div class="row"><div class="callout"><span class="tag">Daily · Lime shoes</span>${Math.min(5,profile.day.id===d?profile.day.made:0)} / 5</div><div class="callout"><span class="tag">Weekly · Gold shoes</span>${Math.min(3,profile.week.id===week?profile.week.wins:0)} / 3</div></div>
 <p style="margin-top:10px">Make five baskets today or win three games this week to unlock shoes in My Player.</p>
 <div class="row section">${btn('history','Solo','secondary '+(!online?'selected':''))}${btn('networkHistory','Online','secondary '+(online?'selected':''))}</div>
 <div class="stack">${profile.history.map((e,i)=>!!e.options.online===online?list('saved:'+i,e.options.mode+' · '+e.score.join(' – '),new Date(e.date).toLocaleString()+(i===0?'  ·  Replay':''),'clock'):'').join('')||'<p>Finish a game to see its box score here.</p>'}</div>`,'scroll')
}
function box(){
 const r=record
 page('box','Box score',`<table><thead><tr><th>Player</th><th>FG</th><th>PTS</th><th>AST</th><th>REB</th><th>STL</th></tr></thead><tbody>${r.players.map((p,i)=>`<tr><td>${esc(r.desc[i].name)}${r.desc[i].bot?' · AI':''}</td><td>${p.made}/${p.attempts}</td><td>${p.points}</td><td>${p.assists}</td><td>${p.rebounds}</td><td>${p.steals}</td></tr>`).join('')}</tbody></table>
 ${r.performance?'<p class="section">'+r.performance.resolution+' · '+r.performance.quality+' · Median '+r.performance.median+' FPS · 1% low '+r.performance.low+' FPS · P95 '+r.performance.p95+' ms</p>':''}
 ${r.shots?.length?'<h3 class="section">Shot map · both teams</h3><small>Green makes · Orange misses</small>'+chart(r):''}`,'full scroll','result')
}
const modeName={duel:'Head to Head',coop:'Run Together',party:'Party invite',private:'Private game',ranked:'Ranked',club:'Club fixture',scrim:'Club practice'}
let selectedHuman,latestInvite,clubs=leagueNet
function invitations(){
 if(!game||game.live)return
 const box=$('#invite'),p=net.lobby.invites[0]
 $('#party').textContent=net.lobby.party?.length?'Party · '+net.lobby.party.map(q=>q.handle).join(', '):''
 if(!p){latestInvite=null;box.replaceChildren();return}
 if(p.id===latestInvite&&box.firstChild)return
 latestInvite=p.id
 box.innerHTML=`<div class="callout stack">${title(modeName[p.mode])}<h3>@${esc(p.handle)} · ${p.mode==='party'?'Join party':p.n+'v'+p.n+' · '+teams[p.team][0]}</h3><div class="row">${btn('decline','Decline')}${big('accept','Accept','check')}</div></div>`
}
function lobbyView(){
 if(screen!=='online'||!net.user)return
 const {players,room,party,queued,inbox}=net.lobby
 const others=players.filter(x=>x.id!==net.user.id)
 $('#presence').innerHTML=`<div class="bar"><div class="tag">${others.length} available</div><small>${esc(onlineStatus)}</small></div>
 <div class="stack section">${others.map(x=>list('person:'+x.id,'@'+x.handle,x.status+(x.friend?' · Friend':'')+(x.muted?' · Muted':''),'user')).join('')||'<p>No other players are visible. Invite a friend to open the same game or practise against AI.</p>'}</div>
 ${party?.length?btn('leaveParty','Leave party','quiet'):''}
 ${room?`<div class="callout stack"><h3>Room ${esc(room.code)}</h3>${room.players.map(x=>'<div>@'+esc(x.handle)+(x.ready?' · Ready':' · Waiting')+'</div>').join('')}
 <div class="row">${btn('ready','Ready')}${room.captain===net.user.id?btn('launch','Start'):''}${btn('exitRoom','Leave')}</div></div>`:''}
 ${queued?big('unqueue','Cancel search','close'):'<div class="row">'+btn('queue','Find 1v1')+btn('beginner','Beginner queue')+'</div>'}`
 $('#inbox').innerHTML=inbox?.length?'<div class="tag section">Inbox</div>'+inbox.slice(0,6).map(x=>'<p>'+esc(x.text)+'</p>').join(''):''
}
function online(mode){
 if(net.friends)return net.open({profile,page,toast,esc,icon,crest,teams})
 if(mode)inviteMode=mode
 if(!net.user)return page('online','Online',`<div class="stack"><div class="callout"><h3>${net.enabled?'Link this profile':'Device-only game'}</h3><p>${net.enabled?'Register or sign in on the account site. Your player and solo progress stay on this device.':'This edition has solo matches and training. Online challenges need a separate game server.'}</p></div>
 ${net.enabled?big('link','Sign in or register','online'):''}${btn('setup:Head to Head','Play 1v1 against AI')}</div>`)
 page('online',inviteMode==='coop'?'Run Together':'Online',`<div class="bar"><strong>@${esc(net.user.handle)}</strong><small>Linked for online play</small></div>
 <div class="row section">${select('mode','Invite',Object.entries(modeName).filter(x=>!['club','scrim','ranked'].includes(x[0])),inviteMode)}${select('size','Team size',[[2,'2v2'],[3,'3v3'],[4,'4v4'],[5,'5v5']],rooms)}</div>
 <div class="row">${select('onlineTeam','Team',teamsList,profile.team)}${select('visibility','Presence',[['all','Discoverable'],['friends','Friends only'],['hidden','Invisible']],profile.visibility||'all')}</div>
 <div id="presence"></div>
 <div class="stack section">
 ${clubs?btn('clubs','Clubs & Ranked'):''}
 ${btn('createRoom','Create private room')}
 <div class="row"><input id="code" placeholder="Room code" maxlength="10" aria-label="Room code">${btn('joinRoom','Join room')}</div>
 ${btn('retry','Reconnect')}${btn('setup:Head to Head','1v1 bot practice')}</div>
 <div id="inbox"></div><div class="row section">${btn('switchAccount','Switch account','quiet')}${btn('logout','Sign out','quiet')}</div>${btn('logoutAll','Sign out everywhere','link')}`,'wide scroll')
 $('#mode').onchange=()=>inviteMode=val('mode');$('#size').onchange=()=>rooms=num('size')
 $('#visibility').onchange=()=>{profile.visibility=val('visibility');save();net.visibility(profile.visibility)}
 lobbyView()
}
function person(id,mode=inviteMode,team=num('onlineTeam')||0){
 selectedHuman=net.lobby.players.find(q=>q.id===id)||record?.options.players?.find(q=>q.id===id)
 if(!selectedHuman)return toast('Player unavailable')
 inviteMode=mode;teamChoice=team
 page('person','@'+selectedHuman.handle,`<div class="stack">
 <div class="row">${select('onlineTeam','Team',teamsList,team)}${select('size','Players',[[2,'2v2'],[3,'3v3'],[4,'4v4'],[5,'5v5']],rooms)}</div>
 ${big('invite:'+mode,mode==='duel'?'Challenge 1v1':mode==='coop'?'Invite to team up':modeName[mode])}
 ${mode!=='duel'?btn('invite:duel','Challenge 1v1'):''}${mode!=='coop'?btn('invite:coop','Run Together vs AI'):''}
 ${mode!=='party'?btn('invite:party','Party invite'):''}
 <div class="row">${btn('friend',selectedHuman.friend?'Remove friend':'Add friend')}${btn('mute',selectedHuman.muted?'Unmute':'Mute invites')}</div>
 <div class="row">${btn('report','Report')}${btn('block','Block')}</div></div>`,'scroll','online')
}
function netEvent(event,d){
 if(net.friends&&event==='friendReset')return game?.cancel()
 if(net.friends&&event==='friendEnd'){if(game?.online)game.close();return online()}
 if(event==='status'||event==='error'){
   if(event==='status'&&/Connected|Reconnect|Offline/.test(d))onlineStatus=d
   if(screen!=='load'&&d!=='Connected')toast(d)
   if(!net.user&&identity!=='device'&&screen!=='load')signedOut()
 }else if(event==='lobby'){
   invitations();lobbyView()
 }else if(event==='start'){
   if(!game||screen==='load'){pending=d;return}
   screen='match';game.start({...d,online:true,mode:modeName[d.mode]||d.mode,networkMode:d.mode,lock:true})
 }else if(event==='state'){game?.state(d)}
 else if(event==='end'&&game?.online){game.close();home();toast(d)}
}
function courtside(){
 page('courtside','Courtside',`<div class="stack">${net.friends?list('online','Online 1v1','Create a room or join with a code','online'):list('online','Active courts',net.user?net.lobby.players.length+' visible':'Sign in to see active players','online')}
 ${list('teams','Clubhouse','Browse all eight teams','teams')}
 ${list('daily','Daily opponent',teams[(Math.floor(Date.now()/86400000)+profile.team)%7===profile.team?7:(Math.floor(Date.now()/86400000)+profile.team)%7][0]+' · AI','target')}
 ${list('practice:Skills Course','Movement course','Hit as many gates as possible','clock')}
 ${net.friends?'':list('online:party','Form a party','Invite up to four teammates','user')}</div>`,'scroll','play')
}
async function signedOut(){
 if(game?.live)game.close()
 identity='device';record=build=null;profile=(await read('profile/device'))||fresh()
 home()
}
function savedBuild(){
 const {history,builds,best,week,day,seasons,xp,...rest}=build
 const {height,weight,reach}=game.attributes(build)
 return {...rest,height,weight,reach}
}
const actions={
 home,play:playPage,profile:profilePage,training,setup,practice,draw:()=>drawPlay({profile,save,page,play:game.start},screen==='setup'?'setup:Last Possession':'training'),teams:()=>teamPage(),team:x=>teamPage(+x),preview:x=>teamPage(teamChoice,+x),
 joinTeam:()=>{profile.team=teamChoice;save();linkBuild();home()},
 player:()=>customization('Body',true),tab:t=>customization(t),discard:()=>{build=null;home()},
 saveBuild:()=>{
  if(!build.name.trim())return toast('Choose a name')
  Object.assign(profile,savedBuild());save();linkBuild();home()
 },
 testBuild:()=>game.start({mode:'Build test',build:savedBuild(),team:build.team,n:0}),
 storeBuild:()=>{profile.builds.push(savedBuild());profile.builds=profile.builds.slice(-6);save();customization('Builds')},
 restore:i=>{Object.assign(build,profile.builds[+i]);customization()},
 settings,keys,edit:editor,resetLayout:()=>{options.offsets={};editor()},apply:()=>{cleanupEditor();save();scene.config(options);home()},
 resetKeys:()=>{options.keys={...defaultKeys};options.pad={...defaultPad};save();keys()},
 map:k=>{toast('Press a key for '+k);window.addEventListener('keydown',e=>{
   e.preventDefault();if(e.code!=='Escape'){const old=Object.keys(options.keys).find(n=>options.keys[n]===e.code);if(old)options.keys[old]=options.keys[k];options.keys[k]=e.code;save()}keys()
 },{once:true})},
 history:()=>history(false),networkHistory:()=>history(true),box,
 saved:async i=>results(+i===0?await read('recent/'+identity)||profile.history[0]:profile.history[+i],true),
 result:()=>results(record,record.archive),replay:()=>game.start(null,record),
 rematch:()=>{const o=record.options;if(['ranked','club'].includes(o.networkMode))return actions.clubs()
 if(o.online){const q=o.players.find(p=>p.id!==net.user?.id);if(q)return net.invite(q.id,o.networkMode,o.n,o.team);return online()}game.start({...o,seed:(o.seed+1)%2147483647})},
 together:()=>{const p=record.options.players.find(q=>q.id!==net.user?.id);if(p)person(p.id,'coop',profile.team)},
 courtside,daily:()=>{let i=Math.floor(Date.now()/86400000);let j=(i+profile.team)%7;game.start({mode:'Daily opponent',n:1,seed:i,opponent:j===profile.team?7:j,target:11})},
 login:()=>net.enabled?net.login():online(),link:()=>{sessionStorage.setItem('Dot Hoops · link','1');sessionStorage.setItem('Dot Hoops · page','online');net.login()},online,person,
 logout:async()=>{await net.logout();await signedOut()},logoutAll:async()=>{await net.logout(true);await signedOut()},
 switchAccount:async()=>{await net.logout();net.login()},invite:mode=>{rooms=num('size');net.invite(selectedHuman.id,mode,mode==='duel'?1:rooms,num('onlineTeam'));online(mode)},
 accept:()=>{net.answer(latestInvite);$('#invite').innerHTML=''},decline:()=>{net.answer(latestInvite,false);$('#invite').innerHTML=''},
 leaveParty:()=>net.partyLeave(),retry:()=>net.retry(),queue:()=>net.queue(),beginner:()=>net.queue('beginner'),unqueue:()=>net.unqueue(),
 createRoom:()=>net.room(num('size'),num('onlineTeam')),joinRoom:()=>net.join(val('code').trim()),exitRoom:()=>net.exitRoom(),ready:()=>net.ready(),launch:()=>net.launch(),
 friend:()=>{net.friend(selectedHuman.id);online()},mute:()=>{net.mute(selectedHuman.id);online()},block:()=>{if(confirm('Block @'+selectedHuman.handle+'?')){net.block(selectedHuman.id);online()}},
 report:()=>{const q=prompt('Reason for reporting @'+selectedHuman.handle);if(q?.trim())net.report(selectedHuman.id,q)},
 clubs:()=>clubs({net,profile:()=>profile,toast,menu:(t,html)=>page('clubs',t,'<div id="clubs">'+html+'</div>','wide scroll','online')}),
 rotate:()=>scene.spin(Math.PI*.5)
}
function listen(){
 document.addEventListener('click',e=>{
   const b=e.target.closest('[data-do]');if(!b)return
   const [k,a]=b.dataset.do.split(':');fx('click')
   if(['Career','League','Eras','Cup','Squad'].includes(k))season.show(k)
   else actions[k]?.(a)
 })
 document.addEventListener('input',e=>{if(e.target.type==='range'&&e.target.dataset.label)e.target.previousElementSibling.textContent=e.target.dataset.label+' · '+e.target.value})
 let drag=null
 hero.onpointerdown=e=>{if(e.target.closest('button'))return;hero.setPointerCapture(e.pointerId);drag=e.clientX}
 hero.onpointermove=e=>{if(drag===null)return;scene.spin((e.clientX-drag)*.014);drag=e.clientX}
 hero.onlostpointercapture=()=>drag=null
 $('#home').onclick=()=>{if(screen!=='load'){cleanupEditor();home()}}
 addEventListener('resize',()=>scene.resize())
 $('#court').addEventListener('webglcontextlost',e=>{e.preventDefault();if(game.live)game.pause(true);toast('Graphics interrupted. Waiting for recovery…')})
 $('#court').addEventListener('webglcontextrestored',()=>{scene.resize(true);toast('Graphics restored')})
}
async function boot(){
 prime()
 const skip=$('#skip'),audio=$('#audio')
 skipped=!!skip.dataset.skipped
 loadTime=performance.now()-Number($('.intro-ball')?.getAnimations?.()[0]?.currentTime??0)
 let touched=false,muteChanged=false
 const showSound=()=>{
   if(loader.hidden||touched)volume()
   else {audio.innerHTML=icon('mute');audio.setAttribute('aria-label','Enable sound');audio.title='Tap for sound'}
 }
 audio.onclick=()=>{
   muteChanged=true
   if(touched||loader.hidden)return sound()
   touched=true;audio.title='';options.mute=false;mix(options);unlock();volume()
   if(performance.now()-loadTime>1160)fx('bounce')
   else fx('click')
   write('settings',options)
 }
 loader.addEventListener('pointerdown',()=>{touched=true;audio.title='';volume()},{once:true})
 skip.onclick=()=>{
   skipped=true;skip.disabled=true;skip.textContent='Loading…'
   if(count===9)loader.hidden=true
 }
 if(net.adminUrl)$('#admin').href=net.adminUrl
 if(globalThis.DOT_ARCHIVE){
   $('#admin').onclick=e=>{e.preventDefault();toast('Owner sign-in requires the separate account service.')}
 }
 showSound();net.on=netEvent
 for(const delay of [500,1140]){
   const remaining=loadTime+delay-performance.now()
   if(remaining>0)setTimeout(()=>{if(!skipped&&!loader.hidden&&!loader.dataset.error&&!options.motion&&performance.now()-loadTime-delay<110)fx('bounce',delay===500?1:-2,delay===500 ? .85 : 1.12)},remaining)
 }
 const dbLoad=openDB().catch(()=>toast('Storage unavailable. Progress will last for this session.')).then(async()=>{
   const saved=await read('settings')
   options={...defaults,...saved,...(muteChanged?{mute:options.mute}:{})}
   mix(options);showSound();advance()
 })
 const session=net.init().catch(e=>console.warn('Account service unavailable',e.message))
 const runtime=loadGame(globalThis.DOT_ARCHIVE?{wasmBinary:globalThis.DOT_ARCHIVE('game.wasm')}:{}).then(x=>{advance();return x})
 const beforeGraphics=async()=>{
   while(!skipped&&!options.motion&&performance.now()-loadTime<1180)await new Promise(ok=>setTimeout(ok,32))
 }
 const loaded=await Promise.all([runtime,dbLoad,session,document.fonts.ready.then(advance),createScene($('#court'),advance,runtime,beforeGraphics)])
 scene=loaded[4];advance()
 identity=net.user?.id||'device'
 const saved=await read('profile/'+identity)
 if(saved)profile={...fresh(),...saved}
 else if(net.user){
  const temp=sessionStorage.getItem('Dot Hoops · link')?await read('profile/device'):null
  profile=temp?{...fresh(),...temp}:{...fresh(),name:net.user.handle}
  save()
 }
 sessionStorage.removeItem('Dot Hoops · link')
 if(net.user)linkBuild()
 const ui={profile:()=>profile,options:()=>options,save,toast,home,sound,finish,replayed:r=>results(r,r.archive)}
 game=gameEngine(loaded[0],scene,ui)
 const {seasons}=await import('./seasons.js')
 season=seasons({...ui,play:game.start,sim:game.sim,menu:(t,html,d)=>page('season',t,'<div id="season">'+html+'</div>','wide scroll','home',d)})
 scene.config(options);listen()
 $('#controls').classList.add('atlas')
 if(profile.name)home();else profilePage()
 if(net.user&&sessionStorage.getItem('Dot Hoops · page')==='online')online()
 sessionStorage.removeItem('Dot Hoops · page')
 if(pending)netEvent('start',pending)
 requestAnimationFrame(game.animate)
 advance()
 while(performance.now()-loadTime<2400&&!skipped&&!options.motion)await new Promise(ok=>setTimeout(ok,32))
 if(!skipped&&!options.motion){
   loader.classList.add('revealing')
   await new Promise(ok=>setTimeout(ok,340))
 }
 loader.hidden=true;audio.title='';volume()
 if('serviceWorker' in navigator&&location.protocol!=='file:'){
   navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>console.info('Offline cache unavailable'))
 }
 if(net.enabled&&!navigator.onLine)toast('Offline · local games available')
}
boot().catch(e=>{
 loader.dataset.error='1'
 console.error(e)
 $('#loadtext').textContent=/WebGL/i.test(e.message)?'WebGL 2 is unavailable. Check browser settings.':'Court unavailable. Check your connection and retry.'
 $('#skip').disabled=false;$('#skip').textContent='Retry';$('#skip').onclick=()=>location.reload()
})
