import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { desk } from './bridge'
import type { Snapshot } from './bridge'
import { DesktopPet } from './DesktopPet'
import { Settings } from './Settings'
import '../../src/styles.css'
import './desktop.css'

const showSettings = new URLSearchParams(location.search).get('window') === 'settings'
document.documentElement.dataset.surface = showSettings ? 'settings' : 'pet'

function DesktopApp() {
  const [state, setState] = useState<Snapshot | null>(null)
  useEffect(() => {
    const remove = desk.onState(setState)
    void desk.state().then((initial) => { if (initial) setState(initial) })
    return remove
  }, [])
  return state ? showSettings ? <Settings state={state} /> : <DesktopPet state={state} /> : null
}

createRoot(document.getElementById('root')!).render(<DesktopApp />)
