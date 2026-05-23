import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Loader2, AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";

interface ModelCapabilities {
  quantization?: "4-bit" | "8-bit" | "16-bit" | "fp32" | "mixed";
  contextLength?: number;
  maxTokens?: number;
  supportedFormats?: string[];
}

interface AddModelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function AddModelModal({ isOpen, onClose, onSuccess }: AddModelModalProps) {
  const [step, setStep] = useState<"form" | "validating" | "success">("form");
  const [showApiKey, setShowApiKey] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    apiUrl: "",
    apiKey: "",
    rateLimitPerMinute: 60,
    rateLimitPerHour: 3600,
  });

  const [detectedCapabilities, setDetectedCapabilities] = useState<any>(null);
  const [validationError, setValidationError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError("");
    setIsSubmitting(true);
    setStep("validating");

    try {
      const response = await fetch("/api/models/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        setValidationError(data.error || "Failed to submit model");
        setStep("form");
        setIsSubmitting(false);
        return;
      }

      // Show detected capabilities
      setDetectedCapabilities(data);
      setStep("success");
      
      setTimeout(() => {
        toast.success("Model added to your profile! 🎉");
        handleClose();
        onSuccess?.();
      }, 3000);

    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Network error");
      setStep("form");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setStep("form");
    setFormData({
      name: "",
      description: "",
      apiUrl: "",
      apiKey: "",
      rateLimitPerMinute: 60,
      rateLimitPerHour: 3600,
    });
    setDetectedCapabilities(null);
    setValidationError("");
    onClose();
  };

  const isFormValid = formData.name && formData.description && formData.apiUrl && 
                     formData.rateLimitPerMinute > 0 && formData.rateLimitPerHour > 0;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto rounded-3xl bg-background p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">
            Add Your Model
          </DialogTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Share your AI model with the community. API key is securely stored.
          </p>
        </DialogHeader>

        <AnimatePresence mode="wait">
          {step === "form" && (
            <motion.form
              key="form"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              onSubmit={handleSubmit}
              className="space-y-4 py-4"
            >
              {/* Model Name */}
              <div className="grid gap-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Model Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., My Fine-tuned Llama"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                />
              </div>

              {/* Description */}
              <div className="grid gap-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Description *
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="What does your model do? What's it fine-tuned for?"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[80px] resize-none"
                />
              </div>

              {/* API Endpoint URL */}
              <div className="grid gap-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>API Endpoint URL *</span>
                  <span className="text-[9px] font-normal text-muted-foreground">Must be accessible</span>
                </label>
                <input
                  type="url"
                  value={formData.apiUrl}
                  onChange={(e) => setFormData({ ...formData, apiUrl: e.target.value })}
                  placeholder="https://api.example.com/v1/completions"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                />
                <p className="text-[10px] text-muted-foreground">
                  We'll test this endpoint to detect your model's capabilities (quantization format, context length, etc.)
                </p>
              </div>

              {/* API Key */}
              <div className="grid gap-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>API Key</span>
                  <span className="text-[9px] font-normal text-emerald-600">🔒 Encrypted</span>
                </label>
                <div className="relative">
                  <input
                    type={showApiKey ? "text" : "password"}
                    value={formData.apiKey}
                    onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
                    placeholder="Leave empty if not required"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-4 py-2.5 pr-10 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Rate Limits */}
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Requests/Min
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.rateLimitPerMinute}
                    onChange={(e) => setFormData({ ...formData, rateLimitPerMinute: Math.max(1, Number(e.target.value)) })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                  />
                </div>
                <div className="grid gap-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Requests/Hour
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.rateLimitPerHour}
                    onChange={(e) => setFormData({ ...formData, rateLimitPerHour: Math.max(1, Number(e.target.value)) })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                  />
                </div>
              </div>

              {/* Error Display */}
              {validationError && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex gap-3 p-3 bg-destructive/10 border border-destructive/20 rounded-xl"
                >
                  <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                  <p className="text-xs text-destructive">{validationError}</p>
                </motion.div>
              )}

              <DialogFooter>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-border text-foreground hover:bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isFormValid || isSubmitting}
                  className="px-6 py-2 bg-primary text-white font-bold rounded-xl text-xs hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  Validate & Add Model
                </button>
              </DialogFooter>
            </motion.form>
          )}

          {step === "validating" && (
            <motion.div
              key="validating"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-12 gap-4"
            >
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
              <div className="text-center">
                <p className="text-sm font-bold text-foreground mb-1">Testing API Endpoint</p>
                <p className="text-xs text-muted-foreground">Detecting model capabilities...</p>
              </div>
            </motion.div>
          )}

          {step === "success" && detectedCapabilities && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="py-6 space-y-4"
            >
              <div className="flex justify-center">
                <motion.div
                  animate={{ scale: [1, 1.1, 1] }}
                  transition={{ duration: 0.5 }}
                  className="text-center"
                >
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
                </motion.div>
              </div>

              <div className="text-center mb-6">
                <h3 className="text-base font-bold text-foreground mb-1">Model Added Successfully! 🎉</h3>
                <p className="text-xs text-muted-foreground">Your model is now on your profile</p>
              </div>

              {/* Detected Capabilities */}
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">Auto-Detected Capabilities</h4>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-border/30">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">Base Model</p>
                    <p className="text-sm font-bold text-foreground truncate">{detectedCapabilities.baseModel}</p>
                  </div>

                  <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-border/30">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">Quantization</p>
                    <p className="text-sm font-bold text-primary">{detectedCapabilities.capabilities.quantization || "Unknown"}</p>
                  </div>

                  {detectedCapabilities.capabilities.contextLength && (
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-border/30">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">Context Length</p>
                      <p className="text-sm font-bold text-foreground">{detectedCapabilities.capabilities.contextLength.toLocaleString()} tokens</p>
                    </div>
                  )}

                  {detectedCapabilities.capabilities.maxTokens && (
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-border/30">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-1">Max Tokens</p>
                      <p className="text-sm font-bold text-foreground">{detectedCapabilities.capabilities.maxTokens.toLocaleString()}</p>
                    </div>
                  )}
                </div>

                {/* Rate Limit Config */}
                <div className="pt-3 border-t border-border/30">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-2">Rate Limits</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="text-xs">
                      <span className="text-muted-foreground">Per Minute:</span>
                      <p className="font-bold text-foreground">{detectedCapabilities.rateLimitConfig.requestsPerMinute}</p>
                    </div>
                    <div className="text-xs">
                      <span className="text-muted-foreground">Per Hour:</span>
                      <p className="font-bold text-foreground">{detectedCapabilities.rateLimitConfig.requestsPerHour}</p>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-center text-[10px] text-muted-foreground italic">
                Your model details are now visible on your profile. Other users can see and benchmark against your model!
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
