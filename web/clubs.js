import {esc,crest,teams,icon} from './design.js'

const btn=(action,text,style='secondary',id='')=>`<button class="${style}" type="button" data-club="${action}" data-id="${esc(id)}">${text}</button>`
const tag=t=>'<div class="eyebrow">'+esc(t)+'</div>'
const when=t=>new Date(t).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
const size=n=>n+'v'+n
const dateValue=()=>{const d=new Date(Date.now()+60000);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
const line=(name,details,right='')=>`<div class="list"><span><strong>${esc(name)}</strong><small>${esc(details)}</small></span>${right}</div>`
function ladder(d,n){
 const l=d.ladders.find(x=>x.n===n),games=l.wins+l.losses
 return `<div class="stack">
 ${tag(d.season+' · Competitive')}
 <div class="row">${[1,3,5].map(k=>btn('size',size(k),n===k?'primary':'secondary',k)).join('')}</div>
 ${line(games<5?'Placement · '+games+' of 5':l.rating+' rating',l.wins+' wins · '+l.losses+' losses',icon('online'))}
 <p>${n===1?'Half court':'Full court'} · First to 21, win by two, cap at 25. Strict rules, human players only. No power grants. Leaving or losing connection for 30 seconds forfeits a live match. Server failures void the result.</p>
 ${d.queued?btn('cancel','Leave '+size(d.queued)+' queue','primary'):btn('queue','Find '+size(n)+' match '+icon('right'),'primary')}
 <small>${l.queue} of ${2*n} players in this queue · Matches start automatically</small>
 ${tag('Season standings')}
 ${l.top.map((e,i)=>line((i+1)+'  @'+e.handle,e.wins+' W · '+e.losses+' L','<b>'+e.rating+'</b>')).join('')||'<p>No results yet for this division.</p>'}
 </div>`
}
function roster(d,user,p){
 if(!d.my)return `<div class="stack">${tag('Start a club')}
 <div class="bar">${crest(p.team)}<p>${esc(teams[p.team][0])} · Club colours and kit</p></div>
 <label for="clubName">Club name</label><input id="clubName" maxlength="25" placeholder="3 to 25 characters">
 ${btn('create','Create club','primary')}
 ${tag('Join an existing club')}<label for="clubInvite">Invitation code</label><input id="clubInvite" maxlength="12" autocapitalize="characters" spellcheck="false">
 ${btn('join','Join by code')}</div>`
 const captain=d.my.owner===user.id
 return `<div class="stack"><div class="bar">${crest(+d.my.crest)}<div><h3>${esc(d.my.name)}</h3>
 <small>${d.members.length} of 15 players · ${esc(teams[+d.my.crest][0])}</small></div></div>
 ${captain?(d.code?line(d.code.code,'Club invite valid until '+when(d.code.expires),btn('copy','Copy','small')):'')+btn('code',d.code?'Replace invite code':'Make one-hour invite code'):''}
 ${tag('Roster')}
 ${d.members.map(m=>line('@'+m.handle+' · #'+m.number,(m.id===d.my.owner?'Captain · ':'')+(m.online?'Online':'Offline'),
  '<div class="actions">'+(m.id!==user.id&&m.online?btn('practice','Practice','small',m.id):'')+
   (captain&&m.id!==user.id?btn('transfer','Captain','small',m.id):'')+'</div>')).join('')}
 <p>Practice invites a teammate to a shared 2v2 against two bots. Practice has no impact on your ranking.</p>
 ${btn('leave','Leave club','quiet')}</div>`
}
function schedule(d,user){
 const captain=d.my?.owner===user.id,options=d.standings.filter(t=>t.id!==d.my?.id)
 return `<div class="stack">${tag('Captain duels · '+d.season)}
 <p>Captains meet in 1v1. Both captains can check in from five minutes before tipoff. The first four clubs with completed games enter the playoffs in the final week, seeded by wins.</p>
 ${captain&&options.length?`<label for="rival">Opponent</label><select id="rival">${options.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join('')}</select>
 <label for="tipoff">Local tipoff time</label><input id="tipoff" type="datetime-local" value="${dateValue()}">${btn('offer','Offer fixture','primary')}`:''}
 ${d.fixtures.filter(f=>f.status!=='declined').map(f=>{
   const participant=captain&&[f.home,f.away].includes(d.my.id)
   const actions=participant&&(f.status==='offered'?(f.away===d.my.id?btn('book','Accept','small',f.id):'')+btn('decline','Cancel','small',f.id):
     f.status==='booked'?btn('ready',f.ready?'Unready':'Ready','small',f.id):'')
   return line(f.host+' vs '+f.guest,when(f.starts)+' · '+f.stage+' · '+(f.winner?(f.winner===f.home?f.host:f.guest)+' won':f.status),actions?'<div class="actions">'+actions+'</div>':'')
 }).join('')||'<p>No fixtures booked.</p>'}
 ${tag('Club standings')}
 ${d.standings.map((c,i)=>line((i+1)+'  '+c.name,c.wins+' W · '+c.losses+' L',crest(+c.crest))).join('')||'<p>No registered clubs yet.</p>'}
 </div>`
}
export function clubs({net,menu,toast,profile}){
 if(!net.user){toast('Link your account first');return}
 menu('Clubs & Ranked','<section id="clubBoard" class="stack"><p>Loading standings…</p></section>')
 const panel=document.getElementById('clubBoard')
 let tab='Ranked',n=1,data,prev=''
 const send=(action,payload)=>{if(!net.club(action,payload))toast('Waiting for connection')}
 function paint(force=false){
   if(!data||!net.user||!panel.isConnected)return
   const next=JSON.stringify(data)
   if(!force&&(prev===next||panel.querySelector('input:focus,select:focus')))return
   prev=next
   const inputs=[...panel.querySelectorAll('input,select')].map(e=>[e.id,e.value])
   panel.innerHTML='<div class="row">'+['Ranked','Club','Fixtures'].map(t=>btn('tab',t,t===tab?'team':'secondary',t)).join('')+'</div>'+
     (tab==='Ranked'?ladder(data,n):tab==='Club'?roster(data,net.user,profile()):schedule(data,net.user))
   panel.querySelector('.team')?.setAttribute('aria-pressed','true')
   for(const [id,value] of inputs)if(panel.querySelector('#'+id))panel.querySelector('#'+id).value=value
 }
 panel.onclick=async event=>{
   const button=event.target.closest('[data-club]')
   if(!button||!data||!net.user)return
   const {club:action,id}=button.dataset,read=id=>document.getElementById(id)?.value
   if(action==='tab'){tab=id;paint(true);return}
   if(action==='size'){n=+id;paint(true);return}
   if(action==='practice'){net.invite(id,'coop',2,+data.my.crest);return}
   if(action==='copy'){try{await navigator.clipboard.writeText(data.code.code);toast('Invite copied')}catch{toast(data.code.code)}return}
   if(action==='leave'&&!confirm('Leave '+data.my.name+'?'))return
   if(action==='transfer'&&!confirm('Make @'+data.members.find(p=>p.id===id).handle+' captain?'))return
   if(action==='offer')send(action,{id:read('rival'),starts:+new Date(read('tipoff'))})
   else if(action==='create')send(action,{name:read('clubName')})
   else if(action==='join')send(action,{code:read('clubInvite')})
   else send(action,{n,id})
 }
 net.onBoard=value=>{data=value;paint()}
 const observer=new MutationObserver(()=>{
   if(panel.isConnected)return
   observer.disconnect();net.onBoard=null;net.club('close')
 })
 observer.observe(document.getElementById('menu'),{childList:true,subtree:true})
 send('open')
}
