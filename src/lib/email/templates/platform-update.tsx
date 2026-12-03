import * as React from 'react';
import { Section, Text, Heading, Button, Hr } from '@react-email/components';
import { EmailLayout } from './components/layout';
import type { ReleaseHighlight, ReleaseHighlightTag } from '@/lib/changelog/releases';

export interface PlatformUpdateEmailProps {
  recipientName: string;
  badge: string;
  version?: string;
  headline: string;
  intro: string;
  highlights: ReleaseHighlight[];
  ctaLabel: string;
  ctaUrl: string;
  closingNote?: string;
}

const TAG_STYLES: Record<
  ReleaseHighlightTag,
  { bg: string; color: string; border: string; label: string }
> = {
  NEW: {
    bg: '#ecfdf5',
    color: '#065f46',
    border: '#a7f3d0',
    label: 'NEW',
  },
  IMPROVED: {
    bg: '#f1f5f9',
    color: '#1e293b',
    border: '#cbd5e1',
    label: 'IMPROVED',
  },
  FIX: {
    bg: '#fef3c7',
    color: '#92400e',
    border: '#fde68a',
    label: 'FIX',
  },
};

export const PlatformUpdateEmail: React.FC<PlatformUpdateEmailProps> = ({
  recipientName = 'Founder',
  badge = 'PLATFORM UPDATE',
  version,
  headline = 'What’s New in Startup Preflight',
  intro = 'We have shipped new updates to help you validate, model, and prepare your startup faster.',
  highlights = [],
  ctaLabel = 'Open Your Workspace',
  ctaUrl = 'https://startuppreflight.com/workspace',
  closingNote,
}) => {
  const firstName =
    recipientName && recipientName.trim().length > 0
      ? recipientName.trim().split(/\s+/)[0]
      : 'Founder';

  return (
    <EmailLayout previewText={`${headline} — ${intro.slice(0, 90)}`}>
      {/* Release Badge */}
      <Section style={badgeRowStyle}>
        <span style={badgeStyle}>
          {badge}
          {version ? ` · v${version}` : ''}
        </span>
      </Section>

      {/* Main Headline */}
      <Heading style={h1Style}>{headline}</Heading>

      {/* Personal Greeting & Intro */}
      <Text style={paragraphStyle}>Hi {firstName},</Text>
      <Text style={paragraphStyle}>{intro}</Text>

      {/* Feature Highlights List */}
      {highlights.length > 0 && (
        <Section style={highlightsWrapperStyle}>
          <Text style={sectionLabelStyle}>WHAT’S NEW IN THIS RELEASE</Text>
          {highlights.map((item, idx) => {
            const tagStyle = TAG_STYLES[item.tag] || TAG_STYLES.NEW;
            return (
              <div
                key={`${item.title}-${idx}`}
                style={{
                  ...highlightCardStyle,
                  marginBottom: idx === highlights.length - 1 ? '0px' : '12px',
                }}
              >
                <div style={{ marginBottom: '6px' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '2px 7px',
                      borderRadius: '4px',
                      fontSize: '10px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      backgroundColor: tagStyle.bg,
                      color: tagStyle.color,
                      border: `1px solid ${tagStyle.border}`,
                      marginRight: '8px',
                      verticalAlign: 'middle',
                    }}
                  >
                    {tagStyle.label}
                  </span>
                  <span style={highlightTitleStyle}>{item.title}</span>
                </div>
                <Text style={highlightDescStyle}>{item.description}</Text>
              </div>
            );
          })}
        </Section>
      )}

      {/* Primary CTA */}
      {ctaLabel && ctaUrl && (
        <Section style={ctaSectionStyle}>
          <Button style={buttonStyle} href={ctaUrl}>
            {ctaLabel} →
          </Button>
        </Section>
      )}

      {/* Closing Feedback Note */}
      {closingNote && (
        <>
          <Hr style={subtleDividerStyle} />
          <Section style={closingBoxStyle}>
            <Text style={closingTextStyle}>{closingNote}</Text>
            <Text style={signatureStyle}>
              — Tom &amp; the Startup Preflight Team
            </Text>
          </Section>
        </>
      )}
    </EmailLayout>
  );
};

// Sovereign Emerald & Deep Slate inline styles for email clients
const badgeRowStyle: React.CSSProperties = {
  marginBottom: '12px',
};

const badgeStyle: React.CSSProperties = {
  display: 'inline-block',
  backgroundColor: '#0f172a',
  color: '#34d399',
  fontSize: '10px',
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  padding: '4px 10px',
  borderRadius: '9999px',
};

const h1Style: React.CSSProperties = {
  color: '#0f172a',
  fontSize: '22px',
  fontWeight: 800,
  lineHeight: '30px',
  letterSpacing: '-0.02em',
  margin: '0 0 16px 0',
};

const paragraphStyle: React.CSSProperties = {
  color: '#334155',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '0 0 14px 0',
};

const highlightsWrapperStyle: React.CSSProperties = {
  backgroundColor: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '10px',
  padding: '18px 16px',
  margin: '20px 0 24px 0',
};

const sectionLabelStyle: React.CSSProperties = {
  color: '#64748b',
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  margin: '0 0 12px 0',
};

const highlightCardStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  padding: '12px 14px',
};

const highlightTitleStyle: React.CSSProperties = {
  color: '#0f172a',
  fontSize: '14px',
  fontWeight: 700,
  verticalAlign: 'middle',
};

const highlightDescStyle: React.CSSProperties = {
  color: '#475569',
  fontSize: '13px',
  lineHeight: '20px',
  margin: '4px 0 0 0',
};

const ctaSectionStyle: React.CSSProperties = {
  textAlign: 'center',
  margin: '24px 0 20px 0',
};

const buttonStyle: React.CSSProperties = {
  backgroundColor: '#047857',
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 700,
  textDecoration: 'none',
  padding: '12px 24px',
  borderRadius: '8px',
  display: 'inline-block',
};

const subtleDividerStyle: React.CSSProperties = {
  borderColor: '#f1f5f9',
  margin: '20px 0 16px 0',
};

const closingBoxStyle: React.CSSProperties = {
  backgroundColor: '#ecfdf5',
  border: '1px solid #a7f3d0',
  borderRadius: '8px',
  padding: '14px 16px',
};

const closingTextStyle: React.CSSProperties = {
  color: '#065f46',
  fontSize: '13px',
  lineHeight: '20px',
  margin: '0 0 8px 0',
};

const signatureStyle: React.CSSProperties = {
  color: '#0f172a',
  fontSize: '12px',
  fontWeight: 700,
  margin: '0',
};

export default PlatformUpdateEmail;
