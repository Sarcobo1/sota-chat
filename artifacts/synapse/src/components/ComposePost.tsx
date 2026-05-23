import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Image as LucideImage, Code2, Link, Smile, Send, Loader2, X, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCreatePost, useRequestUploadUrl } from "@workspace/api-client-react";
import { toast } from "sonner";

// Compress image to reduce upload size and improve performance
const compressImage = async (file: File, maxWidth: number = 1200, maxHeight: number = 800, quality: number = 0.8): Promise<File> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event: ProgressEvent<FileReader>) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        
        // Calculate new dimensions maintaining aspect ratio
        if (width > height) {
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = (width * maxHeight) / height;
            height = maxHeight;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const compressedFile = new File([blob], file.name, { type: 'image/jpeg' });
              resolve(compressedFile);
            } else {
              reject(new Error('Failed to compress image'));
            }
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => reject(new Error('Failed to load image'));
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
  });
};

interface ComposePostProps {
  onPostCreated?: () => void;
  initialContent?: string;
  metadata?: {
    type: "paper" | "model";
    title: string;
    url: string;
  };
}

export default function ComposePost({ onPostCreated, initialContent = "", metadata }: ComposePostProps) {
  const [content, setContent] = useState(initialContent);

  useEffect(() => {
    if (initialContent) {
      setContent(initialContent);
      setFocused(true);
    }
  }, [initialContent]);
  const [focused, setFocused] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const { mutate: createPost, isPending: isPostPending } = useCreatePost();
  const { mutateAsync: requestUploadUrl } = useRequestUploadUrl();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Check file size - max 5MB before compression
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image must be less than 5MB");
        return;
      }
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const removeImage = () => {
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async () => {
    if (!content.trim() || isPostPending || isUploading) return;
    
    let uploadedImageUrl = null;

    try {
      if (selectedFile) {
        setIsUploading(true);
        toast.loading("Uploading image...");
        
        // Use server-side upload to avoid CORS issues
        const formData = new FormData();
        formData.append("file", selectedFile);
        
        const uploadRes = await fetch("/api/storage/uploads/image", {
          method: "POST",
          body: selectedFile,
        }).catch((err) => {
          console.error("Fetch error:", err);
          throw new Error(`Network error: ${err.message}. Please check your connection and try again.`);
        });

        if (!uploadRes.ok) {
          const errorText = await uploadRes.text().catch(() => "Unknown error");
          throw new Error(`Upload failed (${uploadRes.status}): ${errorText}`);
        }
        
        const result = await uploadRes.json();
        uploadedImageUrl = result.url;
      }

      // compute tags: prefer explicit input, otherwise parse from content
      const parsedTags = Array.from(new Set([
        ...((tagInput || "").split(",").map(t => t.trim()).filter(Boolean)),
        ...(Array.from(new Set((content.match(/#[\\p{L}0-9_]+/gu) || []).map(s => s.replace(/^#/, '').toLowerCase()))))
      ].map(t => t.toLowerCase())));

      // 3. Create post
      createPost(
        { 
          data: { 
            postType: uploadedImageUrl ? "image" : "text", 
            content: content.trim(),
            imageUrl: uploadedImageUrl,
            metadata: metadata as any,
            tags: parsedTags
          } as any
        },
        {
          onSuccess: () => {
            setContent("");
            removeImage();
            if (textareaRef.current) {
              textareaRef.current.style.height = "auto";
            }
            onPostCreated?.();
            toast.success("Post published!");
          },
        }
      );
    } catch (err) {
      console.error(err);
      const errorMsg = err instanceof Error ? err.message : "Failed to upload image or publish post";
      if (errorMsg.includes("Network error")) {
        toast.error("Network error: Please check your connection and try again.");
      } else if (errorMsg.includes("Upload failed")) {
        toast.error("Image upload failed. The server may be down, please try again.");
      } else {
        toast.error(errorMsg);
      }
    } finally {
      setIsUploading(false);
    }
  };

  const [showCodeInput, setShowCodeInput] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [codeValue, setCodeValue] = useState("");
  const [linkUrl, setLinkUrl] = useState("https://");
  const [linkText, setLinkText] = useState("");
  const [tagInput, setTagInput] = useState("");

  const addCode = () => {
    if (codeValue.trim()) {
      setContent(prev => prev + (prev.endsWith("\n") ? "" : "\n") + "```\n" + codeValue + "\n```\n");
      setCodeValue("");
      setShowCodeInput(false);
    }
  };

  const addLink = () => {
    if (linkUrl.trim() && linkText.trim()) {
      setContent(prev => prev + ` [${linkText}](${linkUrl}) `);
      setLinkUrl("https://");
      setLinkText("");
      setShowLinkInput(false);
    }
  };

  const autoResize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 400)}px`;
  };

  const isPending = isPostPending || isUploading;

  return (
    <div className="flex flex-col h-full min-h-[220px] sm:min-h-0 bg-background text-foreground">
      {/* Scrollable Main Area */}
      <div className="flex-1 overflow-y-auto px-4 py-2 sm:py-3 no-scrollbar space-y-3 sm:space-y-4">
        <div className="flex gap-3 sm:gap-4">
          <div className="hidden sm:flex w-11 h-11 rounded-full bg-gradient-to-br from-primary to-[#ff9a9e] items-center justify-center text-white text-sm font-bold shrink-0 shadow-md">
            AI
          </div>
          <div className="sm:hidden w-8 h-8 rounded-full bg-gradient-to-br from-primary to-[#ff9a9e] flex items-center justify-center text-white text-[10px] font-bold shrink-0">
            AI
          </div>

          <div className="flex-1 min-w-0">
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => { setContent(e.target.value); autoResize(); }}
              onFocus={() => setFocused(true)}
              placeholder="Share your thoughts..."
              rows={4}
              className="w-full bg-transparent text-foreground placeholder:text-muted-foreground resize-none focus:outline-none text-base sm:text-lg leading-relaxed py-1 min-h-[80px] sm:min-h-[120px]"
            />

            {metadata && (
              <div className="my-4 p-4 bg-primary/5 rounded-2xl border border-primary/20 shadow-sm relative group/card">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    {metadata.type === "paper" ? <BookOpen className="w-4 h-4 text-primary" /> : <Code2 className="w-4 h-4 text-primary" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold text-slate-800 leading-tight mb-1">{metadata.title}</h4>
                    <p className="text-[10px] text-primary font-medium truncate">{metadata.url}</p>
                  </div>
                </div>
              </div>
            )}

            <AnimatePresence>
              {showCodeInput && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="my-2 p-3 bg-slate-900 rounded-xl border border-slate-800 shadow-inner"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Code Snippet</span>
                    <button onClick={() => setShowCodeInput(false)} className="text-slate-400 hover:text-white"><X className="w-3.5 h-3.5"/></button>
                  </div>
                  <textarea
                    autoFocus
                    value={codeValue}
                    onChange={(e) => setCodeValue(e.target.value)}
                    placeholder="Paste your code here..."
                    className="w-full bg-transparent text-emerald-400 font-mono text-xs focus:outline-none min-h-[100px] resize-none"
                  />
                  <div className="flex justify-end mt-2">
                    <button 
                      onClick={addCode}
                      className="px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded-lg text-[10px] font-bold hover:bg-emerald-500/30 transition-colors"
                    >
                      Insert Code
                    </button>
                  </div>
                </motion.div>
              )}

              {showLinkInput && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="my-2 p-3 bg-primary/5 rounded-xl border border-primary/20 shadow-sm"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-primary uppercase tracking-wider">Add Link</span>
                    <button onClick={() => setShowLinkInput(false)} className="text-muted-foreground hover:text-primary"><X className="w-3.5 h-3.5"/></button>
                  </div>
                  <div className="flex flex-col gap-2">
                    <input
                      autoFocus
                      value={linkText}
                      onChange={(e) => setLinkText(e.target.value)}
                      placeholder="Link text (e.g. GitHub Repository)"
                      className="w-full bg-white/50 border-none focus:ring-1 focus:ring-primary/30 rounded-lg px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground"
                    />
                    <input
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="URL (https://...)"
                      className="w-full bg-white/50 border-none focus:ring-1 focus:ring-primary/30 rounded-lg px-3 py-1.5 text-xs text-primary font-medium"
                    />
                  </div>
                  <div className="flex justify-end mt-2">
                    <button 
                      onClick={addLink}
                      className="px-3 py-1 bg-primary text-white rounded-lg text-[10px] font-bold hover:bg-primary/90 transition-colors"
                    >
                      Add Link
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {previewUrl && (
              <div className="relative mt-3 mb-2 rounded-xl overflow-hidden border border-border group bg-muted/40 flex justify-center max-h-48">
                <img src={previewUrl} alt="Preview" className="max-w-sm max-h-48 object-contain" />
                <button
                  onClick={removeImage}
                  className="absolute top-1 right-1 p-1.5 bg-black/60 text-white rounded-full hover:bg-black/80 transition-colors opacity-0 group-hover:opacity-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept="image/*"
              className="hidden"
            />
          </div>
        </div>
      </div>

      {/* Bottom Sticky Toolbar */}
      <AnimatePresence>
        {(focused || content.length > 0 || selectedFile || showCodeInput || showLinkInput) && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="flex flex-col gap-2 sm:gap-3 p-3 sm:p-4 bg-background border-t border-border/40 sticky bottom-0 z-20 shrink-0"
          >
            {/* Tag and tools controls line */}
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between w-full">
              <div className="flex items-center justify-between w-full gap-2">
                <div className="flex items-center gap-1 relative">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className={cn(
                      "w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all",
                      selectedFile && "text-primary bg-primary/10"
                    )}
                  >
                    <LucideImage className="w-4.5 h-4.5" />
                  </button>
                  
                  <button
                    onClick={() => { setShowCodeInput(!showCodeInput); setShowLinkInput(false); }}
                    className={cn(
                      "w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all",
                      showCodeInput && "text-primary bg-primary/10"
                    )}
                  >
                    <Code2 className="w-4.5 h-4.5" />
                  </button>

                  <button
                    onClick={() => { setShowLinkInput(!showLinkInput); setShowCodeInput(false); }}
                    className={cn(
                      "w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all",
                      showLinkInput && "text-primary bg-primary/10"
                    )}
                  >
                    <Link className="w-4.5 h-4.5" />
                  </button>

                  <div className="relative group">
                    <button
                      type="button"
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all"
                    >
                      <Smile className="w-4.5 h-4.5" />
                    </button>
                    <div className="absolute bottom-full left-0 mb-2 p-2 bg-white border border-border rounded-xl shadow-xl hidden group-hover:grid grid-cols-4 gap-1 z-50">
                      {["😊", "🚀", "🔥", "✨", "🤖", "💡", "📦", "💻"].map(emoji => (
                        <button
                          key={emoji}
                          onClick={() => setContent(prev => prev + emoji)}
                          className="w-8 h-8 hover:bg-primary/5 rounded flex items-center justify-center text-lg animate-in fade-in-50 duration-100"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex-1 max-w-[180px] min-w-[120px] ml-2">
                  <input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="#tags, comma separated"
                    className="w-full text-xs px-2.5 py-1.5 rounded-xl bg-muted/20 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/20"
                  />
                </div>

                <div className="flex items-center gap-2.5 ml-2">
                  {content.length > 0 && (
                    <span className={cn(
                      "text-xs tabular-nums font-semibold",
                      content.length > 240 ? "text-destructive" : "text-muted-foreground"
                    )}>
                      {280 - content.length}
                    </span>
                  )}
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleSubmit}
                    disabled={(!content.trim() && !selectedFile) || content.length > 280 || isPending}
                    className="flex items-center gap-1.5 px-4.5 py-2 rounded-full bg-primary text-white text-sm font-black shadow-lg shadow-primary/20 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-primary/90 transition-all"
                  >
                    {isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    {isPending ? (isUploading ? "Uploading…" : "Posting…") : "Post"}
                  </motion.button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
