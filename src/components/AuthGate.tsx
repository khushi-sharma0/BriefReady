import { BrandLogo } from './BrandLogo';

interface AuthGateProps {
  onSignInGoogle: () => void;
  onContinueGuest: () => void;
  authBusy: boolean;
  authError: string;
}

export function AuthGate({
  onSignInGoogle,
  onContinueGuest,
  authBusy,
  authError,
}: AuthGateProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-[440px] flex-col items-center justify-center px-4 py-12">
      <div className="w-full border border-navy bg-surface p-8 sm:p-10">
        <div className="flex flex-col items-center">
          <BrandLogo size={64} />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-navy">
            BriefReady
          </h1>
        </div>

        {authError ? (
          <div
            role="alert"
            className="mt-6 border border-missing-rule bg-missing-tint px-4 py-3 text-sm text-missing-ink"
          >
            {authError}
          </div>
        ) : null}

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={onSignInGoogle}
            disabled={authBusy}
            className="flex min-h-[48px] w-full items-center justify-center gap-3 border border-navy bg-navy px-5 py-3 text-base font-medium text-white transition-colors hover:bg-navy-hover disabled:opacity-60"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                fill="#FFFFFF"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
              />
            </svg>
            <span>{authBusy ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          <button
            type="button"
            onClick={onContinueGuest}
            disabled={authBusy}
            className="min-h-[48px] w-full border border-navy bg-surface px-5 py-3 text-base font-medium text-navy transition-colors hover:bg-paper disabled:opacity-60"
          >
            Continue as guest
          </button>
        </div>
      </div>
    </main>
  );
}
