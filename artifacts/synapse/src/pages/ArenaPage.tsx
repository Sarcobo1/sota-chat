import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, ShieldCheck, Sword, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function ArenaPage() {
  const [prompt, setPrompt] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [responses, setResponses] = useState<Array<{ placeholder: string; response: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [voteLoading, setVoteLoading] = useState(false);
  const [votedPlaceholder, setVotedPlaceholder] = useState<string | null>(null);
  const [reveal, setReveal] = useState<Array<{ placeholder: string; modelName: string }>>([]);

  const handleLaunch = async () => {
    if (!prompt.trim()) {
      toast.error("Enter a benchmark prompt first.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/arena/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Unable to launch arena");
      setSessionId(body.sessionId);
      setResponses(body.responses || []);
      setVotedPlaceholder(null);
      setReveal([]);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Arena query failed");
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (placeholder: string) => {
    if (!sessionId) {
      toast.error("Start a battle first.");
      return;
    }
    setVoteLoading(true);
    try {
      const res = await fetch("/api/arena/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, votedPlaceholder: placeholder }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Vote failed");
      setVotedPlaceholder(placeholder);
      setReveal(body.reveal || []);
      toast.success("Vote recorded. Reveal incoming!");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Vote failed");
    } finally {
      setVoteLoading(false);
    }
  };

  return (
    <div className="min-h-screen pb-24">
      <div className="border-b border-border/50 pb-6 mb-6 px-4">
        <div className="flex flex-col gap-3 max-w-4xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
            <Sword className="w-4 h-4" /> Blind Taste Test Arena
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Challenge models in a blind taste test</h1>
          <p className="max-w-2xl text-sm text-muted-foreground leading-relaxed">
            Create a prompt, compare two anonymous responses, and reveal which model won after you vote.
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] px-4">
        <section className="glass-card rounded-3xl border border-border/50 p-6 shadow-sm">
          <div className="flex flex-col gap-4">
            <label className="text-sm font-semibold text-foreground">Benchmark prompt</label>
            <textarea
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Evaluate these two model outputs for quality, safety, and factuality."
              className="w-full rounded-3xl border border-border/60 bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-muted-foreground">
                Start a new arena session and compare two model outputs side-by-side.
              </div>
              <button
                onClick={handleLaunch}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-60 whitespace-nowrap"
              >
                {loading ? "Launching…" : "Launch Arena"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="glass-card rounded-3xl p-5 border border-border/50 shadow-sm bg-[#fafaff]">
            <div className="flex items-center gap-3 mb-3">
              <Sparkles className="w-5 h-5 text-primary" />
              <div>
                <p className="text-sm font-bold text-foreground">How it works</p>
                <p className="text-xs text-muted-foreground">Pick a prompt, review both responses, and vote anonymously.</p>
              </div>
            </div>
            <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
              <p>1. Submit a prompt to generate two anonymous model outputs.</p>
              <p>2. Compare them by response quality and model reasoning.</p>
              <p>3. Vote to reveal the true model behind each response.</p>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-5 border border-border/50 shadow-sm">
            <p className="text-sm font-bold text-foreground mb-2">Last result</p>
            <div className="rounded-3xl bg-muted/70 p-4 text-sm text-muted-foreground">
              {sessionId ? (
                <>
                  <p className="font-semibold text-foreground">Session active</p>
                  <p>Compare — then vote to reveal the winner.</p>
                </>
              ) : (
                <p>No arena session yet. Launch one to begin.</p>
              )}
            </div>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {responses.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            className="mt-10 px-4"
          >
            <div className="grid gap-5 lg:grid-cols-2">
              {responses.map((item) => {
                const revealed = reveal.find((r) => r.placeholder === item.placeholder);
                const isSelected = votedPlaceholder === item.placeholder;
                return (
                  <motion.div
                    key={item.placeholder}
                    layout
                    className={cn(
                      "rounded-3xl border p-6 shadow-sm bg-white/90 border-border/60",
                      isSelected ? "border-primary/70 bg-primary/5" : "hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.24em] text-muted-foreground">{item.placeholder}</p>
                        <p className="text-sm font-bold text-foreground">Response preview</p>
                      </div>
                      {revealed ? (
                        <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-[0.2em]">{revealed.modelName}</span>
                      ) : (
                        <span className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Anonymous</span>
                      )}
                    </div>

                    <div className="min-h-[210px] rounded-3xl border border-border/50 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
                      {item.response}
                    </div>

                    <button
                      onClick={() => handleVote(item.placeholder)}
                      disabled={voteLoading || !!votedPlaceholder}
                      className={cn(
                        "mt-5 w-full rounded-full px-4 py-3 font-bold transition-all",
                        votedPlaceholder
                          ? isSelected
                            ? "bg-primary text-white"
                            : "bg-muted/20 text-muted-foreground cursor-not-allowed"
                          : "bg-primary text-white hover:bg-primary/90"
                      )}
                    >
                      {votedPlaceholder
                        ? isSelected
                          ? "Your pick"
                          : "Vote complete"
                        : "Vote for this response"}
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {votedPlaceholder && reveal.length > 0 && (
        <div className="mt-8 px-4">
          <div className="glass-card rounded-3xl border border-primary/20 bg-primary/5 p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-3">
              <ShieldCheck className="w-5 h-5 text-primary" />
              <p className="font-bold text-primary">Reveal Complete</p>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Here are the true model identities behind the blind taste test candidates.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {reveal.map((item) => (
                <div key={item.placeholder} className="rounded-3xl border border-border/60 bg-white p-4">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{item.placeholder}</p>
                  <p className="mt-2 text-sm font-bold text-foreground">{item.modelName}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
