// Dot Hoops private friend rooms. This module replaces net.js only for the guest-room edition.
// The room token lives in this closure. Game history receives only public match data.
const host=String(globalThis.DOT_LIVE||'').replace(/\/+$/,'')
const endpoint=host.replace(/^http/,'ws')+'/play'
const valid=code=>typeof code==='string'&&/^[A-Z2-9]{6}$/.test(code)
const normal=value=>String(value||'').trim().toUpperCase().replace(/[\s-]/g,'')
const emit=(name,value)=>net.on?.(name,value)
const profileFields=['name','number','team','position','height','hand','weight','reach','style','skin','hair','hairColor','face','frame','shape','sleeve','shoes']
function publicProfile(profile){
 return Object.fromEntries(profileFields.filter(k=>typeof profile[k]==='string'||Number.isFinite(profile[k])).map(k=>[k,profile[k]]))
}
let socket,retrying,heartbeat,session,request,ui,attempt=0,lastRx=0,lastPing=0
let seq=0,lastSend=-Infinity,buttons=-1,previous='',loaded=null,announced=false,started=false
let phase='idle',error='',entered=''
function stopSocket(){
 clearTimeout(retrying);clearInterval(heartbeat)
 const old=socket
 socket=null;announced=started=false
 if(old){old.onclose=old.onmessage=old.onopen=old.onerror=null;try{old.close()}catch{}}
}
function send(type,data={}){
 if(socket?.readyState!==1||socket.bufferedAmount>32768)return false
 try{socket.send(JSON.stringify({type,...data}));return true}catch{return false}
}
function clear(){
 stopSocket()
 attempt=0;loaded=session=request=net.match=null
 net.notice='';phase='idle'
}
function failed(message){
 const playing=!!net.match
 clear()
 if(playing)entered=''
 error=String(message||'The room closed. Create a new one or enter another code.').slice(0,160)
 if(playing)emit('friendEnd')
 else draw()
}
function disconnect(){
 if(!request)return
 stopSocket()
 if(!session)return failed('Could not reach the court. Check your connection and try again.')
 if(attempt>=6)return failed('Connection lost. Create a new room to play again.')
 phase='retrying';net.notice='Reconnecting…'
 if(net.match)emit('friendReset')
 else draw()
 retrying=setTimeout(connect,Math.min(3000,300*2**attempt++)+Math.random()*180)
}
function ready(){
 if(announced||!started||!net.match||loaded!==net.match.id)return
 if(!send('ready'))return disconnect()
 announced=true
}
function receive(packet){
 lastRx=performance.now()
 switch(packet?.type){
 case 'room':
   if(!valid(packet.code)||typeof packet.token!=='string'||!packet.token||![0,1].includes(packet.seat))return failed('Could not confirm your room.')
   if(session&&(session.code!==packet.code||session.seat!==packet.seat))return failed('Could not restore your seat.')
   session={code:packet.code,token:packet.token,seat:packet.seat}
   seq=0;buttons=-1;previous='';lastSend=-Infinity
   phase=net.match?'loading':'waiting';net.notice=''
   if(!net.match){attempt=0;draw()}
   break
 case 'start':{
   const data=packet.data
   if(!session||!data||data.id==null||data.seat!==session.seat||data.n!==1||!Array.isArray(data.players)||data.players.length!==2)return failed('Could not confirm both players.')
   if(net.match&&data.id!==net.match.id)return failed('This match has closed.')
   const resume=!!net.match
   started=true;phase='loading';net.notice='Waiting for both players…'
   net.match=data
   if(!resume)emit('start',data)
   ready()
   break
 }
 case 'state':{
   const state=packet.data
   if(!announced||!state||state.id!==net.match?.id||!Number.isFinite(state.tick))return
   if(phase!=='playing'){phase='playing';net.notice='';attempt=0}
   if(state.over){clear();error=entered=''}
   emit('state',state)
   break
 }
 case 'status':
   if(packet.message==='Connected'){
     net.notice=''
     break
   }
   net.notice=String(packet.message||'').slice(0,110)
   if(!net.match)draw()
   else if(net.notice.startsWith('Opponent disconnected')){
     phase='opponent'
     emit('friendReset')
   }else emit('status',net.notice)
   break
 case 'error':
 case 'end':
   failed(packet.message)
   break
 }
}
function connect(){
 stopSocket()
 if(!request)return
 let ws
 try{ws=socket=new WebSocket(endpoint)}catch{return disconnect()}
 lastRx=lastPing=performance.now()
 ws.onopen=()=>{
   if(ws!==socket)return
   const ok=session?send('resume',{code:session.code,token:session.token}):send(request.type,{profile:request.profile,...(request.code?{code:request.code}:{})})
   if(!ok)disconnect()
 }
 ws.onclose=()=>{if(ws===socket)disconnect()}
 ws.onerror=()=>{} // The following close event handles transport loss exactly once.
 ws.onmessage=e=>{
   if(ws!==socket)return
   let data
   try{data=JSON.parse(e.data)}catch{return failed('The court sent an unreadable update.')}
   receive(data)
 }
 heartbeat=setInterval(()=>{
   const now=performance.now()
   if(now-lastRx>(phase==='connecting'||phase==='retrying'?9000:17000)||ws.bufferedAmount>32768)return disconnect()
   if(now-lastPing>=8000&&ws.readyState===1){lastPing=now;send('ping')}
 },1000)
}
function begin(code){
 if(request)return
 if(!host||navigator.onLine===false)return failed('You’re offline. Reconnect to play with a friend.')
 entered=code||'';error=''
 request={type:code?'join':'create',code,profile:publicProfile(ui.profile)}
 phase='connecting';draw();connect()
}
async function copyInvite(link){
 if(!session)return
 const code=session.code
 const invite=new URL('./',location.href)
 invite.hash='join='+code
 try{
   await navigator.clipboard.writeText(link?invite.href:code)
   ui.toast(link?'Invite link copied':'Room code copied')
 }catch{
   const field=document.getElementById('manualInvite')
   if(!field)return
   field.hidden=false;field.value=link?invite.href:code;field.focus();field.select()
   ui.toast('Select and copy the highlighted text')
 }
}
function draw(){
 if(!ui||net.match)return
 const {profile,page,esc,icon,crest,teams}=ui
 const team=teams[profile.team]
 const heading='<div class="bar friend-player">'+crest(profile.team)+'<div><strong>'+esc(profile.name)+'</strong><small>'+esc(team[0])+' · #'+esc(profile.number)+'</small></div></div>'
 let html=''
 if(phase==='waiting'&&session?.seat===0){
   html='<div class="callout friend-ticket"><div class="tag">Private room code</div>'+
    '<output id="friendCode" aria-label="Room code">'+session.code+'</output>'+
    '<div class="row"><button type="button" class="secondary" id="copyCode">Copy code</button><button type="button" class="secondary" id="copyLink">Copy invite link</button></div>'+
    '<input hidden readonly id="manualInvite" aria-label="Invite text"></div>'+
    '<p role="status" class="friend-status">'+esc(net.notice||'Waiting for your friend…')+'</p>'+
    '<small>Send the link or code to one friend. Keep this page open. The game starts when you’re both ready. Unused rooms expire after 10 minutes.</small>'
 }else if(phase!=='idle'){
   const status=phase==='retrying'?'Reconnecting…':phase==='waiting'?'Opening the court…':request?.code?'Joining room…':'Creating room…'
   html=heading+'<p class="friend-status" role="status">'+esc(status)+'</p>'
 }else{
   html=heading+'<p>Half court · First to 21 · Win by two<br><small>Two- and three-point baskets. Hard cap at 25.</small></p>'+
    (error?'<div class="callout friend-error" role="alert">'+esc(error)+'</div>':'')+
    '<button type="button" id="friendCreate" class="primary">Create 1v1 '+icon('right')+'</button>'+
    '<form id="friendJoin"><label for="code">Join with code</label><div class="row">'+
    '<input id="code" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="12" placeholder="6 letters or digits" value="'+esc(entered)+'" required>'+
    '<button class="secondary" type="submit">Join 1v1 '+icon('next')+'</button></div>'+
    '<small role="alert" id="codeError"></small></form>'+
    '<small>Create a private room and send your friend the code, or enter theirs. Your player name and appearance are shared for this game.</small>'
 }
 if(phase!=='idle')html+='<button type="button" class="quiet" id="friendCancel">'+(session?'Leave room':'Cancel')+'</button>'
 page('online','Online','<div id="friends" class="stack">'+html+'</div>','scroll')
 const root=document.getElementById('friends')
 const bind=(id,fn)=>{const b=root.querySelector('#'+id);if(b)b.onclick=fn}
 bind('friendCreate',()=>begin())
 bind('copyCode',()=>copyInvite(false))
 bind('copyLink',()=>copyInvite(true))
 bind('friendCancel',()=>{net.leave();draw()})
 const form=root.querySelector('#friendJoin')
 if(!form)return
 const code=root.querySelector('#code'),err=root.querySelector('#codeError')
 code.oninput=()=>{code.value=normal(code.value);err.textContent='';code.removeAttribute('aria-invalid')}
 form.onsubmit=e=>{
   e.preventDefault()
   entered=normal(code.value)
   if(!valid(entered)){
     err.textContent='Use six letters A–Z or numbers 2–9.'
     code.setAttribute('aria-invalid','true');code.focus();return
   }
   begin(entered)
 }
}
export const net={
 friends:true,enabled:false,user:null,adminUrl:host?host+'/admin':'',match:null,on:null,notice:'',inviteCode:'',
 get connected(){return phase==='playing'&&announced},
 lobby:{players:[],invites:[],party:[],inbox:[],guideUntil:0},
 async init(){
   const value=normal(new URLSearchParams(location.hash.slice(1)).get('join'))
   if(valid(value)){
     net.inviteCode=value
     history.replaceState(null,'',location.pathname+location.search)
   }
 },
 open(context){
   ui=context
   if(net.inviteCode){entered=net.inviteCode;net.inviteCode=''}
   draw()
 },
 loaded(id){if(net.match?.id===id){loaded=id;ready()}},
 input(x,z,bits,target=-1){
   if(!announced||phase!=='playing')return
   const length=Math.hypot(x,z)
   if(length>1){x/=length;z/=length}
   const now=performance.now(),key=[x,z,bits,target].join(',')
   if(bits===buttons&&now-lastSend<(previous===key?200:1000/30))return
   if(send('input',{seq:seq+1,x,z,bits,target})){seq++;previous=key;buttons=bits;lastSend=now}
   else disconnect()
 },
 cancel(){if(announced)send('cancel');previous='';buttons=-1},
 leave(){if(request)send('leave');clear();error=entered=''},
 retry(){if(!session)return;attempt=0;disconnect()}
}
document.addEventListener('visibilitychange',()=>{
 if(!session||document.hidden)return
 if(performance.now()-lastRx>6000)net.retry()
 else send('ping')
})
addEventListener('online',()=>{if(phase==='retrying')net.retry()})
