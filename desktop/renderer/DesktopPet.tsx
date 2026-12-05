import type { Snapshot } from './bridge'
import { desktopPets, PetArt } from './PetArt'

export function DesktopPet({ state }: { state: Snapshot }) {
  const prefs = state.prefs
  const { text, mood, walking, direction } = state.overlay
  const name = prefs['pet.name'] || desktopPets.find((pet) => pet.id === prefs['pet.id'])!.name
  return <main className="desk-overlay" aria-label={name}>
    {text && <div className="desk-overlay-bubble" role="status" aria-atomic="true">{text}</div>}
    <div className="desk-overlay-life" data-walking={walking} data-facing={direction === -1 ? 'left' : 'right'}>
      <PetArt id={prefs['pet.id']} accessory={prefs['pet.accessory']} mood={mood} />
    </div>
  </main>
}
