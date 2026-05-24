import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, MessageCircle, Repeat2, Share, MoreHorizontal, BadgeCheck, Eye, BookOpen, Code2, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { useLikePost, useUnlikePost, useDeletePost, useRepostPost, useCreateComment, useGetComments, useUnrepostPost } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface PostAuthor {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  isVerified?: boolean;
}

interface Post {
  id: string;
  content: string;
  imageUrl?: string | null;
  postType?: string;
  metadata?: {
    type: "paper" | "model" | "news";
    title: string;
    url: string;
  };
  likeCount: number;
  commentCount: number;
  repostsCount?: number;
  viewCount?: number;
  isLiked?: boolean;
  isReposted?: boolean;
  createdAt: string | Date;
  author: PostAuthor;
}

interface PostCardProps {
  post: Post;
  onNavigateToNews?: () => void;
}

function getOrCreateSessionId(): string {
  let sessionId = sessionStorage.getItem("synapse_session_id");
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem("synapse_session_id", sessionId);
  }
  return sessionId;
}

function CommentsSection({ postId, currentUserId }: { postId: string; currentUserId?: number }) {
  const [content, setContent] = useState("");
  const queryClient = useQueryClient();
  const { data: commentsData } = useGetComments({ target_type: "post", target_id: postId } as any, {
    query: {
      refetchInterval: 3000,
      staleTime: 1000,
    }
  } as any);
  const { mutate: createComment, isPending } = useCreateComment({
    mutation: {
      onSuccess: () => {
        setContent("");
        queryClient.invalidateQueries({ 
          queryKey: ["post", { target_type: "post", target_id: postId }] 
        });
        queryClient.invalidateQueries({ 
          queryKey: ["/api/feed"] 
        });
      },
      onError: () => {
        toast.error("Failed to post comment");
      }
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || isPending) return;
    createComment({ data: { content: content.trim(), targetType: "post", targetId: postId } } as any);
  };

  const comments = (commentsData as any)?.items ?? [];

  return (
    <div className="mt-4 pt-4 border-t border-border/30 space-y-4 animate-in fade-in slide-in-from-top-2 duration-300" onClick={(e) => e.stopPropagation()}>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write a comment..."
          className="flex-1 bg-muted/50 border-none rounded-xl px-4 py-2 text-sm focus:ring-1 focus:ring-primary outline-none transition-all"
        />
        <button 
          type="submit"
          disabled={!content.trim() || isPending}
          className="px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          Post
        </button>
      </form>

      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
        {comments.length === 0 && (
          <div className="flex flex-col items-center justify-center py-6 gap-2 text-muted-foreground">
            <Pencil className="w-5 h-5 opacity-40" />
            <p className="text-xs text-center italic">Be the first to comment</p>
          </div>
        )}
        {comments.map((comment: any) => (
          <div key={comment.id} className="flex gap-3">
            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold shrink-0 overflow-hidden">
              {comment.author?.avatarUrl ? (
                <img src={comment.author.avatarUrl} alt={comment.author.displayName} className="w-full h-full object-cover" />
              ) : (
                comment.author?.displayName?.[0] ?? "?"
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-xs font-bold text-foreground truncate">{comment.author?.displayName}</span>
                <span className="text-[10px] text-muted-foreground">{formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}</span>
              </div>
              <p className="text-sm text-foreground/80 leading-snug">{comment.content}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default React.memo(function PostCard({ post, onNavigateToNews }: PostCardProps) {
  const [liked, setLiked] = useState(post.isLiked ?? false);
  const [localLikes, setLocalLikes] = useState(post.likeCount);
  const [reposted, setReposted] = useState(post.isReposted ?? false);
  const [localReposts, setLocalReposts] = useState(post.repostsCount ?? 0);
  const [localViews, setLocalViews] = useState(post.viewCount ?? 0);
  const [showComments, setShowComments] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const viewTrackedRef = useRef(false);
  const viewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const queryClient = useQueryClient();

  const { mutate: likePost } = useLikePost({
    mutation: {
      onSuccess: (data: any) => {
        if (data?.likesCount !== undefined) setLocalLikes(data.likesCount);
        if (data?.liked !== undefined) setLiked(data.liked);
        queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      },
      onError: () => {
        setLiked(l => !l);
        setLocalLikes(c => liked ? c - 1 : c + 1);
        toast.error("Failed to like");
      }
    }
  });

  const { mutate: unlikePost } = useUnlikePost({
    mutation: {
      onSuccess: (data: any) => {
        if (data?.likesCount !== undefined) setLocalLikes(data.likesCount);
        if (data?.liked !== undefined) setLiked(data.liked);
        queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      },
      onError: () => {
        setLiked(l => !l);
        setLocalLikes(c => !liked ? c + 1 : c - 1);
        toast.error("Failed to unlike");
      }
    }
  });

  const { mutate: deletePost } = useDeletePost({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      }
    }
  });

  const { mutate: repostPost } = useRepostPost({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      }
    }
  });

  const { mutate: unrepostPost } = useUnrepostPost({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      }
    }
  });

  const handleLike = () => {
    const newLiked = !liked;
    setLiked(newLiked);
    setLocalLikes(newLiked ? localLikes + 1 : Math.max(0, localLikes - 1));
    
    if (newLiked) {
      likePost({ id: post.id });
    } else {
      unlikePost({ id: post.id });
    }
  };

  const handleRepost = () => {
    const newReposted = !reposted;
    setReposted(newReposted);
    setLocalReposts(newReposted ? localReposts + 1 : Math.max(0, localReposts - 1));
    
    if (newReposted) {
      repostPost({ id: post.id });
    } else {
      unrepostPost({ id: post.id });
    }
  };

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this post?")) {
      deletePost({ id: post.id });
    }
  };

  const fireView = useCallback(() => {
    if (viewTrackedRef.current) return;
    viewTrackedRef.current = true;
    const sessionId = getOrCreateSessionId();
    fetch(`/api/posts/${post.id}/view`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.viewsCount !== undefined) setLocalViews(data.viewsCount);
      })
      .catch(() => {});
  }, [post.id]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !viewTrackedRef.current) {
          viewTimerRef.current = setTimeout(fireView, 2000);
        } else {
          if (viewTimerRef.current) {
            clearTimeout(viewTimerRef.current);
            viewTimerRef.current = null;
          }
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (viewTimerRef.current) clearTimeout(viewTimerRef.current);
    };
  }, [fireView]);

  const ago = formatDistanceToNow(new Date(post.createdAt), { addSuffix: false });

  return (
    <motion.article
      ref={cardRef}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="border-b border-border/50 px-4 py-4 hover:bg-primary/5 transition-colors cursor-pointer group"
      onClick={() => setShowMenu(false)}
    >
      <div className="flex gap-3">
        <div className="shrink-0">
          {post.author.avatarUrl ? (
            <img
              src={post.author.avatarUrl}
              alt={post.author.displayName}
              className="w-10 h-10 rounded-full object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/70 to-accent/70 flex items-center justify-center text-white text-sm font-bold">
              {post.author.displayName[0]?.toUpperCase()}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="font-semibold text-sm text-foreground hover:underline truncate">
              {post.author.displayName}
            </span>
            {post.author.isVerified && (
              <BadgeCheck className="w-3.5 h-3.5 text-primary shrink-0" />
            )}
            <span className="text-muted-foreground text-sm shrink-0">@{post.author.username}</span>
            <span className="text-muted-foreground text-sm shrink-0">·</span>
            <span className="text-muted-foreground text-sm shrink-0">{ago}</span>
            
            {post.postType === "news" && (
              <button 
                onClick={(e) => { 
                  e.stopPropagation(); 
                  onNavigateToNews?.(); 
                }}
                className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 hover:bg-primary/20 transition-colors"
              >
                📰 From News
              </button>
            )}
            
            <div className="ml-auto relative">
              <button 
                onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-full hover:bg-black/5"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              
              <AnimatePresence>
                {showMenu && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -10 }}
                    className="absolute right-0 top-full mt-1 z-50 bg-white border border-border shadow-2xl rounded-xl py-1 min-w-[140px] overflow-hidden"
                  >
                    <button 
                      onClick={(e) => { e.stopPropagation(); setShowMenu(false); handleDelete(); }}
                      className="w-full text-left px-4 py-2.5 text-xs font-bold text-rose-500 hover:bg-rose-50 transition-colors flex items-center gap-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Post
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap break-words mb-3">
            {post.content}
          </p>

          {post.imageUrl && (
            <div className="mb-3 rounded-xl overflow-hidden border border-border/50">
              <img src={post.imageUrl} alt="" className="w-full max-h-80 object-cover" />
            </div>
          )}

          {post.metadata && (
            <div 
              className="mb-4 p-3 bg-primary/5 rounded-2xl border border-primary/20 hover:bg-primary/10 transition-all cursor-pointer group/metadata shadow-sm"
              onClick={(e) => {
                e.stopPropagation();
                window.open(post.metadata!.url, "_blank");
              }}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shrink-0 shadow-sm border border-primary/10">
                  {post.metadata.type === "paper" ? (
                    <BookOpen className="w-4 h-4 text-primary" />
                  ) : post.metadata.type === "news" ? (
                    <span className="text-base">📰</span>
                  ) : (
                    <Code2 className="w-4 h-4 text-primary" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
                      {post.metadata.type === "paper" ? "Scientific Paper" : post.metadata.type === "news" ? "From News" : "Model Reference"}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-800 leading-tight group-hover/metadata:text-primary transition-colors truncate">
                    {post.metadata.title}
                  </h4>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-5">
            <button
              onClick={(e) => { e.stopPropagation(); handleLike(); }}
              className={cn(
                "flex items-center gap-1.5 text-muted-foreground hover:text-rose-400 transition-colors group",
                liked && "text-rose-400"
              )}
            >
              <div className="w-8 h-8 rounded-full flex items-center justify-center group-hover:bg-rose-400/10 transition-colors">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={liked ? "liked" : "unliked"}
                    initial={{ scale: 0.8 }}
                    animate={{ scale: [1, 1.3, 1] }}
                    transition={{ duration: 0.2 }}
                  >
                    <Heart className={cn("w-4 h-4", liked && "fill-current")} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <span className="text-xs tabular-nums">{localLikes}</span>
            </button>

            <button 
              onClick={(e) => { e.stopPropagation(); setShowComments(!showComments); }}
              className={cn(
                "flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors group",
                showComments && "text-primary"
              )}
            >
              <div className="w-8 h-8 rounded-full flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                <MessageCircle className="w-4 h-4" />
              </div>
              <span className="text-xs tabular-nums">{post.commentCount}</span>
            </button>

            <button 
              onClick={(e) => { e.stopPropagation(); handleRepost(); }}
              className={cn(
                "flex items-center gap-1.5 text-muted-foreground hover:text-emerald-400 transition-colors group",
                reposted && "text-emerald-400"
              )}
            >
              <div className="w-8 h-8 rounded-full flex items-center justify-center group-hover:bg-emerald-400/10 transition-colors">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={reposted ? "reposted" : "unreposted"}
                    initial={{ scale: 0.8 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0.8 }}
                  >
                    <Repeat2 className={cn("w-4 h-4", reposted && "fill-current")} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <span className="text-xs tabular-nums">{localReposts}</span>
            </button>

            <button className="flex items-center gap-1.5 text-muted-foreground hover:text-accent transition-colors group ml-auto">
              <div className="w-8 h-8 rounded-full flex items-center justify-center group-hover:bg-accent/10 transition-colors">
                <Share className="w-4 h-4" />
              </div>
            </button>

            <div className="flex items-center gap-1.5 text-muted-foreground text-xs tabular-nums px-2">
              <Eye className="w-4 h-4" />
              <span>{localViews}</span>
            </div>
          </div>

          <AnimatePresence>
            {showComments && (
              <CommentsSection postId={post.id} />
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.article>
  );
});
