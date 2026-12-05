import { spawn } from 'node:child_process'

const command = `
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Speech
$text = [Console]::In.ReadToEnd()
$engine = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$buffer = [IO.MemoryStream]::new()
try {
  $voice = $engine.GetInstalledVoices() |
    Where-Object { $_.Enabled -and $_.VoiceInfo.Gender -eq 'Female' -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq 'en' } |
    Sort-Object -Property @{ Expression = { $_.VoiceInfo.Name -ne 'Microsoft Zira Desktop' } }, @{ Expression = { $_.VoiceInfo.Name } } |
    Select-Object -First 1
  if ($null -eq $voice) { throw 'No enabled English female speech voice is installed.' }
  $engine.SelectVoice($voice.VoiceInfo.Name)
  $engine.SetOutputToWaveStream($buffer)
  $engine.Speak($text)
  $engine.SetOutputToNull()
  [Console]::Write([Convert]::ToBase64String($buffer.ToArray()))
} finally {
  $engine.Dispose()
  $buffer.Dispose()
}`

const encodedCommand = Buffer.from(command, 'utf16le').toString('base64')
const jobs = new Map()

export function stopSpeech(senderId) {
  for (const [id, process] of jobs) if (senderId === undefined || id === senderId) {
    jobs.delete(id)
    process.kill()
  }
}

export function synthesize(senderId, text) {
  stopSpeech(senderId)
  return new Promise((resolve) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodedCommand], {
      windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'],
    })
    jobs.set(senderId, child)
    let output = ''
    const timer = setTimeout(() => child.kill(), 12_000)
    child.stdin.on('error', () => {})
    child.stdout.setEncoding('ascii')
    child.stdout.on('data', (chunk) => {
      output += chunk
      if (output.length > 3_000_000) child.kill()
    })
    child.on('error', () => resolve(null))
    child.on('close', (code) => {
      clearTimeout(timer)
      if (jobs.get(senderId) === child) jobs.delete(senderId)
      resolve(code === 0 && output.startsWith('UklGR') ? output : null)
    })
    child.stdin.end(text, 'utf8')
  })
}
