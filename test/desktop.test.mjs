import assert from 'node:assert/strict'
import test from 'node:test'
import { addPosture, clearHistory, createState, resetOverdue, resolveReminder, setPreference, tick } from '../desktop/core.mjs'
import { taskbarBounds, walkAlongTaskbar } from '../desktop/taskbar.mjs'
import { checkedEyeTime, createSipDetector, facingAway, headDirection } from '../desktop/renderer/gestures.mjs'
import { bestHours, compareDays, summarize } from '../desktop/renderer/progressMetrics.mjs'

test('only eye breaks can be enabled, persisted, and scheduled independently', () => {
  const start = Date.now()
  const state = createState({}, start)
  assert.equal(setPreference(state, 'eye.enabled', true, start), true)
  assert.equal(setPreference(state, 'eye.interval', 1, start), true)
  assert.equal(setPreference(state, 'water.interval', 2, start + 10), true)
  assert.equal(setPreference(state, 'eye.duration', 0, start), false)
  assert.equal(state.due.eye, start + 60000)
  assert.equal(state.due.water, null)
  const restored = createState(JSON.parse(JSON.stringify(state)), start + 500)
  assert.equal(restored.prefs['eye.enabled'], true)
  assert.equal(restored.prefs['water.enabled'], false)
  assert.equal(restored.prefs['movement.enabled'], false)
  assert.equal(tick(restored, start + 60000), true)
  assert.deepEqual(Object.keys(restored.pending), ['eye'])
  assert.equal(tick(restored, start + 10 * 60000), false)
})

test('camera-assisted water requires evidence and confirmation, including after snooze', () => {
  const now = Date.now()
  const state = createState({ prefs: { 'water.enabled': true, 'water.interval': 1, 'water.camera': true } }, now)
  tick(state, now + 60_000)
  const row = state.pending.water
  assert.equal(resolveReminder(state, row.id, 'assisted', undefined, now + 60_100), false)
  assert.equal(row.status, 'pending')
  assert.equal(resolveReminder(state, row.id, 'snooze', undefined, now + 60_100), true)
  assert.equal(tick(state, now + 60_200), false)
  assert.equal(resolveReminder(state, row.id, 'assisted', 'water', now + 60_200), false)
  assert.equal(resolveReminder(state, row.id, 'assisted', 'water', row.showAt), true)
  assert.equal(resolveReminder(state, row.id, 'assisted', 'water', row.showAt), false)
  assert.equal(state.breaks.length, 1)
  assert.equal(row.method, 'camera')
  tick(state, state.due.water)
  const manual = state.pending.water
  assert.equal(resolveReminder(state, manual.id, 'manual', undefined, manual.at), true)
  assert.equal(manual.method, 'self')
})

test('sleep resets overdue timers and clear history preserves the current reminder', () => {
  const now = Date.now()
  const state = createState({ prefs: { 'eye.enabled': true, 'eye.interval': 1 } }, now)
  resetOverdue(state, now + 3600 * 1000)
  assert.equal(tick(state, now + 3600 * 1000), false)
  tick(state, state.due.eye)
  const row = state.pending.eye
  clearHistory(state)
  assert.deepEqual(state.breaks, [row])
  assert.equal(resolveReminder(state, row.id, 'timed', 'timed', row.at), true)
  assert.equal(row.method, 'timed')
})

test('camera cue requires lift, sustained pause with visible cup, and lowering', () => {
  const tracker = createSipDetector()
  const sample = (distance, y, vessel = false) => [{ index: 15, distance, y, vessel }]
  assert.equal(tracker.update(sample(.15, .02, true), 0), 'watching')
  tracker.update(sample(.52, .44), 200)
  tracker.update(sample(.2, .08, true), 400)
  tracker.update(sample(.2, .08, true), 550)
  assert.equal(tracker.update(sample(.5, .44), 620), 'watching')
  tracker.update(sample(.52, .44), 700)
  tracker.update(sample(.2, .08, true), 900)
  tracker.update(sample(.2, .08, true), 1250)
  assert.equal(tracker.update(sample(.51, .42), 1450), 'detected')

  tracker.update(sample(.52, .44), 1500)
  tracker.update(sample(.2, .08), 1700)
  tracker.update(sample(.2, .08), 2050)
  assert.equal(tracker.update(sample(.51, .42), 2250), 'watching')

  const both = (distance, y, vessel = false) => [...sample(.6, .5), { index: 16, distance, y, vessel }]
  tracker.update(both(.52, .44), 2350)
  tracker.update(both(.2, .08, true), 2550)
  tracker.update(both(.2, .08, true), 2900)
  assert.equal(tracker.update(both(.51, .42), 3100), 'detected')
})

test('checked eye time only advances across consecutive reliable away readings', () => {
  const reference = { yaw: 0, pitch: .4 }
  assert.equal(facingAway(reference, { yaw: .25, pitch: .4 }), 'away')
  assert.equal(facingAway(reference, { yaw: .025, pitch: .41 }, true), 'screen')
  assert.equal(facingAway(reference, headDirection([], 4 / 3)), 'unclear')
  assert.equal(checkedEyeTime(true, 'away', 100), 100)
  assert.equal(checkedEyeTime(false, 'away', 100), 0)
  assert.equal(checkedEyeTime(true, 'away', 900), 0)
  assert.equal(checkedEyeTime(true, 'screen', 100), 0)
  assert.equal(checkedEyeTime(true, 'unclear', 100), 0)
})

test('progress rejects invalid and paused samples and compares only shared calibrations', () => {
  const at = Date.now()
  const state = createState({ prefs: { 'posture.enabled': true } }, at)
  const id = crypto.randomUUID()
  const sample = { id, at, valid: 10_000, near: 9_000, events: 1 }
  assert.equal(addPosture(state, { ...sample, valid: 0 }, at), false)
  assert.equal(addPosture(state, { ...sample, near: 11_000 }, at), false)
  assert.equal(addPosture(state, sample, at), true)
  state.paused = true
  assert.equal(addPosture(state, sample, at), false)
  assert.deepEqual(summarize(state.posture), { valid: 10000, near: 9000, events: 1 })
  assert.deepEqual(bestHours(state.posture), [])
  const today = [{ ...sample, valid: 180_000, near: 144_000 }]
  const prior = [{ ...sample, valid: 180_000, near: 90_000 }]
  assert.equal(compareDays(today, prior), 30)
  assert.equal(compareDays(today, [{ ...prior[0], id: crypto.randomUUID() }]), null)
})

test('the pet rests at the bottom-right edge and walking stays within the taskbar edge', () => {
  const primary = { workArea: { x: 0, y: 0, width: 1024, height: 720 } }
  const size = { width: 246, height: 220 }
  assert.deepEqual(taskbarBounds(primary, size), { x: 772, y: 500, ...size })
  assert.deepEqual(walkAlongTaskbar(primary, size, 7, -1, 100), { x: 6, direction: 1, moving: true })
  assert.deepEqual(walkAlongTaskbar(primary, size, 771, 1, 100), { x: 772, direction: -1, moving: true })
  const second = { workArea: { x: -780, y: 0, width: 780, height: 650 } }
  assert.deepEqual(taskbarBounds(second, size, 300), { x: -252, y: 430, ...size })
})

test('the five desktop animals and optional taskbar settings persist on restart', () => {
  const state = createState()
  assert.equal(state.prefs['pet.walk'], false)
  for (const animal of ['fox', 'pig', 'narwhal', 'unicorn', 'parrot']) {
    assert.equal(setPreference(state, 'pet.id', animal), true)
  }
  assert.equal(setPreference(state, 'pet.walk', true), true)
  assert.equal(setPreference(state, 'pet.display', '-705130'), true)
  const restored = createState(JSON.parse(JSON.stringify(state)))
  assert.equal(restored.prefs['pet.id'], 'parrot')
  assert.equal(restored.prefs['pet.walk'], true)
  assert.equal(restored.prefs['pet.display'], '-705130')
})
