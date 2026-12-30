import {createReversiUI,localReversi,saveLocal,restoreLocal} from './reversi.js'
import {playReversi} from './reversi-rules.js'
import {createWardUI,savedWard} from './ward.js'
import {catalog,games} from './hub.js'
import {createNardyUI} from './backgammon.js'
import {icon} from './icons.js'
import {isHonor,honorSets,pointsFor} from './points.js'
import {tile,tiles,tileName} from './tiles.js'

const $=s=>document.querySelector(s)
const main=$('main'), dialog=$('dialog'), status=$('.status')
const escape=s=>String(s??'').replace(/[<>"'&]/g,k=>'&#'+k.charCodeAt(0)+';')
const button=(action,label,glyph,cls='primary',disabled=false)=>
  '<button class="btn '+cls+'" data-do="'+action+'" '+(disabled?'disabled':'')+'>'+(glyph?icon(glyph):'')+label+'</button>'
const ornament='<div class="ornament" aria-hidden="true"><i></i>'+icon('lotus')+'<i></i></div>'
const winds=['Восток','Юг','Запад','Север'], sign='東南西北'
const kind={chi:'Чоу',pon:'Панг',kan:'Конг',win:'Маджонг',pass:'Пас',add:'Дополнить конг',discard:'Сброс'}
let state=null,ws,selection=-1,notice,activeDialog='',delay=600,pending,locked=false
const reversi=createReversiUI({main,button,modal,escape,ornament})
const ward=createWardUI({main,modal,escape,send,toast})
const nardy=createNardyUI({button,modal,escape})
function route() {
  const params=new URL(location.href).searchParams
  const key=params.get('game')
  return Object.hasOwn(games,key)?key:params.has('room')?'mahjong':''
}
let current=route()
function navigate(game,replace=false) {
  current=game
  history[replace?'replaceState':'pushState'](null,'',game?'/?game='+game:'/')
}
window.addEventListener('popstate',()=>{
  if(state || ticket) return navigate(current,true)
  dialog.close()
  current=route()
  render()
})
let ticket=JSON.parse(sessionStorage.getItem('gardenSeat')||'null')
const invite=new URL(location.href).searchParams.get('room')?.toUpperCase()
if(invite && ticket?.code!==invite) ticket=null
if(!invite && !ticket && current==='reversi') state=restoreLocal()

let audio, sound=localStorage.getItem('moonMute')!=='yes'
function clickSound(high=false){
  if(!sound || !window.AudioContext) return
  try {
    audio ||= new AudioContext()
    if(audio.state==='suspended') audio.resume()
    const t=audio.currentTime
    for(const f of (high?[940,1470,2240]:[530,850,1320])) {
      const o=audio.createOscillator(),a=audio.createGain()
      o.frequency.value=f
      a.gain.setValueAtTime(.032,t)
      a.gain.exponentialRampToValueAtTime(.0001,t+(high?.32:.085))
      o.connect(a).connect(audio.destination)
      o.start(t); o.stop(t+.34)
    }
  } catch {}
}
function tools(){
  for(const [key,glyph,label] of [
    ['sound',sound?'sound':'mute',sound?'Выключить звук':'Включить звук'],
    ['fullscreen',document.fullscreenElement?'reduce':'expand',document.fullscreenElement?'Свернуть':'На весь экран'],
    ['leave','exit','Выйти из комнаты']
  ]) {
    const b=$('[data-do="'+key+'"]')
    b.innerHTML=icon(glyph)
    b.title=label
    b.setAttribute('aria-label',label)
  }
  $('[data-do="fullscreen"]').hidden=!document.fullscreenEnabled
}
$('.quick-join').insertAdjacentHTML('afterbegin',icon('enter'))
$('.home-link').insertAdjacentHTML('afterbegin',icon('grid'))
$('.help').insertAdjacentHTML('afterbegin',icon('book'))
document.addEventListener('fullscreenchange',tools)
tools()
function toast(msg) {
  const box=$('#toast')
  clearTimeout(notice)
  box.textContent=msg
  box.classList.add('show')
  notice=setTimeout(()=>box.classList.remove('show'),3100)
}
function modal(mode,title,body) {
  activeDialog=mode
  dialog.innerHTML='<button data-do="close" class="dismiss" aria-label="Закрыть">'+icon('close')+'</button>'+
    '<h2 id="modal-heading">'+title+'</h2>'+body
  if(!dialog.open) dialog.showModal()
  dialog.scrollTop=0
}
dialog.addEventListener('close',()=>{
  if(dialog.open) return
  activeDialog=''
  pending=null
})
dialog.addEventListener('click',e=>{
  if(e.target===dialog && !e.target.closest('button')) {
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close()
  }
})
function rules() {
  if(current==='reversi') return reversi.rules()
  if(current==='ward') return ward.rules()
  if(current==='nardy') return nardy.rules()
  const example=([a,b,c])=>'<span class="example">'+tiles([a,b,c])+'</span>'
  modal('rules','Правила игры','<div class="rules">'+
    '<p>Упрощённый маджонг на четверых. Каждый играет за себя. Соберите <b>четыре группы и одну пару</b>, затем нажмите «Маджонг».</p>'+
    '<h3>Как ходить</h3><p>У каждого по 13 костей. В свой ход вы автоматически берёте кость со стены. Новая кость лежит справа. Выберите ненужную и нажмите на неё ещё раз или нажмите «Сбросить».</p>'+
    '<h3>Что можно забрать из сброса</h3>'+
    '<div>'+example([1,2,3])+'<p><b>Чоу (чи)</b> — три числа подряд одной масти. Только у игрока слева.</p></div>'+
    '<div>'+example([13,13,13])+'<p><b>Панг (пон)</b> — три одинаковые кости. Можно взять у любого игрока.</p></div>'+
    '<div><span class="example">'+tiles([31,31,31,31])+'</span><p><b>Конг (кан)</b> — четыре одинаковые кости. После конга добираете ещё одну.</p></div>'+
    '<div><span class="example">'+tiles([20,20])+'</span><p><b>Пара</b> — две одинаковые кости. Её оставляют в руке до победы.</p></div>'+
    '<p>Масти — круги, бамбук и символы. Ветры и драконы не образуют чоу. После взятия сброса группа открывается, а ход переходит к вам. Чтобы отказаться, нажмите «Пас».</p>'+
    '<h3>Победа</h3><p>Можно выиграть и на чужом сбросе. Победа важнее конга и панга, они важнее чоу. При равенстве выигрывает ближайший по ходу игры.</p>'+
    '<h3>Как считаются очки</h3>'+
    '<p>Победитель получает 1 очко. Каждый панг или конг из одинаковых ветров или драконов <b>удваивает результат</b>. Это правило действует для всех четырёх ветров и трёх драконов, в том числе в закрытой руке.</p>'+
    '<div class="score-sample"><span class="example">'+tiles([27,27,27])+'</span><p>Панг Востока <b>×2</b></p></div>'+
    '<div class="score-sample"><span class="example">'+tiles([31,31,31,31])+'</span><p>Конг красных драконов <b>×2</b></p></div>'+
    '<p>Если собрать обе группы и выиграть, получится <b>1 × 2 × 2 = 4 очка</b>. Панг, дополненный до конга, считается один раз. За одиночные кости и пары удвоения нет. При ничьей очки не начисляются.</p>'+
    '<h3>Мгновенная победа</h3><p>Соберите одну из этих рук без открытых групп. Игра сама объявит победу, когда придёт последняя кость со стены или из чужого сброса. Кнопку нажимать не нужно.</p>'+
    '<p><b>Семь пар</b> — семь разных пар. Четыре одинаковые кости за две пары не считаются.</p>'+
    '<div class="pattern">'+[0,4,10,14,21,28,31].map(t=>'<span>'+tiles([t,t])+'</span>').join('')+'</div>'+
    '<p><b>Тринадцать сирот</b> — единицы и девятки всех трёх мастей, четыре ветра и три дракона. Любая из этих 13 костей должна повториться.</p>'+
    '<div class="pattern">'+tiles([0,8,9,17,18,26,27,28,29,30,31,32,33,33])+'</div>'+
    '<p><b>Девять врат</b> — в одной масти соберите три единицы, три девятки и по одной кости от 2 до 8. Добавьте любую кость этой же масти.</p>'+
    '<div class="pattern">'+tiles([0,0,0,1,2,3,4,4,5,6,7,8,8,8])+'</div>'+
    '<p>Если стена опустела и последний сброс никто не забрал, объявляется ничья. В следующей раздаче Восток переходит к соседу справа.</p>'+
    button('close','Понятно','check')+'</div>')
}

function home(){
  if(!current) return catalog(ornament)
  const game=games[current]
  if(current==='reversi') return reversi.home(game)
  if(current==='ward') return ward.home(ornament,game,button)
  return '<section class="hero">'+ornament+'<h1>'+game.title+'</h1>'+
    '<div class="meta"><span>'+icon('group')+game.seats+'</span><em></em><span>'+icon('bot')+game.mode+'</span>'+
    (current==='mahjong'?'<em></em><span title="Сложность ботов">'+icon('bars')+'Выше среднего</span>':'')+'</div>'+
    '<div class="actions">'+button('create','Создать комнату','plus')+
    button('join','Войти по коду','enter','secondary')+
    button('solo',game.practice,'cap','textbtn')+'</div></section>'
}
function entry(mode,code='') {
  const join=mode==='join'
  modal(mode,join?'Войти в комнату':'Создать комнату',
    '<form><p>'+(join?'Укажите своё имя и код из приглашения.':'Пригласите второго игрока по ссылке или коду.'+(current==='mahjong'?' Два бота уже за столом.':''))+'</p>'+
    '<label>Ваше имя<input name="name" maxlength="16" placeholder="Введите имя" required autocomplete="nickname" value="'+escape(localStorage.getItem('moonName'))+'"></label>'+
    (join?'<label>Код комнаты<input name="code" class="code" minlength="6" maxlength="6" placeholder="6 символов" required autocomplete="off" value="'+escape(code)+'"></label>':'')+
    (!join && current==='ward'?ward.saveOption():'')+
    '<div role="alert"></div><button class="btn primary" type="submit">'+(join?'Войти в комнату':'Создать комнату')+icon('arrow')+'</button></form>')
  const field=$(join && !code && localStorage.getItem('moonName')?'[name="code"]':'[name="name"]')
  field.focus()
  field.select()
}
dialog.addEventListener('submit',e=>{
  e.preventDefault()
  const data=new FormData(e.target)
  const name=data.get('name').trim()
  if(!name) return $('[role="alert"]').textContent='Введите имя.'
  localStorage.setItem('moonName',name)
  send({type:activeDialog,kind:current,name,checkpoint:data.has('resume')?savedWard():undefined,code:data.get('code')?.trim().toUpperCase()})
})

function lobby(){
  const {players,host,me,code,paused}=state
  return '<section class="lobby"><h2>'+games[current].title+'</h2><p>Отправьте ссылку или код второму игроку</p>'+
    '<button class="roomcode" data-do="code" title="Скопировать код">'+code+icon('copy')+'</button>'+
    button('link','Скопировать ссылку','link','secondary')+
    '<div class="roster">'+[me,...players.map((_,i)=>i).filter(i=>i!==me).sort((a,b)=>Number(players[a].bot)-Number(players[b].bot))].map(i=>{
      const p=players[i]
      return '<div class="'+(p.online?'':'vacant')+'">'+icon(p.bot?'bot':'user')+'<b>'+escape(p.name||'Ждём игрока')+'</b><small>'+
        (p.bot?'Бот · Выше среднего':!p.name?'Свободно':!p.online?'Нет связи':i===me?'Вы':'В сети')+'</small></div>'
    }).join('')+'</div>'+
    (host===me?button('start','Начать игру','arrow','primary',paused):'<p class="wait">Создатель комнаты начнёт игру</p>')+'</section>'
}
function melds(p) {
  return p.melds.map(m=>'<span class="meld">'+tiles(m.tiles)+'</span>').join('')
}
function badge(i) {
  const {game:g,players,me}=state, p=players[i], w=(i-(g.round-1)%4+4)%4
  return '<div class="player '+(g.phase==='play' && g.turn===i?'active':'')+'">'+
    '<i title="'+winds[w]+'">'+sign[w]+'</i><b>'+escape(p.name)+(me===i?' · Вы':'')+'</b>'+
    (p.bot?icon('bot'):'')+'<small title="Очки за все раздачи">'+p.score+'</small></div>'
}
function opponent(i,pos) {
  const p=state.game.seats[i]
  return '<section class="opponent '+pos+'">'+badge(i)+
    '<div class="rack">'+('<i></i>'.repeat(p.size))+melds(p)+'</div></section>'
}
function river(i,pos) {
  const g=state.game, a=g.seats[i].river
  return '<div class="river '+pos+'">'+a.map((t,k)=>tile(t,g.last?.i===i && k===a.length-1?'last':'')).join('')+'</div>'
}
function bonusLabel(o) {
  if((o.kind==='pon'||o.kind==='kan') && isHonor(o.tiles[0])) return ' ×2'
  return ''
}

function handValue(p) {
  const groups=honorSets(p)
  if(!groups.length) return ''
  return '<span class="hand-value" title="Множитель при победе">×'+pointsFor(groups)+'</span>'
}

function board() {
  const {game:g,me,players,paused}=state
  const p=g.seats[me], can=!paused && g.phase==='play' && g.turn===me
  const left=(me+3)%4, right=(me+1)%4, top=(me+2)%4
  const sel=selection>=0 && can
  const action=g.options.length && g.phase==='claim'
  let title=can?'Ваш ход':g.phase==='claim'?action?'Забрать сброс?':'Проверка сброса':'Ходит '+escape(players[g.turn].name)
  let desc=can?sel?tileName(p.hand[selection]):'Выберите кость для сброса':action?tileName(g.last.tile):''
  if(sel && isHonor(p.hand[selection])) desc+=' · панг или конг ×2'
  if(paused){title='Партия на паузе';desc='Ждём подключения второго игрока'}
  if(g.phase==='done'){title='Раздача завершена';desc=''}
  return '<div class="game"><div class="felt">'+
    opponent(top,'top')+opponent(left,'left')+opponent(right,'right')+
    '<div class="center">'+river(top,'north')+river(left,'west')+river(right,'east')+river(me,'south')+
    '<div class="wall">'+icon('lotus')+'<strong>'+g.left+'</strong><span>в стене</span></div></div>'+
    '<div class="myseat">'+badge(me)+handValue(p)+'<div class="mysets">'+melds(p)+'</div></div></div>'+
    '<div class="moves"><div class="prompt" aria-live="polite"><b>'+title+'</b><span>'+desc+'</span></div>'+
    (!paused?g.options.map((o,i)=>'<button data-choice="'+i+'" class="btn '+(o.kind==='pass'?'secondary':'primary')+'">'+kind[o.kind]+bonusLabel(o)+
      (o.kind==='chi'?'<span class="example">'+tiles([...o.tiles,g.last.tile].sort((a,b)=>a-b))+'</span>':'')+'</button>').join(''):'')+
    (can?button('discard','Сбросить','arrow','primary',!sel):'')+
    (g.phase==='done'?button('result','Итоги','arrow'):'')+'</div>'+
    '<div class="hand '+(can?'playable':'')+'">'+p.hand.map((t,j)=>tile(t,
      (g.fresh && j===p.hand.length-1?'new ':'')+(j===selection?'selected':''),can?j:null)).join('')+'</div></div>'
}
function breakdown({points,bonuses}){
  if(!points) return ''
  const rows=bonuses.map(b=>'<div>'+tile(b.tile)+'<span>'+kind[b.kind]+' · '+tileName(b.tile)+'</span><b>×2</b></div>').join('')
  return '<section class="breakdown" aria-label="Подсчёт очков"><div>Победа<b>1</b></div>'+rows+
    '<div>За раздачу<b>+'+points+' очк.</b></div></section>'
}
function result() {
  if(current==='reversi') return reversi.result(state)
  if(current==='nardy') return nardy.result(state)
  const {game:g,me,players,paused}=state
  const {winner:w,from,shape}=g.result, draw=w===null
  const ready=players[me].ready
  modal('result',draw?'Ничья':w===me?'Вы победили!':'Победа · '+escape(players[w].name),
    '<p>'+(draw?'Кости в стене закончились.':({pairs:'Семь пар',orphans:'Тринадцать сирот',gates:'Девять врат',normal:'Четыре группы и пара'})[shape]+
      (from===null?' · Со стены':' · Сброс игрока '+escape(players[from].name)))+'</p>'+
    breakdown(g.result)+
    '<div class="results">'+g.seats.map((p,i)=>'<div class="'+(w===i?'winner':'')+'"><div>'+escape(players[i].name)+(i===me?' · Вы':'')+
    '<b>'+players[i].score+' очк.</b></div><div class="shown">'+melds(p)+tiles(p.hand)+'</div></div>').join('')+'</div>'+
    button('ready',ready||paused?'Ждём второго игрока':'Следующая раздача','arrow','primary',ready||paused)+
    button('leave','Выйти из комнаты',null,'textbtn'))
}
function historyModal(){
  if(current==='reversi') return reversi.history(state)
  if(current==='nardy') return nardy.history(state)
  const {players,game:g}=state
  modal('history','История ходов','<div class="history">'+(g.log.length?
    g.log.slice().reverse().map(a=>'<div>'+tile(a.tile)+'<b>'+escape(players[a.i].name)+'</b><span>'+kind[a.kind]+' · '+tileName(a.tile)+'</span></div>').join(''):
    '<p>В этой раздаче пока нет сбросов.</p>')+'</div>')
}

function updateBoard(){
  if(current==='reversi') return reversi.render(state)
  main.innerHTML=current==='nardy'?nardy.board(state,selection):board()
  for(const river of main.querySelectorAll('.river')) river.scrollTop=river.scrollHeight
}
function render(){
  const g=state?.game
  document.body.className=(!state?'home':g?'playing':'waiting')+' '+(current||'catalog')
  status.hidden=!!state?.local
  document.title=(games[current]?.title||'Настольные игры')+' · Лунный сад'
  $('.quick-join').hidden=!!current
  $('.home-link').hidden=!!state || !current
  $('.help').hidden=!current
  $('[data-do="leave"]').hidden=!state
  if(current==='ward' && g){
    $('#details').innerHTML='<button data-do="ward-journal" class="glass w-book">'+icon('history')+'Журнал</button>'
    if(activeDialog==='journal' && dialog.open) dialog.close()
    ward.render(state)
    return
  }
  $('#details').innerHTML=g?'<span>'+(current==='mahjong'?'Раздача ':'Партия ')+g.round+'</span><button class="glass" data-do="history" aria-label="История ходов" title="История ходов">'+icon('history')+'</button>':''
  if(g) updateBoard()
  else main.innerHTML=state?lobby():home()
  if(g?.phase==='done' && (!dialog.open || activeDialog==='result')) result()
  if(g?.phase!=='done' && dialog.open && activeDialog==='result') dialog.close()
  if(g && activeDialog==='history' && dialog.open) historyModal()
}
function reset(){
  if(state?.local) saveLocal(null)
  state=ticket=null
  selection=-1
  sessionStorage.removeItem('gardenSeat')
  navigate(current,true)
  dialog.close()
  render()
}
function localAction(data) {
  if(data.type==='leave') return reset()
  if(data.type==='ready') state=localReversi(state)
  else {
    const g=structuredClone(state.game)
    if(!playReversi(g,g.turn,data)) return
    if(g.result?.winner!=null) state.players[g.result.winner].score++
    state.game=g
  }
  saveLocal(state)
  render()
}
function send(data) {
  if(state?.local) return localAction(data)
  if(locked) return
  if(ws.readyState!==1) {
    if(!state && !ticket) pending=data
    const alert=$('dialog[open] [role=alert]')
    if(alert) alert.textContent='Подключаемся к серверу…'
    else toast('Подключаемся к серверу…')
    return
  }
  locked=true
  ws.send(JSON.stringify(data))
}
function online(ok) {
  status.textContent=ok?'Сервер в сети':'Подключение…'
  status.classList.toggle('connected',ok)
}
function connect(){
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/play')
  ws.onopen=()=>{
    delay=600
    online(true)
    if(ticket) send({type:'resume',...ticket})
    else if(pending) send(pending)
    pending=null
  }
  ws.onmessage=e=>{
    locked=false
    const msg=JSON.parse(e.data)
    if(msg.left) return reset()
    if(msg.error){
      if(msg.fatal) reset()
      if($('dialog[open] [role=alert]')) $('[role=alert]').textContent=msg.error
      else toast(msg.error)
      return
    }
    const before=state?.game,g=msg.game
    if(!state) {
      dialog.close()
      ticket={code:msg.code,token:msg.token}
      sessionStorage.setItem('gardenSeat',JSON.stringify(ticket))
      navigate(msg.kind||'mahjong',true)
    }
    if(!before || state.seq!==msg.seq || msg.paused) selection=-1
    if (g && (!before || g.log.length!==before.log.length || g.phase!==before.phase || g.steps?.length!==before.steps?.length))
      clickSound((g.turn===msg.me && g.phase==='play') || !!g.options?.length || (msg.kind==='nardy' && g.turn===msg.me))
    state=msg
    render()
  }
  ws.onclose=e=>{
    locked=false
    online(false)
    if(e.code===4001) {reset();toast('Место открыто в другой вкладке.')}
    setTimeout(connect,delay)
    delay=Math.min(delay*1.6,6500)
  }
}
async function copy(codeOnly) {
  const str=codeOnly?state.code:location.origin+'/?room='+state.code+'&game='+current
  try {
    await navigator.clipboard.writeText(str)
    toast(codeOnly?'Код скопирован':'Ссылка скопирована')
  }catch{
    modal('copy','Приглашение','<input readonly value="'+escape(str)+'">')
    $('dialog input').select()
  }
}
document.addEventListener('keydown',e=>{
  if(current==='ward' && state?.game && !dialog.open) ward.keyboard(e,state)
})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b || b.disabled) return
  const a=b.dataset.do
  if(a!=='sound') clickSound()
  if(b.dataset.game!==undefined && !state) {
    navigate(b.dataset.game)
    render()
    window.scrollTo(0,0)
  } else if(current==='ward' && a?.startsWith('ward-')) ward.click(a,state)
  else if(a==='rv-local') {
    pending=null
    state=localReversi()
    saveLocal(state)
    render()
  } else if(b.dataset.cell!==undefined) {
    const at=Number(b.dataset.cell)
    if(reversi.choose(state.game,at)) send({type:'play',seq:state.seq,at})
  } else if(b.dataset.point!==undefined) {
    const n=Number(b.dataset.point)
    const step=state.game.legal.find(s=>s.from===selection && s.to===n)
    if(step) send({type:'play',action:'step',seq:state.seq,from:selection,die:step.die})
    else {
      selection=selection===n?-1:n
      updateBoard()
      $('[data-point="'+n+'"]')?.focus({preventScroll:true})
    }
  } else if(a?.startsWith('nard-')) {
    const [,action,die]=a.split('-')
    send({type:'play',action,seq:state.seq,from:selection,die:Number(die)})
  } else if(b.dataset.tile!==undefined) {
    const n=Number(b.dataset.tile)
    if(n===selection) send({type:'play',index:n,seq:state.seq})
    else {
      selection=n
      const x=window.scrollY
      updateBoard()
      $('[data-tile="'+n+'"]')?.focus({preventScroll:true})
      window.scrollTo(0,x)
    }
  } else if(b.dataset.choice!==undefined) send({type:'play',choice:Number(b.dataset.choice),seq:state.seq})
  else if(a==='create'||a==='join') entry(a)
  else if(a==='solo') send({type:'create',kind:current,solo:true,name:localStorage.getItem('moonName')||'Игрок'})
  else if(a==='sound'){sound=!sound;localStorage.setItem('moonMute',sound?'no':'yes');tools();clickSound()}
  else if(a==='fullscreen') (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('Полноэкранный режим недоступен'))
  else if(a==='rules') rules()
  else if(a==='close') {pending=null;dialog.close()}
  else if(a==='link'||a==='code') copy(a==='code')
  else if(a==='start'||a==='ready') send({type:a})
  else if(a==='discard' && selection>=0) send({type:'play',index:selection,seq:state.seq})
  else if(a==='history') historyModal()
  else if(a==='result') result()
  else if(a==='leave') {
    if(state.local && state.game.phase==='done') return reset()
    if(state.local) return modal('leave','Завершить игру?','<p>Партия и счёт будут сброшены.</p>'+
      button('yesleave','Завершить','exit')+button('close','Остаться',null,'textbtn'))
    if(!state.game) return send({type:'leave'})
    if(current==='ward') return modal('leave','Выйти из комнаты?',
      '<p>'+(state.game.phase==='done'?'История завершена.':'Вы сможете продолжить с этой главы в том же браузере.')+
      (state.players.some((p,i)=>i!==state.me && !p.bot)?' Второй игрок сможет продолжить один.':'')+'</p>'+
      button('yesleave','Выйти','exit')+button('close','Остаться',null,'textbtn'))
    modal('leave','Выйти из комнаты?','<p>'+(state.players.some((p,i)=>i!==state.me && !p.bot)?
      'Ваше место займёт бот. Вернуться в эту партию не получится.':'Партия и счёт будут сброшены.')+'</p>'+
      button('yesleave','Выйти','exit')+button('close','Остаться',null,'textbtn'))
  } else if(a==='yesleave') send({type:'leave'})
})
render()
connect()
if(!ticket && invite) entry('join',invite.slice(0,6))
