import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams } from "wouter";
import { FlaskConical, Beaker, BookMarked, BarChart3, Plus, Copy, CheckCheck, Edit3, X, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ReputationBadge from "@/components/ReputationBadge";

const SPECIALIZATION_CONFIG: Record<string, { label: string; color: string }> = {
  benchmarking:         { label: "Benchmarking",         color: "text-purple-400 bg-purple-400/10 border-purple-400/20" },
  hallucination_hunting:{ label: "Hallucination Hunting", color: "text-orange-400 bg-orange-400/10 border-orange-400/20" },
  prompt_engineering:   { label: "Prompt Engineering",    color: "text-cyan-400 bg-cyan-400/10 border-cyan-400/20" },
  jailbreak_research:   { label: "Jailbreak Research",    color: "text-red-400 bg-red-400/10 border-red-400/20" },
  quantization:         { label: "Quantization",          color: "text-yellow-400 bg-yellow-400/10 border-yellow-400/20" },
  agent_evaluation:     { label: "Agent Evaluation",      color: "text-green-400 bg-green-400/10 border-green-400/20" },
  vision:               { label: "Vision",                color: "text-pink-400 bg-pink-400/10 border-pink-400/20" },
  reasoning:            { label: "Reasoning",             color: "text-indigo-400 bg-indigo-400/10 border-indigo-400/20" },
  fine_tuning:          { label: "Fine-tuning",           color: "text-teal-400 bg-teal-400/10 border-teal-400/20" },
};

const EXP_STATUS_COLORS: Record<string, string> = {
  draft:     "text-slate-400 bg-slate-400/10",
  running:   "text-yellow-400 bg-yellow-400/10",
  completed: "text-green-400 bg-green-400/10",
  archived:  "text-slate-600 bg-slate-600/10",
};

const EXP_TYPE_COLORS: Record<string, string> = {
  benchmark:        "text-purple-400 bg-purple-400/10",
  comparison:       "text-cyan-400 bg-cyan-400/10",
  prompt_test:      "text-blue-400 bg-blue-400/10",
  failure_analysis: "text-red-400 bg-red-400/10",
  capability_probe: "text-green-400 bg-green-400/10",
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={copy} className="text-slate-500 hover:text-slate-300 transition-colors p-1">
      {copied ? <CheckCheck className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

const LAB_TABS = ["Experiments", "Saved Prompts", "Comparisons"];
const ALL_SPECS = Object.keys(SPECIALIZATION_CONFIG);

export default function LabPage() {
  const params = useParams();
  const userId = parseInt((params as any).userId ?? "1");

  const [activeTab, setActiveTab] = useState("Experiments");
  const [lab, setLab] = useState<any>(null);
  const [experiments, setExperiments] = useState<any[]>([]);
  const [prompts, setPrompts] = useState<any[]>([]);
  const [comparisons, setComparisons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ bio: "", specializations: [] as string[] });
  const [saving, setSaving] = useState(false);
  const [newExpOpen, setNewExpOpen] = useState(false);
  const [newExpForm, setNewExpForm] = useState({ title: "", description: "", experimentType: "benchmark", status: "draft" });
  const [submittingExp, setSubmittingExp] = useState(false);

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      fetch(`/api/labs/${userId}`).then((r) => r.ok ? r.json() : null),
      fetch(`/api/labs/${userId}/experiments`).then((r) => r.ok ? r.json() : { experiments: [] }),
      fetch(`/api/labs/${userId}/prompts`).then((r) => r.ok ? r.json() : { prompts: [] }),
      fetch(`/api/labs/${userId}/comparisons`).then((r) => r.ok ? r.json() : { comparisons: [] }),
    ]).then(([labData, expData, promptData, compData]) => {
      setLab(labData?.lab ?? null);
      setExperiments(expData.experiments ?? []);
      setPrompts(promptData.prompts ?? []);
      setComparisons(compData.comparisons ?? []);
      if (labData?.lab) {
        setEditForm({ bio: labData.lab.bio ?? "", specializations: labData.lab.specializations ?? [] });
      }
    }).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, [userId]);

  const saveLab = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/labs/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      if (!res.ok) throw new Error();
      toast.success("Lab updated!");
      setEditOpen(false);
      fetchAll();
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const createExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExpForm.title.trim()) { toast.error("Title required"); return; }
    setSubmittingExp(true);
    try {
      const res = await fetch(`/api/labs/${userId}/experiments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newExpForm),
      });
      if (!res.ok) throw new Error();
      toast.success("Experiment created!");
      setNewExpOpen(false);
      fetchAll();
    } catch {
      toast.error("Failed to create experiment");
    } finally {
      setSubmittingExp(false);
    }
  };

  const specs = lab?.specializations ?? [];

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <FlaskConical className="w-5 h-5 text-primary" />
              </div>
              <button
                onClick={() => setEditOpen(true)}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Lab
              </button>
            </div>
            <div className="mb-3">
              <p className="text-white font-bold">{lab?.displayName ?? lab?.username ?? `User #${userId}`}</p>
              {lab?.username && <p className="text-slate-500 text-xs">@{lab.username}</p>}
            </div>
            {lab?.userId && (
              <div className="mb-3">
                <ReputationBadge userId={lab.userId} size="sm" />
              </div>
            )}
            {lab?.bio ? (
              <p className="text-slate-400 text-sm">{lab.bio}</p>
            ) : (
              <p className="text-slate-600 text-sm italic">No bio yet.</p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="text-center bg-white/5 rounded-xl py-2">
                <p className="text-white font-bold text-lg">{lab?.totalExperiments ?? experiments.length}</p>
                <p className="text-slate-500 text-xs">Experiments</p>
              </div>
              <div className="text-center bg-white/5 rounded-xl py-2">
                <p className="text-white font-bold text-lg">{prompts.length}</p>
                <p className="text-slate-500 text-xs">Prompts</p>
              </div>
            </div>
          </div>

          {specs.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">Specializations</p>
              <div className="flex flex-wrap gap-1.5">
                {specs.map((s: string) => {
                  const cfg = SPECIALIZATION_CONFIG[s];
                  return cfg ? (
                    <span key={s} className={cn("text-[10px] font-semibold px-2 py-1 rounded-full border", cfg.color)}>
                      {cfg.label}
                    </span>
                  ) : null;
                })}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 bg-white/5 rounded-xl p-1">
              {LAB_TABS.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "text-xs px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap",
                    activeTab === tab ? "bg-primary text-white" : "text-slate-400 hover:text-white"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>
            {activeTab === "Experiments" && (
              <button
                onClick={() => setNewExpOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 bg-primary text-white rounded-xl text-xs font-semibold hover:bg-primary/90 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New
              </button>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => <div key={i} className="h-24 rounded-xl bg-white/5 animate-pulse" />)}
            </div>
          ) : activeTab === "Experiments" ? (
            experiments.length === 0 ? (
              <div className="text-center py-16 text-slate-500">
                <Beaker className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No experiments yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {experiments.map((exp, i) => (
                  <motion.div
                    key={exp.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className="rounded-xl border border-white/10 bg-white/5 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <span className={cn("text-[10px] font-semibold px-1.5 py-0.5 rounded-full", EXP_TYPE_COLORS[exp.experimentType] ?? "text-slate-400 bg-slate-400/10")}>
                            {exp.experimentType.replace(/_/g, " ")}
                          </span>
                          <span className={cn("text-[10px] font-semibold px-1.5 py-0.5 rounded-full capitalize", EXP_STATUS_COLORS[exp.status] ?? "text-slate-400 bg-slate-400/10")}>
                            {exp.status}
                          </span>
                        </div>
                        <p className="text-white font-semibold text-sm">{exp.title}</p>
                        {exp.description && <p className="text-slate-400 text-xs mt-1 line-clamp-2">{exp.description}</p>}
                        {exp.modelIds?.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {exp.modelIds.map((m: string) => (
                              <span key={m} className="text-[10px] text-slate-400 bg-white/5 border border-white/10 rounded px-1.5 py-0.5">{m}</span>
                            ))}
                          </div>
                        )}
                        {exp.resultSummary && (
                          <p className="text-slate-300 text-xs mt-2 border-l-2 border-primary/40 pl-2">{exp.resultSummary}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-slate-500">
                        <ThumbsUpMini count={exp.upvotes} />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )
          ) : activeTab === "Saved Prompts" ? (
            prompts.length === 0 ? (
              <div className="text-center py-16 text-slate-500">
                <BookMarked className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No saved prompts yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {prompts.map((p, i) => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className="rounded-xl border border-white/10 bg-white/5 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-semibold text-sm">{p.title}</p>
                        {p.modelId && <p className="text-slate-500 text-xs mt-0.5">{p.modelId}</p>}
                        <pre className="mt-2 text-slate-300 text-xs bg-white/5 rounded-lg p-2 overflow-x-auto whitespace-pre-wrap font-mono max-h-20 overflow-y-auto">{p.prompt}</pre>
                        {p.successRate !== null && p.successRate !== undefined && (
                          <div className="mt-2">
                            <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                              <span>Success rate</span>
                              <span>{Math.round(p.successRate * 100)}%</span>
                            </div>
                            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                              <div className="h-full bg-primary rounded-full" style={{ width: `${p.successRate * 100}%` }} />
                            </div>
                          </div>
                        )}
                      </div>
                      <CopyButton text={p.prompt} />
                    </div>
                  </motion.div>
                ))}
              </div>
            )
          ) : (
            comparisons.length === 0 ? (
              <div className="text-center py-16 text-slate-500">
                <BarChart3 className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No model comparisons yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {comparisons.map((c, i) => (
                  <motion.div
                    key={c.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className="rounded-xl border border-white/10 bg-white/5 p-4"
                  >
                    <p className="text-white font-semibold text-sm">{c.title}</p>
                    {c.modelIds?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {c.modelIds.map((m: string) => (
                          <span key={m} className="text-xs text-slate-400 bg-white/5 border border-white/10 rounded-full px-2 py-0.5">{m}</span>
                        ))}
                      </div>
                    )}
                    {c.conclusion && <p className="text-slate-300 text-xs mt-2">{c.conclusion}</p>}
                  </motion.div>
                ))}
              </div>
            )
          )}
        </div>
      </div>

      <AnimatePresence>
        {editOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-[#0f0f17] border border-white/10 rounded-2xl p-6"
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-white font-bold text-lg">Edit Lab</h2>
                <button onClick={() => setEditOpen(false)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Bio</label>
                  <textarea
                    value={editForm.bio}
                    onChange={(e) => setEditForm((f) => ({ ...f, bio: e.target.value }))}
                    placeholder="Describe your lab..."
                    rows={3}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-600 resize-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-2 block">Specializations</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_SPECS.map((s) => {
                      const cfg = SPECIALIZATION_CONFIG[s];
                      const selected = editForm.specializations.includes(s);
                      return (
                        <button
                          key={s}
                          onClick={() => setEditForm((f) => ({
                            ...f,
                            specializations: selected
                              ? f.specializations.filter((x) => x !== s)
                              : [...f.specializations, s],
                          }))}
                          className={cn(
                            "text-[10px] font-semibold px-2 py-1 rounded-full border transition-all",
                            selected ? cfg.color : "text-slate-600 border-white/10"
                          )}
                        >
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  onClick={saveLab}
                  disabled={saving}
                  className="w-full py-2.5 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Lab"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {newExpOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-[#0f0f17] border border-white/10 rounded-2xl p-6"
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-white font-bold text-lg">New Experiment</h2>
                <button onClick={() => setNewExpOpen(false)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
              </div>
              <form onSubmit={createExperiment} className="space-y-4">
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Type</label>
                  <select
                    value={newExpForm.experimentType}
                    onChange={(e) => setNewExpForm((f) => ({ ...f, experimentType: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm"
                  >
                    {["benchmark", "comparison", "prompt_test", "failure_analysis", "capability_probe"].map((t) => (
                      <option key={t} value={t} className="bg-[#0f0f17]">{t.replace(/_/g, " ")}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Title</label>
                  <input
                    value={newExpForm.title}
                    onChange={(e) => setNewExpForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="Experiment title..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-600"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Description</label>
                  <textarea
                    value={newExpForm.description}
                    onChange={(e) => setNewExpForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="What are you testing?"
                    rows={2}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-600 resize-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Status</label>
                  <div className="flex gap-2">
                    {["draft", "running", "completed"].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setNewExpForm((f) => ({ ...f, status: s }))}
                        className={cn(
                          "flex-1 py-1.5 rounded-lg text-xs font-medium transition-all capitalize border",
                          newExpForm.status === s ? EXP_STATUS_COLORS[s] + " border-current" : "border-white/10 text-slate-500"
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submittingExp}
                  className="w-full py-2.5 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {submittingExp ? "Creating..." : "Create Experiment"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ThumbsUpMini({ count }: { count: number }) {
  return (
    <div className="flex items-center gap-1 text-slate-500 text-xs">
      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-1.3H14z" />
      </svg>
      <span>{count}</span>
    </div>
  );
}
