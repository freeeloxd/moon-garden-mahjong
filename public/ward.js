import {icon} from './icons.js'

const saveKey='moonWard.v1'
export function savedWard(){
  try{
    const c=JSON.parse(localStorage.getItem(saveKey))
    if(c && Array.isArray(c.solved) && c.solved.length<=10) return c
  }catch{}
}
const chapter=c=>Math.min(10,c.solved.length+(c.phase==='solved'?0:1))
const action=(id,label,style='secondary')=>'<button class="btn '+style+'" data-do="ward-'+id+'">'+label+'</button>'
function card([title,note,grid,cols],animate=false){
  const cells=grid?.split('|')
  return '<article class="w-card'+(animate?' w-unfold':'')+'"><h3>'+title+'</h3><p>'+note+'</p>'+
    (cells?'<div class="w-chart" style="--cols:'+(cols||cells.length)+'">'+cells.map(v=>'<span>'+v+'</span>').join('')+'</div>':'')+'</article>'
}
function envelope(item,i,animate){
  if(item.length>1) return card(item,animate)
  return '<button class="w-letter" data-do="ward-open-'+i+'"><span class="w-seal">'+icon('lotus')+'</span>'+
    '<span>Открыть конверт '+(i+1)+'</span><strong>'+item[0]+'</strong></button>'
}
function puzzle(g){
  const {help,opened}=g.checkpoint
  if(g.phase==='solved') return '<div class="w-reveal" role="status"><h3>'+icon('check')+' Загадка решена</h3><p>'+g.reveal+'</p>'+
    (g.choice?g.choice.map((label,i)=>action('next-'+i,label,i?'secondary':'primary')).join(''):
      action('next',g.index===9?'Узнать финал':'Дальше', 'primary'))+'</div>'
  if(opened!==3) return '<div class="w-guide">'+icon('book')+(opened?'Откройте второй конверт':'Откройте оба конверта с уликами')+'</div>'
  const helpButton=help<3?action('help',help===2?'Показать решение':'Подсказка '+(help+1),'textbtn'):''
  return '<div class="w-lock"><h3>'+g.task+'</h3>'+
    '<div class="w-answer"><output aria-label="Ваш ответ">'+('<span></span>'.repeat(g.length))+'</output>'+
    '<button data-do="ward-undo" aria-label="Стереть последний знак">'+icon('undo')+'</button></div>'+
    '<div class="w-keys" style="--cols:'+(g.keys.length===10?5:g.keys.length===6?3:g.keys.length)+'">'+
    g.keys.map((k,i)=>'<button data-do="ward-key-'+i+'">'+k+'</button>').join('')+'</div>'+
    (g.wrong?'<p role="alert">Ответ не подошёл. Сверьтесь с уликами и попробуйте ещё раз.</p>':'')+
    '<button class="btn primary" data-do="ward-answer" disabled>Проверить</button>'+
    (help?'<aside>'+g.clues.map(h=>'<p>'+h+'</p>').join('')+'</aside>':'')+helpButton+'</div>'
}
export function wardBoard(state,escape,previous){
  const {game:g,players,me,paused}=state
  const partner=players.find((p,i)=>i!==me&&!p.bot)
  const {misses,hints}=g.checkpoint
  if(g.phase==='done') return '<section class="w-end"><div class="w-kicker">Эпилог · Тихий корпус</div><h2>'+g.ending[0]+
    '</h2><p>'+g.ending[1]+'</p><div class="w-guide">10 глав · Ошибок '+misses+' · Подсказок '+hints+'</div>'+
    action('exit','Завершить игру','primary')+'</section>'
  const changed=previous?.index!==g.index
  const kicker='Часть '+(g.index<5?'I · Корпус':'II · Башня')+' &nbsp; / &nbsp; Глава '+(g.index%5+1)+' из 5'
  return '<section class="w-desk'+(changed?' w-arrive':'')+'">'+
    '<div class="w-story"><div class="w-kicker">'+kicker+'<time>'+g.time+'</time></div>'+
    '<h2 tabindex="-1">'+g.title+'</h2><p>'+g.story+'</p></div>'+
    '<div class="w-items">'+g.evidence.map((item,i)=>envelope(item,i,!changed&&previous.evidence[i].length===1)).join('')+'</div>'+
    '<div class="w-panel">'+puzzle(g)+'</div>'+
    '<div class="w-foot">'+(partner?icon('group')+(paused?'Ждём подключения · ':'С вами · ')+escape(partner.name):icon('user')+'Одиночная игра')+
    '<span>Ошибок '+misses+' · Подсказок '+hints+'</span></div></section>'
}

export function createWardUI({main,modal,escape,send,toast}){
  let previous,answer=[],room
  const get=selector=>main.querySelector(selector)
  function rules(){
    modal('rules','Тихий корпус','<div class="rules"><p>До полуночи Вере нужно выбраться из санатория и зажечь маяк. В каждой из двух частей по пять глав. Время в истории меняется только при переходе между главами.</p>'+
      '<h3>Откройте конверты</h3><p>Сопоставьте две улики. Наберите ответ кнопками под заданием и нажмите «Проверить». Цифры и стрелки можно вводить с клавиатуры. Ошибки не ограничивают число попыток.</p>'+
      '<h3>Если зашли в тупик</h3><p>В журнале остаются старые улики. К каждой загадке есть две подсказки и решение. Их увидят оба игрока.</p>'+
      '<h3>За общим столом</h3><p>Каждый набирает свой вариант. Проверки, подсказки и выбор дальнейшего пути общие. Договоритесь перед выбором, он изменит финал.</p>'+
      '<p>Последняя незавершённая история хранится в этом браузере. Продолжить можно одному или в новой комнате.</p></div>')
  }
  function journal(g){
    modal('journal','Журнал находок','<div class="w-journal">'+(g.journal.map(j=>
      '<details><summary>'+j.title+'</summary>'+j.evidence.map(item=>card(item)).join('')+'<p>'+j.reveal+'</p>'+
      (j.choice?'<b>'+j.choice+'</b>':'')+'</details>').join('')||'<p>Здесь появятся улики и решения из пройденных глав.</p>')+'</div>')
  }
  function home(ornament,game,button){
    const c=savedWard()
    return '<section class="hero">'+ornament+'<h1>'+game.title+'</h1>'+
      '<div class="meta"><span>'+icon('group')+game.seats+'</span><em></em><span>'+icon('book')+'Квест в двух частях</span></div>'+
      '<p class="w-intro">До полуночи остров уйдёт под воду. Найдите брата и зажгите маяк, пока паром ещё в проливе.</p>'+
      '<div class="actions">'+(c?action('resume','Продолжить · Глава '+chapter(c),'primary'):'')+
      button('create','Создать комнату','plus',c?'secondary':'primary')+
      button('join','Войти по коду','enter','secondary')+
      (c?action('restart','Начать заново одному','textbtn'):button('solo',game.practice,'user','textbtn'))+'</div></section>'
  }
  function saveOption(){
    const c=savedWard()
    return c?'<label class="w-save"><input type="checkbox" name="resume" checked> Продолжить с главы '+chapter(c)+'</label>':''
  }
  function render(state){
    const g=state.game
    if(room!==state.code) {room=state.code;previous=null}
    if(!previous||g.index!==previous.index||g.phase!==previous.phase||previous.checkpoint.misses!==g.checkpoint.misses) answer=[]
    // Keep the text and adjacent envelope in motion as the keypad expands the table.
    const transition=previous?.index===g.index && previous?.phase===g.phase &&
      previous.checkpoint.opened!==g.checkpoint.opened &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const anchors=['.w-story','.w-items > :first-child','.w-items > :last-child','.w-foot']
    const positions=transition?anchors.map(sel=>get(sel)?.getBoundingClientRect().top):[]
    main.innerHTML=wardBoard(state,escape,previous)
    positions.forEach((top,i)=>{
      const el=get(anchors[i])
      if(!el || el.classList.contains('w-unfold') || top==null) return
      const dy=top-el.getBoundingClientRect().top
      if(Math.abs(dy)>1) el.animate?.([{transform:'translateY('+dy+'px)'},{transform:'none'}],
        {duration:280,easing:'cubic-bezier(.2,.7,.25,1)'})
    })
    if(g.phase==='done' && previous?.phase!=='done') window.scrollTo(0,0)
    if(state.paused) main.querySelectorAll('button').forEach(b=>b.disabled=true)
    else sync()
    if(!previous || previous.index!==g.index){
      get('h2')?.focus({preventScroll:true})
      window.scrollTo(0,0)
    }
    previous=g
    try{
      if(g.phase==='done') localStorage.removeItem(saveKey)
      else localStorage.setItem(saveKey,JSON.stringify(g.checkpoint))
    }catch{toast('Не удалось сохранить главу в браузере')}
  }
  function sync(){
    if(!get('.w-answer')) return
    main.querySelectorAll('output span').forEach((el,i)=>{
      const value=answer[i]||''
      if(el.textContent!==value) el.textContent=value
    })
    get('[data-do="ward-undo"]').disabled=!answer.length
    get('[data-do="ward-answer"]').disabled=answer.length!==get('output').childElementCount
  }
  function click(a,state){
    const [,op,value]=a.split('-')
    if(op==='restart') return modal('restart','Начать сначала?','<p>Новая история заменит сохранение в этом браузере.</p>'+action('new','Начать заново','primary'))
    if(op==='resume'||op==='new') return send({type:'create',kind:'ward',solo:true,name:localStorage.getItem('moonName')||'Игрок',checkpoint:op==='resume'?savedWard():undefined})
    if(!state?.game) return
    const g=state.game
    if(op==='journal') return journal(g)
    if(op==='exit') return send({type:'leave'})
    if(state.paused) return
    if(op==='key'||op==='undo'){
      if(op==='undo') answer.pop()
      else if(answer.length<g.length) answer.push(g.keys[Number(value)])
      get('[role=alert]')?.remove()
      sync()
      return
    }
    if(op==='answer' && answer.length!==g.length) return
    send({type:'play',seq:state.seq,action:op,id:value===undefined?undefined:Number(value),answer:op==='answer'?answer:undefined})
  }
  function keyboard(e,state){
    if(!get('.w-keys') || state.paused || e.ctrlKey||e.altKey||e.metaKey) return
    const k=({ArrowUp:'↑',ArrowLeft:'←',ArrowRight:'→',ArrowDown:'↓'})[e.key]||e.key.toUpperCase()
    const i=state.game.keys.indexOf(k)
    const op=i>=0?'key-'+i:e.key==='Backspace'?'undo':e.key==='Enter'&&!e.target.closest('button')?'answer':null
    if(op){e.preventDefault();click('ward-'+op,state)}
  }
  return {rules,home,saveOption,render,click,keyboard}
}
