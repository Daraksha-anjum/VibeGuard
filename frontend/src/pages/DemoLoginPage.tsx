import React, { useState, useEffect } from 'react';
import { Shield, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';

interface DemoLoginPageProps {
  onLogin: (email: string) => void;
}

export function DemoLoginPage({ onLogin }: DemoLoginPageProps) {
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionStage, setTransitionStage] = useState<'A' | 'B' | 'C'>('A');

  const ACCOUNTS = [
    'darakshaanjum111@gmail.com',
    'amruthavarshini23@gmail.com'
  ];

  const handleContinue = () => {
    if (!selectedAccount) return;
    setIsTransitioning(true);
    
    // Stage A: Fade out login panel (handled by CSS class)
    setTimeout(() => {
      // Stage B: Brand reveal
      setTransitionStage('B');
      
      setTimeout(() => {
        // Stage C: Enter application
        setTransitionStage('C');
        
        setTimeout(() => {
          onLogin(selectedAccount);
        }, 800); // Wait for fade out
      }, 2000); // Hold brand reveal
    }, 400); // Button loading/fade delay
  };

  if (transitionStage === 'B' || transitionStage === 'C') {
    return (
      <div className="min-h-screen bg-background text-text flex flex-col items-center justify-center relative overflow-hidden">
        {/* Ambient lighting */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand/10 blur-[120px] rounded-full pointer-events-none"></div>
        
        <div className={`flex flex-col items-center z-10 transition-all duration-700 ease-out ${transitionStage === 'C' ? 'opacity-0 scale-105 blur-sm' : 'opacity-100 scale-100 blur-0'}`}>
          <div className="flex items-center gap-2 mb-8 relative animate-scale-up">
            <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent blur-3xl rounded-full hidden dark:block w-[400px] -left-12"></div>
            <img src="/logo.png" alt="VibeGuard Logo" className="relative h-32 w-auto object-contain scale-[3.5] origin-center drop-shadow-2xl" />
          </div>
          <div className="overflow-hidden">
            <h2 className="text-2xl md:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-text to-text-muted mt-8 tracking-tight animate-slide-up-fade">
              Know what you can trust. Prove what you can secure.
            </h2>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-text font-sans flex items-center justify-center p-4 relative overflow-hidden selection:bg-brand/20 selection:text-brand">
      {/* Subtle Background Elements */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-brand/5 blur-[100px] rounded-full translate-x-1/3 -translate-y-1/3 pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-teal-500/5 blur-[120px] rounded-full -translate-x-1/3 translate-y-1/3 pointer-events-none"></div>

      <div className={`w-full max-w-md z-10 transition-all duration-500 ${isTransitioning ? 'opacity-0 scale-95 blur-sm' : 'opacity-100 scale-100 blur-0'}`}>
        
        {/* Header */}
        <div className="flex flex-col items-center mb-10">
          <div className="flex items-center gap-2 relative mb-6 mt-4">
            <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent blur-xl rounded-full hidden dark:block w-[200px] -left-6"></div>
            <img src="/logo.png" alt="VibeGuard Logo" className="relative h-20 w-auto object-contain scale-[3] origin-center" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-text mb-2">Welcome to VibeGuard</h1>
          <p className="text-sm font-medium text-text-muted text-center max-w-sm">
            Know what you can trust. Prove what you can secure.
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-surface border border-surface-border rounded-2xl shadow-2xl shadow-brand-blue/5 p-8 relative overflow-hidden ring-1 ring-surface-border/50">
          
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-brand to-teal-400"></div>

          <div className="flex items-center justify-between mb-6">
            <h2 className="text-base font-semibold text-text">Select Demo Account</h2>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-raised border border-surface-border text-text-muted text-[10px] font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3 h-3 text-brand" />
              Demo Mode
            </div>
          </div>

          <div className="space-y-3 mb-8">
            {ACCOUNTS.map((email) => {
              const isSelected = selectedAccount === email;
              return (
                <button
                  key={email}
                  onClick={() => setSelectedAccount(email)}
                  className={`w-full text-left flex items-center justify-between p-4 rounded-xl border transition-all duration-200 ${
                    isSelected 
                      ? 'border-brand bg-brand-soft/30 shadow-[0_0_15px_rgba(var(--brand-rgb),0.1)]' 
                      : 'border-surface-border bg-background hover:border-text-muted/30 hover:bg-surface-raised'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm transition-colors ${
                      isSelected ? 'bg-brand text-white' : 'bg-surface-raised text-text-muted'
                    }`}>
                      {email.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className={`text-sm font-medium ${isSelected ? 'text-text' : 'text-text-muted'}`}>
                        {email}
                      </div>
                      <div className="text-xs text-text-muted opacity-70">
                        Hackathon Reviewer
                      </div>
                    </div>
                  </div>
                  <div className={`transition-transform duration-200 ${isSelected ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`}>
                    <CheckCircle2 className="w-5 h-5 text-brand" />
                  </div>
                </button>
              );
            })}
          </div>

          <button
            onClick={handleContinue}
            disabled={!selectedAccount || isTransitioning}
            className={`w-full py-3.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all duration-300 relative overflow-hidden group
              ${!selectedAccount 
                ? 'bg-surface-raised text-text-muted cursor-not-allowed border border-surface-border' 
                : 'bg-text text-background dark:bg-white dark:text-background hover:scale-[1.02] shadow-lg hover:shadow-xl'
              }
            `}
          >
            <span className={`transition-all duration-300 ${isTransitioning ? '-translate-y-8 opacity-0' : 'translate-y-0 opacity-100'}`}>
              Continue to VibeGuard
            </span>
            {!isTransitioning && selectedAccount && (
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            )}
            
            {/* Loading spinner state */}
            <div className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ${isTransitioning ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'}`}>
              <div className="w-5 h-5 border-2 border-background/30 border-t-background rounded-full animate-spin"></div>
            </div>
          </button>
          
          <div className="mt-6 text-center">
            <p className="text-xs text-text-muted">
              This is a demonstration environment. <br/> No password required.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
