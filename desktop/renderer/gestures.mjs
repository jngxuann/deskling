function reliable(point, confidence = .64) {
  return point && point.visibility >= confidence && Number.isFinite(point.x) && Number.isFinite(point.y) &&
    point.x > .01 && point.x < .99 && point.y > .01 && point.y < .99
}

export function headDirection(points, aspect) {
  const [nose, left, right] = [0, 2, 5].map((index) => points[index])
  if (![nose, left, right].every((point) => reliable(point, .72)) || !Number.isFinite(aspect) || aspect <= 0) return null
  const dx = (right.x - left.x) * aspect
  const dy = right.y - left.y
  const eyeSpan = Math.hypot(dx, dy)
  if (eyeSpan < .03) return null
  const nx = (nose.x - (left.x + right.x) / 2) * aspect
  const ny = nose.y - (left.y + right.y) / 2
  return {
    yaw: (nx * dx + ny * dy) / (eyeSpan * eyeSpan),
    pitch: (ny * Math.abs(dx) - nx * dy * Math.sign(dx)) / (eyeSpan * eyeSpan),
  }
}

export function facingAway(reference, signal, wasAway = false) {
  if (!reference || !signal) return 'unclear'
  const yaw = Math.abs(reference.yaw - signal.yaw)
  const pitch = Math.abs(reference.pitch - signal.pitch)
  return yaw >= (wasAway ? .14 : .22) || pitch >= (wasAway ? .23 : .32) ? 'away' : 'screen'
}

export function checkedEyeTime(previousAway, current, gap) {
  return previousAway && current === 'away' && gap > 0 && gap <= 300 ? gap : 0
}

export function sipFrame(points, aspect, vessels) {
  const [leftMouth, rightMouth, leftShoulder, rightShoulder] = [9, 10, 11, 12].map((index) => points[index])
  if (![leftMouth, rightMouth, leftShoulder, rightShoulder].every((point) => reliable(point))) return null
  const scale = Math.hypot((leftShoulder.x - rightShoulder.x) * aspect, leftShoulder.y - rightShoulder.y)
  if (!Number.isFinite(scale) || scale < .11) return null
  const mouth = { x: (leftMouth.x + rightMouth.x) / 2, y: (leftMouth.y + rightMouth.y) / 2 }
  const hands = [15, 16].flatMap((index) => {
    const point = points[index]
    if (!reliable(point)) return []
    const distance = Math.hypot((point.x - mouth.x) * aspect, point.y - mouth.y) / scale
    const vessel = vessels.some(({ x, y, w, h }) =>
      point.x >= x - .065 && point.x <= x + w + .065 && point.y >= y - .065 && point.y <= y + h + .065 &&
      mouth.x >= x - .12 && mouth.x <= x + w + .12 && mouth.y >= y - .13 && mouth.y <= y + h + .13)
    return [{ index, distance, y: (point.y - mouth.y) / scale, vessel }]
  })
  return hands.length ? hands : null
}

export function createSipDetector() {
  const states = new Map()
  return {
    update(hands, now) {
      for (const [index, state] of states) {
        if (now - state.lastAt > 550 || now - state.started > 9500) states.delete(index)
      }
      for (const hand of hands ?? []) {
        const state = states.get(hand.index)
        if (!state) {
          if (hand.distance >= .39 && hand.y > .19) states.set(hand.index, { started: now, lastAt: now, vessel: false, paused: false })
          continue
        }
        state.lastAt = now
        if (hand.distance <= .26) {
          if (state.nearAt === undefined) { state.nearAt = now; state.lowestY = hand.y }
          state.lowestY = Math.min(state.lowestY, hand.y)
          state.vessel ||= hand.vessel
          if (now - state.nearAt >= 280) state.paused = true
        } else if (hand.distance >= .39 && hand.y - (state.lowestY ?? hand.y) >= .12) {
          states.delete(hand.index)
          if (state.paused && state.vessel) { states.clear(); return 'detected' }
        } else if (!state.paused) {
          state.nearAt = undefined
          state.vessel = false
        }
      }
      return 'watching'
    },
  }
}
