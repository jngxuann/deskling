import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'

test('issues a short-lived, single-use Live credential without returning the server key', async (context) => {
  process.env.GEMINI_API_KEY = 'offline-test-key'
  process.env.GEMINI_LIVE_MODEL = 'gemini-4-live'
  const credentials = 'auth_tokens/offline-live'
  const nativeFetch = globalThis.fetch
  const upstream = context.mock.method(globalThis, 'fetch', async (input, init) => {
    const request = new Request(input, init)
    const url = new URL(request.url)
    if (url.hostname !== 'generativelanguage.googleapis.com') return nativeFetch(input, init)
    assert.equal(url.pathname, '/v1beta/auth_tokens')
    assert.equal(request.method, 'POST')
    const body = await request.json()
    assert.equal(body.uses, 1)
    assert.ok(Date.parse(body.newSessionExpireTime) - Date.now() <= 60_000)
    assert.ok(Date.parse(body.expireTime) - Date.now() <= 300_000)
    const config = body.bidiGenerateContentSetup
    assert.equal(config.model, 'models/gemini-4-live')
    assert.deepEqual(config.generationConfig.responseModalities, ['AUDIO'])
    assert.deepEqual(config.outputAudioTranscription, {})
    assert.match(config.systemInstruction.parts[0].text, /desk setup/)
    return Response.json({ name: credentials })
  })

  const { app } = await import('../server/index.js')
  const server = app.listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve) => server.close(resolve)))
  await once(server, 'listening')
  const url = `http://127.0.0.1:${server.address().port}/api/live/token`
  const blocked = await fetch(url, { method: 'POST' })
  assert.equal(blocked.status, 403)
  const crossSite = await fetch(url, {
    method: 'POST', headers: { 'X-Deskling-Intent': 'live-session', 'Sec-Fetch-Site': 'cross-site' },
  })
  assert.equal(crossSite.status, 403)

  const response = await fetch(url, { method: 'POST', headers: { 'X-Deskling-Intent': 'live-session' } })
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const body = await response.json()
  assert.deepEqual(Object.keys(body).sort(), ['expiresAt', 'model', 'token'])
  assert.equal(body.token, credentials)
  assert.equal(body.model, 'gemini-4-live')
  const calls = upstream.mock.calls.filter(({ arguments: [input] }) =>
    new URL(input.url ?? input).hostname === 'generativelanguage.googleapis.com')
  assert.equal(calls.length, 1)
})
