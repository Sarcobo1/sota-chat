import { useLocation, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home, Compass, Cpu, BookOpen, Swords, Radio,
  MessageSquare, Bell, User, Search, Zap, Plus, LogOut, X, Loader2,
  Sun, Moon, Server, Trophy, FlaskConical
} from "lucide-react";
import { useTheme } from "next-themes";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { getGetFeedQueryKey, useGetUsers, useGetMe, useFollowUser, useUnfollowUser, setAuthTokenGetter } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ComposePost from "@/components/ComposePost";
import ComposeStory from "@/components/ComposeStory";
import OnboardingModal from "@/components/OnboardingModal";
import PostCard from "@/components/PostCard";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

const MAIN_NAV = [
  { href: "/",              icon: Home,          label: "Feed" },
  { href: "/explore",      icon: Compass,       label: "Explore" },
  { href: "/dashboard",    icon: Server,        label: "Dashboard" },
  { href: "/arena",        icon: Zap,           label: "Arena" },
  { href: "/messages",     icon: MessageSquare, label: "Messages" },
  { href: "plus",          icon: Plus,          label: "Post" },
  { href: "/notifications",icon: Bell,          label: "Alerts", badge: true },
];

const MORE_NAV = [
  { href: "/models",       icon: Cpu,           label: "Models" },
  { href: "/papers",       icon: BookOpen,      label: "Papers" },
  { href: "/benchmarks",   icon: Swords,        label: "Battles" },
  { href: "/rooms",        icon: Radio,         label: "Rooms" },
  { href: "/leaderboard",  icon: Trophy,        label: "Leaderboard" },
];

interface NavItemProps {
  href: string;
  icon: React.ElementType;
  label: string;
  active: boolean;
}

function NavItem({ href, icon: Icon, label, active }: NavItemProps) {
  return (
    <Link href={href}>
      <motion.div
        whileHover={{ x: 2 }}
        whileTap={{ scale: 0.97 }}
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-200 group",
          active
            ? "bg-primary/10 text-primary shadow-sm shadow-primary/5"
            : "text-muted-foreground hover:text-primary hover:bg-primary/5"
        )}
      >
        <div className={cn(
          "flex items-center justify-center w-8 h-8 rounded-lg transition-all",
          active ? "bg-primary/20" : "group-hover:bg-primary/5"
        )}>
          <Icon className="w-4 h-4" />
        </div>
        <span className="text-sm font-medium">{label}</span>
        {active && (
          <motion.div
            layoutId="nav-indicator"
            className="ml-auto w-1.5 h-1.5 rounded-full bg-primary"
          />
        )}
      </motion.div>
    </Link>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { theme, setTheme } = useTheme();
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [initialPostContent, setInitialPostContent] = useState("");
  const [trending, setTrending] = useState<any[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(true);
  const [hashtag, setHashtag] = useState<string | null>(null);
  const [hashtagPosts, setHashtagPosts] = useState<any[]>([]);
  const [hashtagPostsLoading, setHashtagPostsLoading] = useState(false);
  const [followingUsers, setFollowingUsers] = useState<Set<string>>(new Set());

  const fetchTrending = async () => {
    try {
      const res = await fetch("/api/posts/trending");
      if (res.ok) {
        const data = await res.json();
        setTrending(data.trending || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setTrendingLoading(false);
    }
  };

  const fetchHashtagPosts = async (tag: string) => {
    setHashtagPostsLoading(true);
    try {
      const res = await fetch(`/api/posts?tag=${encodeURIComponent(tag)}`);
      if (res.ok) {
        const data = await res.json();
        setHashtagPosts(data.items || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setHashtagPostsLoading(false);
    }
  };

  useEffect(() => {
    fetchTrending();
    // Refresh trending every 10 seconds
    const interval = setInterval(fetchTrending, 10000);
    return () => clearInterval(interval);
  }, [location]);
  const [initialPostMetadata, setInitialPostMetadata] = useState<any>(null);
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [initialStoryData, setInitialStoryData] = useState<any>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  
  const queryClient = useQueryClient();
  const { data: usersData, isLoading: usersLoading } = useGetUsers({ limit: 4 }, {
    query: {
      queryKey: ["suggested-users"],
      refetchInterval: 15000, // Refresh suggested users every 15 seconds
      staleTime: 5000,
    }
  });
  const { data: myProfile } = useGetMe();
  const { mutate: followUser } = useFollowUser();
  const { mutate: unfollowUser } = useUnfollowUser();
  const suggestedUsers = (usersData as any)?.items ?? [];

  useEffect(() => {
    if (myProfile && !(myProfile as any).hasCompletedOnboarding) {
      setOnboardingOpen(true);
    }
  }, [myProfile]);

  useEffect(() => {
    const handleOpenPost = (e: any) => {
      setInitialPostContent(e.detail?.content || "");
      setInitialPostMetadata(e.detail?.metadata || null);
      setPostModalOpen(true);
    };
    const handleOpenStory = (e: any) => {
      setInitialStoryData(e.detail || null);
      setStoryModalOpen(true);
    };

    window.addEventListener("open-post-modal", handleOpenPost);
    window.addEventListener("open-story-modal", handleOpenStory);
    return () => {
      window.removeEventListener("open-post-modal", handleOpenPost);
      window.removeEventListener("open-story-modal", handleOpenStory);
    };
  }, []);

  const handlePostCreated = () => {
    setPostModalOpen(false);
    setInitialPostContent("");
    setInitialPostMetadata(null);
    queryClient.invalidateQueries({ queryKey: getGetFeedQueryKey() });
  };

  const handleLogout = async () => {
    try {
      // Clear auth token getter
      setAuthTokenGetter(null);
      
      // Clear React Query cache
      queryClient.clear();
      
      // Clear all localStorage
      localStorage.clear();
      
      // Clear all sessionStorage
      sessionStorage.clear();
      
      // Sign out from Supabase
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      toast.success("Logged out");
      setLocation("/login");
    } catch (err: any) {
      toast.error(err.message || "Logout failed");
    }
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Left Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r border-border/50 bg-white/40 backdrop-blur-xl p-4 shrink-0 shadow-sm z-20 overflow-x-hidden">
        <div className="flex items-center gap-2 px-1 py-1 mb-6">
          <img src="/logo.png" alt="SOTA Chat Logo" className="w-10 h-10 object-contain transition-transform hover:scale-105 cursor-pointer shrink-0 brightness-0 dark:invert opacity-85" />
          <span className="text-xl font-bold gradient-text-purple tracking-tight">SOTA Chat</span>
        </div>

        <nav className="flex flex-col gap-1 flex-1 overflow-y-auto overflow-x-hidden no-scrollbar">
          <div className="space-y-1 mb-4">
            {MAIN_NAV.map((item) => (
              item.href !== "plus" && (
                <NavItem
                  key={item.href}
                  href={item.href}
                  icon={item.icon}
                  label={item.label}
                  active={location === item.href}
                />
              )
            ))}
            
            <div className="mt-2 px-3">
              <motion.button
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setPostModalOpen(true)}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-primary text-white font-bold text-sm shadow-xl shadow-primary/25 hover:bg-primary/90 transition-all"
              >
                <Plus className="w-5 h-5" />
                Post
              </motion.button>
            </div>
          </div>

          <div className="pt-4 border-t border-border/40 space-y-1">
            <p className="px-4 text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2">Discover</p>
            {MORE_NAV.map((item) => (
              <NavItem
                key={item.href}
                href={item.href}
                icon={item.icon}
                label={item.label}
                active={location === item.href}
              />
            ))}
          </div>
        </nav>


        <div className="mt-4 pt-4 border-t border-border/40 space-y-1">
          <Link href={`/profile/${myProfile?.username || "profile"}`}>
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-primary/5 cursor-pointer transition-colors group">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-[#ff9a9e] flex items-center justify-center text-white text-xs font-bold shadow-md overflow-hidden">
                {myProfile?.avatarUrl ? (
                  <img src={myProfile.avatarUrl ?? undefined} alt={myProfile.displayName ?? ""} className="w-full h-full object-cover" />
                ) : (
                  myProfile?.displayName?.[0]?.toUpperCase() || "U"
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-800 truncate">{myProfile?.displayName || "User"}</p>
                <p className="text-xs text-muted-foreground truncate">@{myProfile?.username || "user"}</p>
              </div>
              <User className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
            </div>
          </Link>

          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-muted-foreground hover:text-primary hover:bg-primary/5 transition-colors group"
          >
            <div className="flex items-center justify-center w-9 h-9 rounded-xl group-hover:bg-primary/10 transition-colors">
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-500 fill-amber-500" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-600 fill-indigo-600" />
              )}
            </div>
            <span className="text-sm font-bold">
              {theme === "dark" ? "Light Mode" : "Dark Mode"}
            </span>
          </button>
          
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors group"
          >
            <div className="flex items-center justify-center w-9 h-9 rounded-xl group-hover:bg-destructive/10 transition-colors">
              <LogOut className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold">Log Out</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <div className={cn(
          "mx-auto pb-24 md:pb-0",
          location === "/arena" ? "max-w-4xl" : "max-w-2xl"
        )}>
          {children}
        </div>
      </main>

      {/* Right Sidebar */}
      <aside className="hidden lg:flex flex-col w-80 border-l border-border/50 bg-sidebar/50 p-4 shrink-0 overflow-y-auto">
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search SOTA Chat…"
            className="w-full bg-card border border-border rounded-xl pl-9 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
          />
        </div>

        <div className="glass-card rounded-xl p-4 mb-4">
          <h3 className="text-sm font-semibold text-foreground mb-3">Trending in AI</h3>
          <div className="flex flex-col gap-2">
            {trendingLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              trending.slice(0, 6).map((topic) => (
                <motion.div 
                  key={topic.tag} 
                  className="flex items-center justify-between cursor-pointer hover:bg-white/5 p-2 -mx-2 px-2 rounded transition-colors"
                  onClick={() => {
                    setHashtag(topic.tag);
                    fetchHashtagPosts(topic.tag);
                  }}
                  whileHover={{ x: 2 }}
                >
                  <span className="text-sm text-primary hover:underline capitalize">{topic.tag}</span>
                  <span className="text-xs text-muted-foreground">{topic.posts} posts</span>
                </motion.div>
              ))
            )}
          </div>
        </div>

        <div className="glass-card rounded-xl p-4">
          <h3 className="text-sm font-semibold text-foreground mb-3">Who to Follow</h3>
          <div className="flex flex-col gap-3">
            {usersLoading && (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-center gap-3 animate-pulse">
                    <div className="w-9 h-9 rounded-full bg-muted/50" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-muted/50 rounded w-2/3" />
                      <div className="h-2 bg-muted/50 rounded w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!usersLoading && suggestedUsers.map((person: any) => {
              const isFollowing = followingUsers.has(person.username);
              return (
                <div key={person.username} className="flex items-center gap-3 group">
                  <Link href={`/profile/${person.username}`}>
                    <div className="flex items-center gap-3 cursor-pointer flex-1">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary/60 to-accent/60 flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm">
                        {person.avatarUrl ? (
                          <img src={person.avatarUrl} alt={person.username} className="w-full h-full rounded-full object-cover" />
                        ) : (
                          person.displayName[0]
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-foreground truncate group-hover:text-primary transition-colors">{person.displayName}</p>
                        <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                          @{person.username}
                          {person.isVerified && <Zap className="w-2.5 h-2.5 text-primary fill-primary" />}
                        </p>
                      </div>
                    </div>
                  </Link>
                  <motion.button 
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      if (isFollowing) {
                        unfollowUser({ username: person.username });
                        setFollowingUsers(prev => {
                          const newSet = new Set(prev);
                          newSet.delete(person.username);
                          return newSet;
                        });
                      } else {
                        followUser({ username: person.username });
                        setFollowingUsers(prev => new Set([...prev, person.username]));
                      }
                    }}
                    className={cn(
                      "text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all shrink-0 whitespace-nowrap",
                      isFollowing
                        ? "bg-transparent border border-border text-foreground hover:border-destructive hover:text-destructive"
                        : "border border-primary/30 text-primary hover:bg-primary hover:text-white"
                    )}
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </motion.button>
                </div>
              );
            })}
          </div>
        </div>
      </aside>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-lg border-t border-border/50 flex justify-around items-center px-2 py-3 z-50 h-16">
        {MAIN_NAV.filter(item => item.href !== "/arena").map((item, idx) => {
          if (item.href === "plus") {
            return (
              <div key="plus" className="relative -top-4">
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setPostModalOpen(true)}
                  className="w-14 h-14 rounded-full bg-primary text-white shadow-2xl flex items-center justify-center sota-glow-purple border-4 border-background"
                >
                  <Plus className="w-7 h-7" />
                </motion.button>
              </div>
            );
          }
          const Icon = item.icon;
          const isActive = location === item.href || (item.href.startsWith("/profile") && location.startsWith("/profile"));
          return (
            <Link key={item.href} href={item.href}>
              <div className={cn("flex flex-col items-center gap-0.5 relative", isActive ? "text-primary" : "text-muted-foreground")}>
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{item.label}</span>
                {item.badge && (
                  <span className="absolute top-0 right-0 w-2 h-2 bg-rose-500 rounded-full border border-white" />
                )}
              </div>
            </Link>
          );
        })}
      </nav>

      {/* Onboarding Modal */}
      <OnboardingModal open={onboardingOpen} onOpenChange={setOnboardingOpen} />

      <Dialog open={postModalOpen} onOpenChange={setPostModalOpen}>
        <DialogContent className="fixed left-0 top-0 translate-x-0 translate-y-0 w-full h-[100dvh] sm:left-[50%] sm:top-[50%] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:max-w-[550px] sm:h-auto bg-background p-0 border-none sm:rounded-3xl shadow-2xl overflow-hidden gap-0 flex flex-col animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-0 duration-300">
          <div className="flex items-center justify-between p-4 border-b border-border/50 bg-white/50 backdrop-blur-md sticky top-0 z-10">
            <button onClick={() => setPostModalOpen(false)} className="md:hidden p-2 -ml-2 text-muted-foreground hover:text-foreground transition-colors"><X className="w-5 h-5" /></button>
            <DialogTitle className="text-base font-bold">Compose Post</DialogTitle>
            <div className="w-9 md:hidden" />
          </div>
          <div className="flex-1 overflow-y-auto pt-2">
            <ComposePost onPostCreated={handlePostCreated} initialContent={initialPostContent} metadata={initialPostMetadata} />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={hashtag !== null} onOpenChange={(open) => !open && setHashtag(null)}>
        <DialogContent className="fixed left-0 top-0 translate-x-0 translate-y-0 w-full h-[100dvh] sm:left-[50%] sm:top-[50%] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:max-w-[550px] sm:h-auto bg-background p-0 border-none sm:rounded-3xl shadow-2xl overflow-hidden gap-0 flex flex-col animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-0 duration-300">
          <div className="flex items-center justify-between p-4 border-b border-border/50 bg-white/50 backdrop-blur-md sticky top-0 z-10">
            <button onClick={() => setHashtag(null)} className="md:hidden p-2 -ml-2 text-muted-foreground hover:text-foreground transition-colors"><X className="w-5 h-5" /></button>
            <DialogTitle className="text-base font-bold capitalize">#{hashtag}</DialogTitle>
            <div className="w-9 md:hidden" />
          </div>
          <div className="flex-1 overflow-y-auto">
            {hashtagPostsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : hashtagPosts.length > 0 ? (
              <div className="divide-y divide-border/50">
                {hashtagPosts.map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <p className="text-sm">No posts found with #{hashtag}</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ComposeStory 
        open={storyModalOpen} 
        onOpenChange={setStoryModalOpen}
        initialData={initialStoryData}
        onStoryCreated={() => {
          setInitialStoryData(null);
          queryClient.invalidateQueries({ queryKey: ["stories"] });
        }}
      />
    </div>
  );
}
