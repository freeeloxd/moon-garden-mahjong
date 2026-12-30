import http from 'node:http'
import {readFileSync} from 'node:fs'
import {randomBytes,randomInt} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {WebSocketServer, WebSocket} from 'ws'
import {tables} from './tables.js'

const files=new Map()
function load(url,type,path='public'+url){
  files.set(url,{type,data:readFileSync(new URL('./'+path,import.meta.url))})
}
load('/','text/html; charset=utf-8','public/index.html')
load('/style.css','text/css')
load('/hub.css','text/css')
load('/ward.css','text/css')
load('/reversi.css','text/css')
load('/reversi.jpg','image/jpeg')
load('/ward.jpg','image/jpeg')
load('/nardy.jpg','image/jpeg')
for(const js of ['reversi','reversi-rules','ward','app','tiles','icons','points','hub','backgammon']) load('/'+js+'.js','text/javascript')
load('/lake.jpg','image/jpeg')
load('/garden.jpg','image/jpeg')
load('/mark.svg','image/svg+xml')
for(const font of ['prata','onest']) {
  for(const lang of ['cyrillic','latin']) for(const weight of (font==='prata'?[400]:[400,600])) {
    const file=font+'-'+lang+'-'+weight+'-normal.woff2'
    load('/'+file,'font/woff2','node_modules/@fontsource/'+font+'/files/'+file)
  }
}
function serve(req,res) {
  const path=req.url.split('?')[0]
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' ws: wss:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
  if (path==='/healthz') return res.writeHead(200).end('ok')
  const file=files.get(path)
  if(!file || !['HEAD','GET'].includes(req.method)) return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':file.type,'Content-Length':file.data.length,
    'Cache-Control':/woff2|jpg/.test(path)?'public, max-age=86400':'no-cache'})
  res.end(file.data)
}

const bot=name=>({name,bot:true,score:0})
const empty=()=>({name:'',score:0})
const pause=r=>r.players.some(p=>!p.bot && !p.ws)
const send=(ws,data)=>{if(ws?.readyState===WebSocket.OPEN) ws.send(JSON.stringify(data))}
const error=(ws,error,fatal=false)=>send(ws,{error,fatal})
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')

export function createServer({pace=1,dealRound=tables.mahjong.start}={}) {
  const rooms=new Map()
  const server=http.createServer(serve)
  const wss=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false})
  server.on('upgrade',(req,socket,head)=>{
    let ok=req.url==='/play' && wss.clients.size<600
    try { if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host) ok=false }
    catch { ok=false }
    if(!ok) return socket.destroy()
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws))
  })

  function dispose(r) {
    clearTimeout(r.timer)
    rooms.delete(r.code)
  }

  function publish(r) {
    clearTimeout(r.timer)
    r.touch=Date.now()
    const g=r.game
    if(g?.phase==='done' && !r.counted) {
      if(g.result.winner!=null) r.players[g.result.winner].score+=g.result.points
      r.counted=true
    }
    const players=r.players.map(p=>({name:p.name,bot:!!p.bot,online:!!(p.bot||p.ws),
      score:p.score,ready:!!(p.bot||p.ready)}))
    const paused=pause(r)
    for(const [i,p] of r.players.entries()) if(p.ws) {
      send(p.ws,{kind:r.kind,code:r.code,solo:r.solo,me:i,host:r.host,token:p.token,players,paused,
        game:g?r.table.view(g,i):null,seq:r.seq})
    }
    if (!g || paused || g.phase==='done') return
    const later=(ms,fn)=>{r.timer=setTimeout(()=>{if(fn()!==false) r.seq++;publish(r)},ms*pace)}
    const job=r.table.next(g,players)
    if(job) later(...job)
  }

  function start(r) {
    const startRound=r.kind==='mahjong'?dealRound:r.table.start
    const round=(r.game?.round||0)+1
    r.game=r.kind==='ward'?startRound(round,r.checkpoint):startRound(round)
    delete r.checkpoint
    r.seq++
    r.counted=false
    for(const p of r.players) p.ready=false
  }

  function leave(ws,explicit) {
    const r=ws.room, i=ws.seat
    if(!r || r.players[i].ws!==ws) return
    ws.room=null
    const p=r.players[i]
    p.ws=null
    if(explicit) {
      r.players[i]=r.game?{...bot(r.kind==='ward'?'':'Хару'),score:p.score}:empty()
      if(r.host===i) r.host=r.players.findIndex((p,j)=>j!==i && !p.bot)
      if(!r.players.some(p=>p.token)) return dispose(r)
      if(r.game?.phase==='done' && r.players.every(p=>p.bot||p.ready)) start(r)
    }
    publish(r)
  }

  function enter(ws,msg) {
    let r=typeof msg.code==='string' && rooms.get(msg.code.toUpperCase())
    let i=2
    const name=typeof msg.name==='string'?Array.from(msg.name.replace(/[\p{C}<>]/gu,'').trim()).slice(0,16).join(''):''
    if(msg.type==='resume') {
      if(!r) return error(ws,'Комната уже закрыта. Создайте новую.',true)
      i=r.players.findIndex(p=>p.token && p.token===msg.token)
      if(i<0) return error(ws,'Место за столом уже занято.',true)
      const prev=r.players[i].ws
      if(prev) {prev.room=null;prev.close(4001,'replaced')}
    } else {
      if(!name) return error(ws,'Укажите имя для игры.')
      if(msg.type==='create') {
        if(rooms.size>=300) return error(ws,'Все столы заняты. Попробуйте позже.')
        let key
        do {key=code()} while(rooms.has(key))
        const kind=msg.kind??'mahjong'
        if(typeof kind!=='string' || !Object.hasOwn(tables,kind)) return error(ws,'Игра не найдена.')
        const table=tables[kind],solo=msg.solo===true
        const players=table.seats.map((name,j)=>name?bot(name):solo&&j?bot(table.training):empty())
        r={code:key,kind,table,host:0,solo,players,seq:0}
        if(kind==='ward') r.checkpoint=msg.checkpoint
        rooms.set(key,r)
        i=0
      } else {
        if(!r) return error(ws,'Комната не найдена. Проверьте код.')
        i=r.players.findIndex(p=>!p.name)
        if(r.game || i<0) return error(ws,'В комнате нет свободных мест.')
      }
      r.players[i]={name,score:0,token:randomBytes(24).toString('hex')}
      if(r.solo) start(r)
    }
    ws.room=r
    ws.seat=i
    r.players[i].ws=ws
    publish(r)
  }

  function handle(ws,msg) {
    const r=ws.room,i=ws.seat
    if(!r) {
      if(['create','join','resume'].includes(msg.type)) enter(ws,msg)
      return
    }
    if(msg.type==='leave') {leave(ws,true);send(ws,{left:true});return}
    if(pause(r)) return error(ws,'Ждём второго игрока.')
    if(msg.type==='start' && r.host===i && !r.game) start(r)
    else if(msg.type==='ready' && r.game?.phase==='done') {
      r.players[i].ready=true
      if(r.players.every(p=>p.bot||p.ready)) start(r)
    } else if(msg.type==='play' && r.game && msg.seq===r.seq) {
      const played=r.table.play(r.game,i,msg)
      if(!played) return error(ws,'Действие уже недоступно.')
      if(played!=='answer') r.seq++
    } else return error(ws,'Действие уже недоступно.')
    publish(r)
  }
  wss.on('connection',ws=>{
    ws.alive=true
    ws.budget=40
    ws.on('error',()=>ws.terminate())
    ws.on('pong',()=>{ws.alive=true})
    ws.on('close',()=>leave(ws,false))
    ws.on('message',raw=>{
      if(--ws.budget<0) return ws.close(1008)
      let msg
      try {msg=JSON.parse(raw.toString())} catch {return ws.close(1007)}
      if(msg && typeof msg==='object') handle(ws,msg)
    })
  })
  let ticks=0
  const loop=setInterval(()=>{
    ticks++
    for(const ws of wss.clients) {
      ws.budget=40
      if(ticks%5===0) {
        if(!ws.alive) ws.terminate()
        else {ws.alive=false; ws.ping()}
      }
    }
    for(const r of rooms.values()) if(Date.now()-r.touch>30*60*1000 && !r.players.some(p=>p.ws)) dispose(r)
  },5000)
  server.on('close',()=>{clearInterval(loop); for(const r of rooms.values()) dispose(r)})
  return server
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  createServer().listen(Number(process.env.PORT)||3100,'0.0.0.0',()=>console.log('Moon Garden listening'))
