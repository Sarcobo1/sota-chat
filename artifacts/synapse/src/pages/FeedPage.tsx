import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { 
  useGetFeed, 
  useGetStories, 
  getGetFeedQueryKey, 
  getGetStoriesQueryKey,
  useLikePost,
  useGetNewsInternal
} from "@workspace/api-client-react";
import type { UserStories } from "@workspace/api-client-react";
import { Heart, MessageCircle, Repeat2, Share, Loader2 } from "lucide-react";
import StoryRing from "@/components/StoryRing";
import StoryViewer from "@/components/StoryViewer";
import ComposePost from "@/components/ComposePost";
import ComposeStory from "@/components/ComposeStory";
import PostCard from "@/components/PostCard";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function FeedPage() {
  const [activeTab, setActiveTab] = useState<"for-you" | "following" | "news">("for-you");
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerUserIndex, setViewerUserIndex] = useState(0);
  const [storyComposeOpen, setStoryComposeOpen] = useState(false);
  const [newsOffset, setNewsOffset] = useState(0);
  const [newsSort, setNewsSort] = useState<"popularity" | "newest">("popularity");
  const [newsItems, setNewsItems] = useState<any[]>([]);
  const [newsModalOpen, setNewsModalOpen] = useState(false);
  const [selectedNewsItem, setSelectedNewsItem] = useState<any | null>(null);
  const [impactScores, setImpactScores] = useState({ technical: 65, buzz: 58, reproducibility: 52 });
  const [newsLikes, setNewsLikes] = useState<Set<string>>(new Set());
  const [newsComments, setNewsComments] = useState<Map<string, any[]>>(new Map());
  const [commentText, setCommentText] = useState("");
  const [loadingComments, setLoadingComments] = useState(false);
  const [loadingCommentSubmit, setLoadingCommentSubmit] = useState(false);
  const [showAdCard, setShowAdCard] = useState(false);
  const [adDismissed, setAdDismissed] = useState(false);
  const queryClient = useQueryClient();

  const { data: feedData, isLoading: feedLoading } = useGetFeed({}, {
    query: {
      refetchInterval: 5000, // Refresh every 5 seconds
      staleTime: 2000, // Consider data stale after 2 seconds
    }
  });
  const { data: storiesData } = useGetStories({}, {
    query: {
      queryKey: ["feed"],
      refetchInterval: 15000, // Poll for new posts every 15 seconds
      staleTime: 5000,
    }
  });
  const { data: newsData, isLoading: newsLoading } = useGetNewsInternal({ 
    limit: 10, 
    offset: newsOffset, 
    sort: newsSort 
  }, {
    query: {
      refetchInterval: activeTab === "news" ? 5000 : 10000, // More frequent when on news tab
      staleTime: 2000,
    }
  });
  const { mutate: likePost } = useLikePost();

  const allPosts = feedData?.items ?? [];
  
  useEffect(() => {
    if (newsData?.items) {
      if (newsOffset === 0) {
        setNewsItems(newsData.items);
      } else {
        setNewsItems(prev => {
          const existingIds = new Set(prev.map(i => i.id));
          const newOnes = newsData.items.filter((i: any) => !existingIds.has(i.id));
          return [...prev, ...newOnes];
        });
      }
    }
  }, [newsData, newsOffset]);

  useEffect(() => {
    // Check if ad should be shown (every 2 days)
    if (!adDismissed) {
      const lastAdShown = localStorage.getItem('lastSOTAAdShown');
      const now = Date.now();
      const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
      
      if (!lastAdShown || (now - Number(lastAdShown)) >= TWO_DAYS_MS) {
        setShowAdCard(true);
        localStorage.setItem('lastSOTAAdShown', String(now));
      }
    }
  }, [adDismissed]);

  useEffect(() => {
    // Reset news when sort changes
    setNewsOffset(0);
    setNewsItems([]);
  }, [newsSort]);

  const rawStories = (storiesData as any)?.items ?? storiesData;
  const userStories: UserStories[] = Array.isArray(rawStories) ? rawStories : [];

  // Instagram style: Separate own story (assuming ID 1 for now)
  const ownStory = userStories.find(us => us.user.id === "1");
  const otherStories = userStories.filter(us => us.user.id !== "1");

  const openStory = (userIndex: number) => {
    setViewerUserIndex(userIndex);
    setViewerOpen(true);
  };

  const handlePostCreated = () => {
    queryClient.invalidateQueries({ queryKey: getGetFeedQueryKey() });
  };

  const handleStoryCreated = () => {
    queryClient.invalidateQueries({ queryKey: getGetStoriesQueryKey() });
  };

  const getClaimStatus = (item: any) => {
    return item.claimStatus || item.claim?.status || item.status || null;
  };

  const openNewsModal = async (item: any) => {
    setSelectedNewsItem(item);
    setNewsModalOpen(true);
    setImpactScores({ technical: 65, buzz: 58, reproducibility: 52 });
    
    // Load comments for this news item
    setLoadingComments(true);
    try {
      const response = await fetch(`/api/news/${item.id}/comments`);
      if (response.ok) {
        const data = await response.json();
        setNewsComments(prev => new Map(prev).set(item.id, data.comments || []));
      }
    } catch (error) {
      console.error("Failed to load comments:", error);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleImpactChange = (key: keyof typeof impactScores, value: number) => {
    setImpactScores((prev) => ({ ...prev, [key]: value }));
  };

  const renderClaimBadge = (status: string | null) => {
    if (!status) return null;
    const normalized = String(status).toUpperCase();
    return (
      <span className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em]",
        normalized.includes("VERIF") ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"
      )}>
        {normalized.includes("VERIF") ? "✅ Verified" : "⚠️ Disputed"}
      </span>
    );
  };

  const handleLike = (postId: string) => {
    likePost({ id: postId });
  };

  const handleLikeNews = async (newsId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const isLiked = newsLikes.has(newsId);
    
    try {
      const method = isLiked ? "DELETE" : "POST";
      const response = await fetch(`/api/news/${newsId}/like`, { method });
      
      if (response.ok) {
        if (isLiked) {
          newsLikes.delete(newsId);
        } else {
          newsLikes.add(newsId);
        }
        setNewsLikes(new Set(newsLikes));
        
        // Update the local item count
        setNewsItems(prev => prev.map(item => 
          item.id === newsId 
            ? { ...item, likeCount: item.likeCount + (isLiked ? -1 : 1), isLiked: !isLiked }
            : item
        ));
      }
    } catch (error) {
      console.error("Failed to like news:", error);
      toast.error("Failed to update like");
    }
  };

  const handleCommentNews = async (newsId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const item = newsItems.find(i => i.id === newsId);
    if (item) {
      openNewsModal(item);
    }
  };

  const handleSubmitComment = async () => {
    if (!selectedNewsItem || !commentText.trim()) return;

    setLoadingCommentSubmit(true);
    try {
      const response = await fetch(`/api/news/${selectedNewsItem.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentText }),
      });

      if (response.ok) {
        const newComment = await response.json();
        
        // Update comments in map
        const existing = newsComments.get(selectedNewsItem.id) || [];
        setNewsComments(prev => new Map(prev).set(selectedNewsItem.id, [newComment, ...existing]));
        
        setCommentText("");
      } else {
        toast.error("Failed to post comment");
      }
    } catch (error) {
      console.error("Failed to submit comment:", error);
      toast.error("Failed to post comment");
    } finally {
      setLoadingCommentSubmit(false);
    }
  };

  const handleRepostNews = async (newsId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    try {
      const response = await fetch(`/api/news/${newsId}/repost`, { method: "POST" });
      
      if (response.ok) {
        const result = await response.json();
        // Update the local item count
        setNewsItems(prev => prev.map(item => 
          item.id === newsId 
            ? { ...item, repostCount: (item.repostCount || 0) + 1 }
            : item
        ));
      } else {
        toast.error("Failed to share");
      }
    } catch (error) {
      console.error("Failed to repost news:", error);
      toast.error("Failed to share");
    }
  };

  return (
    <div className="min-h-screen pb-20 sm:pb-0">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="flex gap-4 w-full">
            {(["for-you", "following", "news"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className="flex-1 py-4 text-sm font-bold transition-colors relative flex flex-col items-center gap-1"
                style={{ color: activeTab === tab ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))" }}
              >
                <div className="flex items-center gap-2">
                  <span className="capitalize">{tab.replace("-", " ")}</span>
                </div>
                {activeTab === tab && (
                  <motion.div
                    layoutId="feed-tab"
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 rounded-full bg-primary"
                  />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stories - Hidden in News tab */}
      {activeTab !== "news" && (
        <div className="px-4 py-4 border-b border-border/50">
          <div className="flex gap-4 overflow-x-auto no-scrollbar py-2">
            <StoryRing
              username={ownStory?.user.username ?? "demo_user"}
              displayName="Your Story"
              avatarUrl={ownStory?.user.avatarUrl ?? undefined}
              hasStory={!!ownStory}
              isOwn
              onClick={() => ownStory ? openStory(userStories.indexOf(ownStory)) : setStoryComposeOpen(true)}
              onAddClick={() => setStoryComposeOpen(true)}
            />

            {otherStories.map((us) => (
              <StoryRing
                key={us.user.id}
                username={us.user.username}
                displayName={us.user.displayName || us.user.username}
                avatarUrl={us.user.avatarUrl ?? undefined}
                hasStory
                onClick={() => openStory(userStories.indexOf(us))}
              />
            ))}
          </div>
        </div>
      )}

      {/* Compose - Hidden in News tab */}
      {activeTab !== "news" && <ComposePost onPostCreated={handlePostCreated} />}

      {/* Feed / News Content */}
      <div className="min-h-[50vh]">


        {activeTab === "news" ? (
          <div className="divide-y divide-border/50">
            {/* Sort Selection */}
            <div className="flex items-center gap-2 px-4 py-3 bg-muted/20">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mr-2">Sort by:</span>
              <button 
                onClick={() => setNewsSort("popularity")}
                className={cn(
                  "px-3 py-1 rounded-full text-[11px] font-bold transition-all",
                  newsSort === "popularity" ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" : "bg-muted/50 text-muted-foreground hover:bg-muted"
                )}
              >
                🔥 Popularity
              </button>
              <button 
                onClick={() => setNewsSort("newest")}
                className={cn(
                  "px-3 py-1 rounded-full text-[11px] font-bold transition-all",
                  newsSort === "newest" ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" : "bg-muted/50 text-muted-foreground hover:bg-muted"
                )}
              >
                ✨ Newest
              </button>
            </div>

            {newsItems.length === 0 && !newsLoading && (
              <div className="text-center py-24 text-muted-foreground">
                <div className="w-20 h-20 bg-muted/50 rounded-full flex items-center justify-center mx-auto mb-6">
                  <motion.img 
                    animate={{ rotate: [0, 10, -10, 0] }} 
                    transition={{ repeat: Infinity, duration: 5 }}
                    src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/World%20map/3D/world_map_3d.png"
                    className="w-12 h-12"
                  />
                </div>
                <p className="text-sm font-medium">No news yet. Our AI is parsing feeds...</p>
                <p className="text-xs opacity-60 mt-1">Please wait a moment while we fetch the latest updates.</p>
              </div>
            )}
            {newsItems.map((item: any) => {
              const claimStatus = getClaimStatus(item);
              const isLiked = item.isLiked || newsLikes.has(item.id);
              return (
                <motion.div 
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={item.id} 
                  className="block p-5 mb-5 bg-white/70 backdrop-blur-md border border-border/40 hover:border-primary/30 rounded-3xl shadow-sm hover:shadow-md transition-all duration-300 group"
                >
                  <div className="flex flex-col sm:flex-row gap-5">
                    {/* Left Column: Image (if available) */}
                    {item.imageUrl && (
                      <div className="w-full sm:w-44 h-32 rounded-2xl overflow-hidden shrink-0 bg-muted border border-border/30 relative">
                        <img 
                          src={item.imageUrl} 
                          alt={item.title} 
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        {item.likeCount > 0 && (
                          <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-lg flex items-center gap-1 text-[10px] font-bold text-white shadow-sm">
                            🔥 {item.likeCount}
                          </div>
                        )}
                      </div>
                    )}
                    
                    {/* Right/Main Column: Content */}
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div className="space-y-2">
                        {/* Source, Date, Badge Bar */}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase tracking-wider text-primary px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20">
                              {item.sourceName}
                            </span>
                            {claimStatus && renderClaimBadge(claimStatus)}
                          </div>
                          <span className="text-[10px] font-medium text-muted-foreground flex items-center gap-1">
                            {new Date(item.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        </div>

                        {/* Title */}
                        <button
                          type="button"
                          onClick={() => openNewsModal(item)}
                          className="text-left block w-full focus:outline-none"
                        >
                          <h3 className="text-[17px] font-extrabold leading-snug text-slate-800 group-hover:text-primary transition-colors tracking-tight line-clamp-2">
                            {item.title}
                          </h3>
                        </button>

                        {/* Summary */}
                        <p className="text-[13px] text-muted-foreground line-clamp-2 leading-relaxed opacity-90">
                          {(item.shortSummary || item.content || "").replace(/<[^>]*>?/gm, '')}
                        </p>
                      </div>

                      {/* Footer Actions & Tags */}
                      <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-border/30">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => openNewsModal(item)}
                            className="px-4 py-1.5 rounded-full bg-primary text-white text-[11px] font-black uppercase tracking-wider shadow-md shadow-primary/10 hover:bg-primary/90 hover:shadow-lg transition-all"
                          >
                            Test it
                          </button>
                          <a
                            href={item.url || item.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-extrabold text-muted-foreground hover:text-primary transition-colors flex items-center gap-0.5"
                          >
                            Read Article <span className="text-xs">→</span>
                          </a>
                        </div>
                        {item.tags && item.tags.length > 0 && (
                          <div className="hidden md:flex gap-1.5 max-w-[150px] truncate">
                            {item.tags.slice(0, 2).map((tag: string) => (
                              <span key={tag} className="text-[10px] font-medium text-muted-foreground/80">#{tag}</span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Like, Comment, Repost Actions */}
                      <div className="flex items-center gap-6 mt-3 pt-3 border-t border-border/30 text-muted-foreground">
                        <button
                          onClick={(e) => handleLikeNews(item.id, e)}
                          className={cn(
                            "flex items-center gap-1.5 text-[12px] font-bold transition-colors hover:text-rose-500",
                            isLiked && "text-rose-500"
                          )}
                        >
                          <Heart className={cn("w-4 h-4", isLiked && "fill-current")} />
                          {item.likeCount}
                        </button>
                        
                        <button
                          onClick={(e) => handleCommentNews(item.id, e)}
                          className="flex items-center gap-1.5 text-[12px] font-bold transition-colors hover:text-blue-500"
                        >
                          <MessageCircle className="w-4 h-4" />
                          {item.commentCount}
                        </button>
                        
                        <button
                          onClick={(e) => handleRepostNews(item.id, e)}
                          className="flex items-center gap-1.5 text-[12px] font-bold transition-colors hover:text-green-500"
                        >
                          <Repeat2 className="w-4 h-4" />
                          {item.repostCount || 0}
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
            
            {newsItems.length > 0 && (
              <div className="p-4">
                <button 
                  onClick={() => setNewsOffset(prev => prev + 10)}
                  disabled={newsLoading}
                  className="w-full py-4 rounded-xl border border-border/50 text-sm font-bold hover:bg-muted/50 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {newsLoading ? (
                    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }} className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full" />
                  ) : (
                    "Load More News"
                  )}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div>
            {!feedLoading && allPosts.length === 0 && (
              <div className="text-center py-20 text-muted-foreground">
                <motion.img 
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  src="https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/Eyes/3D/eyes_3d.png"
                  className="w-16 h-16 mx-auto mb-4"
                />
                <p className="text-sm">No posts yet. Start the conversation!</p>
              </div>
            )}
            {allPosts.map((post, index) => (
              <div key={post.id}>
                {/* Show ad card after first post if it should be shown */}
                {index === 1 && showAdCard && !adDismissed && (
                  <motion.div 
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    className="mx-4 mb-4 p-5 rounded-3xl bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 shadow-md"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-2xl">🤖</span>
                          <span className="text-xs font-bold uppercase tracking-widest text-primary">SOTA Node</span>
                        </div>
                        <p className="text-sm font-semibold text-foreground mb-4">
                          Shaxsiy modelingizni ishlatib ko'rmoqchimisiz?
                        </p>
                        <p className="text-xs text-muted-foreground mb-4">
                          Try your own personal AI model and see what it can do
                        </p>
                        <div className="flex gap-3">
                          <button
                            onClick={() => window.open('https://sotanode.pages.dev', '_blank')}
                            className="px-4 py-2 rounded-full bg-primary text-white text-xs font-bold hover:bg-primary/90 transition-all"
                          >
                            Ha (Yes) →
                          </button>
                          <button
                            onClick={() => {
                              setShowAdCard(false);
                              setAdDismissed(true);
                            }}
                            className="px-4 py-2 rounded-full bg-muted/50 text-muted-foreground text-xs font-bold hover:bg-muted transition-all"
                          >
                            Yo'q (No)
                          </button>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setShowAdCard(false);
                          setAdDismissed(true);
                        }}
                        className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                      >
                        ✕
                      </button>
                    </div>
                  </motion.div>
                )}
                <PostCard 
                  post={post as any} 
                  onNavigateToNews={() => setActiveTab("news")}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Story Viewer */}
      {viewerOpen && userStories.length > 0 && (
        <StoryViewer
          userStories={userStories}
          initialUserIndex={viewerUserIndex}
          onClose={() => setViewerOpen(false)}
        />
      )}

      <Dialog open={newsModalOpen} onOpenChange={setNewsModalOpen}>
        <DialogContent className="sm:max-w-[720px] max-w-[95vw] max-h-[90dvh] overflow-y-auto no-scrollbar bg-background rounded-3xl p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">News evaluation</DialogTitle>
            <p className="text-sm text-muted-foreground mt-1">Simulate a model test and vote on claim quality before revealing the verdict.</p>
          </DialogHeader>

          {selectedNewsItem ? (
            <div className="space-y-6 py-4">
              <div className="rounded-3xl border border-border/50 bg-muted/20 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">{selectedNewsItem.sourceName}</p>
                    <h2 className="mt-2 text-xl font-bold text-foreground leading-snug">{selectedNewsItem.title}</h2>
                  </div>
                  {renderClaimBadge(getClaimStatus(selectedNewsItem))}
                </div>
                <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{selectedNewsItem.shortSummary}</p>
                
                {/* Action buttons */}
                <div className="flex items-center gap-3 mt-4 pt-3 border-t border-border/30">
                  <button
                    onClick={(e) => handleLikeNews(selectedNewsItem.id, e)}
                    className={cn(
                      "flex items-center gap-1.5 text-sm font-bold transition-colors hover:text-rose-500",
                      newsLikes.has(selectedNewsItem.id) && "text-rose-500"
                    )}
                  >
                    <Heart className={cn("w-4 h-4", newsLikes.has(selectedNewsItem.id) && "fill-current")} />
                    {selectedNewsItem.likeCount}
                  </button>
                  
                  <button
                    onClick={(e) => handleRepostNews(selectedNewsItem.id, e)}
                    className="flex items-center gap-1.5 text-sm font-bold transition-colors hover:text-green-500"
                  >
                    <Repeat2 className="w-4 h-4" />
                    Share as Post
                  </button>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="rounded-3xl border border-border/50 bg-white p-4 shadow-sm">
                  <h3 className="text-sm font-bold text-foreground mb-3">News Impact Score</h3>
                  {(["technical", "buzz", "reproducibility"] as const).map((key) => (
                    <div key={key} className="space-y-2 mb-4">
                      <div className="flex items-center justify-between text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        <span>{key === "technical" ? "Technical impact" : key === "buzz" ? "Community buzz" : "Reproducibility"}</span>
                        <span>{impactScores[key]}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={impactScores[key]}
                        onChange={(event) => handleImpactChange(key, Number(event.target.value))}
                        className="w-full accent-primary"
                      />
                    </div>
                  ))}
                  <div className="rounded-3xl bg-primary/5 p-3 text-sm text-primary font-semibold">
                    Composite score: <span>{Math.round((impactScores.technical + impactScores.buzz + impactScores.reproducibility) / 3)}%</span>
                  </div>
                </div>

                <div className="rounded-3xl border border-border/50 bg-white p-4 shadow-sm">
                  <h3 className="text-sm font-bold text-foreground mb-3">Evaluation preview</h3>
                  <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
                    <p>Use this panel to imagine how the claim would fare when a model reviews it for quality, safety, and verification.</p>
                    <p className="rounded-2xl bg-muted/50 p-3">“This claim appears to be {selectedNewsItem.claimStatus?.toLowerCase() || selectedNewsItem.claim?.status?.toLowerCase() || "unverified"}. A model evaluation would prioritize evidence and reproducibility.”</p>
                  </div>
                </div>
              </div>

              {/* Comments Section */}
              <div className="rounded-3xl border border-border/50 bg-white p-4 shadow-sm">
                <h3 className="text-sm font-bold text-foreground mb-4">Comments ({selectedNewsItem.commentCount})</h3>
                
                {/* Comment Input */}
                <div className="mb-4 pb-4 border-b border-border/30">
                  <textarea
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Share your thoughts about this news..."
                    className="w-full p-2 rounded-lg border border-border/30 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
                    rows={2}
                  />
                  <button
                    onClick={handleSubmitComment}
                    disabled={loadingCommentSubmit || !commentText.trim()}
                    className="mt-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50 transition-all flex items-center gap-2"
                  >
                    {loadingCommentSubmit ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Posting...
                      </>
                    ) : (
                      "Post Comment"
                    )}
                  </button>
                </div>

                {/* Comments List */}
                {loadingComments ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin mx-auto mb-2" />
                    Loading comments...
                  </div>
                ) : (
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {(newsComments.get(selectedNewsItem.id) || []).length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">No comments yet. Be the first to comment!</p>
                    ) : (
                      (newsComments.get(selectedNewsItem.id) || []).map((comment: any) => (
                        <div key={comment.id} className="rounded-lg bg-muted/30 p-3">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-bold text-foreground">{comment.author?.displayName || comment.author?.username}</span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(comment.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm text-foreground">{comment.content}</p>
                          {comment.likesCount > 0 && (
                            <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                              <Heart className="w-3 h-3" />
                              {comment.likesCount}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-muted-foreground">No news selected.</div>
          )}

          <DialogFooter>
            <button
              onClick={() => setNewsModalOpen(false)}
              className="px-4 py-2 rounded-full bg-muted/20 text-sm font-bold text-foreground hover:bg-muted/30 transition-all"
            >
              Close
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Compose Story Modal */}
      <ComposeStory 
        open={storyComposeOpen} 
        onOpenChange={setStoryComposeOpen} 
        onStoryCreated={handleStoryCreated}
      />
    </div>
  );
}
