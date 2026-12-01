import { useState } from 'react'
import type { JSX } from 'react'

import ConfirmDialog from './components/confirm-dialog'
import CopyrightInfo from './components/copyright-info'
import NavigationBar from './components/navigation-bar'
import ConvertHome from './views/convert-home'
import ConvertSettings from './views/convert-settings'

export default function App(): JSX.Element {
  const [view, setView] = useState<'home' | 'settings'>('home')

  return (
    <div className="window-frame flex h-full flex-col overflow-hidden">
      <NavigationBar view={view} onNavigate={setView} />
      <main className="min-h-0 flex-1 overflow-y-auto">
        {view === 'home' ? <ConvertHome /> : <ConvertSettings />}
      </main>
      <CopyrightInfo />
      <ConfirmDialog />
    </div>
  )
}
