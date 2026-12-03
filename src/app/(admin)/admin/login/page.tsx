'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { loginSuperAdminAction } from '@/app/actions/admin';

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const result = await loginSuperAdminAction({
        email,
        password,
      });

      if (!result.ok) {
        setErrorMsg(result.error || 'Invalid Super Admin credentials.');
        setIsSubmitting(false);
        return;
      }

      router.push('/admin');
    } catch {
      setErrorMsg('Unable to authenticate. Please try again.');
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-10 font-sans text-slate-900">
      <div className="w-full max-w-[420px] space-y-6">
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-slate-900 text-white">
            <ShieldCheck className="h-6 w-6 text-emerald-400" />
          </div>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            Restricted Operations Access
          </div>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900">
            Super Admin Console
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Startup Preflight · Entitlements, Cohorts, Grants &amp; Partners
          </p>
        </div>

        {/* White Focus Auth Sheet */}
        <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
          <form onSubmit={handleAdminLogin} className="space-y-4">
            {errorMsg ? (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            <label className="block text-xs">
              <span className="font-medium text-slate-700">
                Super Admin Email
              </span>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  placeholder="admin@startuppreflight.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-3.5 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
              </div>
            </label>

            <label className="block text-xs">
              <span className="font-medium text-slate-700">
                Super Admin Password
              </span>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter Super Admin password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-10 text-base text-slate-900 outline-none focus:border-emerald-700 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Verifying Super Admin...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Admin Console</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <div className="flex items-center justify-between px-1 text-xs text-slate-500">
          <Link href="/login" className="hover:text-slate-900 hover:underline">
            ← Founder sign in
          </Link>
          <Link href="/" className="hover:text-slate-900 hover:underline">
            Public homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
