"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Search,
  Filter,
  SlidersHorizontal,
  Sparkles,
  Calendar,
  MapPin,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { ShiftGrid, EmptySearchState } from "@/components/shifts/ShiftGrid";
import type { Shift } from "@/lib/types";
import { ShiftType, ShiftStatus, Department } from "@/lib/types";

// Mock available shifts - would come from API
// TODO: Fix type alignment with actual Shift type
const mockAvailableShifts: any[] = [
  {
    id: "s1",
    userId: "user2",
    userName: "Sarah Johnson",
    userAvatar: "https://i.pravatar.cc/150?u=sarah",
    unit: "ICU",
    unitName: "Intensive Care Unit - Floor 3",
    date: "2024-01-16",
    startTime: "07:00",
    endTime: "19:00",
    shiftType: "DAY",
    status: "AVAILABLE",
    matchScore: 92,
    notes: "Looking to swap for a night shift",
    createdAt: "2024-01-05T10:00:00Z",
    updatedAt: "2024-01-05T10:00:00Z",
  },
  {
    id: "s2",
    userId: "user3",
    userName: "Michael Chen",
    userAvatar: "https://i.pravatar.cc/150?u=michael",
    unit: "ER",
    unitName: "Emergency Room",
    date: "2024-01-17",
    startTime: "19:00",
    endTime: "07:00",
    shiftType: "NIGHT",
    status: "AVAILABLE",
    matchScore: 85,
    createdAt: "2024-01-06T14:00:00Z",
    updatedAt: "2024-01-06T14:00:00Z",
  },
  {
    id: "s3",
    userId: "user4",
    userName: "Emily Davis",
    userAvatar: "https://i.pravatar.cc/150?u=emily",
    unit: "MED_SURG",
    unitName: "Medical Surgical - Floor 2",
    date: "2024-01-19",
    startTime: "07:00",
    endTime: "19:00",
    shiftType: "DAY",
    status: "AVAILABLE",
    matchScore: 78,
    notes: "Prefer weekend shifts",
    createdAt: "2024-01-07T09:00:00Z",
    updatedAt: "2024-01-07T09:00:00Z",
  },
  {
    id: "s4",
    userId: "user5",
    userName: "James Wilson",
    userAvatar: "https://i.pravatar.cc/150?u=james",
    unit: "PEDIATRICS",
    unitName: "Pediatrics - Floor 4",
    date: "2024-01-20",
    startTime: "15:00",
    endTime: "23:00",
    shiftType: "EVENING",
    status: "AVAILABLE",
    matchScore: 65,
    createdAt: "2024-01-08T11:00:00Z",
    updatedAt: "2024-01-08T11:00:00Z",
  },
  {
    id: "s5",
    userId: "user6",
    userName: "Lisa Anderson",
    userAvatar: "https://i.pravatar.cc/150?u=lisa",
    unit: "ICU",
    unitName: "Intensive Care Unit - Floor 3",
    date: "2024-01-21",
    startTime: "07:00",
    endTime: "19:00",
    shiftType: "DAY",
    status: "AVAILABLE",
    matchScore: 95,
    createdAt: "2024-01-09T13:00:00Z",
    updatedAt: "2024-01-09T13:00:00Z",
  },
  {
    id: "s6",
    userId: "user7",
    userName: "Robert Taylor",
    userAvatar: "https://i.pravatar.cc/150?u=robert",
    unit: "ONCOLOGY",
    unitName: "Oncology - Floor 5",
    date: "2024-01-23",
    startTime: "19:00",
    endTime: "07:00",
    shiftType: "NIGHT",
    status: "AVAILABLE",
    matchScore: 45,
    notes: "New to the unit, looking for mentorship",
    createdAt: "2024-01-10T08:00:00Z",
    updatedAt: "2024-01-10T08:00:00Z",
  },
];

interface FilterState {
  unit: string;
  shiftType: string;
  dateFrom: string;
  dateTo: string;
  minMatchScore: string;
}

export default function FindSwapsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<FilterState>({
    unit: "all",
    shiftType: "all",
    dateFrom: "",
    dateTo: "",
    minMatchScore: "0",
  });
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Fetch available shifts - would be replaced with actual API call
  const { data: shifts, isLoading } = useQuery({
    queryKey: ["available-shifts", filters],
    queryFn: async () => {
      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 600));
      return mockAvailableShifts;
    },
  });

  // Filter and search shifts
  const filteredShifts = shifts?.filter((shift) => {
    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesSearch =
        shift.userName.toLowerCase().includes(query) ||
        shift.unitName.toLowerCase().includes(query) ||
        shift.unit.toLowerCase().includes(query);
      if (!matchesSearch) return false;
    }

    // Unit filter
    if (filters.unit !== "all" && shift.unit !== filters.unit) return false;

    // Shift type filter
    if (filters.shiftType !== "all" && shift.shiftType !== filters.shiftType)
      return false;

    // Match score filter
    if (
      shift.matchScore !== undefined &&
      shift.matchScore < parseInt(filters.minMatchScore)
    )
      return false;

    return true;
  });

  // Sort by match score (highest first)
  const sortedShifts = filteredShifts?.sort((a, b) => {
    const scoreA = a.matchScore ?? 0;
    const scoreB = b.matchScore ?? 0;
    return scoreB - scoreA;
  });

  const handleRequestSwap = (shiftId: string) => {
    console.log("Request swap for shift:", shiftId);
    // Would open swap request modal
  };

  const clearFilters = () => {
    setFilters({
      unit: "all",
      shiftType: "all",
      dateFrom: "",
      dateTo: "",
      minMatchScore: "0",
    });
    setSearchQuery("");
  };

  const hasActiveFilters =
    filters.unit !== "all" ||
    filters.shiftType !== "all" ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.minMatchScore !== "0" ||
    searchQuery;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-bold text-clinical-text">Find Swaps</h1>
          <p className="mt-1 text-sm text-clinical-muted">
            Browse available shifts and find the perfect match for your schedule
          </p>
        </div>

        {/* AI Match Banner */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-teal-500 to-teal-600 p-4 text-white"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold">AI-Powered Matching</h3>
            <p className="text-sm text-teal-100">
              Shifts are sorted by compatibility with your preferences and
              qualifications
            </p>
          </div>
        </motion.div>
      </div>

      {/* Search and filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search by name, unit, or location..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 touch-target"
            aria-label="Search shifts"
          />
        </div>

        <div className="flex gap-2">
          {/* Desktop filters */}
          <div className="hidden sm:flex gap-2">
            <Select
              value={filters.unit}
              onValueChange={(value) =>
                setFilters((f) => ({ ...f, unit: value }))
              }
            >
              <SelectTrigger className="w-[140px] touch-target">
                <MapPin className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Unit" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Units</SelectItem>
                <SelectItem value="ICU">ICU</SelectItem>
                <SelectItem value="ER">ER</SelectItem>
                <SelectItem value="MED_SURG">Med-Surg</SelectItem>
                <SelectItem value="PEDIATRICS">Pediatrics</SelectItem>
                <SelectItem value="ONCOLOGY">Oncology</SelectItem>
                <SelectItem value="CARDIAC">Cardiac</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={filters.shiftType}
              onValueChange={(value) =>
                setFilters((f) => ({ ...f, shiftType: value }))
              }
            >
              <SelectTrigger className="w-[140px] touch-target">
                <Clock className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Shift Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Shifts</SelectItem>
                <SelectItem value="DAY">Day</SelectItem>
                <SelectItem value="EVENING">Evening</SelectItem>
                <SelectItem value="NIGHT">Night</SelectItem>
                <SelectItem value="WEEKEND">Weekend</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Mobile filter sheet */}
          <Sheet open={isFilterOpen} onOpenChange={setIsFilterOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                className="sm:hidden touch-target"
                aria-label="Open filters"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="h-[80vh]">
              <SheetHeader>
                <SheetTitle>Filters</SheetTitle>
                <SheetDescription>
                  Narrow down your search results
                </SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-4">
                <div>
                  <label className="text-sm font-medium">Unit</label>
                  <Select
                    value={filters.unit}
                    onValueChange={(value) =>
                      setFilters((f) => ({ ...f, unit: value }))
                    }
                  >
                    <SelectTrigger className="mt-1 touch-target">
                      <SelectValue placeholder="Select unit" />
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

                <div>
                  <label className="text-sm font-medium">Shift Type</label>
                  <Select
                    value={filters.shiftType}
                    onValueChange={(value) =>
                      setFilters((f) => ({ ...f, shiftType: value }))
                    }
                  >
                    <SelectTrigger className="mt-1 touch-target">
                      <SelectValue placeholder="Select shift type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Shifts</SelectItem>
                      <SelectItem value="DAY">Day</SelectItem>
                      <SelectItem value="EVENING">Evening</SelectItem>
                      <SelectItem value="NIGHT">Night</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium">Min Match Score</label>
                  <Select
                    value={filters.minMatchScore}
                    onValueChange={(value) =>
                      setFilters((f) => ({ ...f, minMatchScore: value }))
                    }
                  >
                    <SelectTrigger className="mt-1 touch-target">
                      <SelectValue placeholder="Minimum match score" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Any</SelectItem>
                      <SelectItem value="50">50%+</SelectItem>
                      <SelectItem value="70">70%+</SelectItem>
                      <SelectItem value="90">90%+</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex gap-2 pt-4">
                  <Button
                    variant="outline"
                    className="flex-1 touch-target"
                    onClick={clearFilters}
                  >
                    Clear All
                  </Button>
                  <Button
                    className="flex-1 touch-target bg-teal-600 hover:bg-teal-700"
                    onClick={() => setIsFilterOpen(false)}
                  >
                    Apply Filters
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          {/* Clear filters button */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="touch-target text-clinical-muted hover:text-clinical-text"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Active filters display */}
      {hasActiveFilters && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="flex flex-wrap gap-2"
        >
          {filters.unit !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Unit: {filters.unit}
            </Badge>
          )}
          {filters.shiftType !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Type: {filters.shiftType}
            </Badge>
          )}
          {filters.minMatchScore !== "0" && (
            <Badge variant="secondary" className="gap-1">
              Match: {filters.minMatchScore}%
            </Badge>
          )}
          {searchQuery && (
            <Badge variant="secondary" className="gap-1">
              Search: {searchQuery}
            </Badge>
          )}
        </motion.div>
      )}

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-clinical-muted">
          {sortedShifts?.length || 0} shift
          {sortedShifts?.length !== 1 ? "s" : ""} available
        </p>
      </div>

      {/* Shifts grid */}
      {sortedShifts?.length === 0 && searchQuery ? (
        <EmptySearchState searchTerm={searchQuery} onClear={clearFilters} />
      ) : (
        <ShiftGrid
          shifts={sortedShifts || []}
          isLoading={isLoading}
          variant="detailed"
          showActions={true}
          columns={2}
          onOfferSwap={handleRequestSwap}
          emptyState={{
            title: "No shifts available",
            description:
              "There are no shifts matching your criteria. Try adjusting your filters or check back later.",
          }}
        />
      )}
    </div>
  );
}
