import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface StoryRingProps {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  hasStory?: boolean;
  isOwn?: boolean;
  onClick?: () => void;
  onAddClick?: () => void;
}

export default function StoryRing({ username, displayName, avatarUrl, hasStory, isOwn, onClick, onAddClick }: StoryRingProps) {
  return (
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 shrink-0 p-1"
    >
      <div className={cn(
        "p-0.5 rounded-full",
        hasStory
          ? "bg-gradient-to-br from-primary via-accent to-pink-500"
          : "bg-border"
      )}>
        <div className="bg-background p-0.5 rounded-full relative">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="w-14 h-14 rounded-full object-cover"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary/60 to-accent/60 flex items-center justify-center text-white font-bold text-lg">
              {displayName[0]?.toUpperCase()}
            </div>
          )}
          {isOwn && (
            <div
              onClick={(e) => {
                if (onAddClick) {
                  e.stopPropagation();
                  onAddClick();
                }
              }}
              className="absolute bottom-0 right-0 w-5 h-5 bg-primary hover:bg-primary/95 rounded-full flex items-center justify-center border-2 border-background cursor-pointer active:scale-95 transition-transform"
            >
              <Plus className="w-3 h-3 text-white" />
            </div>
          )}
        </div>
      </div>
      <span className="text-xs text-foreground/80 truncate max-w-[64px]">
        {isOwn ? "Your story" : displayName.split(" ")[0]}
      </span>
    </motion.button>
  );
}
