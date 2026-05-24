import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, ChevronDown, ChevronUp, Copy, CheckCheck, Cpu, Zap, Hash } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ProofData {
  modelName?: string;
  modelVersion?: string;
  temperature?: number;
  contextLength?: number;
  latencyMs?: number;
  tokenCount?: number;
  toolsUsed?: string[];
  hardware?: string;
  prompt?: string;
  output?: string;
  reproducible?: boolean;
  attachmentUrl?: string;
}

interface ProofCardProps {
  postId: number;
  proofData: ProofData;
  proofType?: string;
  proofVerifiedCount?: number;
  proofScore?: number;
  compact?: boolean;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={copy} className="text-slate-500 hover:text-slate-300 transition-colors">
      {copied ? <CheckCheck className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

export default function ProofCard({ postId, proofData, proofType, proofVerifiedCount = 0, proofScore = 0, compact = false }: ProofCardProps) {
  const [expanded, setExpanded] = useState(!compact);
  const [reproducing, setReproducing] = useState(false);
  const [reproduced, setReproduced] = useState(false);

  const handleReproduce = async () => {
    setReproducing(true);
    try {
      const res = await fetch(`/api/posts/${postId}/reproduced`, { method: "POST" });
      if (res.ok) {
        setReproduced(true);
        toast.success("Marked as reproduced — +5 karma awarded to original poster");
      }
    } catch {
      toast.error("Failed to mark as reproduced");
    } finally {
      setReproducing(false);
    }
  };

  const scoreColor = proofScore >= 0.7 ? "text-green-400" : proofScore >= 0.4 ? "text-yellow-400" : "text-red-400";

  return (
    <div className="rounded-xl border border-green-500/20 bg-green-500/5 overflow-hidden">
      <div
        className="flex items-center justify-between px-3 py-2 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-green-400" />
          <span className="text-green-400 text-xs font-semibold tracking-wide uppercase">Verified Proof</span>
          {proofType && (
            <span className="text-[10px] text-slate-500 border border-white/10 rounded px-1 py-0.5">{proofType}</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {proofVerifiedCount > 0 && (
            <span className="text-xs text-slate-400">{proofVerifiedCount} reproduced</span>
          )}
          {expanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-500" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />}
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                {proofData.modelName && (
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <Cpu className="w-3 h-3" />
                    <span>{proofData.modelName}{proofData.modelVersion ? ` ${proofData.modelVersion}` : ""}</span>
                  </div>
                )}
                {proofData.latencyMs !== undefined && (
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <Zap className="w-3 h-3" />
                    <span>{proofData.latencyMs}ms</span>
                  </div>
                )}
                {proofData.temperature !== undefined && (
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="text-slate-500">temp</span>
                    <span>{proofData.temperature}</span>
                  </div>
                )}
                {proofData.tokenCount !== undefined && (
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <Hash className="w-3 h-3" />
                    <span>{proofData.tokenCount} tokens</span>
                  </div>
                )}
                {proofData.contextLength !== undefined && (
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="text-slate-500">ctx</span>
                    <span>{proofData.contextLength.toLocaleString()}</span>
                  </div>
                )}
                {proofData.hardware && (
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <span className="text-slate-500">hw</span>
                    <span>{proofData.hardware}</span>
                  </div>
                )}
              </div>

              {proofData.prompt && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider">Prompt</span>
                    <CopyButton text={proofData.prompt} />
                  </div>
                  <pre className="text-xs text-slate-300 bg-white/5 rounded-lg p-2 overflow-x-auto whitespace-pre-wrap font-mono max-h-32 overflow-y-auto">
                    {proofData.prompt}
                  </pre>
                </div>
              )}

              {proofData.output && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider">Output</span>
                    <CopyButton text={proofData.output} />
                  </div>
                  <pre className="text-xs text-slate-300 bg-white/5 rounded-lg p-2 overflow-x-auto whitespace-pre-wrap font-mono max-h-32 overflow-y-auto">
                    {proofData.output}
                  </pre>
                </div>
              )}

              {proofScore > 0 && (
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500">Reproducibility Score</span>
                    <span className={cn("font-semibold", scoreColor)}>{Math.round(proofScore * 100)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={cn("h-full rounded-full", proofScore >= 0.7 ? "bg-green-400" : proofScore >= 0.4 ? "bg-yellow-400" : "bg-red-400")}
                      style={{ width: `${proofScore * 100}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                onClick={handleReproduce}
                disabled={reproducing || reproduced}
                className={cn(
                  "w-full text-xs py-1.5 rounded-lg font-medium transition-all",
                  reproduced
                    ? "bg-green-500/10 text-green-400 border border-green-500/20"
                    : "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10"
                )}
              >
                {reproduced ? "✓ Reproduced" : reproducing ? "Submitting..." : "I reproduced this"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
