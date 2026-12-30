const faces=['','5','19','159','1379','13579','134679']
function dice(g){
  const values=g.dice.length && g.dice[0]===g.dice[1]?Array(4).fill(g.dice[0]):g.dice
  const spent=g.steps.map(s=>s.die)
  return values.map(value=>{
    const index=spent.indexOf(value)
    if(index>=0) spent.splice(index,1)
    return '<span class="die'+(index>=0?' spent':'')+'" aria-label="'+value+(index>=0?', использовано':'')+'">'+
      [...faces[value]].map(n=>'<i style="grid-area:'+Math.ceil(n/3)+'/'+((n-1)%3+1)+'"></i>').join('')+'</span>'
  }).join('')
}

export function createNardyUI({button,modal,escape}){
  function board({me,game:g,players,paused},selected){
    const mine=me===g.turn && !paused, done=g.phase==='done'
    const moves=mine?g.legal:[]
    const targets=moves.filter(s=>s.from===selected)
    function point(n){
      const own=g.rows[me][n], other=g.rows[1-me][(n+12)%24]
      const count=own||other
      const step=targets.find(s=>s.to===n)
      const active=selected===n, enabled=moves.some(s=>s.from===n)
      const label='Пункт '+(n+1)+(count?', '+(own?'ваших':'чужих')+' шашек '+count:'')+(step?', ход на '+step.die:'')
      const cls=[own?'cream':'wine',step?'target':'',active?'selected':'',enabled?'movable':''].join(' ')
      return '<button data-point="'+n+'" aria-label="'+label+'" class="point '+cls+'" '+(enabled||step?'':'disabled')+'>'+
        '<span class="number">'+(n+1)+'</span>'+
        Array.from({length:Math.min(count,5)},(_,i)=>'<i>'+(count>5 && i===4?count:'')+'</i>').join('')+
        (step?'<b>'+step.die+'</b>':'')+'</button>'
    }
    function player(i){
      return '<div class="nar-seat '+(i===me?'cream':'wine')+(g.turn===i?' current':'')+'"><i></i>'+
        '<strong>'+escape(players[i].name)+'</strong><span>'+(i===me?'Вы':players[i].bot?'Бот':'')+'</span>'+
        '<span class="off">Снято '+g.rows[i][24]+'/15</span><b>'+players[i].score+' очк.</b></div>'
    }
    let prompt='',actions=''
    if(done) actions=button('result','Итоги партии','arrow')
    else if(paused) prompt='Пауза · Ждём подключения соперника'
    else if(!mine) prompt='Ходит '+escape(players[g.turn].name)
    else if(g.phase==='roll') actions=button('nard-roll','Бросить кости','arrow')
    else {
      if(g.steps.length) actions=button('nard-undo','Отменить','undo','secondary')
      if(!moves.length) {
        if(!g.steps.length) prompt='Нет доступных ходов'
        actions+=button('nard-finish',g.steps.length?'Завершить ход':'Пропустить','check')
      } else {
        prompt=selected===-1?'Выберите шашку':'Выберите подсвеченный пункт'
        const off=targets.filter(s=>s.to===24)
        if(off.length) {
          prompt=off.length===targets.length?'Снимите шашку с доски':'Переместите или снимите шашку'
          for(const s of off) actions+=button('nard-step-'+s.die,'Снять · '+s.die)
        }
      }
    }
    return '<section class="nar-table">'+player(1-me)+
      '<div class="wood"><div class="lanes">'+Array.from({length:12},(_,i)=>point(11-i)).join('')+'</div>'+
      '<div class="dice">'+(dice(g)||'<span>Лунный сад</span>')+'</div>'+
      '<div class="lanes lower">'+Array.from({length:12},(_,i)=>point(i+12)).join('')+'</div></div>'+
      player(me)+'<div class="nar-controls"><span role="status">'+prompt+'</span><div>'+actions+'</div></div></section>'
  }

  function rules(){
    modal('rules','Длинные нарды','<div class="rules"><h3>Цель партии</h3>'+
      '<p>Ваши 15 светлых шашек стартуют справа вверху на пункте 1, «голове». Двигайтесь против часовой стрелки по номерам от 1 до 24. Приведите все шашки в дом (19–24) и снимите их раньше соперника. Каждый видит свои шашки светлыми.</p>'+
      '<h3>Как ходить</h3><p>Первым ходит создатель комнаты, в следующих партиях игроки начинают по очереди. Бросьте кости, нажмите на шашку и выберите подсвеченный пункт. Цифра в кружке показывает, какую кость вы используете. До подтверждения хода шаги можно отменять.</p>'+
      '<p>Каждая кость даёт отдельный шаг. Можно двигать одну шашку несколько раз или разные шашки. Дубль даёт четыре шага. Нужно использовать максимум шагов. Если доступна только одна из двух костей и есть выбор, играют большую.</p>'+
      '<h3>Голова и преграды</h3><p>За ход с головы снимают одну шашку. Исключение для первого хода каждого игрока — на дублях 3–3, 4–4 и 6–6 разрешены две.</p>'+
      '<p>На занятый соперником пункт вставать нельзя, перепрыгивать можно. Нельзя закрывать шесть пунктов подряд, если ни одна шашка соперника ещё не прошла за эту преграду.</p>'+
      '<h3>Снятие и счёт</h3><p>Когда все шашки в доме, выберите шашку и нажмите «Снять». Единица снимает с пункта 24, шестёрка с 19. Если кость больше нужной, можно снять самую дальнюю от выхода шашку.</p>'+
      '<p>Победа приносит одно очко. Если соперник не снял ни одной шашки, это марс и два очка.</p>'+button('close','Понятно','check')+'</div>')
  }
  function result({me,game:g,players,paused}){
    const {winner,points}=g.result,waiting=players[me].ready||paused
    modal('result',winner===me?'Вы победили!':'Победа · '+escape(players[winner].name),
      '<p>'+(points===2?'Марс · 2 очка':'Все шашки сняты · 1 очко')+'</p>'+
      players.map(p=>'<p>'+escape(p.name)+' · '+p.score+' очк.</p>').join('')+
      button('ready',waiting?'Ждём второго игрока':'Следующая партия','arrow','primary',waiting)+
      button('leave','Выйти из комнаты',null,'textbtn'))
  }
  function history({players,game:g,me}){
    modal('history','История ходов','<div class="history nar-log">'+(g.log.length?
      g.log.slice().reverse().map(({i,dice,steps})=>{
        const position=n=>n===24?'снято':(n+(i===me?0:12))%24+1
        return '<div><b>'+escape(players[i].name)+' · '+dice.join('–')+'</b><span>'+
          (steps.map(s=>position(s.from)+' → '+position(s.to)).join(', ')||'Пропуск')+'</span></div>'
      }).join(''):'<p>Пока нет завершённых ходов.</p>')+'</div>')
  }
  return {board,rules,result,history}
}
