import React from 'react';
import { Link } from 'react-router-dom';
import { Menu, Sun, Moon, LogOut, Shield } from 'lucide-react';
import { Button } from '../ui/Button';
import { QBankLogo } from '../common/QBankLogo';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../hooks/useTheme';

export interface HeaderProps {
  onToggleMobileSidebar: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleMobileSidebar }) => {
  const { theme, toggleTheme } = useTheme();
  const { user, isAdmin, signOut } = useAuth();

  const displayName = user?.user_metadata?.full_name || user?.email || 'User';
  const avatarUrl = user?.user_metadata?.avatar_url;
  const initials = displayName[0]?.toUpperCase() || 'U';

  return (
    <header className="fixed top-0 left-0 right-0 z-40 border-b border-border bg-card/80 backdrop-blur-md transition-colors">
      <div className="mx-auto px-4 h-16 flex items-center justify-between">
        {/* Left: Mobile hamburger & Logo */}
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleMobileSidebar}
            className="lg:hidden text-muted-foreground hover:text-foreground"
            aria-label="Open sidebar navigation"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#0D9488] via-[#379672] to-[#D09C1F] shadow-md group-hover:scale-105 transition-transform">
              <QBankLogo size={22} variant="onGradient" />
            </div>
            <div className="flex flex-col">
              <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-[#0D9488] to-[#F59E0B] bg-clip-text text-transparent">
                QBank
              </span>
              <span className="text-[10px] uppercase font-semibold tracking-wider text-muted-foreground -mt-1 hidden sm:inline">
                Question Bank & Solutions
              </span>
            </div>
          </Link>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          {/* Theme Toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="text-muted-foreground hover:text-foreground"
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5 text-amber-400 transition-transform rotate-0 hover:rotate-45" />
            ) : (
              <Moon className="h-5 w-5 text-slate-700 transition-transform rotate-0 hover:-rotate-12" />
            )}
          </Button>

          {/* User info + Sign out */}
          <div className="flex items-center gap-2 pl-2 border-l border-border">
            {isAdmin && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                <Shield className="h-3 w-3" />
                Admin
              </span>
            )}

            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-8 w-8 rounded-full ring-1 ring-border"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-xs ring-1 ring-primary/20">
                {initials}
              </div>
            )}

            <span className="hidden sm:inline text-xs text-foreground font-medium max-w-[120px] truncate">
              {displayName}
            </span>

            <Button
              variant="ghost"
              size="sm"
              onClick={signOut}
              className="text-xs text-muted-foreground hover:text-destructive gap-1"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
};
