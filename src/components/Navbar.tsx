
import React, { useState, useEffect } from 'react';
import { Menu, X, User, Sparkles, ChevronRight, Activity, LogOut, Sun, Moon, Download } from 'lucide-react';
import { User as UserType } from '../types';

interface NavbarProps {
  user: UserType | null;
  onLogout: () => void;
  onNavigate: (page: string) => void;
  hasAnnouncement?: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const ParadiseEmblem = ({ className = "w-8 h-8" }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="emblem-gold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="30%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>
    <path 
      d="M50 5L15 20V45C15 65 30 85 50 95C70 85 85 65 85 45V20L50 5Z" 
      fill="url(#emblem-gold)" 
      className="opacity-10"
    />
    <path 
      d="M42 25C42 25 68 25 68 42C68 59 42 59 42 59V75M42 25V59M42 25L52 35M42 42L50 48" 
      stroke="url(#emblem-gold)" 
      strokeWidth="7" 
      strokeLinecap="round" 
      strokeLinejoin="round"
      filter="url(#glow)"
    />
    <circle cx="50" cy="50" r="42" stroke="url(#emblem-gold)" strokeWidth="1" strokeDasharray="4 4" className="opacity-30" />
  </svg>
);

const Navbar: React.FC<NavbarProps> = ({ user, onLogout, onNavigate, hasAnnouncement, theme, toggleTheme }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 20);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    // Listen for PWA install prompt
    const handleInstallPrompt = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleInstallPrompt);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
    };
  }, []);

  const handleInstallClick = () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    installPrompt.userChoice.then((choiceResult: any) => {
      if (choiceResult.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    });
  };

  // Simplified dynamic positioning
  const getNavbarTop = () => {
    if (hasAnnouncement) return scrolled ? 'top-14' : 'top-16';
    return scrolled ? 'top-4' : 'top-6';
  };

  const getMenuTop = () => {
    if (hasAnnouncement) return scrolled ? 'top-32' : 'top-40';
    return scrolled ? 'top-24' : 'top-28';
  };

  const navbarTop = getNavbarTop();
  const menuTop = getMenuTop();

  // Dynamic Styles using Variables
  const bgClass = scrolled 
    ? 'bg-[var(--bg-deep)]/40 backdrop-blur-3xl' 
    : 'bg-[var(--glass-bg)]/20 backdrop-blur-3xl';

  const borderClass = scrolled 
    ? 'border-amber-500/40' 
    : 'border-[var(--glass-border)]';

  const shadowClass = scrolled 
    ? 'shadow-[0_20px_50px_-15px_rgba(0,0,0,0.15)]' 
    : 'shadow-[0_10px_30px_-5px_rgba(0,0,0,0.05)]';
    
  const heightClass = scrolled ? 'h-14' : 'h-16 md:h-20';

  const navClasses = `${heightClass} ${bgClass} ${borderClass} ${shadowClass}`;

  return (
    <nav 
      className={`fixed ${navbarTop} inset-x-0 mx-auto z-50 transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] w-[92%] max-w-[1200px] flex items-center rounded-[1.8rem] border will-change-transform ${navClasses}`}
      aria-label="Main Navigation"
    >
      <div className="w-full px-4 md:px-10 flex items-center justify-between">
        <div 
          className="flex items-center cursor-pointer group" 
          onClick={() => onNavigate('home')}
          role="button"
          aria-label="Go to home"
        >
          <div className="relative">
            <div className="absolute inset-0 bg-amber-500/20 blur-xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <div className="w-9 h-9 md:w-11 md:h-11 flex items-center justify-center rounded-xl mr-3 md:mr-4 border border-[var(--glass-border)] transition-all shadow-2xl relative z-10 bg-[var(--surface-elevated)] group-hover:border-amber-400/50">
              <ParadiseEmblem className="w-6 h-6 md:w-7 md:h-7 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-lg md:text-2xl font-[900] tracking-tighter text-[var(--text-primary)] whitespace-nowrap leading-none uppercase text-glow-white">PARADISE</span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[6px] md:text-[7px] font-black text-amber-500 tracking-[0.4em] uppercase opacity-90">CAR RENTAL</span>
              <div className="h-1 w-1 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true"></div>
            </div>
          </div>
        </div>

        <div className="hidden lg:flex items-center space-x-8">
          {['HOME', 'FLEET', 'STUDIO'].map((link) => (
            <button 
              key={link}
              onClick={() => onNavigate(link === 'STUDIO' ? 'creative' : link.toLowerCase() === 'home' ? 'home' : 'listings')} 
              className="group relative py-2 flex flex-col items-center"
              aria-label={`Navigate to ${link}`}
            >
              <span className="relative flex flex-col items-center">
                <span className="text-[11px] font-black uppercase tracking-[0.4em] text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-all flex items-center">
                  {link === 'STUDIO' && <Sparkles size={12} className="mr-2 text-amber-400" aria-hidden="true" />}
                  {link}
                </span>
                <span className="absolute -bottom-1 w-0 h-[2px] bg-amber-500 transition-all duration-500 ease-out group-hover:w-full rounded-full shadow-[0_0_10px_#f59e0b]"></span>
              </span>
            </button>
          ))}
          
          <div className="h-6 w-[1px] bg-[var(--text-secondary)]/20" aria-hidden="true"></div>

          {/* Theme Toggle */}
          <button 
            onClick={toggleTheme}
            className="w-8 h-8 rounded-full flex items-center justify-center transition-colors bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-amber-500 hover:bg-[var(--surface-hover)]"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          {/* Install App Button - Only visible if installPrompt is available */}
          {installPrompt && (
            <button 
              onClick={handleInstallClick}
              className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-emerald-500 hover:text-white transition-all shadow-lg animate-pulse"
              aria-label="Install application"
            >
              <Download size={14} /> Install App
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-3">
              <button 
                onClick={() => onNavigate(user.role === 'ADMIN' ? 'admin' : 'dashboard')}
                className="flex items-center space-x-3 px-4 py-2 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] transition-all shadow-xl group"
                aria-label="Go to dashboard"
              >
                <div className="text-right">
                  <span className="text-[10px] font-black text-[var(--text-primary)] uppercase tracking-widest">{user.name.split(' ')[0]}</span>
                </div>
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-amber-700 flex items-center justify-center border border-white/20 shadow-lg group-hover:scale-110 transition-transform">
                  <User size={16} className="text-white" />
                </div>
              </button>
              <button 
                onClick={onLogout}
                className="w-10 h-10 rounded-xl bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-500 border border-rose-500/20 transition-all flex items-center justify-center shadow-lg"
                aria-label="Logout"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button 
              onClick={() => onNavigate('login')}
              className="bg-[var(--text-primary)] text-[var(--bg-deep)] px-8 py-3 rounded-xl font-[900] text-[10px] uppercase tracking-[0.4em] hover:bg-amber-500 hover:text-white hover:scale-105 active:scale-95 transition-all shadow-2xl"
              aria-label="Sign in"
            >
              SIGN IN
            </button>
          )}
        </div>

        <div className="lg:hidden flex items-center gap-4">
           {installPrompt && (
              <button 
                onClick={handleInstallClick}
                className="w-10 h-10 rounded-xl flex items-center justify-center border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 transition-all"
                aria-label="Install application"
              >
                <Download size={18} />
              </button>
           )}
           <button 
            onClick={toggleTheme}
            className="w-10 h-10 rounded-xl flex items-center justify-center border border-[var(--glass-border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] transition-all"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button 
            onClick={() => setIsOpen(!isOpen)} 
            className="p-2.5 rounded-xl border border-[var(--glass-border)] bg-[var(--surface-elevated)] text-[var(--text-primary)] active:scale-90 transition-all"
            aria-label={isOpen ? "Close menu" : "Open menu"}
            aria-expanded={isOpen}
          >
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      
      {isOpen && (
        <div 
          className="fixed inset-x-0 bg-[var(--bg-deep)]/95 backdrop-blur-3xl z-[60] p-8 flex flex-col space-y-6 lg:hidden border border-[var(--glass-border)] rounded-[2.5rem] mx-4 shadow-[0_30px_100px_rgba(0,0,0,0.2)] animate-in fade-in slide-in-from-top-4 duration-500"
          style={{ top: menuTop }}
          role="dialog"
          aria-modal="true"
        >
          {['HOME', 'FLEET', 'STUDIO'].map((link) => (
            <button 
              key={link}
              onClick={() => { 
                onNavigate(link === 'STUDIO' ? 'creative' : link.toLowerCase() === 'home' ? 'home' : 'listings'); 
                setIsOpen(false); 
              }} 
              className="text-2xl font-[900] text-[var(--text-primary)] text-left uppercase tracking-tighter hover:text-amber-500 transition-colors flex items-center justify-between group"
              aria-label={`Navigate to ${link}`}
            >
              <span className="flex items-center">
                {link === 'STUDIO' && <Sparkles size={18} className="mr-4 text-amber-500" aria-hidden="true" />}
                {link}
              </span>
              <ChevronRight size={24} className="text-[var(--text-secondary)] group-hover:text-amber-500 transition-colors" aria-hidden="true" />
            </button>
          ))}
          <div className="h-[1px] bg-[var(--text-secondary)]/10 w-full my-2" aria-hidden="true"></div>
          {installPrompt && (
             <button 
               onClick={handleInstallClick}
               className="text-lg font-black text-emerald-500 text-left uppercase tracking-widest flex items-center gap-6"
               aria-label="Install application"
             >
               <Download size={20} /> INSTALL APPLICATION
             </button>
          )}
          {user ? (
             <>
               <button 
                 onClick={() => { onNavigate(user.role === 'ADMIN' ? 'admin' : 'dashboard'); setIsOpen(false); }}
                 className="text-lg font-black text-amber-500 text-left uppercase tracking-widest flex items-center gap-6"
                 aria-label="Go to dashboard"
               >
                 <User size={20} /> MISSION CONTROL
               </button>
               <button 
                 onClick={() => { onLogout(); setIsOpen(false); }}
                 className="text-lg font-black text-rose-500 text-left uppercase tracking-widest flex items-center gap-6"
                 aria-label="Logout"
               >
                 <LogOut size={20} /> TERMINATE SIGNAL
               </button>
             </>
          ) : (
            <button 
              onClick={() => { onNavigate('login'); setIsOpen(false); }} 
              className="w-full bg-[var(--text-primary)] text-[var(--bg-deep)] py-5 rounded-2xl font-[900] text-sm uppercase tracking-[0.4em] shadow-2xl"
              aria-label="Sign in"
            >
              SIGN IN
            </button>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
