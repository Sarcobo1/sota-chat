import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Swords, Trophy, Zap, Target, Plus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";

function BattleCard({ battle }: { battle: any }) {
  const isLive = battle.status === "live";
  const challengerWins = battle.winner === "challenger";
  const defenderWins = battle.winner === "defender";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "glass-card rounded-xl p-4 transition-all",
        isLive && "border-primary/40 sota-glow-purple"
      )}
    >
      {isLive && (
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
          <span className="text-xs font-semibold text-red-400 uppercase tracking-wide">Live Battle</span>
        </div>
      )}

      <p className="text-xs text-muted-foreground mb-3 flex items-center gap-1.5">
        <Target className="w-3.5 h-3.5" />
        {battle.task}
      </p>

      <div className="grid grid-cols-[1fr_auto_1fr] gap-3 items-center">
        {/* Challenger */}
        <div className={cn(
          "rounded-lg p-3 border transition-all",
          challengerWins ? "border-emerald-400/40 bg-emerald-400/5" : "border-border/50 bg-card/50"
        )}>
          <div className="flex items-center gap-1.5 mb-1">
            {challengerWins && <Trophy className="w-3.5 h-3.5 text-emerald-400" />}
            <span className="text-sm font-semibold text-foreground">{battle.challenger.name}</span>
          </div>
          <p className="text-xs text-muted-foreground mb-2">{battle.challenger.author}</p>
          {battle.challenger.score !== null ? (
            <p className="text-xl font-bold text-primary tabular-nums">{battle.challenger.score}</p>
          ) : (
            <div className="h-7 flex items-center">
              <div className="w-16 h-3 rounded-full bg-muted/50 animate-pulse" />
            </div>
          )}
        </div>

        {/* VS */}
        <div className="flex flex-col items-center gap-1">
          <Swords className="w-5 h-5 text-muted-foreground" />
          <span className="text-xs font-bold text-muted-foreground">VS</span>
        </div>

        {/* Defender */}
        <div className={cn(
          "rounded-lg p-3 border transition-all",
          defenderWins ? "border-emerald-400/40 bg-emerald-400/5" : "border-border/50 bg-card/50"
        )}>
          <div className="flex items-center gap-1.5 mb-1">
            {defenderWins && <Trophy className="w-3.5 h-3.5 text-emerald-400" />}
            <span className="text-sm font-semibold text-foreground">{battle.defender.name}</span>
          </div>
          <p className="text-xs text-muted-foreground mb-2">{battle.defender.author}</p>
          {battle.defender.score !== null ? (
            <p className="text-xl font-bold text-accent tabular-nums">{battle.defender.score}</p>
          ) : (
            <div className="h-7 flex items-center">
              <div className="w-16 h-3 rounded-full bg-muted/50 animate-pulse" />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/40">
        <span className="text-xs text-muted-foreground">{battle.votes.toLocaleString()} votes</span>
        {isLive ? (
          <button className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 transition-colors">
            <Zap className="w-3 h-3" />
            Vote Now
          </button>
        ) : (
          <span className={cn(
            "text-xs px-2 py-1 rounded-full border",
            battle.winner ? "text-emerald-400 border-emerald-400/30 bg-emerald-400/5" : "text-muted-foreground border-border"
          )}>
            {battle.winner ? `${battle.winner === "challenger" ? battle.challenger.name : battle.defender.name} won` : "Pending"}
          </span>
        )}
      </div>
    </motion.div>
  );
}

export default function BenchmarksPage() {
  const [battles, setBattles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setLocation] = useLocation();

  useEffect(() => {
    const fetchBattles = async () => {
      try {
        const res = await fetch("/api/benchmarks");
        if (res.ok) {
          const data = await res.json();
          setBattles(data.battles || data.items || []);
        }
      } catch (err) {
        console.error("Failed to fetch battles:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchBattles();
  }, []);

  return (
    <div className="min-h-screen">
      <div className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-foreground">Benchmark Battles</h1>
            <p className="text-xs text-muted-foreground">Model vs Model · Head-to-Head</p>
          </div>
          <button 
            onClick={() => setLocation("/arena")}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            New Battle
          </button>
        </div>
      </div>

      <div className="p-4 grid gap-3">
        {loading ? (
          <div className="text-center py-12">
            <Loader2 className="w-8 h-8 mx-auto text-muted-foreground animate-spin" />
            <p className="text-muted-foreground mt-2">Loading battles...</p>
          </div>
        ) : battles.length === 0 ? (
          <div className="text-center py-12">
            <Swords className="w-12 h-12 mx-auto text-muted-foreground/20 mb-4" />
            <p className="text-muted-foreground">No battles found</p>
          </div>
        ) : (
          battles.map((battle) => (
            <BattleCard key={battle.id} battle={battle} />
          ))
        )}
      </div>
    </div>
  );
}
