import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams } from "wouter";
import { Brain, AlertTriangle, CheckCircle2, Info, ChevronDown, ThumbsUp, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface MemoryEntry {
  id: number;
  modelId: string;
  userId: number;
  entryType: string;
  title: string;
  description: string | null;
  severity: string;
  proofData: any;
  upvotes: number;
  createdAt: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

const ENTRY_TABS = ["All", "Benchmarks", "Incidents", "Hallucinations", "Discoveries", "Community"];
const TAB_FILTERS: Record<string, string | null> = {
  All: null,
  Benchmarks: "benchmark",
  Incidents: "production_incident",
  Hallucinations: "hallucination",
  Discoveries: "capability_discovery",
  Community: "community_finding",
};

const ENTRY_TYPE_LABELS: Record<string, string> = {
  benchmark: "Benchmark",
  hallucination: "Hallucination",
  jailbreak_attempt: "Jailbreak",
  latency_report: "Latency",
  prompt_failure: "Prompt Failure",
  fine_tune_note: "Fine-tune",
  quantization_report: "Quantization",
  context_failure: "Context Failure",
  production_incident: "Incident",
  capability_discovery: "Discovery",
  safety_regression: "Safety",
  community_finding: "Community",
};

const SEVERITY_CONFIG: Record<string, { color: string; icon: React.ElementType; border: string }> = {
  info:     { color: "text-sky-400 bg-sky-400/10",    icon: Info,          border: "border-l-sky-400/40" },
  warning:  { color: "text-yellow-400 bg-yellow-400/10", icon: AlertTriangle, border: "border-l-yellow-400/40" },
  critical: { color: "text-red-400 bg-red-400/10",    icon: AlertTriangle, border: "border-l-red-400" },
};

const ENTRY_TYPE_COLORS: Record<string, string> = {
  benchmark: "text-purple-400 bg-purple-400/10",
  hallucination: "text-orange-400 bg-orange-400/10",
  jailbreak_attempt: "text-red-400 bg-red-400/10",
  latency_report: "text-cyan-400 bg-cyan-400/10",
  production_incident: "text-red-400 bg-red-400/10",
  capability_discovery: "text-green-400 bg-green-400/10",
  community_finding: "text-slate-400 bg-slate-400/10",
  safety_regression: "text-orange-500 bg-orange-500/10",
};

const ENTRY_TYPES = [
  "benchmark", "hallucination", "jailbreak_attempt", "latency_report",
  "prompt_failure", "fine_tune_note", "quantization_report", "context_failure",
  "production_incident", "capability_discovery", "safety_regression", "community_finding",
];

function reliabilityColor(score: number) {
  if (score >= 7) return "text-green-400";
  if (score >= 4) return "text-yellow-400";
  return "text-red-400";
}

function SubmitModal({ modelId, onClose, onSubmit }: { modelId: string; onClose: () => void; onSubmit: () => void }) {
  const [form, setForm] = useState({ entryType: "benchmark", title: "", description: "", severity: "info" });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error("Title required"); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/models/${encodeURIComponent(modelId)}/memory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error();
      toast.success("Finding submitted!");
      onSubmit();
      onClose();
    } catch {
      toast.error("Failed to submit");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-[#0f0f17] border border-white/10 rounded-2xl p-6"
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-white font-bold text-lg">Submit Finding</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Entry Type</label>
            <select
              value={form.entryType}
              onChange={(e) => setForm((f) => ({ ...f, entryType: e.target.value }))}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm"
            >
              {ENTRY_TYPES.map((t) => (
                <option key={t} value={t} className="bg-[#0f0f17]">{ENTRY_TYPE_LABELS[t] ?? t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Severity</label>
            <div className="flex gap-2">
              {["info", "warning", "critical"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, severity: s }))}
                  className={cn(
                    "flex-1 py-1.5 rounded-lg text-xs font-medium transition-all capitalize border",
                    form.severity === s
                      ? s === "critical" ? "bg-red-500/20 border-red-500/40 text-red-400" : s === "warning" ? "bg-yellow-500/20 border-yellow-500/40 text-yellow-400" : "bg-sky-500/20 border-sky-500/40 text-sky-400"
                      : "border-white/10 text-slate-500"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="What did you find?"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-600"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Details, steps to reproduce, observations..."
              rows={3}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-600 resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {loading ? "Submitting..." : "Submit Finding"}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

export default function ModelMemoryPage() {
  const params = useParams();
  const modelId = (params as any).modelId as string;
  const [activeTab, setActiveTab] = useState("All");
  const [entries, setEntries] = useState<MemoryEntry[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitOpen, setSubmitOpen] = useState(false);

  const fetchData = () => {
    const entryType = TAB_FILTERS[activeTab];
    const url = `/api/models/${encodeURIComponent(modelId)}/memory${entryType ? `?entryType=${entryType}` : ""}`;
    setLoading(true);
    Promise.all([
      fetch(url).then((r) => r.ok ? r.json() : { entries: [] }),
      fetch(`/api/models/${encodeURIComponent(modelId)}/profile`).then((r) => r.ok ? r.json() : null),
    ]).then(([mem, prof]) => {
      setEntries(mem.entries ?? []);
      setProfile(prof?.profile ?? null);
    }).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, [modelId, activeTab]);

  const handleUpvote = async (entryId: number) => {
    try {
      const res = await fetch(`/api/models/${encodeURIComponent(modelId)}/memory/${entryId}/upvote`, { method: "POST" });
      if (res.ok) {
        const d = await res.json();
        setEntries((es) => es.map((e) => e.id === entryId ? { ...e, upvotes: d.upvotes } : e));
      }
    } catch {}
  };

  return (
    <div className="max-w-3xl mx-auto py-6 px-4 space-y-6">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Brain className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white">{profile?.displayName ?? modelId}</h1>
              <p className="text-slate-500 text-sm">{profile?.provider ?? "Community Tracked"}{profile?.paramCount ? ` · ${profile.paramCount}` : ""}</p>
            </div>
          </div>
          <div className="text-right">
            <p className={cn("text-3xl font-black", reliabilityColor(profile?.reliabilityScore ?? 5))}>
              {(profile?.reliabilityScore ?? 5).toFixed(1)}
            </p>
            <p className="text-slate-500 text-xs">reliability</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-4 text-sm text-slate-400">
          <span>{profile?.totalMemoryEntries ?? entries.length} total entries</span>
          {profile?.lastIncidentAt && (
            <span className="text-red-400 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              Last incident {new Date(profile.lastIncidentAt).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 bg-white/5 rounded-xl p-1 overflow-x-auto">
          {ENTRY_TABS.map((tab) => (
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
        <button
          onClick={() => setSubmitOpen(true)}
          className="flex items-center gap-1.5 px-3 py-2 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Submit Finding
        </button>
      </div>

      <div className="space-y-3">
        {loading ? (
          [...Array(4)].map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-white/5 animate-pulse" />
          ))
        ) : entries.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <Brain className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No entries yet. Submit the first finding!</p>
          </div>
        ) : (
          entries.map((entry, i) => {
            const sev = SEVERITY_CONFIG[entry.severity] ?? SEVERITY_CONFIG.info;
            const SevIcon = sev.icon;
            const typeColor = ENTRY_TYPE_COLORS[entry.entryType] ?? "text-slate-400 bg-slate-400/10";

            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className={cn(
                  "rounded-xl border border-white/10 bg-white/5 p-4 border-l-4",
                  sev.border
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span className={cn("inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full", sev.color)}>
                        <SevIcon className="w-2.5 h-2.5" />
                        {entry.severity.toUpperCase()}
                      </span>
                      <span className={cn("text-[10px] font-medium px-1.5 py-0.5 rounded-full", typeColor)}>
                        {ENTRY_TYPE_LABELS[entry.entryType] ?? entry.entryType}
                      </span>
                    </div>
                    <p className="text-white font-semibold text-sm">{entry.title}</p>
                    {entry.description && (
                      <p className="text-slate-400 text-xs mt-1 line-clamp-2">{entry.description}</p>
                    )}
                    <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                      <span>@{entry.username}</span>
                      <span>·</span>
                      <span>{new Date(entry.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleUpvote(entry.id)}
                    className="flex-shrink-0 flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 transition-colors text-slate-400 hover:text-white"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span className="text-xs font-medium">{entry.upvotes}</span>
                  </button>
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {submitOpen && (
        <SubmitModal modelId={modelId} onClose={() => setSubmitOpen(false)} onSubmit={fetchData} />
      )}
    </div>
  );
}
