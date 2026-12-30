import {icon} from './icons.js'
import {startReversi,playReversi} from './reversi-rules.js'

const letters='ABCDEFGH'
const coord=k=>letters[k%8]+(1+Math.floor(k/8))
const stone=(dark,cls='')=>'<i aria-hidden="true" class="rv-stone '+(dark?'obsidian':'pearl')+' '+cls+'"></i>'
const localKey='gardenReversi'

export function localReversi(previous) {
  return {kind:'reversi',local:true,me:0,players:previous?.players||[1,2].map(n=>({name:'Игрок '+n,score:0})),
    game:startReversi((previous?.game.round||0)+1)}
}
export function saveLocal(state) {
  if(!state) return sessionStorage.removeItem(localKey)
  const {game,players}=state
  sessionStorage.setItem(localKey,JSON.stringify({round:game.round,scores:players.map(p=>p.score),moves:game.log.map(m=>m.at)}))
}
export function restoreLocal() {
  const saved=JSON.parse(sessionStorage.getItem(localKey)||'null')
  if(!saved) return null
  const state=localReversi()
  state.game=startReversi(saved.round)
  state.players.forEach((p,i)=>p.score=saved.scores[i])
  for(const at of saved.moves) playReversi(state.game,state.game.turn,{at})
  return state
}

export function createReversiUI({main,button,modal,escape,ornament}) {
  let previous,selected,preview
  const confirmMoves=()=>localStorage.getItem('rvConfirm')==='yes' ||
    (localStorage.getItem('rvConfirm')===null && window.matchMedia('(pointer:coarse)').matches)

  function home(game) {
    previous=null
    return '<section class="hero">'+ornament+'<h1>'+game.title+'</h1>'+
      '<p>Зажимайте фишки соперника с двух сторон, чтобы перевернуть их в свой цвет.</p>'+
      '<div class="actions">'+button('create','Создать комнату','plus')+
      button('join','Войти по коду','enter','secondary')+
      button('rv-local','Вдвоём на одном экране','group','secondary')+
      button('solo',game.practice,'bot','textbtn')+'</div></section>'
  }

  function render(state) {
    const {game:g,players,me,local,paused}=state
    const done=g.phase==='done', can=!done && !paused && (local || g.turn===me)
    const last=g.log.at(-1),legal=can?g.legal:[]
    const before=previous?.round===g.round && previous.log.length+1===g.log.length?previous.board:null
    previous=g
    selected=null
    const player=i=>{
      const active=!done && g.turn===i
      return '<div class="rv-player'+(active?' rv-current':'')+'">'+stone(i===g.black)+
        '<div><strong>'+escape(players[i].name)+'</strong><small>'+(i===g.black?'Чёрные':'Белые')+
        (!local && me===i?' · Вы':players[i].bot?' · Бот':'')+'</small></div><b>'+g.counts[i]+'</b></div>'
    }
    const cells=g.board.map((p,k)=>{
      const move=legal.find(m=>m.at===k)
      const flipped=before && before[k]!==null && before[k]!==p
      const delay=flipped?Math.max(Math.abs(k%8-last.at%8),Math.abs((k>>3)-(last.at>>3)))*44:0
      const isLast=last?.at===k
      const content=p===null?'':stone(p===g.black,flipped?'rv-turn':isLast && before?'rv-drop':'')+
        (flipped?stone(p!==g.black,'rv-back'):'')
      const label=coord(k)+', '+(move?'перевернуть фишек — '+move.flips.length:p===null?'пусто':p===g.black?'чёрная':'белая')
      return '<button class="rv-cell'+(isLast?' rv-last':'')+'" data-cell="'+k+'" style="--delay:'+delay+'ms" aria-label="'+
        label+'" '+(move?'':'disabled')+'>'+content+(move?'<span>'+move.flips.length+'</span>'+stone(g.turn===g.black,'rv-ghost'):'')+'</button>'
    }).join('')
    const heading=done?'Партия завершена':paused?'Пауза':local?(g.turn===g.black?'Ход чёрных':'Ход белых'):can?'Ваш ход':'Ход соперника'
    const hint=paused?'Ждём подключения второго игрока':last?.pass?(local?'У второго игрока нет хода. Ходите снова.':can?'У соперника нет хода. Ходите снова.':'Нет доступных ходов. Соперник ходит снова.'):
      can?'Число в кружке показывает, сколько фишек перевернётся.':'Соперник выбирает клетку.'
    const focused=main.querySelector('.rv-cell:focus-visible')
    main.innerHTML='<section class="rv-table"><div class="rv-frame"><div class="rv-board" role="group" aria-label="Поле Реверси">'+cells+'</div>'+
      [...letters].map((c,k)=>'<small style="--n:'+k+'">'+c+'</small><small class="rv-row" style="--n:'+k+'">'+(k+1)+'</small>').join('')+
      '</div><div class="rv-panel"><div class="rv-title">'+ornament+'<h2>Реверси</h2></div>'+
      '<div class="rv-scores">'+player(0)+player(1)+'</div>'+
      '<div class="rv-status" role="status"><h3>'+heading+'</h3>'+
      (done?button('result','Итоги','arrow'):'<p>'+hint+'</p>')+'</div>'+
      (done?'':'<label class="rv-option"><input type="checkbox" '+(confirmMoves()?'checked':'')+'>Подтверждать ход</label>')+
      '</div></section>'
    const squares=main.querySelectorAll('.rv-cell'),status=main.querySelector('.rv-status p')
    preview=move=>{
      main.querySelectorAll('.rv-preview,.rv-capture').forEach(el=>el.classList.remove('rv-preview','rv-capture'))
      if(move) {
        squares[move.at].classList.add('rv-preview')
        for(const k of move.flips) squares[k].classList.add('rv-capture')
      }
      status.textContent=selected?'Нажмите '+coord(selected.at)+' ещё раз для хода или выберите другую клетку.':hint
    }
    const check=main.querySelector('.rv-option input')
    if(check) check.onchange=()=>{
      localStorage.setItem('rvConfirm',check.checked?'yes':'no')
      selected=null
      preview(null)
    }
    for(const move of legal) {
      const el=squares[move.at]
      el.onpointerenter=e=>{if(!selected && e.pointerType==='mouse') preview(move)}
      el.onfocus=()=>{if(!selected && el.matches(':focus-visible')) preview(move)}
      el.onpointerleave=el.onblur=()=>preview(selected)
    }
    if(focused && legal.length) squares[legal[0].at].focus({preventScroll:true})
  }

  function choose(g,at) {
    if(confirmMoves() && selected?.at!==at) {
      selected=g.legal.find(m=>m.at===at)
      preview(selected)
      return false
    }
    return true
  }
  function rules() {
    modal('rules','Как играть в реверси','<div class="rules"><p>Цель — к концу партии занять больше клеток, чем соперник. Чёрные ходят первыми.</p>'+
      '<h3>Окружите чужие фишки</h3><p>Поставьте фишку так, чтобы между ней и другой вашей фишкой оказался сплошной ряд чужих. Все зажатые фишки перевернутся по горизонтали, вертикали и диагоналям сразу.</p>'+
      '<div class="rv-example" aria-label="Чёрные ставят фишку слева и переворачивают белую в центре"><span>1</span>'+stone(false)+stone(true)+icon('arrow')+stone(true)+stone(true)+stone(true)+'</div>'+
      '<h3>Как сделать ход</h3><p>Кружки отмечают доступные клетки. Число внутри — сколько чужих фишек вы заберёте. Выберите клетку. Если включено подтверждение, посмотрите подсветку и нажмите на ту же клетку ещё раз.</p>'+
      '<h3>Конец партии</h3><p>Если ходов нет, очередь автоматически переходит к сопернику. Когда оба не могут ходить, сравниваем количество фишек. При равенстве — ничья. В следующей партии игроки меняются цветами.</p>'+
      '<p><b>Совет.</b> Занимайте углы. Угловую фишку уже нельзя перевернуть.</p>'+button('close','Понятно','check')+'</div>')
  }
  function result({me,game:g,players,paused,local}) {
    const {winner}=g.result,waiting=players[me].ready||paused
    modal('result',winner===null?'Ничья':!local && winner===me?'Вы победили!':'Победа · '+escape(players[winner].name),
      '<p>Больше ходов нет. Счёт по фишкам</p><div class="rv-scores">'+
      players.map((p,i)=>'<div class="rv-player">'+stone(i===g.black)+'<div><strong>'+escape(p.name)+'</strong><small>Побед за столом · '+p.score+'</small></div><b>'+g.counts[i]+'</b></div>').join('')+'</div>'+
      button('ready',waiting?'Ждём второго игрока':'Сыграть ещё','arrow','primary',waiting)+button('leave',local?'Завершить игру':'Выйти из комнаты',null,'textbtn'))
  }
  function history({game:g,players}) {
    modal('history','История ходов','<div class="history">'+(g.log.length?
      g.log.slice().reverse().map(({i,at,count,pass})=>'<div>'+stone(i===g.black)+'<b>'+escape(players[i].name)+'</b><span>'+coord(at)+' · Перевёрнуто '+count+(pass?' · Ещё ход':'')+'</span></div>').join(''):
      '<p>Пока нет ходов.</p>')+'</div>')
  }
  return {home,render,choose,rules,result,history}
}
