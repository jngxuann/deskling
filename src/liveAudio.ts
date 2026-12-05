export function createLiveAudio() {
  const context = new AudioContext()
  void context.resume().catch(() => {})
  const sources = new Set<AudioBufferSourceNode>()
  let nextStart = 0

  function clear() {
    for (const source of sources) source.stop()
    sources.clear()
    nextStart = 0
  }

  function play(data: string, mimeType: string) {
    if (context.state !== 'running') return
    const bytes = atob(data)
    const samples = Math.floor(bytes.length / 2)
    if (!samples) return
    const rate = Number(/rate=(\d+)/.exec(mimeType)?.[1] ?? 24000)
    if (rate < 8000 || rate > 48000) return

    const buffer = context.createBuffer(1, samples, rate)
    const channel = buffer.getChannelData(0)
    for (let i = 0; i < samples; i += 1) {
      const pcm = bytes.charCodeAt(i * 2) | (bytes.charCodeAt(i * 2 + 1) << 8)
      channel[i] = (pcm >= 32768 ? pcm - 65536 : pcm) / 32768
    }
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    source.onended = () => sources.delete(source)
    sources.add(source)
    const start = Math.max(context.currentTime + 0.03, nextStart)
    source.start(start)
    nextStart = start + buffer.duration
  }

  return { play, clear, close: () => { clear(); void context.close().catch(() => {}) } }
}
