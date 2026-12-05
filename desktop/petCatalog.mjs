export const extraPets = [
  { id: 'fox', name: 'Juniper', species: 'Fox' },
  { id: 'pig', name: 'Peaches', species: 'Pig' },
  { id: 'narwhal', name: 'Nori', species: 'Narwhal' },
  { id: 'unicorn', name: 'Lumi', species: 'Unicorn' },
  { id: 'parrot', name: 'Pip', species: 'Parrot' },
]

export const desktopPetIds = ['rabbit', 'cat', 'frog', ...extraPets.map(({ id }) => id)]
