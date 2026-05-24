import { motion } from "framer-motion";
import { Star, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface Discovery {
  id: number;
  discoveryType: string;
  modelId?: string;
  title: string;
  status: string;
  createdAt: string;
}

interface FirstDiscoveredBadgeProps {
  discoveries: Discovery[];
  compact?: boolean;
}

const STATUS_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  pending:  { label: "Pending", icon: Clock,         color: "text-yellow-400 bg-yellow-400/10 border-yellow-400/20" },
  verified: { label: "Verified", icon: CheckCircle2, color: "text-green-400 bg-green-400/10 border-green-400/20" },
  disputed: { label: "Disputed", icon: AlertCircle,  color: "text-red-400 bg-red-400/10 border-red-400/20" },
};

const TYPE_LABELS: Record<string, string> = {
  jailbreak: "Jailbreak",
  hidden_capability: "Hidden Capability",
  reasoning_bug: "Reasoning Bug",
  optimization: "Optimization",
  speed_trick: "Speed Trick",
  context_failure: "Context Failure",
  benchmark_exploit: "Benchmark Exploit",
};

export function FirstDiscoveredCard({ discovery }: { discovery: Discovery }) {
  const statusCfg = STATUS_CONFIG[discovery.status] ?? STATUS_CONFIG.pending;
  const StatusIcon = statusCfg.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3"
    >
      <div className="flex-shrink-0 mt-0.5">
        <Star className="w-4 h-4 text-amber-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-white text-sm font-medium leading-snug line-clamp-2">
          ⚡ First discovered {TYPE_LABELS[discovery.discoveryType] ?? discovery.discoveryType}
          {discovery.modelId ? ` in ${discovery.modelId}` : ""}
        </p>
        <p className="text-slate-400 text-xs mt-1 line-clamp-1">{discovery.title}</p>
        <div className="mt-2 flex items-center gap-2">
          <span className={cn("inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border", statusCfg.color)}>
            <StatusIcon className="w-2.5 h-2.5" />
            {statusCfg.label}
          </span>
          {discovery.modelId && (
            <span className="text-[10px] text-slate-500">{discovery.modelId}</span>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function FirstDiscoveredBadge({ discoveries, compact = false }: FirstDiscoveredBadgeProps) {
  if (!discoveries.length) return null;
  const verified = discoveries.filter((d) => d.status === "verified");

  if (compact) {
    return (
      <div className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-full px-2 py-0.5">
        <Star className="w-3 h-3" />
        <span>{verified.length} Discover{verified.length !== 1 ? "ies" : "y"}</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {discoveries.map((d) => (
        <FirstDiscoveredCard key={d.id} discovery={d} />
      ))}
    </div>
  );
}
