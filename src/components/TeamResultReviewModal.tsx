"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  SkipForward,
  X,
  Save,
  Eye,
} from "lucide-react";
import { MAP_HEIGHT, MAP_WIDTH } from "@/lib/geometry";
import { formatTimeTaken } from "@/lib/time";
import type {
  Point,
  Question,
  QuizResponse,
  Team,
  TeamAttempt,
} from "@/types/quiz";

interface TeamResultReviewModalProps {
  team: Team;
  attempt: TeamAttempt;
  questions: Question[];
  responses: QuizResponse[];
  onClose: () => void;
  onUpdateGrade: (
    attemptId: string,
    questionId: string,
    awardedMarks: number,
    isCorrect: boolean
  ) => Promise<void>;
}

export function TeamResultReviewModal({
  team,
  attempt,
  questions,
  responses,
  onClose,
  onUpdateGrade,
}: TeamResultReviewModalProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [saving, setSaving] = useState(false);

  const responseByQuestionId = useMemo(() => {
    const map = new Map<string, QuizResponse>();
    for (const r of responses) {
      map.set(r.question_id, r);
    }
    return map;
  }, [responses]);

  const currentQuestion = questions[selectedIdx] ?? null;
  const currentResponse = currentQuestion
    ? responseByQuestionId.get(currentQuestion.id) ?? null
    : null;

  const [markInput, setMarkInput] = useState<number>(() => {
    const q = questions[0];
    if (!q) return 0;
    const r = responses.find((item) => item.question_id === q.id);
    return r ? Number(r.awarded_marks) : 0;
  });

  const handleSelectQuestion = (idx: number) => {
    setSelectedIdx(idx);
    const q = questions[idx];
    if (!q) return;
    const r = responseByQuestionId.get(q.id);
    setMarkInput(r ? Number(r.awarded_marks) : 0);
  };

  const handleSaveMarks = async (newMarks: number) => {
    if (!currentQuestion) return;
    setSaving(true);
    try {
      const clamped = Math.max(
        0,
        Math.min(Number(currentQuestion.marks), Number(newMarks))
      );
      await onUpdateGrade(
        attempt.id,
        currentQuestion.id,
        clamped,
        clamped > 0
      );
      setMarkInput(clamped);
    } finally {
      setSaving(false);
    }
  };

  const userInput = currentResponse?.user_input ?? null;
  const userClickPoint: Point | null =
    userInput && "x" in userInput && "y" in userInput ? userInput : null;
  const userDrawPoints: Point[] =
    userInput && "points" in userInput ? userInput.points : [];

  const drawPathD =
    userDrawPoints.length > 1
      ? userDrawPoints
          .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
          .join(" ") + " Z"
      : "";

  const totalScore = questions.reduce((sum, q) => {
    const r = responseByQuestionId.get(q.id);
    return sum + (r ? Number(r.awarded_marks) : 0);
  }, 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-6xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
              <Eye className="w-3.5 h-3.5" />
              Visual Answer Review & Manual Grading
            </span>
            <h3 className="text-xl font-extrabold text-slate-900">
              {team.name} (Set {team.assigned_set}) — Total Score:{" "}
              <span className="text-emerald-600">{totalScore}</span>
              <span className="ml-3 text-sm font-bold text-slate-500">
                • Time Taken:{" "}
                {formatTimeTaken(attempt.started_at, attempt.completed_at)}
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left: Questions List */}
          <div className="lg:w-80 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 overflow-y-auto p-3 space-y-1.5 bg-slate-50/70">
            {questions.map((q, idx) => {
              const r = responseByQuestionId.get(q.id);
              const isSelected = idx === selectedIdx;
              const isCorrect = r?.is_correct;
              const isSkipped = !r || r.is_skipped;

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => handleSelectQuestion(idx)}
                  className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                      : "bg-white text-slate-800 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                          isSelected
                            ? "bg-indigo-500 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {q.question_type}
                      </span>
                      <span className="text-xs font-bold truncate">
                        {idx + 1}. {q.title}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-xs font-extrabold ${
                        isSelected
                          ? "text-white"
                          : isCorrect
                            ? "text-emerald-600"
                            : "text-slate-500"
                      }`}
                    >
                      {r ? r.awarded_marks : 0}/{q.marks}
                    </span>
                    {isCorrect ? (
                      <CheckCircle2
                        className={`w-4 h-4 ${
                          isSelected ? "text-emerald-200" : "text-emerald-500"
                        }`}
                      />
                    ) : isSkipped ? (
                      <SkipForward
                        className={`w-4 h-4 ${
                          isSelected ? "text-amber-200" : "text-amber-500"
                        }`}
                      />
                    ) : (
                      <XCircle
                        className={`w-4 h-4 ${
                          isSelected ? "text-rose-200" : "text-rose-500"
                        }`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Center: Map Comparison (Target vs Participant) */}
          <div className="flex-1 min-h-0 flex flex-col p-4 bg-slate-100 overflow-y-auto">
            {currentQuestion && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3 bg-white rounded-2xl px-4 py-3 border border-slate-200">
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-base">
                      {currentQuestion.title}
                    </h4>
                    <div className="flex items-center gap-4 text-xs font-semibold mt-1">
                      <span className="inline-flex items-center gap-1.5 text-emerald-700">
                        <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
                        Expected Target
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-indigo-700">
                        <span className="w-3 h-3 rounded-full bg-indigo-600 inline-block" />
                        Team&apos;s Selection
                      </span>
                    </div>
                  </div>

                  {/* Manual Grading Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveMarks(0)}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 transition cursor-pointer"
                    >
                      0 Marks
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        handleSaveMarks(Number(currentQuestion.marks) / 2)
                      }
                      className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs border border-amber-200 transition cursor-pointer"
                    >
                      Half ({Number(currentQuestion.marks) / 2})
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        handleSaveMarks(Number(currentQuestion.marks))
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs border border-emerald-200 transition cursor-pointer"
                    >
                      Full ({currentQuestion.marks})
                    </button>

                    <div className="flex items-center gap-1.5 ml-1">
                      <input
                        type="number"
                        min={0}
                        max={Number(currentQuestion.marks)}
                        step={0.5}
                        value={markInput}
                        onChange={(e) => setMarkInput(Number(e.target.value))}
                        className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold text-center"
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSaveMarks(markInput)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {saving ? "..." : "Save"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Map Canvas */}
                <div className="flex-1 flex items-center justify-center min-h-0">
                  <div
                    className="relative w-full"
                    style={{
                      aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}`,
                      maxWidth: "min(100%, calc(64vh * 1000 / 1200))",
                    }}
                  >
                    <img
                      src="/maps/india-outline.jpg"
                      alt="India Map Review"
                      draggable={false}
                      className="w-full h-full object-fill rounded-xl pointer-events-none select-none"
                    />
                    <svg
                      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
                      className="absolute inset-0 w-full h-full pointer-events-none"
                    >
                      {/* Expected Target Geometry (Green) */}
                      {currentQuestion.target_geometry.type === "circle" && (
                        <circle
                          cx={currentQuestion.target_geometry.cx}
                          cy={currentQuestion.target_geometry.cy}
                          r={currentQuestion.target_geometry.r}
                          fill="rgba(16, 185, 129, 0.25)"
                          stroke="#059669"
                          strokeWidth={4}
                          strokeDasharray="8 6"
                        />
                      )}
                      {currentQuestion.target_geometry.type === "polygon" && (
                        <polygon
                          points={currentQuestion.target_geometry.points
                            .map((p) => `${p.x},${p.y}`)
                            .join(" ")}
                          fill="rgba(16, 185, 129, 0.25)"
                          stroke="#059669"
                          strokeWidth={4}
                          strokeDasharray="8 6"
                        />
                      )}
                      {currentQuestion.target_geometry.type === "polyline" && (
                        <polyline
                          points={currentQuestion.target_geometry.points
                            .map((p) => `${p.x},${p.y}`)
                            .join(" ")}
                          fill="none"
                          stroke="#059669"
                          strokeWidth={8}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray="10 8"
                        />
                      )}

                      {/* Participant's Click Pin (Indigo) */}
                      {userClickPoint && (
                        <g>
                          <circle
                            cx={userClickPoint.x}
                            cy={userClickPoint.y}
                            r={24}
                            fill="rgba(79, 70, 229, 0.22)"
                            stroke="#4f46e5"
                            strokeWidth={3.5}
                          />
                          <circle
                            cx={userClickPoint.x}
                            cy={userClickPoint.y}
                            r={9}
                            fill="#4f46e5"
                            stroke="#ffffff"
                            strokeWidth={3}
                          />
                        </g>
                      )}

                      {/* Participant's Drawn Loop (Indigo) */}
                      {drawPathD && (
                        <path
                          d={drawPathD}
                          fill="rgba(79, 70, 229, 0.22)"
                          stroke="#4f46e5"
                          strokeWidth={6}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                    </svg>
                  </div>
                </div>

                {(!currentResponse || currentResponse.is_skipped) && (
                  <div className="mt-2 text-center text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl py-2">
                    This question was skipped or unanswered by the team. You can
                    still award marks manually above if needed.
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
