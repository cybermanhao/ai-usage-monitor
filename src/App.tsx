import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { MainLayout } from './components/layout/MainLayout';
import { UnlockScreen } from './components/layout/UnlockScreen';
import { SetupScreen } from './components/layout/SetupScreen';
import { Dashboard } from './pages/Dashboard';
import { Settings } from './pages/Settings';
import { WallpaperEditor } from './pages/WallpaperEditor';
import * as api from './services/tauri';
import './styles/globals.css';

type AppState = 'loading' | 'setup' | 'locked' | 'unlocked';

function App() {
  const [state, setState] = useState<AppState>('loading');

  useEffect(() => {
    const checkInit = async () => {
      try {
        const initialized = await api.isInitialized();
        setState(initialized ? 'locked' : 'setup');
      } catch (e) {
        console.error('Failed to check initialization:', e);
        setState('setup');
      }
    };
    checkInit();
  }, []);

  const handleUnlock = async () => {
    setState('unlocked');
  };

  if (state === 'loading') {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-primary)',
        color: 'var(--text-muted)'
      }}>
        Loading...
      </div>
    );
  }

  if (state === 'setup') {
    return <SetupScreen />;
  }

  if (state === 'locked') {
    return <UnlockScreen onUnlock={handleUnlock} />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="wallpaper" element={<WallpaperEditor />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
