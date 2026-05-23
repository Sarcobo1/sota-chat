import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useUpdateMyProfile, useGetMe } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { 
  Cpu, Code2, Rocket, Globe, 
  ChevronRight, ChevronLeft, Check,
  Loader2, Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    id: "specialization",
    title: "Sizning mutaxassisligingiz?",
    description: "Sizning asosiy yo'nalishingiz nima? (Masalan: AI injener, Ma'lumotlar olimi, Frontend dasturchi)",
    icon: Cpu,
    placeholder: "AI Research Engineer"
  },
  {
    id: "techStack",
    title: "Texnologiyalar",
    description: "Qaysi texnologiyalar bilan ko'proq ishlaysiz? (Masalan: Python, PyTorch, React, SQL)",
    icon: Code2,
    placeholder: "Python, PyTorch, Transformers, FastAPI"
  },
  {
    id: "interests",
    title: "Loyiha va Qiziqishlar",
    description: "Hozirda qanday loyiha ustida ishlayapsiz yoki nimalarga qiziqasiz?",
    icon: Rocket,
    placeholder: "LLMlarni optimallashtirish va agentlar yaratish ustida ishlayapman."
  },
  {
    id: "website",
    title: "Veb-sayt",
    description: "Sizning shaxsiy veb-saytingiz yoki portfoliongiz bormi?",
    icon: Globe,
    placeholder: "https://yourwebsite.com"
  },
  {
    id: "status",
    title: "Hozirgi Holatingiz",
    description: "Profilingizda ko'rsatiladigan holat emojisi va matnini kiriting (Masalan: 🚀 kod yozishda, ☕ choy ichmoqda)",
    icon: Sparkles,
    placeholder: "SOTA Chat platformasida!"
  }
];

export default function OnboardingPage() {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState({
    specialization: "",
    techStack: "",
    interests: "",
    website: "",
    statusEmoji: "💻",
    statusText: ""
  });
  const [, setLocation] = useLocation();
  const { mutate: updateProfile, isPending } = useUpdateMyProfile();
  const { refetch: refetchUser } = useGetMe();

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleComplete = () => {
    const generatedBio = `${formData.specialization}. ${formData.interests}. Stack: ${formData.techStack}`.trim();

    updateProfile({
      data: {
        bio: generatedBio,
        websiteUrl: formData.website || null,
        hasCompletedOnboarding: true,
        specialization: formData.techStack.split(',').map(s => s.trim()),
        statusEmoji: formData.statusEmoji,
        statusText: formData.statusText
      } as any
    }, {
      onSuccess: async () => {
        await refetchUser();
        toast.success("Xush kelibsiz! Profilingiz tayyor.");
        setLocation("/");
      },
      onError: (err) => {
        toast.error("Xatolik yuz berdi. Iltimos qaytadan urunib ko'ring.");
        console.error(err);
      }
    });
  };

  const progress = ((currentStep + 1) / STEPS.length) * 100;
  const activeStep = STEPS[currentStep];

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#fafafa] p-4 relative overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[100px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent/5 rounded-full blur-[100px]" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl bg-white rounded-[40px] shadow-[0_20px_60px_rgba(0,0,0,0.05)] border border-border/50 overflow-hidden relative z-10"
      >
        {/* Progress Bar */}
        <div className="h-1.5 w-full bg-muted/30">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            className="h-full bg-primary sota-glow-purple"
          />
        </div>

        <div className="p-8 md:p-12">
          {/* Header */}
          <div className="mb-10 text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <activeStep.icon className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-3">{activeStep.title}</h2>
            <p className="text-muted-foreground text-sm leading-relaxed">{activeStep.description}</p>
          </div>

          {/* Form Area */}
          <div className="min-h-[140px] flex items-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="w-full"
              >
                {activeStep.id === 'interests' ? (
                  <textarea
                    value={formData[activeStep.id as keyof typeof formData]}
                    onChange={(e) => setFormData({ ...formData, [activeStep.id]: e.target.value })}
                    placeholder={activeStep.placeholder}
                    className="w-full bg-muted/30 border border-border rounded-2xl px-6 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all min-h-[120px] resize-none"
                    autoFocus
                  />
                ) : activeStep.id === 'status' ? (
                  <div className="grid grid-cols-[80px_1fr] gap-4 w-full">
                    <select
                      value={formData.statusEmoji}
                      onChange={(e) => setFormData({ ...formData, statusEmoji: e.target.value })}
                      className="bg-muted/30 border border-border rounded-2xl px-4 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 text-center font-bold"
                    >
                      <option value="💻">💻</option>
                      <option value="🚀">🚀</option>
                      <option value="🤖">🤖</option>
                      <option value="🧠">🧠</option>
                      <option value="⚡">⚡</option>
                      <option value="🔥">🔥</option>
                      <option value="📅">📅</option>
                      <option value="☕">☕</option>
                    </select>
                    <input
                      type="text"
                      value={formData.statusText}
                      onChange={(e) => setFormData({ ...formData, statusText: e.target.value })}
                      placeholder={activeStep.placeholder}
                      className="w-full bg-muted/30 border border-border rounded-2xl px-6 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all font-semibold"
                      autoFocus
                      onKeyDown={(e) => e.key === 'Enter' && handleNext()}
                    />
                  </div>
                ) : (
                  <input
                    type={activeStep.id === 'website' ? 'url' : 'text'}
                    value={formData[activeStep.id as keyof typeof formData]}
                    onChange={(e) => setFormData({ ...formData, [activeStep.id]: e.target.value })}
                    placeholder={activeStep.placeholder}
                    className="w-full bg-muted/30 border border-border rounded-2xl px-6 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                    autoFocus
                    onKeyDown={(e) => e.key === 'Enter' && formData[activeStep.id as keyof typeof formData] && handleNext()}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Actions */}
          <div className="mt-12 flex items-center justify-between gap-4">
            <button
              onClick={handleBack}
              disabled={currentStep === 0 || isPending}
              className={cn(
                "flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all",
                currentStep === 0 ? "opacity-0 pointer-events-none" : "text-muted-foreground hover:bg-muted"
              )}
            >
              <ChevronLeft className="w-4 h-4" />
              Orqaga
            </button>

            <button
              onClick={handleNext}
              disabled={isPending || (currentStep < STEPS.length - 1 && activeStep.id !== 'status' && !formData[activeStep.id as keyof typeof formData])}
              className={cn(
                "flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-bold transition-all sota-glow-purple",
                "bg-primary text-white hover:bg-primary/90 disabled:opacity-50"
              )}
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saqlanmoqda...
                </>
              ) : currentStep === STEPS.length - 1 ? (
                <>
                  <Check className="w-4 h-4" />
                  Tayyor
                </>
              ) : (
                <>
                  Davom etish
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer info */}
        <div className="px-8 pb-8 text-center">
          <div className="flex items-center justify-center gap-2 text-[10px] uppercase tracking-widest font-bold text-muted-foreground/40">
            <Sparkles className="w-3 h-3" />
            Bio ma'lumotlar asosida avtomatik yaratiladi
          </div>
        </div>
      </motion.div>
    </div>
  );
}
