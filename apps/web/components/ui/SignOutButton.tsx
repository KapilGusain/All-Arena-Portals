'use client';

import { useState } from 'react';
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

  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={busy}
          className="h-8 px-2.5 rounded-lg text-xs font-medium bg-danger-subtle border border-danger/30 text-danger hover:bg-danger/20 disabled:opacity-50 cursor-pointer"
        >
          {busy ? 'Signing out…' : 'Confirm'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={busy}
          className="h-8 px-2.5 rounded-lg text-xs font-medium bg-elevated border border-border text-text-secondary hover:text-text-primary cursor-pointer"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      title={label}
      className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg text-xs font-medium border border-border bg-transparent text-text-secondary hover:text-text-primary hover:bg-elevated cursor-pointer"
    >
      <LogOutIcon className="w-3.5 h-3.5" />
      <span className={compact ? 'hidden sm:inline' : ''}>{label}</span>
    </button>
  );
}
