"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Users,
  Coins,
  ArrowRightLeft,
  TrendingUp,
  TrendingDown,
  Flame,
  ChevronRight,
  MoreHorizontal,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatsCard } from "@/components/manager/StatsCard";
import { ApprovalCard } from "@/components/manager/ApprovalCard";
import { useToast } from "@/components/ui/use-toast";

// Utility for className concatenation
function classNames(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

// Types
interface DashboardStats {
  pendingApprovals: number;
  pendingTrend: number;
  todaySwaps: number;
  swapsTrend: number;
  teamMembers: number;
  teamTrend: number;
  coinActivity: number;
  coinTrend: number;
}

interface BurnoutAlert {
  id: string;
  userName: string;
  hoursWorked: number;
  maxHours: number;
  unit: string;
  severity: "warning" | "critical";
}

interface ApprovalQueue {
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

// Mock data - would be replaced with API calls
const mockStats: DashboardStats = {
  pendingApprovals: 12,
  pendingTrend: 25,
  todaySwaps: 8,
  swapsTrend: -10,
  teamMembers: 47,
  teamTrend: 5,
  coinActivity: 156,
  coinTrend: 12,
};

const mockBurnoutAlerts: BurnoutAlert[] = [
  {
    id: "1",
    userName: "Mike Johnson",
    hoursWorked: 60,
    maxHours: 40,
    unit: "ICU",
    severity: "critical",
  },
  {
    id: "2",
    userName: "Sarah Chen",
    hoursWorked: 52,
    maxHours: 40,
    unit: "ER",
    severity: "warning",
  },
  {
    id: "3",
    userName: "David Park",
    hoursWorked: 55,
    maxHours: 40,
    unit: "Med-Surg",
    severity: "warning",
  },
];

const mockApprovalQueues: Record<string, ApprovalQueue[]> = {
  emergency: [
    {
      id: "e1",
      type: "emergency",
      requester: { name: "Emma Wilson", unit: "ICU" },
      responder: { name: "John Davis", unit: "ICU" },
      requesterShift: { date: "Today", startTime: "19:00", endTime: "07:00", unit: "ICU" },
      responderShift: { date: "Tomorrow", startTime: "07:00", endTime: "19:00", unit: "ICU" },
      timeUntilShift: "2 hours",
      requestedAt: "10 minutes ago",
    },
    {
      id: "e2",
      type: "emergency",
      requester: { name: "Lisa Brown", unit: "ER" },
      responder: { name: "Tom Miller", unit: "ER" },
      requesterShift: { date: "Today", startTime: "15:00", endTime: "23:00", unit: "ER" },
      responderShift: { date: "Tomorrow", startTime: "07:00", endTime: "15:00", unit: "ER" },
      timeUntilShift: "4 hours",
      requestedAt: "25 minutes ago",
    },
  ],
  standard: [
    {
      id: "s1",
      type: "standard",
      requester: { name: "Amy Lee", unit: "Med-Surg" },
      responder: { name: "Chris Wong", unit: "Med-Surg" },
      requesterShift: { date: "Tomorrow", startTime: "07:00", endTime: "19:00", unit: "Med-Surg" },
      responderShift: { date: "Friday", startTime: "07:00", endTime: "19:00", unit: "Med-Surg" },
      timeUntilShift: "18 hours",
      requestedAt: "2 hours ago",
    },
    {
      id: "s2",
      type: "standard",
      requester: { name: "Mark Taylor", unit: "ICU" },
      responder: { name: "Jenny Kim", unit: "ICU" },
      requesterShift: { date: "Friday", startTime: "19:00", endTime: "07:00", unit: "ICU" },
      responderShift: { date: "Saturday", startTime: "07:00", endTime: "19:00", unit: "ICU" },
      timeUntilShift: "2 days",
      requestedAt: "3 hours ago",
    },
    {
      id: "s3",
      type: "standard",
      requester: { name: "Rachel Green", unit: "ER" },
      responder: { name: "Monica Geller", unit: "ER" },
      requesterShift: { date: "Saturday", startTime: "15:00", endTime: "23:00", unit: "ER" },
      responderShift: { date: "Sunday", startTime: "07:00", endTime: "15:00", unit: "ER" },
      timeUntilShift: "3 days",
      requestedAt: "4 hours ago",
    },
  ],
  routine: [
    {
      id: "r1",
      type: "routine",
      requester: { name: "Paul Adams", unit: "Med-Surg" },
      responder: { name: "Lisa Chen", unit: "Med-Surg" },
      requesterShift: { date: "Next Monday", startTime: "07:00", endTime: "19:00", unit: "Med-Surg" },
      responderShift: { date: "Next Tuesday", startTime: "07:00", endTime: "19:00", unit: "Med-Surg" },
      timeUntilShift: "5 days",
      requestedAt: "1 day ago",
    },
    {
      id: "r2",
      type: "routine",
      requester: { name: "Steve Rogers", unit: "ICU" },
      responder: { name: "Natasha Romanoff", unit: "ICU" },
      requesterShift: { date: "Next Wednesday", startTime: "19:00", endTime: "07:00", unit: "ICU" },
      responderShift: { date: "Next Thursday", startTime: "07:00", endTime: "19:00", unit: "ICU" },
      timeUntilShift: "7 days",
      requestedAt: "2 days ago",
    },
  ],
};

export default function ManagerDashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [burnoutAlerts, setBurnoutAlerts] = useState<BurnoutAlert[]>([]);
  const [approvalQueues, setApprovalQueues] = useState<Record<string, ApprovalQueue[]>>({});
  const { toast } = useToast();

  useEffect(() => {
    // Simulate API call
    const loadData = async () => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      setStats(mockStats);
      setBurnoutAlerts(mockBurnoutAlerts);
      setApprovalQueues(mockApprovalQueues);
      setIsLoading(false);
    };

    loadData();
  }, []);

  const handleApproveAllSafe = async () => {
    toast({
      title: "Approving Safe Requests",
      description: "Processing all routine and safe standard requests...",
    });
    // API call would go here
    await new Promise((resolve) => setTimeout(resolve, 1000));
    toast({
      title: "Success",
      description: "5 requests approved automatically",
    });
  };

  const handleApprove = async (id: string) => {
    toast({
      title: "Request Approved",
      description: `Swap request ${id} has been approved`,
    });
  };

  const handleReject = async (id: string) => {
    toast({
      title: "Request Rejected",
      description: `Swap request ${id} has been rejected`,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-64" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Manager Dashboard</h1>
          <p className="text-slate-500">Overview of your facility&apos;s shift operations</p>
        </div>
        <Button
          onClick={handleApproveAllSafe}
          className="bg-teal-600 hover:bg-teal-700 text-white"
        >
          <CheckCircle2 className="w-4 h-4 mr-2" />
          Approve All Safe
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Pending Approvals"
          value={stats?.pendingApprovals || 0}
          trend={stats?.pendingTrend}
          trendLabel="vs yesterday"
          icon={Clock}
          iconColor="text-amber-500"
          iconBgColor="bg-amber-100"
          href="/approvals"
        />
        <StatsCard
          title="Today&apos;s Swaps"
          value={stats?.todaySwaps || 0}
          trend={stats?.swapsTrend}
          trendLabel="vs yesterday"
          icon={ArrowRightLeft}
          iconColor="text-teal-500"
          iconBgColor="bg-teal-100"
        />
        <StatsCard
          title="Team Members"
          value={stats?.teamMembers || 0}
          trend={stats?.teamTrend}
          trendLabel="this month"
          icon={Users}
          iconColor="text-blue-500"
          iconBgColor="bg-blue-100"
          href="/team"
        />
        <StatsCard
          title="Coin Activity"
          value={stats?.coinActivity || 0}
          trend={stats?.coinTrend}
          trendLabel="this week"
          icon={Coins}
          iconColor="text-orange-500"
          iconBgColor="bg-orange-100"
        />
      </div>

      {/* Burnout Alerts */}
      {burnoutAlerts.length > 0 && (
        <Card className="border-red-200 bg-red-50/50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-red-700 text-lg">
              <Flame className="w-5 h-5" />
              Burnout Alerts
            </CardTitle>
            <CardDescription className="text-red-600">
              Staff members approaching or exceeding safe working hours
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {burnoutAlerts.map((alert) => (
                <Alert
                  key={alert.id}
                  variant={alert.severity === "critical" ? "destructive" : "default"}
                  className={classNames(
                    "border-l-4",
                    alert.severity === "critical"
                      ? "border-l-red-500 bg-red-100/50"
                      : "border-l-amber-500 bg-amber-100/50"
                  )}
                >
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle className="flex items-center gap-2">
                    {alert.userName}
                    <Badge
                      variant={alert.severity === "critical" ? "destructive" : "secondary"}
                      className="text-xs"
                    >
                      {alert.severity === "critical" ? "Critical" : "Warning"}
                    </Badge>
                  </AlertTitle>
                  <AlertDescription className="flex items-center justify-between">
                    <span>
                      {alert.hoursWorked} hours worked this week in {alert.unit}
                      {alert.severity === "critical" && (
                        <span className="font-semibold"> - Action Required</span>
                      )}
                    </span>
                    <Progress
                      value={(alert.hoursWorked / alert.maxHours) * 100}
                      className="w-24 h-2"
                    />
                  </AlertDescription>
                </Alert>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Approval Queues - Kanban Style */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Approval Queues</CardTitle>
              <CardDescription>Manage pending swap requests by priority</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <a href="/approvals">
                View All
                <ChevronRight className="w-4 h-4 ml-1" />
              </a>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="emergency" className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="emergency" className="relative">
                Emergency
                <Badge
                  variant="destructive"
                  className="ml-2 text-xs absolute -top-2 -right-2 lg:static"
                >
                  {approvalQueues.emergency?.length || 0}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="standard" className="relative">
                Standard
                <Badge
                  variant="secondary"
                  className="ml-2 text-xs bg-amber-100 text-amber-700 absolute -top-2 -right-2 lg:static"
                >
                  {approvalQueues.standard?.length || 0}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="routine" className="relative">
                Routine
                <Badge
                  variant="secondary"
                  className="ml-2 text-xs bg-green-100 text-green-700 absolute -top-2 -right-2 lg:static"
                >
                  {approvalQueues.routine?.length || 0}
                </Badge>
              </TabsTrigger>
            </TabsList>

            {["emergency", "standard", "routine"].map((type) => (
              <TabsContent key={type} value={type} className="mt-0">
                <div className="space-y-3">
                  {approvalQueues[type]?.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-green-500" />
                      <p>No {type} requests pending</p>
                    </div>
                  ) : (
                    approvalQueues[type]?.map((approval) => (
                      <ApprovalCard
                        key={approval.id}
                        approval={approval}
                        onApprove={() => handleApprove(approval.id)}
                        onReject={() => handleReject(approval.id)}
                      />
                    ))
                  )}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}


