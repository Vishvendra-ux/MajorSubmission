import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Moon, Sun, ArrowRight, Shield, Crown } from 'lucide-react';
import { BrandLogo } from '../components/shared/BrandLogo';
import { PageSuspense } from '../components/shared/PageSuspense';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';
import { useSubscription } from '../hooks/useSubscription';
import { Button } from '../components/ui/Primitives';
import { FloatingChatBot } from '../components/shared/FloatingChatBot';
import { SubscriptionModal } from '../components/shared/SubscriptionModal';

export function PublicLayout() {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated, user } = useAuth();
  const { isPremium, openModal } = useSubscription();

  return (
    <div className="relative min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-150">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <BrandLogo to="/" />
            <nav aria-label="Public navigation" className="hidden md:flex items-center gap-1 rounded-2xl bg-slate-100/80 p-1 text-sm font-medium dark:bg-slate-900/80">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  isActive
                    ? 'rounded-xl bg-white px-3 py-2 font-semibold text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-300'
                    : 'rounded-xl px-3 py-2 text-slate-600 transition-colors hover:text-blue-700 dark:text-slate-300 dark:hover:text-white'
                }
              >
                Overview
              </NavLink>
              <NavLink
                to="/features"
                className={({ isActive }) =>
                  isActive
                    ? 'rounded-xl bg-white px-3 py-2 font-semibold text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-300'
                    : 'rounded-xl px-3 py-2 text-slate-600 transition-colors hover:text-blue-700 dark:text-slate-300 dark:hover:text-white'
                }
              >
                Capabilities & Architecture
              </NavLink>
              <NavLink
                to="/security"
                className={({ isActive }) =>
                  isActive
                    ? 'rounded-xl bg-white px-3 py-2 font-semibold text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-300'
                    : 'rounded-xl px-3 py-2 text-slate-600 transition-colors hover:text-blue-700 dark:text-slate-300 dark:hover:text-white'
                }
              >
                Security & Governance
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Premier Subscription Button */}
            <button
              type="button"
              onClick={openModal}
              aria-label="View Premier Subscription Plans"
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all shadow-sm ${
                isPremium
                  ? 'border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 text-amber-800 dark:border-amber-700 dark:from-amber-950/60 dark:to-orange-950/50 dark:text-amber-200'
                  : 'border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 text-amber-700 hover:border-amber-500 dark:text-amber-300'
              }`}
            >
              <Crown className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
              <span className="hidden sm:inline">
                {isPremium ? 'Premier Active' : 'Upgrade Plan'}
              </span>
              <span className="sm:hidden">Premier</span>
            </button>

            {/* Dark Mode Button with Crisp Toggle Animation */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-700 shadow-sm transition-all hover:border-blue-300 hover:bg-slate-50 hover:text-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400 transition-transform hover:rotate-45" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700 transition-transform hover:-rotate-12" />
              )}
            </button>

            {isAuthenticated ? (
              <Link to="/app/dashboard">
                <Button variant="primary" size="md">
                  Open Console ({user?.role.toUpperCase()})
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="md">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="md">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <PageSuspense>
          <Outlet />
        </PageSuspense>
      </main>

      <footer className="border-t border-slate-200/80 bg-slate-50/60 py-4 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandLogo to="/" />
            <span className="text-[11px] text-slate-400 dark:text-slate-500 hidden sm:inline">
              Enterprise Knowledge Management
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 dark:text-slate-500">
            <Link to="/features" className="hover:text-blue-600 transition-colors duration-150">
              Features
            </Link>
            <Link to="/security" className="hover:text-blue-600 transition-colors duration-150 inline-flex items-center gap-1">
              <Shield className="h-3 w-3" />
              Security
            </Link>
            <Link to="/privacy" className="hover:text-blue-600 transition-colors duration-150">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-blue-600 transition-colors duration-150">
              Terms
            </Link>
            <span className="text-slate-300 dark:text-slate-700">&copy; 2026 SUMIND-IQ</span>
          </div>
        </div>
      </footer>

      {/* Floating AI Chatbot at right-most bottom */}
      <FloatingChatBot />

      {/* Subscription / Premier Modal */}
      <SubscriptionModal />
    </div>
  );
}
