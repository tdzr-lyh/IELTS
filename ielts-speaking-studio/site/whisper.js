import {env, pipeline} from './runtime/transformers.min.js'

const runtime = new URL('./runtime/', import.meta.url)
env.allowRemoteModels = false
env.allowLocalModels = true
env.localModelPath = runtime.pathname
env.backends.onnx.wasm.wasmPaths = runtime.href
env.backends.onnx.wasm.numThreads = 1

let transcriber
self.onmessage = async ({data}) => {
  try {
    if (!transcriber) {
      transcriber = await pipeline('automatic-speech-recognition', 'whisper-tiny.en', {
        device:'wasm', dtype:'q8'
      })
    }
    self.postMessage({status:'正在浏览器内转写，可手动填写…'})
    const {text} = await transcriber(data, {chunk_length_s:30, stride_length_s:5})
    self.postMessage({text:text.trim()})
  } catch (error) {
    self.postMessage({error:error.message})
  }
}
