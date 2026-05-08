"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  User,
  Mail,
  Phone,
  Briefcase,
  Coins,
  Award,
  History,
  Settings,
  Edit3,
  Check,
  X,
  Plus,
  Star,
  TrendingUp,
  Calendar,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { User as UserType } from "@/lib/types";
import { UserRole, Department } from "@/lib/types";

// Extended user type for profile page with UI-specific fields
interface ProfileUser extends Partial<UserType> {
  qualifiedUnits?: string[];
  preferredUnits?: string[];
}

// Mock user data - would come from API
const mockUser: ProfileUser = {
  id: "user1",
  name: "Jane Smith",
  firstName: "Jane",
  lastName: "Smith",
  email: "jane.smith@hospital.com",
  role: UserRole.NURSE,
  department: Department.ICU,
  employeeId: "EMP001",
  phoneNumber: null,
  profileImage: "https://i.pravatar.cc/150?u=jane",
  isActive: true,
  lastLoginAt: new Date("2023-06-15T10:00:00Z"),
  preferences: {
    theme: 'light',
    notificationsEnabled: true,
    emailNotifications: true,
    pushNotifications: true,
    timezone: 'America/New_York',
    locale: 'en-US',
  },
  qualifiedUnits: ["ICU", "ER", "MED_SURG"],
  preferredUnits: ["ICU", "ER"],
  createdAt: new Date("2023-06-15T10:00:00Z"),
  updatedAt: new Date("2023-06-15T10:00:00Z"),
};

// Mock swap history
const mockSwapHistory = [
  {
    id: "swap1",
    date: "2024-01-05",
    fromShift: "ICU Day - Jan 10",
    toShift: "ER Night - Jan 12",
    status: "completed",
    coinsEarned: 10,
  },
  {
    id: "swap2",
    date: "2023-12-20",
    fromShift: "Med-Surg Evening - Dec 22",
    toShift: "ICU Day - Dec 24",
    status: "completed",
    coinsEarned: 15,
  },
  {
    id: "swap3",
    date: "2023-12-10",
    fromShift: "ER Night - Dec 15",
    toShift: "Med-Surg Day - Dec 18",
    status: "completed",
    coinsEarned: 10,
  },
];

// Available units
const availableUnits: { value: string; label: string }[] = [
  { value: "ICU", label: "Intensive Care" },
  { value: "ER", label: "Emergency Room" },
  { value: "MED_SURG", label: "Medical Surgical" },
  { value: "PEDIATRICS", label: "Pediatrics" },
  { value: "ONCOLOGY", label: "Oncology" },
  { value: "CARDIAC", label: "Cardiac" },
  { value: "ORTHOPEDICS", label: "Orthopedics" },
];

export default function ProfilePage() {
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(mockUser.name);
  const [editedPhone, setEditedPhone] = useState("+1 (555) 123-4567");

  // Fetch user data - would be replaced with actual API call
  const { data: user, isLoading } = useQuery({
    queryKey: ["user-profile"],
    queryFn: async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return mockUser;
    },
  });

  const handleSaveProfile = () => {
    // Would call API to save changes
    setIsEditing(false);
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "ADMIN":
        return "bg-purple-100 text-purple-800 border-purple-200";
      case "CHARGE_NURSE":
        return "bg-blue-100 text-blue-800 border-blue-200";
      default:
        return "bg-teal-100 text-teal-800 border-teal-200";
    }
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-clinical-text">My Profile</h1>
          <p className="mt-1 text-sm text-clinical-muted">
            Manage your account, preferences, and view your stats
          </p>
        </div>
        <Button
          variant={isEditing ? "ghost" : "outline"}
          onClick={() => setIsEditing(!isEditing)}
          className="touch-target"
        >
          {isEditing ? (
            <>
              <X className="mr-2 h-4 w-4" />
              Cancel
            </>
          ) : (
            <>
              <Edit3 className="mr-2 h-4 w-4" />
              Edit Profile
            </>
          )}
        </Button>
      </div>

      {/* Profile overview card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            {/* Avatar */}
            <div className="relative">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-teal-400 to-teal-600 text-3xl font-bold text-white">
                {user?.profileImage ? (
                  <img
                    src={user.profileImage}
                    alt={user.name}
                    className="h-24 w-24 rounded-full object-cover"
                  />
                ) : (
                  user?.name?.charAt(0) || '?'
                )}
              </div>
              {isEditing && (
                <Button
                  size="icon"
                  variant="secondary"
                  className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full"
                >
                  <Edit3 className="h-4 w-4" />
                </Button>
              )}
            </div>

            {/* User info */}
            <div className="flex-1 space-y-4">
              <div>
                {isEditing ? (
                  <div className="space-y-3">
                    <div>
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        value={editedName}
                        onChange={(e) => setEditedName(e.target.value)}
                        className="mt-1 touch-target"
                      />
                    </div>
                    <div>
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input
                        id="phone"
                        value={editedPhone}
                        onChange={(e) => setEditedPhone(e.target.value)}
                        className="mt-1 touch-target"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 className="text-xl font-semibold text-clinical-text">
                      {user?.name}
                    </h2>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs",
                          getRoleBadgeColor(user?.role || "NURSE")
                        )}
                      >
                        {user?.role?.replace("_", " ") || 'NURSE'}
                      </Badge>
                      <span className="text-sm text-clinical-muted">
                        Member since{" "}
                        {new Date(user?.createdAt || "").toLocaleDateString()}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Contact info */}
              {!isEditing && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-clinical-muted">
                    <Mail className="h-4 w-4" />
                    <span>{user?.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-clinical-muted">
                    <Phone className="h-4 w-4" />
                    <span>+1 (555) 123-4567</span>
                  </div>
                </div>
              )}

              {/* Save button */}
              {isEditing && (
                <div className="flex gap-2">
                  <Button
                    onClick={handleSaveProfile}
                    className="touch-target bg-teal-600 hover:bg-teal-700"
                  >
                    <Check className="mr-2 h-4 w-4" />
                    Save Changes
                  </Button>
                </div>
              )}
            </div>

            {/* ShiftCoin balance */}
            <div className="rounded-xl bg-gradient-to-br from-coral-500 to-coral-600 p-4 text-white sm:w-48">
              <div className="flex items-center gap-2">
                <Coins className="h-5 w-5" />
                <span className="text-sm font-medium">ShiftCoin Balance</span>
              </div>
              <p className="mt-2 text-3xl font-bold">245</p>
              <p className="text-xs text-coral-100">Earn more by swapping!</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs section */}
      <Tabs defaultValue="units" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3 sm:w-auto">
          <TabsTrigger value="units" className="touch-target">
            <Briefcase className="mr-2 h-4 w-4" />
            Units
          </TabsTrigger>
          <TabsTrigger value="history" className="touch-target">
            <History className="mr-2 h-4 w-4" />
            History
          </TabsTrigger>
          <TabsTrigger value="preferences" className="touch-target">
            <Settings className="mr-2 h-4 w-4" />
            Preferences
          </TabsTrigger>
        </TabsList>

        {/* Qualified Units Tab */}
        <TabsContent value="units" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-teal-600" />
                Qualified Units
              </CardTitle>
              <CardDescription>
                Units you are certified to work in. These determine which shifts
                you can swap for.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {user?.qualifiedUnits?.map((unit) => (
                  <Badge
                    key={unit}
                    variant="secondary"
                    className="px-3 py-1.5 text-sm"
                  >
                    {availableUnits.find((u) => u.value === unit)?.label || unit}
                  </Badge>
                ))}
                <Dialog>
                  <DialogTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="touch-target"
                    >
                      <Plus className="mr-1 h-4 w-4" />
                      Add Unit
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Qualified Unit</DialogTitle>
                      <DialogDescription>
                        Select a unit to add to your qualifications
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2 py-4">
                      {availableUnits
                        .filter((u) => !user?.qualifiedUnits?.includes(u.value))
                        .map((unit) => (
                          <Button
                            key={unit.value}
                            variant="outline"
                            className="justify-start touch-target"
                          >
                            {unit.label}
                          </Button>
                        ))}
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="h-5 w-5 text-coral-500" />
                Preferred Units
              </CardTitle>
              <CardDescription>
                Units you prefer to work in. The AI matching system prioritizes
                these.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {user?.preferredUnits?.map((unit) => (
                  <Badge
                    key={unit}
                    className="bg-coral-100 text-coral-800 hover:bg-coral-200 px-3 py-1.5 text-sm"
                  >
                    {availableUnits.find((u) => u.value === unit)?.label || unit}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Swap History Tab */}
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5 text-teal-600" />
                Swap History
              </CardTitle>
              <CardDescription>
                Your past shift swaps and ShiftCoin earnings
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {mockSwapHistory.map((swap, index) => (
                  <motion.div
                    key={swap.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="flex items-center justify-between rounded-lg border border-clinical-border p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-clinical-muted" />
                        <span className="text-sm text-clinical-muted">
                          {new Date(swap.date).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-clinical-text">
                        {swap.fromShift} → {swap.toShift}
                      </p>
                      <Badge
                        variant="outline"
                        className="bg-emerald-50 text-emerald-700 border-emerald-200"
                      >
                        {swap.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1 text-coral-600">
                      <Coins className="h-4 w-4" />
                      <span className="font-semibold">+{swap.coinsEarned}</span>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Stats summary */}
              <div className="mt-6 grid grid-cols-3 gap-4">
                <div className="rounded-lg bg-teal-50 p-3 text-center">
                  <p className="text-2xl font-bold text-teal-700">
                    {mockSwapHistory.length}
                  </p>
                  <p className="text-xs text-teal-600">Total Swaps</p>
                </div>
                <div className="rounded-lg bg-coral-50 p-3 text-center">
                  <p className="text-2xl font-bold text-coral-700">
                    {mockSwapHistory.reduce((acc, s) => acc + s.coinsEarned, 0)}
                  </p>
                  <p className="text-xs text-coral-600">Coins Earned</p>
                </div>
                <div className="rounded-lg bg-blue-50 p-3 text-center">
                  <p className="text-2xl font-bold text-blue-700">100%</p>
                  <p className="text-xs text-blue-600">Success Rate</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Preferences Tab */}
        <TabsContent value="preferences" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-teal-600" />
                Notification Preferences
              </CardTitle>
              <CardDescription>
                Control how and when you receive notifications
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-clinical-text">
                    Swap Requests
                  </p>
                  <p className="text-sm text-clinical-muted">
                    Get notified when someone requests to swap with you
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-clinical-text">
                    New Matches
                  </p>
                  <p className="text-sm text-clinical-muted">
                    Get notified when new high-match shifts are available
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-clinical-text">
                    Shift Reminders
                  </p>
                  <p className="text-sm text-clinical-muted">
                    Get reminded before your upcoming shifts
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-clinical-text">Email Digest</p>
                  <p className="text-sm text-clinical-muted">
                    Weekly summary of your swap activity
                  </p>
                </div>
                <Switch />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-teal-600" />
                Shift Preferences
              </CardTitle>
              <CardDescription>
                Set your preferred shift types for better matching
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-clinical-text">Day Shifts</p>
                  <p className="text-sm text-clinical-muted">
                    7:00 AM - 7:00 PM
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-clinical-text">
                    Evening Shifts
                  </p>
                  <p className="text-sm text-clinical-muted">
                    3:00 PM - 11:00 PM
                  </p>
                </div>
                <Switch />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-clinical-text">Night Shifts</p>
                  <p className="text-sm text-clinical-muted">
                    7:00 PM - 7:00 AM
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-clinical-text">
                    Weekend Shifts
                  </p>
                  <p className="text-sm text-clinical-muted">
                    Saturday and Sunday
                  </p>
                </div>
                <Switch />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
