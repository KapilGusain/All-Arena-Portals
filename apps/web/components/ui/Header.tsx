'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { FaObjectGroup } from 'react-icons/fa';
import AuthModal from './AuthModal';
import HelpSupportButton from './HelpSupportButton';

export default function Header() {
  const { user, logout } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#0d1117]/90 backdrop-blur-md border-b border-border/80 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[10px] bg-linear-to-br from-accent to-[#FFB86B] flex items-center justify-center text-[20px] font-black text-black shrink-0">
            <FaObjectGroup />
          </div>
          <span className="font-display font-extrabold text-white text-lg tracking-wider">
            AllArena
          </span>
        </div>

        <div className="flex items-center gap-2">
          <HelpSupportButton compact />
          {user ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-[#21141A] border border-border/60 rounded-full py-1 px-3">
                <div className="w-6 h-6 rounded-full bg-accent/20 text-accent font-bold text-xs flex items-center justify-center">
                  {user.name ? user.name[0].toUpperCase() : 'U'}
                </div>
                <span className="text-xs font-semibold text-gray-200 max-w-25 truncate">
                  {user.name}
                </span>
              </div>
              <button
                onClick={logout}
                className="text-xs text-text-muted hover:text-danger font-medium transition-colors"
                title="Logout"
              >
                Logout
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowAuthModal(true)}
              className="bg-accent/10 border border-accent/40 text-accent hover:bg-accent hover:text-white text-xs font-bold py-1.5 px-3.5 rounded-full transition-all duration-200"
            >
              Sign In / Register
            </button>
          )}
        </div>
      </header>

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />
    </>
  );
}
