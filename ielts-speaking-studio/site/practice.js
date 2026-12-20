// Adapted from TuuuuTuu/ielts-speaking-practice, src/recording/recorder.js (MIT).
export class AudioRecorder {
  async start(onLevel) {
    this.stream = await navigator.mediaDevices.getUserMedia({audio:true})
    this.recorder = new MediaRecorder(this.stream)
    this.chunks = []
    this.recorder.ondataavailable = event => {
      if (event.data.size) this.chunks.push(event.data)
    }
    this.ctx = new AudioContext()
    const analyser = this.ctx.createAnalyser()
    this.ctx.createMediaStreamSource(this.stream).connect(analyser)
    const data = new Float32Array(analyser.fftSize)
    this.startTime = performance.now()
    this.pauses = 0
    let lastVoice
    this.recorder.start(1000)
    this.timer = setInterval(() => {
      analyser.getFloatTimeDomainData(data)
      const volume = Math.sqrt(data.reduce((s,v) => s+v*v,0) / data.length)
      const now = performance.now()
      if (volume > .015) {
        if (lastVoice !== undefined && now-lastVoice >= 1000) this.pauses++
        lastVoice = now
      }
      onLevel(volume, (now-this.startTime)/1000)
    },80)
  }
  stop() {
    return new Promise((resolve,reject) => {
      const seconds = (performance.now()-this.startTime)/1000
      this.recorder.onstop = () => {
        const audio = new Blob(this.chunks,{type:this.recorder.mimeType})
        this.destroy()
        if (!audio.size) reject(new Error('没有录到声音，请再试一次'))
        else resolve({audio,seconds,pauses:this.pauses})
      }
      this.recorder.stop()
    })
  }
  destroy() {
    clearInterval(this.timer)
    this.stream?.getTracks().forEach(track => track.stop())
    this.ctx?.close()
  }
}

const database = new Promise((resolve, reject) => {
  const request = indexedDB.open('ielts-speaking-lab',1)
  request.onupgradeneeded = () => {
    request.result.createObjectStore('answers',{keyPath:'time'})
    request.result.createObjectStore('audio')
  }
  request.onerror = () => reject(request.error)
  request.onsuccess = () => resolve(request.result)
})

async function transaction(mode, run) {
  const db = await database
  return new Promise((resolve,reject) => {
    const tx = db.transaction(['answers','audio'],mode)
    const request = run(tx.objectStore('answers'),tx.objectStore('audio'))
    tx.oncomplete = () => resolve(request?.result)
    tx.onabort = () => reject(tx.error)
  })
}
export const loadHistory = () => transaction('readonly', store => store.getAll())
export const loadAudio = time => transaction('readonly', (_,audio) => audio.get(time))
export const remove = time => transaction('readwrite', (store,audio) => {
  store.delete(time)
  audio.delete(time)
})
export const save = (item,blob) => transaction('readwrite',(store,audio) => {
  store.put(item)
  if (blob) audio.put(blob,item.time)
})

const half = value => Math.round(value * 2) / 2
export function evaluate(text, part, seconds, pauses) {
  const words = text.toLowerCase().match(/[a-z]+(?:['’][a-z]+)?/g) ?? []
  const count = words.length
  if (count < 10 || new Set(words).size < 5) return null
  const target = [0,35,160,65][part]
  const amount = Math.min(1,count/target)
  const rate = seconds > 0 ? Math.round(60*count/seconds) : null
  const reasons = /\b(because|so|since|as a result|that meant|which means|that's why)\b/i.test(text)
  const detail = /\b(for example|for instance|such as|like|once|last|when|yesterday|one day|especially|in my case)\b/i.test(text)
  const repeats = (text.match(/\b(um+|uh+|erm+|ah+|you know)\b|\b([a-z]+)\s+\2\b/gi) ?? []).length
  const links = (text.match(/\b(and|but|so|then|however|although|instead|because|first|when|if|whereas)\b/gi) ?? []).length
  const vocab = words.filter(w=>w.length>=4)
  const distinct = new Set(vocab).size
  const structures = new Set(words.filter(w=>/^(when|if|although|while|because|who|whose|which|unless|until|since|whereas|before|after|whenever)$/.test(w))).size
  const agreement = text.match(/\b(he|she|it) (are|have|do|go)\b|\b(they|we|you) (is|has|was)\b|\bi (is|has|are)\b/i)
  const gaps = Number.isInteger(pauses) ? ' · 约 '+pauses+' 处超过 1 秒的低音量间隔' : ''
  const fields = [
    ['内容展开',3+amount*2.5+Number(reasons)+Number(detail),
      count+' 词 · '+(reasons?'有因果线索':'未识别出明确因果词')+' · '+(detail?'有举例或细节线索':'可补一个具体场景'),
      !reasons?'用 because 补一句为什么，再说它对你有什么影响。':!detail?'试着用 For instance 引出一次亲身经历。':'回听结尾，检查这个例子是否直接回应了问题。'],
    ['流畅与衔接',Math.max(2,4+amount*2+Math.min(1.5,links*.5)-Math.min(2,repeats*.5)-(rate && (rate<75||rate>195)?1:0)),
      (rate ? rate+' 词/分钟 · ':'')+links+' 处连接词 · '+repeats+' 处填充词或连续重复'+gaps,
      pauses>=2?'回听较长的停顿，把卡住的短语单独说一遍，再连回原句。':repeats?'重复起句时停一拍，先想好下一个关键词再说。':links<2?'把两句短句用 but 或 so 连起来，说明转折或结果。':'注意连接词前后的停顿，尽量在一个意思说完时换气。'],
    ['词汇变化',3+Math.min(3,distinct/Math.sqrt(count)*1.6)+amount*1.5,
      vocab.length+' 个至少 4 个字母的单词中有 '+distinct+' 个不同词形',
      '选一个宽泛的词换成具体表达，例如把 good 换成 practical 或 rewarding。'],
    ['句式变化',3.5+2*amount+Math.min(2,structures*.8)-(agreement?1:0),
      structures+' 种从句标记'+(agreement?' · 检查 “'+agreement[0]+'” 的主谓搭配':''),
      agreement?'核对这处主语和动词的单复数，确认转写有没有听错。':structures<2?'试着加一个 when 描述时间，或用 although 介绍另一面。':'检查每个从句是否都有完整的主语和谓语。']
  ].map(([label,n,evidence,tip])=>({label,n:half(n),evidence,tip}))
  return {score:half(fields.reduce((sum,x)=>sum+x.n,0)/fields.length),fields}
}
