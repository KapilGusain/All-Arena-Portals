'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { LogOutIcon } from './Icons';

interface SignOutButtonProps {
  onConfirm: () => Promise<void> | void;
  compact?: boolean;
  label?: string;
}

export default function SignOutButton({
  onConfirm,
  compact = false,
  label = 'Sign out',
}: SignOutButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        title={label}
        className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg text-xs font-medium border border-border bg-transparent text-text-secondary hover:text-text-primary hover:bg-elevated cursor-pointer shrink-0"
      >
        <LogOutIcon className="w-3.5 h-3.5" />
        <span className={compact ? 'hidden sm:inline' : ''}>{label}</span>
      </button>

      {confirming &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
            onClick={() => !busy && setConfirming(false)}
          >
            <div
              className="w-full max-w-xs bg-card border border-border rounded-2xl p-5 space-y-4 shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="signout-dialog-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-1">
                <h3
                  id="signout-dialog-title"
                  className="font-display font-semibold text-base text-text-primary"
                >
                  Sign out?
                </h3>
                <p className="text-xs text-text-secondary">
                  Are you sure you want to sign out of your account?
                </p>
              </div>
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={busy}
                  className="flex-1 h-9 rounded-lg text-xs font-medium bg-elevated border border-border text-text-secondary hover:text-text-primary cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={busy}
                  className="flex-1 h-9 rounded-lg text-xs font-medium bg-danger-subtle border border-danger/30 text-danger hover:bg-danger/20 cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Signing out…' : 'Confirm'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
