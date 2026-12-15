import { useState, Suspense, lazy } from 'react'
import BottomNav, { MoreSheet, Sidebar } from './components/BottomNav'
import { ThemeProvider, useTheme } from './features/theme/ThemeProvider'
import { useReminderScheduler } from './features/notifications/useReminderScheduler'
import { useSyncScheduler } from './features/obsidianSync/useSyncScheduler'
import TodayView from './life/views/TodayView'
import TodosView from './views/TodosView'

const WeekView = lazy(() => import('./life/views/WeekView'))
const GoalsHub = lazy(() => import('./life/views/GoalsHub'))
const NotesView = lazy(() => import('./life/views/NotesView'))
const CoachesView = lazy(() => import('./life/views/CoachesView'))
const LibraryView = lazy(() => import('./life/views/LibraryView'))
const MeView = lazy(() => import('./life/views/MeView'))
const SettingsView = lazy(() => import('./views/SettingsView'))

export type View = 'today' | 'week' | 'tasks' | 'goals' | 'notes' | 'coaches' | 'library' | 'me'

const VIEW_KEY = 'active-view'

function AppShell() {
  const [activeView, setActiveViewState] = useState<View>(() => (sessionStorage.getItem(VIEW_KEY) as View) || 'today')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const { profileName } = useTheme()

  useReminderScheduler()
  useSyncScheduler()

  const setActiveView = (v: View) => {
    sessionStorage.setItem(VIEW_KEY, v)
    setActiveViewState(v)
    document.querySelector('.app-main')?.scrollTo({ top: 0 })
  }
  const openSettings = () => setSettingsOpen(true)

  return (
    <>
      <div className="app-backdrop" />
      <div className="app-frame">
        <Sidebar active={activeView} onChange={setActiveView} name={profileName} />
        <main className="app-main">
          <div className="app-content">
            <Suspense fallback={null}>
              {activeView === 'today' && <TodayView onOpenSettings={openSettings} onNavigate={setActiveView} />}
              {activeView === 'week' && <WeekView onOpenSettings={openSettings} />}
              {activeView === 'tasks' && <TodosView onOpenSettings={openSettings} />}
              {activeView === 'goals' && <GoalsHub onOpenSettings={openSettings} />}
              {activeView === 'notes' && <NotesView onOpenSettings={openSettings} />}
              {activeView === 'coaches' && <CoachesView onOpenSettings={openSettings} onNavigate={setActiveView} />}
              {activeView === 'library' && <LibraryView onOpenSettings={openSettings} />}
              {activeView === 'me' && <MeView onOpenSettings={openSettings} onNavigate={setActiveView} />}
            </Suspense>
          </div>
        </main>
      </div>
      <BottomNav active={activeView} onChange={setActiveView} onMore={() => setMoreOpen(true)} />
      {moreOpen && <MoreSheet onClose={() => setMoreOpen(false)} onChange={setActiveView} />}
      {settingsOpen && (
        <Suspense fallback={null}>
          <SettingsView onClose={() => setSettingsOpen(false)} />
        </Suspense>
      )}
    </>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  )
}
