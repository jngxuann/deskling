import { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, net, powerMonitor, protocol, screen, session, shell, systemPreferences } from 'electron'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { addPosture, clearHistory, createState, resetOverdue, resolveReminder, setPreference, tick } from './core.mjs'
import { taskbarBounds, walkAlongTaskbar } from './taskbar.mjs'
import { stopSpeech, synthesize } from './speech.mjs'

const base = dirname(fileURLToPath(import.meta.url))
const dev = process.argv.includes('--deskling-dev') && !app.isPackaged
const launchUrl = dev ? 'http://127.0.0.1:5174/' : 'deskling://local/'
const petSize = { width: 246, height: 220 }
const tabs = ['Camera', 'Pet', 'Reminders', 'Audio', 'Progress']
protocol.registerSchemesAsPrivileged([{ scheme: 'deskling', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }])
app.setName('Deskling')
app.setAppUserModelId('app.deskling.desktop')
if (!app.requestSingleInstanceLock()) app.quit()

let pet, settings, tray, state, filename, interval, walkTimer, saveTimer
let closing = false
let suspended = false
let petReady = false
let mainReady = false
let petAllowed = true
let walkX
let direction = -1
let walking = false
let lastWalk = Date.now()
let speechText = ''
let speechMood = 'idle'
let speechExpires = 0
let speaking = false
let cameraOn = false
let lastTick = Date.now()
let notified = new Set()
const attempts = new Map()

function save() {
  clearTimeout(saveTimer)
  if (!state) return
  try {
    const tmp = filename + '.tmp'
    writeFileSync(tmp, JSON.stringify({
      prefs: state.prefs, paused: state.paused, due: state.due,
      breaks: state.breaks, posture: state.posture, clearedAt: state.clearedAt,
    }), 'utf8')
    renameSync(tmp, filename)
  } catch (error) { console.error('Could not save Deskling settings', error.code) }
}

function snapshot() {
  return {
    prefs: state.prefs, paused: state.paused || suspended, due: state.due, breaks: state.breaks,
    posture: state.posture, pending: state.pending,
    displays: screen.getAllDisplays().map(({ id, label }, index) => ({ id: String(id), label: label || 'Display ' + (index + 1) })),
    overlay: { text: speechText, mood: speaking ? 'speaking' : speechMood, walking, direction },
  }
}
function publish(persist = true) {
  if (persist) {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(save, 120)
  }
  const value = snapshot()
  for (const window of [pet, settings]) {
    if (window && !window.isDestroyed()) window.webContents.send('desk:state', value)
  }
}

function windowRole(event) {
  if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) return null
  const url = event.senderFrame.url
  if (!url.startsWith(launchUrl)) return null
  if (event.sender === pet?.webContents) return 'pet'
  if (event.sender === settings?.webContents) return 'settings'
  return null
}
function windowOpts() {
  return {
    icon: join(base, 'build-assets', 'icon.png'),
    webPreferences: {
      preload: join(base, 'preload.cjs'), contextIsolation: true, sandbox: true,
      nodeIntegration: false, backgroundThrottling: false, webSecurity: true,
    },
  }
}
function lockNavigation(window) {
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
}
async function load(window, query) {
  const url = launchUrl + query
  for (let retry = 0; retry < (dev ? 40 : 1); retry += 1) {
    if (window.isDestroyed()) return
    try { await window.loadURL(url); return }
    catch {
      if (!dev) break
      await new Promise((done) => setTimeout(done, 250))
    }
  }
  if (!window.isDestroyed()) window.destroy()
}

function petDisplay() {
  return screen.getAllDisplays().find((item) => String(item.id) === state.prefs['pet.display']) ?? screen.getPrimaryDisplay()
}

function placePet(reset = false) {
  if (!pet || pet.isDestroyed()) return
  if (reset) {
    walkX = undefined
    direction = -1
  }
  const fit = taskbarBounds(petDisplay(), petSize, walkX)
  const current = pet.getBounds()
  if (fit.x !== current.x || fit.y !== current.y || fit.width !== current.width || fit.height !== current.height) pet.setBounds(fit)
}

function syncPetVisibility() {
  if (closing || !petReady || !mainReady) return
  const visible = petAllowed && (!settings?.isVisible() || settings.isMinimized() || !settings.isFocused())
  if (visible && !pet.isVisible()) {
    placePet()
    pet.showInactive()
  } else if (!visible && pet.isVisible()) {
    pet.hide()
  }
  trayMenu()
}

function animatePet() {
  const now = Date.now()
  const elapsed = now - lastWalk
  lastWalk = now
  let changed = false
  if (speechText && !speaking && now >= speechExpires) {
    speechText = ''
    speechMood = 'idle'
    changed = true
  }
  const canWalk = state.prefs['pet.walk'] && !speechText && !state.paused && !suspended && pet?.isVisible()
  const animations = canWalk ? systemPreferences.getAnimationSettings?.() : undefined
  if (canWalk && animations?.shouldRenderRichAnimation !== false && !animations?.prefersReducedMotion) {
    const display = petDisplay()
    const step = walkAlongTaskbar(display, petSize, walkX ?? taskbarBounds(display, petSize).x, direction, elapsed)
    changed ||= step.direction !== direction || step.moving !== walking
    direction = step.direction
    walking = step.moving
    walkX = step.x
    placePet()
  } else if (walking) {
    walking = false
    changed = true
  }
  if (changed) publish(false)
}

function showSettings(tab) {
  if (settings && !settings.isDestroyed()) {
    if (settings.isMinimized()) settings.restore()
    settings.show()
    settings.focus()
    if (tab) settings.webContents.send('desk:tab', tab)
    return
  }
  const { workArea: area } = petDisplay()
  const width = Math.min(900, area.width)
  const height = Math.min(730, area.height)
  settings = new BrowserWindow({
    ...windowOpts(), width, height, x: area.x + Math.floor((area.width - width) / 2), y: area.y + Math.floor((area.height - height) / 2),
    minWidth: Math.min(540, width), minHeight: Math.min(500, height),
    show: false, title: 'Deskling', backgroundColor: '#f8f6ef', autoHideMenuBar: true,
  })
  lockNavigation(settings)
  settings.once('ready-to-show', () => { settings?.show(); mainReady = true; syncPetVisibility() })
  for (const event of ['show', 'hide', 'minimize', 'restore', 'focus', 'blur']) settings.on(event, syncPetVisibility)
  settings.on('close', (event) => {
    if (!closing) { event.preventDefault(); settings.hide() }
  })
  settings.on('closed', () => { settings = undefined; syncPetVisibility() })
  void load(settings, '?window=settings&tab=' + (tab ?? 'Camera'))
}

function trayMenu() {
  tray?.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Deskling', click: () => showSettings() },
    { label: 'Show Pet', enabled: !pet?.isVisible(), click: () => { petAllowed = true; settings?.minimize(); syncPetVisibility() } },
    { label: 'Hide Pet', enabled: petAllowed, click: () => { petAllowed = false; syncPetVisibility() } },
    { label: state.prefs['voice.muted'] ? 'Unmute pet' : 'Mute pet', enabled: state.prefs['voice.enabled'], click: toggleMute },
    { label: state.paused ? 'Resume' : 'Pause', click: togglePause },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]))
}
function toggleMute() {
  state.prefs['voice.muted'] = !state.prefs['voice.muted']
  if (state.prefs['voice.muted']) stopSpeech()
  publish()
  trayMenu()
}
function togglePause() {
  state.paused = !state.paused
  attempts.clear()
  if (state.paused) {
    stopSpeech()
    speechText = ''
    speechMood = 'idle'
  }
  else resetOverdue(state)
  publish()
  trayMenu()
}

function handleReminder(message) {
  const row = Object.values(state.pending).find(({ id }) => id === message.id)
  if (!row || state.paused || suspended || row.showAt > Date.now()) return false
  const now = Date.now()
  const attempt = attempts.get(row.id)
  if (message.type === 'begin') {
    const mode = message.mode
    if ((mode === 'water' && row.kind === 'water' && state.prefs['water.camera']) ||
        (mode === 'eye' && row.kind === 'eye' && state.prefs['eye.camera']) ||
        (mode === 'timed' && row.kind === 'eye')) {
      attempts.set(row.id, { mode, started: now, duration: state.prefs['eye.duration'] * 1000, proof: null })
      return true
    }
    return false
  }
  if (message.type === 'evidence') {
    if (!attempt || attempt.mode !== message.mode) return false
    const minTime = attempt.mode === 'water' ? 850 : attempt.duration
    if (now - attempt.started < minTime) return false
    attempt.proof = attempt.mode
    return true
  }
  if (message.type !== 'reminder') return false
  if (!['snooze', 'skip', 'manual', 'assisted', 'timed'].includes(message.action)) return false
  const changed = resolveReminder(state, row.id, message.action, attempt?.proof, now)
  if (changed) {
    if (row.kind === 'eye' && row.status === 'completed' && attempt) row.duration = attempt.duration
    attempts.delete(row.id)
    publish()
  }
  return changed
}

ipcMain.handle('desk:state', (event) => windowRole(event) && state ? snapshot() : null)
ipcMain.handle('desk:speak', (event, text) => {
  if (windowRole(event) !== 'settings' || !state?.prefs['voice.enabled'] || state.prefs['voice.muted'] ||
      typeof text !== 'string' || !text.trim() || text.length > 250) return null
  return synthesize(event.sender.id, text)
})
ipcMain.handle('desk:action', (event, message) => {
  const role = windowRole(event)
  if (role !== 'settings' || !state || !message || typeof message !== 'object') return false
  switch (message.type) {
    case 'settings': showSettings(tabs.includes(message.tab) ? message.tab : 'Pet'); return true
    case 'pause': togglePause(); return true
    case 'stopVoice': stopSpeech(event.sender.id); return true
    case 'mute': toggleMute(); return true
    case 'petMessage':
      if (state.paused || suspended || typeof message.text !== 'string' || message.text.length > 250 ||
          !['idle', 'nudge', 'happy'].includes(message.mood)) return false
      speechText = message.text
      speechMood = message.mood
      speechExpires = Date.now() + 6500
      publish(false)
      return true
    case 'petSpeaking':
      if (typeof message.active !== 'boolean') return false
      speaking = message.active
      publish(false)
      return true
    case 'cameraStatus':
      if (typeof message.active !== 'boolean') return false
      cameraOn = message.active
      tray?.setToolTip(cameraOn ? 'Deskling — posture camera on' : 'Deskling')
      return true
    case 'preference':
      if (role !== 'settings' || typeof message.key !== 'string') return false
      if (setPreference(state, message.key, message.value)) {
        if (!state.prefs['voice.enabled'] || state.prefs['voice.muted']) stopSpeech()
        if (message.key === 'pet.display' || message.key === 'pet.walk') placePet(true)
        if (message.key.startsWith('voice.')) trayMenu()
        publish()
      }
      return snapshot()
    case 'posture': if (!suspended && addPosture(state, message.sample)) { publish(); return true } return false
    case 'begin': case 'evidence': case 'reminder': return handleReminder(message)
    case 'clear':
      if (role !== 'settings') return false
      clearHistory(state); publish(); return true
    case 'deskHelp':
      if (!state.prefs['app.webUrl']) return false
      return shell.openExternal(state.prefs['app.webUrl'] + '/try#desk-advice').then(() => true, () => false)
    default: return false
  }
})

if (app.hasSingleInstanceLock()) app.whenReady().then(() => {
  filename = join(app.getPath('userData'), 'deskling.json')
  let saved = {}
  try { saved = JSON.parse(readFileSync(filename, 'utf8')) ?? {} } catch {}
  state = createState(saved)
  const root = join(base, 'renderer-dist')
  protocol.handle('deskling', async (request) => {
    const url = new URL(request.url)
    if (url.hostname !== 'local') return new Response(null, { status: 404 })
    const file = resolve(root, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)))
    if (!file.startsWith(root + sep)) return new Response(null, { status: 404 })
    try {
      const response = await net.fetch(pathToFileURL(file).href)
      const headers = new Headers(response.headers)
      headers.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self' blob:")
      return new Response(response.body, { headers, status: response.status })
    } catch { return new Response(null, { status: 404 }) }
  })
  const cameraPermission = (contents, permission, url) => contents === settings?.webContents &&
    permission === 'media' && (url === new URL(launchUrl).origin || url?.startsWith(launchUrl) || url === 'deskling://local')
  session.defaultSession.setPermissionCheckHandler((contents, permission, origin, details) =>
    cameraPermission(contents, permission, origin) && details.mediaType === 'video')
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) =>
    callback(cameraPermission(contents, permission, details.requestingUrl) && !!details.mediaTypes?.length &&
      details.mediaTypes.every((type) => type === 'video')))

  pet = new BrowserWindow({
    ...windowOpts(), ...taskbarBounds(petDisplay(), petSize),
    show: false, transparent: true, backgroundColor: '#00000000', frame: false, alwaysOnTop: true, resizable: false,
    focusable: false,
    skipTaskbar: true, minimizable: false, maximizable: false, hasShadow: false, title: 'Deskling pet',
  })
  lockNavigation(pet)
  pet.setAlwaysOnTop(true, 'floating')
  pet.setIgnoreMouseEvents(true)
  pet.once('ready-to-show', () => { petReady = true; syncPetVisibility() })
  pet.on('close', (event) => { if (!closing) { event.preventDefault(); pet.hide(); trayMenu() } })
  tray = new Tray(nativeImage.createFromPath(join(base, 'build-assets', 'icon.png')).resize({ width: 20, height: 20 }))
  tray.setToolTip(cameraOn ? 'Deskling — posture camera on' : 'Deskling')
  tray.on('double-click', () => showSettings())
  trayMenu()
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
    screen.on(event, () => { placePet(true); publish(false) })
  }
  powerMonitor.on('suspend', () => { suspended = true; attempts.clear(); stopSpeech(); publish(false) })
  powerMonitor.on('resume', () => { suspended = false; lastTick = Date.now(); resetOverdue(state); publish() })

  interval = setInterval(() => {
    const now = Date.now()
    if (suspended) return
    if (now - lastTick > 8000) { resetOverdue(state, now); publish() }
    lastTick = now
    if (state.paused) return
    const changed = tick(state, now)
    const visible = Object.values(state.pending).filter((row) => row.showAt <= now)
    const keys = new Set(visible.map((row) => row.id))
    if (changed || keys.size !== notified.size || [...keys].some((id) => !notified.has(id))) {
      notified = keys
      publish(changed)
    }
  }, 500)

  walkTimer = setInterval(animatePet, 50)
  void load(pet, '?window=pet')
  showSettings('Camera')
}).catch((error) => { console.error(error); app.quit() })

app.on('second-instance', () => { if (state) showSettings() })
app.on('window-all-closed', () => {})
app.on('before-quit', () => {
  closing = true
  clearInterval(interval)
  clearInterval(walkTimer)
  stopSpeech()
  save()
  tray?.destroy()
})
