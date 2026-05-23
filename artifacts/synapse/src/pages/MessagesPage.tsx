import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquare, Search, Send, ThumbsUp, CheckCircle, Plus, X, Loader2, Sparkles, User, Radio, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useGetMe } from "@workspace/api-client-react";

interface QATopic {
  id: number;
  title: string;
  slug: string;
  description: string;
  category: string;
  answerCount: number;
  viewCount: number;
  createdAt: string;
}

interface Answer {
  id: number;
  topicId: number;
  content: string;
  upvotes: number;
  isAccepted: boolean;
  createdAt: string;
  author: {
    id: number;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

interface Conversation {
  id: number;
  type: string;
  title: string | null;
  lastMessageAt: string | null;
  createdAt: string;
}

interface Message {
  id: number;
  content: string;
  mediaUrl: string | null;
  b2Path: string | null;
  createdAt: string;
  sender: {
    id: number;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export default function MessagesPage() {
  const [activeTab, setActiveTab] = useState<"qa" | "dms">("qa");
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);

  // Q&A States
  const [search, setSearch] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<QATopic | null>(null);
  const [newAnswer, setNewAnswer] = useState("");
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [userUpvotedAnswers, setUserUpvotedAnswers] = useState<Set<number>>(new Set());
  const [upvotingAnswerId, setUpvotingAnswerId] = useState<number | null>(null);
  const [showNewTopicModal, setShowNewTopicModal] = useState(false);
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [newTopicDesc, setNewTopicDesc] = useState("");
  const [newTopicCategory, setNewTopicCategory] = useState("General");
  const [topics, setTopics] = useState<QATopic[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [loadingQA, setLoadingQA] = useState(true);

  // DM States
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMsg, setNewMsg] = useState("");
  const [isSendingMsg, setIsSendingMsg] = useState(false);
  const [loadingDMs, setLoadingDMs] = useState(false);
  const [loadingMsgHistory, setLoadingMsgHistory] = useState(false);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Use proper hook instead of raw fetch
  const { data: myProfileFromHook } = useGetMe();

  useEffect(() => {
    if (myProfileFromHook) {
      setMyProfile(myProfileFromHook);
    }
  }, [myProfileFromHook]);

  // Fetch Q&A Topics
  const fetchTopics = async () => {
    setLoadingQA(true);
    try {
      const res = await fetch("/api/qa");
      if (res.ok) {
        const data = await res.json();
        setTopics(data.topics || []);
      }
    } catch (err) {
      console.error("Failed to fetch Q&A topics:", err);
    } finally {
      setLoadingQA(false);
    }
  };

  useEffect(() => {
    if (activeTab === "qa") {
      fetchTopics();
    }
  }, [activeTab]);

  // Fetch Topic Details & Answers
  const fetchTopicDetails = async (slug: string) => {
    try {
      const res = await fetch(`/api/qa/${slug}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedTopic(data.topic);
        setAnswers(data.answers || []);
        
        // Track which answers the current user has upvoted
        const upvotedIds = new Set<number>();
        (data.answers || []).forEach((answer: Answer & { userUpvoted?: boolean }) => {
          if (answer.userUpvoted) {
            upvotedIds.add(answer.id);
          }
        });
        setUserUpvotedAnswers(upvotedIds);
      }
    } catch (err) {
      console.error("Failed to load topic details:", err);
      toast.error("Could not load details.");
    }
  };

  // Fetch Conversations (DMs)
  const fetchConversations = async () => {
    setLoadingDMs(true);
    try {
      const res = await fetch("/api/messages/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch (err) {
      console.error("Failed to fetch conversations:", err);
    } finally {
      setLoadingDMs(false);
    }
  };

  useEffect(() => {
    if (activeTab === "dms") {
      fetchConversations();
    }
  }, [activeTab]);

  // Fetch Messages for Conversation
  const fetchMessages = async (convId: number) => {
    try {
      const res = await fetch(`/api/messages/conversations/${convId}/messages`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      }
    } catch (err) {
      console.error("Failed to load message history:", err);
    }
  };

  const handleSelectConversation = async (conv: Conversation) => {
    setSelectedConv(conv);
    setLoadingMsgHistory(true);
    await fetchMessages(conv.id);
    setLoadingMsgHistory(false);
  };

  // Poll for messages in active DM chat
  useEffect(() => {
    if (!selectedConv || activeTab !== "dms") return;
    const timer = setInterval(() => {
      fetchMessages(selectedConv.id);
    }, 4000);
    return () => clearInterval(timer);
  }, [selectedConv, activeTab]);

  // Scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Q&A Actions
  const handleCreateTopic = async () => {
    if (!newTopicTitle.trim()) {
      toast.error("Title is required");
      return;
    }
    try {
      const res = await fetch("/api/qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTopicTitle,
          description: newTopicDesc,
          category: newTopicCategory,
        }),
      });
      if (res.ok) {
        const topic = await res.json();
        setTopics((prev) => [topic, ...prev]);
        setShowNewTopicModal(false);
        setNewTopicTitle("");
        setNewTopicDesc("");
        toast.success("Question posted successfully! 🚀");
      } else {
        toast.error("Failed to post question.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to post question.");
    }
  };

  const handlePostAnswer = async () => {
    if (!newAnswer.trim() || !selectedTopic) return;
    setIsSubmittingAnswer(true);
    try {
      const res = await fetch(`/api/qa/${selectedTopic.id}/answers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newAnswer }),
      });
      if (res.ok) {
        const newAnswerData = await res.json();
        // Optimistic UI update - add new answer directly instead of full refresh
        const optimisticAnswer: Answer = {
          id: newAnswerData.id,
          topicId: selectedTopic.id,
          content: newAnswer,
          upvotes: 0,
          isAccepted: false,
          createdAt: new Date().toISOString(),
          author: myProfile ? {
            id: parseInt(myProfile.id),
            username: myProfile.username,
            displayName: myProfile.displayName,
            avatarUrl: myProfile.avatarUrl,
          } : { id: 0, username: "", displayName: "", avatarUrl: null },
        };
        setAnswers((prev) => [optimisticAnswer, ...prev]);
        setNewAnswer("");
        setUserUpvotedAnswers(new Set()); // Reset upvote tracking for new answer
        toast.success("Answer posted successfully! ✨");
      } else {
        toast.error("Failed to post answer.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to post answer.");
    } finally {
      setIsSubmittingAnswer(false);
    }
  };

  const handleUpvoteAnswer = async (answerId: number) => {
    if (upvotingAnswerId !== null) return; // Prevent multiple simultaneous requests
    setUpvotingAnswerId(answerId);
    const hasUpvoted = userUpvotedAnswers.has(answerId);
    const endpoint = hasUpvoted ? "remove-upvote" : "upvote";
    
    try {
      const res = await fetch(`/api/qa/answers/${answerId}/${endpoint}`, {
        method: "POST",
      });
      if (res.ok) {
        // Optimistic UI update
        setAnswers((prev) =>
          prev.map((a) => {
            if (a.id === answerId) {
              return {
                ...a,
                upvotes: hasUpvoted ? Math.max(0, a.upvotes - 1) : a.upvotes + 1,
              };
            }
            return a;
          })
        );
        
        // Update user upvote tracking
        setUserUpvotedAnswers((prev) => {
          const updated = new Set(prev);
          if (hasUpvoted) {
            updated.delete(answerId);
          } else {
            updated.add(answerId);
          }
          return updated;
        });
      } else {
        toast.error(hasUpvoted ? "Failed to remove upvote." : "Failed to upvote.");
      }
    } catch (err) {
      console.error(err);
      toast.error(hasUpvoted ? "Failed to remove upvote." : "Failed to upvote.");
    } finally {
      setUpvotingAnswerId(null);
    }
  };

  const handleAcceptAnswer = async (answerId: number) => {
    try {
      const res = await fetch(`/api/qa/answers/${answerId}/accept`, {
        method: "POST",
      });
      if (res.ok) {
        setAnswers((prev) =>
          prev.map((a) => (a.id === answerId ? { ...a, isAccepted: true } : a))
        );
        toast.success("Answer marked as accepted!");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // DM Actions
  const handleSendMessage = async () => {
    if (!newMsg.trim() || !selectedConv) return;
    setIsSendingMsg(true);
    try {
      const res = await fetch(`/api/messages/conversations/${selectedConv.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newMsg }),
      });
      if (res.ok) {
        const msg = await res.json();
        // Optimistic UI update
        if (myProfile) {
          const optMsg: Message = {
            id: msg.id,
            content: newMsg,
            mediaUrl: null,
            b2Path: msg.b2Path,
            createdAt: new Date().toISOString(),
            sender: {
              id: Number(myProfile.id),
              username: myProfile.username,
              displayName: myProfile.displayName,
              avatarUrl: myProfile.avatarUrl,
            },
          };
          setMessages((prev) => [...prev, optMsg]);
        }
        setNewMsg("");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to send message.");
    } finally {
      setIsSendingMsg(false);
    }
  };

  const handleOpenStartChat = async () => {
    setShowNewChatModal(true);
    setLoadingUsers(true);
    try {
      const res = await fetch("/api/users?limit=20");
      if (res.ok) {
        const data = await res.json();
        // Exclude current user from DM startup list
        const filtered = (data.items || []).filter(
          (u: any) => myProfile && String(u.id) !== String(myProfile.id)
        );
        setUsersList(filtered);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleCreateDM = async (targetUser: UserProfile) => {
    try {
      const res = await fetch("/api/messages/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "dm",
          title: targetUser.displayName,
          memberIds: [Number(targetUser.id)],
        }),
      });
      if (res.ok) {
        const conv = await res.json();
        setShowNewChatModal(false);
        await fetchConversations();
        handleSelectConversation(conv);
      } else {
        toast.error("Failed to start chat.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to start chat.");
    }
  };

  const filteredTopics = topics.filter(
    (t) =>
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50/50 pb-24 md:pb-6 flex flex-col">
      {/* Top Navigation Headers */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-border/50 px-4 py-3 shrink-0 shadow-sm flex items-center justify-between">
        <div className="flex gap-1.5 p-0.5 bg-slate-100 rounded-xl">
          <button
            onClick={() => {
              setActiveTab("qa");
              setSelectedTopic(null);
            }}
            className={cn(
              "px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
              activeTab === "qa" ? "bg-white text-slate-800 shadow-sm" : "text-muted-foreground hover:text-slate-800"
            )}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Q&A Forum
          </button>
          <button
            onClick={() => {
              setActiveTab("dms");
              setSelectedUser(user as any);
            }}
            className={cn(
              "px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
              activeTab === "dms" ? "bg-white text-slate-800 shadow-sm" : "text-muted-foreground hover:text-slate-800"
            )}
          >
            <Users className="w-3.5 h-3.5" />
            Direct Messages
          </button>
        </div>

        {activeTab === "qa" && !selectedTopic && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowNewTopicModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl shadow-lg shadow-primary/20 hover:bg-primary/95 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Ask Question
          </motion.button>
        )}

        {activeTab === "dms" && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleOpenStartChat}
            className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl hover:bg-primary/90 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            New DM
          </motion.button>
        )}
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden max-w-2xl mx-auto w-full px-2 md:px-4 py-4 gap-4">
        {/* Q&A View */}
        {activeTab === "qa" && (
          <div className="flex-1 flex flex-col">
            {!selectedTopic ? (
              <div className="space-y-4 flex-1">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Q&A questions by topic..."
                    className="w-full bg-white border border-slate-200 rounded-2xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all shadow-sm"
                  />
                </div>

                {/* Topics list */}
                {loadingQA ? (
                  <div className="text-center py-20 bg-white rounded-3xl border border-slate-100 p-8 shadow-sm">
                    <Loader2 className="w-8 h-8 mx-auto text-primary animate-spin" />
                    <p className="text-muted-foreground mt-3 text-sm">Loading Q&A board...</p>
                  </div>
                ) : filteredTopics.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-center py-20 bg-white rounded-3xl border border-slate-100 p-8 shadow-sm"
                  >
                    <MessageSquare className="w-16 h-16 mx-auto text-muted-foreground/20 mb-4" />
                    <p className="text-slate-800 font-bold text-base mb-1">No questions found</p>
                    <p className="text-muted-foreground text-xs">Be the first to post a question on the ML forum!</p>
                  </motion.div>
                ) : (
                  <div className="space-y-3">
                    {filteredTopics.map((topic) => (
                      <motion.div
                        key={topic.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={{ scale: 1.01, y: -2 }}
                        onClick={() => fetchTopicDetails(topic.slug)}
                        className="p-4 bg-white border border-slate-200/60 rounded-2xl text-left cursor-pointer hover:border-primary/40 hover:shadow-md transition-all group"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-primary/10 text-primary rounded-full uppercase tracking-wider">
                            {topic.category || "General"}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {new Date(topic.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-800 group-hover:text-primary transition-colors line-clamp-2 mb-1.5 leading-snug">
                          {topic.title}
                        </h3>
                        <p className="text-xs text-slate-500 line-clamp-2 mb-3 leading-relaxed">
                          {topic.description}
                        </p>
                        <div className="flex items-center gap-4 text-[11px] font-medium text-muted-foreground border-t border-slate-100 pt-2.5">
                          <span className="flex items-center gap-1">💬 {topic.answerCount} answers</span>
                          <span className="flex items-center gap-1">👁️ {topic.viewCount} views</span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              // Detailed Topic View
              <div className="bg-white border border-slate-200/60 rounded-3xl p-4 md:p-6 shadow-sm space-y-6">
                <div>
                  <button
                    onClick={() => setSelectedTopic(null)}
                    className="flex items-center gap-1 text-xs font-bold text-primary mb-4 hover:underline"
                  >
                    ← Back to board
                  </button>
                  <span className="text-[10px] font-black px-2.5 py-0.5 bg-primary/15 text-primary rounded-full uppercase tracking-wider">
                    {selectedTopic.category}
                  </span>
                  <h1 className="text-base md:text-lg font-black text-slate-800 mt-2 mb-3 leading-snug">
                    {selectedTopic.title}
                  </h1>
                  <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100 whitespace-pre-wrap">
                    {selectedTopic.description}
                  </p>
                </div>

                {/* Answers Section */}
                <div className="space-y-4 border-t border-slate-100 pt-4">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                    Answers ({answers.length})
                  </h3>

                  {answers.length === 0 ? (
                    <div className="text-center py-10 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                      <p className="text-muted-foreground text-xs">No answers yet. Share your expertise and be the first!</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {answers.map((answer) => (
                        <div
                          key={answer.id}
                          className={cn(
                            "p-4 rounded-2xl border transition-all space-y-3",
                            answer.isAccepted
                              ? "bg-emerald-50/60 border-emerald-200"
                              : "bg-white border-slate-100 shadow-sm"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-xs font-bold">
                                {answer.author.avatarUrl ? (
                                  <img src={answer.author.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                                ) : (
                                  answer.author.displayName[0]
                                )}
                              </div>
                              <div>
                                <p className="text-xs font-bold text-slate-800">{answer.author.displayName}</p>
                                <p className="text-[10px] text-muted-foreground">@{answer.author.username}</p>
                              </div>
                            </div>

                            {answer.isAccepted ? (
                              <span className="flex items-center gap-1 px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[9px] font-bold">
                                <CheckCircle className="w-2.5 h-2.5" />
                                Accepted
                              </span>
                            ) : (
                              myProfile &&
                              String(myProfile.id) === String(selectedTopic.id) && ( // Topic creator can accept
                                <button
                                  onClick={() => handleAcceptAnswer(answer.id)}
                                  className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 transition-colors"
                                >
                                  Accept Answer
                                </button>
                              )
                            )}
                          </div>

                          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50/50 p-3 rounded-xl">
                            {answer.content}
                          </p>

                          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                            <span>{new Date(answer.createdAt).toLocaleString()}</span>
                            <button
                              onClick={() => handleUpvoteAnswer(answer.id)}
                              disabled={upvotingAnswerId === answer.id}
                              className={cn(
                                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all font-semibold",
                                userUpvotedAnswers.has(answer.id)
                                  ? "bg-blue-50 border-blue-300 text-blue-600 hover:bg-blue-100"
                                  : "border-slate-200 text-slate-500 hover:bg-slate-50",
                                upvotingAnswerId === answer.id && "opacity-60 cursor-not-allowed"
                              )}
                            >
                              {upvotingAnswerId === answer.id ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  <span>...</span>
                                </>
                              ) : (
                                <>
                                  <ThumbsUp className={cn("w-3 h-3", userUpvotedAnswers.has(answer.id) && "fill-current")} />
                                  <span>{answer.upvotes} {userUpvotedAnswers.has(answer.id) ? "(Upvoted)" : "Upvotes"}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Answer Submission Form */}
                <div className="bg-slate-50/50 border border-slate-200/50 rounded-2xl p-4 space-y-3">
                  <label className="block text-xs font-bold text-slate-800">Your Expertise/Answer</label>
                  <textarea
                    value={newAnswer}
                    onChange={(e) => setNewAnswer(e.target.value)}
                    placeholder="Share a detailed response, references, or instructions..."
                    rows={4}
                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm placeholder:text-muted-foreground"
                  />
                  <button
                    onClick={handlePostAnswer}
                    disabled={!newAnswer.trim() || isSubmittingAnswer}
                    className="w-full py-3 bg-primary text-white text-xs font-bold rounded-xl shadow-lg shadow-primary/10 hover:bg-primary/95 disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {isSubmittingAnswer ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        Post Answer
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* DMs View */}
        {activeTab === "dms" && (
          <div className="flex-1 flex flex-col md:flex-row gap-4 h-[70vh]">
            {/* Conversations List */}
            <div className={cn("w-full md:w-56 flex flex-col gap-3", selectedConv ? "hidden md:flex" : "flex")}>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest px-1">Chats</h3>
              {loadingDMs ? (
                <div className="text-center py-10 bg-white border border-slate-100 rounded-2xl p-4">
                  <Loader2 className="w-6 h-6 mx-auto text-primary animate-spin" />
                </div>
              ) : conversations.length === 0 ? (
                <div className="text-center py-10 bg-white border border-slate-200/60 rounded-2xl p-4">
                  <p className="text-xs text-muted-foreground">No active chats. Start one!</p>
                </div>
              ) : (
                <div className="space-y-1.5 overflow-y-auto no-scrollbar max-h-full">
                  {conversations.map((conv) => {
                    const isActive = selectedConv?.id === conv.id;
                    return (
                      <button
                        key={conv.id}
                        onClick={() => handleSelectConversation(conv)}
                        className={cn(
                          "w-full flex items-center gap-2.5 p-3 rounded-2xl text-left transition-all border",
                          isActive
                          ? "bg-primary text-white border-primary shadow-md"
                            : "bg-white border-slate-200/50 text-slate-800 hover:border-primary/20 hover:bg-slate-50"
                        )}
                      >
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-xs font-bold">
                          {conv.title?.[0] || "U"}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold truncate">{conv.title || "Direct Message"}</p>
                          <p className={cn("text-[9px] truncate", isActive ? "text-white/60" : "text-muted-foreground")}>
                            {conv.lastMessageAt ? new Date(conv.lastMessageAt).toLocaleTimeString() : "No messages"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* DM Message pane */}
            <div className={cn("flex-1 bg-white border border-slate-200/60 rounded-3xl flex flex-col overflow-hidden shadow-sm", !selectedConv ? "hidden md:flex items-center justify-center p-8 text-center" : "flex")}>
              {selectedConv ? (
                <>
                  {/* Chat Header */}
                  <div className="p-3 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/50">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSelectedConv(null)}
                        className="md:hidden text-xs font-bold text-primary mr-1"
                      >
                        ← Back
                      </button>
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-xs font-bold">
                        {selectedConv.title?.[0] || "U"}
                      </div>
                      <span className="text-xs font-bold text-slate-800">{selectedConv.title || "Direct Message"}</span>
                    </div>
                  </div>

                  {/* Messages list */}
                  <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/40">
                    {loadingMsgHistory ? (
                      <div className="flex items-center justify-center h-full">
                        <Loader2 className="w-6 h-6 animate-spin text-primary" />
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="text-center py-20">
                        <p className="text-muted-foreground text-xs">This is the start of your secure conversation.</p>
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isMe = myProfile && String(msg.sender.id) === String(myProfile.id);
                        return (
                          <div
                            key={msg.id}
                            className={cn("flex items-end gap-2 max-w-[85%]", isMe ? "ml-auto flex-row-reverse" : "mr-auto")}
                          >
                            <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold shrink-0">
                              {msg.sender.avatarUrl ? (
                                <img src={msg.sender.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                              ) : (
                                msg.sender.displayName[0]
                              )}
                            </div>
                            <div className="flex flex-col gap-0.5">
                              <span className={cn("text-[9px] font-bold text-slate-400 px-1", isMe ? "text-right" : "text-left")}>
                                {msg.sender.displayName}
                              </span>
                              <div
                                className={cn(
                                  "p-3 rounded-2xl text-xs leading-relaxed break-words",
                                  isMe
                                    ? "bg-primary text-white rounded-br-none shadow-sm"
                                    : "bg-white border border-slate-200/60 text-slate-800 rounded-bl-none shadow-xs"
                                )}
                              >
                                {msg.content}
                              </div>
                              <span className={cn("text-[8px] text-slate-400/80 px-1", isMe ? "text-right" : "text-left")}>
                                {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Message Input box */}
                  <div className="p-3 border-t border-slate-100 bg-white flex gap-2 shrink-0">
                    <input
                      type="text"
                      value={newMsg}
                      onChange={(e) => setNewMsg(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                      placeholder="Type your message..."
                      className="flex-1 bg-slate-100 border-none rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-slate-400 transition-all placeholder:text-muted-foreground"
                    />
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={handleSendMessage}
                      disabled={!newMsg.trim() || isSendingMsg}
                      className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-900 text-white flex items-center justify-center shrink-0 disabled:opacity-50 shadow-md"
                    >
                      {isSendingMsg ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                    </motion.button>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-400">
                    <MessageSquare className="w-8 h-8" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">Select a Peer Chat</h3>
                  <p className="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed">
                    Start high-speed, secure, encrypted direct messages with state-of-the-art AI engineers in the hub.
                  </p>
                  <button
                    onClick={handleOpenStartChat}
                    className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold hover:bg-slate-900 transition-all shadow-md"
                  >
                    Start New Chat
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* New Topic Modal */}
      <AnimatePresence>
        {showNewTopicModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => setShowNewTopicModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-800 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-primary" />
                  Ask the Community
                </h2>
                <button
                  onClick={() => setShowNewTopicModal(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Question Category
                  </label>
                  <select
                    value={newTopicCategory}
                    onChange={(e) => setNewTopicCategory(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="General">General Discussion</option>
                    <option value="Research">Research & Papers</option>
                    <option value="Models">Hugging Face Models</option>
                    <option value="Fine-Tuning">Fine-Tuning & LORAs</option>
                    <option value="Hardware">Hardware & Compute</option>
                    <option value="Prompts">AI Prompts & Engineering</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Title / Question
                  </label>
                  <input
                    type="text"
                    value={newTopicTitle}
                    onChange={(e) => setNewTopicTitle(e.target.value)}
                    placeholder="e.g. How to optimize Llama-3 fine-tuning on a single A10G?"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-inner placeholder:text-muted-foreground font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Details / Context
                  </label>
                  <textarea
                    value={newTopicDesc}
                    onChange={(e) => setNewTopicDesc(e.target.value)}
                    placeholder="Provide full traceback, hyperparameters, datasets or goals to help peers answer..."
                    rows={4}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-inner placeholder:text-muted-foreground"
                  />
                </div>

                <div className="flex gap-2.5 pt-2">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleCreateTopic}
                    className="flex-1 bg-primary text-white font-bold py-3 rounded-xl hover:bg-primary/95 text-xs shadow-lg shadow-primary/20"
                  >
                    Post Question
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setShowNewTopicModal(false)}
                    className="px-4 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 text-xs"
                  >
                    Cancel
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Start Chat / Select User Modal */}
      <AnimatePresence>
        {showNewChatModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => setShowNewChatModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-slate-600" />
                  Select Peer Chat
                </h2>
                <button
                  onClick={() => setShowNewChatModal(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loadingUsers ? (
                <div className="text-center py-10">
                  <Loader2 className="w-6 h-6 mx-auto text-primary animate-spin" />
                </div>
              ) : usersList.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-xs text-muted-foreground">No other users found in database.</p>
                </div>
              ) : (
                <div className="space-y-1.5 overflow-y-auto max-h-[40vh] no-scrollbar">
                  {usersList.map((usr) => (
                    <button
                      key={usr.id}
                      onClick={() => handleCreateDM(usr)}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors border border-transparent hover:border-slate-100"
                    >
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-xs font-bold">
                        {usr.avatarUrl ? (
                          <img src={usr.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                        ) : (
                          usr.displayName[0]
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-800">{usr.displayName}</p>
                        <p className="text-[10px] text-muted-foreground">@{usr.username}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}