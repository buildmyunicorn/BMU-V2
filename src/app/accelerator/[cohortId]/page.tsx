import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { eq, and, sql } from 'drizzle-orm';
import { db, cohortStaff } from '@/db';
import {
  getVerifiedActiveFounderFromCookie,
  requireVerifiedSuperAdminSession,
} from '@/lib/auth/server-auth';
import { getCohortForAcceleratorLoginAction } from '@/app/actions/cohort-staff-auth';
import { AcceleratorLoginPage } from '@/components/accelerator/accelerator-login-page';
import { AlertCircle, ArrowLeft, GraduationCap } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AcceleratorPageProps {
  params: Promise<{ cohortId: string }>;
  searchParams: Promise<{ token?: string }>;
}

export async function generateMetadata({
  params,
}: AcceleratorPageProps): Promise<Metadata> {
  const { cohortId } = await params;
  const res = await getCohortForAcceleratorLoginAction(cohortId);

  if (!res.ok || !res.cohort) {
    return {
      title: 'Institutional Accelerator Portal | Startup Preflight',
      description: 'Authorized Director & Mentor Command Center',
    };
  }

  return {
    title: `${res.cohort.name} — Director & Mentor Portal`,
    description: `Authorized batch command center and mentor access for ${res.cohort.organizationName}.`,
  };
}

export default async function AcceleratorPage({
  params,
  searchParams,
}: AcceleratorPageProps) {
  const { cohortId } = await params;
  const { token } = await searchParams;

  const res = await getCohortForAcceleratorLoginAction(cohortId);

  if (!res.ok || !res.cohort) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 text-white font-sans">
        <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center space-y-4 shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-white">Cohort Program Not Found</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Could not find an institutional cohort matching &quot;{cohortId}&quot;. Please verify the portal link or invite code provided by your program director.
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2">
            <Link href="/login">
              <Button className="w-full bg-emerald-700 hover:bg-emerald-600 text-xs text-white">
                <GraduationCap className="h-3.5 w-3.5 mr-1.5" />
                Go to Standard Sign In
              </Button>
            </Link>
            <Link href="/">
              <Button variant="ghost" className="w-full text-xs text-slate-400 hover:text-white">
                <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                Return to Homepage
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const cohort = res.cohort;

  // If user is already authenticated as a staff member or Super Admin,
  // skip login and route directly to their cohort command center!
  const founderSession = await getVerifiedActiveFounderFromCookie();
  const adminSession = await requireVerifiedSuperAdminSession();
  const isSuperAdmin = Boolean(adminSession && adminSession.role === 'SUPER_ADMIN');

  if (isSuperAdmin) {
    redirect(`/cohort-portal/${encodeURIComponent(cohort.id)}`);
  }

  if (founderSession && !token) {
    const lowerEmail = founderSession.email.toLowerCase().trim();
    const [staffRecord] = await db
      .select({ id: cohortStaff.id })
      .from(cohortStaff)
      .where(
        and(
          eq(cohortStaff.cohortId, cohort.id),
          founderSession.emailVerified
            ? sql`(${cohortStaff.userId} = ${founderSession.userId} OR LOWER(${cohortStaff.email}) = ${lowerEmail})`
            : eq(cohortStaff.userId, founderSession.userId)
        )
      )
      .limit(1);

    if (staffRecord) {
      redirect(`/cohort-portal/${encodeURIComponent(cohort.id)}`);
    }
  }

  return <AcceleratorLoginPage cohort={cohort} token={token} />;
}
