import React from 'react';
import { getPublicInviteDetailsAction } from '@/app/actions/collaborators';
import { InviteAcceptClient } from './invite-accept-client';

export const dynamic = 'force-dynamic';

export default async function CoFounderInvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ autoAccept?: string }>;
}) {
  const { token } = await params;
  const resolvedSearch = await searchParams;
  const details = await getPublicInviteDetailsAction(token);

  return (
    <InviteAcceptClient
      token={token}
      details={details}
      autoAccept={resolvedSearch.autoAccept === '1'}
    />
  );
}
