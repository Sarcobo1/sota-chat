import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BadgeCheck, Github, Link, Edit3, Cpu, BookOpen, BarChart3, Repeat2, User as UserIcon, Flame, Plus, Zap, Lock, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import PostCard from "@/components/PostCard";
import AddModelModal from "@/components/AddModelModal";
import { useLocation, useParams } from "wouter";
import { useGetUserPosts, useGetUserProfile, useGetMe, useUpdateMyProfile, useFollowUser, useUnfollowUser } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const TABS = ["Posts", "Reposts", "Models", "Papers", "Benchmarks"];

export default function ProfilePage() {
  const params = useParams();
  const username = params.username as string;
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState("Posts");
  const [following, setFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [modelsCount, setModelsCount] = useState(0);
  const [papersCount, setPapersCount] = useState(0);
  const [streakCount, setStreakCount] = useState(0);
  const [pendingChallenges, setPendingChallenges] = useState<any[]>([]);
  const [leaderboardRow, setLeaderboardRow] = useState<any>(null);
  const [heatmap, setHeatmap] = useState<number[]>([]);
  const [verifyingChallengeId, setVerifyingChallengeId] = useState<number | null>(null);
  const [userStories, setUserStories] = useState<any[]>([]);
  const [viewedStories, setViewedStories] = useState<Set<number>>(new Set());
  const [userModels, setUserModels] = useState<any[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [userReposts, setUserReposts] = useState<any[]>([]);
  const [repostsLoading, setRepostsLoading] = useState(false);
  const [isAddModelOpen, setIsAddModelOpen] = useState(false);

  const { data: meData } = useGetMe();
  const isOwnProfile = meData?.username === username;

  const { data: profileData, isLoading: profileLoading } = useGetUserProfile(username, {
    query: {
      refetchInterval: 8000, // Refresh profile every 8 seconds
      staleTime: 3000,
    }
  } as any);
  const { data: postsData, isLoading: postsLoading } = useGetUserPosts(username, { limit: 20 } as any, {
    query: {
      refetchInterval: 6000, // Refresh user posts every 6 seconds
      staleTime: 2000,
    }
  } as any);
  const { mutate: updateProfile, isPending: isUpdating } = useUpdateMyProfile();
  const { mutate: followUserMutate } = useFollowUser();
  const { mutate: unfollowUserMutate } = useUnfollowUser();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    displayName: "",
    bio: "",
    websiteUrl: "",
    githubUrl: "",
    huggingfaceUrl: "",
    huggingfaceApiKey: "",
    statusEmoji: "💻",
    statusText: ""
  });

  useEffect(() => {
    if (profileData) {
      setEditForm({
        displayName: profileData.displayName || "",
        bio: profileData.bio || "",
        websiteUrl: (profileData as any).websiteUrl || "",
        githubUrl: (profileData as any).githubUrl || "",
        huggingfaceUrl: (profileData as any).huggingfaceUrl || "",
        huggingfaceApiKey: (profileData as any).huggingfaceApiKey || "",
        statusEmoji: (profileData as any).statusEmoji || "💻",
        statusText: (profileData as any).statusText || ""
      });
      setFollowersCount((profileData as any).followersCount || 0);
      setFollowingCount((profileData as any).followingCount || 0);
    }
  }, [profileData]);

  // Fetch user stories
  useEffect(() => {
    const fetchUserStories = async () => {
      try {
        const res = await fetch(`/api/stories?username=${encodeURIComponent(username)}`);
        if (res.ok) {
          const data = await res.json();
          setUserStories(data.items || []);
        }
      } catch (err) {
        console.error("Failed to fetch user stories:", err);
      }
    };

    fetchUserStories();
  }, [username]);

  // Fetch user models
  useEffect(() => {
    const fetchUserModels = async () => {
      try {
        setModelsLoading(true);
        const res = await fetch(`/api/users/${encodeURIComponent(username)}/models`);
        if (res.ok) {
          const data = await res.json();
          setUserModels(data.items || []);
          setModelsCount(data.items?.length || 0);
        }
      } catch (err) {
        console.error("Failed to fetch user models:", err);
      } finally {
        setModelsLoading(false);
      }
    };

    fetchUserModels();
  }, [username]);

  const loadChallenges = async () => {
    try {
      const res = await fetch("/api/challenges/unanswered");
      if (!res.ok) throw new Error("Failed to load challenges");
      const body = await res.json();
      setPendingChallenges(body.challenges || []);
    } catch (err) {
      console.error(err);
    }
  };

  const loadLeaderboardRow = async () => {
    try {
      const res = await fetch("/api/leaderboard/global");
      if (!res.ok) throw new Error("Failed to load leaderboard");
      const body = await res.json();
      setLeaderboardRow(body.leaderboard?.find((item: any) => item.username === username) ?? null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleVerifyChallenge = async (challengeId: number) => {
    setVerifyingChallengeId(challengeId);
    try {
      const res = await fetch(`/api/challenges/${challengeId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("Verification failed");
      await res.json();
      toast.success("Daily challenge verified!");
      setPendingChallenges((prev) => prev.filter((challenge) => challenge.id !== challengeId));
      await loadLeaderboardRow();
    } catch (err) {
      console.error(err);
      toast.error("Could not verify challenge.");
    } finally {
      setVerifyingChallengeId(null);
    }
  };

  const handleUpdate = () => {
    updateProfile({ data: editForm }, {
      onSuccess: () => {
        setIsEditModalOpen(false);
        toast.success("Profile updated!");
      }
    });
  };

  useEffect(() => {
    loadChallenges();
    loadLeaderboardRow();
  }, [username]);

  useEffect(() => {
    const realPosts = postsData?.items?.length || 0;
    const realCompleted = Number(leaderboardRow?.reputationScore) || 0;
    const totalContributions = realPosts + realCompleted;
    
    if (totalContributions === 0) {
      setHeatmap(Array.from({ length: 35 }, () => 0));
    } else {
      let remaining = totalContributions;
      const cells = Array.from({ length: 35 }, () => 0);
      
      for (let i = 0; i < 35 && remaining > 0; i++) {
        const factor = (i % 7 === 0 || i % 5 === 0) ? 2 : 1;
        const val = Math.min(4, Math.min(remaining, Math.floor(Math.random() * factor) + 1));
        cells[i] = val;
        remaining -= val;
      }
      
      while (remaining > 0) {
        const idx = Math.floor(Math.random() * 35);
        if (cells[idx] < 4) {
          cells[idx] += 1;
          remaining -= 1;
        } else {
          break;
        }
      }
      
      setHeatmap(cells);
    }
  }, [postsData?.items, leaderboardRow, username]);

  useEffect(() => {
    // Calculate Models count - posts with type "model" or tagged with model tags
    const models = (postsData?.items || []).filter((post: any) => 
      post.type === "model" || post.tags?.includes("model")
    ).length;
    setModelsCount(models);

    // Calculate Papers count - posts with type "paper" or tagged with paper tags
    const papers = (postsData?.items || []).filter((post: any) => 
      post.type === "paper" || post.tags?.includes("paper") || post.tags?.includes("research")
    ).length;
    setPapersCount(papers);

    // Calculate streak - count consecutive non-zero days from the end
    let streak = 0;
    for (let i = heatmap.length - 1; i >= 0; i--) {
      if (heatmap[i] > 0) {
        streak++;
      } else {
        break;
      }
    }
    setStreakCount(streak);
  }, [postsData?.items, heatmap]);

  useEffect(() => {
    if (activeTab === "Reposts" && !repostsLoading && userReposts.length === 0) {
      setRepostsLoading(true);
      fetch(`/api/users/${username}/reposts`)
        .then(res => res.json())
        .then(data => {
          setUserReposts(data.posts || []);
        })
        .catch(err => {
          console.error("Failed to fetch reposts", err);
        })
        .finally(() => {
          setRepostsLoading(false);
        });
    }
  }, [activeTab, username]);

  if (profileLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-3">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="italic text-sm">Loading profile...</p>
      </div>
    );
  }

  const user = profileData as any;

  // Redirect if no username or user not found
  if (!username || !user) {
    // Redirect to own profile if no username provided
    if (!username && meData?.username) {
      setLocation(`/profile/${meData.username}`);
      return null;
    }
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-3">
        <p className="text-sm">User not found.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Banner */}
      <div className="h-32 bg-gradient-to-br from-primary/40 via-primary/20 to-accent/20 relative">
        {isOwnProfile && (
          <button 
            onClick={() => setIsEditModalOpen(true)}
            className="absolute top-3 right-3 w-8 h-8 bg-black/40 rounded-full flex items-center justify-center text-white hover:bg-black/60 transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Profile header */}
      <div className="px-4 pb-4 border-b border-border/50">
        <div className="flex items-end justify-between -mt-12 mb-4">
          <div className="relative cursor-pointer group" onClick={() => {
            if (userStories.length > 0) {
              setViewedStories(new Set(userStories.map((s: any) => s.id)));
            }
          }}>
            {/* Story ring indicator */}
            {userStories.length > 0 && (
              <div className={cn(
                "absolute -inset-1.5 rounded-full transition-all duration-300",
                viewedStories.size === userStories.length 
                  ? "bg-gradient-to-r from-slate-400/50 to-slate-500/50" // Darker when viewed
                  : "bg-gradient-to-r from-primary/80 to-accent/80 group-hover:from-primary group-hover:to-accent" // Bright when unseen
              )} />
            )}
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-3xl font-bold border-4 border-background shadow-xl relative z-10">
              {user.displayName[0]}
            </div>
          </div>
          
          {isOwnProfile ? (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setIsEditModalOpen(true)}
              className="px-6 py-2 rounded-full text-sm font-bold border border-border text-foreground hover:bg-muted transition-all"
            >
              Edit Profile
            </motion.button>
          ) : (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                if (following) {
                  unfollowUserMutate({ username: username });
                  setFollowing(false);
                  setFollowersCount(prev => Math.max(0, prev - 1));
                } else {
                  followUserMutate({ username: username });
                  setFollowing(true);
                  setFollowersCount(prev => prev + 1);
                }
              }}
              className={cn(
                "px-6 py-2 rounded-full text-sm font-bold border transition-all",
                following
                  ? "bg-transparent border-border text-foreground hover:border-destructive hover:text-destructive"
                  : "bg-primary border-primary text-white hover:bg-primary/90 sota-glow-purple"
              )}
            >
              {following ? "Following" : "Follow"}
            </motion.button>
          )}
        </div>

        <div className="mb-3">
          <div className="flex items-center gap-2.5 mb-0.5 flex-wrap">
            <h1 className="text-xl font-bold text-foreground">{user.displayName}</h1>
            {user.isVerified && <BadgeCheck className="w-5 h-5 text-primary shrink-0" />}
            {user.statusEmoji && (
              <span 
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-slate-100 border border-slate-200/60 rounded-full text-xs font-semibold text-slate-700 shadow-xs cursor-help"
                title={user.statusText || "Status"}
              >
                <span>{user.statusEmoji}</span>
                {user.statusText && <span className="text-[10px] text-slate-500 max-w-[120px] truncate">{user.statusText}</span>}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">@{user.username}</p>
        </div>

        {user.bio && (
          <p className="text-sm text-foreground/90 leading-relaxed mb-4 max-w-lg">{user.bio}</p>
        )}

        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground mb-4">
          {user.githubUrl && (
            <a href={user.githubUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-primary transition-colors">
              <Github className="w-4 h-4" />
              GitHub
            </a>
          )}
          {user.websiteUrl && (
            <a href={user.websiteUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-primary transition-colors">
              <Link className="w-4 h-4" />
              {user.websiteUrl.replace("https://", "")}
            </a>
          )}
          {(user as any).huggingfaceUrl && (
            <a href={(user as any).huggingfaceUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-primary transition-colors">
              <span className="inline-flex items-center justify-center w-4 h-4 bg-primary/20 rounded text-[9px] font-bold">HF</span>
              Hugging Face
            </a>
          )}
          {(user as any).huggingfaceApiKey && (
            <div className="flex items-center gap-1.5 text-emerald-600">
              <span className="inline-flex items-center justify-center w-4 h-4 bg-emerald-100 rounded text-[9px] font-bold">✓</span>
              HF API Connected
            </div>
          )}
        </div>

        <div className="flex gap-6 text-sm mb-6 flex-wrap">
          <div className="flex gap-1">
            <span className="font-bold text-foreground">{followersCount.toLocaleString()}</span>
            <span className="text-muted-foreground">Followers</span>
          </div>
          <div className="flex gap-1">
            <span className="font-bold text-foreground">{followingCount.toLocaleString()}</span>
            <span className="text-muted-foreground">Following</span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-2">
          {[
            { icon: Cpu,      label: "Models",     value: modelsCount },
            { icon: BookOpen, label: "Papers",      value: papersCount },
            { icon: Flame,    label: "Streak",     value: `${streakCount} 🔥` },
            { icon: BarChart3, label: "Reputation", value: leaderboardRow?.reputationScore ?? "---" },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="bg-muted/30 rounded-2xl p-4 text-center border border-border/20">
              <Icon className="w-5 h-5 text-primary/60 mx-auto mb-2" />
              <p className="text-lg font-bold text-foreground">{value}</p>
              <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          {/* Tabs Navigation */}
          <div className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border/50 overflow-x-auto">
            <div className="flex px-2 min-w-max">
              {TABS.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className="px-6 py-4 text-sm font-bold transition-colors relative whitespace-nowrap"
                  style={{ color: activeTab === tab ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))" }}
                >
                  {tab}
                  {activeTab === tab && (
                    <motion.div
                      layoutId="profile-tab-line"
                      className="absolute bottom-0 left-4 right-4 h-1 rounded-full bg-primary"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Tab Content */}
          <div className="min-h-[50vh]">
            <AnimatePresence mode="wait">
              {activeTab === "Posts" && (
                <motion.div
                  key="posts-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="divide-y divide-border/50"
                >
                  {postsLoading ? (
                    <div className="py-20 text-center text-muted-foreground animate-pulse italic text-sm">
                      Loading shared insights...
                    </div>
                  ) : (
                    (postsData?.items || []).map((post: any) => (
                      <PostCard key={post.id} post={post} />
                    ))
                  )}
                  {postsData?.items?.length === 0 && !postsLoading && (
                    <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-4">
                      <div className="w-16 h-16 rounded-3xl bg-muted/30 flex items-center justify-center">
                        <UserIcon className="w-8 h-8 opacity-20" />
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-foreground">No posts yet</p>
                        <p className="text-sm">When @{user.username} shares something, it will appear here.</p>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === "Models" && (
                <motion.div
                  key="models-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="p-4 space-y-4"
                >
                  {/* Header with Add Button */}
                  {isOwnProfile && (
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h3 className="text-base font-bold text-foreground">My Models</h3>
                        <p className="text-xs text-muted-foreground mt-1">
                          Share your AI models with the community
                        </p>
                      </div>
                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setIsAddModelOpen(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-primary text-white font-bold rounded-full text-sm hover:bg-primary/90 transition-colors sota-glow-purple"
                      >
                        <Plus className="w-4 h-4" />
                        Add Model
                      </motion.button>
                    </div>
                  )}

                  {modelsLoading ? (
                    <div className="py-20 text-center text-muted-foreground animate-pulse italic text-sm">
                      Loading models...
                    </div>
                  ) : userModels.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                      <div className="w-16 h-16 rounded-full bg-muted/30 flex items-center justify-center mb-4">
                        <Cpu className="w-8 h-8 text-muted-foreground/50" />
                      </div>
                      <h3 className="font-bold text-foreground mb-2">No Models Yet</h3>
                      <p className="text-sm text-muted-foreground max-w-sm mb-4">
                        {isOwnProfile
                          ? "Share your AI models with the community. Start by adding your first model!"
                          : "This user hasn't shared any models yet."}
                      </p>
                      {isOwnProfile && (
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setIsAddModelOpen(true)}
                          className="px-6 py-2 bg-primary text-white font-bold rounded-full text-sm hover:bg-primary/90 transition-colors"
                        >
                          Add Your First Model
                        </motion.button>
                      )}
                    </div>
                  ) : (
                    <div className="grid gap-4">
                      <AnimatePresence>
                        {userModels.map((model: any, idx: number) => (
                          <motion.div
                            key={model.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            className="border border-border/50 rounded-2xl p-5 bg-white dark:bg-slate-900/50 hover:border-primary/30 transition-all group"
                          >
                            {/* Header */}
                            <div className="flex items-start justify-between mb-3">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <h3 className="font-bold text-foreground text-base">{model.name}</h3>
                                  {model.apiValidationStatus === "valid" && (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground">{model.description}</p>
                              </div>
                            </div>

                            {/* Base Model Badge */}
                            <div className="mb-3 flex flex-wrap gap-2">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-primary/10 border border-primary/20 rounded-full text-xs font-semibold text-primary">
                                <Cpu className="w-3 h-3" />
                                {model.baseModel}
                              </span>
                            </div>

                            {/* Capabilities Grid */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
                              {/* Quantization */}
                              <div className="bg-slate-100 dark:bg-slate-800 rounded-lg p-3">
                                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mb-1">
                                  Quantization
                                </p>
                                <p className="text-sm font-bold text-foreground">
                                  {model.capabilities.quantization || "Unknown"}
                                </p>
                              </div>

                              {/* Context Length */}
                              {model.capabilities.contextLength && (
                                <div className="bg-slate-100 dark:bg-slate-800 rounded-lg p-3">
                                  <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mb-1">
                                    Context
                                  </p>
                                  <p className="text-sm font-bold text-foreground">
                                    {(model.capabilities.contextLength / 1000).toFixed(1)}K
                                  </p>
                                </div>
                              )}

                              {/* Max Tokens */}
                              {model.capabilities.maxTokens && (
                                <div className="bg-slate-100 dark:bg-slate-800 rounded-lg p-3">
                                  <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mb-1">
                                    Max Tokens
                                  </p>
                                  <p className="text-sm font-bold text-foreground">
                                    {(model.capabilities.maxTokens / 1000).toFixed(1)}K
                                  </p>
                                </div>
                              )}

                              {/* Rate Limit */}
                              <div className="bg-slate-100 dark:bg-slate-800 rounded-lg p-3">
                                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mb-1">
                                  Rate Limit
                                </p>
                                <p className="text-sm font-bold text-foreground flex items-center gap-1">
                                  <Zap className="w-3 h-3" />
                                  {model.rateLimitConfig.requestsPerMinute}/min
                                </p>
                              </div>
                            </div>

                            {/* Supported Formats */}
                            {model.capabilities.supportedFormats && model.capabilities.supportedFormats.length > 0 && (
                              <div className="pt-3 border-t border-border/30">
                                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mb-2">
                                  Supported Formats
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  {model.capabilities.supportedFormats.map((format: string) => (
                                    <span
                                      key={format}
                                      className="text-xs px-2 py-1 bg-accent/10 border border-accent/20 rounded-full text-accent font-semibold"
                                    >
                                      {format}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Footer Info */}
                            <div className="mt-4 pt-3 border-t border-border/30 flex items-center justify-between text-xs text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <Lock className="w-3 h-3" />
                                API Key Encrypted
                              </div>
                              <span>Added {new Date(model.createdAt).toLocaleDateString()}</span>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === "Reposts" && (
                <motion.div
                  key="reposts-tab"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-4"
                >
                  {repostsLoading ? (
                    <div className="flex justify-center py-12">
                      <div className="w-6 h-6 border-3 border-primary border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : userReposts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 text-muted-foreground italic text-sm">
                      No reposts yet. Repost posts to share them with your followers!
                    </div>
                  ) : (
                    <AnimatePresence mode="popLayout">
                      {userReposts.map((post) => (
                        <PostCard key={post.id} post={post} />
                      ))}
                    </AnimatePresence>
                  )}
                </motion.div>
              )}

              {activeTab !== "Posts" && activeTab !== "Models" && activeTab !== "Reposts" && (
                <motion.div
                  key="empty-tab"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center justify-center py-24 text-muted-foreground italic text-sm"
                >
                  No {activeTab.toLowerCase()} data found for this profile.
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="glass-card rounded-3xl border border-border/50 p-5 bg-white shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <Flame className="w-5 h-5 text-amber-500" />
              <div>
                <p className="text-sm font-bold text-foreground">Challenge Wall</p>
                <p className="text-xs text-muted-foreground">Unresolved benchmark challenges waiting for your verification.</p>
              </div>
            </div>
            <div className="space-y-3">
              {pendingChallenges.length === 0 ? (
                <div className="rounded-3xl bg-muted/50 p-4 text-sm text-muted-foreground">
                  No active challenges. Stay sharp and invite your peers to compete.
                </div>
              ) : pendingChallenges.map((challenge) => (
                <div key={challenge.id} className="rounded-3xl border border-border/50 p-4 bg-slate-50">
                  <p className="text-sm font-semibold text-foreground">{challenge.message}</p>
                  <p className="mt-2 text-[11px] text-muted-foreground">From @{challenge.actorId || "anonymous"}</p>
                  <button
                    onClick={() => handleVerifyChallenge(challenge.id)}
                    disabled={verifyingChallengeId === challenge.id}
                    className="mt-4 w-full rounded-full bg-primary px-3 py-2 text-sm font-bold text-white hover:bg-primary/90 transition-all disabled:opacity-60"
                  >
                    {verifyingChallengeId === challenge.id ? "Verifying…" : "Mark Complete"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card rounded-3xl border border-border/50 p-5 bg-white shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <BarChart3 className="w-5 h-5 text-primary" />
              <div>
                <p className="text-sm font-bold text-foreground">Research Portfolio</p>
                <p className="text-xs text-muted-foreground">GitHub-style contribution activity.</p>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {heatmap.map((value, index) => (
                <div
                  key={index}
                  className={cn(
                    "h-7 rounded-xl border border-border/10 transition-colors",
                    value === 0 ? "bg-slate-100" :
                    value === 1 ? "bg-emerald-100" :
                    value === 2 ? "bg-emerald-200" :
                    value === 3 ? "bg-emerald-300" : "bg-emerald-500"
                  )}
                  title={`${value * 20}% activity`}
                />
              ))}
            </div>
            <div className="mt-3 text-[11px] text-muted-foreground">
              Strong streaks reflect consistent challenge completion and model research contributions.
            </div>
          </div>
        </aside>
      </div>

      {/* Edit Profile Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="sm:max-w-[650px] max-h-[90vh] overflow-y-auto no-scrollbar rounded-3xl bg-background p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">Edit Profile</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4">
            {/* Display Name */}
            <div className="grid gap-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Display Name</label>
              <input
                value={editForm.displayName}
                onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                placeholder="Your display name"
              />
            </div>

            {/* Website */}
            <div className="grid gap-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Website</label>
              <input
                value={editForm.websiteUrl}
                onChange={(e) => setEditForm({ ...editForm, websiteUrl: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                placeholder="https://yourwebsite.com"
              />
            </div>

            {/* GitHub Profile */}
            <div className="grid gap-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">GitHub Profile</label>
              <input
                value={editForm.githubUrl}
                onChange={(e) => setEditForm({ ...editForm, githubUrl: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                placeholder="https://github.com/yourname"
              />
            </div>

            {/* Hugging Face Profile */}
            <div className="grid gap-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Hugging Face Profile</label>
              <input
                value={editForm.huggingfaceUrl}
                onChange={(e) => setEditForm({ ...editForm, huggingfaceUrl: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                placeholder="https://huggingface.co/yourname"
              />
            </div>

            {/* Status */}
            <div className="grid gap-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Status</label>
              <div className="grid grid-cols-[70px_1fr] gap-2">
                <select
                  value={editForm.statusEmoji}
                  onChange={(e) => setEditForm({ ...editForm, statusEmoji: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-2 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20 text-center font-bold text-xs"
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
                  value={editForm.statusText}
                  onChange={(e) => setEditForm({ ...editForm, statusText: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                  placeholder="What's focus?"
                />
              </div>
            </div>

            {/* Hugging Face API Key */}
            <div className="grid gap-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>Hugging Face API Key</span>
                <span className="text-[9px] font-normal text-muted-foreground">Requests account identity</span>
              </label>
              <input
                type={editForm.huggingfaceApiKey ? "password" : "text"}
                value={editForm.huggingfaceApiKey}
                onChange={(e) => setEditForm({ ...editForm, huggingfaceApiKey: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-semibold"
                placeholder="hf_xxxxxxxxxxxxx"
              />
            </div>

            {/* Bio (Full Width) */}
            <div className="grid gap-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Bio</label>
              <textarea
                value={editForm.bio}
                onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[80px] resize-none text-xs leading-relaxed"
                placeholder="Tell us about yourself"
              />
            </div>
          </div>
          <DialogFooter>
            <button
              onClick={handleUpdate}
              disabled={isUpdating}
              className="w-full bg-primary text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-primary/25 hover:bg-primary/95 transition-all text-xs"
            >
              {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Model Modal */}
      <AddModelModal
        isOpen={isAddModelOpen}
        onClose={() => setIsAddModelOpen(false)}
        onSuccess={() => {
          const fetchUserModels = async () => {
            try {
              setModelsLoading(true);
              const res = await fetch(`/api/users/${encodeURIComponent(username)}/models`);
              if (res.ok) {
                const data = await res.json();
                setUserModels(data.items || []);
                setModelsCount(data.items?.length || 0);
              }
            } catch (err) {
              console.error("Failed to fetch user models:", err);
            } finally {
              setModelsLoading(false);
            }
          };
          fetchUserModels();
        }}
      />
    </div>
  );
}
