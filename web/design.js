export const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const teams=[
 ['Harbour Lights','HBR','#087c7b','#fff1cd','#4de4cb','Quick passes','North Pier','M8 27L21 24 24 8 27 24 40 27 30 29 31 34 24 32 17 34 18 29ZM9 36Q15 33 20 36T30 36T39 36'],
 ['Forge Athletic','FOR','#b84222','#171b22','#ffaa60','Attack the paint','The Foundry','M10 12H40L34 19H21L19 23H32L26 30H17L14 39H7L14 18Z'],
 ['Summit Peaks','SUM','#4847ab','#f9f2ff','#c8bcff','Crash the boards','Highline','M5 33L19 10 26 22 31 15 43 33H34L29 26 25 32 19 22 12 33Z'],
 ['Metro Pulse','MET','#202335','#ebfe46','#ebfe46','Fast breaks','Central Station','M4 25H15L20 10 26 32 30 20 34 25H44V29H32L31 27 26 40 20 22 18 29H4Z'],
 ['Dune Foxes','DUN','#edaf40','#241d2c','#ffd789','Zone defence','Sandstone','M8 9L21 17H27L40 9 35 28 24 39 13 28ZM14 20L23 27 18 27ZM34 20L25 27 30 27Z'],
 ['Grove Oaks','GRV','#124c34','#f3e3aa','#c7f279','Pick and roll','Evergreen','M24 6L38 23H33L42 33H27V40H21V33H6L15 23H10Z'],
 ['Nova Comets','NOV','#891251','#ffecf0','#ff88af','Shoot early','The Orbit','M8 23L34 6 28 16 42 13 29 25 32 16 23 25 24 36 17 30 7 37 10 27Z'],
 ['Tidal Club','TID','#1955be','#e9f5ff','#9adbff','Help defence','Breakwater','M6 34Q9 6 32 12L42 20Q25 13 23 24Q24 31 41 27L32 36Z']
]
export function crest(i){
 const [name,,color,,accent,,,path]=teams[i]
 return `<svg viewBox="0 0 48 50" class="crest" aria-hidden="true"><path d="M2 4L24 1L46 4V23Q46 39 24 49Q2 39 2 23Z" fill="${color}" stroke="${accent}" stroke-width="2"/><path d="${path}" fill="${i===4?'#241d2c':accent}" fill-rule="evenodd"/></svg>`
}
export const names=['R. Ellis','A. Park','K. Flores','N. Hayes','J. Stone','M. Hart','I. Yusuf','P. Costa','T. Woods','V. Allen','D. Martin','B. West','O. Lee','S. Kim','H. Fox','Z. Diallo','A. Chen','L. Bell','T. Green','J. Scott','D. Moss','Y. Brooks','G. Cross','S. Day','M. Reid','K. Burns','R. King','F. Blake','C. Young','R. Ali','K. Deen','E. Tanner','N. Reed','V. Quinn','D. Reeves','A. James','J. Rossi','M. Ross','P. Yu','F. Nash','L. Taylor','R. Long','S. Mood','L. Meyer','A. Singh','N. Gray','B. Ortega','R. Costa','M. Bean','N. Vale','S. Shaw','A. Lowe','T. Li','C. Ray','I. Lopez','B. Hall','S. Dunn','D. Rivera','N. Ruiz','J. Chan','R. Park','E. Mills','K. Cox','D. Young']
export const skin=['#713c28','#a55a39','#cd8758','#e6aa78','#f7c69e','#492822']
export const positions=['PG','SG','SF','PF','C']
export function roster(team,slot){
 const i=team*8+slot
 return {team,name:names[i],number:(11+slot*7+team*3)%100,height:[1.82,1.9,1.96,2.02,2.1,1.84,1.94,2.04][slot]+(i%5-2)*.012,hand:i%4?1:-1,skin:(i*7)%6,hair:i%3,position:positions[slot%5],rating:72+(i*23)%21,shape:i%3}
}
const paths={
 right:'M4 12H20M13 5L20 12 13 19',left:'M20 12H4M11 5L4 12 11 19',next:'M9 5L16 12 9 19',prev:'M15 5L8 12 15 19',down:'M5 9L12 16 19 9',close:'M5 5L19 19M19 5L5 19',check:'M3 12L9 18 21 5',
 user:'M4 21V19Q4 14 12 14T20 19V21M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7Z',online:'M2 8Q12 -1 22 8M5 12Q12 5 19 12M8 16Q12 12 16 16M12 20V19',
 settings:'M3 6H9M13 6H21M9 3V9M3 12H14M18 12H21M15 9V15M3 18H6M10 18H21M7 15V21',
 clock:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM12 6V12L16 15',
 teams:'M4 3L9 2Q12 9 15 2L20 3V8L22 11 19 21H5L2 11 4 8ZM9 12H15L11 18',
 play:'M6 3L21 12 6 21Z',pause:'M8 5V19M16 5V19',rotate:'M4 13L1 9M4 13L8 10M4 13Q2 6 12 6Q22 6 22 12T10 18',sound:'M2 9H6L12 4V20L6 15H2ZM16 9Q19 12 16 15M19 5Q25 12 19 19',mute:'M2 9H6L12 4V20L6 15H2ZM16 9L22 15M22 9L16 15',
 target:'M22 12H18M6 12H2M12 2V6M12 18V22M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12ZM13 12H11',
 cup:'M6 3H18V9Q18 16 12 16T6 9ZM6 5H2Q2 12 7 12M18 5H22Q22 12 17 12M12 16V21M8 21H16',
 court:'M2 5H22V19H2ZM12 5V19M2 9H6V15H2M22 9H18V15H22M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12Z',
 trophy:'M12 2L15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z',
 lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',
 back:'M4 11L10 5M4 11L10 17M4 11H15Q21 11 21 17V20'
}
export const icon=key=>`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="${key==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${key==='pause'?4:2}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]||paths.right}"/></svg>`
export const clock=t=>t<10?Math.max(0,t).toFixed(1):Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
export const pad=n=>String(n).padStart(2,'0')
export function kit(team,away=false){const [,,a,b,c]=teams[team]; return away?[b,a,a]:[a,b,c]}
export const labels=['Shoot','Pass','Sprint','Guard','Steal','Switch','Block','Rebound','Screen','Skill','Call','Box out']
const figure='<circle cx="24" cy="10" r="5"/>'
export function actionIcon(name){
 const p=labels.indexOf(name), shapes=[
 '<path d="M7 29H42M12 31L16 44H33L37 31M18 32L24 43 30 32" fill="none" stroke="#fff6e4" stroke-width="3.5"/><circle fill="#ff723d" cx="27" cy="14" r="10"/><path d="M20 8Q29 14 21 21M18 15L35 11" fill="none"/>',
 '<circle cx="15" cy="32" r="9" fill="#ff723d"/><path d="M22 20L31 11 26 6H43V23L37 17 26 27ZM27 29L40 25 29 34Z"/>',
 '<path d="M10 22L19 11 26 17Q24 25 40 29L43 36H25L6 26ZM5 30L23 39H41V42H22L3 33Z"/><path d="M7 17L14 7H2ZM17 22L22 17 26 21 20 25Z" fill="#ff723d"/>',
 figure+'<path d="M18 17H30L39 10 43 14 32 25 30 29 39 33 42 43H35L33 37 24 34 15 37 13 43H6L9 33 18 29 16 25 5 14 9 10Z"/><path d="M19 25H29V29H19Z" fill="#ff723d"/>',
 '<path d="M7 43L11 32 6 18Q6 14 10 16L16 23 19 8Q21 3 24 9L23 20 29 6Q33 4 33 9L29 21 37 12Q42 10 41 15L33 25 41 21Q45 21 42 26L26 37 23 43Z"/><path d="M10 33L26 38 23 43 8 38Z" fill="#ff723d"/>',
 '<path d="M6 23Q8 7 29 9V4L42 13 29 23V17Q17 14 13 24Z"/><path d="M42 25Q40 41 19 39V44L6 35 19 25V31Q31 34 35 24Z" fill="#ff723d"/>',
 '<path d="M13 42V30L7 11 11 9 18 23H28L32 4 37 5 34 29 30 42Z"/><circle cx="22" cy="15" r="6" fill="#ff723d"/>',
 '<path d="M8 17L4 12 16 5 21 18 15 16 14 28 25 38 32 32 37 36 25 46 7 31Z"/><circle cx="34" cy="17" r="10" fill="#ff723d"/>',
 figure+'<path d="M14 17H34V32L39 43H31L25 33H23L17 43H9L14 32Z"/><path d="M14 19L34 25V30L14 24Z" fill="#ff723d"/>',
 '<path d="M6 13L25 24 6 35 12 24Z"/><path d="M23 9L44 24 23 39 29 24Z" fill="#ff723d"/>',
 '<path d="M8 22L18 15 25 22 35 8 40 12 26 35 21 42H13Z"/><circle cx="13" cy="11" r="6" fill="#ff723d"/>',
 figure+'<path d="M3 27L15 17H33L45 27 40 31 31 26 35 42H27L24 33 21 42H13L17 26 8 31Z"/><path d="M17 21H31V26H17Z" fill="#ff723d"/>'
 ]
 return `<span class="actionpic" style="--index:${p}"><svg viewBox="0 0 48 48" fill="#fff6e4" stroke="#131920" stroke-width="1.7" stroke-linejoin="round">${shapes[p]}</svg></span>`
}
