import {icon} from './icons.js'

export const games={
  mahjong:{title:'Маджонг',art:'/garden.jpg',seats:'2 игрока',mode:'2 бота',practice:'Тренировка с ботами'},
  nardy:{title:'Длинные нарды',art:'/nardy.jpg',seats:'2 игрока',mode:'Можно с ботом',practice:'Сыграть с ботом'},
  ward:{title:'Тихий корпус',art:'/ward.jpg',seats:'1–2 игрока',mode:'Квест',symbol:'book',practice:'Играть одному'},
  reversi:{title:'Реверси',art:'/reversi.jpg',seats:'2 игрока',mode:'Можно с ботом',practice:'Сыграть с ботом'}
}

export function catalog(ornament) {
  return '<section class="library">'+ornament+'<h1>Во что сыграем?</h1><div class="shelf">'+
    Object.entries(games).map(([id,g])=>
      '<button class="cover" data-game="'+id+'"><img alt="" src="'+g.art+'">'+
      '<span class="caption"><span class="game-name">'+g.title+'</span>'+
      '<span class="meta"><span>'+icon('group')+g.seats+'</span><em></em><span>'+icon(g.symbol||'bot')+g.mode+'</span></span></span>'+
      '<span class="open-game">'+icon('arrow')+'</span></button>').join('')+'</div></section>'
}
