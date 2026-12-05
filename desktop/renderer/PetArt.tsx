import { Leaf, Star } from 'lucide-react'
import { Pet, pets } from '../../src/Pet'
import type { PetId, PetMood } from '../../src/Pet'
import { extraPets } from '../petCatalog.mjs'
import type { Accessory, DesktopPetId } from './bridge'

type ExtraPetId = Exclude<DesktopPetId, PetId>
export const desktopPets = [...pets, ...extraPets as { id: ExtraPetId; name: string; species: string }[]]

const additions = {
  fox: { eyes: [89, 149], y: 132, cheeks: '#e3a091' },
  pig: { eyes: [86, 154], y: 123, cheeks: '#d78f85' },
  narwhal: { eyes: [92, 143], y: 139, cheeks: '#dba39e' },
  unicorn: { eyes: [99, 151], y: 133, cheeks: '#daa4a1' },
  parrot: { eyes: [93, 143], y: 119, cheeks: '#dc8e77' },
} as const

function ExtraPet({ pet, mood, animate }: { pet: ExtraPetId; mood: PetMood; animate: boolean }) {
  const { eyes, y, cheeks } = additions[pet]
  return <svg className={`pet pet--${pet} ${animate ? `pet--${mood}` : ''}`} viewBox="0 0 240 220" aria-hidden="true">
    <ellipse cx="120" cy="197" rx="86" ry="12" fill="#305244" opacity=".10" />
    <g className="pet-body" stroke="#3c5747" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      {pet === 'fox' && <>
        <path d="M140 171c9 25 45 28 70 9 17-13 18-38 7-50-7 14-19 16-35 13-21-4-40 6-42 28Z" fill="#d88f68" />
        <path d="M202 145q10-4 15-15c8 9 10 23 4 34-10 2-19-5-19-19Z" fill="#f5e7d0" stroke="none" />
        <path d="M40 118 45 57q1-10 10-5l44 34q19-5 40 0l44-34q8-5 10 5l5 61q12 15 9 36-6 39-87 41-80-2-87-41-4-21 7-36Z" fill="#d88f68" />
        <path d="m53 67 30 24-29 13m130-37-30 24 29 13" fill="#efb5a5" stroke="none" />
        <path d="M37 143q28-19 57 3l25 14 26-14q29-22 59-3 5 40-53 48-30 6-59 0-57-8-55-48Z" fill="#f5e7d0" stroke="none" />
        <path d="m112 145 7 3 8-3" fill="none" />
      </>}
      {pet === 'pig' && <>
        <path d="M198 148q23-3 19-13c-3-7-11-2-7 3 5 5 14 0 11-6" fill="none" />
        <path d="M51 109Q40 91 46 62q2-13 14-8l36 21m49 0 34-21q12-5 15 8 6 29-5 47" fill="#eab09f" />
        <path d="m57 65 28 17-26 13m120-30-26 17 24 13" fill="#d99490" stroke="none" />
        <path d="M120 69c53 0 92 29 92 70 0 44-36 56-92 56s-92-12-92-56c0-41 39-70 92-70Z" fill="#eab09f" />
        <ellipse cx="120" cy="148" rx="32" ry="20" fill="#f1c2b0" />
        <path d="M110 145v5m20-5v5M69 187q5-9 16-8m70 0q11-1 16 8" fill="none" />
      </>}
      {pet === 'narwhal' && <>
        <path d="M180 144q19-31 41-29c0 11-6 21-16 28 12 1 22 8 24 18-18 14-34 5-51-4" fill="#91b3bb" />
        <path d="M104 107 119 31q2-8 6 0l12 76" fill="#f0e6c2" />
        <path d="m112 79 18 10m-15-25 12 8m-9-25 7 5" fill="none" opacity=".65" />
        <path d="M123 94c62 0 89 29 82 62-6 28-33 39-81 39-66 0-95-13-95-46 0-32 39-55 94-55Z" fill="#91b3bb" />
        <path d="M37 161q23 19 100 10l48-8q-16 28-63 28-65 0-85-30Z" fill="#dce7dc" stroke="none" />
        <path d="M147 165q12 16 29 10" fill="none" />
      </>}
      {pet === 'unicorn' && <>
        <path d="M161 96q28-24 42-4c6 8 4 15-2 19 19 1 24 18 13 31 16 5 15 22 2 29 9 16-5 28-19 24l-40-13Z" fill="#bccab8" />
        <path d="M60 109 50 66q-4-15 10-10l39 21m43 7 23-29q8-7 11 4l5 44" fill="#f5ebda" />
        <path d="m62 66 24 15-20 16" fill="#e9b5a9" stroke="none" />
        <path d="M111 94 127 29q3-7 7 0l11 65" fill="#ead09d" />
        <path d="m120 69 20 10m-16-28 13 7" fill="none" opacity=".6" />
        <path d="M128 79c43 0 80 31 82 68 2 35-30 50-87 48-58-2-94-17-93-51 1-37 45-65 98-65Z" fill="#f5ebda" />
        <path d="M91 90q35-19 60-2c12 9 4 20-7 18l-17-6q-12 19-39 16-15-4-8-14Z" fill="#e5b6ab" />
        <path d="M70 186q6-10 17-8m66 0q10-2 17 8" fill="none" />
      </>}
      {pet === 'parrot' && <>
        <path d="M156 148q21 11 53 42-14 15-44-4l-21-24Z" fill="#6f9a88" />
        <path d="M99 79c-8-13-7-31 9-38q1 14 8 18 2-17 21-22 6 19-8 33" fill="#d6aa7d" />
        <path d="M118 63c46 0 83 30 88 70 6 37-29 62-86 62-56 0-93-23-88-61 6-38 42-71 86-71Z" fill="#a8bd91" />
        <path d="M53 137c14-13 37-4 41 15 5 22-15 32-32 24-11-5-16-15-9-39Zm130 0c-14-13-37-4-41 15-5 22 15 32 32 24 11-5 16-15 9-39Z" fill="#7ea28a" />
        <path d="M104 131q14-16 28 0-1 10-14 18-13-8-14-18Z" fill="#e3bc85" />
      </>}
      <g className="pet-face">
        {eyes.map((x) => <ellipse key={x} cx={x} cy={y} rx="5" ry="7" fill="#25342d" stroke="none" />)}
        <ellipse cx={eyes[0] - 14} cy={y + 14} rx="9" ry="4.5" fill={cheeks} opacity=".80" stroke="none" />
        <ellipse cx={eyes[1] + 14} cy={y + 14} rx="9" ry="4.5" fill={cheeks} opacity=".80" stroke="none" />
        {mood === 'speaking' ? <ellipse cx="119" cy={pet === 'pig' ? 173 : pet === 'parrot' ? 154 : y + 23} rx="5" ry="4" fill="#3c5747" stroke="none" />
          : <path d={pet === 'pig' ? 'M110 171q9 9 18 0' : pet === 'parrot' ? 'M113 155q5 4 10 0' : `M108 ${y + 21}q11 12 22 0`} fill="none" />}
      </g>
    </g>
  </svg>
}

export function PetArt({ id, accessory, mood = 'idle', small = false }: {
  id: DesktopPetId; accessory: Accessory; mood?: PetMood; small?: boolean
}) {
  const original = pets.find((pet) => pet.id === id)
  return <div className={`desk-pet-art ${small ? 'mini' : ''}`}>
    {original ? <Pet pet={original.id} mood={mood} animate={!small} /> : <ExtraPet pet={id as ExtraPetId} mood={mood} animate={!small} />}
    {accessory === 'bow' && <svg className="desk-accessory bow" viewBox="0 0 40 30" aria-hidden="true">
      <path d="M18 14C4 1 1 7 3 19c1 10 9 5 15-1m4-4C36 1 39 7 37 19c-1 10-9 5-15-1" fill="#e8b59e" stroke="#305244" strokeWidth="2" />
      <rect x="15" y="11" width="10" height="11" rx="4" fill="#f1d9ca" stroke="#305244" strokeWidth="2" />
    </svg>}
    {accessory === 'leaf' && <Leaf className="desk-accessory leaf" fill="#abc29e" aria-hidden="true" />}
    {accessory === 'star' && <Star className="desk-accessory star" fill="#efcd91" aria-hidden="true" />}
  </div>
}
