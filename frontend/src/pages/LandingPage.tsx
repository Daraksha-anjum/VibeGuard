import React from 'react';
import { 
  ShieldAlert, 
  ArrowRight, 
  Code, 
  Lock, 
  Shield, 
  Server, 
  FileSearch, 
  CheckCircle,
  Menu,
  Terminal,
  Activity,
  AlertTriangle,
  Info,
  ChevronRight,
  Download,
  GitBranch,
  ShieldCheck,
  LogOut,
  UserCircle
} from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';

interface LandingPageProps {
  onNavigateDashboard: () => void;
  demoUser?: string | null;
  onLogout?: () => void;
}

export function LandingPage({ onNavigateDashboard, demoUser, onLogout }: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-background text-text font-sans selection:bg-brand/20 selection:text-brand">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-background/80 backdrop-blur-xl border-b border-surface-border transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2 relative ml-2">
            <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent blur-xl rounded-full hidden dark:block w-[200px] -left-4"></div>
            <img src="/logo.png" alt="VibeGuard Logo" className="relative h-20 w-auto object-contain scale-[3.5] origin-left" />
          </div>
          
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-text-muted">
            <a href="#features" className="hover:text-text transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-text transition-colors">How It Works</a>
            <a href="#passport" className="hover:text-text transition-colors">Security Passport</a>
          </div>
          
          <div className="hidden md:flex items-center gap-4">
            <ThemeToggle />
            {demoUser ? (
              <div className="flex items-center gap-4 ml-4 pl-4 border-l border-surface-border">
                <div className="flex items-center gap-2 text-sm text-text-muted bg-surface-raised px-3 py-1.5 rounded-full">
                  <UserCircle className="w-4 h-4 text-brand" />
                  {demoUser}
                </div>
                <button 
                  onClick={onLogout}
                  className="text-text-muted hover:text-red-500 transition-colors p-2 rounded-full hover:bg-surface-raised"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button className="text-sm font-medium text-text-muted hover:text-text transition-colors px-3 py-2">
                Sign In
              </button>
            )}
          </div>

          <div className="flex md:hidden items-center gap-4">
            <ThemeToggle />
            <button 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="text-text-muted hover:text-text p-2"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-surface-border bg-surface p-4 flex flex-col gap-4 animate-fade-in">
            <a href="#features" className="text-sm font-medium text-text-muted hover:text-text" onClick={() => setMobileMenuOpen(false)}>Features</a>
            <a href="#how-it-works" className="text-sm font-medium text-text-muted hover:text-text" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
            <a href="#passport" className="text-sm font-medium text-text-muted hover:text-text" onClick={() => setMobileMenuOpen(false)}>Security Passport</a>
            <hr className="border-surface-border" />
            {demoUser ? (
              <>
                <div className="text-xs text-text-muted flex items-center gap-2">
                  <UserCircle className="w-4 h-4 text-brand" /> {demoUser}
                </div>
                <button onClick={() => { setMobileMenuOpen(false); onLogout?.(); }} className="text-sm font-medium text-left text-red-500 hover:text-red-600 flex items-center gap-2">
                  <LogOut className="w-4 h-4" /> Logout
                </button>
              </>
            ) : (
              <button className="text-sm font-medium text-left text-text-muted hover:text-text">Sign In</button>
            )}
          </div>
        )}
      </nav>

      <main className="flex-1 overflow-x-hidden">
        {/* Hero Section */}
        <section className="pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center animate-fade-in-up">
          <div className="max-w-4xl mx-auto space-y-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-soft border border-brand/20 text-brand text-xs font-semibold uppercase tracking-wider mb-4">
              <Shield className="w-3.5 h-3.5" />
              NEXORA 2026 Hackathon Demo
            </div>
            
            <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.1]">
              <span className="text-brand-blue dark:text-white block">Build with AI.</span>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand to-teal-400 block mt-2">Secure with Evidence.</span>
            </h1>
            
            <p className="text-lg md:text-xl text-text-muted leading-relaxed max-w-2xl mx-auto font-medium">
              Find vulnerabilities in your AI-generated apps, understand why they matter, and discover how to fix them — before they become security incidents.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <button 
                onClick={onNavigateDashboard}
                className="w-full sm:w-auto bg-text text-background dark:bg-white dark:text-background px-8 py-3.5 rounded-lg text-sm font-semibold hover:opacity-90 transition-all shadow-md flex items-center justify-center gap-2 group"
              >
                Check Your App 
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
              <button 
                onClick={onNavigateDashboard}
                className="w-full sm:w-auto bg-surface border border-surface-border text-text px-8 py-3.5 rounded-lg text-sm font-semibold hover:bg-surface-raised transition-all shadow-sm"
              >
                Explore Dashboard
              </button>
            </div>
          </div>
        </section>

        {/* Premium Dashboard Preview */}
        <section className="pb-24 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto animate-fade-in" style={{ animationDelay: '0.2s' }}>
          <div className="bg-surface rounded-xl border border-surface-border shadow-2xl shadow-brand-blue/5 overflow-hidden ring-1 ring-surface-border/50">
            {/* Window Header */}
            <div className="bg-surface-raised px-4 py-3 border-b border-surface-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-400/80"></div>
                <div className="w-3 h-3 rounded-full bg-amber-400/80"></div>
                <div className="w-3 h-3 rounded-full bg-green-400/80"></div>
              </div>
              <div className="text-xs font-medium text-text-muted flex items-center gap-2">
                <Lock className="w-3 h-3" />
                vibeguard-dashboard-demo
              </div>
              <div className="text-[10px] font-mono text-text-muted px-2 py-0.5 rounded border border-surface-border bg-background">
                SAMPLE DATA
              </div>
            </div>
            
            {/* Dashboard Content */}
            <div className="p-0 grid grid-cols-1 md:grid-cols-12 bg-background min-h-[400px]">
              
              {/* Sidebar (Mock) */}
              <div className="hidden md:block md:col-span-3 bg-surface border-r border-surface-border p-4 space-y-6">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-8 h-8 rounded bg-brand-soft flex items-center justify-center">
                    <Shield className="w-5 h-5 text-brand" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm leading-tight">nextjs-ai-app</h3>
                    <p className="text-xs text-text-muted">Production Env</p>
                  </div>
                </div>
                
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2 px-2">Analysis</div>
                  <div className="flex items-center justify-between px-2 py-1.5 rounded-md bg-brand-soft/50 text-brand text-sm font-medium">
                    <span className="flex items-center gap-2"><Activity className="w-4 h-4" /> Overview</span>
                  </div>
                  <div className="flex items-center justify-between px-2 py-1.5 rounded-md text-text-muted hover:bg-surface-raised text-sm font-medium cursor-not-allowed opacity-70">
                    <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> Findings</span>
                    <span className="text-xs bg-surface-border px-1.5 rounded">19</span>
                  </div>
                  <div className="flex items-center justify-between px-2 py-1.5 rounded-md text-text-muted hover:bg-surface-raised text-sm font-medium cursor-not-allowed opacity-70">
                    <span className="flex items-center gap-2"><Terminal className="w-4 h-4" /> Evidence</span>
                  </div>
                </div>
              </div>

              {/* Main Content Area */}
              <div className="col-span-1 md:col-span-9 p-6 lg:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-text">Security Overview</h2>
                    <p className="text-sm text-text-muted mt-1">Scan completed 2 minutes ago</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 text-sm bg-surface px-3 py-1.5 rounded-md border border-surface-border">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand"></span>
                      </span>
                      Monitoring Active
                    </div>
                  </div>
                </div>

                {/* Severity Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                  <div className="bg-surface p-4 rounded-lg border border-surface-border shadow-sm">
                    <div className="text-xs font-medium text-text-muted mb-1 uppercase">Critical</div>
                    <div className="text-2xl font-bold text-confirmed">2</div>
                  </div>
                  <div className="bg-surface p-4 rounded-lg border border-surface-border shadow-sm">
                    <div className="text-xs font-medium text-text-muted mb-1 uppercase">High</div>
                    <div className="text-2xl font-bold text-likely">5</div>
                  </div>
                  <div className="bg-surface p-4 rounded-lg border border-surface-border shadow-sm">
                    <div className="text-xs font-medium text-text-muted mb-1 uppercase">Medium</div>
                    <div className="text-2xl font-bold text-review">12</div>
                  </div>
                  <div className="bg-surface p-4 rounded-lg border border-surface-border shadow-sm">
                    <div className="text-xs font-medium text-text-muted mb-1 uppercase">Fixed</div>
                    <div className="text-2xl font-bold text-fixed">0</div>
                  </div>
                </div>

                {/* Prioritized Findings */}
                <div className="bg-surface rounded-lg border border-surface-border shadow-sm overflow-hidden">
                  <div className="px-4 py-3 border-b border-surface-border bg-surface-raised flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-text">Prioritized Findings</h3>
                  </div>
                  <div className="divide-y divide-surface-border">
                    {/* Finding 1 */}
                    <div className="p-4 hover:bg-surface-raised/50 transition-colors">
                      <div className="flex items-start gap-4">
                        <div className="mt-0.5 w-2 h-2 rounded-full bg-confirmed flex-shrink-0 shadow-[0_0_8px_rgba(220,38,38,0.5)]"></div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <h4 className="text-sm font-semibold text-text truncate">Hardcoded API Secret</h4>
                            <span className="text-[10px] font-mono text-text-muted bg-background px-2 py-0.5 rounded border border-surface-border">src/config/keys.ts</span>
                          </div>
                          <p className="text-xs text-text-muted mb-2">A potential exposed OpenAI API key was detected in a frontend configuration file.</p>
                          <div className="bg-background rounded-md border border-surface-border p-2 overflow-x-auto">
                            <code className="text-[10px] font-mono text-text">
                              <span className="text-red-400">-</span> export const OPENAI_API_KEY = "sk-proj-7x9..."
                            </code>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Finding 2 */}
                    <div className="p-4 hover:bg-surface-raised/50 transition-colors">
                      <div className="flex items-start gap-4">
                        <div className="mt-0.5 w-2 h-2 rounded-full bg-likely flex-shrink-0 shadow-[0_0_8px_rgba(234,88,12,0.5)]"></div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <h4 className="text-sm font-semibold text-text truncate">Missing Rate Limiting</h4>
                            <span className="text-[10px] font-mono text-text-muted bg-background px-2 py-0.5 rounded border border-surface-border">api/generate/route.ts</span>
                          </div>
                          <p className="text-xs text-text-muted">AI generation endpoint lacks rate limiting, making it vulnerable to abuse and high costs.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>
        </section>

        {/* Trust Strip */}
        <section className="py-10 border-y border-surface-border bg-surface-raised">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <p className="text-center text-xs font-semibold text-text-muted mb-6 uppercase tracking-widest">Comprehensive Security Analysis</p>
            <div className="flex flex-wrap justify-center gap-8 md:gap-16">
              <div className="flex items-center gap-2 text-sm font-medium text-text-muted"><Lock className="w-4 h-4" /> Secret Detection</div>
              <div className="flex items-center gap-2 text-sm font-medium text-text-muted"><Code className="w-4 h-4" /> Dependency Checks</div>
              <div className="flex items-center gap-2 text-sm font-medium text-text-muted"><ShieldAlert className="w-4 h-4" /> Access Control</div>
              <div className="flex items-center gap-2 text-sm font-medium text-text-muted"><Server className="w-4 h-4" /> Config Analysis</div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-text mb-4">How It Works</h2>
            <p className="text-lg text-text-muted max-w-2xl mx-auto">Secure your AI-generated application in three simple steps without slowing down your workflow.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 relative max-w-5xl mx-auto">
            {/* Desktop Connector Line */}
            <div className="hidden md:block absolute top-12 left-1/6 right-1/6 h-px bg-gradient-to-r from-transparent via-surface-border to-transparent -z-10 w-2/3 mx-auto translate-x-[25%]"></div>
            
            <div className="flex flex-col items-center text-center group">
              <div className="w-24 h-24 rounded-2xl bg-surface border border-surface-border shadow-sm flex items-center justify-center mb-6 group-hover:border-brand/50 group-hover:shadow-brand-soft transition-all ring-4 ring-background">
                <FileSearch className="w-10 h-10 text-brand" strokeWidth={1.5} />
              </div>
              <h3 className="text-xl font-semibold mb-3">1. Connect Your App</h3>
              <p className="text-sm text-text-muted">Select a project or provide a supported source repository url for analysis.</p>
            </div>
            
            <div className="flex flex-col items-center text-center group">
              <div className="w-24 h-24 rounded-2xl bg-surface border border-surface-border shadow-sm flex items-center justify-center mb-6 group-hover:border-brand/50 group-hover:shadow-brand-soft transition-all ring-4 ring-background">
                <Activity className="w-10 h-10 text-brand" strokeWidth={1.5} />
              </div>
              <h3 className="text-xl font-semibold mb-3">2. Find Security Risks</h3>
              <p className="text-sm text-text-muted">Analyze code, dependencies, and configurations to identify potential vulnerabilities.</p>
            </div>
            
            <div className="flex flex-col items-center text-center group">
              <div className="w-24 h-24 rounded-2xl bg-surface border border-surface-border shadow-sm flex items-center justify-center mb-6 group-hover:border-brand/50 group-hover:shadow-brand-soft transition-all ring-4 ring-background">
                <CheckCircle className="w-10 h-10 text-brand" strokeWidth={1.5} />
              </div>
              <h3 className="text-xl font-semibold mb-3">3. Fix and Verify</h3>
              <p className="text-sm text-text-muted">Review evidence, apply remediation guidance, and generate a Security Passport.</p>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="py-24 bg-surface-raised border-y border-surface-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-text mb-4">Enterprise-grade capabilities</h2>
              <p className="text-lg text-text-muted max-w-2xl">Everything you need to secure AI-generated code and traditional applications in one unified platform.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                { icon: Lock, title: 'Secret Detection', desc: 'Identify hardcoded API keys, tokens, and credentials in source code before they leak.' },
                { icon: Code, title: 'Dependency Analysis', desc: 'Scan packages and imports for known CVEs and vulnerable versions automatically.' },
                { icon: ShieldAlert, title: 'Access Control', desc: 'Detect missing authorization checks and exposed sensitive endpoints.' },
                { icon: Server, title: 'Insecure Configuration', desc: 'Find misconfigured CORS, missing security headers, and unsafe defaults.' },
                { icon: Info, title: 'Evidence-Based Findings', desc: 'Get precise line numbers and code snippets to understand exactly where issues exist.' },
                { icon: Terminal, title: 'Remediation Guidance', desc: 'Actionable steps and secure code examples to fix identified vulnerabilities.' },
              ].map((feature, i) => (
                <div key={i} className="bg-surface p-6 rounded-xl border border-surface-border shadow-sm hover:border-brand/30 transition-colors">
                  <feature.icon className="w-6 h-6 text-brand mb-4" />
                  <h3 className="text-base font-semibold text-text mb-2">{feature.title}</h3>
                  <p className="text-sm text-text-muted leading-relaxed">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Security Passport */}
        <section id="passport" className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <div className="inline-flex items-center justify-center p-3 bg-brand-soft rounded-xl mb-6">
                <Shield className="w-8 h-8 text-brand" />
              </div>
              <h2 className="text-3xl md:text-4xl font-bold text-text mb-6">The Security Passport</h2>
              <p className="text-lg text-text-muted mb-6 leading-relaxed">
                Generate a shareable, dated summary of your application's security posture. Prove to stakeholders that thorough security checks were performed and critical issues were addressed.
              </p>
              <ul className="space-y-4 mb-8">
                {[
                  'Verifiable scan date and scope',
                  'Summary of checks performed',
                  'Detailed findings by severity level',
                  'Clear remediation status tracking'
                ].map((item, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm font-medium text-text">
                    <CheckCircle className="w-5 h-5 text-brand" /> {item}
                  </li>
                ))}
              </ul>
              <div className="text-xs text-text-muted border-l-2 border-surface-border pl-4">
                * Note: A Security Passport reflects observed security posture at the time of scanning and does not guarantee an application is completely risk-free.
              </div>
            </div>
            
            {/* Passport Report Mockup */}
            <div className="bg-surface rounded-xl border border-surface-border shadow-xl p-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand/5 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2"></div>
              
              <div className="flex items-center justify-between border-b border-surface-border pb-4 mb-6">
                <div className="flex items-center gap-3">
                  <Shield className="w-8 h-8 text-brand" />
                  <div>
                    <h3 className="font-bold text-lg leading-tight">Security Passport</h3>
                    <p className="text-xs text-text-muted">ID: VB-2026-89A4</p>
                  </div>
                </div>
                <button className="flex items-center gap-2 text-xs font-semibold text-brand bg-brand-soft px-3 py-1.5 rounded-md hover:bg-brand/10 transition-colors">
                  <Download className="w-3.5 h-3.5" /> Demo Report
                </button>
              </div>
              
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <div className="text-xs text-text-muted mb-1">Target</div>
                  <div className="text-sm font-mono text-text truncate">https://demo-app.local</div>
                </div>
                <div>
                  <div className="text-xs text-text-muted mb-1">Assessment Date</div>
                  <div className="text-sm font-mono text-text">Oct 09, 2026</div>
                </div>
              </div>
              
              <div className="bg-surface-raised rounded-lg p-4 border border-surface-border mb-6">
                <h4 className="text-xs font-semibold uppercase text-text-muted mb-3">Assessment Summary</h4>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-text">Critical Vulnerabilities</span>
                  <span className="text-sm font-bold text-confirmed">0</span>
                </div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-text">High Vulnerabilities</span>
                  <span className="text-sm font-bold text-likely">1</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text">Checks Performed</span>
                  <span className="text-sm font-bold text-text">42</span>
                </div>
              </div>
              
              <div className="flex items-center justify-center gap-2 text-xs font-medium text-text-muted bg-background py-2 rounded-md border border-surface-border">
                <ShieldCheck className="w-4 h-4 text-brand" /> Authenticity Verified
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-24 bg-brand-blue dark:bg-surface-raised border-t border-surface-border relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5"></div>
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
            <h2 className="text-3xl md:text-5xl font-bold text-white mb-6">Your next deployment deserves a security check.</h2>
            <p className="text-lg md:text-xl text-blue-100 dark:text-text-muted mb-10 max-w-2xl mx-auto">
              Understand your application's security risks before they reach production.
            </p>
            <button 
              onClick={onNavigateDashboard}
              className="bg-white text-brand-blue dark:bg-brand dark:text-white px-8 py-4 rounded-lg text-base font-bold hover:scale-105 transition-transform shadow-xl flex items-center justify-center gap-2 mx-auto"
            >
              Check Your App <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="bg-background border-t border-surface-border py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            <div className="col-span-1 md:col-span-1">
              <div className="flex items-center gap-2 mb-6 mt-2 relative ml-4">
                <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent blur-lg rounded-full hidden dark:block w-[150px] -left-4"></div>
                <img src="/logo.png" alt="VibeGuard Logo" className="relative h-16 w-auto object-contain scale-[3.5] origin-left" />
              </div>
              <p className="text-sm text-text-muted leading-relaxed">
                Scan. Understand. Fix. Stay Secure.<br />
                Built for the NEXORA 2026 Hackathon.
              </p>
            </div>
            
            <div>
              <h4 className="text-sm font-semibold text-text mb-4">Product</h4>
              <ul className="space-y-3">
                <li><a href="#features" className="text-sm text-text-muted hover:text-text transition-colors">Features</a></li>
                <li><a href="#how-it-works" className="text-sm text-text-muted hover:text-text transition-colors">How it Works</a></li>
                <li><a href="#passport" className="text-sm text-text-muted hover:text-text transition-colors">Security Passport</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="text-sm font-semibold text-text mb-4">Resources</h4>
              <ul className="space-y-3">
                <li><a href="#" className="text-sm text-text-muted hover:text-text transition-colors">Documentation</a></li>
                <li><a href="#" className="text-sm text-text-muted hover:text-text transition-colors flex items-center gap-2"><GitBranch className="w-4 h-4"/> GitHub</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="text-sm font-semibold text-text mb-4">Legal</h4>
              <ul className="space-y-3">
                <li><a href="#" className="text-sm text-text-muted hover:text-text transition-colors">Privacy Policy</a></li>
                <li><a href="#" className="text-sm text-text-muted hover:text-text transition-colors">Terms of Service</a></li>
                <li><a href="#" className="text-sm text-text-muted hover:text-text transition-colors">Contact</a></li>
              </ul>
            </div>
          </div>
          
          <div className="pt-8 border-t border-surface-border flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-sm text-text-muted">
              &copy; {new Date().getFullYear()} VibeGuard. All rights reserved.
            </p>
            <p className="text-xs text-text-muted font-mono">
              Demo Version 1.0.0
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
