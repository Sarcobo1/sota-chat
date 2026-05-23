import React, { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Heart, Eye, ExternalLink, Users, MessageSquare, PlusCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ListSkeleton } from "@/components/Skeletons";
import { toast } from "sonner";
import { useCreateComment } from "@workspace/api-client-react";

// Hashtag categories for papers
const HASHTAGS = ["agent", "vision", "image", "whisper", "video", "code"];

interface Paper {
  id: number;
  title: string;
  abstract: string;
  authors: string[];
  url: string;
  arxivId?: string;
  tags?: string[];
  likesCount: number;
  viewsCount: number;
  publishedAt?: string;
  isLiked?: boolean;
}

interface PaperCardProps {
  paper: Paper;
  onLikeToggle: (paperId: number) => void;
}

const PaperCard = React.memo(function PaperCard({ paper, onLikeToggle }: PaperCardProps) {
  const [showComments, setShowComments] = useState(false);
  const [comment, setComment] = useState("");
  const queryClient = useQueryClient();
  const { data: commentsData } = useGetComments(String(paper.id), { enabled: showComments });
  const comments = commentsData || [];
  
  const { mutate: createComment } = useCreateComment({
    onSuccess: () => {
      setComment("");
      queryClient.invalidateQueries({ queryKey: getGetCommentsQueryKey(String(paper.id)) });
      toast.success("Comment added!");
    },
    onError: () => {
      toast.error("Failed to add comment");
    },
  });

  const handleAddComment = () => {
    if (comment.trim()) {
      createComment({ data: { content: comment.trim(), entityId: String(paper.id), entityType: "paper" } });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card rounded-2xl p-4 hover:border-primary/30 transition-all shadow-sm hover:shadow-md"
    >
      <div 
        className="flex items-start gap-3 mb-3 cursor-pointer group/title"
        onClick={() => setShowComments(!showComments)}
      >
        <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5 group-hover/title:bg-primary/20 transition-colors">
          <BookOpen className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-slate-800 group-hover/title:text-primary transition-colors leading-snug mb-1">
            {paper.title}
          </h3>
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Users className="w-3 h-3" />
            <span className="truncate">{paper.authors?.slice(0, 2).join(", ")}{(paper.authors?.length || 0) > 2 ? " et al." : ""}</span>
          </div>
        </div>
      </div>

      <p 
        className="text-xs text-muted-foreground leading-relaxed line-clamp-2 mb-4 px-0.5 cursor-pointer"
        onClick={() => setShowComments(!showComments)}
      >
        {paper.abstract}
      </p>

      {paper.tags && paper.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {paper.tags.map((tag) => (
            <span key={tag} className="text-[10px] font-bold text-primary bg-primary/5 px-2 py-0.5 rounded-lg border border-primary/10 uppercase tracking-wider">
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-y-3 pt-3 border-t border-border/40 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-3">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            type="button"
            onClick={() => onLikeToggle(paper.id)}
            className={cn("flex items-center gap-1.5 transition-colors hover:text-rose-500", paper.isLiked && "text-rose-500")}
          >
            <Heart className={cn("w-3.5 h-3.5", paper.isLiked && "fill-current")} />
            {paper.likesCount?.toLocaleString() || 0}
          </motion.button>
          
          <motion.button 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            type="button"
            className={cn("flex items-center gap-1.5 transition-colors hover:text-primary", showComments && "text-primary font-bold")}
            onClick={() => setShowComments(!showComments)}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            {comments.length}
          </motion.button>

          <div className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            {paper.viewsCount >= 1000 ? `${(paper.viewsCount / 1000).toFixed(1)}k` : paper.viewsCount}
          </div>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <motion.button 
            whileHover={{ scale: 1.05, y: -1 }}
            whileTap={{ scale: 0.95 }}
            type="button"
            className="p-2 bg-primary/10 text-primary rounded-xl hover:bg-primary/20 transition-all flex items-center gap-1.5 font-bold text-[10px] shadow-sm"
            onClick={() => toast.info("Post creation - Coming soon")}
          >
            <PlusCircle className="w-4 h-4" /> POST
          </motion.button>
          <motion.a
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            href={paper.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold text-[10px] hover:bg-slate-200 transition-all shadow-sm"
          >
            Read
            <ExternalLink className="w-3.5 h-3.5" />
          </motion.a>
        </div>
      </div>

      <AnimatePresence>
        {showComments && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mt-4 pt-4 border-t border-border/30"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-3 mb-4 max-h-48 overflow-y-auto">
              {comments.map((c) => (
                <div key={c.id} className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-bold text-primary mb-0.5">{c.user}</p>
                  <p className="text-xs text-slate-700">{c.text}</p>
                </div>
              ))}
            </div>
            
            <div className="flex gap-2">
              <input 
                autoFocus
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all shadow-sm"
                onKeyDown={(e) => e.key === "Enter" && handleAddComment()}
              />
              <motion.button 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleAddComment}
                className="px-3 py-2 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
              >
                Post
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
});

export default function PapersPage() {
  const [selectedHashtags, setSelectedHashtags] = useState<string[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortBy, setSortBy] = useState<"trending" | "views" | "likes" | "recent">("trending");

  const handleLikeToggle = (paperId: number) => {
    setPapers(papers.map(p => {
      if (p.id === paperId) {
        return {
          ...p,
          isLiked: !p.isLiked,
          likesCount: p.isLiked ? p.likesCount - 1 : p.likesCount + 1,
        };
      }
      return p;
    }));
  };

  const toggleHashtag = (hashtag: string) => {
    setSelectedHashtags(prev =>
      prev.includes(hashtag)
        ? prev.filter(h => h !== hashtag)
        : [...prev, hashtag]
    );
  };

  const filteredPapers = selectedHashtags.length === 0
    ? papers
    : papers.filter(p => p.tags?.some(tag => selectedHashtags.includes(tag)));

  useEffect(() => {
    const fetchPapers = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("limit", "20");
        
        // Use tags filtering if any tags are selected
        if (selectedHashtags.length > 0) {
          params.set("tags", selectedHashtags.join(","));
        }

        // Fetch posts from /api/feed (our platform's posts) instead of external papers
        const res = await fetch(`/api/feed?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to fetch posts");
        const body = await res.json();
        
        // Transform posts to match Paper interface
        const transformedPosts = (body.items || body.posts || []).map((post: any) => ({
          id: post.id,
          title: post.content?.substring(0, 100) || "Untitled Post",
          abstract: post.content || "",
          authors: [post.author?.displayName || "Unknown"],
          url: `/post/${post.id}`,
          tags: post.tags || [],
          likesCount: post.likeCount || 0,
          viewsCount: post.viewCount || 0,
          publishedAt: post.createdAt,
          isLiked: post.isLiked || false,
        }));
        
        setPapers(transformedPosts);
      } catch (err) {
        console.error(err);
        toast.error("Failed to load posts");
      } finally {
        setLoading(false);
      }
    };

    fetchPapers();
  }, [sortBy, selectedHashtags]);

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-border/50 px-4 py-4">
        <h1 className="text-xl font-bold text-slate-800 mb-4 tracking-tight">📚 Community Posts</h1>
        
        {/* Sort buttons */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar mb-4">
          {(["trending", "views", "likes", "recent"] as const).map((sort) => (
            <button
              key={sort}
              onClick={() => setSortBy(sort)}
              className={cn(
                "px-4 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border transition-all capitalize tracking-wide",
                sortBy === sort
                  ? "bg-primary text-white border-primary shadow-md shadow-primary/20"
                  : "border-border text-muted-foreground hover:border-primary/40 hover:bg-primary/5"
              )}
            >
              {sort}
            </button>
          ))}
        </div>

        {/* Hashtag filters */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {HASHTAGS.map((tag) => (
            <motion.button
              key={tag}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => toggleHashtag(tag)}
              className={cn(
                "px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap border transition-all uppercase tracking-wider",
                selectedHashtags.includes(tag)
                  ? "bg-primary text-white border-primary"
                  : "border-border text-primary/60 hover:border-primary/40"
              )}
            >
              #{tag}
            </motion.button>
          ))}
        </div>
      </div>

      {/* Papers Grid */}
      <div className="p-4 space-y-4">
        {loading ? (
          <ListSkeleton count={8} />
        ) : filteredPapers.length === 0 ? (
          <div className="text-center py-12">
            <BookOpen className="w-12 h-12 mx-auto text-muted-foreground/30 mb-4" />
            <p className="text-muted-foreground">No posts found for selected tags</p>
          </div>
        ) : (
          filteredPapers.map((paper) => (
            <PaperCard
              key={paper.id}
              paper={paper}
              onLikeToggle={handleLikeToggle}
            />
          ))
        )}
      </div>
    </div>
  );
}
