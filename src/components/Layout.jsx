import { useState } from 'react';
import { Link, NavLink, useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { format } from 'date-fns';
import { ChevronDown, House, Menu } from 'lucide-react';
import { categories, findRoute } from '../config/navigation';
import { IconButton } from './ui';
import Logo from './Logo';
import { LoadingScreen, SidebarAccount } from './Account';
import ErrorBoundary from './ErrorBoundary';
import ThemeToggle from './ThemeToggle';
import { useAuth } from '../lib/auth';
import { useStorageStatus } from '../lib/hooks';

function NavItem({ to, icon: Icon, label, end, sub, onNavigate }) {
  return (
    <NavLink to={to} end={end} onClick={onNavigate} className={`nav-item ${sub ? 'sub' : ''}`}>
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span layoutId="nav-active" className="nav-active" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />
          )}
          <Icon size={sub ? 16 : 18} className="nav-icon" />
          <span className="nav-text">{label}</span>
        </>
      )}
    </NavLink>
  );
}

function Sidebar({ open, onClose }) {
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState({});

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
        )}
      </AnimatePresence>
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Link to="/" className="brand" onClick={onClose}>
          <Logo size={34} />
          <span>Bloom</span>
        </Link>

        <nav className="nav">
          <NavItem to="/" end icon={House} label="Home" onNavigate={onClose} />
          <p className="nav-section">Spaces</p>
          {categories.map((c) => {
            const active = pathname.startsWith(c.path);
            const isOpen = expanded[c.id] ?? active;
            return (
              <div key={c.id} className={`nav-group ${active ? 'active' : ''}`}>
                <button
                  type="button"
                  className="nav-item nav-group-btn"
                  aria-expanded={isOpen}
                  onClick={() => setExpanded((e) => ({ ...e, [c.id]: !isOpen }))}
                >
                  <c.icon size={18} className="nav-icon" />
                  <span className="nav-text">{c.label}</span>
                  <motion.span className="nav-chevron" animate={{ rotate: isOpen ? 180 : 0 }}>
                    <ChevronDown size={15} />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      className="nav-sub"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <NavItem to={c.path} end icon={c.icon} label="Overview" sub onNavigate={onClose} />
                      {c.items.map((i) => (
                        <NavItem key={i.path} to={i.path} icon={i.icon} label={i.label} sub onNavigate={onClose} />
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <SidebarAccount onNavigate={onClose} />
        </div>
      </aside>
    </>
  );
}

export default function Layout() {
  const location = useLocation();
  const outlet = useOutlet();
  const [open, setOpen] = useState(false);
  const { category, item } = findRoute(location.pathname);
  const { ready: authReady, user } = useAuth();
  const storage = useStorageStatus();
  const loading = !authReady || !storage.ready;

  return (
    <div className="app">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="main">
        <header className="topbar">
          <IconButton icon={Menu} label="Open menu" className="menu-btn" onClick={() => setOpen(true)} size={18} />
          <div className="crumbs">
            {category ? (
              <>
                <Link to={category.path}>{category.label}</Link>
                {item && (
                  <>
                    <span className="crumb-sep">/</span>
                    <span>{item.label}</span>
                  </>
                )}
              </>
            ) : (
              <span>{location.pathname === '/profile' ? 'Profile' : 'Home'}</span>
            )}
          </div>
          <span className="topbar-date">{format(new Date(), 'EEEE, d MMMM')}</span>
          <ThemeToggle />
        </header>
        <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo(0, 0)}>
          <motion.main
            key={loading ? 'loading' : location.pathname}
            className="content"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            {loading ? <LoadingScreen text={user ? 'Syncing your data…' : undefined} /> : <ErrorBoundary resetKey={location.pathname}>{outlet}</ErrorBoundary>}
          </motion.main>
        </AnimatePresence>
      </div>
    </div>
  );
}
