import * as React from 'react';
import { Heading, Text, Section, Button } from '@react-email/components';
import { EmailLayout } from './components/layout';

export interface CofounderInviteEmailProps {
  inviterName: string;
  planTitle: string;
  inviteeEmail: string;
  roleTitle?: string;
  acceptUrl: string;
  personalNote?: string;
}

export const CofounderInviteEmail: React.FC<CofounderInviteEmailProps> = ({
  inviterName,
  planTitle,
  inviteeEmail,
  roleTitle = 'Co-Founder',
  acceptUrl,
  personalNote,
}) => {
  return (
    <EmailLayout previewText={`${inviterName} invited you to join "${planTitle}" on Startup Preflight`}>
      <Heading style={headingStyle}>Co-Founder Workspace Invitation</Heading>

      <Text style={paragraphStyle}>
        <strong>{inviterName}</strong> has invited you to collaborate as a{' '}
        <strong>{roleTitle}</strong> on{' '}
        <span style={planBadgeStyle}>{planTitle}</span>.
      </Text>

      {personalNote ? (
        <Section style={noteCardStyle}>
          <Text style={infoTitleStyle}>Note from {inviterName}</Text>
          <Text style={infoTextStyle}>&ldquo;{personalNote}&rdquo;</Text>
        </Section>
      ) : null}

      <Text style={paragraphStyle}>
        Startup Preflight is an interactive 6-month venture readiness &amp; grant
        underwriting workspace. Once you accept, you can create your account with
        any email address you prefer and jump straight into the shared dashboard.
      </Text>

      <Section style={ctaSectionStyle}>
        <Button style={buttonStyle} href={acceptUrl}>
          Accept Invitation &amp; Open Workspace →
        </Button>
      </Section>

      <Section style={infoCardStyle}>
        <Text style={infoTitleStyle}>Shared Venture Workspace</Text>
        <Text style={infoTextStyle}>
          You&rsquo;ll have full edit access across all 12 modules, live field
          locking so you and {inviterName} never overwrite each other&rsquo;s edits,
          and your own private Module F profile &amp; Blind-Reveal Alignment survey.
        </Text>
      </Section>

      <Text style={footerNoteStyle}>
        Invitation sent to {inviteeEmail}. This link expires in 7 days. If you were
        not expecting this, you can safely ignore this email.
      </Text>
    </EmailLayout>
  );
};

const headingStyle: React.CSSProperties = {
  fontSize: '22px',
  lineHeight: '28px',
  fontWeight: 800,
  color: '#0f172a',
  margin: '0 0 16px 0',
};

const paragraphStyle: React.CSSProperties = {
  fontSize: '14px',
  lineHeight: '22px',
  color: '#334155',
  margin: '0 0 16px 0',
};

const planBadgeStyle: React.CSSProperties = {
  backgroundColor: '#ecfdf5',
  color: '#065f46',
  padding: '2px 8px',
  borderRadius: '4px',
  fontWeight: 700,
};

const noteCardStyle: React.CSSProperties = {
  backgroundColor: '#f8fafc',
  borderLeft: '3px solid #047857',
  borderRadius: '6px',
  padding: '12px 16px',
  margin: '16px 0',
};

const ctaSectionStyle: React.CSSProperties = {
  textAlign: 'center',
  margin: '24px 0',
};

const buttonStyle: React.CSSProperties = {
  backgroundColor: '#047857',
  borderRadius: '8px',
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 700,
  textDecoration: 'none',
  textAlign: 'center',
  display: 'inline-block',
  padding: '12px 24px',
};

const infoCardStyle: React.CSSProperties = {
  backgroundColor: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  padding: '14px 18px',
  margin: '20px 0',
};

const infoTitleStyle: React.CSSProperties = {
  fontSize: '12px',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: '#475569',
  margin: '0 0 6px 0',
};

const infoTextStyle: React.CSSProperties = {
  fontSize: '12px',
  lineHeight: '18px',
  color: '#475569',
  margin: 0,
};

const footerNoteStyle: React.CSSProperties = {
  fontSize: '11px',
  color: '#94a3b8',
  margin: '16px 0 0 0',
};
