import { useState } from 'react';
import type { User } from '../firebase';
import { BrandLogo } from './BrandLogo';

interface TopBarProps {
  user: User | null;
  isGuest: boolean;
  onSignOut: () => void;
  onSignInGoogle: () => void;
  authBusy: boolean;
}

export function TopBar({
  user,
  isGuest,
  onSignOut,
  onSignInGoogle,
  authBusy,
}: TopBarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = (user?.displayName || user?.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <header className="sticky top-0 z-30 border-b border-navy bg-surface print:hidden">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-navy whitespace-nowrap shrink-0"
        >
          <BrandLogo size={32} />
          <span>BriefReady</span>
        </a>

        <div className="flex items-center gap-4 min-w-0 shrink-0">
          {user ? (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                {user.photoURL && !imgFailed ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ? `${user.displayName} profile photo` : 'Profile photo'}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-8 w-8 shrink-0 border border-rule object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center border border-navy bg-surface-muted text-sm font-semibold text-navy"
                  >
                    {initials}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[180px] truncate text-sm font-medium text-navy">
                  {user.displayName || user.email || 'Signed in'}
                </span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                disabled={authBusy}
                className="border border-navy bg-surface px-4 py-2 text-sm font-medium text-navy transition-colors hover:bg-surface-muted disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[40px]"
              >
                Sign out
              </button>
            </>
          ) : isGuest ? (
            <>
              <span className="hidden sm:inline text-sm text-slate-ink whitespace-nowrap shrink-0">
                Guest
              </span>
              <button
                type="button"
                onClick={onSignInGoogle}
                disabled={authBusy}
                className="border border-navy bg-navy px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-navy-hover disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[40px]"
              >
                {authBusy ? 'Signing in...' : 'Continue with Google'}
              </button>
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}
