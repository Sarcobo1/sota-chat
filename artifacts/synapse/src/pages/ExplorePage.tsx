import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { TrendingUp, Cpu, BookOpen, Radio, Newspaper, Loader2 } from "lucide-react";
import { Link } from "wouter";

const QUICK_LINKS = [
  { href: "/models",     icon: Cpu,     label: "Model Hub",     desc: "Browse 50k+ open models",   color: "from-primary/30 to-primary/10" },
  { href: "/papers",     icon: BookOpen, label: "Papers Hub",    desc: "Latest ML research",        color: "from-accent/30 to-accent/10"  },
  { href: "/rooms",      icon: Radio,   label: "Live Rooms",    desc: "4 rooms happening now",     color: "from-rose-500/30 to-rose-500/10" },
  { href: "/benchmarks", icon: Newspaper, label: "Battles",     desc: "Head-to-head benchmarks",   color: "from-amber-400/30 to-amber-400/10" },
];

export default function ExplorePage() {
  const [trending, setTrending] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTrending = async () => {
      try {
        const res = await fetch("/api/posts/trending");
        if (res.ok) {
          const data = await res.json();
          setTrending(data.trending || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchTrending();
  }, []);

  return (
    <div className="min-h-screen">
      <div className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
        <h1 className="text-lg font-bold text-foreground">Explore</h1>
      </div>

      <div className="p-4 space-y-6">
        {/* Quick access */}
        <div className="grid grid-cols-2 gap-3">
          {QUICK_LINKS.map(({ href, icon: Icon, label, desc, color }) => (
            <Link key={href} href={href}>
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={`glass-card rounded-xl p-4 bg-gradient-to-br ${color} cursor-pointer hover:border-white/10 transition-all`}
              >
                <Icon className="w-6 h-6 text-foreground mb-2" />
                <p className="text-sm font-semibold text-foreground">{label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
              </motion.div>
            </Link>
          ))}
        </div>

        {/* Trending */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Trending in AI/ML</h2>
          </div>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="glass-card rounded-xl overflow-hidden">
              {trending.map((topic, i) => (
                <motion.div
                  key={topic.tag}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between px-4 py-3 hover:bg-white/5 cursor-pointer transition-colors border-b border-border/30 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-4 tabular-nums">{i + 1}</span>
                    <div>
                      <p className="text-sm font-bold text-primary capitalize">{topic.tag}</p>
                      <p className="text-xs text-muted-foreground">{topic.posts} posts</p>
                    </div>
                  </div>
                  <span className="text-xs text-emerald-400 font-bold">{topic.change}</span>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Trending Hugging Face Models */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-pink-500" />
            <h2 className="text-sm font-semibold text-foreground">Trending Hugging Face Models</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { name: "DeepSeek-R1-Distill-Qwen-1.5B", id: "deepseek-ai/DeepSeek-R1-Distill-Qwen-1.5B", downloads: "4.2M", desc: "SOTA open reasoning model distilled to 1.5B parameters." },
              { name: "Meta-Llama-3-8B-Instruct", id: "meta-llama/Meta-Llama-3-8B-Instruct", downloads: "3.8M", desc: "Meta's flagship conversation and instruction-following model." },
              { name: "Gemma-2-9b-it", id: "google/gemma-2-9b-it", downloads: "2.1M", desc: "Google's lightweight, high-performance instruction tuned model." },
              { name: "Qwen2.5-Coder-7B-Instruct", id: "Qwen/Qwen2.5-Coder-7B-Instruct", downloads: "1.9M", desc: "State-of-the-art coding assistant trained on trillions of tokens." }
            ].map((model, idx) => (
              <motion.div
                key={model.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.08 }}
                whileHover={{ y: -2 }}
                className="glass-card rounded-2xl p-4 border border-slate-200/60 bg-white/70 hover:border-pink-500/30 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[9px] font-black text-pink-500 bg-pink-500/10 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      TRENDING
                    </span>
                    <span className="text-[10px] text-muted-foreground font-bold flex items-center gap-1">
                      ⬇️ {model.downloads}
                    </span>
                  </div>
                  <h3 className="text-xs font-bold text-slate-800 line-clamp-1 mb-1">{model.name}</h3>
                  <p className="text-[10px] text-muted-foreground line-clamp-2 leading-relaxed mb-3">{model.desc}</p>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <a
                    href={`https://huggingface.co/${model.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-muted-foreground hover:text-pink-500 font-bold flex items-center gap-1 transition-colors"
                  >
                    HF weights 🔗
                  </a>
                  <Link to="/models">
                    <span className="text-[10px] text-primary hover:underline font-bold cursor-pointer">
                      Test in Hub →
                    </span>
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
