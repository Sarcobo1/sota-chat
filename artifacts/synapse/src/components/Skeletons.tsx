import React from "react";
import { cn } from "@/lib/utils";

/**
 * Generic skeleton loader component
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse bg-slate-200/40 rounded-lg",
        className
      )}
    />
  );
}

/**
 * Model card skeleton
 */
export function ModelCardSkeleton() {
  return (
    <div className="glass-card rounded-2xl p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 flex-1">
          <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>

      <Skeleton className="h-10 w-full" />

      <div className="flex gap-2">
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-6 w-20" />
      </div>

      <div className="flex justify-between items-center pt-3 border-t border-border/40">
        <div className="flex gap-3">
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-5 w-12" />
        </div>
        <Skeleton className="h-6 w-16 rounded" />
      </div>
    </div>
  );
}

/**
 * News card skeleton
 */
export function NewsCardSkeleton() {
  return (
    <div className="glass-card rounded-2xl p-4 space-y-4">
      <div className="aspect-video w-full rounded-xl">
        <Skeleton className="w-full h-full" />
      </div>
      
      <div className="space-y-2">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>

      <Skeleton className="h-12 w-full" />

      <div className="flex justify-between items-center pt-3 border-t border-border/40">
        <div className="flex gap-3">
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-5 w-12" />
        </div>
      </div>
    </div>
  );
}

/**
 * Paper card skeleton
 */
export function PaperCardSkeleton() {
  return (
    <div className="glass-card rounded-2xl p-4 space-y-4">
      <div className="flex items-start gap-3">
        <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
        <div className="flex-1 min-w-0 space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>

      <Skeleton className="h-12 w-full" />

      <div className="flex gap-2">
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-5 w-12" />
        <Skeleton className="h-5 w-12" />
      </div>

      <div className="flex justify-between items-center pt-3 border-t border-border/40">
        <div className="flex gap-3">
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-5 w-12" />
        </div>
      </div>
    </div>
  );
}

/**
 * Battle card skeleton
 */
export function BattleCardSkeleton() {
  return (
    <div className="glass-card rounded-2xl p-4 space-y-4">
      <div className="space-y-2">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>

      <Skeleton className="h-10 w-full rounded-lg" />

      <div className="flex gap-2">
        <Skeleton className="h-5 flex-1" />
        <Skeleton className="h-5 flex-1" />
      </div>
    </div>
  );
}

/**
 * Generic list skeleton (vertical stacked items)
 */
export function ListSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <ModelCardSkeleton key={i} />
      ))}
    </div>
  );
}
