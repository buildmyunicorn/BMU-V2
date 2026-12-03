import type { LandingEdition } from '@/components/marketing/editorial-kit';

export interface FaqItem {
  question: string;
  answer: string;
}

export function getFaqsForEdition(edition: LandingEdition): FaqItem[] {
  if (edition === 'IE') {
    return [
      {
        question: 'Is Module A really free?',
        answer:
          'Yes. All eight Idea steps, your concept canvas, Irish grant sector pre-check, and your founder-fit score. No card needed.',
      },
      {
        question: 'Which Irish grants and schemes does it cover?',
        answer:
          'LEO Feasibility Study Grants (up to €15,000), LEO Priming Grants (up to €150,000), LEO Digital for Business & AI Vouchers (€2,700–€5,000), Enterprise Ireland New Frontiers & Pre-Seed Start Fund, and Revenue SURE / EII tax relief.',
      },
      {
        question: 'Does it enforce the LEO 3-quote rule and laptop ban?',
        answer:
          'Yes. Module E flags standard consumer laptops as ineligible, organizes your three independent supplier quotes, and attaches them to Appendix C.',
      },
      {
        question: 'Do I need an accounting or finance background?',
        answer:
          'No. You answer plain questions with Irish Employer PRSI and VAT built in, and we suggest an industry benchmark whenever you are unsure.',
      },
      {
        question: 'What happens after the 6-month program?',
        answer:
          'Your work stays readable and exportable in your vault. Keep editing and receiving Grant Radar alerts with the Living Vault for €7 a month.',
      },
    ];
  }

  if (edition === 'UK') {
    return [
      {
        question: 'Is Module A really free?',
        answer:
          'Yes. All eight Idea steps, your concept canvas, UK funding & SEIS sector pre-check, and your founder-fit score. No card needed.',
      },
      {
        question: 'Which UK loans, grants, and tax schemes are supported?',
        answer:
          'British Business Bank Start Up Loans (up to £25,000 per co-founder), Innovate UK Smart Grants (9-question IFS format), HMRC SEIS & EIS Advance Assurance, and UK R&D Tax Relief (ERIS / RDEC).',
      },
      {
        question: 'Is the Start Up Loans Personal Survival Budget included?',
        answer:
          'Yes. Module F builds your personal household survival budget and syncs your minimum founder draw straight into your 36-month cashflow.',
      },
      {
        question: 'Do I need an accounting or Excel background?',
        answer:
          'No. You answer plain questions with UK Employer NIC, workplace pension, and VAT thresholds built in, with industry benchmarks ready when you need them.',
      },
      {
        question: 'What happens after the 6-month program?',
        answer:
          'Your work stays readable and exportable in your vault. Keep editing and receiving Grant Radar alerts with the Living Vault for £6 a month.',
      },
    ];
  }

  return [
    {
      question: 'Is Module A really free?',
      answer:
        'Yes. All eight Idea steps, your concept canvas, and your founder-fit score. No card needed.',
    },
    {
      question: 'Will it write my LEO or Innovate UK application?',
      answer:
        'It compiles the official format from your answers. You review every line, then submit it yourself.',
    },
    {
      question: 'Do I need a finance background?',
      answer:
        'No. You answer plain questions, and we suggest an industry benchmark whenever you are unsure.',
    },
    {
      question: 'What happens after the 6-month program?',
      answer:
        'Your work stays readable and exportable. Keep editing with the Living Vault for €7 / £6 / $8 a month.',
    },
    {
      question: 'Who can see my workspace?',
      answer:
        'Only you and the co-founders you invite. Export or delete it at any time.',
    },
  ];
}
