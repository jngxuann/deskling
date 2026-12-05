export async function openLiveMicrophone(
  signal: AbortSignal,
  sendAudio: (audio: { data: string; mimeType: string }) => void,
  onDisconnected: () => void,
) {
  if (signal.aborted) return
  let context: AudioContext
  try { context = new AudioContext({ sampleRate: 16000 }) }
  catch { context = new AudioContext() }

  let stream: MediaStream | undefined
  let source: MediaStreamAudioSourceNode | undefined
  let worklet: AudioWorkletNode | undefined
  function stop() {
    if (worklet) {
      worklet.port.onmessage = null
      worklet.disconnect()
      worklet.port.close()
    }
    source?.disconnect()
    stream?.getTracks().forEach((track) => track.stop())
    void context.close().catch(() => {})
  }
  signal.addEventListener('abort', stop, { once: true })

  try {
    if (!context.audioWorklet) throw new Error('Microphone capture is unavailable')
    const resume = context.resume().then(() => true, () => false)
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    })
    if (signal.aborted) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    for (const track of stream.getAudioTracks()) {
      track.addEventListener('ended', onDisconnected, { once: true, signal })
    }
    await context.audioWorklet.addModule('/live-microphone.js')
    if (signal.aborted) return
    if (!(await resume) && !signal.aborted) throw new Error('Microphone audio could not start')
    if (signal.aborted) return

    source = context.createMediaStreamSource(stream)
    worklet = new AudioWorkletNode(context, 'deskling-microphone', { channelCount: 1, channelCountMode: 'explicit' })
    worklet.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
      if (signal.aborted) return
      sendAudio({
        data: btoa(String.fromCharCode(...new Uint8Array(data))),
        mimeType: `audio/pcm;rate=${context.sampleRate}`,
      })
    }
    worklet.addEventListener('processorerror', onDisconnected, { once: true, signal })
    source.connect(worklet).connect(context.destination)
  } catch (error) {
    if (signal.aborted) return
    signal.removeEventListener('abort', stop)
    stop()
    throw error
  }
}
