'use client';

import React, { useRef, useState } from 'react';
import { Play, Download, FileText, Clock } from 'lucide-react';

export interface DemoChapter {
  label: string;
  timeLabel: string;
  seconds: number;
}

export const DEMO_VIDEO_CHAPTERS: DemoChapter[] = [
  { label: 'Overview', timeLabel: '0:00', seconds: 0 },
  { label: 'Idea & Concept Canvas', timeLabel: '0:23', seconds: 23 },
  { label: 'Mom Test Surveys', timeLabel: '0:45', seconds: 45 },
  { label: 'Co-Founder Alignment', timeLabel: '1:08', seconds: 68 },
  { label: '3-Year Visual Financials', timeLabel: '1:27', seconds: 87 },
  { label: 'Grants & Tax Reliefs', timeLabel: '1:48', seconds: 108 },
  { label: 'Business Plan & Audit', timeLabel: '2:10', seconds: 130 },
];

export const COHORT_VIDEO_CHAPTERS: DemoChapter[] = [
  { label: 'Overview', timeLabel: '0:00', seconds: 0 },
  { label: 'Cohort Onboarding', timeLabel: '0:25', seconds: 25 },
  { label: 'Live Roster & Filters', timeLabel: '0:47', seconds: 47 },
  { label: 'Master Document', timeLabel: '1:13', seconds: 73 },
  { label: 'Mentor Notes & Staff', timeLabel: '1:37', seconds: 97 },
  { label: 'Milestone Approvals', timeLabel: '1:58', seconds: 118 },
  { label: 'CSV Board Export', timeLabel: '2:20', seconds: 140 },
];

export const SURVEYS_VIDEO_CHAPTERS: DemoChapter[] = [
  { label: 'Overview', timeLabel: '0:00', seconds: 0 },
  { label: 'Mom Test Builder & QR', timeLabel: '0:11', seconds: 11 },
  { label: 'Live Proof & Waitlist', timeLabel: '0:28', seconds: 28 },
];

export const COFOUNDERS_VIDEO_CHAPTERS: DemoChapter[] = [
  { label: 'Overview', timeLabel: '0:00', seconds: 0 },
  { label: '7 Hats & Runway', timeLabel: '0:10', seconds: 10 },
  { label: '12 Awkward Questions & Equity', timeLabel: '0:23', seconds: 23 },
];

export const TEAMLAB_VIDEO_CHAPTERS: DemoChapter[] = [
  { label: 'QR Workshop Join', timeLabel: '0:00', seconds: 0 },
  { label: 'Blind Idea Shootout', timeLabel: '0:22', seconds: 22 },
  { label: 'Live Team Canvas', timeLabel: '0:44', seconds: 44 },
];

export const ASK_VIDEO_CHAPTERS: DemoChapter[] = [
  { label: 'Overview', timeLabel: '0:00', seconds: 0 },
  { label: '5 Expert Lenses', timeLabel: '0:11', seconds: 11 },
  { label: 'Grounded Answers', timeLabel: '0:23', seconds: 23 },
];

interface ProductDemoPlayerProps {
  variant?: 'founder' | 'cohorts' | 'surveys' | 'cofounders' | 'teamlab' | 'ask';
  /** Use full 1080p source on dedicated /demo pages, or fast-start web source on landing pages */
  quality?: 'web' | 'hd';
  showChapters?: boolean;
  showDownloadActions?: boolean;
}

export function ProductDemoPlayer({
  variant = 'founder',
  quality = 'web',
  showChapters = true,
  showDownloadActions = false,
}: ProductDemoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);

  const isCohorts = variant === 'cohorts';
  const isSurveys = variant === 'surveys';
  const isCofounders = variant === 'cofounders';
  const isTeamLab = variant === 'teamlab';
  const isAsk = variant === 'ask';
  const chapters = isCohorts
    ? COHORT_VIDEO_CHAPTERS
    : isSurveys
      ? SURVEYS_VIDEO_CHAPTERS
      : isCofounders
        ? COFOUNDERS_VIDEO_CHAPTERS
        : isTeamLab
          ? TEAMLAB_VIDEO_CHAPTERS
          : isAsk
            ? ASK_VIDEO_CHAPTERS
            : DEMO_VIDEO_CHAPTERS;

  const videoSrc = isCohorts
    ? quality === 'hd'
      ? '/videos/startup-preflight-cohorts-demo-1080p.mp4'
      : '/videos/startup-preflight-cohorts-demo-web.mp4'
    : isSurveys
      ? quality === 'hd'
        ? '/videos/startup-preflight-surveys-demo-1080p.mp4'
        : '/videos/startup-preflight-surveys-demo-web.mp4'
      : isCofounders
        ? quality === 'hd'
          ? '/videos/startup-preflight-cofounders-demo-1080p.mp4'
          : '/videos/startup-preflight-cofounders-demo-web.mp4'
        : isTeamLab
          ? quality === 'hd'
            ? '/videos/startup-preflight-teamlab-demo-1080p.mp4'
            : '/videos/startup-preflight-teamlab-demo-web.mp4'
          : isAsk
            ? quality === 'hd'
              ? '/videos/startup-preflight-ask-demo-1080p.mp4'
              : '/videos/startup-preflight-ask-demo-web.mp4'
            : quality === 'hd'
              ? '/videos/startup-preflight-demo-1080p.mp4'
              : '/videos/startup-preflight-demo-web.mp4';

  const posterSrc = isCohorts
    ? '/videos/startup-preflight-cohorts-demo-poster.png'
    : isSurveys
      ? '/videos/startup-preflight-surveys-demo-poster.png'
      : isCofounders
        ? '/videos/startup-preflight-cofounders-demo-poster.png'
        : isTeamLab
          ? '/videos/startup-preflight-teamlab-demo-poster.png'
          : isAsk
            ? '/videos/startup-preflight-ask-demo-poster.png'
            : '/videos/startup-preflight-demo-poster.png';

  const vttSrc = isCohorts
    ? '/videos/startup-preflight-cohorts-demo.vtt'
    : isSurveys
      ? '/videos/startup-preflight-surveys-demo.vtt'
      : isCofounders
        ? '/videos/startup-preflight-cofounders-demo.vtt'
        : isTeamLab
          ? '/videos/startup-preflight-teamlab-demo.vtt'
          : isAsk
            ? '/videos/startup-preflight-ask-demo.vtt'
            : '/videos/startup-preflight-demo.vtt';

  const downloadMp4Href = isCohorts
    ? '/videos/startup-preflight-cohorts-demo-1080p.mp4'
    : isSurveys
      ? '/videos/startup-preflight-surveys-demo-1080p.mp4'
      : isCofounders
        ? '/videos/startup-preflight-cofounders-demo-1080p.mp4'
        : isTeamLab
          ? '/videos/startup-preflight-teamlab-demo-1080p.mp4'
          : isAsk
            ? '/videos/startup-preflight-ask-demo-1080p.mp4'
            : '/videos/startup-preflight-demo-1080p.mp4';

  const downloadMp4Name = isCohorts
    ? 'Startup-Preflight-Cohorts-Demo-1080p.mp4'
    : isSurveys
      ? 'Startup-Preflight-Surveys-Spotlight-1080p.mp4'
      : isCofounders
        ? 'Startup-Preflight-CoFounders-Spotlight-1080p.mp4'
        : isTeamLab
          ? 'Startup-Preflight-TeamLab-Spotlight-1080p.mp4'
          : isAsk
            ? 'Startup-Preflight-AskMyStartup-Spotlight-1080p.mp4'
            : 'Startup-Preflight-Demo-1080p.mp4';

  const downloadSrtHref = isCohorts
    ? '/videos/startup-preflight-cohorts-demo.srt'
    : isSurveys
      ? '/videos/startup-preflight-surveys-demo.srt'
      : isCofounders
        ? '/videos/startup-preflight-cofounders-demo.srt'
        : isTeamLab
          ? '/videos/startup-preflight-teamlab-demo.srt'
          : isAsk
            ? '/videos/startup-preflight-ask-demo.srt'
            : '/videos/startup-preflight-demo.srt';

  const downloadSrtName = isCohorts
    ? 'Startup-Preflight-Cohorts-Demo.srt'
    : isSurveys
      ? 'Startup-Preflight-Surveys-Spotlight.srt'
      : isCofounders
        ? 'Startup-Preflight-CoFounders-Spotlight.srt'
        : isTeamLab
          ? 'Startup-Preflight-TeamLab-Spotlight.srt'
          : isAsk
            ? 'Startup-Preflight-AskMyStartup-Spotlight.srt'
            : 'Startup-Preflight-Demo.srt';

  const durationLabel = isCohorts
    ? 'Watch 2:53 cohort portal walkthrough'
    : isSurveys
      ? 'Watch 0:53 Mom Test & waitlist spotlight'
      : isCofounders
        ? 'Watch 0:49 co-founder alignment & equity spotlight'
        : isTeamLab
          ? 'Watch 1:12 Team Lab workshop spotlight'
          : isAsk
            ? 'Watch 0:50 Ask My Startup AI spotlight'
            : 'Watch 2:43 product walkthrough';

  const handlePlayClick = () => {
    setHasStarted(true);
    const el = videoRef.current;
    if (el) {
      el.play().catch(() => {});
    }
  };

  const handleJumpChapter = (seconds: number, idx: number) => {
    setHasStarted(true);
    setActiveChapterIdx(idx);
    const el = videoRef.current;
    if (el) {
      el.currentTime = seconds;
      el.play().catch(() => {});
    }
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    const t = el.currentTime;
    let current = 0;
    for (let i = 0; i < chapters.length; i++) {
      if (t >= chapters[i].seconds - 0.5) {
        current = i;
      }
    }
    setActiveChapterIdx(current);
  };

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-lg">
        <div className="relative aspect-video w-full">
          <video
            ref={videoRef}
            className="h-full w-full object-contain"
            controls={hasStarted}
            playsInline
            preload="metadata"
            poster={posterSrc}
            onPlay={() => setHasStarted(true)}
            onTimeUpdate={handleTimeUpdate}
          >
            <source src={videoSrc} type="video/mp4" />
            <track
              kind="captions"
              src={vttSrc}
              srcLang="en"
              label="English"
            />
            Your browser does not support HTML5 video.
          </video>

          {!hasStarted && (
            <button
              type="button"
              onClick={handlePlayClick}
              aria-label={`Play ${durationLabel}`}
              className="group absolute inset-0 flex flex-col items-center justify-center bg-slate-950/25 transition hover:bg-slate-950/15 focus:outline-none"
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xl ring-8 ring-emerald-500/25 transition-transform duration-200 group-hover:scale-105 group-hover:bg-emerald-500">
                <Play className="ml-1 h-8 w-8 fill-current" />
              </span>
              <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/85 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-xs">
                <Clock className="h-3.5 w-3.5 text-emerald-400" />
                {durationLabel}
              </span>
            </button>
          )}
        </div>
      </div>

      {showChapters && (
        <div className="flex flex-wrap items-center gap-2">
          {chapters.map((ch, idx) => {
            const isActive = hasStarted && activeChapterIdx === idx;
            return (
              <button
                key={ch.label}
                type="button"
                onClick={() => handleJumpChapter(ch.seconds, idx)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-800'
                }`}
              >
                <span className="font-mono tabular-nums text-[11px] text-emerald-700">
                  {ch.timeLabel}
                </span>
                <span>{ch.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {showDownloadActions && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <p className="text-xs text-slate-600">
            Need the raw video file for partner listings or review?
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={downloadMp4Href}
              download={downloadMp4Name}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Download 1080p MP4
            </a>
            <a
              href={downloadSrtHref}
              download={downloadSrtName}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <FileText className="h-3.5 w-3.5" />
              Download SRT Captions
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
