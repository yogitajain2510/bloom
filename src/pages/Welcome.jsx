import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Cloud, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { categories } from '../config/navigation';
import { useAuth } from '../lib/auth';
import { Avatar, GoogleButton } from '../components/Account';
import Backdrop from '../components/Backdrop';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';

const rise = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { type: 'spring', stiffness: 220, damping: 26, delay },
});

export default function Welcome() {
  const { enabled, error, user, signIn, signOut, continueAsGuest } = useAuth();
  const navigate = useNavigate();
  const enterAsGuest = () => {
    continueAsGuest();
    navigate('/');
  };

  return (
    <div className="welcome">
      <div className="welcome-theme"><ThemeToggle /></div>
      <Backdrop />

      <div className="welcome-split">
        {/* Left: story */}
        <section className="welcome-story">
          <motion.div className="welcome-brand" {...rise(0)}>
            <Logo size={38} />
            <span>Bloom</span>
          </motion.div>

          <motion.h1 className="welcome-title" {...rise(0.08)}>
            Your whole life, <em>beautifully</em> in one place.
          </motion.h1>
          <motion.p className="welcome-lead" {...rise(0.16)}>
            Plan your days, track your money, care for your skin and hair, grow your career, follow your cycle and make
            time to breathe. One calm, private space for everything you juggle.
          </motion.p>

          <div className="welcome-spaces">
            {categories.map((c, i) => (
              <motion.div key={c.id} className="space-chip" {...rise(0.24 + i * 0.05)} whileHover={{ y: -3 }}>
                <span className="space-icon"><c.icon size={16} /></span>
                <span>
                  <strong>{c.label}</strong>
                  <small>{c.items.map((item) => item.label).join(' · ')}</small>
                </span>
              </motion.div>
            ))}
          </div>

          <motion.p className="welcome-foot" {...rise(0.6)}>
            <Sparkles size={14} /> Made for women who do it all, at their own pace.
          </motion.p>
        </section>

        {/* Right: sign in */}
        <motion.section
          className="welcome-login"
          initial={{ opacity: 0, x: 30, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 180, damping: 24, delay: 0.2 }}
        >
          <div className="login-head">
            <motion.span animate={{ rotate: 360 }} transition={{ duration: 30, repeat: Infinity, ease: 'linear' }} style={{ display: 'inline-flex' }}>
              <Logo size={52} />
            </motion.span>
            <h2>Welcome to Bloom</h2>
            <p>Start where you left off, or explore as a guest.</p>
          </div>

          {user ? (
            <div className="login-actions">
              <div className="login-user">
                <Avatar user={user} size={44} />
                <div>
                  <strong>{user.displayName || 'Signed in'}</strong>
                  <span>{user.email}</span>
                </div>
              </div>
              <motion.button type="button" className="btn btn-primary btn-lg btn-block" whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }} onClick={() => navigate('/')}>
                Go to Home <ArrowRight size={18} />
              </motion.button>
              <button type="button" className="link-btn" style={{ alignSelf: 'center' }} onClick={signOut}>Not you? Sign out</button>
            </div>
          ) : (
            <div className="login-actions">
              {enabled && <GoogleButton className="btn-lg btn-block" />}
              {enabled && <div className="login-divider"><span>or</span></div>}
              <motion.button type="button" className="btn btn-primary btn-lg btn-block" whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }} onClick={enterAsGuest}>
                {enabled ? 'Continue as guest' : 'Get started'} <ArrowRight size={18} />
              </motion.button>
            </div>
          )}

          {!user && error && (
            <motion.div className="login-error" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
              <span>{error}</span>
              <button type="button" className="link-btn" onClick={signIn}>Try again</button>
            </motion.div>
          )}

          <ul className="login-notes">
            {enabled && <li><Cloud size={15} /> Signed in: your data is backed up and synced across devices</li>}
            <li><Lock size={15} /> As a guest, everything stays private in this browser</li>
            <li><ShieldCheck size={15} /> No ads, no selling your data. It’s just yours.</li>
          </ul>
        </motion.section>
      </div>
    </div>
  );
}
