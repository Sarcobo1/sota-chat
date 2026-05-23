import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ChevronRight, BadgeCheck } from "lucide-react";
import type { UserStories, Story } from "@workspace/api-client-react";

interface StoryViewerProps {
  userStories: UserStories[];
  initialUserIndex: number;
  onClose: () => void;
}

const STORY_DURATION = 5000;

export default function StoryViewer({ userStories, initialUserIndex, onClose }: StoryViewerProps) {
  const [userIndex, setUserIndex] = useState(initialUserIndex);
  const [storyIndex, setStoryIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);

  const currentUserStory = userStories[userIndex];
  const currentStory: Story | undefined = currentUserStory?.stories[storyIndex];

  const goNext = useCallback(() => {
    const stories = currentUserStory?.stories ?? [];
    if (storyIndex < stories.length - 1) {
      setStoryIndex((i) => i + 1);
      setProgress(0);
    } else if (userIndex < userStories.length - 1) {
      setUserIndex((i) => i + 1);
      setStoryIndex(0);
      setProgress(0);
    } else {
      onClose();
    }
  }, [storyIndex, userIndex, currentUserStory, userStories, onClose]);

  const goPrev = () => {
    if (storyIndex > 0) {
      setStoryIndex((i) => i - 1);
      setProgress(0);
    } else if (userIndex > 0) {
      setUserIndex((i) => i - 1);
      setStoryIndex(0);
      setProgress(0);
    }
  };

  useEffect(() => {
    if (paused) return;
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          goNext();
          return 0;
        }
        return p + (100 / (STORY_DURATION / 100));
      });
    }, 100);
    return () => clearInterval(interval);
  }, [paused, goNext]);

  useEffect(() => {
    setProgress(0);
  }, [storyIndex, userIndex]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [goNext, onClose]);

  if (!currentStory || !currentUserStory) return null;

  const user = currentUserStory.user;
  const stories = currentUserStory.stories;
  const ago = getTimeAgo(currentStory.createdAt);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="relative w-full max-w-[400px] h-full max-h-[85vh] md:h-[80vh] rounded-2xl overflow-hidden shadow-2xl"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={() => setPaused(true)}
          onMouseUp={() => setPaused(false)}
          onTouchStart={() => setPaused(true)}
          onTouchEnd={() => setPaused(false)}
        >
          {/* Story image / background */}
          <div className="absolute inset-0 flex items-center justify-center">
            {currentStory.mediaUrl ? (
              <img
                key={currentStory.id}
                src={currentStory.mediaUrl}
                alt={currentStory.caption ?? "Story"}
                className="w-full h-full object-cover absolute inset-0"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-700 flex flex-col items-center justify-center p-8 text-center select-none">
                <p className="text-white text-xl md:text-2xl font-black tracking-tight leading-relaxed drop-shadow-lg max-w-[90%] font-sans whitespace-pre-wrap">
                  {currentStory.caption}
                </p>
              </div>
            )}
          </div>

          {/* Gradient overlays */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/40 pointer-events-none" />

          {/* Progress bars */}
          <div className="absolute top-3 left-3 right-3 flex gap-1 z-10">
            {stories.map((_, i) => (
              <div key={i} className="flex-1 h-0.5 rounded-full bg-white/30 overflow-hidden">
                <motion.div
                  className="h-full bg-white rounded-full"
                  style={{
                    width: i < storyIndex ? "100%" : i === storyIndex ? `${progress}%` : "0%",
                  }}
                />
              </div>
            ))}
          </div>

          {/* Author header */}
          <div className="absolute top-8 left-3 right-3 flex items-center gap-2.5 z-10">
            <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-white/80 shrink-0">
              {user.avatarUrl ? (
                <img src={user.avatarUrl || undefined} alt={user.displayName || "user"} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-purple-500 to-cyan-500 flex items-center justify-center text-white font-bold text-sm">
                  {(user.displayName || user.username || "U")[0]?.toUpperCase()}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-white font-semibold text-sm truncate">{user.displayName || user.username}</span>
                {user.isVerified && <BadgeCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
              </div>
              <span className="text-white/60 text-xs">{ago}</span>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/30 flex items-center justify-center text-white hover:bg-black/50 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Caption */}
          {currentStory.caption && currentStory.mediaUrl && (
            <div className="absolute bottom-6 left-4 right-4 z-10">
              <p className="text-white text-sm font-medium text-center drop-shadow-lg">
                {currentStory.caption}
              </p>
            </div>
          )}

          {/* Tap zones */}
          <button
            className="absolute left-0 top-0 w-1/3 h-full z-20 cursor-pointer"
            onClick={(e) => { e.stopPropagation(); goPrev(); }}
          />
          <button
            className="absolute right-0 top-0 w-1/3 h-full z-20 cursor-pointer"
            onClick={(e) => { e.stopPropagation(); goNext(); }}
          />

          {/* Nav arrows (desktop) */}
          {userIndex > 0 && (
            <button
              className="absolute -left-12 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors z-30"
              onClick={(e) => { e.stopPropagation(); setUserIndex((i) => i - 1); setStoryIndex(0); setProgress(0); }}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          {userIndex < userStories.length - 1 && (
            <button
              className="absolute -right-12 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors z-30"
              onClick={(e) => { e.stopPropagation(); setUserIndex((i) => i + 1); setStoryIndex(0); setProgress(0); }}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function getTimeAgo(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return "just now";
  if (h === 1) return "1h ago";
  return `${h}h ago`;
}
