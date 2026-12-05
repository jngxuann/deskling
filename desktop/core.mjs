import { desktopPetIds } from './petCatalog.mjs'

export const kinds = ['water', 'eye', 'movement']
export const defaults = {
  'pet.id': 'rabbit', 'pet.name': '', 'pet.accessory': 'none', 'pet.walk': false, 'pet.display': 'primary',
  'posture.enabled': false, 'posture.sustain': 3, 'posture.cooldown': 30,
  'water.enabled': false, 'water.interval': 45, 'water.camera': false,
  'eye.enabled': false, 'eye.interval': 20, 'eye.duration': 20, 'eye.camera': false,
  'movement.enabled': false, 'movement.interval': 50,
  'voice.enabled': false, 'voice.volume': 70, 'voice.muted': false,
  'app.webUrl': '',
}

export const integerLimits = {
  'posture.sustain': [1, 20], 'posture.cooldown': [5, 600],
  'water.interval': [1, 360], 'eye.interval': [1, 360], 'eye.duration': [5, 300],
  'movement.interval': [1, 360], 'voice.volume': [0, 100],
}

export function preferenceValue(key, value) {
  if (!Object.hasOwn(defaults, key)) return undefined
  if (Object.hasOwn(integerLimits, key)) {
    const [min, max] = integerLimits[key]
    return Number.isInteger(value) && value >= min && value <= max ? value : undefined
  }
  if (typeof defaults[key] === 'boolean') return typeof value === 'boolean' ? value : undefined
  if (typeof value !== 'string') return undefined
  switch (key) {
    case 'pet.id': return desktopPetIds.includes(value) ? value : undefined
    case 'pet.display': return /^(primary|-?\d{1,16})$/.test(value) ? value : undefined
    case 'pet.accessory': return ['none', 'bow', 'leaf', 'star'].includes(value) ? value : undefined
    case 'pet.name': return value.length <= 24 ? value.trim() : undefined
    case 'app.webUrl':
      if (!value.trim()) return ''
      try {
        const url = new URL(value.trim())
        return url.protocol === 'https:' && !url.username && !url.password && value.length <= 500 ? url.origin : undefined
      } catch { return undefined }
  }
}

export function createState(saved = {}, now = Date.now()) {
  const prefs = { ...defaults }
  for (const [key, value] of Object.entries(saved.prefs ?? {})) {
    const valid = preferenceValue(key, value)
    if (valid !== undefined) prefs[key] = valid
  }
  const state = {
    prefs, paused: saved.paused === true, due: {}, pending: {},
    breaks: Array.isArray(saved.breaks) ? saved.breaks.filter((row) => row && kinds.includes(row.kind) && row.at > now - 30 * 864e5) : [],
    posture: Array.isArray(saved.posture) ? saved.posture.filter((row) => row && row.at > now - 30 * 864e5) : [],
    clearedAt: Number.isFinite(saved.clearedAt) ? saved.clearedAt : 0,
  }
  for (const row of state.breaks) {
    if (row.status === 'pending' && prefs[row.kind + '.enabled'] && !state.pending[row.kind]) {
      state.pending[row.kind] = row
    }
  }
  for (const kind of kinds) {
    const due = saved.due?.[kind]
    state.due[kind] = !prefs[kind + '.enabled'] || state.pending[kind] ? null
      : Number.isFinite(due) && due > now ? due : nextDue(state, kind, now)
  }
  return state
}

function nextDue(state, kind, now) {
  return now + state.prefs[kind + '.interval'] * 60_000
}

export function setPreference(state, key, value, now = Date.now()) {
  const valid = preferenceValue(key, value)
  if (valid === undefined || state.prefs[key] === valid) return false
  state.prefs[key] = valid
  const [kind, field] = key.split('.')
  if (kinds.includes(kind) && (field === 'enabled' || field === 'interval')) {
    if (!state.prefs[kind + '.enabled']) {
      if (state.pending[kind]) finish(state, kind, 'skipped', null, now)
      state.due[kind] = null
    } else if (!state.pending[kind]) {
      state.due[kind] = nextDue(state, kind, now)
    }
  }
  return true
}

export function resetOverdue(state, now = Date.now()) {
  for (const kind of kinds) {
    if (state.due[kind] !== null && state.due[kind] <= now) state.due[kind] = nextDue(state, kind, now)
  }
}

export function tick(state, now = Date.now()) {
  if (state.paused) return false
  let changed = false
  for (const kind of kinds) {
    if (state.due[kind] === null || state.due[kind] > now || state.pending[kind]) continue
    const row = { id: crypto.randomUUID(), kind, at: now, showAt: now, status: 'pending', method: null, resolvedAt: null }
    state.breaks.push(row)
    state.pending[kind] = row
    state.due[kind] = null
    changed = true
  }
  return changed
}

function finish(state, kind, status, method, now) {
  Object.assign(state.pending[kind], { status, method, resolvedAt: now })
  delete state.pending[kind]
  state.due[kind] = state.prefs[kind + '.enabled'] ? nextDue(state, kind, now) : null
}

export function resolveReminder(state, id, action, proof, now = Date.now()) {
  const row = Object.values(state.pending).find((item) => item.id === id)
  if (!row || state.paused || row.showAt > now) return false
  if (action === 'snooze') { row.showAt = now + 5 * 60_000; return true }
  if (action === 'skip') { finish(state, row.kind, 'skipped', null, now); return true }
  if (action === 'manual' && row.kind !== 'eye') {
    finish(state, row.kind, 'completed', 'self', now)
    return true
  }
  if (action === 'assisted' && proof === row.kind && row.kind !== 'movement') {
    finish(state, row.kind, 'completed', 'camera', now)
    return true
  }
  if (action === 'timed' && row.kind === 'eye' && proof === 'timed') {
    finish(state, row.kind, 'completed', 'timed', now)
    return true
  }
  return false
}

export function addPosture(state, sample, now = Date.now()) {
  const { id, at, valid, near, events } = sample ?? {}
  if (!state.prefs['posture.enabled'] || state.paused || typeof id !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(id) || !Number.isFinite(at) || at < state.clearedAt || at > now + 1000 || now - at > 45_000 ||
      !Number.isInteger(valid) || valid <= 0 || valid > 15_000 ||
      !Number.isInteger(near) || near < 0 || near > valid ||
      !Number.isInteger(events) || events < 0 || events > 5) return false
  const hour = new Date(at)
  hour.setMinutes(0, 0, 0)
  const hourAt = hour.getTime()
  const last = state.posture.at(-1)
  if (last?.id === id && last.at === hourAt) {
    last.valid += valid
    last.near += near
    last.events += events
  } else {
    state.posture.push({ id, at: hourAt, valid, near, events })
  }
  return true
}

export function clearHistory(state) {
  state.breaks = Object.values(state.pending)
  state.posture = []
  state.clearedAt = Date.now()
}

