import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { QBankLogo } from '../components/common/QBankLogo';
import { useAuth } from '../contexts/AuthContext';

const GOOGLE_CLIENT_ID = '657973841313-ae68i5ev1msl7kh9dlhg3r9mu37cav5p.apps.googleusercontent.com';

const LoginContent: React.FC = () => {
  const { signInWithGoogleToken } = useAuth();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-8 text-center">
        {/* Logo */}
        <div className="space-y-3">
          <div className="flex h-16 w-16 mx-auto items-center justify-center rounded-2xl bg-gradient-to-tr from-[#0D9488] via-[#379672] to-[#D09C1F] shadow-lg">
            <QBankLogo size={38} variant="onGradient" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-[#0D9488] to-[#F59E0B] bg-clip-text text-transparent">
            QBank
          </h1>
          <p className="text-sm text-muted-foreground">
            Academic Question Bank & Step-by-Step Solutions
          </p>
        </div>

        {/* Sign in card */}
        <div className="rounded-xl border border-border bg-card p-6 space-y-5 shadow-sm">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-foreground">Welcome</h2>
            <p className="text-sm text-muted-foreground">
              Sign in with your Google account to continue
            </p>
          </div>

          <div className="flex justify-center">
            <GoogleLogin
              onSuccess={async (credentialResponse) => {
                if (credentialResponse.credential) {
                  try {
                    await signInWithGoogleToken(credentialResponse.credential);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Sign-in failed');
                  }
                }
              }}
              onError={() => setError('Google sign-in failed')}
              theme="outline"
              size="large"
              text="continue_with"
              shape="rectangular"
              width={300}
            />
          </div>

          {error && (
            <p className="text-xs text-red-500 text-center">{error}</p>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            For HSC students in Bangladesh 🇧🇩
          </p>
          <div className="flex items-center justify-center gap-3 text-xs text-muted-foreground">
            <Link to="/privacy" className="hover:text-primary underline transition-colors">
              Privacy Policy
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/delete-account" className="hover:text-primary underline transition-colors">
              Delete Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LoginPage: React.FC = () => (
  <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
    <LoginContent />
  </GoogleOAuthProvider>
);
