class DesklingMicrophone extends AudioWorkletProcessor {
  constructor() {
    super()
    this.chunk = new DataView(new ArrayBuffer(Math.round(sampleRate * 0.04) * 2))
    this.offset = 0
  }

  process(inputs) {
    const channel = inputs[0]?.[0]
    if (!channel) return true

    for (const sample of channel) {
      const limited = Math.max(-1, Math.min(1, sample))
      this.chunk.setInt16(this.offset, limited * (limited < 0 ? 32768 : 32767), true)
      this.offset += 2
      if (this.offset === this.chunk.byteLength) {
        const buffer = this.chunk.buffer
        this.chunk = new DataView(new ArrayBuffer(buffer.byteLength))
        this.offset = 0
        this.port.postMessage(buffer, [buffer])
      }
    }
    return true
  }
}

registerProcessor('deskling-microphone', DesklingMicrophone)
