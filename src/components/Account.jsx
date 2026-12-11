import { motion } from 'framer-motion';
import { NavLink } from 'react-router-dom';
import { ChevronRight, Cloud, CloudOff, HardDrive, LogOut } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useStorageStatus } from '../lib/hooks';
import { IconButton } from './ui';
import Logo from './Logo';

function GoogleIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function GoogleButton({ className = '' }) {
  const { signIn } = useAuth();
  return (
    <motion.button type="button" className={`btn btn-google ${className}`} whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }} onClick={signIn}>
      <GoogleIcon /> Sign in with Google
    </motion.button>
  );
}

export function Avatar({ user, size = 36 }) {
  const initial = (user.displayName || user.email || '?').charAt(0).toUpperCase();
  return user.photoURL ? (
    <img className="avatar" src={user.photoURL} alt="" width={size} height={size} referrerPolicy="no-referrer" />
  ) : (
    <span className="avatar avatar-fallback" style={{ width: size, height: size }}>{initial}</span>
  );
}

export function SyncStatus() {
  const { user } = useAuth();
  const status = useStorageStatus();
  if (!user) return <span className="sync-status"><HardDrive size={12} /> Saved on this device</span>;
  if (status.error) return <span className="sync-status negative" title={status.error}><CloudOff size={12} /> Sync issue</span>;
  if (!status.ready) return <span className="sync-status"><Cloud size={12} /> Syncing…</span>;
  return <span className="sync-status positive"><Cloud size={12} /> Synced to cloud</span>;
}

/** Account panel for the sidebar footer. Clicking the name/avatar opens the profile page. */
export function SidebarAccount({ onNavigate }) {
  const { enabled, ready, user, error, signOut } = useAuth();

  if (enabled && !ready) return <div className="account-card skeleton" />;

  if (!user) {
    return (
      <div className="account-guest">
        <NavLink to="/profile" className={({ isActive }) => `account-card account-link ${isActive ? 'active' : ''}`} onClick={onNavigate}>
          <span className="avatar avatar-fallback" style={{ width: 36, height: 36 }}>G</span>
          <div className="grow">
            <div className="account-name">Guest</div>
            <span className="sync-status"><HardDrive size={12} /> Profile & settings</span>
          </div>
          <ChevronRight size={16} className="account-chevron" />
        </NavLink>
        {enabled && <GoogleButton className="btn-block btn-sm" />}
        {enabled && error && <p className="sidebar-note negative">{error}</p>}
      </div>
    );
  }

  return (
    <div className="account-row">
      <NavLink to="/profile" className={({ isActive }) => `account-card account-link ${isActive ? 'active' : ''}`} onClick={onNavigate} title="Open your profile">
        <Avatar user={user} />
        <div className="grow">
          <div className="account-name">{user.displayName || user.email}</div>
          <SyncStatus />
        </div>
      </NavLink>
      <IconButton icon={LogOut} label="Sign out" className="plain" onClick={signOut} />
    </div>
  );
}

export function LoadingScreen({ text = 'Getting your space ready…' }) {
  return (
    <div className="loading-screen">
      <motion.div animate={{ rotate: 360, scale: [1, 1.08, 1] }} transition={{ rotate: { duration: 6, repeat: Infinity, ease: 'linear' }, scale: { duration: 2, repeat: Infinity } }}>
        <Logo size={56} />
      </motion.div>
      <p className="muted">{text}</p>
    </div>
  );
}
