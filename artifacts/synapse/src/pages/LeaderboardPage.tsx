import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Trophy, Crown, Medal, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import ReputationBadge from "@/components/ReputationBadge";

interface LeaderboardUser {
  rank: number;
  userId: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  title: string;
  totalPoints: number;
}

const FILTERS = ["All Time", "This Month", "This Week"];

function RankIcon({ rank }: { rank: number }) {
  if (rank === 1) return <Crown className="w-5 h-5 text-yellow-400" />;
  if (rank === 2) return <Medal className="w-5 h-5 text-slate-300" />;
  if (rank === 3) return <Medal className="w-5 h-5 text-amber-600" />;
  return <span className="text-slate-500 font-bold text-sm w-5 text-center">#{rank}</span>;
}

function TopCard({ user }: { user: LeaderboardUser }) {
  const ringColor = user.rank === 1 ? "ring-yellow-400/40" : user.rank === 2 ? "ring-slate-300/30" : "ring-amber-600/30";
  const bgColor = user.rank === 1 ? "bg-yellow-400/5 border-yellow-400/20" : user.rank === 2 ? "bg-slate-300/5 border-slate-300/10" : "bg-amber-600/5 border-amber-600/20";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: user.rank * 0.1 }}
      className={cn("flex flex-col items-center gap-2 p-4 rounded-2xl border", bgColor)}
    >
      <div className="relative">
        <img
          src={user.avatarUrl ?? `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`}
          alt={user.displayName}
          className={cn("w-14 h-14 rounded-full ring-2", ringColor)}
        />
        <div className="absolute -top-2 -right-2 bg-[#050508] rounded-full p-0.5">
          <RankIcon rank={user.rank} />
        </div>
      </div>
      <div className="text-center">
        <p className="text-white font-bold text-sm">{user.displayName || user.username}</p>
        <p className="text-slate-500 text-xs">@{user.username}</p>
      </div>
      <ReputationBadge userId={user.userId} title={user.title} points={user.totalPoints} size="sm" />
      <p className="text-white font-black text-lg">{user.totalPoints.toLocaleString()}</p>
      <p className="text-slate-500 text-[10px] uppercase tracking-wider">karma</p>
    </motion.div>
  );
}

export default function LeaderboardPage() {
  const [filter, setFilter] = useState("All Time");
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch("/api/reputation/leaderboard")
      .then((r) => r.ok ? r.json() : { leaderboard: [] })
      .then((d) => setLeaderboard(d.leaderboard ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filter]);

  const top3 = leaderboard.slice(0, 3);
  const rest = leaderboard.slice(3);

  return (
    <div className="max-w-2xl mx-auto py-6 px-4 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-yellow-400/10 flex items-center justify-center">
            <Trophy className="w-5 h-5 text-yellow-400" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white">Leaderboard</h1>
            <p className="text-slate-500 text-xs">Top AI/ML karma earners</p>
          </div>
        </div>
        <div className="flex items-center gap-1 bg-white/5 rounded-xl p-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "text-xs px-3 py-1.5 rounded-lg font-medium transition-all",
                filter === f ? "bg-primary text-white" : "text-slate-400 hover:text-white"
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="text-center py-16 text-slate-500">
          <Trophy className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>No karma earned yet. Be the first!</p>
        </div>
      ) : (
        <>
          {top3.length > 0 && (
            <div className={cn("grid gap-3", top3.length === 3 ? "grid-cols-3" : top3.length === 2 ? "grid-cols-2" : "grid-cols-1")}>
              {top3.map((u) => <TopCard key={u.userId} user={u} />)}
            </div>
          )}

          <div className="space-y-2">
            {rest.map((user, i) => (
              <motion.div
                key={user.userId}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
                className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/8 transition-colors"
              >
                <div className="w-8 flex justify-center">
                  <RankIcon rank={user.rank} />
                </div>
                <img
                  src={user.avatarUrl ?? `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`}
                  alt={user.displayName}
                  className="w-9 h-9 rounded-full"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-sm">{user.displayName || user.username}</p>
                  <p className="text-slate-500 text-xs">@{user.username}</p>
                </div>
                <ReputationBadge userId={user.userId} title={user.title} points={user.totalPoints} size="sm" showTooltip={false} />
                <div className="text-right">
                  <p className="text-white font-bold text-sm">{user.totalPoints.toLocaleString()}</p>
                  <p className="text-slate-500 text-[10px]">pts</p>
                </div>
              </motion.div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
