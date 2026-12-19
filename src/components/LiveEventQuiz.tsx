"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  Eraser,
  MapPin,
  Pencil,
  Send,
  SkipForward,
  AlertTriangle,
  Users,
  Sparkles,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  deterministicShuffle,
  evaluateClick,
  evaluateDraw,
} from "@/lib/geometry";
import {
  QUIZ_DURATION_SECONDS,
  TIMER_WARNING_SECONDS,
  formatTimer,
} from "@/lib/time";
import type {
  Question,
  QuizResponse,
  Session,
  Team,
  TeamAttempt,
  UserInput,
} from "@/types/quiz";
import { InteractiveIndiaMap } from "./InteractiveIndiaMap";

interface LocalAnswerState {
  userInput: UserInput | null;
  isCorrect: boolean;
  awardedMarks: number;
  isSkipped: boolean;
  isAnswered: boolean;
}

export function LiveEventQuiz() {
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [attempts, setAttempts] = useState<TeamAttempt[]>([]);

  // Active quiz state
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [currentAttempt, setCurrentAttempt] = useState<TeamAttempt | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, LocalAnswerState>>({});
  const [draftInput, setDraftInput] = useState<UserInput | null>(null);

  // Modals / screens
  const [showSubmitWarning, setShowSubmitWarning] = useState(false);
  const [unansweredCount, setUnansweredCount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState<{
    teamName: string;
  } | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    QUIZ_DURATION_SECONDS
  );
  const hasAutoSubmittedRef = useRef(false);

  const loadLobbyData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    if (!isSupabaseConfigured()) {
      setErrorMsg(
        "Supabase is not configured yet. Please add your real NEXT_PUBLIC_SUPABASE_URL (https://...) and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local, run database/schema.sql & database/seed.sql in Supabase, and restart the dev server."
      );
      setLoading(false);
      return;
    }
    try {
      const { data: sessionData, error: sessionErr } = await supabase
        .from("sessions")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (sessionErr) throw sessionErr;
      setActiveSession(sessionData);

      const { data: teamsData, error: teamsErr } = await supabase
        .from("teams")
        .select("*")
        .order("name", { ascending: true });

      if (teamsErr) throw teamsErr;
      setTeams((teamsData ?? []) as Team[]);

      if (sessionData) {
        const { data: attemptsData, error: attemptsErr } = await supabase
          .from("team_attempts")
          .select("*")
          .eq("session_id", sessionData.id);

        if (attemptsErr) throw attemptsErr;
        setAttempts((attemptsData ?? []) as TeamAttempt[]);
      } else {
        setAttempts([]);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message: unknown }).message)
            : "Failed to load competition data.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadLobbyData();
  }, [loadLobbyData]);

  const attemptByTeamId = useMemo(() => {
    const map: Record<string, TeamAttempt> = {};
    for (const a of attempts) {
      map[a.team_id] = a;
    }
    return map;
  }, [attempts]);

  const startTeamQuiz = async (team: Team) => {
    if (!activeSession) return;
    const existing = attemptByTeamId[team.id];
    if (existing?.status === "completed") return;

    setErrorMsg(null);
    try {
      let attempt = existing;
      if (!attempt) {
        const { data: created, error: createErr } = await supabase
          .from("team_attempts")
          .insert({
            session_id: activeSession.id,
            team_id: team.id,
            status: "in_progress",
            total_score: 0,
          })
          .select("*")
          .single();

        if (createErr) throw createErr;
        attempt = created as TeamAttempt;
      }

      // Fetch questions for assigned_set
      const { data: qData, error: qErr } = await supabase
        .from("questions")
        .select("*")
        .eq("set_number", team.assigned_set)
        .order("created_at", { ascending: true });

      if (qErr) throw qErr;

      // Deterministic shuffle within this set using attempt.id
      const shuffled = deterministicShuffle((qData ?? []) as Question[], attempt.id);

      // Load any existing responses if resuming
      const { data: respData } = await supabase
        .from("responses")
        .select("*")
        .eq("attempt_id", attempt.id);

      const initialAnswers: Record<string, LocalAnswerState> = {};
      for (const r of (respData ?? []) as QuizResponse[]) {
        initialAnswers[r.question_id] = {
          userInput: r.user_input,
          isCorrect: r.is_correct,
          awardedMarks: Number(r.awarded_marks ?? 0),
          isSkipped: r.is_skipped,
          isAnswered: !r.is_skipped && r.user_input !== null,
        };
      }

      setSelectedTeam(team);
      setCurrentAttempt(attempt);
      setQuestions(shuffled);
      setAnswers(initialAnswers);
      setCurrentIndex(0);
      const firstQ = shuffled[0];
      setDraftInput(firstQ ? initialAnswers[firstQ.id]?.userInput ?? null : null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message: unknown }).message)
            : "Could not start team attempt.";
      setErrorMsg(msg);
    }
  };

  const currentQuestion = questions[currentIndex] ?? null;

  const goToQuestion = (index: number) => {
    if (index < 0 || index >= questions.length) return;
    setCurrentIndex(index);
    const targetQ = questions[index];
    setDraftInput(answers[targetQ.id]?.userInput ?? null);
  };

  const saveResponseInBackground = (
    attemptId: string,
    questionId: string,
    payload: {
      user_input: UserInput | null;
      is_correct: boolean;
      awarded_marks: number;
      is_skipped: boolean;
    }
  ) => {
    supabase
      .from("responses")
      .upsert(
        {
          attempt_id: attemptId,
          question_id: questionId,
          user_input: payload.user_input,
          is_correct: payload.is_correct,
          awarded_marks: payload.awarded_marks,
          is_skipped: payload.is_skipped,
          answered_at: new Date().toISOString(),
        },
        { onConflict: "attempt_id,question_id" }
      )
      .then(({ error }) => {
        if (error) {
          console.error("Background response save failed:", error.message);
        }
      });
  };

  const handleConfirmAnswer = () => {
    if (!currentQuestion || !currentAttempt || !draftInput) return;

    let isCorrect = false;
    if (currentQuestion.question_type === "click" && "x" in draftInput) {
      isCorrect = evaluateClick(
        draftInput,
        currentQuestion.target_geometry,
        Number(currentQuestion.tolerance || 28)
      );
    } else if (
      currentQuestion.question_type === "draw" &&
      "points" in draftInput
    ) {
      isCorrect = evaluateDraw(
        draftInput.points,
        currentQuestion.target_geometry,
        Number(currentQuestion.tolerance || 32)
      ).isCorrect;
    }

    const awardedMarks = isCorrect ? Number(currentQuestion.marks || 10) : 0;

    // Optimistic state update (zero lag)
    const nextAnswers: Record<string, LocalAnswerState> = {
      ...answers,
      [currentQuestion.id]: {
        userInput: draftInput,
        isCorrect,
        awardedMarks,
        isSkipped: false,
        isAnswered: true,
      },
    };
    setAnswers(nextAnswers);

    // Non-blocking background save
    saveResponseInBackground(currentAttempt.id, currentQuestion.id, {
      user_input: draftInput,
      is_correct: isCorrect,
      awarded_marks: awardedMarks,
      is_skipped: false,
    });

    // Advance automatically to next question if available
    if (currentIndex < questions.length - 1) {
      goToQuestion(currentIndex + 1);
    }
  };

  const handleSkipNext = () => {
    if (!currentQuestion || !currentAttempt) return;

    const existing = answers[currentQuestion.id];
    if (!existing?.isAnswered) {
      const nextAnswers: Record<string, LocalAnswerState> = {
        ...answers,
        [currentQuestion.id]: {
          userInput: null,
          isCorrect: false,
          awardedMarks: 0,
          isSkipped: true,
          isAnswered: false,
        },
      };
      setAnswers(nextAnswers);

      saveResponseInBackground(currentAttempt.id, currentQuestion.id, {
        user_input: null,
        is_correct: false,
        awarded_marks: 0,
        is_skipped: true,
      });
    }

    if (currentIndex < questions.length - 1) {
      goToQuestion(currentIndex + 1);
    }
  };

  const handleClearInput = () => {
    setDraftInput(null);
  };

  const handleRequestSubmit = () => {
    const unanswered = questions.filter((q) => !answers[q.id]?.isAnswered).length;
    if (unanswered > 0) {
      setUnansweredCount(unanswered);
      setShowSubmitWarning(true);
    } else {
      finalizeQuizSubmission();
    }
  };

  const finalizeQuizSubmission = useCallback(async () => {
    if (!currentAttempt || !selectedTeam || isSubmitting) return;
    setIsSubmitting(true);
    setShowSubmitWarning(false);

    try {
      const totalScore = questions.reduce((sum, q) => {
        return sum + (answers[q.id]?.awardedMarks ?? 0);
      }, 0);

      // Ensure any untouched questions are recorded as skipped
      const untouchedRows = questions
        .filter((q) => !answers[q.id])
        .map((q) => ({
          attempt_id: currentAttempt.id,
          question_id: q.id,
          user_input: null,
          is_correct: false,
          awarded_marks: 0,
          is_skipped: true,
          answered_at: new Date().toISOString(),
        }));

      if (untouchedRows.length > 0) {
        await supabase
          .from("responses")
          .upsert(untouchedRows, { onConflict: "attempt_id,question_id" });
      }

      const { error: updateErr } = await supabase
        .from("team_attempts")
        .update({
          status: "completed",
          total_score: totalScore,
          completed_at: new Date().toISOString(),
        })
        .eq("id", currentAttempt.id);

      if (updateErr) throw updateErr;

      const completedTeamName = selectedTeam.name;
      setSubmissionSuccess({ teamName: completedTeamName });

      setTimeout(async () => {
        setSubmissionSuccess(null);
        setSelectedTeam(null);
        setCurrentAttempt(null);
        setQuestions([]);
        setAnswers({});
        setDraftInput(null);
        hasAutoSubmittedRef.current = false;
        await loadLobbyData();
      }, 2400);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message: unknown }).message)
            : "Failed to submit quiz.";
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  }, [
    answers,
    currentAttempt,
    isSubmitting,
    loadLobbyData,
    questions,
    selectedTeam,
    supabase,
  ]);

  // 30-Minute Countdown Timer anchored to currentAttempt.started_at
  useEffect(() => {
    if (!selectedTeam || !currentAttempt || submissionSuccess) return;
    hasAutoSubmittedRef.current = false;

    const computeRemaining = () => {
      const startMs = new Date(currentAttempt.started_at).getTime();
      const elapsedSec = Number.isNaN(startMs)
        ? 0
        : Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      return Math.max(0, QUIZ_DURATION_SECONDS - elapsedSec);
    };

    const initial = computeRemaining();
    setRemainingSeconds(initial);

    if (initial <= 0 && !hasAutoSubmittedRef.current) {
      hasAutoSubmittedRef.current = true;
      finalizeQuizSubmission();
      return;
    }

    const interval = setInterval(() => {
      const next = computeRemaining();
      setRemainingSeconds(next);
      if (next <= 0 && !hasAutoSubmittedRef.current) {
        hasAutoSubmittedRef.current = true;
        clearInterval(interval);
        finalizeQuizSubmission();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [currentAttempt, finalizeQuizSubmission, selectedTeam, submissionSuccess]);

  // ---------------------------------------------------------------------------
  // 1. SUBMISSION SUCCESS SCREEN
  // ---------------------------------------------------------------------------
  if (submissionSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-slate-50 p-6">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-lg w-full bg-white rounded-3xl shadow-xl border border-emerald-200 p-10 text-center"
        >
          <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-12 h-12" />
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">
            Submission Successful!
          </h1>
          <p className="text-lg text-slate-600">
            <span className="font-bold text-emerald-700">
              {submissionSuccess.teamName}
            </span>{" "}
            has completed the map quiz. Returning to team selector...
          </p>
        </motion.div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. TEAM SELECTOR LOBBY SCREEN
  // ---------------------------------------------------------------------------
  if (!selectedTeam || !currentAttempt) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex flex-col">
        {/* Top Bar */}
        <header className="w-full border-b border-slate-200 bg-white/90 backdrop-blur px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <MapPin className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                Interactive India Map Quiz
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                Live Campus Competition
              </p>
            </div>
          </div>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 max-w-5xl w-full mx-auto">
          {loading ? (
            <div className="text-center py-20">
              <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-slate-600 font-medium text-lg">
                Loading active session & teams...
              </p>
            </div>
          ) : errorMsg ? (
            <div className="max-w-lg w-full bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center">
              <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto mb-3" />
              <h2 className="text-lg font-bold text-rose-900 mb-1">
                Connection Error
              </h2>
              <p className="text-sm text-rose-700 mb-4">{errorMsg}</p>
              <button
                onClick={loadLobbyData}
                className="px-5 py-2.5 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-700 transition"
              >
                Retry
              </button>
            </div>
          ) : !activeSession ? (
            <div className="max-w-lg w-full bg-amber-50 border border-amber-200 rounded-2xl p-8 text-center">
              <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto mb-3" />
              <h2 className="text-xl font-bold text-amber-900 mb-2">
                No Active Session
              </h2>
              <p className="text-amber-800 mb-5">
                Please ask the organizer to activate a session in the Admin
                Dashboard.
              </p>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 transition"
              >
                Go to Admin Dashboard
              </Link>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full"
            >
              <div className="text-center mb-8">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 text-indigo-700 text-sm font-bold mb-3">
                  <Users className="w-4 h-4" />
                  Select Your Team to Begin
                </div>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                  {activeSession.name} — Team Check-In
                </h2>
                <p className="text-slate-500 mt-2 text-base sm:text-lg">
                  Tap an available team card below or use the quick selector.
                </p>
              </div>

              {/* Quick Dropdown Selector for Supervisor */}
              <div className="max-w-md mx-auto mb-8">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Quick Team Dropdown
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const t = teams.find((item) => item.id === e.target.value);
                    if (t) startTeamQuiz(t);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                >
                  <option value="" disabled>
                    -- Choose an available team --
                  </option>
                  {teams.map((t) => {
                    const done = attemptByTeamId[t.id]?.status === "completed";
                    return (
                      <option key={t.id} value={t.id} disabled={done}>
                        {t.name} (Set {t.assigned_set}){" "}
                        {done ? "— ✓ Completed" : ""}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Large Touch-Friendly Team Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {teams.map((team) => {
                  const attempt = attemptByTeamId[team.id];
                  const isCompleted = attempt?.status === "completed";
                  const isInProgress = attempt?.status === "in_progress";

                  return (
                    <button
                      key={team.id}
                      type="button"
                      disabled={isCompleted}
                      onClick={() => startTeamQuiz(team)}
                      className={`group relative text-left rounded-3xl p-7 border-2 transition-all duration-150 ${
                        isCompleted
                          ? "bg-emerald-50/70 border-emerald-200 cursor-not-allowed opacity-85"
                          : "bg-white border-slate-200 hover:border-indigo-500 hover:shadow-xl active:scale-[0.99] cursor-pointer shadow-sm"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-600 mb-3">
                            Question Set {team.assigned_set}
                          </span>
                          <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                            {team.name}
                          </h3>
                        </div>

                        {isCompleted ? (
                          <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-sm">
                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                            Completed
                          </div>
                        ) : isInProgress ? (
                          <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-100 text-amber-800 font-bold text-sm">
                            <Sparkles className="w-4 h-4" />
                            Resume
                          </div>
                        ) : (
                          <div className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-sm group-hover:bg-indigo-700 transition">
                            Start Quiz →
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </main>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. ACTIVE QUIZ SCREEN (PROJECTOR & TOUCH OPTIMIZED)
  // ---------------------------------------------------------------------------
  const isDrawMode = currentQuestion?.question_type === "draw";
  const currentSaved = currentQuestion ? answers[currentQuestion.id] : undefined;
  const answeredTotal = questions.filter((q) => answers[q.id]?.isAnswered).length;

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden">
      {/* Top Bar */}
      <header className="shrink-0 bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-extrabold text-sm sm:text-base">
            {selectedTeam.name}
          </div>
          <span className="hidden sm:inline-flex px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
            {activeSession?.name}
          </span>
          <span className="px-3 py-1 rounded-full bg-slate-900 text-white text-xs sm:text-sm font-bold">
            {currentIndex + 1} / {questions.length}
          </span>
        </div>

        {/* Progress Pill Bar */}
        <div className="flex items-center gap-1 overflow-x-auto py-1 max-w-full">
          {questions.map((q, idx) => {
            const st = answers[q.id];
            const isCurrent = idx === currentIndex;
            let pillClass = "bg-slate-200 text-slate-700 hover:bg-slate-300";
            if (isCurrent) {
              pillClass = "bg-indigo-600 text-white ring-2 ring-indigo-300";
            } else if (st?.isAnswered) {
              pillClass = "bg-emerald-500 text-white";
            } else if (st?.isSkipped) {
              pillClass = "bg-amber-400 text-amber-950";
            }
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => goToQuestion(idx)}
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-xs font-bold transition shrink-0 ${pillClass}`}
                title={`Question ${idx + 1}: ${q.title}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border font-extrabold text-sm sm:text-base tabular-nums ${
              remainingSeconds <= TIMER_WARNING_SECONDS
                ? `bg-rose-50 border-rose-300 text-rose-700 ${
                    remainingSeconds <= 60 ? "animate-pulse" : ""
                  }`
                : "bg-slate-100 border-slate-200 text-slate-800"
            }`}
            title="Remaining Time (30:00 total)"
          >
            <Clock className="w-4 h-4" />
            {formatTimer(remainingSeconds)}
          </div>
          <span className="hidden md:inline text-xs sm:text-sm font-bold text-slate-600">
            Answered: {answeredTotal}/{questions.length}
          </span>
          <button
            type="button"
            onClick={handleRequestSubmit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Submit Quiz
          </button>
        </div>
      </header>

      {/* Main Map + Question Banner */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 p-3 sm:p-4 max-w-[1600px] w-full mx-auto">
        {/* Left/Top Question Card + Controls */}
        <div className="lg:w-[370px] shrink-0 flex flex-col justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                  isDrawMode
                    ? "bg-amber-100 text-amber-900 border border-amber-200"
                    : "bg-indigo-100 text-indigo-900 border border-indigo-200"
                }`}
              >
                {isDrawMode ? (
                  <>
                    <Pencil className="w-3.5 h-3.5" /> DRAW MODE
                  </>
                ) : (
                  <>
                    <Crosshair className="w-3.5 h-3.5" /> CLICK MODE
                  </>
                )}
              </span>

              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-extrabold">
                {currentQuestion?.marks ?? 10} Marks
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentQuestion?.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
              >
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  {isDrawMode ? "DRAW THIS PLACE:" : "CLICK THIS PLACE:"}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight mb-3">
                  {currentQuestion?.title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isDrawMode
                    ? "Use your finger, stylus, or mouse to draw a closed loop around or over the feature. Release to auto-close."
                    : "Tap or click anywhere inside the target city, state, sea, or region on the map."}
                </p>
              </motion.div>
            </AnimatePresence>

            {currentSaved?.isAnswered && (
              <div className="mt-4 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Answer saved! You can update or move to the next question.
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={!draftInput}
              onClick={handleConfirmAnswer}
              className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-base shadow-sm transition cursor-pointer"
            >
              Confirm Answer
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleClearInput}
                disabled={!draftInput}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 font-bold text-sm transition cursor-pointer"
              >
                <Eraser className="w-4 h-4" />
                {isDrawMode ? "Clear Drawing" : "Clear Pin"}
              </button>

              <button
                type="button"
                onClick={handleSkipNext}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-sm transition cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
                Skip / Next
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => goToQuestion(currentIndex - 1)}
                className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 font-bold text-sm transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>

              <button
                type="button"
                disabled={currentIndex === questions.length - 1}
                onClick={() => goToQuestion(currentIndex + 1)}
                className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 font-bold text-sm transition cursor-pointer"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Large Interactive India Map */}
        <div className="flex-1 min-h-0">
          {currentQuestion && (
            <InteractiveIndiaMap
              mode={currentQuestion.question_type}
              value={draftInput}
              onChange={setDraftInput}
            />
          )}
        </div>
      </main>

      {/* Submit Warning Modal */}
      {showSubmitWarning && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl max-w-md w-full p-7 shadow-2xl border border-slate-200"
          >
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900 mb-2">
              Unanswered Questions
            </h3>
            <p className="text-slate-600 text-base mb-6">
              You have{" "}
              <span className="font-extrabold text-amber-700">
                {unansweredCount} unanswered question(s)
              </span>
              . Are you sure you want to submit?
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setShowSubmitWarning(false)}
                className="flex-1 py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold transition cursor-pointer"
              >
                Go Back & Answer
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={finalizeQuizSubmission}
                className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition cursor-pointer"
              >
                {isSubmitting ? "Submitting..." : "Submit Anyway"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
