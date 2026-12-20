import {AudioRecorder, loadHistory, loadAudio, save, remove, evaluate} from './practice.js'

const $ = selector => document.querySelector(selector)
const app = $('#app'), dialog = $('dialog')
const localServer = ['127.0.0.1','localhost'].includes(location.hostname) && /^\/(index\.html)?$/.test(location.pathname)
const icon = name => '<svg class="icon" aria-hidden="true"><use href="icons.svg#'+name+'"/></svg>'
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const btn = (id,label,graphic,cls='soft') => `<button class="${cls}" data-go="${id}">${graphic?icon(graphic):''}${label}</button>`
const xBtn = '<button class="iconBtn" data-go="close" aria-label="关闭">'+icon('x')+'</button>'
const clock = n => [Math.floor(n/60),Math.floor(n%60)].map(v=>String(v).padStart(2,'0')).join(':')
const date = time => new Date(time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
const pick = list => list[Math.floor(Math.random()*list.length)]
let part=1, history=[], run, draft, timer, recorder, src, toastTimer, busy=false
const audio = new Audio()
const bank = new Map()
const groups = new Map()
const topics = p => [...groups.values()].filter(list=>list[0].part===p)
const byPart = p => history.filter(h=>bank.get(h.id).part===p)
const detailOf = q => q.question.split('\n')[0]
const step = () => run.queue[run.index]
const render = html => {
  app.innerHTML=html
  window.scrollTo(0,0)
}
function toast(message) {
  clearTimeout(toastTimer)
  $('#toast').textContent=message
  $('#toast').hidden=false
  toastTimer=setTimeout(()=>$('#toast').hidden=true,3800)
}
const waitOut = async el => {
  el.classList.add('out')
  await Promise.allSettled(el.getAnimations({subtree:true}).filter(a=>a.animationName==='leave').map(a=>a.finished))
  el.classList.remove('out')
}
function modal(title,content) {
  dialog.innerHTML=`<div class="row"><h2 id="dialogTitle">${title}</h2>${xBtn}</div>${content}`
  if(!dialog.open) dialog.showModal()
}
async function close() {
  await waitOut(dialog)
  dialog.close()
}
dialog.oncancel=e=>{e.preventDefault();close()}
dialog.onclick=e=>{
  const rect=dialog.getBoundingClientRect()
  if(e.target===dialog && (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom)) close()
}

function home() {
  render($('#home').innerHTML)
  choosePart(part)
}
function choosePart(n) {
  part=n
  document.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.part)===part))
}
function choose() {
  modal('Part '+part+' · 单项练习',`
    <p>选一个话题，按顺序回答这组问题。</p>
    <button class="choice" data-go="random"><span class="stamp">${icon('shuffle')}</span><b>随机抽题<small>优先抽取还没练过的话题</small></b>${icon('arrow-right')}</button>
    <button class="choice" data-go="topics"><span class="stamp">${icon('library')}</span><b>自选话题<small>搜索中英文话题，查看上次练习时间</small></b>${icon('arrow-right')}</button>`)
}
function selectTopic() {
  modal('Part '+part+' · 自选话题',`
    <input type="search" id="search" placeholder="搜索中英文话题或英文题目" aria-label="搜索话题">
    <div class="topicList"></div><div class="actions">${btn('choose','返回','arrow-left')}</div>`)
  const search = $('#search')
  function filter() {
    const normalize=s=>s.toLowerCase().replaceAll('’',"'")
    const term=normalize(search.value.trim())
    const list=topics(part).filter(group=>group.some(q=>normalize([q.title,q.zh,q.question].join(' ')).includes(term)))
    $('.topicList').innerHTML=list.length?list.map(group=>{
      const q=group[0]
      const last=history.find(h=>bank.get(h.id).topic===q.topic)
      if(!normalize(q.title+' '+q.zh).includes(term)){
        return group.filter(x=>normalize(x.question).includes(term)).map(x=>
          `<button class="topic" data-single="${x.id}"><b>${esc(detailOf(x))}<small>${x.zh} · 第 ${x.number} 题</small></b>${icon('chevron-right')}</button>`).join('')
      }
      return `<button class="topic" data-topic="${q.topic}"><b>${esc(q.title)}<small>${q.zh} · PDF 第 ${q.page} 页</small></b>
        <span class="sub">${group.length} 题${last?'<br>'+date(last.time):''}</span>${icon('chevron-right')}</button>`
    }).join(''):'<p>没有匹配的话题，请试试其他关键词。</p>'
    $('.topicList').scrollTop=0
  }
  search.oninput=filter
  filter()
  search.focus()
}
function randomTopic(p) {
  const all=topics(p)
  const fresh=all.filter(group=>!history.some(h=>bank.get(h.id).topic===group[0].topic))
  return pick(fresh.length?fresh:all)
}
function mockIntro() {
  modal('全真模考',`<p>共约 13 分钟，每个部分单独计时。Part 1 为两组日常问答，Part 2 有 1 分钟读题准备、2 分钟陈述，Part 3 围绕同一话题追问。</p>
    <p>请先准备好麦克风。每题录完提交，完成后一起看范例和反馈。提前完成可直接进入下一部分。</p>
    ${btn('beginMock','开始计时','timer','primary dark wide')}`)
}
function startMock() {
  const a=randomTopic(1), b=pick(topics(1).filter(g=>g!==a)), c=randomTopic(2)
  start([...a.slice(0,4),...b.slice(0,4),...c,...groups.get(c[0].topic.replace('P2','P3'))],true)
}
function start(queue,mock=false) {
  run={queue,mock,index:0,results:[],deadline:null}
  showQuestion()
}
function stopSound() {
  window.speechSynthesis?.cancel()
  audio.pause()
  audio.onended=null
  if($('[data-go="sample"]')) $('[data-go="sample"]').innerHTML=icon('volume-2')+'朗读范例'
  if($('#play')) $('#play').innerHTML=icon('play')
  $('audio')?.pause()
}
function clean() {
  clearInterval(timer)
  stopSound()
  if(src) URL.revokeObjectURL(src)
  src=null
  draft=null
}
function read(text) {
  stopSound()
  if(!window.speechSynthesis) return toast('当前设备没有语音合成功能')
  const voice = new SpeechSynthesisUtterance(text)
  voice.lang='en-GB'
  voice.rate=.94
  voice.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))toast('英语朗读不可用，请检查系统语音包')}
  speechSynthesis.speak(voice)
}
function playAudio() {
  audio.play().catch(e=>{
    if(e.name==='AbortError') return
    stopSound()
    toast('音频未能播放，请重新尝试')
  })
}
function play() {
  const playing=!audio.paused
  stopSound()
  if(playing) return
  const q=step()
  audio.src='audio/'+q.id+'.mp3'
  audio.onended=stopSound
  $('#play').innerHTML=icon('pause')
  playAudio()
}
function head(label,title,extra='') {
  return `<div class="row head"><button class="iconBtn" data-go="home" aria-label="返回首页">${icon('arrow-left')}</button>
    <div><div class="eyebrow">${label}</div><h2>${title}</h2></div>${extra}</div>`
}
const steps = n => '<div class="steps">'+['听题','作答','对照'].map((s,i)=>`<span class="${n===i?'current':n>i?'done':''}"><b>${n>i?icon('check'):i+1}</b>${s}</span>`).join('')+'</div>'
function showQuestion() {
  clean()
  const q=step()
  const current = run.queue.filter(x=>x.part===q.part)
  const p2=q.part===2
  run.prep=p2
  if(p2) {
    run.deadline=Date.now()+60000
  } else if(run.mock && run.queue[run.index-1]?.part!==q.part) run.deadline=Date.now()+300000
  const info = (run.mock?'全真模考':'单项练习')+' · PART '+q.part
  const counter=run.deadline?'<strong id="count"></strong>':btn('jump','第 '+(current.indexOf(q)+1)+' / '+current.length+' 题','chevron-down')
  render(head(info,q.zh,counter)+
    (run.mock?'<div class="steps">'+[1,2,3].map(n=>`<span class="${q.part===n?'current':q.part>n?'done':''}"><b>${n}</b> Part ${n}</span>`).join('')+'</div>':steps(0))+`
    <div class="desks">
      <section class="card desk">
        <div class="row eyebrow">QUESTION ${current.indexOf(q)+1} / ${current.length}<span>PART ${q.part}</span></div>
        <div class="center">
          <button class="round" id="play" data-go="play" aria-label="播放或暂停题目">${icon('play')}</button>
          <b>点击播放题目</b><small>英式英语 · 可重复收听</small>
        </div>
        <button class="rail" data-go="reveal" aria-expanded="${p2}">${icon('eye')}显示题目文字<i></i></button>
        <div class="question shown" id="prompt" ${p2?'':'hidden'}>${esc(q.question)}${run.mock?'':sourceLink(q)}</div>
      </section>
      <section class="card desk">
        <div class="row eyebrow">YOUR TURN<span>作答</span></div>
        <div id="answer"></div>
        ${run.mock?'':`<details><summary>${icon('lightbulb')}表达提示${icon('chevron-down')}</summary>
          <div class="shown">${q.hints.map((s,i)=>btn('hint'+i,esc(s),'volume-2','hint')).join('')}</div></details>`}
      </section>
    </div>
    <div class="actions">${btn('skip',run.index===run.queue.length-1?'结束本组':'跳过本题','chevron-right','link')}</div>`)
  idleAnswer()
  if(run.deadline) {tick();timer=setInterval(tick,250)}
}
function sourceLink(q) {
  if(!localServer) return `<span class="source">广州环球教育 · 讲义第 ${q.page-6} 页</span>`
  return `<a href="questions.pdf#page=${q.page}" target="_blank" rel="noopener" class="link source">广州环球教育 · PDF 第 ${q.page} 页 ${icon('arrow-up-right')}</a>`
}
function jump() {
  modal(step().zh+' · 选择题目',`<p>点击题目切换，本组按原题号继续。</p><div class="topicList">${run.queue.map((q,i)=>{
    const latest=history.find(item=>item.id===q.id)
    return `<button class="topic" data-index="${i}"><b>${esc(detailOf(q))}<small>第 ${q.number} 题 · ${latest?date(latest.time):'未练习'}</small></b>${latest?.rating?latest.rating.score.toFixed(1):''}${icon(i===run.index?'check':'chevron-right')}</button>`
  }).join('')}</div>`)
}
function idleAnswer() {
  lockQuestion(false)
  $('#answer').innerHTML=`<div class="center">
    <button class="round dark" id="record" data-go="record" aria-label="开始录音">${icon('mic')}</button>
    <b id="status">${run.prep?'准备好后点击开始陈述':'点击麦克风开始录音'}</b>
    <div id="bars">${'<i></i>'.repeat(31)}</div>
    <small>${localServer?'录音保存在此浏览器，转写由本机处理':'录音留在此设备，首次转写需下载约 65 MB 模型'}</small>
    ${run.mock?'':btn('type','改用文字作答','pencil','link')}
  </div>`
}
function endPrep(){
  run.prep=false
  run.deadline=Date.now()+120000
  if($('#status')) $('#status').textContent='现在开始陈述，请点击录音'
}
async function tick() {
  const left=Math.max(0,Math.ceil((run.deadline-Date.now())/1000))
  $('#count').textContent=(run.prep?'准备 ':'剩余 ')+clock(left)
  if(left || busy) return
  if(dialog.open) dialog.close()
  if(run.prep) {endPrep();return}
  clearInterval(timer)
  busy=true
  try {
    if(recorder) await finishRecording()
    if(draft) await submit(true)
    else next(true)
  } catch(e) {toast(e.message)}
  finally {busy=false}
}
function showStep(n) {
  if(!run.mock) $('.steps').outerHTML=steps(n)
}
function lockQuestion(lock) {
  document.querySelectorAll('[data-go="play"],.hint,[data-go="skip"],[data-go="jump"]').forEach(b=>b.disabled=lock)
}
async function record() {
  stopSound()
  if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('请用支持麦克风的浏览器打开本机网址或 HTTPS 页面')
  const mic=new AudioRecorder()
  $('#record').disabled=true
  $('#status').textContent='请允许浏览器使用麦克风'
  try {
    await mic.start((volume,t)=>{
      $('#status').textContent='正在录音 · '+clock(t)
      const bars=$('#bars')
      bars.firstChild.style.transform='scaleY('+Math.min(8,1+volume*65)+')'
      bars.append(bars.firstChild)
    })
  } catch(e) {
    mic.destroy()
    idleAnswer()
    $('#status').textContent=e.name==='NotAllowedError'?'未获麦克风权限，请在地址栏允许后重试':'麦克风不可用，请检查设备后重试'
    return
  }
  if(run.prep) endPrep()
  recorder=mic
  showStep(1)
  lockQuestion(true)
  $('#record').disabled=false
  $('#record').classList.add('live')
  $('#record').dataset.go='stop'
  $('#record').setAttribute('aria-label','停止录音')
  $('#record').innerHTML=icon('square')
  $('.center [data-go="type"]')?.remove()
}
async function finishRecording() {
  const mic=recorder
  recorder=null
  lockQuestion(false)
  const {audio:raw, seconds, pauses}=await mic.stop()
  const blob=raw.type.startsWith('audio/webm') ? await window.ysFixWebmDuration(raw,seconds*1000,{logger:false}) : raw
  src=URL.createObjectURL(blob)
  edit({blob,seconds,pauses,text:''})
  const owner=draft
  owner.transcription=transcribe(owner)
}
async function transcribe(owner) {
  try {
    let text
    if(localServer) {
      const response=await fetch('transcribe',{method:'POST',body:owner.blob})
      if(!response.ok) throw new Error('转写服务不可用')
      text=(await response.json()).text
    } else {
      const {recognize}=await import('./recognize.js')
      text=await recognize(owner.blob,message=>{
        if(owner===draft && $('#note') && !owner.edited) $('#note').textContent=message
      })
    }
    if(!owner.edited) owner.text=text
    if(owner===draft && $('#transcript')){
      $('#transcript').value=owner.text
      $('#note').textContent=owner.edited?'已保留手动修改':text?'转写完成，可校正文字':'未识别到英语，可手动填写'
    }
  } catch(error) {
    console.error('转写失败',error)
    if(owner===draft && $('#note')) $('#note').textContent='转写不可用，可手动填写，录音仍可回放'
  }
}
function edit(answer) {
  draft=answer
  if($('[data-go="jump"]')) $('[data-go="jump"]').disabled=true
  showStep(1)
  $('#answer').innerHTML=`<div class="editor shown">
    ${src?'<audio controls src="'+src+'"></audio>':''}
    <label id="note" for="transcript">${src?'正在准备转写，可手动填写…':'输入你的英文回答'}</label>
    <textarea id="transcript" rows="5" placeholder="Type your answer here…" lang="en"></textarea>
    <div class="actions">${btn('redo',src?'重录':'返回','rotate-ccw')}${btn('submit',run.mock?'提交并继续':'提交并查看范例',null,'primary')}</div>
  </div>`
  $('#transcript').oninput=e=>{answer.text=e.target.value;answer.edited=true}
  if(src) $('audio').onplay=()=>{audio.pause();window.speechSynthesis?.cancel();$('#play').innerHTML=icon('play')}
  else $('#transcript').focus()
}
async function submit(expired=false) {
  if(!draft.blob && !draft.text.trim()) {
    if(expired) return next(true)
    return toast('请先写下英文回答')
  }
  stopSound()
  if(draft.transcription && !draft.edited){
    $('[data-go="submit"]').textContent='正在转写…'
    await draft.transcription
  }
  const q=step()
  const item={time:Date.now(),id:q.id,seconds:draft.seconds,pauses:draft.pauses,text:draft.text.trim(),mock:run.mock}
  if(run.mock) item.rating=evaluate(item.text,q.part,item.seconds,item.pauses)
  await save(item,draft.blob)
  history.unshift(item)
  run.results=run.results.filter(h=>h.id!==item.id)
  run.results.push(item)
  if(run.mock) return next(expired || Date.now()>=run.deadline)
  clearInterval(timer)
  review(item,'session')
}
function next(expired=false) {
  const part=step().part
  do {run.index++} while(expired && step()?.part===part)
  if(step()) showQuestion()
  else {
    clean()
    report()
  }
}

let reviewing, fromView
function review(item,from) {
  reviewing=item
  fromView=from
  const q=bank.get(item.id)
  const session=from==='session'
  render(head('REVIEW · PART '+q.part,q.zh)+(session?steps(2):'')+`
    <section class="card result">
      <div class="row"><b class="tag">英文示范${q.part===2?' · 片段':''}</b>${btn('sample','朗读范例','volume-2')}</div>
      <h3>${esc(q.question)}</h3>${sourceLink(q)}
      <p class="example" lang="en">${esc(q.example)}</p>
      <p class="gist">${esc(q.gist)}</p>
    </section>
    <section class="card result">
      <div class="row"><h3>我的回答</h3><span class="sub">${date(item.time)} · ${item.seconds?clock(item.seconds):'文字作答'}</span></div>
      ${src?'<audio controls src="'+src+'"></audio>':''}
      <label for="revision" class="sub">可校正文字后重新生成反馈</label>
      <textarea id="revision" rows="4" lang="en">${esc(item.text)}</textarea>
      <div class="actions">${btn('rate',item.rating?'重新评分':'生成文字评分','chart-no-axes-column','primary dark')}</div>
      <div id="feedback"></div>
    </section>
    <div class="actions">
      ${session?'':btn(from,from==='report'?'返回报告':'练习历史','arrow-left')}
      ${btn('retry','重练本题','rotate-ccw')}
      ${session?btn('next',run.index+1===run.queue.length?'完成本组':'下一题','arrow-right','primary'):btn('remove','删除记录','trash-2')}
    </div>`)
  if(src) $('audio').onplay=()=>{
    audio.pause()
    $('[data-go="sample"]').innerHTML=icon('volume-2')+'朗读范例'
  }
  $('#revision').oninput=()=>{$('#feedback').innerHTML=''}
  if(item.rating) feedback(item.rating)
}
function feedback(rating) {
  $('#feedback').innerHTML=`<div class="shown">
    <div class="rating"><b>${rating.score.toFixed(1)}</b> / 9 · 本地练习参考分</div>
    <p class="sub">依据篇幅、词形和句式等线索估算。无法判断是否切题、语法是否完全正确或发音质量，不代表雅思成绩。</p>
    ${rating.fields.map(f=>`<div class="field"><div class="row"><b>${f.label}</b><b>${f.n.toFixed(1)}</b></div>
    <meter min="0" max="9" value="${f.n}"></meter><small>${esc(f.evidence)}</small><p>${esc(f.tip)}</p></div>`).join('')}</div>`
}
async function rate() {
  const text=$('#revision').value.trim()
  const rating=evaluate(text,bank.get(reviewing.id).part,reviewing.seconds,reviewing.pauses)
  if(!rating) return toast('请至少写 10 个英文单词，包含 5 个不同的词')
  Object.assign(reviewing,{text,rating})
  await save(reviewing)
  feedback(rating)
  $('[data-go="rate"]').innerHTML=icon('chart-no-axes-column')+'重新评分'
  $('#feedback').scrollIntoView({block:'start'})
}
function rows(items) {
  return items.map(h=>{
    const q=bank.get(h.id)
    return `<button class="choice entry" data-entry="${h.time}"><span><small>Part ${q.part} · ${q.zh} · ${h.mock?'模考':'单项'} · ${date(h.time)}</small>${esc(detailOf(q))}</span>
    <strong>${h.rating?h.rating.score.toFixed(1):h.seconds?clock(h.seconds):'文字'}</strong>${icon('chevron-right')}</button>`
  }).join('')
}
function report() {
  clean()
  const list=run.results
  render(head('SESSION REPORT',run.mock?'模考报告':'本组练习')+`
    <section class="card result"><h3>已提交 ${list.length} / ${run.queue.length} 题</h3>
      <p>${list.length?'点开任意一题，回听录音、对照范例和查看文字反馈。':'本组还没有作答记录。'}</p>
      <div id="report">${rows(list)}</div>
      <div class="actions">${btn('home','返回首页','arrow-left')}${btn('again','再练一遍','rotate-ccw','primary')}</div></section>`)
}
function historyView() {
  render(head('PRACTICE HISTORY','练习历史')+`
    <section class="card result"><div class="parts" role="group" aria-label="历史记录筛选">
      ${['全部','Part 1','Part 2','Part 3'].map((name,i)=>`<button data-filter="${i}" aria-pressed="${!i}">${name}</button>`).join('')}
    </div><div id="entries"></div></section>`)
  filterHistory(0)
}
function filterHistory(n) {
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.filter)===n))
  const list=n?byPart(n):history
  $('#entries').innerHTML=list.length?rows(list):'<p>还没有练习记录。提交回答后，可以在这里回听和复盘。</p>'+btn('home','去练习','arrow-right','link')
}
function progress() {
  const count=items=>new Set(items.map(h=>h.id)).size
  render(head('MY PROGRESS','我的学习')+`
    <section class="card result">
      <div class="stats">
        <div><b>${count(history)}</b>练过的题目</div>
        <div><b>${history.length}</b>提交次数</div>
        <div><b>${clock(history.reduce((sum,h)=>sum+h.seconds,0))}</b>录音时长</div>
      </div>
      ${[1,2,3].map(n=>{
        const list=byPart(n),rated=list.filter(h=>h.rating),total=topics(n).flat().length
        const average=rated.length?(rated.reduce((sum,h)=>sum+h.rating.score,0)/rated.length).toFixed(1):'暂无评分'
        return `<div class="field"><div class="row"><h3>Part ${n}</h3><b>${count(list)} / ${total} 题</b></div>
          <progress max="${total}" value="${count(list)}"></progress>
          <div class="row"><span class="sub">文字平均分 · ${average}</span>${btn('part'+n,'去练习','arrow-right','link')}</div></div>`
      }).join('')}
      <p class="sub">仅统计当前浏览器的记录。清除本站数据会同时删除录音和进度。</p>
    </section><div class="actions">${btn('history','查看练习历史','history','primary dark')}</div>`)
}
let pending
function navigate(to) {
  clean()
  run=null
  reviewing=null
  const pages={home,history:historyView,progress}
  pages[to]()
}
async function action(b) {
  if(b.dataset.part) return choosePart(Number(b.dataset.part))
  if(b.dataset.filter) return filterHistory(Number(b.dataset.filter))
  if(b.dataset.topic){await close();return start(groups.get(b.dataset.topic))}
  if(b.dataset.single){await close();return start([bank.get(b.dataset.single)])}
  if(b.hasAttribute('data-index')){await close();run.index=Number(b.dataset.index);return showQuestion()}
  if(b.dataset.entry) {
    const from=$('#report')?'report':'history'
    const item=history.find(h=>h.time===Number(b.dataset.entry))
    clean()
    if(item.seconds) src=URL.createObjectURL(await loadAudio(item.time))
    return review(item,from)
  }
  const id=b.dataset.go
  if(['home','history','progress'].includes(id)) {
    if(recorder || (draft && $('#answer') && (draft.blob || draft.text))) {
      pending=id
      return modal('离开本题？','<p>尚未提交的回答将丢失，已提交的记录会保留。</p><div class="actions">'+btn('close','继续作答')+btn('exit','离开',null,'primary')+'</div>')
    }
    await waitOut(app)
    return navigate(id)
  }
  if(id.startsWith('hint')) return read(step().hints[Number(id.slice(4))])
  if(id.startsWith('part')) {part=Number(id.slice(4));return choose()}
  switch(id) {
    case 'exit': recorder?.destroy();recorder=null;await close();navigate(pending);break
    case 'close': await close();break
    case 'choose': choose();break
    case 'topics': selectTopic();break
    case 'jump': jump();break
    case 'random': await close();start(randomTopic(part));break
    case 'mock': mockIntro();break
    case 'beginMock': await close();startMock();break
    case 'play': play();break
    case 'reveal':
      $('#prompt').hidden=!$('#prompt').hidden
      b.setAttribute('aria-expanded',String(!$('#prompt').hidden))
      break
    case 'type': stopSound();if(run.prep) endPrep();edit({seconds:0,text:''});break
    case 'record': await record();break
    case 'stop': await finishRecording();break
    case 'redo':
      if(src) URL.revokeObjectURL(src)
      draft=null;src=null;idleAnswer();break
    case 'submit': await submit();break
    case 'skip':
      if(draft?.blob || draft?.text){
        modal('跳过本题？','<p>这次回答还没有提交，跳过后将不保留。</p><div class="actions">'+btn('close','继续作答')+btn('discard','跳过',null,'primary')+'</div>')
      } else next()
      break
    case 'discard': await close();next();break
    case 'next': next();break
    case 'sample': {
      const playing=!audio.paused
      stopSound()
      if(!playing){
        audio.src='audio/'+reviewing.id+'-answer.mp3'
        audio.onended=stopSound
        playAudio()
        b.innerHTML=icon('pause')+'停止朗读'
      }
      break
    }
    case 'rate': await rate();break
    case 'retry':
      if(fromView==='session') showQuestion()
      else start([bank.get(reviewing.id)])
      break
    case 'again': start(run.queue,run.mock);break
    case 'report': report();break
    case 'remove':
      modal('删除这次回答？','<p>将同时删除录音、文字和评分，无法恢复。</p><div class="actions">'+btn('close','取消')+btn('confirmRemove','确认删除',null,'primary')+'</div>')
      break
    case 'confirmRemove':
      await remove(reviewing.time)
      history=history.filter(h=>h.time!==reviewing.time)
      await close()
      if(fromView==='report'){
        run.results=run.results.filter(h=>h.time!==reviewing.time)
        report()
      } else navigate('history')
      break
  }
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button')
  if(!b || busy) return
  busy=true
  try {await action(b)}
  catch(error){console.error(error);toast(error.message)}
  finally {busy=false}
})
window.addEventListener('pagehide',()=>{recorder?.destroy();stopSound()})
async function init(){
  const data=await (await fetch('bank.json')).json()
  for(const q of data) {
    bank.set(q.id,q)
    if(!groups.has(q.topic)) groups.set(q.topic,[])
    groups.get(q.topic).push(q)
  }
  history=(await loadHistory()).reverse()
  home()
}
init().catch(error=>{
  console.error(error)
  render('<p>未能载入题库或练习记录，请通过启动脚本打开网站并允许浏览器使用本地存储。</p>')
})
