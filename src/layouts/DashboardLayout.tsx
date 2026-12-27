import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, Bot, BookOpen, FileText, Users, MessagesSquare, Headphones,
  BarChart3, Settings, LogOut, Menu, X, Bell, Search, ChevronRight, ExternalLink,
  PanelLeftClose, PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import AmbientBackground from '@/components/AmbientBackground';
import AssistantWidget from '@/components/AssistantWidget';
import ThemeToggle from '@/components/ThemeToggle';

export const NAV_ITEMS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/chat', label: 'AI Chatbot', icon: Bot },
  { to: '/app/knowledge', label: 'Knowledge Base', icon: BookOpen },
  { to: '/app/documents', label: 'Documents', icon: FileText },
  { to: '/app/leads', label: 'Lead Management', icon: Users },
  { to: '/app/conversations', label: 'Conversations', icon: MessagesSquare },
  { to: '/app/support', label: 'Human Support', icon: Headphones },
  { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

function SidebarContent({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}) {
  const { user, startup, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex h-full flex-col">
      <div className={`flex items-center border-b border-white/10 py-5 ${collapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-night-700 bg-night-950">
            <Bot className="h-4 w-4 text-[#00E5FF]" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-semibold uppercase tracking-[0.14em]">{startup?.name || 'SAHAYAK AI'}</p>
              <p className="font-mono text-[10px] text-ink-muted">AI WORKSPACE</p>
            </div>
          )}
        </div>
        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="hidden rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-white/5 hover:text-ink lg:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {onToggleCollapse && collapsed && (
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand sidebar"
          aria-label="Expand sidebar"
          className="mx-auto mt-3 hidden rounded-lg p-2 text-ink-muted transition-colors hover:bg-white/5 hover:text-accent-cyan lg:inline-flex"
        >
          <PanelLeftOpen className="h-4 w-4" />
        </button>
      )}

      <nav className="slim-scroll flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            title={collapsed ? item.label : undefined}
            onClick={onNavigate}
            className={`group relative flex items-center rounded-xl py-2.5 text-sm font-medium transition-colors ${
              collapsed ? 'justify-center px-0' : 'gap-3 px-3'
            }`}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded border border-night-700 bg-night-800 before:absolute before:inset-y-1.5 before:left-0 before:w-[2px] before:bg-[#00E5FF]"
                  />
                )}
                <item.icon className={`relative z-10 h-[18px] w-[18px] shrink-0 transition-colors ${isActive ? 'text-accent-cyan' : 'text-ink-muted group-hover:text-accent-cyan'}`} />
                {!collapsed && (
                  <>
                    <span className={`relative z-10 flex-1 truncate transition-colors ${isActive ? 'text-ink font-semibold' : 'text-ink-muted group-hover:text-ink'}`}>
                      {item.label}
                    </span>
                    <ChevronRight className={`relative z-10 h-3.5 w-3.5 transition-all ${isActive ? 'text-accent-cyan opacity-100' : 'opacity-0 group-hover:opacity-50'}`} />
                  </>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className={`glass-card flex items-center rounded-xl p-2.5 ${collapsed ? 'justify-center' : 'gap-3'}`}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-purple to-primary-500 font-display text-sm font-bold text-white shadow-glow-purple">
            {user?.avatarInitials || 'SA'}
          </div>
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{user?.name || 'Workspace User'}</p>
                <p className="truncate text-[11px] text-ink-muted">
                  {startup?.plan || 'Pro'} · {user?.role === 'SUPPORT_AGENT' ? 'Agent' : 'Admin'}
                </p>
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-red-500/10 hover:text-red-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [openTickets, setOpenTickets] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    apiRequest<{ summary: { open: number } }>('/support?group=open&limit=1')
      .then((d) => setOpenTickets(d.summary.open))
      .catch(() => undefined);
  }, [location.pathname]);

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <div className="relative flex min-h-screen">
      <AmbientBackground intensity="subtle" />

      {/* desktop collapsible glass sidebar */}
      <aside
        style={{ width: collapsed ? 78 : 256 }}
        className="glass-sidebar fixed inset-y-0 left-0 z-30 hidden border-r border-night-700 transition-[width] duration-300 lg:block"
      >
        <SidebarContent collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />
      </aside>

      {/* mobile sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              className="glass-card glass-card-strong fixed bottom-3 left-3 top-3 z-50 w-72 !rounded-2xl lg:hidden"
              initial={{ x: -320 }} animate={{ x: 0 }} exit={{ x: -320 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            >
              <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-4 rounded-lg p-1.5 text-ink-muted hover:bg-white/5">
                <X className="h-5 w-5" />
              </button>
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* main content */}
      <div
        className={`flex min-h-screen flex-1 flex-col transition-[padding] duration-300 ${
          collapsed ? 'lg:pl-[78px]' : 'lg:pl-[256px]'
        }`}
      >
        {/* Minimalist black technical topbar */}
        <header className="sticky top-0 z-20 border-b border-night-700 bg-night-950/90 backdrop-blur-xl">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-ink-muted hover:bg-white/5 lg:hidden" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden max-w-md flex-1 items-center gap-2 rounded-xl border border-white/10 bg-night-900/50 px-3.5 py-2 text-sm text-ink-muted transition-colors focus-within:border-accent-cyan/50 md:flex">
              <Search className="h-4 w-4" />
              <input
                placeholder="Search conversations, leads, documents…"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                    navigate('/app/conversations');
                  }
                }}
                className="w-full bg-transparent text-ink outline-none placeholder:text-ink-muted/65"
              />
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onClick={() => navigate('/')}
                className="btn-secondary hidden !rounded-xl !px-3.5 !py-2 !text-xs sm:inline-flex"
              >
                Home <ExternalLink className="h-3 w-3" />
              </button>

              <ThemeToggle />

              {/* Notifications popover */}
              <div className="relative">
                <button
                  onClick={() => { setNotifOpen((o) => !o); setProfileOpen(false); }}
                  className="btn-secondary relative !rounded-xl !p-2.5"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {openTickets > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-warn shadow-[0_0_8px_#F59E0B]" />}
                </button>
                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      className="glass-card glass-card-strong absolute right-0 top-12 w-72 p-4"
                    >
                      <p className="font-display text-sm font-semibold">Notifications</p>
                      <p className="mt-2 text-xs text-ink-muted">
                        {openTickets > 0
                          ? `You have ${openTickets} open human support ticket${openTickets === 1 ? '' : 's'} waiting for review.`
                          : 'All caught up — no escalated tickets pending.'}
                      </p>
                      <button
                        onClick={() => { setNotifOpen(false); navigate('/app/support'); }}
                        className="btn-secondary mt-3 w-full !py-2 !text-xs"
                      >
                        Open Human Support
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Profile dropdown */}
              <div className="relative">
                <button
                  onClick={() => { setProfileOpen((o) => !o); setNotifOpen(false); }}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-accent-purple to-primary-500 font-display text-sm font-bold text-white shadow-glow-purple transition-transform hover:scale-105"
                  aria-label="Profile menu"
                >
                  {user?.avatarInitials || 'SA'}
                </button>
                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      className="glass-card glass-card-strong absolute right-0 top-12 w-56 p-2"
                    >
                      <div className="border-b border-white/10 px-3 py-2">
                        <p className="truncate text-sm font-semibold">{user?.name}</p>
                        <p className="truncate text-xs text-ink-muted">{user?.email}</p>
                      </div>
                      <button
                        onClick={() => { setProfileOpen(false); navigate('/app/settings'); }}
                        className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-ink-muted transition-colors hover:bg-white/5 hover:text-ink"
                      >
                        <Settings className="h-3.5 w-3.5" /> Settings & Password
                      </button>
                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-red-500 transition-colors hover:bg-red-500/10"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Sign out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-6 lg:p-7">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <AssistantWidget />
    </div>
  );
}
