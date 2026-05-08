"use client";

import { motion } from "framer-motion";
import { CalendarX, Search, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShiftCard, ShiftCardSkeleton } from "./ShiftCard";
import type { Shift } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ShiftGridProps {
  shifts: Shift[];
  isLoading?: boolean;
  emptyState?: {
    title?: string;
    description?: string;
    actionLabel?: string;
    onAction?: () => void;
  };
  variant?: "default" | "compact" | "detailed";
  showActions?: boolean;
  columns?: 1 | 2 | 3 | 4;
  onOfferSwap?: (shiftId: string) => void;
  onViewMatches?: (shiftId: string) => void;
  onAccept?: (shiftId: string) => void;
  onDecline?: (shiftId: string) => void;
  onCancel?: (shiftId: string) => void;
  className?: string;
}

export function ShiftGrid({
  shifts,
  isLoading = false,
  emptyState,
  variant = "default",
  showActions = true,
  columns = 1,
  onOfferSwap,
  onViewMatches,
  onAccept,
  onDecline,
  onCancel,
  className,
}: ShiftGridProps) {
  // Grid column classes based on columns prop
  const gridColumns = {
    1: "grid-cols-1",
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
  };

  // Loading skeleton state
  if (isLoading) {
    return (
      <div
        className={cn(
          "grid gap-4",
          gridColumns[columns],
          className
        )}
        aria-busy="true"
        aria-label="Loading shifts"
      >
        {Array.from({ length: 6 }).map((_, index) => (
          <motion.div
            key={`skeleton-${index}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: index * 0.05 }}
          >
            <ShiftCardSkeleton />
          </motion.div>
        ))}
      </div>
    );
  }

  // Empty state
  if (shifts.length === 0) {
    const {
      title = "No shifts found",
      description = "You don't have any shifts scheduled yet.",
      actionLabel = "Add Shift",
      onAction,
    } = emptyState || {};

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          "flex flex-col items-center justify-center rounded-2xl border border-dashed border-clinical-border bg-white p-8 text-center",
          "sm:p-12",
          className
        )}
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-teal-50">
          <CalendarX className="h-8 w-8 text-teal-600" />
        </div>
        <h3 className="mt-4 text-lg font-semibold text-clinical-text">{title}</h3>
        <p className="mt-2 max-w-sm text-sm text-clinical-muted">{description}</p>
        {onAction && (
          <Button
            className="mt-6 touch-target bg-teal-600 hover:bg-teal-700"
            onClick={onAction}
          >
            <Plus className="mr-2 h-4 w-4" />
            {actionLabel}
          </Button>
        )}
      </motion.div>
    );
  }

  // Shifts grid
  return (
    <div
      className={cn(
        "grid gap-4",
        gridColumns[columns],
        className
      )}
      role="list"
      aria-label="Shift cards"
    >
      {shifts.map((shift, index) => (
        <motion.div
          key={shift.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            delay: index * 0.05,
            duration: 0.3,
            ease: [0.4, 0, 0.2, 1],
          }}
          role="listitem"
        >
          <ShiftCard
            shift={shift}
            variant={variant}
            showActions={showActions}
            onOfferSwap={onOfferSwap}
            onViewMatches={onViewMatches}
            onAccept={onAccept}
            onDecline={onDecline}
            onCancel={onCancel}
          />
        </motion.div>
      ))}
    </div>
  );
}

// Empty state for search results
export function EmptySearchState({
  searchTerm,
  onClear,
  className,
}: {
  searchTerm: string;
  onClear: () => void;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-clinical-border bg-white p-8 text-center",
        className
      )}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-50">
        <Search className="h-8 w-8 text-gray-400" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-clinical-text">
        No results found
      </h3>
      <p className="mt-2 max-w-sm text-sm text-clinical-muted">
        We couldn't find any shifts matching "{searchTerm}". Try adjusting your
        filters or search terms.
      </p>
      <Button
        variant="outline"
        className="mt-6 touch-target"
        onClick={onClear}
      >
        Clear filters
      </Button>
    </motion.div>
  );
}
