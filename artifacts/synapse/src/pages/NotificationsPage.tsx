import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Heart, UserPlus, MessageCircle, Repeat2, Zap, Trophy, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

const TYPE_CONFIG: Record<string, { icon: React.ElementType; color: string }> = {
  like:    { icon: Heart,        color: "text-rose-400 bg-rose-400/10" },
  follow:  { icon: UserPlus,     color: "text-primary bg-primary/10"  },
  comment: { icon: MessageCircle,color: "text-accent bg-accent/10"    },
  repost:  { icon: Repeat2,      color: "text-emerald-400 bg-emerald-400/10" },
  model:   { icon: Zap,          color: "text-amber-400 bg-amber-400/10" },
  battle:  { icon: Trophy,       color: "text-yellow-400 bg-yellow-400/10" },
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await fetch("/api/notifications");
        if (res.ok) {
          const data = await res.json();
          setNotifications(data.notifications || data.items || []);
        }
      } catch (err) {
        console.error("Failed to fetch notifications:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchNotifications();
  }, []);

  const handleMarkAllRead = async () => {
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      }
    } catch (err) {
      console.error("Failed to mark notifications as read:", err);
    }
  };

  const formatNotificationTime = (dateInput: any) => {
    if (!dateInput) return "some time ago";
    try {
      const d = new Date(dateInput);
      if (isNaN(d.getTime())) return "some time ago";
      return formatDistanceToNow(d, { addSuffix: true });
    } catch (e) {
      return "some time ago";
    }
  };

  const unread = notifications.filter(n => !n.isRead).length;

  return (
    <div className="min-h-screen">
      <div className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 py-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-foreground">Notifications</h1>
          {unread > 0 && (
            <button onClick={handleMarkAllRead} className="text-xs text-primary hover:underline">Mark all read</button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-sm font-medium">Loading notifications...</p>
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-4">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
            <Trophy className="w-8 h-8 opacity-60" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-foreground">All caught up!</p>
            <p className="text-xs mt-1">No new notifications here.</p>
          </div>
        </div>
      ) : (
        <div>
          {notifications.map((notif: any, i: number) => {
            const cfg = TYPE_CONFIG[notif.type] ?? TYPE_CONFIG.like;
            const Icon = cfg.icon;

            return (
              <motion.div
                key={notif.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
                className={cn(
                  "flex items-start gap-3 px-4 py-4 border-b border-border/30 hover:bg-white/[0.02] cursor-pointer transition-colors",
                  !notif.isRead && "bg-primary/5"
                )}
              >
                {/* Left side: Avatar image if actorAvatarUrl exists, fallback to initials */}
                <div className="relative shrink-0">
                  {notif.actorAvatarUrl ? (
                    <img 
                      src={notif.actorAvatarUrl} 
                      alt={notif.actor} 
                      className="w-9 h-9 rounded-full object-cover border border-border/30"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary/60 to-accent/60 flex items-center justify-center text-white font-bold text-sm">
                      {notif.actor[0]?.toUpperCase()}
                    </div>
                  )}
                  {/* Badge corner icon */}
                  <div className={cn("absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center border-2 border-background", cfg.color)}>
                    <Icon className="w-2.5 h-2.5" />
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground leading-snug">
                    <span className="font-semibold">{notif.actor}</span>{" "}
                    <span className="text-foreground/80">{notif.content}</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatNotificationTime(notif.at)}
                  </p>
                </div>
                {!notif.isRead && (
                  <div className="w-2 h-2 rounded-full bg-primary mt-2 shrink-0" />
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
