"use client";

import { motion } from "framer-motion";
import {
  MoreHorizontal,
  UserCheck,
  UserX,
  History,
  Edit3,
  Mail,
  Shield,
  Stethoscope,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: "NURSE" | "MANAGER" | "ADMIN";
  qualifiedUnits: string[];
  activeRequests: number;
  completedSwaps: number;
  status: "active" | "inactive";
  avatarUrl?: string;
  joinedAt: string;
  lastActive: string;
}

interface TeamMemberRowProps {
  member: TeamMember;
  onEditUnits: () => void;
  onViewHistory: () => void;
  onToggleStatus: () => void;
}

export function TeamMemberRow({
  member,
  onEditUnits,
  onViewHistory,
  onToggleStatus,
}: TeamMemberRowProps) {
  const getRoleBadge = (role: string) => {
    switch (role) {
      case "ADMIN":
        return (
          <Badge className="bg-purple-100 text-purple-700 border-purple-200">
            <Shield className="w-3 h-3 mr-1" />
            Admin
          </Badge>
        );
      case "MANAGER":
        return (
          <Badge className="bg-teal-100 text-teal-700 border-teal-200">
            <Shield className="w-3 h-3 mr-1" />
            Manager
          </Badge>
        );
      case "NURSE":
        return (
          <Badge variant="secondary" className="bg-slate-100 text-slate-700">
            <Stethoscope className="w-3 h-3 mr-1" />
            Nurse
          </Badge>
        );
      default:
        return null;
    }
  };

  const getStatusBadge = (status: string) => {
    return status === "active" ? (
      <Badge
        variant="outline"
        className="text-green-600 border-green-200 bg-green-50"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1" />
        Active
      </Badge>
    ) : (
      <Badge
        variant="outline"
        className="text-slate-500 border-slate-200 bg-slate-50"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mr-1" />
        Inactive
      </Badge>
    );
  };

  return (
    <motion.tr
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={cn(
        "border-b border-slate-100 hover:bg-slate-50 transition-colors",
        member.status === "inactive" && "opacity-60"
      )}
    >
      {/* Member */}
      <td className="py-3 px-4">
        <div className="flex items-center gap-3">
          <Avatar className="w-10 h-10">
            <AvatarImage src={member.avatarUrl} alt={member.name} />
            <AvatarFallback className="bg-teal-100 text-teal-700">
              {member.name.charAt(0)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="font-medium text-slate-800 truncate">{member.name}</p>
            <p className="text-sm text-slate-500 truncate">{member.email}</p>
          </div>
        </div>
      </td>

      {/* Role */}
      <td className="py-3 px-4">{getRoleBadge(member.role)}</td>

      {/* Qualified Units */}
      <td className="py-3 px-4">
        <div className="flex flex-wrap gap-1">
          {member.qualifiedUnits.slice(0, 3).map((unit) => (
            <Badge
              key={unit}
              variant="outline"
              className="text-xs bg-slate-50"
            >
              {unit}
            </Badge>
          ))}
          {member.qualifiedUnits.length > 3 && (
            <Badge variant="outline" className="text-xs">
              +{member.qualifiedUnits.length - 3}
            </Badge>
          )}
        </div>
      </td>

      {/* Activity */}
      <td className="py-3 px-4">
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-1 text-slate-600">
            <span className="font-medium">{member.activeRequests}</span>
            <span className="text-slate-400">active</span>
          </div>
          <div className="flex items-center gap-1 text-slate-600">
            <span className="font-medium">{member.completedSwaps}</span>
            <span className="text-slate-400">swaps</span>
          </div>
        </div>
      </td>

      {/* Status */}
      <td className="py-3 px-4">{getStatusBadge(member.status)}</td>

      {/* Actions */}
      <td className="py-3 px-4">
        <div className="flex items-center justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onEditUnits}>
                <Edit3 className="w-4 h-4 mr-2" />
                Edit Units
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onViewHistory}>
                <History className="w-4 h-4 mr-2" />
                View History
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onToggleStatus}>
                {member.status === "active" ? (
                  <>
                    <UserX className="w-4 h-4 mr-2 text-red-500" />
                    <span className="text-red-500">Deactivate</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4 mr-2 text-green-500" />
                    <span className="text-green-500">Activate</span>
                  </>
                )}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </td>
    </motion.tr>
  );
}
