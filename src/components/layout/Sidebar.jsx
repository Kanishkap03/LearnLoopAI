import React from 'react'
import {
  LayoutDashboard,
  Bot,
  FileText,
  ClipboardCheck,
  Brain,
  AlertTriangle,
  Sparkles,
  TrendingUp,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
  RefreshCw,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'materials', label: 'Study Materials', icon: FileText },
  { id: 'assessments', label: 'Practice & Assessments', icon: ClipboardCheck },
  { id: 'tutor', label: 'AI Tutor', icon: Bot, badge: 'AI' },
  { id: 'memory', label: 'My Learning Memory', icon: Brain, highlight: true },
  { id: 'weak-topics', label: 'Weak Topic Analysis', icon: AlertTriangle },
  { id: 'recommendations', label: 'Study Recommendations', icon: Sparkles },
  { id: 'progress', label: 'Progress Tracking', icon: TrendingUp },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function Sidebar() {
  const {
    activePage,
    navigate,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    state,
  } = useApp()

  const unresolvedCount = state.weakMemories.filter((w) => !w.resolved).length

  const renderContent = (isMobile = false) => {
    const collapsed = !isMobile && sidebarCollapsed

    return (
      <div className="flex flex-col h-full bg-[#111C45] text-white select-none">
        {/* Brand Header */}
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center px-3' : 'justify-between px-5'
          } h-[72px] border-b border-white/10 shrink-0`}
        >
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-3 text-left min-w-0"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#5368E7] to-[#7D8CF8] flex items-center justify-center shadow-lg shadow-[#5368E7]/30 shrink-0">
              <RefreshCw className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-[16px] font-bold tracking-tight leading-none flex items-center gap-1">
                  <span>LearnLoop</span>
                  <span className="text-[#8FA0FF]">AI</span>
                </div>
                <p className="text-[11px] text-indigo-200/70 mt-1 truncate">
                  Memory-Powered Tutor
                </p>
              </div>
            )}
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-1.5 rounded-lg text-indigo-200 hover:bg-white/10 hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1.5">
          {!collapsed && (
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-200/50">
              Learning Workspace
            </p>
          )}

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activePage === item.id
            const showWeakBadge = item.id === 'weak-topics' && unresolvedCount > 0 && !collapsed

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                title={collapsed ? item.label : undefined}
                className={`group w-full flex items-center ${
                  collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                } py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-[#5368E7] text-white shadow-lg shadow-[#5368E7]/25'
                    : 'text-indigo-100/75 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 transition-transform duration-150 ${
                      isActive ? 'text-white' : 'text-indigo-200/80 group-hover:text-white group-hover:scale-105'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>

                {!collapsed && item.badge && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                      isActive ? 'bg-white/20 text-white' : 'bg-[#5368E7]/30 text-indigo-100'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}

                {!collapsed && item.highlight && !item.badge && (
                  <span
                    className={`w-2 h-2 rounded-full ${
                      state.preferences.memoryEnabled ? 'bg-emerald-400 animate-pulse-soft' : 'bg-slate-400'
                    }`}
                    title={state.preferences.memoryEnabled ? 'Memory Active' : 'Memory Paused'}
                  />
                )}

                {showWeakBadge && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      isActive ? 'bg-white/20 text-white' : 'bg-red-500/90 text-white'
                    }`}
                  >
                    {unresolvedCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* Long-Term Memory Status Widget */}
        <div className={`px-3 pb-3 ${collapsed ? 'flex justify-center' : ''}`}>
          {collapsed ? (
            <button
              type="button"
              onClick={() => navigate('memory')}
              title={`Memory Engine: ${state.preferences.memoryEnabled ? 'Active' : 'Paused'}`}
              className="w-11 h-11 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] flex items-center justify-center relative"
            >
              <Brain className="w-5 h-5 text-[#9AA9FF]" />
              <span
                className={`absolute top-2 right-2 w-2 h-2 rounded-full ${
                  state.preferences.memoryEnabled ? 'bg-emerald-400' : 'bg-slate-400'
                }`}
              />
            </button>
          ) : (
            <div className="rounded-2xl bg-gradient-to-br from-white/[0.09] to-white/[0.03] border border-white/10 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      state.preferences.memoryEnabled ? 'bg-emerald-400 animate-pulse-soft' : 'bg-slate-400'
                    }`}
                  />
                  <span className="text-xs font-semibold text-white">
                    {state.preferences.memoryEnabled ? 'Memory Synced' : 'Memory Paused'}
                  </span>
                </div>
                <span className="text-[10px] font-medium text-indigo-200/70">
                  {state.sessions.length} sessions
                </span>
              </div>
              <p className="text-[11px] text-indigo-200/70 mt-1.5 leading-relaxed">
                {unresolvedCount > 0
                  ? `Tracking ${unresolvedCount} active mistake pattern${unresolvedCount === 1 ? '' : 's'} for adaptive tutoring.`
                  : 'All tracked mistakes resolved! Great job.'}
              </p>
              <button
                type="button"
                onClick={() => navigate('memory')}
                className="mt-2.5 w-full py-1.5 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-white transition-colors"
              >
                Inspect Memory Vault
              </button>
            </div>
          )}
        </div>

        {/* Collapse Toggle (Desktop) */}
        {!isMobile && (
          <div className="p-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium text-indigo-200/80 hover:text-white hover:bg-white/[0.08] transition-colors"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span>Collapse Sidebar</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 z-30 ${
          sidebarCollapsed ? 'w-[78px]' : 'w-[264px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#111C45]/50 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[272px] max-w-[85vw] h-full shadow-2xl z-10">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  )
}
