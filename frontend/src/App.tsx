import React, { useState, useEffect } from 'react';
import { ThemeProvider } from './components/ThemeProvider';
import { LandingPage } from './pages/LandingPage';
import { Dashboard } from './pages/Dashboard';

export function App() {
  const [currentView, setCurrentView] = useState<'landing' | 'dashboard'>('landing');

  // Simple hash-based routing
  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#dashboard') {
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

  return (
    <ThemeProvider defaultTheme="light" storageKey="vibeguard-theme">
      {currentView === 'landing' ? (
        <LandingPage onNavigateDashboard={navigateToDashboard} />
      ) : (
        <Dashboard onNavigateHome={navigateToLanding} />
      )}
    </ThemeProvider>
  );
}
