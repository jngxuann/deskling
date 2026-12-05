import type { PetId, PetMood } from '../../src/Pet'
import { defaults } from '../core.mjs'

export type Kind = 'water' | 'eye' | 'movement'
export type Accessory = 'none' | 'bow' | 'leaf' | 'star'
export type DesktopPetId = PetId | 'fox' | 'pig' | 'narwhal' | 'unicorn' | 'parrot'
export type Preferences = typeof defaults & { 'pet.id': DesktopPetId; 'pet.accessory': Accessory }
export type Reminder = {
  id: string; kind: Kind; at: number; showAt: number; status: 'pending' | 'completed' | 'skipped';
  method: 'self' | 'camera' | 'timed' | null; resolvedAt: number | null; duration?: number
}
export type PostureRecord = { id: string; at: number; valid: number; near: number; events: number }
export type Snapshot = {
  prefs: Preferences; paused: boolean; due: Partial<Record<Kind, number | null>>;
  breaks: Reminder[]; posture: PostureRecord[]; pending: Partial<Record<Kind, Reminder>>
  displays: Array<{ id: string; label: string }>
  overlay: { text: string; mood: PetMood; walking: boolean; direction: number }
}
export type Tab = 'Camera' | 'Pet' | 'Reminders' | 'Audio' | 'Progress'
type Command =
  | { type: 'settings'; tab?: Tab }
  | { type: 'preference'; key: keyof Preferences; value: string | boolean | number }
  | { type: 'begin' | 'evidence'; id: string; mode: 'water' | 'eye' | 'timed' }
  | { type: 'reminder'; id: string; action: 'manual' | 'assisted' | 'timed' | 'snooze' | 'skip' }
  | { type: 'posture'; sample: PostureRecord }
  | { type: 'petMessage'; text: string; mood: 'idle' | 'nudge' | 'happy' }
  | { type: 'petSpeaking' | 'cameraStatus'; active: boolean }
  | { type: 'mute' | 'pause' | 'stopVoice' | 'clear' | 'deskHelp' }
declare global {
  interface Window {
    deskling: {
      state: () => Promise<Snapshot | null>
      action: (command: Command) => Promise<boolean | Snapshot>
      speak: (text: string) => Promise<string | null>
      onState: (listener: (state: Snapshot) => void) => () => void
      onTab: (listener: (tab: Tab) => void) => () => void
    }
  }
}
export const desk = window.deskling
export const reminderNames: Record<Kind, string> = { water: 'Water', eye: 'Eye breaks', movement: 'Movement' }
