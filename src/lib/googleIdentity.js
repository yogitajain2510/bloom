/**
 * Google sign-in via Google Identity Services (accounts.google.com).
 *
 * Firebase's built-in popup loads a page from <project>.firebaseapp.com, which some company networks block.
 * This gets a Google access token straight from accounts.google.com instead; it is then exchanged for a
 * Firebase session (sign-in) or used directly with the Sheets API.
 */
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export const gisEnabled = Boolean(CLIENT_ID);

let loading = null;

const ready = () => Boolean(window.google?.accounts?.oauth2);

function loadGis() {
  if (ready()) return Promise.resolve();
  loading ||= new Promise((resolve, reject) => {
    const fail = (message) => {
      loading = null;
      script.remove();
      reject(Object.assign(new Error(message), { code: 'gis/load-failed' }));
    };
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    // A filtered network can answer with a block page instead of the script, so check it really loaded
    script.onload = () => {
      let tries = 0;
      const check = () => {
        if (ready()) resolve();
        else if (++tries > 20) fail('Google sign-in was blocked by your network or browser (accounts.google.com/gsi/client didn’t load). Try another network or allow accounts.google.com.');
        else setTimeout(check, 100);
      };
      check();
    };
    script.onerror = () => fail('Couldn’t reach Google sign-in. Check your connection.');
    document.head.appendChild(script);
  });
  return loading;
}

const ERROR_CODES = {
  popup_closed: 'auth/popup-closed-by-user',
  popup_failed_to_open: 'auth/popup-blocked',
};

/** Opens Google's account/consent popup. Must be called from a click handler (unless prompt is 'none', which never shows UI). */
export async function requestGoogleToken({ scope, prompt = '', loginHint = '' }) {
  await loadGis();
  return new Promise((resolve, reject) => {
    // A silent request can hang if the browser blocks third-party sign-in cookies, so give up after a while
    const timer = prompt === 'none'
      ? setTimeout(() => reject(Object.assign(new Error('Silent Google sign-in timed out.'), { code: 'gis/timeout' })), 15000)
      : null;
    const settle = (fn, value) => {
      clearTimeout(timer);
      fn(value);
    };
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope,
      prompt,
      login_hint: loginHint,
      callback: (res) => {
        if (res.error) settle(reject, Object.assign(new Error(res.error_description || res.error), { code: `gis/${res.error}` }));
        else settle(resolve, res);
      },
      error_callback: (err) => {
        settle(reject, Object.assign(new Error(err.message || err.type), { code: ERROR_CODES[err.type] ?? `gis/${err.type}` }));
      },
    });
    client.requestAccessToken();
  });
}

export const grantedScope = (res, scope) => window.google.accounts.oauth2.hasGrantedAllScopes(res, scope);
