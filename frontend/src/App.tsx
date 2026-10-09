import React, { useState, useEffect } from 'react';
import { ThemeProvider } from './components/ThemeProvider';
import { LandingPage } from './pages/LandingPage';
import { Dashboard } from './pages/Dashboard';
import { EmbedPassportPage } from './pages/EmbedPassportPage';
import { DemoLoginPage } from './pages/DemoLoginPage';

export function App() {
  const [currentView, setCurrentView] = useState<'landing' | 'dashboard' | 'embed'>('landing');
  const [embedId, setEmbedId] = useState<string | null>(null);
  
  // Hackathon demo mode state
  const [demoUser, setDemoUser] = useState<string | null>(null);

  // Simple hash-based routing
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#embed/passport/')) {
        const id = hash.replace('#embed/passport/', '');
        setEmbedId(id);
        setCurrentView('embed');
      } else if (hash === '#dashboard') {
        setCurrentView('dashboard');
      } else {
        setCurrentView('landing');
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    handleHashChange(); // Check on initial load

    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateToDashboard = () => {
    window.location.hash = 'dashboard';
  };

  const navigateToLanding = () => {
    window.location.hash = '';
  };

  const handleLogout = () => {
    setDemoUser(null);
    window.location.hash = '';
  };

  if (currentView === 'embed' && embedId) {
    return (
      <ThemeProvider defaultTheme="light" storageKey="vibeguard-theme">
        <EmbedPassportPage referenceId={embedId} />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider defaultTheme="light" storageKey="vibeguard-theme">
      {!demoUser ? (
        <DemoLoginPage onLogin={(email) => setDemoUser(email)} />
      ) : (
        currentView === 'landing' ? (
          <LandingPage 
            onNavigateDashboard={navigateToDashboard} 
            demoUser={demoUser}
            onLogout={handleLogout}
          />
        ) : (
          <Dashboard 
            onNavigateHome={navigateToLanding}
            demoUser={demoUser}
            onLogout={handleLogout}
          />
        )
      )}
    </ThemeProvider>
  );
}
