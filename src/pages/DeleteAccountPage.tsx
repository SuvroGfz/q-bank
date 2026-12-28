import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { QBankLogo } from '../components/common/QBankLogo';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';
import { clearCache } from '../hooks/useAsync';
import { clearRecentVisits } from '../lib/recentlyVisited';

export const DeleteAccountPage: React.FC = () => {
  const { user, session, isAuthenticated, signOut } = useAuth();
  const navigate = useNavigate();

  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  const canConfirm = confirmText.trim().toUpperCase() === 'DELETE';

  const handleDelete = async () => {
    if (!session?.access_token || !canConfirm) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(body.error || 'Failed to delete account');
      }
      clearCache();
      clearRecentVisits();
      setDeleted(true);
      await signOut().catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete account right now');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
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

      <main className="max-w-2xl mx-auto px-4 py-10 space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-500">
            <Trash2 className="h-4 w-4" />
            Account Deletion
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Delete Your QBank Account</h1>
          <p className="text-sm text-muted-foreground">
            Permanently remove your QBank profile, subject access grants, API keys, and sign-in
            account.
          </p>
        </div>

        {deleted ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-6 space-y-4">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold">
              <CheckCircle2 className="h-5 w-5" />
              Account Deleted
            </div>
            <p className="text-sm text-muted-foreground">
              Your QBank account and associated personal data have been permanently removed.
            </p>
            <Button variant="primary" size="sm" onClick={() => navigate('/')}>
              Return to Home
            </Button>
          </div>
        ) : isAuthenticated ? (
          <div className="rounded-xl border border-rose-500/30 bg-card p-6 space-y-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-base font-bold text-foreground">
                  Permanent &amp; Irreversible Action
                </h2>
                <p className="text-sm text-muted-foreground">
                  You are signed in as <strong className="text-foreground">{user?.email}</strong>.
                  Deleting your account immediately removes your authentication record, profile,
                  subject access grants, and any API keys owned by this account.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="delete-confirm"
                className="text-xs font-medium text-muted-foreground block"
              >
                Type <code className="font-bold text-foreground">DELETE</code> to confirm
              </label>
              <input
                id="delete-confirm"
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
            </div>

            {error && (
              <p className="text-xs text-rose-500 font-medium">{error}</p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="outline"
                disabled={!canConfirm || deleting}
                onClick={handleDelete}
                className="gap-1.5 border-rose-500/40 bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? 'Deleting Account…' : 'Permanently Delete My Account'}
              </Button>
              <Link to="/">
                <Button variant="ghost">Cancel</Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card p-6 space-y-4 text-sm leading-relaxed">
            <h2 className="text-base font-bold text-foreground">How to delete your account</h2>
            <ol className="list-decimal pl-5 space-y-2 text-muted-foreground">
              <li>
                <strong className="text-foreground">In the Android App:</strong> Sign in, open{' '}
                <em>Profile → Delete Account</em>, and confirm.
              </li>
              <li>
                <strong className="text-foreground">On the Web:</strong>{' '}
                <Link to="/" className="text-primary underline font-medium">
                  Sign in here
                </Link>
                , then revisit this page (<code>/delete-account</code>) to permanently delete your
                account in one step.
              </li>
              <li>
                <strong className="text-foreground">Email Request:</strong> If you cannot access
                your account, email{' '}
                <a href="mailto:gazisn870@gmail.com" className="text-primary underline font-medium">
                  gazisn870@gmail.com
                </a>{' '}
                from your registered address requesting deletion.
              </li>
            </ol>
            <div className="pt-2 border-t border-border text-xs text-muted-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
              <span>
                Data deleted: authentication record, profile (name, email, avatar, role), subject
                access grants, and API keys. No personal data is retained after deletion.
              </span>
            </div>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          See our{' '}
          <Link to="/privacy" className="text-primary underline">
            Privacy Policy
          </Link>{' '}
          for full details on how QBank handles your data.
        </p>
      </main>
    </div>
  );
};
