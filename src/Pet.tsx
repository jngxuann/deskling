import { useEffect, useState } from 'react'

export const pets = [
  { id: 'rabbit', name: 'Clover', species: 'Rabbit' },
  { id: 'cat', name: 'Miso', species: 'Cat' },
  { id: 'frog', name: 'Fern', species: 'Frog' },
] as const

export type PetId = typeof pets[number]['id']
export type PetMood = 'idle' | 'nudge' | 'happy' | 'speaking'

export function usePetChoice() {
  const [pet, setPet] = useState<PetId>(() => {
    try {
      const saved = localStorage.getItem('deskling-pet')
      return pets.find((item) => item.id === saved)?.id ?? 'rabbit'
    } catch {
      return 'rabbit'
    }
  })
  useEffect(() => {
    try { localStorage.setItem('deskling-pet', pet) } catch { /* Storage may be disabled. */ }
  }, [pet])
  return [pet, setPet] as const
}

export function Pet({ pet, mood = 'idle', animate = true }: {
  pet: PetId
  mood?: PetMood
  animate?: boolean
}) {
  return <svg className={`pet pet--${pet} ${animate ? `pet--${mood}` : ''}`} viewBox="0 0 240 220" aria-hidden="true">
    <ellipse cx="120" cy="197" rx="86" ry="12" fill="#305244" opacity=".10" />
    <g className="pet-body" stroke="#3c5747" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      {pet === 'rabbit' && <>
        <path d="M71 105C55 79 47 43 58 27c13-19 31 12 40 54m44 0c9-42 27-73 40-54 11 16 3 52-13 78" fill="#f6eddb" />
        <path d="M75 81c-10-23-14-43-8-46 5-4 14 13 20 38m66 0c6-25 15-42 20-38 6 3 2 23-8 46" fill="#eabfac" stroke="none" />
        <path d="M203 158c15-6 22 4 15 14-5 8-15 10-24 7" fill="#f6eddb" />
        <path d="M120 74c47 0 83 23 89 59 8 45-24 62-89 62S23 178 31 133c6-36 42-59 89-59Z" fill="#f6eddb" />
        <path d="M120 147c27 0 48 17 46 40-25 10-67 10-92 0-2-23 19-40 46-40Z" fill="#fff7e9" stroke="none" />
        <path d="M77 187q7-11 17-8m52 0q10-3 17 8" fill="none" />
      </>}
      {pet === 'cat' && <>
        <path d="M183 166c22 1 29-16 21-27-7-11 3-18 12-12 17 11 14 50-19 58" fill="#dfad85" />
        <path d="M47 110 46 56q1-13 12-7l41 27q21-5 42 0l41-27q11-6 12 7l-1 54q17 18 17 41c0 31-31 44-90 44s-90-13-90-44q0-23 17-41Z" fill="#dfad85" />
        <path d="m58 65 26 17-24 14m122-31-26 17 24 14" fill="#f2c7af" stroke="none" />
        <path d="M109 78l4 17m18-17-4 17m64 36 15-3m-156 3-15-3" fill="none" opacity=".6" />
        <path d="M75 183q5-9 16-8m58 0q11-1 16 8" fill="none" />
      </>}
      {pet === 'frog' && <>
        <path d="M37 128q-10-9-6-26c4-20 18-35 37-35q21 0 32 23 20-4 40 0 11-23 32-23c19 0 33 15 37 35q4 17-6 26c24 45-5 67-83 67S13 173 37 128Z" fill="#adc296" />
        <path d="M120 146c29 0 55 14 58 35-22 15-94 15-116 0 3-21 29-35 58-35Z" fill="#dce5ba" stroke="none" />
        <path d="M66 187q-20 0-25-7m133 7q20 0 25-7" fill="none" />
      </>}
      <g className="pet-face">
        <ellipse cx={pet === 'frog' ? 67 : 88} cy={pet === 'frog' ? 104 : 126} rx="5" ry="7" fill="#25342d" stroke="none" />
        <ellipse cx={pet === 'frog' ? 173 : 152} cy={pet === 'frog' ? 104 : 126} rx="5" ry="7" fill="#25342d" stroke="none" />
        <ellipse cx="66" cy="143" rx="10" ry="5" fill="#df9d91" opacity=".78" stroke="none" />
        <ellipse cx="174" cy="143" rx="10" ry="5" fill="#df9d91" opacity=".78" stroke="none" />
        {mood === 'speaking'
          ? <ellipse cx="120" cy="140" rx="5" ry="4" fill="#3c5747" stroke="none" />
          : <path d={pet === 'frog' ? 'M105 132q15 17 30 0' : 'M108 138q6 10 12 0 6 10 12 0'} fill="none" />}
      </g>
    </g>
  </svg>
}
