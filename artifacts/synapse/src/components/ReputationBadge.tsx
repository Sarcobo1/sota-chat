import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

const TITLE_THRESHOLDS = [
  { min: 5000, color: "from-purple-500 to-purple-700", glow: "shadow-purple-500/50" },
  { min: 2000, color: "from-violet-500 to-purple-600", glow: "shadow-violet-500/40" },
  { min: 1000, color: "from-indigo-500 to-violet-600", glow: "shadow-indigo-500/40" },
  { min: 600,  color: "from-cyan-500 to-blue-600",     glow: "shadow-cyan-500/40" },
  { min: 300,  color: "from-teal-500 to-cyan-600",     glow: "shadow-teal-500/30" },
  { min: 100,  color: "from-sky-400 to-teal-500",      glow: "shadow-sky-400/30" },
  { min: 0,    color: "from-slate-500 to-slate-600",   glow: "shadow-slate-500/20" },
];

function getBadgeStyle(points: number) {
  for (const t of TITLE_THRESHOLDS) {
    if (points >= t.min) return t;
  }
  return TITLE_THRESHOLDS[TITLE_THRESHOLDS.length - 1];
}

function getNextThreshold(points: number) {
  const thresholds = [0, 100, 300, 600, 1000, 2000, 5000];
  const next = thresholds.find((t) => t > points);
  return next ?? null;
}

interface ReputationBadgeProps {
  userId: number;
  title?: string;
  points?: number;
  size?: "sm" | "md" | "lg";
  showTooltip?: boolean;
}

export default function ReputationBadge({ userId, title: propTitle, points: propPoints, size = "md", showTooltip = true }: ReputationBadgeProps) {
  const [rep, setRep] = useState<{ title: string; totalPoints: number } | null>(
    propTitle !== undefined ? { title: propTitle, totalPoints: propPoints ?? 0 } : null
  );
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (propTitle !== undefined) return;
    fetch(`/api/reputation/${userId}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d && setRep({ title: d.title, totalPoints: d.totalPoints }))
      .catch(() => {});
  }, [userId, propTitle]);

  if (!rep) return null;

  const style = getBadgeStyle(rep.totalPoints);
  const nextLevel = getNextThreshold(rep.totalPoints);
  const progress = nextLevel ? Math.round((rep.totalPoints / nextLevel) * 100) : 100;

  const sizeClasses = {
    sm: "text-[10px] px-1.5 py-0.5",
    md: "text-xs px-2 py-1",
    lg: "text-sm px-3 py-1.5",
  }[size];

  return (
    <div className="relative inline-flex" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className={cn(
          "inline-flex items-center gap-1 rounded-full font-semibold bg-gradient-to-r text-white shadow-lg",
          style.color,
          style.glow,
          sizeClasses,
        )}
      >
        <span>⚡</span>
        <span>{rep.title}</span>
      </motion.div>

      {showTooltip && hovered && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-52 rounded-xl bg-[#0f0f17] border border-white/10 p-3 shadow-2xl"
        >
          <p className="text-white font-semibold text-sm">{rep.title}</p>
          <p className="text-slate-400 text-xs mt-0.5">{rep.totalPoints.toLocaleString()} karma points</p>
          {nextLevel && (
            <div className="mt-2">
              <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                <span>Next level</span>
                <span>{nextLevel.toLocaleString()} pts</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  className={cn("h-full rounded-full bg-gradient-to-r", style.color)}
                />
              </div>
            </div>
          )}
          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-[#0f0f17]" />
        </motion.div>
      )}
    </div>
  );
}
