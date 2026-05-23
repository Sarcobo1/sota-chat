import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, TrendingUp, Trophy, Cpu, Play, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface Model {
  id: number;
  name: string;
  modelType: string;
  parameterCount: string;
  likesCount: number;
}

interface TestResult {
  id: number;
  input: string;
  defenderOutput: string;
  challengerOutput: string;
  winner: "defender" | "challenger" | "tie";
  accuracy: number;
}

const SAMPLE_MODELS: Model[] = [
  { id: 1, name: "Llama 2 70B", modelType: "llm", parameterCount: "70B", likesCount: 5234 },
  { id: 2, name: "Llama 2 13B", modelType: "llm", parameterCount: "13B", likesCount: 3421 },
  { id: 3, name: "Llama 2 7B", modelType: "llm", parameterCount: "7B", likesCount: 2156 },
  { id: 4, name: "Mistral 7B", modelType: "llm", parameterCount: "7B", likesCount: 4567 },
  { id: 5, name: "CodeLlama 34B", modelType: "code-gen", parameterCount: "34B", likesCount: 3890 },
];

const SAMPLE_TEST_CASES = [
  "Explain quantum computing in simple terms",
  "Write a Python function to sort an array",
  "What is machine learning and its applications?",
  "How does photosynthesis work?",
  "Design a REST API for a todo app",
];

const TYPE_COLORS: Record<string, string> = {
  "llm": "text-primary bg-primary/10 border-primary/30",
  "code-gen": "text-orange-500 bg-orange-500/10 border-orange-500/30",
  "image-gen": "text-pink-500 bg-pink-500/10 border-pink-500/30",
};

function ModelSelector({ 
  models, 
  selected, 
  onChange, 
  label, 
  disabled = false 
}: { 
  models: Model[];
  selected: number | null;
  onChange: (id: number) => void;
  label: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selectedModel = models.find(m => m.id === selected);

  return (
    <div>
      <label className="block text-sm font-bold text-slate-700 mb-3">{label}</label>
      <button
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        className={cn(
          "w-full p-4 bg-white border-2 border-slate-200 rounded-xl text-left font-bold transition-all",
          "hover:border-primary/40 disabled:opacity-50 disabled:cursor-not-allowed",
          selected && "border-primary/50 bg-primary/5"
        )}
      >
        {selectedModel ? (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-800">{selectedModel.name}</p>
              <p className="text-xs text-muted-foreground">{selectedModel.parameterCount} params</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={cn(
                "text-[10px] px-2 py-1 rounded-full border font-bold uppercase",
                TYPE_COLORS[selectedModel.modelType] ?? "text-muted-foreground bg-muted/20"
              )}>
                {selectedModel.modelType}
              </span>
              <span className="text-lg">{open ? "▼" : "▶"}</span>
            </div>
          </div>
        ) : (
          <span className="text-muted-foreground">Select a model...</span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute z-40 top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-lg max-h-72 overflow-y-auto"
          >
            {models.map((model) => (
              <button
                key={model.id}
                onClick={() => {
                  onChange(model.id);
                  setOpen(false);
                }}
                className="w-full p-4 text-left border-b border-slate-100 last:border-b-0 hover:bg-primary/5 transition-colors flex items-center justify-between"
              >
                <div>
                  <p className="font-bold text-slate-800">{model.name}</p>
                  <p className="text-xs text-muted-foreground">{model.parameterCount} • {model.likesCount.toLocaleString()} likes</p>
                </div>
                {selected === model.id && <span className="text-primary text-lg">✓</span>}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function BattlePage() {
  const [defender, setDefender] = useState<number | null>(null);
  const [challenger, setChallenger] = useState<number | null>(null);
  const [battleInput, setBattleInput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<TestResult[]>([]);
  const [defenderScore, setDefenderScore] = useState(0);
  const [challengerScore, setChallengerScore] = useState(0);

  const handleStartBattle = async () => {
    if (!defender || !challenger || !battleInput) return;
    
    setIsRunning(true);
    
    // Simulate battle execution
    setTimeout(() => {
      const newResult: TestResult = {
        id: results.length + 1,
        input: battleInput,
        defenderOutput: `Response from defender about: "${battleInput.substring(0, 30)}..."`,
        challengerOutput: `Response from challenger about: "${battleInput.substring(0, 30)}..."`,
        winner: Math.random() > 0.5 ? "defender" : "challenger",
        accuracy: 70 + Math.random() * 25,
      };

      const updatedResults = [...results, newResult];
      setResults(updatedResults);

      // Update scores
      let newDefenderScore = defenderScore;
      let newChallengerScore = challengerScore;

      if (newResult.winner === "defender") newDefenderScore += 1;
      else if (newResult.winner === "challenger") newChallengerScore += 1;

      setDefenderScore(newDefenderScore);
      setChallengerScore(newChallengerScore);
      setBattleInput("");
      setIsRunning(false);
    }, 2000);
  };

  const defenderModel = SAMPLE_MODELS.find(m => m.id === defender);
  const challengerModel = SAMPLE_MODELS.find(m => m.id === challenger);

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-border/50 px-4 py-4">
        <div className="flex items-center gap-3 mb-4">
          <Zap className="w-6 h-6 text-orange-500" />
          <h1 className="text-xl font-bold text-slate-800 tracking-tight">⚔️ Model Battles</h1>
        </div>
        <p className="text-sm text-muted-foreground">Compare model performance head-to-head</p>
      </div>

      <div className="p-4 space-y-6">
        {/* Model Selection Section */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="relative">
              <ModelSelector
                models={SAMPLE_MODELS}
                selected={defender}
                onChange={setDefender}
                label="🛡️ Defender"
                disabled={isRunning || results.length > 0}
              />
            </div>
            <div className="relative">
              <ModelSelector
                models={SAMPLE_MODELS.filter(m => m.id !== defender)}
                selected={challenger}
                onChange={setChallenger}
                label="⚔️ Challenger"
                disabled={isRunning || results.length > 0}
              />
            </div>
          </div>
        </div>

        {/* Battle Input */}
        {defender && challenger && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4 p-4 bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-2xl"
          >
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Test Prompt</label>
              <textarea
                value={battleInput}
                onChange={(e) => setBattleInput(e.target.value)}
                placeholder="Enter a prompt to test both models..."
                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                rows={3}
              />
            </div>

            <div className="flex gap-2">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleStartBattle}
                disabled={!battleInput || isRunning}
                className="flex-1 bg-primary text-white font-bold py-3 rounded-xl hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isRunning ? (
                  <>
                    <Zap className="w-4 h-4 animate-pulse" />
                    Running Battle...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Start Battle
                  </>
                )}
              </motion.button>
              {results.length > 0 && (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setResults([]);
                    setDefenderScore(0);
                    setChallengerScore(0);
                    setDefender(null);
                    setChallenger(null);
                  }}
                  className="px-4 py-3 bg-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-300 transition-all"
                >
                  Reset
                </motion.button>
              )}
            </div>
          </motion.div>
        )}

        {/* Score Card */}
        {results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-2 gap-4"
          >
            {/* Defender Score */}
            <div className={cn(
              "p-4 rounded-2xl border-2 transition-all",
              defenderScore > challengerScore
                ? "bg-emerald-50 border-emerald-300"
                : defenderScore === challengerScore
                ? "bg-slate-50 border-slate-200"
                : "bg-red-50 border-red-200"
            )}>
              <p className="text-xs text-slate-600 font-bold mb-1">DEFENDER</p>
              <p className="text-3xl font-bold text-slate-800">{defenderScore}</p>
              <p className="text-xs text-slate-600 mt-2">{defenderModel?.name}</p>
              {defenderScore > challengerScore && (
                <div className="mt-2 flex items-center gap-1 text-emerald-600 font-bold text-xs">
                  <Trophy className="w-3 h-3" /> Winning
                </div>
              )}
            </div>

            {/* Challenger Score */}
            <div className={cn(
              "p-4 rounded-2xl border-2 transition-all",
              challengerScore > defenderScore
                ? "bg-blue-50 border-blue-300"
                : challengerScore === defenderScore
                ? "bg-slate-50 border-slate-200"
                : "bg-slate-50 border-slate-200"
            )}>
              <p className="text-xs text-slate-600 font-bold mb-1">CHALLENGER</p>
              <p className="text-3xl font-bold text-slate-800">{challengerScore}</p>
              <p className="text-xs text-slate-600 mt-2">{challengerModel?.name}</p>
              {challengerScore > defenderScore && (
                <div className="mt-2 flex items-center gap-1 text-blue-600 font-bold text-xs">
                  <Trophy className="w-3 h-3" /> Winning
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Suggested Test Cases */}
        {defender && challenger && battleInput === "" && results.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Suggested Prompts</p>
            <div className="grid grid-cols-1 gap-2">
              {SAMPLE_TEST_CASES.map((testCase, idx) => (
                <motion.button
                  key={idx}
                  whileHover={{ scale: 1.02, x: 4 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setBattleInput(testCase)}
                  className="p-3 text-left bg-white border border-slate-200 rounded-xl hover:border-primary/30 hover:bg-primary/5 transition-all"
                >
                  <p className="text-sm font-bold text-slate-700">{testCase}</p>
                  <p className="text-xs text-muted-foreground mt-1">Click to use this prompt</p>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}

        {/* Battle Results */}
        {results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">Round Results</h2>
              <p className="text-sm text-muted-foreground">{results.length} test{results.length !== 1 ? "s" : ""}</p>
            </div>

            <div className="space-y-3">
              {results.map((result, idx) => (
                <motion.div
                  key={result.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  {/* Input */}
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <p className="text-xs font-bold text-slate-700 mb-1">PROMPT</p>
                    <p className="text-sm text-slate-600">{result.input}</p>
                  </div>

                  {/* Results Grid */}
                  <div className="grid grid-cols-2 gap-3">
                    {/* Defender */}
                    <div className={cn(
                      "p-3 rounded-xl border",
                      result.winner === "defender"
                        ? "bg-emerald-50 border-emerald-200"
                        : "bg-slate-50 border-slate-200"
                    )}>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-bold text-slate-700">DEFENDER</p>
                        {result.winner === "defender" && (
                          <Trophy className="w-4 h-4 text-emerald-600" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{result.defenderOutput}</p>
                    </div>

                    {/* Challenger */}
                    <div className={cn(
                      "p-3 rounded-xl border",
                      result.winner === "challenger"
                        ? "bg-blue-50 border-blue-200"
                        : "bg-slate-50 border-slate-200"
                    )}>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-bold text-slate-700">CHALLENGER</p>
                        {result.winner === "challenger" && (
                          <Trophy className="w-4 h-4 text-blue-600" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{result.challengerOutput}</p>
                    </div>
                  </div>

                  {/* Accuracy */}
                  <div className="flex items-center gap-2 text-xs bg-slate-100 p-2 rounded-lg">
                    <AlertCircle className="w-3 h-3 text-muted-foreground" />
                    <span className="font-medium text-slate-700">Accuracy: {result.accuracy.toFixed(1)}%</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Empty State */}
        {!defender || !challenger ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-12"
          >
            <Cpu className="w-16 h-16 mx-auto text-muted-foreground/20 mb-4" />
            <p className="text-muted-foreground font-medium">Select two models to start a battle</p>
          </motion.div>
        ) : null}
      </div>
    </div>
  );
}