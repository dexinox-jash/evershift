"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Plus,
  Calendar,
  Filter,
  TrendingUp,
  Clock,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ShiftGrid } from "@/components/shifts/ShiftGrid";
import type { Shift } from "@/lib/types";
import { ShiftType, ShiftStatus, Department } from "@/lib/types";

// Mock data - would come from API
const mockShifts: Shift[] = [
  {
    id: "1",
    userId: "user1",
    user: { id: "user1", name: "Jane Smith", email: "jane@example.com" } as any,
    startTime: new Date("2024-01-15T07:00:00"),
    endTime: new Date("2024-01-15T19:00:00"),
    type: ShiftType.DAY,
    status: ShiftStatus.AVAILABLE,
    department: Department.ICU,
    notes: null,
    isRecurring: false,
    recurringPattern: null,
    location: "Floor 3",
    breakDuration: 30,
    createdAt: new Date("2024-01-01T10:00:00Z"),
    updatedAt: new Date("2024-01-01T10:00:00Z"),
  },
  {
    id: "2",
    userId: "user1",
    user: { id: "user1", name: "Jane Smith", email: "jane@example.com" } as any,
    startTime: new Date("2024-01-18T19:00:00"),
    endTime: new Date("2024-01-19T07:00:00"),
    type: ShiftType.NIGHT,
    status: ShiftStatus.PENDING_SWAP,
    department: Department.EMERGENCY,
    notes: null,
    isRecurring: false,
    recurringPattern: null,
    location: "ER",
    breakDuration: 30,
    createdAt: new Date("2024-01-02T14:00:00Z"),
    updatedAt: new Date("2024-01-05T09:00:00Z"),
  },
  {
    id: "3",
    userId: "user1",
    user: { id: "user1", name: "Jane Smith", email: "jane@example.com" } as any,
    startTime: new Date("2024-01-22T07:00:00"),
    endTime: new Date("2024-01-22T19:00:00"),
    type: ShiftType.DAY,
    status: ShiftStatus.ASSIGNED,
    department: Department.MEDICAL_SURGICAL,
    notes: null,
    isRecurring: false,
    recurringPattern: null,
    location: "Floor 2",
    breakDuration: 30,
    createdAt: new Date("2024-01-03T11:00:00Z"),
    updatedAt: new Date("2024-01-08T16:00:00Z"),
  },
  {
    id: "4",
    userId: "user1",
    user: { id: "user1", name: "Jane Smith", email: "jane@example.com" } as any,
    startTime: new Date("2024-01-10T07:00:00"),
    endTime: new Date("2024-01-10T19:00:00"),
    type: ShiftType.DAY,
    status: ShiftStatus.COMPLETED,
    department: Department.ICU,
    notes: null,
    isRecurring: false,
    recurringPattern: null,
    location: "Floor 3",
    breakDuration: 30,
    createdAt: new Date("2023-12-20T10:00:00Z"),
    updatedAt: new Date("2024-01-10T20:00:00Z"),
  },
];

// Stats for the dashboard
const stats = [
  {
    label: "Upcoming Shifts",
    value: 3,
    icon: Calendar,
    color: "text-teal-600",
    bgColor: "bg-teal-50",
  },
  {
    label: "Swap Requests",
    value: 2,
    icon: TrendingUp,
    color: "text-coral-600",
    bgColor: "bg-coral-50",
  },
  {
    label: "Hours This Week",
    value: 36,
    icon: Clock,
    color: "text-blue-600",
    bgColor: "bg-blue-50",
  },
  {
    label: "Completed Swaps",
    value: 12,
    icon: CheckCircle,
    color: "text-emerald-600",
    bgColor: "bg-emerald-50",
  },
];

export default function MyShiftsPage() {
  const [activeTab, setActiveTab] = useState("upcoming");
  const [unitFilter, setUnitFilter] = useState<string>("all");

  // Fetch shifts - would be replaced with actual API call
  const { data: shifts, isLoading } = useQuery({
    queryKey: ["shifts", activeTab],
    queryFn: async () => {
      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 500));
      return mockShifts;
    },
  });

  // Filter shifts based on tab and unit filter
  const filteredShifts = shifts?.filter((shift) => {
    // Filter by tab
    if (activeTab === "upcoming") {
      return ["AVAILABLE", "RESERVED", "CONFIRMED", "PENDING"].includes(
        shift.status
      );
    }
    if (activeTab === "completed") {
      return shift.status === "COMPLETED";
    }
    if (activeTab === "cancelled") {
      return shift.status === "CANCELLED";
    }
    return true;
  });

  const handleOfferSwap = (shiftId: string) => {
    console.log("Offer swap for shift:", shiftId);
    // Would open modal or navigate to swap flow
  };

  const handleViewMatches = (shiftId: string) => {
    console.log("View matches for shift:", shiftId);
    // Would navigate to matches page
  };

  const handleCancel = (shiftId: string) => {
    console.log("Cancel shift:", shiftId);
    // Would show confirmation and call API
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-clinical-text">My Shifts</h1>
          <p className="mt-1 text-sm text-clinical-muted">
            Manage your schedule and swap shifts with your team
          </p>
        </div>
        <Button className="touch-target bg-teal-600 hover:bg-teal-700">
          <Plus className="mr-2 h-4 w-4" />
          Add Shift
        </Button>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="rounded-xl border border-clinical-border bg-white p-4"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${stat.bgColor}`}
                >
                  <Icon className={`h-5 w-5 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-clinical-text">
                    {stat.value}
                  </p>
                  <p className="text-xs text-clinical-muted">{stat.label}</p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Shifts section */}
      <div className="rounded-xl border border-clinical-border bg-white">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex flex-col gap-4 border-b border-clinical-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <TabsList className="grid w-full grid-cols-3 sm:w-auto">
              <TabsTrigger value="upcoming" className="touch-target">
                Upcoming
              </TabsTrigger>
              <TabsTrigger value="completed" className="touch-target">
                Completed
              </TabsTrigger>
              <TabsTrigger value="cancelled" className="touch-target">
                Cancelled
              </TabsTrigger>
            </TabsList>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-clinical-muted" />
              <Select value={unitFilter} onValueChange={setUnitFilter}>
                <SelectTrigger className="w-[140px] touch-target">
                  <SelectValue placeholder="Filter by unit" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Units</SelectItem>
                  <SelectItem value="ICU">ICU</SelectItem>
                  <SelectItem value="ER">ER</SelectItem>
                  <SelectItem value="MED_SURG">Med-Surg</SelectItem>
                  <SelectItem value="PEDIATRICS">Pediatrics</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <TabsContent value="upcoming" className="p-4">
            <ShiftGrid
              shifts={filteredShifts || []}
              isLoading={isLoading}
              variant="default"
              showActions={true}
              columns={2}
              onOfferSwap={handleOfferSwap}
              onViewMatches={handleViewMatches}
              onCancel={handleCancel}
              emptyState={{
                title: "No upcoming shifts",
                description:
                  "You don't have any upcoming shifts scheduled. Add a shift to get started.",
                actionLabel: "Add Your First Shift",
                onAction: () => console.log("Add shift"),
              }}
            />
          </TabsContent>

          <TabsContent value="completed" className="p-4">
            <ShiftGrid
              shifts={filteredShifts || []}
              isLoading={isLoading}
              variant="compact"
              showActions={false}
              columns={2}
              emptyState={{
                title: "No completed shifts",
                description: "Your completed shifts will appear here.",
              }}
            />
          </TabsContent>

          <TabsContent value="cancelled" className="p-4">
            <ShiftGrid
              shifts={filteredShifts || []}
              isLoading={isLoading}
              variant="compact"
              showActions={false}
              columns={2}
              emptyState={{
                title: "No cancelled shifts",
                description: "Your cancelled shifts will appear here.",
              }}
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* Quick tips */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="rounded-xl bg-gradient-to-r from-teal-50 to-teal-100 p-4"
      >
        <h3 className="font-semibold text-teal-800">💡 Pro Tip</h3>
        <p className="mt-1 text-sm text-teal-700">
          Offering swaps early increases your chances of finding a match. The AI
          matching system works best when you list shifts at least 2 weeks in
          advance.
        </p>
      </motion.div>
    </div>
  );
}
