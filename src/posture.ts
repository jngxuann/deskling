export const postureLabels = {
  near: 'Near baseline',
  leaning: 'Leaning forward',
  slouching: 'Slouching',
  sideways: 'Leaning to one side',
} as const

type Posture = keyof typeof postureLabels
type Deviation = Exclude<Posture, 'near'>
export type Reading = Posture | 'unclear'
export type Scores = Record<Deviation, number>
export type Signal = {
  depth: number | null
  noseDepth: number | null
  width: number
  height: number
  headHeight: number | null
  eyeHeight: number | null
  headOffset: number
  shoulderLevel: number
  shoulderTilt: number
  torsoOffset: number | null
  torsoHeight: number | null
  eyeSpan: number | null
}
type Landmark = { x: number; y: number; z: number; visibility: number }

export const sampleInterval = 100
export const readingLifetime = 1000
export const distanceMinimum = 25
export const distanceMaximum = 200
export const distanceGuide = 50

function visible(point: Landmark | undefined, minimum = 0.65): point is Landmark {
  return point !== undefined && point.visibility >= minimum && [point.x, point.y, point.z].every(Number.isFinite)
}

function inFrame(point: Landmark | undefined, minimum?: number) {
  return visible(point, minimum) && point.x > 0.02 && point.x < 0.98 && point.y > 0.02 && point.y < 0.98
}

export function measurePose(image: Landmark[], world: Landmark[], aspect: number): Signal | null {
  if (!Number.isFinite(aspect) || aspect <= 0 ||
      ![0, 11, 12].every((index) => inFrame(image[index], 0.52))) return null

  const [nose, leftEar, rightEar, left, right] = [0, 7, 8, 11, 12].map((index) => image[index])
  const [worldNose, worldLeftEar, worldRightEar, worldLeft, worldRight] = [0, 7, 8, 11, 12].map((index) => world[index])
  const scale = Math.hypot(left.x - right.x, (left.y - right.y) / aspect)
  if (scale < 0.095) return null
  const shoulderX = (left.x + right.x) / 2
  const shoulderY = (left.y + right.y) / 2
  const worldWidth = visible(worldLeft, 0.52) && visible(worldRight, 0.52)
    ? Math.hypot(worldLeft.x - worldRight.x, worldLeft.y - worldRight.y, worldLeft.z - worldRight.z) : 0
  const depthReliable = worldWidth >= 0.12 && Math.abs(worldLeft.z - worldRight.z) / worldWidth <= 0.62
  const shouldersZ = depthReliable ? (worldLeft.z + worldRight.z) / 2 : 0
  const earsInWorld = visible(worldLeftEar) && visible(worldRightEar)

  const hipsVisible = inFrame(image[23], 0.7) && inFrame(image[24], 0.7)
  const torsoHeight = hipsVisible ? ((image[23].y + image[24].y) / 2 - shoulderY) / (scale * aspect) : null
  const torsoOffset = hipsVisible ? (shoulderX - (image[23].x + image[24].x) / 2) / scale : null

  let eyeSpan: number | null = null
  let eyeHeight: number | null = null
  if (inFrame(image[2], 0.8) && inFrame(image[5], 0.8)) {
    const leftEye = image[2]
    const rightEye = image[5]
    const spanX = rightEye.x - leftEye.x
    const spanY = (rightEye.y - leftEye.y) / aspect
    const span = Math.hypot(spanX, spanY)
    // Project the nose onto the eye line. Off-center or turned faces skew apparent eye size.
    const noseAlongEyes = ((nose.x - leftEye.x) * spanX + (nose.y - leftEye.y) / aspect * spanY) / (span * span)
    const earYaw = earsInWorld && worldWidth >= 0.12 ? Math.abs(worldLeftEar.z - worldRightEar.z) / worldWidth : 0
    eyeHeight = (shoulderY - (leftEye.y + rightEye.y) / 2) / (scale * aspect)
    if (span >= 0.025 && noseAlongEyes >= 0.28 && noseAlongEyes <= 0.72 && earYaw < 0.27) eyeSpan = span
  }

  return {
    depth: depthReliable && earsInWorld ? (shouldersZ - (worldLeftEar.z + worldRightEar.z) / 2) / worldWidth : null,
    noseDepth: depthReliable && visible(worldNose) ? (shouldersZ - worldNose.z) / worldWidth : null,
    width: scale,
    height: (shoulderY - nose.y) / (scale * aspect),
    headHeight: inFrame(leftEar) && inFrame(rightEar)
      ? (shoulderY - (leftEar.y + rightEar.y) / 2) / (scale * aspect) : null,
    eyeHeight,
    headOffset: (nose.x - shoulderX) / scale,
    shoulderLevel: shoulderY / aspect,
    shoulderTilt: (left.y - right.y) / (scale * aspect),
    torsoOffset,
    torsoHeight,
    eyeSpan,
  }
}

export function medianSignal(samples: Signal[]): Signal {
  function median(key: keyof Signal): number
  function median(key: keyof Signal, optional: true): number | null
  function median(key: keyof Signal, optional = false) {
    const ordered = samples.map((sample) => sample[key]).filter((value): value is number => value !== null).sort((a, b) => a - b)
    if (optional && ordered.length < Math.ceil(samples.length * 0.65)) return null
    return ordered[Math.floor(ordered.length / 2)]
  }
  return {
    depth: median('depth', true),
    noseDepth: median('noseDepth', true),
    width: median('width'),
    height: median('height'),
    headHeight: median('headHeight', true),
    eyeHeight: median('eyeHeight', true),
    headOffset: median('headOffset'),
    shoulderLevel: median('shoulderLevel'),
    shoulderTilt: median('shoulderTilt'),
    torsoOffset: median('torsoOffset', true),
    torsoHeight: median('torsoHeight', true),
    eyeSpan: median('eyeSpan', true),
  }
}

export function scorePosture(signal: Signal, baseline: Signal): Scores {
  const depth = delta(signal.depth, baseline.depth) ?? delta(signal.noseDepth, baseline.noseDepth) ?? 0
  const closer = signal.width / baseline.width - 1
  const lower = baseline.height - signal.height
  const headDrop = delta(baseline.headHeight, signal.headHeight) ?? delta(baseline.eyeHeight, signal.eyeHeight) ?? 0
  const headShift = Math.abs(signal.headOffset - baseline.headOffset)
  const shoulderDrop = (signal.shoulderLevel - baseline.shoulderLevel) / baseline.width
  const shoulderTilt = Math.abs(signal.shoulderTilt - baseline.shoulderTilt)
  const torsoShift = Math.abs(delta(signal.torsoOffset, baseline.torsoOffset) ?? 0)
  const torsoDrop = delta(baseline.torsoHeight, signal.torsoHeight) ?? 0

  return {
    leaning: Math.max(0, depth / 0.17, Math.min(closer / 0.12, lower / 0.075)),
    slouching: Math.max(0,
      Math.min(headDrop / 0.09, Math.max(depth / 0.085, torsoDrop / 0.11, shoulderDrop / 0.13)),
      Math.min(headDrop / 0.13, lower / 0.10),
      Math.min(Math.max(torsoDrop / 0.13, shoulderDrop / 0.17), lower / 0.095)),
    sideways: Math.max(torsoShift / 0.17, shoulderTilt / 0.19, Math.min(headShift / 0.13, shoulderTilt / 0.08)),
  }
}

function delta(value: number | null, baseline: number | null) {
  return value === null || baseline === null ? null : value - baseline
}

export function smoothScores(previous: Scores | undefined, next: Scores): Scores {
  if (!previous) return next
  return {
    leaning: previous.leaning * 0.75 + next.leaning * 0.25,
    slouching: previous.slouching * 0.75 + next.slouching * 0.25,
    sideways: previous.sideways * 0.75 + next.sideways * 0.25,
  }
}

export function classifyPosture(scores: Scores, previous: Reading): Posture {
  // A slouch or side lean can also move the head forward. Give the more specific
  // shape cues first choice once they independently clear their thresholds.
  const specific = scores.slouching > scores.sideways ? 'slouching' : 'sideways'
  if ((previous === 'slouching' || previous === 'sideways') && scores[previous] >= 0.65 &&
      (scores[specific] < 1 || scores[specific] < scores[previous] + 0.2)) return previous
  if (scores[specific] >= 1) return specific
  return scores.leaning >= (previous === 'leaning' ? 0.65 : 1) ? 'leaning' : 'near'
}

export function estimateDistance(eyeSpan: number | null, referenceEyeSpan: number | null, referenceCm: number) {
  return eyeSpan && referenceEyeSpan ? referenceCm * referenceEyeSpan / eyeSpan : null
}
