"use client";

import { motion } from "framer-motion";
import {
  Calendar,
  Clock,
  MapPin,
  User,
  ArrowRightLeft,
  CheckCircle,
  XCircle,
  Info,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  formatDate,
  formatTime,
  getShiftTypeColor,
  getStatusColor,
  getUnitDisplayName,
  getMatchScoreColor,
  getMatchScoreBg,
} from "@/lib/utils";
import type { Shift } from "@/lib/types";
import { ShiftStatus } from "@/lib/types";

interface ShiftCardProps {
  shift: Shift;
  variant?: "default" | "compact" | "detailed";
  showActions?: boolean;
  onOfferSwap?: (shiftId: string) => void;
  onViewMatches?: (shiftId: string) => void;
  onAccept?: (shiftId: string) => void;
  onDecline?: (shiftId: string) => void;
  onCancel?: (shiftId: string) => void;
  className?: string;
}

export function ShiftCard({
  shift,
  variant = "default",
  showActions = true,
  onOfferSwap,
  onViewMatches,
  onAccept,
  onDecline,
  onCancel,
  className,
}: ShiftCardProps) {
  const isCompact = variant === "compact";
  const isDetailed = variant === "detailed";

  const renderMatchScore = () => {
    if (shift.matchScore === undefined) return null;

    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className="flex items-center gap-1.5"
              aria-label={`Match score: ${shift.matchScore}%`}
            >
              <Star className="h-3.5 w-3.5 text-coral-500" />
              <span
                className={cn(
                  "text-sm font-semibold",
                  getMatchScoreColor(shift.matchScore)
                )}
              >
                {shift.matchScore}%
              </span>
              <span className="text-xs text-clinical-muted">match</span>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>AI match score based on your preferences</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const renderActions = () => {
    if (!showActions) return null;

    switch (shift.status) {
      case "AVAILABLE":
        return (
          <div className="flex gap-2">
            <Button
              size="sm"
              className="flex-1 touch-target bg-teal-600 hover:bg-teal-700"
              onClick={() => onOfferSwap?.(shift.id)}
              aria-label={`Offer to swap shift on ${formatDate(shift.startTime)}`}
            >
              <ArrowRightLeft className="mr-1.5 h-4 w-4" />
              Offer Swap
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="touch-target"
              onClick={() => onViewMatches?.(shift.id)}
              aria-label={`View matches for shift on ${formatDate(shift.startTime)}`}
            >
              View Matches
            </Button>
          </div>
        );

      case ShiftStatus.ASSIGNED:
        return (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 touch-target border-amber-300 text-amber-700 hover:bg-amber-50"
              onClick={() => onCancel?.(shift.id)}
              aria-label={`Cancel reservation for shift on ${formatDate(shift.startTime)}`}
            >
              <XCircle className="mr-1.5 h-4 w-4" />
              Cancel
            </Button>
          </div>
        );

      case ShiftStatus.PENDING_SWAP:
        return (
          <div className="flex gap-2">
            <Button
              size="sm"
              className="flex-1 touch-target bg-teal-600 hover:bg-teal-700"
              onClick={() => onAccept?.(shift.id)}
              aria-label={`Accept swap request for shift on ${formatDate(shift.startTime)}`}
            >
              <CheckCircle className="mr-1.5 h-4 w-4" />
              Accept
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="touch-target border-red-300 text-red-700 hover:bg-red-50"
              onClick={() => onDecline?.(shift.id)}
              aria-label={`Decline swap request for shift on ${formatDate(shift.startTime)}`}
            >
              <XCircle className="mr-1.5 h-4 w-4" />
              Decline
            </Button>
          </div>
        );

      case ShiftStatus.COMPLETED:
        return (
          <div className="flex items-center gap-2 text-sm text-teal-700">
            <CheckCircle className="h-4 w-4" />
            <span>Swap confirmed</span>
          </div>
        );

      case "COMPLETED":
        return (
          <div className="flex items-center gap-2 text-sm text-indigo-700">
            <CheckCircle className="h-4 w-4" />
            <span>Completed</span>
          </div>
        );

      case "CANCELLED":
        return (
          <div className="flex items-center gap-2 text-sm text-red-700">
            <XCircle className="h-4 w-4" />
            <span>Cancelled</span>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
      className={cn(
        "group relative overflow-hidden rounded-xl border bg-white shadow-card transition-all",
        "hover:shadow-elevated",
        className
      )}
    >
      {/* Match score indicator bar */}
      {shift.matchScore !== undefined && (
        <div
          className={cn(
            "absolute left-0 top-0 h-1 w-full",
            getMatchScoreBg(shift.matchScore)
          )}
          aria-hidden="true"
        />
      )}

      <div className={cn("p-4", shift.matchScore !== undefined && "pt-5")}>
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge
                variant="outline"
                className={cn(
                  "text-xs font-medium",
                  getShiftTypeColor(shift.type)
                )}
              >
                {shift.type}
              </Badge>
              <Badge
                variant="outline"
                className={cn("text-xs font-medium", getStatusColor(shift.status))}
              >
                {shift.status}
              </Badge>
            </div>
            <h3 className="mt-2 text-lg font-semibold text-clinical-text truncate">
              {getUnitDisplayName(shift.department)}
            </h3>
          </div>

          {/* Match score */}
          {!isCompact && renderMatchScore()}
        </div>

        {/* Shift details */}
        <div
          className={cn(
            "mt-3 space-y-2",
            isCompact && "flex items-center gap-4 space-y-0"
          )}
        >
          <div className="flex items-center gap-2 text-sm text-clinical-muted">
            <Calendar className="h-4 w-4 flex-shrink-0" />
            <span>{formatDate(shift.startTime)}</span>
          </div>

          <div className="flex items-center gap-2 text-sm text-clinical-muted">
            <Clock className="h-4 w-4 flex-shrink-0" />
            <span>
              {formatTime(shift.startTime.toISOString())} - {formatTime(shift.endTime.toISOString())}
            </span>
          </div>

          <div className="flex items-center gap-2 text-sm text-clinical-muted">
            <MapPin className="h-4 w-4 flex-shrink-0" />
            <span>{shift.location || shift.department}</span>
          </div>

          {/* User info (for marketplace view) */}
          {isDetailed && (
            <div className="flex items-center gap-2 text-sm text-clinical-muted">
              <User className="h-4 w-4 flex-shrink-0" />
              <span>{shift.user?.name || 'Unknown'}</span>
            </div>
          )}
        </div>

        {/* Notes */}
        {shift.notes && isDetailed && (
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-gray-50 p-2">
            <Info className="h-4 w-4 flex-shrink-0 text-clinical-muted mt-0.5" />
            <p className="text-sm text-clinical-muted">{shift.notes}</p>
          </div>
        )}

        {/* Actions */}
        {showActions && (
          <div className={cn("mt-4", isCompact && "mt-3")}>{renderActions()}</div>
        )}
      </div>
    </motion.div>
  );
}

// Skeleton loader for ShiftCard
export function ShiftCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-clinical-border bg-white p-4",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1">
          <div className="flex gap-2">
            <div className="h-5 w-16 rounded-full shimmer" />
            <div className="h-5 w-20 rounded-full shimmer" />
          </div>
          <div className="mt-2 h-6 w-32 rounded shimmer" />
        </div>
        <div className="h-5 w-16 rounded shimmer" />
      </div>
      <div className="mt-3 space-y-2">
        <div className="h-4 w-full rounded shimmer" />
        <div className="h-4 w-3/4 rounded shimmer" />
        <div className="h-4 w-1/2 rounded shimmer" />
      </div>
      <div className="mt-4 flex gap-2">
        <div className="h-9 flex-1 rounded-lg shimmer" />
        <div className="h-9 w-24 rounded-lg shimmer" />
      </div>
    </div>
  );
}
