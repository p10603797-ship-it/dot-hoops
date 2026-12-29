import {teams,roster,icon,crest,esc} from './design.js'

// Device-only campaigns. All scores, including offscreen fixtures, come from
// the same Wasm match engine as play. A fixture ID gates each save transition.
const ids=teams.map((_,i)=>i)
const club=i=>teams[i][0], abbr=i=>teams[i][1]
const limit=(n,a,b)=>Math.max(a,Math.min(b,n))
const rotate=(a,by)=>[...a.slice(by),...a.slice(0,by)]
const numbered=(length,fn)=>Array.from({length},(_,i)=>fn(i))
const note=html=>'<div class="callout">'+html+'</div>'
const eyebrow=s=>'<div class="eyebrow">'+s+'</div>'
const stack=(...parts)=>'<div class="stack">'+parts.filter(Boolean).join('')+'</div>'
const stats=(...values)=>'<div class="row">'+values.map(([v,l])=>'<div class="stat"><b>'+v+'</b><small>'+l+'</small></div>').join('')+'</div>'
const button=(id,html,cls='secondary',enabled=true)=>'<button class="'+cls+'" data-season="'+id+'"'+(enabled?'':' disabled')+'>'+html+'</button>'
const primary=(id,label)=>button(id,label+icon('right'),'primary')
const line=(main,sub='')=>'<span><strong>'+main+'</strong>'+(sub?'<small>'+sub+'</small>':'')+'</span>'
const tile=(id,art,name,sub)=>button(id,art+line(name,sub)+icon('right'),'list')
const clubTile=(id,i,name,sub)=>tile(id,crest(i),name||club(i),sub||teams[i][5])
const fixture=(team,away,headline,details)=>note(eyebrow(headline)+'<div class="bar">'+crest(team)+'<h3>'+abbr(team)+' <small>vs</small> '+abbr(away)+'</h3>'+crest(away)+'</div><p style="margin-top:10px">'+details+'</p>')
const emptyStandings=()=>ids.map(id=>({id,w:0,l:0,diff:0}))
const board=rows=>[...rows].sort((a,b)=>b.w-a.w||b.diff-a.diff||a.id-b.id)
const rest=(team,offset=0)=>rotate(ids.filter(i=>i!==team),offset%7)
const dayKey=()=>Math.floor(Date.now()/86400000)
function record(rows,a,b,[x,y]){
 const r=rows[a],s=rows[b]
 if(x>y){r.w++;s.l++}else{r.l++;s.w++}
 r.diff+=x-y;s.diff+=y-x
}
function standings(rows,selected){
 return note('<table style="width:100%;text-align:right;border-spacing:0 6px;font-variant-numeric:tabular-nums"><thead><tr><th style="text-align:left">Club</th><th>W</th><th>L</th><th>+/−</th></tr></thead><tbody>'+
 board(rows).map((r,i)=>'<tr style="color:'+(r.id===selected?'var(--orange)':'inherit')+'"><td style="text-align:left">'+(i+1)+' · '+abbr(r.id)+'</td><td>'+r.w+'</td><td>'+r.l+'</td><td>'+(r.diff>0?'+':'')+r.diff+'</td></tr>').join('')+'</tbody></table><small>Ties break on point difference, then initial seed.</small>')
}
function schedule(pool){
 let wheel=[...pool]
 return numbered(pool.length-1,()=>{
   const pairs=numbered(pool.length/2,i=>[wheel[i],wheel[wheel.length-1-i]])
   wheel=[wheel[0],wheel.at(-1),...wheel.slice(1,-1)]
   return pairs
 })
}
function uniqueRoster(team,size=8){return numbered(size,i=>roster(team,i))}
const formats=[
 ['Knockout','Eight clubs. Three wins take the trophy.'],
 ['Round robin','Face every team in a four-club group.'],
 ['Best of three','Two wins decide the series.'],
 ['Street captains','Three outdoor 3v3 games against stronger captains.'],
 ['Twelve seconds','Daily 1v1 · one short period with overtime on ties.']
]
const decades=[
 ['1978','Pier blacktop','2v2 outside · ones and twos · first to 11'],
 ['1988','Three-man weave','3v3 inside · twos and threes · first to 15'],
 ['1998','Full-court press','5v5 · two 30-second halves']
]
const campaignTitles={Career:'Career',League:'League Office',Eras:'Eras',Cup:'Cup Nights',Squad:'Squad Builder'}

export function seasons(api){
 const profile=()=>api.profile()
 const data=()=>profile().seasons??={seq:0,slot:0,league:[null,null],cups:[],years:[]}
 const selected=()=>ids.includes(profile().team)?profile().team:0
 const nextId=()=>++data().seq
 const save=()=>api.save()
 let mode='Career'
 function page(body,handle,title=campaignTitles[mode],preview){
    const d=data()
    if(!preview){
       if(mode==='Career'&&d.career)preview={...profile(),team:d.career.team}
       if(mode==='League'||mode==='Eras'){
          const l=getLeague(mode)
          if(l)preview=l.squads[l.team][0]
       }
       if(mode==='Squad'&&d.squad)preview={...equipped(d.squad,d.squad.lineup[0]),team:d.squad.team}
    }
    api.menu(title,stack(body),preview)
    const panel=document.querySelector('#season')
    panel.onclick=e=>{
      const b=e.target.closest('[data-season]')
      if(b&&!b.disabled&&panel.contains(b))handle(b.dataset.season)
    }
 }
 function choose(text,select){
    page(eyebrow(text)+ids.map(i=>clubTile(i,i)).join(''),id=>select(+id))
 }
 function game(name,state,opts){
    return {mode:name,n:3,team:state.team,full:false,target:0,seconds:60,quarters:1,difficulty:1,
        ...opts,meta:{campaign:name,id:state.id,step:state.step}}
 }
 function simulate(opts){
    const {score,players,over}=api.sim({...opts,watch:true})
    if(!Array.isArray(score)||over===false||score[0]===score[1])throw Error('Fixture did not finish')
    return {score,players,options:opts,won:score[0]>score[1]}
 }
 function start(id,opts){
    if(id==='simulate'){
      const summary=finish(simulate(opts),true)
      show(opts.mode)
      if(summary)api.toast(summary)
    }else api.play({...opts,watch:id==='watch'})
 }
 const choices=(label='Play fixture')=>primary('play',label)+'<div class="row">'+button('watch','Watch')+button('simulate','Simulate')+'</div>'

 // Career season. Trust changes role, minutes and eligibility for new offers.
 function newCareer(team,previous){
    const season=(previous?.season||0)+1
    data().career={id:nextId(),step:0,team,season,trust:previous?45:20,won:0,
       record:previous?.record||[],status:previous?'season':'tryout',focus:'',goals:0,
       rival:rest(team,season-1)[0],message:previous?'A new one-season deal. Make the starting five.':''}
    save();career()
 }
 function career(){
    const c=data().career
    if(!c)return choose('Pick a club for your open tryout',i=>newCareer(i))
    const audition=c.status==='tryout'
    const role=audition?'Trialist':c.trust>=70?'Starter':c.trust>=43?'Rotation':'Reserve'
    const heading=eyebrow(club(c.team)+' · Year '+c.season)+stats([role,'Role'],[c.trust,'Coach trust'],[c.won,'Wins'])
    if(c.status==='offers'){
       const offers=[c.team,...rest(c.team,c.season).slice(0,c.trust>=70?3:c.trust>=45?2:1)]
       return page(heading+note('<h3>'+esc(c.message)+'</h3><p>Choose a one-season contract. Your career record carries over.</p>')+
         offers.map(i=>clubTile('offer'+i,i,club(i),i===c.team?'Renew deal':'New offer')).join('')+
         button('record','Career record'),id=>id==='record'?history():newCareer(+id.slice(5),c))
    }
    const opp=audition?c.rival:rest(c.team,c.season-1)[[1,2,3,0,4,5][c.step]]
    const stage=audition?'Open tryout':c.step===3?'Rivalry night':c.step===4?'Semifinal':c.step===5?'Final':'League game '+(c.step+1)+' of 4'
    const seconds=audition?45:c.trust>=70?90:c.trust>=43?75:60
    const goal=audition?'Score two points or earn an assist or rebound to sign.':
      c.focus==='score'?'Score at least four points.':c.focus==='pass'?'Record an assist.':
      c.focus==='defend'?'Earn a block, steal or rebound.':'Pick a focus to set your coach’s target.'
    const objectives='<div class="row">'+button('score','Scoring')+button('pass','Passing')+button('defend','Defence')+'</div>'
    page(heading+fixture(c.team,opp,stage+' · '+seconds+' s',goal)+
      (c.message?'<p>'+esc(c.message)+'</p>':'')+
      (!audition&&!c.focus?objectives:primary('play',audition?'Start tryout':'Play '+stage))+
      (c.focus&&c.trained!==c.step?button('train','Practice target · 30 s · +4 trust'):'')+
      (audition?'':note('<p>Win two of four league games to qualify. Beating '+club(c.rival)+' builds extra trust. More trust earns longer shifts.</p>'))+
      button('record','Career record'),id=>{
       if(id==='record')return history()
       if(id==='train'){
          const opts=game('Career',c,{opponent:opp,seconds:30,n:2,lock:true,difficulty:0})
          opts.meta.training=c.focus
          return api.play(opts)
       }
       if(id!=='play'){c.focus=id;save();career();return}
       api.play(game('Career',c,{opponent:opp,seconds,n:3,lock:true,
          roster:[null,roster(c.team,1),roster(c.team,4)]}))
    })
    function history(){
      page(button('back','Back to career')+(c.record.length?[...c.record].reverse().map(y=>note(eyebrow('Year '+y.year+' · '+club(y.team))+
       '<h3>'+esc(y.award)+'</h3><p>'+y.won+' wins · '+y.goals+' targets met</p>')).join(''):'<p>Finish a season to record your first award.</p>'),career,'Career record')
    }
 }
 function careerResult(c,r){
    const p=r.players[0],w=r.score[0]>r.score[1]
    if(c.status==='tryout'){
       if(p.points>=2||p.assists||p.rebounds){
         c.status='season';c.trust=45;c.id=nextId();c.message='Contract signed. You earned a rotation spot.'
       }else{c.id=nextId();c.message='Try again. Find an open teammate or crash the glass.'}
       return c.message
    }
    const met=c.focus==='score'?p.points>=4:c.focus==='pass'?p.assists>0:(p.blocks+p.rebounds+p.steals)>0
    if(r.options.meta.training){
       c.trained=c.step
       c.id=nextId()
       if(met)c.trust=Math.min(100,c.trust+4)
       c.message=met?'Practice target met · +4 trust':'Practice complete · Aim for the target in the game.'
       return c.message
    }
    c.trust=limit(c.trust+(met?10:-4)+(w?6:-2)+(w&&c.step===3?6:0),0,100)
    c.goals+=+met;c.won+=+w;c.step++;c.focus=''
    c.message=(met?'Coach’s target met':'Target missed')+' · Trust '+c.trust
    if((c.step===4&&c.won<2)||(c.step===5&&!w)||c.step===6){
      const award=c.step===6&&w?'Champions':c.step===6?'Finalists':c.step===5?'Semifinalists':'Season complete'
      c.message=award+(c.goals>=4?' · Coach’s choice':'')
      c.record.push({year:c.season,team:c.team,award:c.message,won:c.won,goals:c.goals})
      c.status='offers'
    }
    return c.message
 }

 // League and Eras share a scheduler. Every fixture is reversible until
 // the full matchday, including AI fixtures, has been successfully simulated.
 const getLeague=name=>name==='Eras'?data().eras:data().league[data().slot]
 function setLeague(name,value){if(name==='Eras')data().eras=value;else data().league[data().slot]=value}
 function leagueStart(team,era=-1,old=null){
    const l={id:nextId(),step:0,team,era,year:(old?.year||0)+1,coach:old?.coach??team,
      rows:emptyStandings(),squads:old?.squads||ids.map(i=>uniqueRoster(i)),
      schedule:schedule(rotate(ids,(old?.year||0)%8)),history:old?.history||[],retired:old?.retired||[],
      budget:18,stage:'league',games:[],scouted:[],signed:[],message:''}
    setLeague(mode,l);save();league()
 }
 function leagueSlots(){
   page(eyebrow('Local saves')+data().league.map((l,i)=>l?
      clubTile(i,l.team,'Save '+(i+1)+' · '+abbr(l.team),'Season '+l.year+' · '+l.games.length+' games'):
      tile(i,icon('court'),'New league','Save '+(i+1))).join(''),id=>{
        data().slot=+id;save()
        if(getLeague('League'))league()
        else choose('Choose the club you manage',i=>leagueStart(i))
      })
 }
 function leagueOptions(l,a,b){
   const rules=[{n:2,full:false,target:11,seconds:0,oneTwo:true,outdoor:true},
      {n:3,full:false,target:15,seconds:0},{n:5,full:true,quarters:2,seconds:30}][l.era]||{n:5,full:true,seconds:60}
   return game(l.era<0?'League':'Eras',l,{...rules,team:a,opponent:b,club:a===l.team?l.coach:a,
      roster:l.squads[a].slice(0,rules.n),opponentRoster:l.squads[b].slice(0,rules.n)})
 }
 function league(){
    const l=getLeague(mode)
    if(!l){
       if(mode==='League')return leagueSlots()
       return page(eyebrow('Choose a starting decade')+decades.map(([yr,title,sub],i)=>
         tile(i,icon('clock'),yr+' · '+title,sub)).join(''),id=>choose('Choose a club',i=>leagueStart(i,+id)))
    }
    const stage=l.stage==='league'?'Week '+(l.step+1)+' of 7':l.stage==='semi'?'Semifinal':l.stage==='final'?'Final':'Offseason'
    const header=eyebrow((l.era<0?'Season '+l.year:decades[l.era][0]+' · Year '+l.year)+' · '+club(l.team))
    const own=l.rows[l.team],info=stats([own.w+'–'+own.l,'Record'],[board(l.rows).findIndex(x=>x.id===l.team)+1,'Seed'],[l.budget,'Budget'])
    const pair=l.schedule[l.step]?.find(p=>p.includes(l.team))
    const opp=pair?.find(i=>i!==l.team)
    const end=l.stage==='off'
    const style=l.era<0?'Full court · 5v5 · 60 seconds':decades[l.era][2]
    const buttons='<div class="grid">'+button('lineup','Rotation')+button('office','Front office')+
       button('table','Standings')+button('schedule','Results')+'</div>'
    page(header+info+(end?
      note('<h3>'+club(l.champion)+' won the title</h3><p>Scout the draft, sign one prospect or keep your roster.</p>')+
      primary('next',l.era>=0&&l.era<2?'Advance to '+decades[l.era+1][0]:'Next season'):
      fixture(l.team,opp,stage,style)+choices())+
      (l.message?'<p>'+esc(l.message)+'</p>':'')+buttons+
      (mode==='League'?button('slots','Switch save'):'<small>Retired numbers · '+(l.retired.join(', ')||'None yet')+'</small>'),id=>{
        if(id==='next')return leagueStart(l.team,l.era<0?-1:Math.min(l.era+1,2),l)
        if(id==='slots')return leagueSlots()
        if(id==='lineup')return rotation(l)
        if(id==='office')return office(l)
        if(id==='table')return page(button('back','Back to club')+standings(l.rows,l.team)+
           '<p>The first four clubs qualify for the semifinals.</p>',league,'Standings')
        if(id==='schedule')return page(button('back','Back to club')+
           (l.games.length?[...l.games].reverse().map(x=>note(esc(x))).join(''):'<p>No games played this season.</p>')+
           l.history.map(x=>note(esc(x))).join(''),league,'Season record')
        start(id,leagueOptions(l,l.team,opp))
    })
 }
 function leagueResult(l,r){
    const week=l.schedule[l.step],winners=[]
    const played=week.map(([a,b])=>{
        if(b===l.team)[a,b]=[b,a]
        const score=a===l.team?r.score:simulate(leagueOptions(l,a,b)).score
        winners.push(score[0]>score[1]?a:b)
        return {a,b,score}
    })
    for(const {a,b,score} of played){
       if(l.stage==='league')record(l.rows,a,b,score)
       l.games.push(abbr(a)+'   '+score.join(' – ')+'   '+abbr(b))
    }
    if(played.some(x=>x.a===l.team)){
       const win=r.score[0]>r.score[1]
       l.budget+=win?4:2
       l.message=(win?'Win · +4':'Loss · +2')+' club credits'
    }
    l.step++
    if(l.step===7){
       const top=board(l.rows).slice(0,4).map(x=>x.id)
       l.schedule.push([[top[0],top[3]],[top[1],top[2]]]);l.stage='semi'
    }else if(l.step===8){l.schedule.push([winners]);l.stage='final'}
    else if(l.step===9){
       l.stage='off';l.champion=winners[0]
       l.history.push('Season '+l.year+' · '+club(l.champion)+' · champions')
       if(l.champion===l.team&&!l.retired.includes(l.squads[l.team][0].number))l.retired.push(l.squads[l.team][0].number)
       l.message=club(l.champion)+' · champions'
    }
    if(l.stage!=='off'&&!l.schedule[l.step].some(pair=>pair.includes(l.team)))leagueResult(l,{score:[0,0]})
    return l.message
 }
 function rotation(l,chosen=-1){
    const arr=l.squads[l.team]
    const slots=[2,3,5][l.era]||5
    page(button('back','Back to club')+'<p>'+(chosen<0?'Choose two athletes to swap spots.':'Swap '+esc(arr[chosen].name)+' with…')+'</p>'+
      arr.map((p,i)=>button(i,crest(l.team)+line(esc(p.name)+' · '+p.rating,
        (i<slots?'Starter':'Reserve')+' · '+p.position+' · '+p.height.toFixed(2)+' m'),i===chosen?'list selected':'list')).join(''),id=>{
          if(id==='back')return league()
          if(chosen<0)return rotation(l,+id)
          ;[arr[chosen],arr[+id]]=[arr[+id],arr[chosen]]
          save();rotation(l)
      },'Rotation',chosen<0?arr[0]:arr[chosen])
 }
 function office(l){
    page(button('back','Back to club')+note(eyebrow('Budget · '+l.budget+' credits')+
      '<p>Current scheme · '+teams[l.coach][5]+'</p>')+
      tile('coach',icon('user'),'Hire a coach','Change how the bots play · 6 credits')+
      tile('deal',icon('teams'),'Manage roster','Develop, negotiate or trade')+
      tile('draft',icon('target'),'Scout prospects',l.stage==='off'?'Draft one athlete':'Draft opens after the playoffs'),id=>{
        if(id==='back')return league()
        if(id==='coach')return page(button('back','Front office')+ids.map(i=>
           button(i,crest(i)+line(teams[i][5],i===l.coach?'Current scheme':'Coach '+roster(i,7).name+' · 6 credits'),
             'list',l.budget>=6&&l.coach!==i)).join(''),choice=>{
               if(choice!=='back'){l.coach=+choice;l.budget-=6;save()}
               office(l)
           },'Hire a coach')
        if(id==='draft')return scout(l)
        page(button('back','Front office')+l.squads[l.team].map((p,i)=>clubTile(i,l.team,esc(p.name),
          p.position+' · '+p.rating+' OVR')).join(''),choice=>choice==='back'?office(l):deal(l,+choice),'Roster')
      },'Front office')
 }
 function deal(l,i){
    const p=l.squads[l.team][i],pool=rest(l.team,l.step)
    const offers=pool.map(j=>{
       const slot=l.squads[j].findIndex(q=>q.position===p.position&&q.rating<=p.rating+4&&q.rating>=p.rating-7)
       if(slot===-1)return ''
       const q=l.squads[j][slot],cost=Math.max(0,q.rating-p.rating)*2
       return button('swap-'+j+'-'+slot+'-'+cost,crest(j)+line(esc(q.name)+' · '+q.rating,club(j)+' · '+cost+' credits'),'list',cost<=l.budget)
    })
    page(button('back','Front office')+note(eyebrow('Budget · '+l.budget+' credits')+'<h3>'+esc(p.name)+' · '+p.rating+' OVR</h3><p>Training adds trade value. A signed player earns a one-time loyalty payment for the club and cannot be traded this season.</p>')+
      button('train','Develop +2 · 4 credits','secondary',p.rating<99&&l.budget>=4)+
      button('sign',l.signed.includes(p.name)?'Under contract':'Sign for the season · +3 credits','secondary',!l.signed.includes(p.name))+
      (l.signed.includes(p.name)?'':eyebrow('Trade for')+(offers.join('')||'<p>No matching offers.</p>')),id=>{
         if(id==='back')return office(l)
         if(id==='train'){l.budget-=4;p.rating=Math.min(99,p.rating+2)}
         if(id==='sign'){l.signed.push(p.name);l.budget+=3}
         if(id.startsWith('swap')){
            const [,j,k,cost]=id.split('-').map(Number),q=l.squads[j][k]
            l.squads[l.team][i]={...q,team:l.team}
            l.squads[j][k]={...p,team:j}
            l.budget-=cost
         }
         save();deal(l,i)
      },'Player deals',p)
 }
 function scout(l){
    const pool=numbered(3,i=>{
       const r=roster((i+l.year*2)%8,(l.team+i)%5)
       return {...r,name:['A. Pike','L. Ash','M. Day'][i]+' '+l.year,number:70+(l.year+i)%29,
          team:l.team,rating:76+(l.team*9+l.year*7+i*11)%18}
    })
    page(button('back','Front office')+'<p>Budget · '+l.budget+' credits. Drafting replaces the last reserve.</p>'+
       pool.map((p,i)=>button(i,icon('user')+line(esc(p.name)+' · '+p.position,
         l.scouted.includes(i)?p.rating+' OVR · '+(l.drafted?'Draft complete':l.stage==='off'?'Draft for 7 credits':'Scouted'):'Scout for 2 credits'),
         'list',l.scouted.includes(i)?l.stage==='off'&&!l.drafted&&l.budget>=7:l.budget>=2)).join(''),id=>{
          if(id==='back')return office(l)
          const i=+id
          if(l.scouted.includes(i)){l.drafted=true;l.squads[l.team][7]=pool[i];l.budget-=7}
          else{l.scouted.push(i);l.budget-=2}
          save();scout(l)
       },'Scouting')
 }

 function newCup(type){
    const team=selected(),pool=[team,...rest(team,type===4?dayKey():data().cups.length)]
    data().cup={team,id:nextId(),step:0,type,pool,rows:emptyStandings(),games:[],wins:0,
      gamesByRound:type===1?schedule(pool.slice(0,4)):[numbered(4,i=>[pool[i],pool[7-i]])]}
    save();cup()
 }
 function cup(){
    const c=data().cup
    if(!c)return page(eyebrow('Local competitions')+
       formats.map(([name,desc],i)=>tile(i,icon('cup'),name,desc)).join('')+
       (data().cups.length?note('<h3>Recent finishes</h3>'+data().cups.slice(-5).reverse().map(x=>'<p>'+esc(x)+'</p>').join('')):''),
       id=>newCup(+id))
    const [name]=formats[c.type],round=c.gamesByRound[c.step]
    const opp=c.type===2||c.type===4?c.pool[1]:c.type===3?c.pool[1+c.step]:
      round?.find(pair=>pair.includes(c.team))?.find(i=>i!==c.team)
    const labels=['Quarterfinal','Semifinal','Final']
    const stage=c.type===0?labels[c.step]:c.type===4?'Daily sprint':c.type===2?'Series '+c.wins+' – '+(c.step-c.wins):'Game '+(c.step+1)+' of 3'
    const street=c.type===3
    const played=c.games.length?note(c.games.map(s=>'<p>'+esc(s)+'</p>').join('')):''
    const ladder=c.type===1?standings(c.rows.filter(r=>c.pool.slice(0,4).includes(r.id)),c.team):''
    if(c.done)return page(eyebrow(name)+note('<h3>'+esc(c.done)+'</h3>')+
      primary('again','Choose a competition')+ladder+played,()=>{data().cup=null;save();cup()})
    const upcoming=c.type===0?note(eyebrow('Draw')+round.map(([a,b])=>'<p>'+abbr(a)+' vs '+abbr(b)+'</p>').join('')):''
    page(eyebrow(name)+fixture(c.team,opp,stage,c.type===4?'1v1 · 12 seconds · opponent rotates daily':street?'Outdoor 3v3 · first to 11 · Captain '+roster(opp,0).name:'3v3 · 60 seconds')+
       choices()+upcoming+ladder+played,id=>start(id,game('Cup',c,{opponent:opp,n:c.type===4?1:3,target:street?11:0,
          seconds:street?0:c.type===4?12:60,difficulty:street?c.step:1,outdoor:street})))
 }
 function cupResult(c,r){
    const type=c.type,win=r.score[0]>r.score[1]
    const round=type<=1?c.gamesByRound[c.step]:[[c.team,r.options.opponent]]
    const results=round.map(([a,b])=>{
       if(b===c.team)[a,b]=[b,a]
       const score=a===c.team?r.score:simulate(game('Cup',c,{team:a,opponent:b})).score
       return {a,b,score}
    })
    const winners=[]
    for(const {a,b,score} of results){
       record(c.rows,a,b,score);winners.push(score[0]>score[1]?a:b)
       c.games.push(abbr(a)+'   '+score.join(' – ')+'   '+abbr(b))
    }
    c.wins+=+win;c.step++
    if(type===0&&win&&winners.length>1)c.gamesByRound.push(numbered(winners.length/2,i=>winners.slice(i*2,i*2+2)))
    if(type===4)c.done='Sprint winner · '+club(winners[0])
    else if(type===0||type===3){
       if(!win)c.done='Eliminated in round '+c.step
       else if(c.step===3)c.done='Champions · '+club(c.team)
    }else if(type===1&&c.step===3){
       c.done='Winners · '+club(board(c.rows.filter(r=>c.pool.slice(0,4).includes(r.id)))[0].id)
    }else if(type===2&&(c.wins===2||c.step-c.wins===2)){
       c.done='Series winners · '+club(c.wins===2?c.team:c.pool[1])
    }
    if(c.done)data().cups.push(formats[type][0]+' · '+c.done)
    return c.done||'Round saved · '+c.wins+' wins'
 }

 // Local collection only. A public rotation shows the next card and costs.
 function collection(){
    if(!data().squad){
       const team=selected(),starting=numbered(5,i=>team*8+i)
       data().squad={id:nextId(),step:0,team,lineup:starting,cards:starting.map(id=>({id,copies:1,xp:0,level:0})),credits:0}
       save()
    }
    return data().squad
 }
 const athlete=id=>roster(Math.floor(id/8),id%8)
 function card(s,id){return s.cards.find(c=>c.id===id)}
 function equipped(s,id){
    const a=athlete(id)
    return card(s,id)?.night?{...a,shoes:teams[a.team][4],sleeve:'Both'}:a
 }
 function award(s,id){
    const c=card(s,id)
    if(c)c.copies++
    else s.cards.push({id,copies:1,xp:0,level:0})
    return athlete(id).name+(c?' · duplicate':'')
 }
 function squad(){
    const s=collection(),today=dayKey(),opp=rest(s.team,today)[0],prize=opp*8+(today+s.step)%8
    const won=s.today===today
    page(eyebrow('Local collection')+stats([s.cards.length+'/64','Athletes'],[s.credits,'Credits'],[s.step,'Games'])+
       fixture(s.team,opp,'Daily opponent','Win to earn '+esc(athlete(prize).name)+'. Each game grants 10 credits and 10 XP per starter.'+
         (won?'':' First win today adds 20 credits.'))+
       primary('game','Play 5v5')+'<div class="row">'+button('cards','Collection')+button('market','Exchange')+'</div>'+
       eyebrow('Starting five')+s.lineup.map(id=>cardTile(s,id)).join(''),id=>{
          if(id==='cards')return cards(s)
          if(id==='market')return market(s)
          if(id!=='game')return inspect(s,+id)
          const opts=game('Squad',s,{n:5,full:true,opponent:opp,roster:s.lineup.map(id=>({...equipped(s,id),team:s.team}))})
          opts.meta.prize=prize;opts.meta.day=today
          api.play(opts)
       })
 }
 function cardTile(s,id){
    const c=card(s,id),p=athlete(id)
    return button(id,crest(p.team)+line(esc(p.name)+' · '+p.position,(c.night?'Night · ':'')+'Level '+(c.level+1)+' · '+c.xp+' XP'+
         (c.copies>1?' · ×'+c.copies:'')+(s.lineup.includes(id)?' · Starter':''))+
         '<span class="num right" style="color:'+teams[p.team][4]+'">'+Math.min(99,p.rating+c.level)+'</span>',c.night?'list selected':'list')
 }
 function cards(s){
    page(button('back','Back to lineup')+s.cards.map(c=>cardTile(s,c.id)).join(''),
       id=>id==='back'?squad():inspect(s,+id),'Collection')
 }
 function inspect(s,id){
    const c=card(s,id),p=athlete(id),cost=20+10*c.level
    const starter=s.lineup.includes(id)
    page(button('back','Collection')+cardTile(s,id)+
       note('<p>Level up to improve your collection rating. Card ratings never change player physics.</p>')+
       button('level','Level up · '+cost+' XP','secondary',c.xp>=cost&&p.rating+c.level<99)+
       button('kit',c.level?(c.night?'Equip classic kit':'Equip Night shoes and sleeves'):'Night design · unlock at level 2','secondary',c.level>=1)+
       button('sell','Exchange one duplicate · +15 credits','secondary',c.copies>1)+
       (starter?'':eyebrow('Replace starter')+s.lineup.map(i=>cardTile(s,i)).join('')),action=>{
          if(action==='back')return cards(s)
          if(action==='level'){c.xp-=cost;c.level++}
          else if(action==='kit')c.night=!c.night
          else if(action==='sell'){c.copies--;s.credits+=15}
          else if(!starter){s.lineup[s.lineup.indexOf(+action)]=id;save();return squad()}
          save();inspect(s,id)
       },p.name,equipped(s,id))
 }
 function market(s){
    const offers=numbered(5,i=>(dayKey()*7+i*13)%64)
    page(button('back','Back to lineup')+note('<h3>'+s.credits+' credits</h3><p>Today’s five cards cost 30 credits each. Duplicate trades return 15 credits.</p>')+
       offers.map(id=>{
          const p=athlete(id)
          return button(id,crest(p.team)+line(esc(p.name)+' · '+p.rating,card(s,id)?'Owned · buy duplicate':'Buy for 30'),'list',s.credits>=30)
       }).join(''),action=>{
          if(action==='back')return squad()
          s.credits-=30;const name=award(s,+action)
          save();market(s);api.toast(name)
       },'Exchange')
 }
 function squadResult(s,r){
    const {prize,day}=r.options.meta
    const won=r.score[0]>r.score[1]
    s.step++
    let earned=10
    if(won&&s.today!==day){earned+=20;s.today=day}
    s.credits+=earned
    for(const id of s.lineup)card(s,id).xp+=10
    return '+'+earned+' credits · +10 XP'+(won?' · '+award(s,prize):'')
 }

 function show(name){
    mode=name
    if(name==='Career')career()
    else if(name==='Cup')cup()
    else if(name==='Squad')squad()
    else if(name==='League'||name==='Eras')league()
    else api.home()
 }
 function finish(r,automated=false){
    const {meta,mode:name}=r.options||{}
    if(!meta?.campaign||name!==meta.campaign||!Object.hasOwn(campaignTitles,name))return ''
    const d=data()
    const s=name==='League'||name==='Eras'?getLeague(name):d[name.toLowerCase()]
    if(!s||s.id!==meta.id||s.step!==meta.step||s.done||s.stage==='off'||s.status==='offers')return 'Fixture already recorded'
    const result=name==='Career'?careerResult(s,r):name==='Cup'?cupResult(s,r):
       name==='Squad'?squadResult(s,r):leagueResult(s,r)
    if(!automated&&!r.options.watch&&!meta.training&&name!=='Squad'&&r.score[0]>r.score[1]){
       const earned=award(collection(),r.options.opponent*8+(meta.step%8))
       save();return result+' · Card earned · '+earned
    }
    save();return result
 }
 return {show,finish}
}
