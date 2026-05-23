import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Radio, Users, Plus, Mic, Play, X, MicOff, Hand, Volume2, ShieldAlert, Loader2, Sparkles, Flame, Headphones } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

interface Room {
  id: number;
  title: string;
  description?: string;
  status: string;
  isPublic: boolean;
  participantCount: number;
  maxParticipants: number;
  tags?: string[] | null;
  createdAt: string;
  host: {
    id: number;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  };
}

interface RoomCardProps {
  room: Room;
  onJoin: (room: Room) => void;
}

function RoomCard({ room, onJoin }: RoomCardProps) {
  const fillPercent = (room.participantCount / room.maxParticipants) * 100;
  const tags = room.tags || ["ml", "general"];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card rounded-2xl p-5 hover:border-primary/40 transition-all cursor-pointer group shadow-sm hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-rose-500 animate-ping shrink-0" />
            <span className="text-[10px] font-bold text-rose-500 uppercase tracking-widest">Live Room</span>
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
              Direct Stream
            </span>
          </div>
          <h3 className="text-sm font-extrabold text-slate-800 group-hover:text-primary transition-colors leading-snug line-clamp-2">
            {room.title}
          </h3>
        </div>
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center shrink-0 border border-primary/20">
          <Radio className="w-5 h-5 text-primary animate-pulse" />
        </div>
      </div>

      {room.description && (
        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed mb-3">
          {room.description}
        </p>
      )}

      <div className="flex items-center gap-2 mb-4">
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-xs font-black shadow-xs">
          {room.host.avatarUrl ? (
            <img src={room.host.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
          ) : (
            room.host.displayName[0]?.toUpperCase()
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-slate-700 truncate">{room.host.displayName}</p>
          <p className="text-[10px] text-muted-foreground truncate">@{room.host.username}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 mb-4">
        {tags.map((tag) => (
          <span key={tag} className="text-[9px] font-bold text-primary bg-primary/5 px-2 py-0.5 rounded-md border border-primary/10">
            #{tag.toUpperCase()}
          </span>
        ))}
      </div>

      {/* Participants bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1.5 font-bold">
          <div className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-primary" />
            {room.participantCount.toLocaleString()} listening
          </div>
          <span>{room.maxParticipants.toLocaleString()} max</span>
        </div>
        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(5, fillPercent)}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className={cn(
              "h-full rounded-full",
              fillPercent > 80 ? "bg-rose-500" : fillPercent > 50 ? "bg-amber-500" : "bg-primary"
            )}
          />
        </div>
      </div>

      <div className="flex gap-2">
        <button 
          onClick={() => onJoin(room)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-primary text-white hover:bg-primary/95 transition-all text-xs font-black shadow-lg shadow-primary/15"
        >
          <Mic className="w-3.5 h-3.5" />
          Join Room
        </button>
      </div>
    </motion.div>
  );
}

const MOCK_PARTICIPANTS = [
  { name: "Andrej Karpathy", avatar: "AK", active: true },
  { name: "Lex Fridman", avatar: "LF", active: false },
  { name: "Ilya Sutskever", avatar: "IS", active: true },
  { name: "Yann LeCun", avatar: "YL", active: false },
  { name: "Sam Altman", avatar: "SA", active: false },
];

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [activeRoom, setActiveRoom] = useState<Room | null>(null);

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [maxParticipants, setMaxParticipants] = useState(100);
  const [creating, setCreating] = useState(false);

  // Active room states
  const [isMuted, setIsMuted] = useState(false);
  const [handRaised, setHandRaised] = useState(false);

  const fetchRooms = async () => {
    try {
      const res = await fetch("/api/rooms");
      if (res.ok) {
        const data = await res.json();
        setRooms(data.rooms || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const handleStartRoom = async () => {
    if (!title.trim()) {
      toast.error("Please enter a room title");
      return;
    }
    setCreating(true);
    try {
      const tagsArray = tagsInput
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          tags: tagsArray,
          maxParticipants: Number(maxParticipants) || 100,
          hostId: 1, // active mocked user
        }),
      });

      if (res.ok) {
        const newRoom = await res.json();
        // Since returned host is sometimes simple, structure it properly for frontend mapping
        const populatedRoom: Room = {
          ...newRoom,
          host: newRoom.host || { id: 1, username: "dev", displayName: "SOTA Developer" }
        };
        setRooms((prev) => [populatedRoom, ...prev]);
        setCreateOpen(false);
        setTitle("");
        setDescription("");
        setTagsInput("");
        toast.success("Room created successfully!");
        handleJoinRoom(populatedRoom);
      } else {
        throw new Error("Failed to create");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error launching live room");
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = (room: Room) => {
    setActiveRoom(room);
    setIsMuted(false);
    setHandRaised(false);
    toast.success(`Connected to ${room.title}!`);
  };

  const handleLeaveRoom = () => {
    setActiveRoom(null);
    toast.info("Left active room");
  };

  return (
    <div className="min-h-screen pb-24 relative">
      {/* Sticky Header */}
      <div className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-border/50 px-4 py-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
              <Headphones className="w-5 h-5 text-primary animate-pulse" /> Live Rooms
            </h1>
            <p className="text-xs text-muted-foreground font-semibold mt-0.5">
              {rooms.length} active spaces happening now
            </p>
          </div>
          <button 
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-primary text-white text-xs font-black shadow-lg shadow-primary/25 hover:bg-primary/95 transition-all"
          >
            <Plus className="w-4 h-4" />
            Start Room
          </button>
        </div>
      </div>

      {/* Rooms Grid */}
      <div className="p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        {loading ? (
          <div className="col-span-full text-center py-12">
            <Loader2 className="w-10 h-10 mx-auto text-primary animate-spin mb-2" />
            <p className="text-xs text-muted-foreground font-bold">Scanning active frequencies...</p>
          </div>
        ) : rooms.length === 0 ? (
          <div className="col-span-full text-center py-16 bg-slate-50 border border-dashed rounded-3xl p-6">
            <Radio className="w-12 h-12 mx-auto text-muted-foreground/30 mb-4" />
            <h3 className="font-bold text-slate-700 mb-1">No Active Rooms</h3>
            <p className="text-xs text-muted-foreground mb-4">Be the first to launch a live ML conversation panel!</p>
            <button 
              onClick={() => setCreateOpen(true)}
              className="px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary/90"
            >
              Start Room
            </button>
          </div>
        ) : (
          rooms.map((room) => (
            <RoomCard key={room.id} room={room} onJoin={handleJoinRoom} />
          ))
        )}
      </div>

      {/* Start Room Dialog Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="w-[92%] sm:max-w-[420px] rounded-2xl bg-background border-border/50 max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg font-black flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary animate-spin" /> Start Audio Room
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">Room Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Building Transformers from scratch..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Let's dive into fine-tuning strategies, Attention architectures..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[70px] resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">Tags (Comma-sep)</label>
                <input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="peft, lora"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">Max Attendees</label>
                <input
                  type="number"
                  value={maxParticipants}
                  onChange={(e) => setMaxParticipants(Number(e.target.value))}
                  placeholder="100"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setCreateOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-border text-muted-foreground hover:bg-slate-50 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleStartRoom}
                disabled={creating}
                className="flex-1 py-2.5 rounded-xl bg-primary text-white font-black text-xs hover:bg-primary/95 transition-all flex items-center justify-center gap-1.5"
              >
                {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Launch Room
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Floating Active Room Overlay Control Panel */}
      <AnimatePresence>
        {activeRoom && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            className="fixed bottom-20 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 shadow-2xl animate-in slide-in-from-bottom"
          >
            {/* Header info */}
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider">🟢 Connected Live</span>
                </div>
                <h4 className="text-sm font-extrabold text-slate-100 line-clamp-1">{activeRoom.title}</h4>
                <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Hosted by André Karpathy</p>
              </div>
              <button 
                onClick={handleLeaveRoom}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Simulated live visualizer */}
            <div className="bg-slate-950 rounded-xl p-3 flex items-center justify-between border border-slate-800/80 mb-4">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-primary animate-pulse" />
                <span className="text-xs font-semibold text-slate-300">Live Audio Stream</span>
              </div>
              
              <div className="flex items-center gap-0.5 h-6">
                {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <motion.div
                    key={i}
                    className="w-1 bg-primary rounded-full"
                    animate={{ height: isMuted ? "4px" : ["6px", "22px", "6px"] }}
                    transition={{
                      duration: isMuted ? 0 : 0.4 + i * 0.08,
                      repeat: Infinity,
                      ease: "easeInOut"
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Participants Grid */}
            <div className="mb-4">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Simulated Room Participants</p>
              <div className="flex flex-wrap gap-2">
                <div className="relative group">
                  <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary/50 flex items-center justify-center text-xs font-black text-primary">
                    You
                  </div>
                  {isMuted && (
                    <div className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 flex items-center justify-center shadow-xs">
                      <MicOff className="w-2.5 h-2.5 text-white" />
                    </div>
                  )}
                </div>

                {MOCK_PARTICIPANTS.map((part) => (
                  <div key={part.name} className="relative group">
                    <div className={cn(
                      "w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-black text-slate-300 border border-slate-700",
                      part.active && "border-emerald-500/70 shadow-sm"
                    )}>
                      {part.avatar}
                    </div>
                    {part.active && (
                      <div className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2 pt-1 border-t border-slate-800">
              <button 
                onClick={() => {
                  setIsMuted(!isMuted);
                  toast.success(isMuted ? "Microphone active" : "Microphone muted");
                }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold border transition-all",
                  isMuted 
                    ? "bg-rose-500/10 text-rose-400 border-rose-500/30" 
                    : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
                )}
              >
                {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {isMuted ? "Muted" : "Mute"}
              </button>

              <button 
                onClick={() => {
                  setHandRaised(!handRaised);
                  toast.success(handRaised ? "Withdrew request to speak" : "Requested speak access (Hand Raised!)");
                }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold border transition-all",
                  handRaised 
                    ? "bg-amber-500/20 text-amber-400 border-amber-500/40" 
                    : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
                )}
              >
                <Hand className="w-3.5 h-3.5" />
                {handRaised ? "Raised" : "Raise Hand"}
              </button>

              <button 
                onClick={handleLeaveRoom}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl transition-colors border border-rose-500"
                title="Leave Room"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
