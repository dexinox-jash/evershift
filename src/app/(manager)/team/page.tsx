"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Filter,
  MoreHorizontal,
  UserCheck,
  UserX,
  History,
  Edit3,
  Plus,
  Download,
  RefreshCw,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { TeamMemberRow } from "@/components/manager/TeamMemberRow";
import { useToast } from "@/components/ui/use-toast";

// Types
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

interface SwapHistory {
  id: string;
  date: string;
  type: "given" | "received";
  partnerName: string;
  originalShift: string;
  newShift: string;
  status: "completed" | "cancelled" | "pending";
}

// Mock data
const mockTeamMembers: TeamMember[] = [
  {
    id: "1",
    name: "Emma Wilson",
    email: "emma.wilson@hospital.com",
    role: "NURSE",
    qualifiedUnits: ["ICU", "ER"],
    activeRequests: 2,
    completedSwaps: 15,
    status: "active",
    joinedAt: "2023-01-15",
    lastActive: "2 hours ago",
  },
  {
    id: "2",
    name: "John Davis",
    email: "john.davis@hospital.com",
    role: "NURSE",
    qualifiedUnits: ["ICU"],
    activeRequests: 0,
    completedSwaps: 8,
    status: "active",
    joinedAt: "2023-03-20",
    lastActive: "5 minutes ago",
  },
  {
    id: "3",
    name: "Sarah Chen",
    email: "sarah.chen@hospital.com",
    role: "NURSE",
    qualifiedUnits: ["ER", "Med-Surg"],
    activeRequests: 1,
    completedSwaps: 22,
    status: "active",
    joinedAt: "2022-11-08",
    lastActive: "1 day ago",
  },
  {
    id: "4",
    name: "Mike Johnson",
    email: "mike.johnson@hospital.com",
    role: "NURSE",
    qualifiedUnits: ["Med-Surg"],
    activeRequests: 0,
    completedSwaps: 5,
    status: "inactive",
    joinedAt: "2023-06-12",
    lastActive: "2 weeks ago",
  },
  {
    id: "5",
    name: "Lisa Brown",
    email: "lisa.brown@hospital.com",
    role: "MANAGER",
    qualifiedUnits: ["ICU", "ER", "Med-Surg"],
    activeRequests: 0,
    completedSwaps: 0,
    status: "active",
    joinedAt: "2022-05-01",
    lastActive: "Just now",
  },
];

const mockSwapHistory: SwapHistory[] = [
  {
    id: "s1",
    date: "2024-01-15",
    type: "given",
    partnerName: "Tom Miller",
    originalShift: "Jan 15 Night",
    newShift: "Jan 17 Day",
    status: "completed",
  },
  {
    id: "s2",
    date: "2024-01-10",
    type: "received",
    partnerName: "Amy Lee",
    originalShift: "Jan 12 Day",
    newShift: "Jan 10 Evening",
    status: "completed",
  },
  {
    id: "s3",
    date: "2024-01-05",
    type: "given",
    partnerName: "Chris Wong",
    originalShift: "Jan 08 Day",
    newShift: "Jan 06 Night",
    status: "cancelled",
  },
];

const availableUnits = ["ICU", "ER", "Med-Surg", "Pediatrics", "Oncology", "OR"];

export default function TeamPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [filteredMembers, setFilteredMembers] = useState<TeamMember[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [roleFilter, setRoleFilter] = useState<"all" | "NURSE" | "MANAGER">("all");
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = useState(false);
  const [editedUnits, setEditedUnits] = useState<string[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    loadTeamData();
  }, []);

  useEffect(() => {
    filterMembers();
  }, [searchQuery, statusFilter, roleFilter, teamMembers]);

  const loadTeamData = async () => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    setTeamMembers(mockTeamMembers);
    setIsLoading(false);
  };

  const filterMembers = () => {
    let filtered = teamMembers;

    if (searchQuery) {
      filtered = filtered.filter(
        (member) =>
          member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          member.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
          member.qualifiedUnits.some((unit) =>
            unit.toLowerCase().includes(searchQuery.toLowerCase())
          )
      );
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((member) => member.status === statusFilter);
    }

    if (roleFilter !== "all") {
      filtered = filtered.filter((member) => member.role === roleFilter);
    }

    setFilteredMembers(filtered);
  };

  const handleEditUnits = (member: TeamMember) => {
    setSelectedMember(member);
    setEditedUnits(member.qualifiedUnits);
    setIsEditDialogOpen(true);
  };

  const handleViewHistory = (member: TeamMember) => {
    setSelectedMember(member);
    setIsHistoryDialogOpen(true);
  };

  const handleToggleStatus = async (member: TeamMember) => {
    const newStatus = member.status === "active" ? "inactive" : "active";
    const action = newStatus === "active" ? "activated" : "deactivated";

    setTeamMembers((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, status: newStatus } : m))
    );

    toast({
      title: `User ${action}`,
      description: `${member.name} has been ${action}`,
    });
  };

  const handleSaveUnits = async () => {
    if (!selectedMember) return;

    setTeamMembers((prev) =>
      prev.map((m) =>
        m.id === selectedMember.id ? { ...m, qualifiedUnits: editedUnits } : m
      )
    );

    setIsEditDialogOpen(false);
    toast({
      title: "Units Updated",
      description: `${selectedMember.name}'s qualified units have been updated`,
    });
  };

  const toggleUnit = (unit: string) => {
    setEditedUnits((prev) =>
      prev.includes(unit) ? prev.filter((u) => u !== unit) : [...prev, unit]
    );
  };

  const handleExport = () => {
    toast({
      title: "Export Started",
      description: "Team data is being exported to CSV",
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Team Management</h1>
          <p className="text-slate-500">Manage your facility staff and their permissions</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          <Button variant="outline">
            <RefreshCw className="w-4 h-4 mr-2" />
            Sync
          </Button>
          <Button className="bg-teal-600 hover:bg-teal-700 text-white">
            <Plus className="w-4 h-4 mr-2" />
            Invite Member
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Search by name, email, or unit..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                aria-label="Search team members"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="px-3 py-2 rounded-md border border-slate-200 bg-white text-sm"
                aria-label="Filter by status"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                className="px-3 py-2 rounded-md border border-slate-200 bg-white text-sm"
                aria-label="Filter by role"
              >
                <option value="all">All Roles</option>
                <option value="NURSE">Nurses</option>
                <option value="MANAGER">Managers</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Team Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Team Members</CardTitle>
              <CardDescription>
                {filteredMembers.length} of {teamMembers.length} members
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full" role="table" aria-label="Team members">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">
                    Member
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">
                    Role
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">
                    Qualified Units
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">
                    Activity
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">
                    Status
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-slate-600">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredMembers.map((member) => (
                  <TeamMemberRow
                    key={member.id}
                    member={member}
                    onEditUnits={() => handleEditUnits(member)}
                    onViewHistory={() => handleViewHistory(member)}
                    onToggleStatus={() => handleToggleStatus(member)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {filteredMembers.length === 0 && (
            <div className="text-center py-12 text-slate-500">
              <Users className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p>No team members found</p>
              <p className="text-sm">Try adjusting your filters</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Units Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Qualified Units</DialogTitle>
            <DialogDescription>
              Update which units {selectedMember?.name} is qualified to work in.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="space-y-3">
              {availableUnits.map((unit) => (
                <div key={unit} className="flex items-center space-x-2">
                  <Checkbox
                    id={`unit-${unit}`}
                    checked={editedUnits.includes(unit)}
                    onCheckedChange={() => toggleUnit(unit)}
                  />
                  <Label htmlFor={`unit-${unit}`} className="cursor-pointer">
                    {unit}
                  </Label>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveUnits} className="bg-teal-600 hover:bg-teal-700">
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View History Dialog */}
      <Dialog open={isHistoryDialogOpen} onOpenChange={setIsHistoryDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Swap History</DialogTitle>
            <DialogDescription>
              Recent swap activity for {selectedMember?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="space-y-3">
              {mockSwapHistory.map((swap) => (
                <div
                  key={swap.id}
                  className="flex items-center justify-between p-3 bg-slate-50 rounded-lg"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={swap.type === "given" ? "default" : "secondary"}
                        className="text-xs"
                      >
                        {swap.type === "given" ? "Gave Away" : "Picked Up"}
                      </Badge>
                      <span className="text-sm text-slate-500">{swap.date}</span>
                    </div>
                    <p className="text-sm mt-1">
                      {swap.originalShift} → {swap.newShift}
                    </p>
                    <p className="text-xs text-slate-500">with {swap.partnerName}</p>
                  </div>
                  <Badge
                    variant={
                      swap.status === "completed"
                        ? "default"
                        : swap.status === "pending"
                        ? "secondary"
                        : "destructive"
                    }
                    className="text-xs"
                  >
                    {swap.status}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setIsHistoryDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
