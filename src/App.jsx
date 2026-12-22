import React from 'react'
import { AppProvider, useApp } from './context/AppContext'
import { Sidebar } from './components/layout/Sidebar'
import { Topbar } from './components/layout/Topbar'
import { ToastContainer } from './components/common/Toast'
import { MemoryDiffModal } from './components/memory/MemoryDiffModal'
import { DashboardPage } from './pages/DashboardPage'
import { StudyMaterialsPage } from './pages/StudyMaterialsPage'
import { AssessmentsPage } from './pages/AssessmentsPage'
import { TutorPage } from './pages/TutorPage'
import { MemoryPage } from './pages/MemoryPage'
import { WeakTopicsPage } from './pages/WeakTopicsPage'
import { RecommendationsPage } from './pages/RecommendationsPage'
import { ProgressPage } from './pages/ProgressPage'
import { SettingsPage } from './pages/SettingsPage'

function AppShell() {
  const { activePage } = useApp()

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />
      case 'materials':
        return <StudyMaterialsPage />
      case 'assessments':
        return <AssessmentsPage />
      case 'tutor':
        return <TutorPage />
      case 'memory':
        return <MemoryPage />
      case 'weak-topics':
        return <WeakTopicsPage />
      case 'recommendations':
        return <RecommendationsPage />
      case 'progress':
        return <ProgressPage />
      case 'settings':
        return <SettingsPage />
      default:
        return <DashboardPage />
    }
  }

  return (
    <div className="min-h-screen flex bg-[#F6F7FB] text-[#111C45]">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar />
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <div key={activePage} className="animate-fade-in">
            {renderPage()}
          </div>
        </main>
        <footer className="border-t border-slate-200/70 py-4 px-4 sm:px-6 lg:px-8 text-[11px] text-slate-500">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>
              <strong className="text-[#111C45]">LearnLoop AI</strong> — Personal Study Tutor with Long-Term Memory
            </span>
            <span>
              Local demo persistence active • Simulated AI mode (FastAPI + LLM-ready architecture)
            </span>
          </div>
        </footer>
      </div>
      <MemoryDiffModal />
      <ToastContainer />
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  )
}
