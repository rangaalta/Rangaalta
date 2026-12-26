import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BRAND_INFO } from '../data/catalog';
import { AppRoute } from '../types';
import { BrandImage } from './BrandImage';

interface SignInModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (next: AppRoute) => void;
}

export function SignInModal({ open, onClose, onNavigate }: SignInModalProps) {
  const { user, signingIn, authError, signInWithGoogle, clearAuthError } = useAuth();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open && user) {
      onClose();
    }
  }, [open, user, onClose]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    const signedInUser = await signInWithGoogle();
    if (signedInUser) {
      onClose();
    }
  };

  const handlePolicyLink = (route: AppRoute) => {
    onClose();
    onNavigate(route);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-modal-title"
    >
      {/* Dimmed backdrop */}
      <button
        type="button"
        aria-label="Close sign-in dialog"
        onClick={onClose}
        className="absolute inset-0 bg-[#1F1916]/45 backdrop-blur-[2px] cursor-pointer"
      />

      {/* Modal panel */}
      <div className="relative w-full max-w-md bg-white border border-[#E6DDD0] rounded-sm p-7 sm:p-8 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 w-9 h-9 inline-flex items-center justify-center text-[#66594F] hover:text-[#1F1916] hover:bg-[#F4EFE6] rounded-sm transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center text-center space-y-3">
          <BrandImage
            src="/assets/brand/logo_round.png"
            alt="Ranga Alta brand crest"
            className="w-16 h-16 rounded-full object-cover border border-[#E6DDD0]"
            fallbackTitle="Ranga Alta"
          />
          <p className="font-bengali text-sm text-[#8F1D21]">
            {BRAND_INFO.bengaliName} · {BRAND_INFO.tagline}
          </p>
          <h2
            id="signin-modal-title"
            className="font-display text-3xl font-semibold text-[#1F1916] leading-tight"
          >
            Sign in to Ranga Alta
          </h2>
          <p className="text-sm text-[#66594F] leading-relaxed max-w-xs">
            Access your private order timeline, track studio crafting progress, and check
            out faster with your saved details.
          </p>
        </div>

        <div className="mt-6 pt-6 border-t border-[#E6DDD0] space-y-4">
          {authError && (
            <div className="text-xs text-[#8F1D21] bg-[#8F1D21]/5 border border-[#8F1D21]/20 p-3 rounded-sm flex items-start justify-between gap-2">
              <span className="leading-relaxed">{authError}</span>
              <button
                type="button"
                onClick={clearAuthError}
                className="shrink-0 underline underline-offset-2 hover:text-[#6E1216] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-medium bg-[#FAF7F2] text-[#1F1916] border border-[#D8CCBC] hover:border-[#8F1D21] hover:bg-[#F4EFE6] disabled:opacity-60 transition-colors rounded-sm cursor-pointer"
          >
            <svg
              className="w-4 h-4 shrink-0"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>{signingIn ? 'Opening Google Sign-In…' : 'Continue with Google'}</span>
          </button>

          <p className="text-[11px] text-center text-[#66594F] leading-relaxed">
            By continuing, you agree to our{' '}
            <button
              type="button"
              onClick={() => handlePolicyLink({ page: 'delivery-policy' })}
              className="text-[#8F1D21] underline underline-offset-2 hover:text-[#6E1216] cursor-pointer"
            >
              Delivery Policy
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => handlePolicyLink({ page: 'terms' })}
              className="text-[#8F1D21] underline underline-offset-2 hover:text-[#6E1216] cursor-pointer"
            >
              Terms & Conditions
            </button>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
