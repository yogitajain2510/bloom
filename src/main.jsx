import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.jsx';
import AuthProvider from './components/AuthProvider.jsx';
import SheetsSyncProvider from './components/SheetsSyncProvider.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SheetsSyncProvider>
          <App />
        </SheetsSyncProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
