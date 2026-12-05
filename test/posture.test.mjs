import assert from 'node:assert/strict'
import test from 'node:test'
import {
  classifyPosture, estimateDistance, measurePose, medianSignal, scorePosture, smoothScores,
} from '../src/posture.ts'

const baseline = {
  depth: 0, noseDepth: 0, width: 0.3, height: 0.39, headHeight: 0.36, eyeHeight: 0.42, headOffset: 0,
  shoulderLevel: 0.4, shoulderTilt: 0, torsoOffset: null, torsoHeight: null, eyeSpan: 0.07,
}

test('distinguishes a forward lean, a slouch without visible hips, and a side lean', () => {
  const reading = (change) => classifyPosture(scorePosture({ ...baseline, ...change }, baseline), 'near')
  assert.equal(reading({ depth: 0.29 }), 'leaning')
  assert.equal(reading({ headHeight: 0.17, height: 0.21, depth: 0.12 }), 'slouching')
  assert.equal(reading({ headOffset: 0.20, shoulderTilt: 0.18 }), 'sideways')
  assert.equal(reading({ headOffset: -0.20, shoulderTilt: -0.18 }), 'sideways')
  assert.equal(reading({ height: 0.21 }), 'near', 'looking down alone')
  assert.equal(reading({ width: 0.40 }), 'near', 'scooting closer without a posture change')
})

test('uses reliable hips when framed and recognises leaning to either side', () => {
  const framed = { ...baseline, torsoOffset: 0, torsoHeight: 1.1 }
  const reading = (change) => classifyPosture(scorePosture({ ...framed, ...change }, framed), 'near')
  assert.equal(reading({ torsoOffset: -0.32 }), 'sideways')
  assert.equal(reading({ torsoOffset: 0.32 }), 'sideways')
  assert.equal(reading({ torsoHeight: 0.86, headHeight: 0.21 }), 'slouching')
})

test('slouch and side-lean cues can take over from an ongoing forward lean', () => {
  const slouchWithForwardLean = scorePosture({ ...baseline, depth: 0.35, headHeight: 0.25, height: 0.29 }, baseline)
  assert.ok(slouchWithForwardLean.leaning > slouchWithForwardLean.slouching)
  assert.equal(classifyPosture(slouchWithForwardLean, 'leaning'), 'slouching')
  const sidewaysWithForwardLean = scorePosture({ ...baseline, depth: 0.35, shoulderTilt: -0.11, headOffset: 0.14 }, baseline)
  assert.ok(sidewaysWithForwardLean.leaning > sidewaysWithForwardLean.sideways)
  assert.equal(classifyPosture(sidewaysWithForwardLean, 'leaning'), 'sideways')
  assert.equal(classifyPosture({ leaning: 2, slouching: 0.45, sideways: 0.2 }, 'slouching'), 'leaning')
})

test('uses upper-body drop for a slouch without treating a head nod or chair shift as a slouch', () => {
  const reading = (change) => classifyPosture(scorePosture({ ...baseline, ...change }, baseline), 'near')
  assert.equal(reading({ shoulderLevel: 0.46, height: 0.28, headHeight: null, eyeHeight: null }), 'slouching')
  assert.equal(reading({ height: 0.28 }), 'near')
  assert.equal(reading({ shoulderLevel: 0.46 }), 'near')
  assert.equal(reading({ headOffset: 0.2 }), 'near', 'head tilt by itself is not a torso side lean')
})

test('smooths transient posture changes and uses a lower threshold for recovery', () => {
  const steady = scorePosture(baseline, baseline)
  const forward = scorePosture({ ...baseline, depth: 0.25 }, baseline)
  assert.equal(classifyPosture(smoothScores(steady, forward), 'near'), 'near')
  assert.equal(classifyPosture({ ...steady, leaning: 0.8 }, 'leaning'), 'leaning')
  assert.equal(classifyPosture({ ...steady, leaning: 0.5 }, 'leaning'), 'near')
})

test('distance uses calibrated eye span and needs consistent eye landmarks at calibration', () => {
  assert.equal(Math.round(estimateDistance(0.09, 0.06, 60)), 40)
  assert.equal(Math.round(estimateDistance(0.045, 0.06, 60)), 80)
  assert.equal(estimateDistance(null, 0.06, 60), null)
  assert.equal(estimateDistance(0.06, null, 60), null)
  const noEyes = { ...baseline, eyeSpan: null }
  assert.equal(medianSignal([baseline, noEyes, baseline]).eyeSpan, 0.07)
  assert.equal(medianSignal([baseline, noEyes, noEyes]).eyeSpan, null)
})

test('continues posture tracking when a turned face makes distance unclear', () => {
  const point = (x, y, z = 0, visibility = 1) => ({ x, y, z, visibility })
  const image = []
  image[0] = point(0.5, 0.36)
  image[2] = point(0.46, 0.32)
  image[5] = point(0.54, 0.32)
  image[7] = point(0.42, 0.36)
  image[8] = point(0.58, 0.36)
  image[11] = point(0.33, 0.55)
  image[12] = point(0.67, 0.55)
  const world = [...image]
  assert.ok(measurePose(image, world, 4 / 3).eyeSpan)
  assert.equal(measurePose(image, world, 4 / 3).torsoOffset, null)

  world[7] = point(0.42, 0.36, -0.2)
  const turned = measurePose(image, world, 4 / 3)
  assert.ok(turned)
  assert.equal(turned.eyeSpan, null)

  image[12] = point(0.67, 0.55, 0, 0.4)
  assert.equal(measurePose(image, world, 4 / 3), null)
})

test('keeps tracking through hidden ears and temporarily noisy depth estimates', () => {
  const point = (x, y, z = 0, visibility = 1) => ({ x, y, z, visibility })
  const image = []
  image[0] = point(0.5, 0.42)
  image[7] = point(0.42, 0.36, 0, 0.35)
  image[11] = point(0.32, 0.55)
  image[12] = point(0.68, 0.55)
  const signal = measurePose(image, [], 4 / 3)
  assert.ok(signal)
  assert.equal(signal.depth, null)
  assert.equal(signal.headHeight, null)
  assert.equal(classifyPosture(scorePosture(signal, baseline), 'near'), 'leaning')
})
