const winds=['Восток','Юг','Запад','Север','Красный дракон','Зелёный дракон','Белый дракон']
const suits=['Круги','Бамбук','Символы']
const nums='一二三四五六七八九'
const red='#aa3026',green='#006451',blue='#163b5a'
const pos=[
  [[12,18]],[[12,10],[12,26]],[[5,9],[12,18],[19,27]],
  [[6,10],[18,10],[6,26],[18,26]],[[6,9],[18,9],[12,18],[6,27],[18,27]],
  [[6,8],[18,8],[6,18],[18,18],[6,28],[18,28]],
  [[5,7],[12,10],[19,13],[6,20],[18,20],[6,29],[18,29]],
  [7,14,22,29].flatMap(y=>[[6,y],[18,y]]),
  [9,18,27].flatMap(y=>[[4,y],[12,y],[20,y]])
]
export function tileName(t) {
  return t>=27?winds[t-27]:suits[Math.floor(t/9)]+' · '+(t%9+1)
}
function glyph(text,x,y,size,color) {
  return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" text-anchor="middle" font-weight="bold" font-family="Kaiti SC, STKaiti, KaiTi, Noto Serif CJK SC, serif">'+text+'</text>'
}
function art(t){
  const n=t%9+1
  let str=''
  if(t===33) str='<rect x="3" y="7" width="18" height="22" rx="2" fill="none" stroke="'+blue+'" stroke-width="2.3"/><rect x="6" y="10" width="12" height="16" fill="none" stroke="'+blue+'"/>'
  else if(t>=27) str=glyph('東南西北中發'[t-27],12,26,23,t===31?red:t===32?green:blue)
  else if(t>=18) str=glyph(nums[n-1],12,16,15,blue)+glyph('萬',12,31,16,red)
  else if(t===9) str='<path d="M15 10Q5 3 7 16Q2 26 6 31L10 26 19 31 16 22Q22 17 12 14Z" fill="'+green+'"/><path d="M10 15Q12 21 17 20M9 17 7 24" fill="none" stroke="#fff1cd"/><circle cx="12" cy="10" r="3.8" fill="'+red+'"/><path d="M15 9l6 2-6 1" fill="'+blue+'"/><circle cx="13" cy="9" r="1" fill="white"/>'
  else str=pos[n-1].map(([x,y],j)=>{
    const color=t<9?(n===5&&j===2?red:n===1?red:[blue,green,red][n>5?Math.min(2,Math.floor(j/(n/3))):j%2]):(n%2 && j===Math.floor(n/2)?red:green)
    if(t>=9) return '<g transform="translate('+x+' '+y+') scale('+(n<=4?1.18:n>6?.78:.93)+')" fill="'+color+'"><rect x="-2.2" y="-4.2" width="4.4" height="8.4" rx="1"/><path stroke="'+color+'" stroke-width="1.4" d="M-3-3h6M-3 3h6M-3 0h6"/><path stroke="#fff5d6" stroke-width=".65" d="M-1-2v1m0 2v1"/></g>'
    const r=n===1?10:n===2?6.7:n>=7?3.5:n===3?4.8:4.4
    return '<g transform="translate('+x+' '+y+') scale('+r/5+')"><circle r="5" fill="'+color+'"/><circle r="3" fill="none" stroke="#fff2cb" stroke-width=".9"/><circle r="1" fill="#fff2cb"/></g>'
  }).join('')
  const corner=t<27?n:['В','Ю','З','С','К','З','Б'][t-27]
  const ink=t<27?[blue,green,red][Math.floor(t/9)]:t===31?red:t===32?green:blue
  return '<svg viewBox="0 0 30 40" aria-hidden="true"><g transform="translate(4 5) scale(.91)">'+str+'</g><text x="1.5" y="7" fill="'+ink+'" font-family="Onest, sans-serif" font-weight="600" font-size="7.5">'+corner+'</text></svg>'
}
const graphics=Array.from({length:34},(_,i)=>art(i))
export function tile(t,cls='',index=null) {
  const name=tileName(t)
  const tag=index==null?'span':'button'
  return '<'+tag+' title="'+name+'" aria-label="'+name+'" class="tile '+cls+'" '+(index==null?'':'data-tile="'+index+'"')+'>'+graphics[t]+'</'+tag+'>'
}
export const tiles=values=>values.map(t=>tile(t)).join('')
