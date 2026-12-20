let worker
let pending

// A new take supersedes an unfinished one. Keep the loaded model between questions.
export async function recognize(blob, status) {
  if (pending) pending.abort()
  const decoder = new OfflineAudioContext(1, 1, 16000)
  const audio = await decoder.decodeAudioData(await blob.arrayBuffer())
  const pcm = audio.getChannelData(0)
  if (!worker) {
    status('正在加载英语转写模型，首次约 65 MB…')
    worker = new Worker(new URL('./whisper.js', import.meta.url), {type:'module'})
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => fail('转写超时'), 120000)
    function fail(reason) {
      clearTimeout(timer)
      worker.terminate()
      worker = pending = null
      reject(new Error(reason))
    }
    pending = {abort: () => fail('已开始新的录音')}
    worker.onerror = e => fail(e.message)
    worker.onmessage = ({data}) => {
      if (data.error) return fail(data.error)
      if (data.status) return status(data.status)
      clearTimeout(timer)
      pending = null
      resolve(data.text)
    }
    worker.postMessage(pcm, [pcm.buffer])
  })
}
