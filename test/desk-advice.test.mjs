import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import sharp from 'sharp'

test('sends a desk photo to the image-capable Gemini Interactions API', async (context) => {
  process.env.GEMINI_API_KEY = 'offline-test-key'
  process.env.GEMINI_MODEL = 'gemini-4-hydrogen'

  const nativeFetch = globalThis.fetch
  const advice = { kind: 'adjustment', message: 'Pull your laptop a little closer.' }
  const fetchMock = context.mock.method(globalThis, 'fetch', async (input, init) => {
    const request = new Request(input, init)
    const url = new URL(request.url)
    if (url.hostname !== 'generativelanguage.googleapis.com') return nativeFetch(input, init)
    assert.equal(url.pathname, '/v1beta/interactions')
    assert.equal(request.method, 'POST')
    const body = await request.json()
    assert.equal(body.model, 'gemini-4-hydrogen')
    assert.equal(body.store, false)
    assert.match(body.input[0].text, /Laptop only/)
    assert.equal(body.input[1].type, 'image')
    assert.equal(body.input[1].mime_type, 'image/jpeg')
    assert.equal(Buffer.from(body.input[1].data, 'base64').subarray(0, 3).toString('hex'), 'ffd8ff')
    return Response.json({
      status: 'completed',
      steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(advice) }] }],
    })
  })

  const { app } = await import('../server/index.js')
  const server = app.listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#e5ede2' } }).png().toBuffer()
  const upload = new FormData()
  upload.set('photo', new Blob([png], { type: 'image/png' }), 'test.png')
  upload.set('constraints', '["Laptop only"]')

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/desk-advice`, { method: 'POST', body: upload })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), advice)
  const requests = fetchMock.mock.calls.filter(({ arguments: [input] }) =>
    new URL(input.url ?? input).hostname === 'generativelanguage.googleapis.com')
  assert.equal(requests.length, 1)
})
