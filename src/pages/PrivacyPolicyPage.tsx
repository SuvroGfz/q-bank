import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Trash2 } from 'lucide-react';
import { QBankLogo } from '../components/common/QBankLogo';

export const PrivacyPolicyPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-[#0D9488] to-[#F59E0B]">
              <QBankLogo size={18} variant="onGradient" />
            </div>
            <span className="text-lg font-bold bg-gradient-to-r from-[#0D9488] to-[#F59E0B] bg-clip-text text-transparent">
              QBank
            </span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to QBank
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-10 space-y-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <ShieldCheck className="h-4 w-4" />
            Privacy Policy
          </div>
          <h1 className="text-3xl font-bold tracking-tight">QBank Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">Last updated: December 28, 2026</p>
        </div>

        <section className="rounded-xl border border-border bg-card p-6 space-y-4 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-base font-bold text-foreground">1. Information We Collect</h2>
          <p>
            When you sign in to QBank using Google Sign-In (or email/password for authorized and
            reviewer accounts on the Android app), we store only the basic account details needed
            to authenticate you and manage course access:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li>Email address</li>
            <li>Display name and profile picture (provided by Google OAuth, if used)</li>
            <li>Account role (<code>user</code> or <code>admin</code>), status (<code>active</code> or <code>disabled</code>), and last sign-in timestamp</li>
            <li>Subject access assignments granted by an administrator</li>
          </ul>
          <p>
            We do <strong>not</strong> sell your personal data, display third-party ads, or track
            your activity across other apps or websites.
          </p>
        </section>

        <section className="rounded-xl border border-border bg-card p-6 space-y-4 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-base font-bold text-foreground">2. How We Use Your Information</h2>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li>To sign you into QBank on web and Android mobile</li>
            <li>To enforce per-subject access control and account status</li>
            <li>To cache study content locally on your device (memory / session storage) for faster loading</li>
          </ul>
        </section>

        <section className="rounded-xl border border-border bg-card p-6 space-y-4 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-base font-bold text-foreground">3. Data Storage &amp; Service Providers</h2>
          <p className="text-muted-foreground">
            QBank uses trusted infrastructure providers to operate securely over HTTPS:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li><strong>Supabase</strong> — Authentication and PostgreSQL database storage with Row Level Security (RLS)</li>
            <li><strong>Vercel</strong> — Web application and API hosting</li>
            <li><strong>Google OAuth</strong> — Primary single sign-on authentication (creates your account automatically on first sign-in)</li>
          </ul>
        </section>

        <section className="rounded-xl border border-border bg-card p-6 space-y-4 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-base font-bold text-foreground">4. Data Retention &amp; Account Deletion</h2>
          <p className="text-muted-foreground">
            You can permanently delete your QBank account and all associated personal data at any
            time:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li><strong>Mobile App:</strong> Open <em>Profile → Delete Account</em></li>
            <li><strong>Web:</strong> Visit the <Link to="/delete-account" className="text-primary underline font-medium">Delete Account</Link> page</li>
          </ul>
          <p className="text-muted-foreground">
            Deletion permanently removes your authentication record, profile row, subject access
            grants, and any API keys created by your account.
          </p>
          <Link
            to="/delete-account"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-500 hover:underline"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Go to Account Deletion Page
          </Link>
        </section>

        <section className="rounded-xl border border-border bg-card p-6 space-y-3 text-sm leading-relaxed text-foreground/90">
          <h2 className="text-base font-bold text-foreground">5. Contact</h2>
          <p className="text-muted-foreground">
            For privacy questions, content removal requests, or deletion assistance, contact the
            QBank administrator at{' '}
            <a href="mailto:gazisn870@gmail.com" className="text-primary underline font-medium">
              gazisn870@gmail.com
            </a>
            .
          </p>
        </section>
      </main>
    </div>
  );
};
