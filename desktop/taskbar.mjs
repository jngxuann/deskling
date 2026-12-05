const inset = 6

export function taskbarBounds(display, size, requestedX) {
  const area = display.workArea
  const width = Math.min(size.width, area.width)
  const height = Math.min(size.height, area.height)
  const left = area.x + Math.min(inset, Math.floor((area.width - width) / 2))
  const right = area.x + area.width - width - (left - area.x)
  const x = Math.min(right, Math.max(left, Number.isFinite(requestedX) ? Math.round(requestedX) : right))
  return { x, y: area.y + area.height - height, width, height }
}

export function walkAlongTaskbar(display, size, x, direction, elapsedMs) {
  const right = taskbarBounds(display, size).x
  const left = taskbarBounds(display, size, display.workArea.x).x
  if (right === left) return { x: left, direction, moving: false }
  const next = x + direction * .036 * Math.min(elapsedMs, 100)
  if (next <= left) return { x: left, direction: 1, moving: true }
  if (next >= right) return { x: right, direction: -1, moving: true }
  return { x: next, direction, moving: true }
}
