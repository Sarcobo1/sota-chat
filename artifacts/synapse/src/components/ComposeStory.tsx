import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Image, Send, Loader2, X, Type, Upload, Zap } from "lucide-react";
import { useCreateStory, useGetStoryUploadUrl } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface ComposeStoryProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStoryCreated?: () => void;
  initialData?: {
    title: string;
    url: string;
    comment?: string;
  };
}

export default function ComposeStory({ open, onOpenChange, onStoryCreated, initialData }: ComposeStoryProps) {
  const [content, setContent] = useState("");

  // Update content when initialData changes
  useEffect(() => {
    if (initialData?.title) {
      setContent(initialData.comment || "");
    }
  }, [initialData]);
  const [mediaUrl, setMediaUrl] = useState("");
  const [storyType, setStoryType] = useState<"text" | "image">("text");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const { mutate: createStory, isPending: isStoryPending } = useCreateStory();
  const { mutateAsync: getUploadUrl } = useGetStoryUploadUrl();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setMediaUrl(URL.createObjectURL(file));
    }
  };

  const clearImage = () => {
    setSelectedFile(null);
    setMediaUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async () => {
    if (storyType === "text" && !content.trim()) return;
    if (storyType === "image" && !mediaUrl) return;
    if (isStoryPending || isUploading) return;

    let finalMediaUrl = mediaUrl;

    try {
      if (storyType === "image" && selectedFile) {
        setIsUploading(true);
        // 1. Get upload URL
        const { uploadUrl, publicUrl } = await getUploadUrl({
          data: { mimeType: selectedFile.type }
        });

        // 2. Upload to B2
        const uploadRes = await fetch(uploadUrl, {
          method: "PUT",
          body: selectedFile,
          headers: { "Content-Type": selectedFile.type }
        });

        if (!uploadRes.ok) throw new Error("Upload failed");
        finalMediaUrl = publicUrl;
      }

      createStory(
        {
          data: {
            storyType: storyType,
            mediaType: storyType,
            mediaUrl: storyType === "image" ? finalMediaUrl : undefined,
            caption: storyType === "text" ? content.trim() : undefined,
          },
        },
        {
          onSuccess: () => {
            setContent("");
            clearImage();
            onOpenChange(false);
            onStoryCreated?.();
            toast.success("Story shared!");
          },
        }
      );
    } catch (err) {
      console.error(err);
      toast.error("Failed to share story");
    } finally {
      setIsUploading(false);
    }
  };

  const isPending = isStoryPending || isUploading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[92%] sm:max-w-[425px] rounded-2xl bg-background border-border/50 max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
        <DialogHeader className="pb-1">
          <DialogTitle className="text-base sm:text-lg font-extrabold">Create Story</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-2 sm:py-4">
          <div className="flex gap-2 p-1 bg-muted/50 rounded-lg w-fit">
            <button
              onClick={() => setStoryType("text")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                storyType === "text" ? "bg-background shadow-sm text-primary animate-in fade-in-50 duration-200" : "text-muted-foreground hover:text-slate-800"
              }`}
            >
              <Type className="w-3.5 h-3.5 inline-block mr-1.5" />
              Text
            </button>
            <button
              onClick={() => setStoryType("image")}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                storyType === "image" ? "bg-background shadow-sm text-primary animate-in fade-in-50 duration-200" : "text-muted-foreground hover:text-slate-800"
              }`}
            >
              <Image className="w-3.5 h-3.5 inline-block mr-1.5" />
              Image
            </button>
          </div>

          {storyType === "text" ? (
            <div className="relative aspect-[9/15] sm:aspect-[9/16] w-full max-w-[240px] sm:max-w-[280px] mx-auto rounded-3xl bg-gradient-to-br from-primary via-[#ff9a9e] to-[#ffccd5] p-5 sm:p-6 flex flex-col items-center justify-center overflow-hidden shadow-xl shadow-primary/10">
              {initialData && (
                <div className="w-full bg-white/20 backdrop-blur-md rounded-2xl p-2.5 sm:p-3 border border-white/30 mb-4 sm:mb-6 animate-in fade-in slide-in-from-top-4 duration-500">
                  <div className="flex items-center gap-2 mb-1">
                    <Zap className="w-3.5 h-3.5 text-white animate-pulse" />
                    <span className="text-[9px] font-bold text-white uppercase tracking-widest">New Paper</span>
                  </div>
                  <h4 className="text-xs font-bold text-white leading-tight line-clamp-2">{initialData.title}</h4>
                </div>
              )}
              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={initialData ? "Add your thoughts on this paper..." : "What's on your mind?"}
                className="w-full bg-transparent text-white text-base sm:text-lg font-bold text-center placeholder:text-white/60 resize-none focus:outline-none"
                rows={5}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div 
                onClick={() => !mediaUrl && fileInputRef.current?.click()}
                className={cn(
                  "relative aspect-[9/15] sm:aspect-[9/16] w-full max-w-[170px] sm:max-w-[200px] mx-auto rounded-2xl bg-muted border-2 border-dashed border-border/50 flex items-center justify-center overflow-hidden transition-colors cursor-pointer",
                  !mediaUrl && "hover:bg-muted/80 hover:border-primary/50"
                )}
              >
                {mediaUrl ? (
                  <>
                    <img src={mediaUrl} alt="Preview" className="w-full h-full object-cover animate-in fade-in duration-300" />
                    <button 
                      onClick={(e) => { e.stopPropagation(); clearImage(); }}
                      className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-full text-white hover:bg-black/85 transition-colors shadow-md"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <div className="text-center p-4">
                    <Upload className="w-7 h-7 text-muted-foreground mx-auto mb-1.5 opacity-55" />
                    <p className="text-[11px] text-muted-foreground font-semibold">Tap to upload image</p>
                  </div>
                )}
              </div>
              
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/*"
                className="hidden"
              />

              {!selectedFile && (
                <input
                  type="text"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="Or enter image URL..."
                  className="w-full bg-card border border-border rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all font-medium"
                />
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleSubmit}
            disabled={isPending || (storyType === "text" && !content.trim()) || (storyType === "image" && !mediaUrl)}
            className="flex items-center gap-2 px-5 py-2 sm:px-6 sm:py-2.5 rounded-full bg-primary text-white text-xs sm:text-sm font-black disabled:opacity-50 sota-glow-purple transition-all"
          >
            {isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            {isPending ? (isUploading ? "Uploading..." : "Sharing...") : "Share to Story"}
          </motion.button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
