import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

test('packages microphone audio into 40 ms chunks of signed little-endian PCM', async () => {
  const source = await readFile(new URL('../public/live-microphone.js', import.meta.url), 'utf8')
  let Processor
  const chunks = []
  runInNewContext(source, {
    AudioWorkletProcessor: class {
      port = { postMessage: (buffer) => chunks.push(Buffer.from(buffer)) }
    },
    sampleRate: 16000,
    registerProcessor: (name, constructor) => {
      assert.equal(name, 'deskling-microphone')
      Processor = constructor
    },
  })
  const worklet = new Processor()
  worklet.process([])
  worklet.process([[Float32Array.of(0, -1, 1, 1.5, -1.5)]])
  assert.equal(chunks.length, 0)
  worklet.process([[new Float32Array(635)]])
  assert.equal(chunks.length, 1)
  assert.equal(chunks[0].length, 1280)
  const decoded = Array.from({ length: 5 }, (_, index) => chunks[0].readInt16LE(index * 2))
  assert.deepEqual(decoded, [0, -32768, 32767, 32767, -32768])
})
