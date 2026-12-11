import { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

const RELOAD_FLAG = 'bloom:chunk-reload';

// A page's code failed to download (new deploy or dev server re-bundle): a fresh load fixes it
const isLoadError = (err) =>
  /dynamically imported module|Importing a module script failed|Outdated Optimize Dep|Loading chunk|error loading dynamically/i.test(
    String(err?.message ?? err),
  );

/**
 * Catches errors inside a page so the rest of the app (sidebar, navigation) keeps working.
 * Reset by changing `resetKey` (the current route), so navigating away recovers automatically.
 */
export default class ErrorBoundary extends Component {
  state = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.resetKey ? { error: null, resetKey: props.resetKey } : null;
  }

  componentDidCatch(error, info) {
    console.error('Bloom: page crashed', error, info?.componentStack);
    if (isLoadError(error) && !sessionStorage.getItem(RELOAD_FLAG)) {
      sessionStorage.setItem(RELOAD_FLAG, '1');
      window.location.reload();
    }
  }

  componentDidUpdate() {
    if (!this.state.error) sessionStorage.removeItem(RELOAD_FLAG);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
        <div className="stack" style={{ alignItems: 'center' }}>
          <span className="icon-badge"><AlertTriangle size={20} /></span>
          <h3 className="display" style={{ fontSize: '1.3rem' }}>This page couldn’t load</h3>
          <p className="muted small">Your data is safe. Reloading usually fixes this; you can also pick another page from the menu.</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            <RefreshCw size={16} /> Reload
          </button>
          <details className="small muted" style={{ textAlign: 'left', width: '100%' }}>
            <summary>Technical details</summary>
            <code style={{ whiteSpace: 'pre-wrap', display: 'block', marginTop: 8 }}>{String(this.state.error?.message ?? this.state.error)}</code>
          </details>
        </div>
      </div>
    );
  }
}
