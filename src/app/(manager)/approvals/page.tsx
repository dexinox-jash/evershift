"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  ArrowUpDown,
  Search,
  MoreHorizontal,
  Eye,
  AlertTriangle,
  CheckSquare,
  Square,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";

// Types
interface SwapRequest {
  id: string;
  type: "emergency" | "standard" | "routine";
  status: "pending" | "approved" | "rejected";
  requester: {
    id: string;
    name: string;
    avatar?: string;
    unit: string;
    role: string;
  };
  responder: {
    id: string;
    name: string;
    avatar?: string;
    unit: string;
    role: string;
  };
  requesterShift: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    unit: string;
    duration: number;
  };
  responderShift: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    unit: string;
    duration: number;
  };
  requestedAt: string;
  reason?: string;
  coinCost: number;
}

type SortField = "requestedAt" | "shiftStart";
type SortOrder = "asc" | "desc";

// Mock data
const mockRequests: SwapRequest[] = [
  {
    id: "req-1",
    type: "emergency",
    status: "pending",
    requester: { id: "u1", name: "Emma Wilson", unit: "ICU", role: "RN" },
    responder: { id: "u2", name: "John Davis", unit: "ICU", role: "RN" },
    requesterShift: { id: "s1", date: "2024-01-20", startTime: "19:00", endTime: "07:00", unit: "ICU", duration: 12 },
    responderShift: { id: "s2", date: "2024-01-21", startTime: "07:00", endTime: "19:00", unit: "ICU", duration: 12 },
    requestedAt: "2024-01-20T10:30:00Z",
    reason: "Family emergency - need to leave town immediately",
    coinCost: 0,
  },
  {
    id: "req-2",
    type: "standard",
    status: "pending",
    requester: { id: "u3", name: "Sarah Chen", unit: "ER", role: "RN" },
    responder: { id: "u4", name: "Mike Johnson", unit: "ER", role: "RN" },
    requesterShift: { id: "s3", date: "2024-01-22", startTime: "07:00", endTime: "15:00", unit: "ER", duration: 8 },
    responderShift: { id: "s4", date: "2024-01-23", startTime: "15:00", endTime: "23:00", unit: "ER", duration: 8 },
    requestedAt: "2024-01-19T14:20:00Z",
    coinCost: 10,
  },
  {
    id: "req-3",
    type: "routine",
    status: "pending",
    requester: { id: "u5", name: "Lisa Brown", unit: "Med-Surg", role: "LPN" },
    responder: { id: "u6", name: "Tom Miller", unit: "Med-Surg", role: "LPN" },
    requesterShift: { id: "s5", date: "2024-01-25", startTime: "07:00", endTime: "19:00", unit: "Med-Surg", duration: 12 },
    responderShift: { id: "s6", date: "2024-01-26", startTime: "07:00", endTime: "19:00", unit: "Med-Surg", duration: 12 },
    requestedAt: "2024-01-18T09:00:00Z",
    reason: "Prefer weekend off for family event",
    coinCost: 5,
  },
  {
    id: "req-4",
    type: "emergency",
    status: "pending",
    requester: { id: "u7", name: "Amy Lee", unit: "ICU", role: "RN" },
    responder: { id: "u8", name: "Chris Wong", unit: "ICU", role: "RN" },
    requesterShift: { id: "s7", date: "2024-01-20", startTime: "15:00", endTime: "23:00", unit: "ICU", duration: 8 },
    responderShift: { id: "s8", date: "2024-01-21", startTime: "07:00", endTime: "15:00", unit: "ICU", duration: 8 },
    requestedAt: "2024-01-20T08:15:00Z",
    reason: "Sudden illness",
    coinCost: 0,
  },
  {
    id: "req-5",
    type: "standard",
    status: "pending",
    requester: { id: "u9", name: "Mark Taylor", unit: "ER", role: "RN" },
    responder: { id: "u10", name: "Jenny Kim", unit: "ER", role: "RN" },
    requesterShift: { id: "s9", date: "2024-01-24", startTime: "23:00", endTime: "07:00", unit: "ER", duration: 8 },
    responderShift: { id: "s10", date: "2024-01-25", startTime: "07:00", endTime: "15:00", unit: "ER", duration: 8 },
    requestedAt: "2024-01-19T16:45:00Z",
    coinCost: 10,
  },
];

export default function ApprovalsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [requests, setRequests] = useState<SwapRequest[]>([]);
  const [filteredRequests, setFilteredRequests] = useState<SwapRequest[]>([]);
  const [selectedRequests, setSelectedRequests] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "emergency" | "standard" | "routine">("all");
  const [sortField, setSortField] = useState<SortField>("requestedAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [selectedRequest, setSelectedRequest] = useState<SwapRequest | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadRequests();
  }, []);

  useEffect(() => {
    filterAndSortRequests();
  }, [searchQuery, typeFilter, sortField, sortOrder, requests]);

  const loadRequests = async () => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    setRequests(mockRequests);
    setIsLoading(false);
  };

  const filterAndSortRequests = () => {
    let filtered = [...requests];

    // Filter by type
    if (typeFilter !== "all") {
      filtered = filtered.filter((req) => req.type === typeFilter);
    }

    // Filter by search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (req) =>
          req.requester.name.toLowerCase().includes(query) ||
          req.responder.name.toLowerCase().includes(query) ||
          req.requester.unit.toLowerCase().includes(query) ||
          req.responder.unit.toLowerCase().includes(query)
      );
    }

    // Sort
    filtered.sort((a, b) => {
      let comparison = 0;
      if (sortField === "requestedAt") {
        comparison = new Date(a.requestedAt).getTime() - new Date(b.requestedAt).getTime();
      } else {
        comparison = new Date(a.requesterShift.date).getTime() - new Date(b.requesterShift.date).getTime();
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    setFilteredRequests(filtered);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const toggleSelection = (id: string) => {
    const newSelected = new Set(selectedRequests);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRequests(newSelected);
  };

  const toggleAllSelection = () => {
    if (selectedRequests.size === filteredRequests.length) {
      setSelectedRequests(new Set());
    } else {
      setSelectedRequests(new Set(filteredRequests.map((req) => req.id)));
    }
  };

  const handleApprove = async (id: string) => {
    toast({
      title: "Request Approved",
      description: "The swap request has been approved",
    });
    setRequests((prev) => prev.filter((req) => req.id !== id));
    setSelectedRequests((prev) => {
      const newSet = new Set(prev);
      newSet.delete(id);
      return newSet;
    });
  };

  const handleReject = async (id: string) => {
    toast({
      title: "Request Rejected",
      description: "The swap request has been rejected",
    });
    setRequests((prev) => prev.filter((req) => req.id !== id));
    setSelectedRequests((prev) => {
      const newSet = new Set(prev);
      newSet.delete(id);
      return newSet;
    });
  };

  const handleBulkApprove = async () => {
    toast({
      title: "Bulk Approval",
      description: `${selectedRequests.size} requests approved`,
    });
    setRequests((prev) => prev.filter((req) => !selectedRequests.has(req.id)));
    setSelectedRequests(new Set());
  };

  const handleBulkReject = async () => {
    toast({
      title: "Bulk Rejection",
      description: `${selectedRequests.size} requests rejected`,
    });
    setRequests((prev) => prev.filter((req) => !selectedRequests.has(req.id)));
    setSelectedRequests(new Set());
  };

  const openDetails = (request: SwapRequest) => {
    setSelectedRequest(request);
    setIsDetailsOpen(true);
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "emergency":
        return <Badge variant="destructive">Emergency</Badge>;
      case "standard":
        return <Badge className="bg-amber-500">Standard</Badge>;
      case "routine":
        return <Badge className="bg-green-500">Routine</Badge>;
      default:
        return null;
    }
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
          <h1 className="text-2xl font-bold text-slate-800">Approval Queue</h1>
          <p className="text-slate-500">Review and manage pending swap requests</p>
        </div>
        {selectedRequests.size > 0 && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleBulkApprove}
              className="text-green-600 border-green-200 hover:bg-green-50"
            >
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Approve ({selectedRequests.size})
            </Button>
            <Button
              variant="outline"
              onClick={handleBulkReject}
              className="text-red-600 border-red-200 hover:bg-red-50"
            >
              <XCircle className="w-4 h-4 mr-2" />
              Reject ({selectedRequests.size})
            </Button>
          </div>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Search by name or unit..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
                className="px-3 py-2 rounded-md border border-slate-200 bg-white text-sm"
              >
                <option value="all">All Types</option>
                <option value="emergency">Emergency</option>
                <option value="standard">Standard</option>
                <option value="routine">Routine</option>
              </select>
              <Button
                variant="outline"
                size="sm"
                onClick={() => toggleSort("requestedAt")}
                className={sortField === "requestedAt" ? "bg-slate-100" : ""}
              >
                <Clock className="w-4 h-4 mr-2" />
                Requested
                {sortField === "requestedAt" && (
                  <ArrowUpDown className="w-3 h-3 ml-1" />
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => toggleSort("shiftStart")}
                className={sortField === "shiftStart" ? "bg-slate-100" : ""}
              >
                <Calendar className="w-4 h-4 mr-2" />
                Shift Date
                {sortField === "shiftStart" && (
                  <ArrowUpDown className="w-3 h-3 ml-1" />
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Requests Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 w-10">
                    <Checkbox
                      checked={
                        filteredRequests.length > 0 &&
                        selectedRequests.size === filteredRequests.length
                      }
                      onCheckedChange={toggleAllSelection}
                    />
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">Type</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">Requester</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">Responder</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">Shifts</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">Requested</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map((request) => (
                  <tr
                    key={request.id}
                    className="border-b border-slate-100 hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <Checkbox
                        checked={selectedRequests.has(request.id)}
                        onCheckedChange={() => toggleSelection(request.id)}
                      />
                    </td>
                    <td className="py-3 px-4">{getTypeBadge(request.type)}</td>
                    <td className="py-3 px-4">
                      <div>
                        <p className="font-medium">{request.requester.name}</p>
                        <p className="text-sm text-slate-500">{request.requester.unit}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div>
                        <p className="font-medium">{request.responder.name}</p>
                        <p className="text-sm text-slate-500">{request.responder.unit}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-sm">
                        <p>{request.requesterShift.date}</p>
                        <p className="text-slate-500">
                          {request.requesterShift.startTime} - {request.requesterShift.endTime}
                        </p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-sm text-slate-500">
                        {new Date(request.requestedAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDetails(request)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleApprove(request.id)}
                          className="text-green-600 hover:text-green-700 hover:bg-green-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleReject(request.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <XCircle className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredRequests.length === 0 && (
            <div className="text-center py-12 text-slate-500">
              <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-green-500" />
              <p>No pending requests</p>
              <p className="text-sm">All caught up!</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Details Dialog */}
      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Swap Request Details
              {selectedRequest && getTypeBadge(selectedRequest.type)}
            </DialogTitle>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-sm text-slate-500 mb-1">Requester</p>
                  <p className="font-medium">{selectedRequest.requester.name}</p>
                  <p className="text-sm text-slate-500">{selectedRequest.requester.unit}</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-sm text-slate-500 mb-1">Responder</p>
                  <p className="font-medium">{selectedRequest.responder.name}</p>
                  <p className="text-sm text-slate-500">{selectedRequest.responder.unit}</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm text-slate-500">Shift Exchange</p>
                <div className="flex items-center gap-4 p-3 bg-slate-50 rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium">{selectedRequest.requesterShift.date}</p>
                    <p className="text-sm text-slate-500">
                      {selectedRequest.requesterShift.startTime} - {selectedRequest.requesterShift.endTime}
                    </p>
                    <p className="text-xs text-slate-400">{selectedRequest.requesterShift.unit}</p>
                  </div>
                  <ArrowUpDown className="w-5 h-5 text-slate-400" />
                  <div className="flex-1">
                    <p className="font-medium">{selectedRequest.responderShift.date}</p>
                    <p className="text-sm text-slate-500">
                      {selectedRequest.responderShift.startTime} - {selectedRequest.responderShift.endTime}
                    </p>
                    <p className="text-xs text-slate-400">{selectedRequest.responderShift.unit}</p>
                  </div>
                </div>
              </div>

              {selectedRequest.reason && (
                <div>
                  <p className="text-sm text-slate-500 mb-1">Reason</p>
                  <p className="p-3 bg-slate-50 rounded-lg text-sm">{selectedRequest.reason}</p>
                </div>
              )}

              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <span className="text-sm text-slate-500">Coin Cost</span>
                <Badge variant="secondary">{selectedRequest.coinCost} coins</Badge>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDetailsOpen(false)}>
              Close
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                handleReject(selectedRequest!.id);
                setIsDetailsOpen(false);
              }}
              className="text-red-600 border-red-200 hover:bg-red-50"
            >
              <XCircle className="w-4 h-4 mr-2" />
              Reject
            </Button>
            <Button
              onClick={() => {
                handleApprove(selectedRequest!.id);
                setIsDetailsOpen(false);
              }}
              className="bg-teal-600 hover:bg-teal-700"
            >
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
