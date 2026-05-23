import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useUpdateMyProfile } from "@workspace/api-client-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Zap, Target, Rocket, Sparkles, Brain } from "lucide-react";

interface OnboardingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function OnboardingModal({ open, onOpenChange }: OnboardingModalProps) {
  const [step, setStep] = useState(1);
  const [role, setRole] = useState<string | null>(null);
  const [goal, setGoal] = useState<string | null>(null);
  const { mutate: updateProfile, isPending } = useUpdateMyProfile();

  const handleComplete = () => {
    updateProfile({
      data: {
        specialization: role === "creator" ? ["AI Creator"] : ["AI Enthusiast"],
        hasCompletedOnboarding: true,
        bio: `I am an ${role === "creator" ? "AI Creator" : "AI Enthusiast"} looking to ${goal}.`
      }
    } as any, {
      onSuccess: () => {
        toast.success("Welcome to SOTA Chat! 🚀");
        onOpenChange(false);
      },
      onError: () => {
        toast.error("Failed to save your preferences. Please try again.");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] p-0 border-none bg-background sm:rounded-3xl overflow-hidden shadow-2xl">
        <div className="relative p-8 text-center overflow-hidden">
          {/* Background decoration */}
          <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-primary/5 to-accent/5 -z-10" />
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-accent/10 rounded-full blur-3xl" />

          <AnimatePresence mode="wait">
            {step === 1 ? (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <Brain className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold tracking-tight mb-2">Welcome to SOTA Chat</h2>
                  <p className="text-muted-foreground text-sm">Tell us a bit about yourself to personalize your experience.</p>
                </div>

                <div className="grid grid-cols-1 gap-4 pt-4">
                  <button
                    onClick={() => { setRole("creator"); setStep(2); }}
                    className={cn(
                      "flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left group",
                      "hover:border-primary/50 hover:bg-primary/5",
                      "border-border/50 bg-white"
                    )}
                  >
                    <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Rocket className="w-6 h-6 text-orange-600" />
                    </div>
                    <div>
                      <p className="font-bold">I build AI models</p>
                      <p className="text-xs text-muted-foreground">I'm a researcher, engineer, or enthusiast creating ML projects.</p>
                    </div>
                  </button>

                  <button
                    onClick={() => { setRole("enthusiast"); setStep(2); }}
                    className={cn(
                      "flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left group",
                      "hover:border-primary/50 hover:bg-primary/5",
                      "border-border/50 bg-white"
                    )}
                  >
                    <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Zap className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-bold">I'm just curious</p>
                      <p className="text-xs text-muted-foreground">I want to stay updated and explore what others are building.</p>
                    </div>
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="w-16 h-16 bg-accent/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <Target className="w-8 h-8 text-accent" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold tracking-tight mb-2">What's your main goal?</h2>
                  <p className="text-muted-foreground text-sm">We'll tailor your feed based on your interests.</p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  {[
                    "Learn New Tech",
                    "Network with Pros",
                    "Showcase Work",
                    "Find Jobs",
                    "Collaborate",
                    "Just Exploring"
                  ].map((g) => (
                    <button
                      key={g}
                      onClick={() => setGoal(g)}
                      className={cn(
                        "p-3 rounded-xl border text-xs font-bold transition-all",
                        goal === g ? "bg-primary text-white border-primary shadow-lg shadow-primary/20 scale-105" : "bg-white border-border/50 hover:border-primary/30"
                      )}
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <div className="flex gap-3 pt-6">
                  <button
                    onClick={() => setStep(1)}
                    className="flex-1 py-3 rounded-xl border border-border font-bold text-sm hover:bg-muted/50 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleComplete}
                    disabled={!goal || isPending}
                    className="flex-1 py-3 rounded-xl bg-primary text-white font-bold text-sm shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isPending ? "Setting up..." : (
                      <>
                        Get Started
                        <Sparkles className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
}
