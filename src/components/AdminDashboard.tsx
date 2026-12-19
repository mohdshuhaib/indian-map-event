"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Crosshair,
  FileDown,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Trophy,
  Users,
  AlertTriangle,
  Eye,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatTimeTaken } from "@/lib/time";
import {
  exportSessionResultsPdf,
  type TeamResultRow,
} from "@/lib/pdfExport";
import type {
  Question,
  QuestionType,
  QuizResponse,
  Session,
  TargetGeometry,
  Team,
  TeamAttempt,
} from "@/types/quiz";
import { HotspotCalibratorModal } from "./HotspotCalibratorModal";
import { TeamResultReviewModal } from "./TeamResultReviewModal";

type AdminTab = "questions" | "teams" | "sessions" | "results";

export function AdminDashboard() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<AdminTab>("questions");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Core Data
  const [questions, setQuestions] = useState<Question[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [attempts, setAttempts] = useState<TeamAttempt[]>([]);
  const [responses, setResponses] = useState<QuizResponse[]>([]);

  // Questions Manager State
  const [selectedSet, setSelectedSet] = useState<1 | 2>(1);
  const [newQTitle, setNewQTitle] = useState("");
  const [newQType, setNewQType] = useState<QuestionType>("click");
  const [newQMarks, setNewQMarks] = useState(10);
  const [calibratingQuestion, setCalibratingQuestion] =
    useState<Question | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null
  );
  const [editQTitle, setEditQTitle] = useState("");
  const [editQType, setEditQType] = useState<QuestionType>("click");
  const [editQMarks, setEditQMarks] = useState(10);

  // Teams State
  const [teamDrafts, setTeamDrafts] = useState<
    Record<string, { name: string; assigned_set: 1 | 2 }>
  >({});

  // Sessions State
  const [newSessionName, setNewSessionName] = useState("");
  const [sessionToDelete, setSessionToDelete] = useState<Session | null>(null);

  // Results State
  const [selectedResultSessionId, setSelectedResultSessionId] =
    useState<string>("");
  const [reviewingTeamId, setReviewingTeamId] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [qRes, tRes, sRes, aRes, rRes] = await Promise.all([
        supabase
          .from("questions")
          .select("*")
          .order("created_at", { ascending: true }),
        supabase.from("teams").select("*").order("created_at", { ascending: true }),
        supabase
          .from("sessions")
          .select("*")
          .order("created_at", { ascending: true }),
        supabase.from("team_attempts").select("*"),
        supabase.from("responses").select("*"),
      ]);

      const firstError =
        qRes.error || tRes.error || sRes.error || aRes.error || rRes.error;
      if (firstError) {
        throw firstError;
      }

      const loadedQuestions = (qRes.data ?? []) as Question[];
      const loadedTeams = (tRes.data ?? []) as Team[];
      const loadedSessions = (sRes.data ?? []) as Session[];

      setQuestions(loadedQuestions);
      setTeams(loadedTeams);
      setSessions(loadedSessions);
      setAttempts((aRes.data ?? []) as TeamAttempt[]);
      setResponses((rRes.data ?? []) as QuizResponse[]);

      const drafts: Record<string, { name: string; assigned_set: 1 | 2 }> = {};
      for (const t of loadedTeams) {
        drafts[t.id] = { name: t.name, assigned_set: t.assigned_set };
      }
      setTeamDrafts(drafts);

      setSelectedResultSessionId((prev) => {
        if (prev && loadedSessions.some((s) => s.id === prev)) return prev;
        const active = loadedSessions.find((s) => s.is_active);
        return active?.id ?? loadedSessions[0]?.id ?? "";
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message: unknown }).message)
            : "Failed to load admin data from Supabase.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/admin/login");
    router.refresh();
  };

  // ---------------------------------------------------------------------------
  // QUESTIONS HANDLERS
  // ---------------------------------------------------------------------------
  const filteredQuestions = useMemo(
    () => questions.filter((q) => q.set_number === selectedSet),
    [questions, selectedSet]
  );

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQTitle.trim()) return;

    const defaultGeometry: TargetGeometry =
      newQType === "click"
        ? { type: "circle", cx: 400, cy: 500, r: 28 }
        : {
            type: "polyline",
            points: [
              { x: 350, y: 450 },
              { x: 450, y: 550 },
            ],
          };

    const { data, error } = await supabase
      .from("questions")
      .insert({
        set_number: selectedSet,
        title: newQTitle.trim(),
        question_type: newQType,
        marks: newQMarks,
        tolerance: newQType === "click" ? 28 : 32,
        target_geometry: defaultGeometry,
      })
      .select("*")
      .single();

    if (!error && data) {
      setQuestions((prev) => [...prev, data as Question]);
      setNewQTitle("");
      notify("Question added! Use Calibrate Hotspot to set its exact position.");
    }
  };

  const startEditQuestion = (q: Question) => {
    setEditingQuestionId(q.id);
    setEditQTitle(q.title);
    setEditQType(q.question_type);
    setEditQMarks(Number(q.marks));
  };

  const handleSaveQuestionEdit = async (id: string) => {
    const { error } = await supabase
      .from("questions")
      .update({
        title: editQTitle.trim(),
        question_type: editQType,
        marks: editQMarks,
      })
      .eq("id", id);

    if (!error) {
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === id
            ? {
                ...q,
                title: editQTitle.trim(),
                question_type: editQType,
                marks: editQMarks,
              }
            : q
        )
      );
      setEditingQuestionId(null);
      notify("Question updated.");
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    const { error } = await supabase.from("questions").delete().eq("id", id);
    if (!error) {
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      notify("Question deleted.");
    }
  };

  const handleSaveHotspot = async (
    questionId: string,
    geometry: TargetGeometry,
    tolerance: number
  ) => {
    const { error } = await supabase
      .from("questions")
      .update({ target_geometry: geometry, tolerance })
      .eq("id", questionId);

    if (!error) {
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId
            ? { ...q, target_geometry: geometry, tolerance }
            : q
        )
      );
      notify("Hotspot geometry calibrated & saved.");
    }
  };

  // ---------------------------------------------------------------------------
  // TEAMS HANDLERS
  // ---------------------------------------------------------------------------
  const handleSaveTeam = async (teamId: string) => {
    const draft = teamDrafts[teamId];
    if (!draft || !draft.name.trim()) return;

    const { error } = await supabase
      .from("teams")
      .update({
        name: draft.name.trim(),
        assigned_set: draft.assigned_set,
      })
      .eq("id", teamId);

    if (!error) {
      setTeams((prev) =>
        prev.map((t) =>
          t.id === teamId
            ? { ...t, name: draft.name.trim(), assigned_set: draft.assigned_set }
            : t
        )
      );
      notify("Team updated.");
    }
  };

  // ---------------------------------------------------------------------------
  // SESSIONS HANDLERS
  // ---------------------------------------------------------------------------
  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSessionName.trim()) return;

    const { data, error } = await supabase
      .from("sessions")
      .insert({ name: newSessionName.trim(), is_active: false })
      .select("*")
      .single();

    if (!error && data) {
      setSessions((prev) => [...prev, data as Session]);
      setNewSessionName("");
      notify("Session created.");
    }
  };

  const handleActivateSession = async (sessionId: string) => {
    await supabase.from("sessions").update({ is_active: false }).neq("id", sessionId);
    const { error } = await supabase
      .from("sessions")
      .update({ is_active: true })
      .eq("id", sessionId);

    if (!error) {
      setSessions((prev) =>
        prev.map((s) => ({ ...s, is_active: s.id === sessionId }))
      );
      notify("Active session switched for live event.");
    }
  };

  const handleDeleteSession = async () => {
    if (!sessionToDelete) return;
    const { error } = await supabase
      .from("sessions")
      .delete()
      .eq("id", sessionToDelete.id);

    if (!error) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionToDelete.id));
      setAttempts((prev) =>
        prev.filter((a) => a.session_id !== sessionToDelete.id)
      );
      setSessionToDelete(null);
      notify("Session and all its attempts deleted.");
    }
  };

  // ---------------------------------------------------------------------------
  // RESULTS HANDLERS
  // ---------------------------------------------------------------------------
  const selectedSessionObj = sessions.find(
    (s) => s.id === selectedResultSessionId
  );

  const questionsBySet = useMemo(() => {
    return {
      1: questions.filter((q) => q.set_number === 1),
      2: questions.filter((q) => q.set_number === 2),
    };
  }, [questions]);

  const resultRows: TeamResultRow[] = useMemo(() => {
    if (!selectedResultSessionId) return [];
    return teams.map((team) => {
      const attempt =
        attempts.find(
          (a) =>
            a.session_id === selectedResultSessionId && a.team_id === team.id
        ) ?? null;

      const teamResponses = attempt
        ? responses.filter((r) => r.attempt_id === attempt.id)
        : [];

      const totalQuestions = questionsBySet[team.assigned_set]?.length ?? 0;
      const attemptedCount = teamResponses.filter((r) => !r.is_skipped).length;
      const correctCount = teamResponses.filter((r) => r.is_correct).length;
      const skippedCount = teamResponses.filter((r) => r.is_skipped).length;

      return {
        team,
        attempt,
        attemptedCount,
        correctCount,
        skippedCount,
        totalQuestions,
        responses: teamResponses,
      };
    });
  }, [selectedResultSessionId, teams, attempts, responses, questionsBySet]);

  const handleDeleteAttempt = async (attemptId: string) => {
    const { error } = await supabase
      .from("team_attempts")
      .delete()
      .eq("id", attemptId);
    if (!error) {
      setAttempts((prev) => prev.filter((a) => a.id !== attemptId));
      setResponses((prev) => prev.filter((r) => r.attempt_id !== attemptId));
      notify("Team attempt cleared. Team can now re-attend.");
    }
  };

  const handleClearSessionResults = async () => {
    if (!selectedResultSessionId) return;
    const { error } = await supabase
      .from("team_attempts")
      .delete()
      .eq("session_id", selectedResultSessionId);

    if (!error) {
      const removedIds = new Set(
        attempts
          .filter((a) => a.session_id === selectedResultSessionId)
          .map((a) => a.id)
      );
      setAttempts((prev) =>
        prev.filter((a) => a.session_id !== selectedResultSessionId)
      );
      setResponses((prev) => prev.filter((r) => !removedIds.has(r.attempt_id)));
      notify("All results cleared for this session.");
    }
  };

  const handleUpdateGrade = async (
    attemptId: string,
    questionId: string,
    awardedMarks: number,
    isCorrect: boolean
  ) => {
    const existing = responses.find(
      (r) => r.attempt_id === attemptId && r.question_id === questionId
    );

    const { data: savedResp, error: respErr } = await supabase
      .from("responses")
      .upsert(
        {
          attempt_id: attemptId,
          question_id: questionId,
          user_input: existing?.user_input ?? null,
          is_correct: isCorrect,
          awarded_marks: awardedMarks,
          is_skipped: false,
          answered_at: existing?.answered_at ?? new Date().toISOString(),
        },
        { onConflict: "attempt_id,question_id" }
      )
      .select("*")
      .single();

    if (respErr || !savedResp) {
      notify(respErr?.message ?? "Failed to update grade.");
      return;
    }

    const updatedResponses = existing
      ? responses.map((r) =>
          r.attempt_id === attemptId && r.question_id === questionId
            ? (savedResp as QuizResponse)
            : r
        )
      : [...responses, savedResp as QuizResponse];

    setResponses(updatedResponses);

    const newTotal = updatedResponses
      .filter((r) => r.attempt_id === attemptId)
      .reduce((sum, r) => sum + Number(r.awarded_marks ?? 0), 0);

    const { error: attErr } = await supabase
      .from("team_attempts")
      .update({ total_score: newTotal })
      .eq("id", attemptId);

    if (!attErr) {
      setAttempts((prev) =>
        prev.map((a) =>
          a.id === attemptId ? { ...a, total_score: newTotal } : a
        )
      );
      notify(`Marks updated (${awardedMarks}). Team total: ${newTotal}`);
    }
  };

  const reviewingRow = reviewingTeamId
    ? resultRows.find((r) => r.team.id === reviewingTeamId) ?? null
    : null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Admin Dashboard
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Manage Questions, Teams, Sessions & Live Results
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm transition"
          >
            Live Event Page →
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-xl text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Tabs */}
      <div className="bg-white border-b border-slate-200 px-6">
        <nav className="flex gap-2 overflow-x-auto max-w-7xl mx-auto">
          {[
            { id: "questions", label: "Questions Manager", icon: BookOpen },
            { id: "teams", label: "Teams & Assignments", icon: Users },
            { id: "sessions", label: "Sessions Manager", icon: Calendar },
            { id: "results", label: "Live Results & PDF", icon: Trophy },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as AdminTab)}
                className={`inline-flex items-center gap-2 px-4 py-3.5 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  active
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Content */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
        {loading ? (
          <div className="py-20 text-center text-slate-500 font-semibold">
            Loading dashboard data...
          </div>
        ) : errorMsg ? (
          <div className="max-w-lg mx-auto my-12 bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center">
            <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-rose-900 mb-1">
              Admin Data Error
            </h2>
            <p className="text-sm text-rose-700 mb-4">{errorMsg}</p>
            <button
              type="button"
              onClick={fetchAllData}
              className="px-5 py-2.5 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-700 transition cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* TAB 1: QUESTIONS MANAGER */}
            {activeTab === "questions" && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
                    {[1, 2].map((setNum) => (
                      <button
                        key={setNum}
                        type="button"
                        onClick={() => setSelectedSet(setNum as 1 | 2)}
                        className={`px-5 py-2 rounded-lg text-sm font-bold transition cursor-pointer ${
                          selectedSet === setNum
                            ? "bg-indigo-600 text-white"
                            : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        Question Set {setNum} (
                        {questions.filter((q) => q.set_number === setNum).length})
                      </button>
                    ))}
                  </div>
                </div>

                {/* Add Question Form */}
                <form
                  onSubmit={handleAddQuestion}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-end gap-4 shadow-sm"
                >
                  <div className="flex-1 min-w-[220px]">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Place / Feature Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newQTitle}
                      onChange={(e) => setNewQTitle(e.target.value)}
                      placeholder="e.g., Western Ghats or Chennai"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div className="w-36">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Type
                    </label>
                    <select
                      value={newQType}
                      onChange={(e) =>
                        setNewQType(e.target.value as QuestionType)
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold bg-white"
                    >
                      <option value="click">Click</option>
                      <option value="draw">Draw</option>
                    </select>
                  </div>
                  <div className="w-28">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Marks
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={newQMarks}
                      onChange={(e) => setNewQMarks(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add to Set {selectedSet}
                  </button>
                </form>

                {/* Questions Table */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                        <th className="px-5 py-3.5">#</th>
                        <th className="px-5 py-3.5">Question (Place Name)</th>
                        <th className="px-5 py-3.5">Type</th>
                        <th className="px-5 py-3.5">Marks</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredQuestions.map((q, idx) => {
                        const isEditing = editingQuestionId === q.id;
                        return (
                          <tr key={q.id} className="hover:bg-slate-50/60">
                            <td className="px-5 py-3.5 font-bold text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="px-5 py-3.5 font-bold text-slate-900">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editQTitle}
                                  onChange={(e) => setEditQTitle(e.target.value)}
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                                />
                              ) : (
                                q.title
                              )}
                            </td>
                            <td className="px-5 py-3.5">
                              {isEditing ? (
                                <select
                                  value={editQType}
                                  onChange={(e) =>
                                    setEditQType(e.target.value as QuestionType)
                                  }
                                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold"
                                >
                                  <option value="click">Click</option>
                                  <option value="draw">Draw</option>
                                </select>
                              ) : (
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                                    q.question_type === "draw"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-indigo-100 text-indigo-800"
                                  }`}
                                >
                                  {q.question_type === "draw" ? (
                                    <Pencil className="w-3 h-3" />
                                  ) : (
                                    <Crosshair className="w-3 h-3" />
                                  )}
                                  {q.question_type}
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 font-bold text-slate-700">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={editQMarks}
                                  onChange={(e) =>
                                    setEditQMarks(Number(e.target.value))
                                  }
                                  className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                                />
                              ) : (
                                q.marks
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setCalibratingQuestion(q)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs transition cursor-pointer"
                              >
                                <Crosshair className="w-3.5 h-3.5" />
                                Calibrate Hotspot
                              </button>

                              {isEditing ? (
                                <button
                                  type="button"
                                  onClick={() => handleSaveQuestionEdit(q.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold text-xs transition cursor-pointer"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  Save
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => startEditQuestion(q)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs transition cursor-pointer"
                                >
                                  Edit
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleDeleteQuestion(q.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 font-bold text-xs transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 2: TEAMS & ASSIGNMENTS */}
            {activeTab === "teams" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {teams.map((team) => {
                  const draft = teamDrafts[team.id] ?? {
                    name: team.name,
                    assigned_set: team.assigned_set,
                  };
                  return (
                    <div
                      key={team.id}
                      className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
                    >
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Team Name
                        </label>
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            setTeamDrafts((prev) => ({
                              ...prev,
                              [team.id]: { ...draft, name: e.target.value },
                            }))
                          }
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-bold text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Assigned Question Set
                        </label>
                        <select
                          value={draft.assigned_set}
                          onChange={(e) =>
                            setTeamDrafts((prev) => ({
                              ...prev,
                              [team.id]: {
                                ...draft,
                                assigned_set: Number(e.target.value) as 1 | 2,
                              },
                            }))
                          }
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold bg-white"
                        >
                          <option value={1}>Set 1</option>
                          <option value={2}>Set 2</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSaveTeam(team.id)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        Save Team
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 3: SESSIONS MANAGER */}
            {activeTab === "sessions" && (
              <div className="space-y-6">
                <form
                  onSubmit={handleCreateSession}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-end gap-4 shadow-sm"
                >
                  <div className="flex-1 min-w-[240px]">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      New Session Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newSessionName}
                      onChange={(e) => setNewSessionName(e.target.value)}
                      placeholder="e.g., Session 2 — Finals"
                      className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Create Session
                  </button>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className={`rounded-2xl border p-5 flex items-center justify-between gap-4 shadow-sm ${
                        s.is_active
                          ? "bg-emerald-50/70 border-emerald-300"
                          : "bg-white border-slate-200"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="text-lg font-extrabold text-slate-900">
                            {s.name}
                          </h3>
                          {s.is_active && (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-bold">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          Created {new Date(s.created_at).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {!s.is_active && (
                          <button
                            type="button"
                            onClick={() => handleActivateSession(s.id)}
                            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
                          >
                            Set Active
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSessionToDelete(s)}
                          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="Delete Session"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: LIVE RESULTS & EXPORT PDF */}
            {activeTab === "results" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Session:
                    </label>
                    <select
                      value={selectedResultSessionId}
                      onChange={(e) =>
                        setSelectedResultSessionId(e.target.value)
                      }
                      className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-bold bg-white"
                    >
                      {sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.is_active ? "(Active)" : ""}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={fetchAllData}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Refresh
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleClearSessionResults}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear Session Data
                    </button>

                    <button
                      type="button"
                      disabled={!selectedSessionObj}
                      onClick={() => {
                        if (selectedSessionObj) {
                          exportSessionResultsPdf(
                            selectedSessionObj,
                            resultRows,
                            questionsBySet
                          );
                        }
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition cursor-pointer"
                    >
                      <FileDown className="w-4 h-4" />
                      Export PDF Report
                    </button>
                  </div>
                </div>

                {/* Results Table */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                        <th className="px-5 py-3.5">Team Name</th>
                        <th className="px-5 py-3.5">Set</th>
                        <th className="px-5 py-3.5">Attempted</th>
                        <th className="px-5 py-3.5">Correct</th>
                        <th className="px-5 py-3.5">Skipped</th>
                        <th className="px-5 py-3.5">Total Score</th>
                        <th className="px-5 py-3.5">Time Taken</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {[...resultRows]
                        .sort(
                          (a, b) =>
                            (b.attempt?.total_score ?? 0) -
                            (a.attempt?.total_score ?? 0)
                        )
                        .map((row) => (
                          <tr key={row.team.id} className="hover:bg-slate-50/60">
                            <td className="px-5 py-4 font-extrabold text-slate-900">
                              {row.team.name}
                            </td>
                            <td className="px-5 py-4 font-semibold text-slate-600">
                              Set {row.team.assigned_set}
                            </td>
                            <td className="px-5 py-4 font-semibold text-slate-700">
                              {row.attemptedCount} / {row.totalQuestions}
                            </td>
                            <td className="px-5 py-4 font-bold text-emerald-700">
                              {row.correctCount}
                            </td>
                            <td className="px-5 py-4 font-bold text-amber-700">
                              {row.skippedCount}
                            </td>
                            <td className="px-5 py-4 font-extrabold text-indigo-700 text-base">
                              {row.attempt?.total_score ?? 0}
                            </td>
                            <td className="px-5 py-4 font-semibold text-slate-600 whitespace-nowrap">
                              {formatTimeTaken(
                                row.attempt?.started_at,
                                row.attempt?.completed_at
                              )}
                            </td>
                            <td className="px-5 py-4">
                              {row.attempt?.status === "completed" ? (
                                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                                  Completed
                                </span>
                              ) : row.attempt?.status === "in_progress" ? (
                                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                                  In Progress
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-bold">
                                  Not Started
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                              {row.attempt && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReviewingTeamId(row.team.id)
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    Review & Grade
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteAttempt(row.attempt!.id)
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 font-bold text-xs transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Reset Attempt
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Hotspot Calibration Modal */}
      {calibratingQuestion && (
        <HotspotCalibratorModal
          question={calibratingQuestion}
          onClose={() => setCalibratingQuestion(null)}
          onSave={handleSaveHotspot}
        />
      )}

      {/* Team Visual Map Review & Manual Grading Modal */}
      {reviewingRow && reviewingRow.attempt && (
        <TeamResultReviewModal
          team={reviewingRow.team}
          attempt={reviewingRow.attempt}
          questions={questionsBySet[reviewingRow.team.assigned_set] ?? []}
          responses={reviewingRow.responses}
          onClose={() => setReviewingTeamId(null)}
          onUpdateGrade={handleUpdateGrade}
        />
      )}

      {/* Delete Session Confirmation Modal */}
      {sessionToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-7 shadow-2xl border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-extrabold text-slate-900 mb-2">
              Delete {sessionToDelete.name}?
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              This will permanently delete the session and all team attempts and
              responses recorded in it.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSessionToDelete(null)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 font-bold text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteSession}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm cursor-pointer"
              >
                Delete Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
