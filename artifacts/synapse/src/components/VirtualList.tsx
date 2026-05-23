/**
 * Virtual scrolling utility for large lists
 * Renders only visible items to improve performance
 */
import React, { useMemo } from "react";

interface VirtualListProps {
  items: any[];
  itemHeight: number;
  containerHeight: number;
  renderItem: (item: any, index: number) => React.ReactNode;
  className?: string;
}

export function VirtualList({
  items,
  itemHeight,
  containerHeight,
  renderItem,
  className,
}: VirtualListProps) {
  const [scrollTop, setScrollTop] = React.useState(0);

  // Calculate visible range
  const { startIndex, endIndex, offsetY } = useMemo(() => {
    const start = Math.floor(scrollTop / itemHeight);
    const end = Math.ceil((scrollTop + containerHeight) / itemHeight);
    const offset = start * itemHeight - scrollTop;

    return {
      startIndex: Math.max(0, start),
      endIndex: Math.min(items.length, end + 1),
      offsetY: offset,
    };
  }, [scrollTop, itemHeight, containerHeight, items.length]);

  const visibleItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex]
  );

  const totalHeight = items.length * itemHeight;

  return (
    <div
      className={className}
      style={{ height: containerHeight, overflowY: "auto" }}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
    >
      <div style={{ height: totalHeight, position: "relative" }}>
        <div style={{ transform: `translateY(${offsetY + startIndex * itemHeight}px)` }}>
          {visibleItems.map((item, i) => (
            <div
              key={startIndex + i}
              style={{ height: itemHeight }}
              className="overflow-hidden"
            >
              {renderItem(item, startIndex + i)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
