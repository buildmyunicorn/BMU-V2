'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import {
  loadPublicSurveyFromLocalRegistry,
  appendResponseToLocalRegistryAndSession,
  type SavedValidationSurvey,
  type SurveyResponseAnswerValue,
  type SavedSurveyResponse,
} from '@/lib/auth/session-store';
import {
  getPublicSurveyBySlugAction,
  submitPublicSurveyResponseAction,
} from '@/app/actions/module-c';

export default function PublicValidationSurveyPage() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const rawSlug = Array.isArray(params?.slug)
    ? params.slug[0]
    : params?.slug || '';
  const cleanSlug = decodeURIComponent(rawSlug).trim();

  // Prolific or Guaranteed Boost URL params
  const prolificPid =
    searchParams.get('prolific_pid') ||
    searchParams.get('PROLIFIC_PID') ||
    searchParams.get('participant_id') ||
    '';
  const boostOrderId =
    searchParams.get('boost_order_id') ||
    searchParams.get('order_id') ||
    '';

  const [loading, setLoading] = useState(true);
  const [survey, setSurvey] = useState<
    (SavedValidationSurvey & { planTitle?: string }) | null
  >(null);

  // Guided 1-question-at-a-time index: 0 .. questions.length (final step = review / optional waitlist + submit)
  const [stepIdx, setStepIdx] = useState(0);

  // Respondent answers state keyed by question.id
  const [answers, setAnswers] = useState<
    Record<string, SurveyResponseAnswerValue>
  >({});
  const [respondentNameOrRole, setRespondentNameOrRole] = useState(
    prolificPid
      ? `Verified Prolific Panelist (${prolificPid.slice(0, 8)})`
      : ''
  );
  const [respondentEmail, setRespondentEmail] = useState('');
  const [joinedWaitlist, setJoinedWaitlist] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [prolificRedirectTimer, setProlificRedirectTimer] = useState<
    number | null
  >(null);

  const PROLIFIC_COMPLETION_URL =
    'https://app.prolific.com/submissions/complete?cc=SPF_SURVEY_VERIFIED';

  useEffect(() => {
    let active = true;
    async function fetchSurvey() {
      setLoading(true);
      const localMatch = loadPublicSurveyFromLocalRegistry(cleanSlug);
      const cloudRes = await getPublicSurveyBySlugAction(cleanSlug);

      if (!active) return;

      if (localMatch && cloudRes.found && cloudRes.survey) {
        const chosen =
          localMatch.questions.length >= cloudRes.survey.questions.length
            ? localMatch
            : cloudRes.survey;
        setSurvey({
          ...chosen,
          isPublished: Boolean(
            localMatch.isPublished || cloudRes.survey.isPublished
          ),
          publishedAt: localMatch.publishedAt || cloudRes.survey.publishedAt,
        });
      } else if (localMatch) {
        setSurvey(localMatch);
      } else if (cloudRes.found && cloudRes.survey) {
        setSurvey(cloudRes.survey);
      } else {
        setSurvey(null);
      }
      setLoading(false);
    }

    if (cleanSlug) {
      void fetchSurvey();
    } else {
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [cleanSlug]);

  const handleSelectSingleChoice = (questionId: string, option: string) => {
    setValidationError(null);
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        selectedOption: option,
      },
    }));
  };

  const handleToggleMultiSelect = (questionId: string, option: string) => {
    setValidationError(null);
    setAnswers((prev) => {
      const currentList = prev[questionId]?.selectedOptions || [];
      const exists = currentList.includes(option);
      const nextList = exists
        ? currentList.filter((item) => item !== option)
        : [...currentList, option];
      return {
        ...prev,
        [questionId]: {
          ...prev[questionId],
          selectedOptions: nextList,
        },
      };
    });
  };

  const handleOtherTextChange = (questionId: string, text: string) => {
    setValidationError(null);
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        otherText: text,
      },
    }));
  };

  const handleScaleSelect = (questionId: string, val: number) => {
    setValidationError(null);
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        scaleValue: val,
      },
    }));
  };

  const handleOpenTextChange = (questionId: string, text: string) => {
    setValidationError(null);
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        openText: text,
      },
    }));
  };

  const countAnsweredQuestions = () => {
    if (!survey) return 0;
    return survey.questions.filter((q) => {
      const ans = answers[q.id];
      if (!ans) return false;
      if (q.type === 'MULTIPLE_CHOICE') return Boolean(ans.selectedOption);
      if (q.type === 'MULTI_SELECT')
        return (ans.selectedOptions?.length || 0) > 0;
      if (q.type === 'SCALE_1_5') return typeof ans.scaleValue === 'number';
      if (q.type === 'OPEN_TEXT') return Boolean(ans.openText?.trim());
      return false;
    }).length;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!survey) return;

    const totalQuestions = survey.questions.length;
    if (stepIdx < totalQuestions) {
      setStepIdx((prev) => Math.min(totalQuestions, prev + 1));
      return;
    }

    const answeredCount = countAnsweredQuestions();
    if (answeredCount === 0 && totalQuestions > 0) {
      setValidationError(
        'Please answer at least one question before submitting your feedback.'
      );
      return;
    }

    setSubmitting(true);
    setValidationError(null);

    const clientRespId = `resp-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}`;
    const newResponse: SavedSurveyResponse = {
      id: clientRespId,
      clientResponseId: clientRespId,
      surveyId: survey.id,
      answers,
      respondentNameOrRole: respondentNameOrRole.trim() || undefined,
      respondentEmail: respondentEmail.trim() || undefined,
      joinedWaitlist:
        joinedWaitlist || Boolean(respondentEmail.trim().includes('@')),
      isSimulated: false,
      submittedAt: new Date().toISOString(),
    };

    const submitRes = await submitPublicSurveyResponseAction({
      publicSlug: cleanSlug,
      response: newResponse,
      boostOrderId: boostOrderId || undefined,
      prolificPid: prolificPid || undefined,
    });

    if (!submitRes.ok) {
      setSubmitting(false);
      setValidationError(
        'Unable to record your response right now (this survey may be paused or rate-limited). Please try again in a moment.'
      );
      return;
    }

    const finalResponse: SavedSurveyResponse = {
      ...newResponse,
      id: submitRes.savedResponseId || newResponse.id,
      clientResponseId: clientRespId,
    };

    appendResponseToLocalRegistryAndSession(cleanSlug, finalResponse);

    setSubmitting(false);
    setSubmitted(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (prolificPid && submitRes.persistedToCloudSql) {
      setProlificRedirectTimer(4);
      const timer = setInterval(() => {
        setProlificRedirectTimer((prev) => {
          if (prev === null || prev <= 1) {
            clearInterval(timer);
            window.location.href = PROLIFIC_COMPLETION_URL;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
  };

  const handleResetForAnotherResponse = () => {
    setAnswers({});
    setRespondentNameOrRole('');
    setRespondentEmail('');
    setJoinedWaitlist(false);
    setSubmitted(false);
    setValidationError(null);
    setStepIdx(0);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F7F6] p-6">
        <div className="flex items-center gap-2.5 text-xs font-medium text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading survey...</span>
        </div>
      </div>
    );
  }

  if (!survey) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F7F6] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#E8EAE8] bg-white p-7 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-700">
            <AlertCircle className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-serif text-xl font-medium text-slate-900">
            Survey link not found
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            We couldn&apos;t find an active survey at{' '}
            <code className="rounded bg-[#F6F7F6] px-1.5 py-0.5 font-mono text-slate-800">
              /v/{cleanSlug}
            </code>
            . Make sure the survey has been saved in Module C.
          </p>
          <div className="mt-5">
            <Link
              href="/workspace"
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              Return to workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!survey.isActive) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F7F6] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#E8EAE8] bg-white p-7 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E8EAE8] bg-[#F6F7F6] text-slate-600">
            <Clock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-serif text-xl font-medium text-slate-900">
            This survey is currently paused
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            The founder of{' '}
            <strong className="font-medium text-slate-800">
              {survey.title}
            </strong>{' '}
            has paused new responses for now. Thank you for stopping by.
          </p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F7F6] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#E8EAE8] bg-white p-8 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700">
            <Check className="h-5 w-5" />
          </div>
          <div className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Response Recorded
          </div>
          <h1 className="mt-1 font-serif text-2xl font-medium text-slate-900">
            {prolificPid
              ? 'Thank you — your response is verified.'
              : 'Thank you for your candid feedback.'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            Your answers help shape{' '}
            <strong className="font-medium text-slate-800">
              {survey.planTitle || survey.title}
            </strong>{' '}
            around real experiences rather than guesswork.
          </p>

          {respondentEmail.trim() && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-medium text-emerald-900">
              ✓ Added <strong>{respondentEmail.trim()}</strong> to the
              early-access list.
            </div>
          )}

          {/* Prolific Completion Box & Auto-Redirect */}
          {prolificPid && (
            <div className="mt-6 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] p-4 text-left">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Check className="h-4 w-4 text-emerald-700" />
                <span>
                  Prolific Study Complete · Code:{' '}
                  <span className="font-mono text-emerald-700">
                    SPF_SURVEY_VERIFIED
                  </span>
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                Participant ID:{' '}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-900">
                  {prolificPid}
                </code>
                .
                {prolificRedirectTimer !== null && prolificRedirectTimer > 0 ? (
                  <span className="mt-1 block font-semibold text-slate-900">
                    Redirecting back to Prolific in {prolificRedirectTimer}{' '}
                    second{prolificRedirectTimer !== 1 ? 's' : ''}...
                  </span>
                ) : (
                  <span className="mt-1 block font-semibold text-slate-900">
                    Click below to confirm your submission on Prolific:
                  </span>
                )}
              </p>
              <div className="mt-3">
                <a
                  href={PROLIFIC_COMPLETION_URL}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 sm:w-auto"
                >
                  <span>Return to Prolific now</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}

          {!prolificPid && (
            <div className="mt-6 border-t border-[#E8EAE8] pt-4">
              <button
                type="button"
                onClick={handleResetForAnotherResponse}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-200/60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Submit another response</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const totalQuestions = survey.questions.length;
  const totalSteps = Math.max(1, totalQuestions + 1);
  const currentStepNumber = Math.min(totalSteps, stepIdx + 1);
  const progressPercent = Math.round((currentStepNumber / totalSteps) * 100);
  const isFinalStep = stepIdx >= totalQuestions;
  const currentQuestion = !isFinalStep ? survey.questions[stepIdx] : null;
  const answeredCount = countAnsweredQuestions();

  const currentAns = currentQuestion ? answers[currentQuestion.id] || {} : {};
  const isOtherSelectedSingle = currentAns.selectedOption === 'OTHER';
  const isOtherSelectedMulti = (currentAns.selectedOptions || []).includes(
    'OTHER'
  );

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F6F7F6] text-slate-900">
      {/* Top Progress Header */}
      <header className="sticky top-0 z-20 border-b border-[#E8EAE8] bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6">
        <div className="mx-auto max-w-xl">
          <div className="mb-2 flex items-center justify-between gap-3 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate font-medium text-slate-800">
                {survey.title || 'Customer Feedback Survey'}
              </span>
              {!survey.isPublished && (
                <span className="shrink-0 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                  Draft preview
                </span>
              )}
            </div>
            <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-emerald-700">
              {totalQuestions === 0
                ? '0 questions'
                : isFinalStep
                  ? 'Final step'
                  : `Question ${stepIdx + 1} of ${totalQuestions}`}
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F6F7F6]">
            <div
              className="h-full rounded-full bg-emerald-700 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </header>

      {/* Main Focused Step Card */}
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8">
        {totalQuestions === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E8EAE8] bg-white p-8 text-center text-xs text-slate-500">
            No questions have been added to this survey yet.
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-[#E8EAE8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-8"
          >
            {/* Optional Survey Intro on First Question */}
            {stepIdx === 0 && survey.introDescription && (
              <p className="mb-5 rounded-xl border border-[#E8EAE8] bg-[#F6F7F6] px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                {survey.introDescription}
              </p>
            )}

            {/* ============================================================= */}
            {/* QUESTION STEP (0 .. totalQuestions - 1)                       */}
            {/* ============================================================= */}
            {currentQuestion && (
              <div>
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Question {String(stepIdx + 1).padStart(2, '0')}
                </div>
                <h1 className="mt-1.5 font-serif text-xl font-medium leading-snug text-slate-900 sm:text-2xl">
                  {currentQuestion.questionText || `Question ${stepIdx + 1}`}
                </h1>

                {/* 1. MULTIPLE_CHOICE (Single Select) */}
                {currentQuestion.type === 'MULTIPLE_CHOICE' && (
                  <div className="mt-4 space-y-2">
                    {(currentQuestion.options || []).map((opt) => {
                      const selected = currentAns.selectedOption === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            handleSelectSingleChoice(currentQuestion.id, opt)
                          }
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition sm:text-sm ${
                            selected
                              ? 'border-emerald-700 bg-emerald-50/70 text-slate-950 ring-1 ring-emerald-700'
                              : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                          }`}
                        >
                          <span>{opt}</span>
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              selected
                                ? 'border-emerald-700 bg-emerald-700 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {selected && <Check className="h-2.5 w-2.5" />}
                          </span>
                        </button>
                      );
                    })}

                    {currentQuestion.allowOther !== false && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleSelectSingleChoice(
                              currentQuestion.id,
                              'OTHER'
                            )
                          }
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition sm:text-sm ${
                            isOtherSelectedSingle
                              ? 'border-emerald-700 bg-emerald-50/70 text-slate-950 ring-1 ring-emerald-700'
                              : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                          }`}
                        >
                          <span>Other (please specify)</span>
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              isOtherSelectedSingle
                                ? 'border-emerald-700 bg-emerald-700 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isOtherSelectedSingle && (
                              <Check className="h-2.5 w-2.5" />
                            )}
                          </span>
                        </button>

                        {isOtherSelectedSingle && (
                          <input
                            type="text"
                            autoFocus
                            value={currentAns.otherText || ''}
                            onChange={(e) =>
                              handleOtherTextChange(
                                currentQuestion.id,
                                e.target.value
                              )
                            }
                            placeholder="Type your own answer..."
                            className="w-full rounded-xl border border-emerald-600 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-sm"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* 2. MULTI_SELECT (Checkboxes) */}
                {currentQuestion.type === 'MULTI_SELECT' && (
                  <div className="mt-2">
                    <div className="text-[11px] text-slate-400">
                      Select all options that apply
                    </div>
                    <div className="mt-3 space-y-2">
                      {(currentQuestion.options || []).map((opt) => {
                        const selected = (
                          currentAns.selectedOptions || []
                        ).includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              handleToggleMultiSelect(currentQuestion.id, opt)
                            }
                            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition sm:text-sm ${
                              selected
                                ? 'border-emerald-700 bg-emerald-50/70 text-slate-950 ring-1 ring-emerald-700'
                                : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                            }`}
                          >
                            <span>{opt}</span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                                selected
                                  ? 'border-emerald-700 bg-emerald-700 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {selected && <Check className="h-2.5 w-2.5" />}
                            </span>
                          </button>
                        );
                      })}

                      {currentQuestion.allowOther !== false && (
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleMultiSelect(
                                currentQuestion.id,
                                'OTHER'
                              )
                            }
                            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition sm:text-sm ${
                              isOtherSelectedMulti
                                ? 'border-emerald-700 bg-emerald-50/70 text-slate-950 ring-1 ring-emerald-700'
                                : 'border-[#E8EAE8] bg-white text-slate-700 hover:bg-[#F6F7F6]'
                            }`}
                          >
                            <span>Other (please specify)</span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                                isOtherSelectedMulti
                                  ? 'border-emerald-700 bg-emerald-700 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isOtherSelectedMulti && (
                                <Check className="h-2.5 w-2.5" />
                              )}
                            </span>
                          </button>

                          {isOtherSelectedMulti && (
                            <input
                              type="text"
                              autoFocus
                              value={currentAns.otherText || ''}
                              onChange={(e) =>
                                handleOtherTextChange(
                                  currentQuestion.id,
                                  e.target.value
                                )
                              }
                              placeholder="Type your own answer..."
                              className="w-full rounded-xl border border-emerald-600 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-sm"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 3. SCALE_1_5 */}
                {currentQuestion.type === 'SCALE_1_5' && (
                  <div className="mt-4">
                    <div className="grid grid-cols-5 gap-2">
                      {[1, 2, 3, 4, 5].map((num) => {
                        const selected = currentAns.scaleValue === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() =>
                              handleScaleSelect(currentQuestion.id, num)
                            }
                            className={`rounded-xl border py-3 font-mono text-sm font-semibold tabular-nums transition ${
                              selected
                                ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                                : 'border-[#E8EAE8] bg-[#F6F7F6] text-slate-700 hover:border-slate-300 hover:bg-white'
                            }`}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>
                        {currentQuestion.scaleMinLabel ||
                          '1 = Low / Not painful'}
                      </span>
                      <span className="text-right">
                        {currentQuestion.scaleMaxLabel ||
                          '5 = High / Very urgent'}
                      </span>
                    </div>
                  </div>
                )}

                {/* 4. OPEN_TEXT */}
                {currentQuestion.type === 'OPEN_TEXT' && (
                  <div className="mt-4">
                    <textarea
                      rows={4}
                      value={currentAns.openText || ''}
                      onChange={(e) =>
                        handleOpenTextChange(currentQuestion.id, e.target.value)
                      }
                      placeholder="Share a quick example or how you handle this today..."
                      className="w-full rounded-xl border border-[#E8EAE8] bg-[#F6F7F6]/60 p-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none sm:text-sm"
                    />
                  </div>
                )}
              </div>
            )}

            {/* ============================================================= */}
            {/* FINAL STEP: REVIEW + OPTIONAL EARLY-ACCESS WAITLIST + SUBMIT  */}
            {/* ============================================================= */}
            {isFinalStep && (
              <div>
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Almost Done
                </div>
                <h1 className="mt-1.5 font-serif text-2xl font-medium text-slate-900">
                  Ready to submit your answers?
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  You answered{' '}
                  <strong className="font-mono font-semibold text-slate-800">
                    {answeredCount} of {totalQuestions}
                  </strong>{' '}
                  {totalQuestions === 1 ? 'question' : 'questions'}.
                  {survey.collectLeadEmails
                    ? ' Leave your details below only if you want early access.'
                    : ' Click Submit feedback below to finish.'}
                </p>

                {survey.collectLeadEmails && (
                  <div className="mt-4 rounded-2xl border border-[#E8EAE8] bg-[#F6F7F6] p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-900">
                        Optional: Join the early-access list
                      </div>
                      <span className="rounded-full border border-[#E8EAE8] bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500">
                        100% Optional
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {survey.waitlistIncentiveText ||
                        'Leave your email if you would like early access or launch updates (leave blank to stay anonymous).'}
                    </p>

                    <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="resp-name"
                          className="mb-1 block text-[11px] font-medium text-slate-600"
                        >
                          Your name or role (optional)
                        </label>
                        <input
                          id="resp-name"
                          type="text"
                          value={respondentNameOrRole}
                          onChange={(e) =>
                            setRespondentNameOrRole(e.target.value)
                          }
                          placeholder="e.g. Sarah · Clinic Owner"
                          className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="resp-email"
                          className="mb-1 block text-[11px] font-medium text-slate-600"
                        >
                          Email for early access (optional)
                        </label>
                        <input
                          id="resp-email"
                          type="email"
                          value={respondentEmail}
                          onChange={(e) => {
                            setRespondentEmail(e.target.value);
                            if (e.target.value.includes('@')) {
                              setJoinedWaitlist(true);
                            }
                          }}
                          placeholder="you@example.com"
                          className="w-full rounded-xl border border-[#E8EAE8] bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none sm:text-xs"
                        />
                      </div>
                    </div>

                    <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={joinedWaitlist}
                        onChange={(e) => setJoinedWaitlist(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                      />
                      <span>
                        Notify me when early access launches (no spam).
                      </span>
                    </label>
                  </div>
                )}

                {validationError && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950">
                    <span>{validationError}</span>
                    {answeredCount === 0 && (
                      <button
                        type="button"
                        onClick={() => setStepIdx(0)}
                        className="font-semibold text-amber-900 underline"
                      >
                        Go to Question 1 →
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Step Navigation Footer */}
            <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-[#E8EAE8] pt-4 sm:flex-row sm:items-center">
              {stepIdx > 0 ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStepIdx((prev) => Math.max(0, prev - 1))}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E8EAE8] bg-white px-4 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-[#F6F7F6] disabled:opacity-50 sm:py-2"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </button>
              ) : (
                <span className="text-center text-[11px] text-slate-400 sm:text-left">
                  Takes ~60 seconds · Anonymous by default
                </span>
              )}

              {!isFinalStep ? (
                <button
                  key="btn-next-question"
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setStepIdx((prev) => Math.min(totalQuestions, prev + 1));
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 sm:w-auto"
                >
                  <span>Next question</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  key="btn-submit-survey"
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60 sm:w-auto"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit feedback</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="px-6 py-4 text-center text-[11px] text-slate-400">
        Confidential discovery survey · Powered by{' '}
        <span className="font-medium text-slate-600">Startup Preflight</span>
      </footer>
    </div>
  );
}
