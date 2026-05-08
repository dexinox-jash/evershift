"use client";

import { motion } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  Eye,
  AlertTriangle,
  Clock,
  ArrowRightLeft,
  Calendar,
  MapPin,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface Approval {
  id: string;
  type: "emergency" | "standard" | "routine";
  requester: {
    name: string;
    avatar?: string;
    unit: string;
  };
  responder: {
    name: string;
    avatar?: string;
    unit: string;
  };
  requesterShift: {
    date: string;
    startTime: string;
    endTime: string;
    unit: string;
  };
  responderShift: {
    date: string;
    startTime: string;
    endTime: string;
    unit: string;
  };
  timeUntilShift: string;
  requestedAt: string;
}

interface ApprovalCardProps {
  approval: Approval;
  onApprove: () => void;
  onReject: () => void;
  onViewDetails?: () => void;
  className?: string;
}

export function ApprovalCard({
  approval,
  onApprove,
  onReject,
  onViewDetails,
  className,
}: ApprovalCardProps) {
  const getUrgencyStyles = (type: string) => {
    switch (type) {
      case "emergency":
        return {
          border: "border-red-200",
          bg: "bg-red-50/50",
          badge: "bg-red-100 text-red-700 border-red-200",
          icon: "text-red-500",
        };
      case "standard":
        return {
          border: "border-amber-200",
          bg: "bg-amber-50/50",
          badge: "bg-amber-100 text-amber-700 border-amber-200",
          icon: "text-amber-500",
        };
      case "routine":
        return {
          border: "border-green-200",
          bg: "bg-green-50/50",
          badge: "bg-green-100 text-green-700 border-green-200",
          icon: "text-green-500",
        };
      default:
        return {
          border: "border-slate-200",
          bg: "bg-slate-50",
          badge: "bg-slate-100 text-slate-700",
          icon: "text-slate-500",
        };
    }
  };

  const styles = getUrgencyStyles(approval.type);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.2 }}
    >
      <Card
        className={cn(
          "border-l-4 transition-all duration-200 hover:shadow-md",
          styles.border,
          styles.bg,
          className
        )}
      >
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            {/* Type Badge */}
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className={cn("text-xs font-medium", styles.badge)}
              >
                {approval.type === "emergency" && (
                  <AlertTriangle className="w-3 h-3 mr-1" />
                )}
                {approval.type.charAt(0).toUpperCase() + approval.type.slice(1)}
              </Badge>
              <span className="text-xs text-slate-400">{approval.requestedAt}</span>
            </div>

            {/* Users */}
            <div className="flex items-center gap-4 flex-1">
              {/* Requester */}
              <div className="flex items-center gap-2">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={approval.requester.avatar} alt={approval.requester.name} />
                  <AvatarFallback className="bg-teal-100 text-teal-700 text-xs">
                    {approval.requester.name.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{approval.requester.name}</p>
                  <p className="text-xs text-slate-500">{approval.requester.unit}</p>
                </div>
              </div>

              {/* Arrow */}
              <div className="flex flex-col items-center text-slate-400">
                <ArrowRightLeft className="w-4 h-4" />
              </div>

              {/* Responder */}
              <div className="flex items-center gap-2">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={approval.responder.avatar} alt={approval.responder.name} />
                  <AvatarFallback className="bg-orange-100 text-orange-700 text-xs">
                    {approval.responder.name.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{approval.responder.name}</p>
                  <p className="text-xs text-slate-500">{approval.responder.unit}</p>
                </div>
              </div>
            </div>

            {/* Shift Details */}
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1 text-slate-600">
                <Calendar className="w-4 h-4" />
                <span>{approval.requesterShift.date}</span>
              </div>
              <div className="flex items-center gap-1 text-slate-600">
                <Clock className="w-4 h-4" />
                <span>
                  {approval.requesterShift.startTime} - {approval.requesterShift.endTime}
                </span>
              </div>
              <Badge variant="secondary" className="text-xs">
                {approval.timeUntilShift}
              </Badge>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              {onViewDetails && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onViewDetails}
                  className="text-slate-500"
                  aria-label="View details"
                >
                  <Eye className="w-4 h-4" />
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={onReject}
                className="text-red-600 border-red-200 hover:bg-red-50"
                aria-label="Reject request"
              >
                <XCircle className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                onClick={onApprove}
                className="bg-teal-600 hover:bg-teal-700 text-white"
                aria-label="Approve request"
              >
                <CheckCircle2 className="w-4 h-4 mr-1" />
                Approve
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
