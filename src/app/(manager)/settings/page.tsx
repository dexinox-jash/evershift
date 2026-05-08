"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Settings,
  Shield,
  RefreshCw,
  Copy,
  Check,
  Plus,
  Trash2,
  Edit3,
  Building2,
  Bell,
  SlidersHorizontal,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";

// Types
interface FacilitySettings {
  name: string;
  inviteCode: string;
  autoApproveRules: {
    sameUnit: boolean;
    maxHours: boolean;
    qualifiedUnits: boolean;
    noConflicts: boolean;
    minNotice: boolean;
  };
  facilityRules: {
    requireEqualHours: boolean;
    allowCrossUnit: boolean;
    maxActiveRequests: number;
    minSwapNoticeHours: number;
    maxWeeklyHours: number;
  };
  notificationSettings: {
    emailOnEmergency: boolean;
    emailOnBurnout: boolean;
    dailyDigest: boolean;
    pushNotifications: boolean;
  };
}

interface Unit {
  id: string;
  name: string;
  code: string;
  color: string;
  memberCount: number;
}

// Mock data
const mockSettings: FacilitySettings = {
  name: "Metro General Hospital",
  inviteCode: "MGH-2024-X7K9",
  autoApproveRules: {
    sameUnit: true,
    maxHours: true,
    qualifiedUnits: true,
    noConflicts: false,
    minNotice: true,
  },
  facilityRules: {
    requireEqualHours: true,
    allowCrossUnit: false,
    maxActiveRequests: 3,
    minSwapNoticeHours: 24,
    maxWeeklyHours: 60,
  },
  notificationSettings: {
    emailOnEmergency: true,
    emailOnBurnout: true,
    dailyDigest: true,
    pushNotifications: false,
  },
};

const mockUnits: Unit[] = [
  { id: "1", name: "Intensive Care Unit", code: "ICU", color: "#ef4444", memberCount: 12 },
  { id: "2", name: "Emergency Room", code: "ER", color: "#f97316", memberCount: 18 },
  { id: "3", name: "Medical Surgical", code: "Med-Surg", color: "#22c55e", memberCount: 24 },
  { id: "4", name: "Pediatrics", code: "Peds", color: "#3b82f6", memberCount: 8 },
];

export default function SettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [settings, setSettings] = useState<FacilitySettings | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isUnitDialogOpen, setIsUnitDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [unitForm, setUnitForm] = useState({ name: "", code: "", color: "#3b82f6" });
  const { toast } = useToast();

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    setSettings(mockSettings);
    setUnits(mockUnits);
    setIsLoading(false);
  };

  const handleCopyCode = () => {
    if (settings?.inviteCode) {
      navigator.clipboard.writeText(settings.inviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
      toast({
        title: "Copied!",
        description: "Invite code copied to clipboard",
      });
    }
  };

  const handleRegenerateCode = async () => {
    toast({
      title: "Regenerating...",
      description: "Generating new invite code",
    });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const newCode = `MGH-${Date.now().toString(36).toUpperCase().slice(-4)}`;
    setSettings((prev) => (prev ? { ...prev, inviteCode: newCode } : null));
    toast({
      title: "Success",
      description: "New invite code generated",
    });
  };

  const handleAutoApproveChange = (key: keyof FacilitySettings["autoApproveRules"]) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            autoApproveRules: {
              ...prev.autoApproveRules,
              [key]: !prev.autoApproveRules[key],
            },
          }
        : null
    );
  };

  const handleFacilityRuleChange = (key: keyof FacilitySettings["facilityRules"], value: any) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            facilityRules: {
              ...prev.facilityRules,
              [key]: value,
            },
          }
        : null
    );
  };

  const handleNotificationChange = (key: keyof FacilitySettings["notificationSettings"]) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            notificationSettings: {
              ...prev.notificationSettings,
              [key]: !prev.notificationSettings[key],
            },
          }
        : null
    );
  };

  const handleSaveUnit = async () => {
    if (editingUnit) {
      setUnits((prev) =>
        prev.map((u) => (u.id === editingUnit.id ? { ...u, ...unitForm } : u))
      );
      toast({
        title: "Unit Updated",
        description: `${unitForm.name} has been updated`,
      });
    } else {
      const newUnit: Unit = {
        id: Date.now().toString(),
        ...unitForm,
        memberCount: 0,
      };
      setUnits((prev) => [...prev, newUnit]);
      toast({
        title: "Unit Created",
        description: `${unitForm.name} has been added`,
      });
    }
    setIsUnitDialogOpen(false);
    setEditingUnit(null);
    setUnitForm({ name: "", code: "", color: "#3b82f6" });
  };

  const handleDeleteUnit = async () => {
    if (editingUnit) {
      setUnits((prev) => prev.filter((u) => u.id !== editingUnit.id));
      toast({
        title: "Unit Deleted",
        description: `${editingUnit.name} has been removed`,
      });
    }
    setIsDeleteDialogOpen(false);
    setEditingUnit(null);
  };

  const openEditUnit = (unit: Unit) => {
    setEditingUnit(unit);
    setUnitForm({ name: unit.name, code: unit.code, color: unit.color });
    setIsUnitDialogOpen(true);
  };

  const openAddUnit = () => {
    setEditingUnit(null);
    setUnitForm({ name: "", code: "", color: "#3b82f6" });
    setIsUnitDialogOpen(true);
  };

  const confirmDeleteUnit = (unit: Unit) => {
    setEditingUnit(unit);
    setIsDeleteDialogOpen(true);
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
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Facility Settings</h1>
        <p className="text-slate-500">Configure your facility&apos;s rules and preferences</p>
      </div>

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:inline-flex">
          <TabsTrigger value="general">
            <Building2 className="w-4 h-4 mr-2" />
            General
          </TabsTrigger>
          <TabsTrigger value="rules">
            <SlidersHorizontal className="w-4 h-4 mr-2" />
            Rules
          </TabsTrigger>
          <TabsTrigger value="units">
            <Shield className="w-4 h-4 mr-2" />
            Units
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="w-4 h-4 mr-2" />
            Notifications
          </TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Facility Information</CardTitle>
              <CardDescription>Basic information about your facility</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="facility-name">Facility Name</Label>
                <Input
                  id="facility-name"
                  value={settings?.name}
                  onChange={(e) =>
                    setSettings((prev) => (prev ? { ...prev, name: e.target.value } : null))
                  }
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Invite Code</CardTitle>
              <CardDescription>Share this code with staff to join your facility</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1 flex items-center gap-2 p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <code className="flex-1 font-mono text-lg">{settings?.inviteCode}</code>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyCode}
                    className="shrink-0"
                  >
                    {copiedCode ? (
                      <Check className="w-4 h-4 text-green-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </Button>
                </div>
                <Button
                  variant="outline"
                  onClick={handleRegenerateCode}
                  className="shrink-0"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Regenerate
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Rules Settings */}
        <TabsContent value="rules" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Auto-Approve Rules</CardTitle>
              <CardDescription>
                Requests meeting these criteria will be automatically approved
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { key: "sameUnit", label: "Same unit swap", description: "Both nurses work in the same unit" },
                { key: "maxHours", label: "Within max hours", description: "Neither nurse exceeds weekly hour limits" },
                { key: "qualifiedUnits", label: "Qualified units only", description: "Both nurses are qualified for their new units" },
                { key: "noConflicts", label: "No scheduling conflicts", description: "Neither nurse has conflicting shifts" },
                { key: "minNotice", label: "Minimum notice met", description: "Request meets minimum notice requirement" },
              ].map((rule) => (
                <div
                  key={rule.key}
                  className="flex items-center justify-between p-3 bg-slate-50 rounded-lg"
                >
                  <div>
                    <Label className="font-medium">{rule.label}</Label>
                    <p className="text-sm text-slate-500">{rule.description}</p>
                  </div>
                  <Switch
                    checked={settings?.autoApproveRules?.[rule.key as keyof FacilitySettings["autoApproveRules"]] ?? false}
                    onCheckedChange={() =>
                      settings && handleAutoApproveChange(rule.key as keyof FacilitySettings["autoApproveRules"])
                    }
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Facility Rules</CardTitle>
              <CardDescription>General rules that apply to all swap requests</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <Label className="font-medium">Require Equal Hours</Label>
                  <p className="text-sm text-slate-500">Swapped shifts must have equal duration</p>
                </div>
                <Switch
                  checked={settings?.facilityRules.requireEqualHours}
                  onCheckedChange={(checked) =>
                    handleFacilityRuleChange("requireEqualHours", checked)
                  }
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <Label className="font-medium">Allow Cross-Unit Swaps</Label>
                  <p className="text-sm text-slate-500">Enable swaps between different units</p>
                </div>
                <Switch
                  checked={settings?.facilityRules.allowCrossUnit}
                  onCheckedChange={(checked) =>
                    handleFacilityRuleChange("allowCrossUnit", checked)
                  }
                />
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="max-requests">Max Active Requests</Label>
                  <Input
                    id="max-requests"
                    type="number"
                    value={settings?.facilityRules.maxActiveRequests}
                    onChange={(e) =>
                      handleFacilityRuleChange("maxActiveRequests", parseInt(e.target.value))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="min-notice">Min Notice (hours)</Label>
                  <Input
                    id="min-notice"
                    type="number"
                    value={settings?.facilityRules.minSwapNoticeHours}
                    onChange={(e) =>
                      handleFacilityRuleChange("minSwapNoticeHours", parseInt(e.target.value))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="max-hours">Max Weekly Hours</Label>
                  <Input
                    id="max-hours"
                    type="number"
                    value={settings?.facilityRules.maxWeeklyHours}
                    onChange={(e) =>
                      handleFacilityRuleChange("maxWeeklyHours", parseInt(e.target.value))
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Units Settings */}
        <TabsContent value="units" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg">Unit Management</CardTitle>
                  <CardDescription>Manage your facility&apos;s units and departments</CardDescription>
                </div>
                <Button onClick={openAddUnit} className="bg-teal-600 hover:bg-teal-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Unit
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {units.map((unit) => (
                  <div
                    key={unit.id}
                    className="flex items-center justify-between p-4 bg-slate-50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: unit.color }}
                      />
                      <div>
                        <p className="font-medium">{unit.name}</p>
                        <p className="text-sm text-slate-500">
                          {unit.code} • {unit.memberCount} members
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditUnit(unit)}
                      >
                        <Edit3 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => confirmDeleteUnit(unit)}
                        className="text-red-500 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Settings */}
        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Notification Preferences</CardTitle>
              <CardDescription>Choose when you want to be notified</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { key: "emailOnEmergency", label: "Emergency requests", description: "Get notified immediately for emergency swap requests" },
                { key: "emailOnBurnout", label: "Burnout alerts", description: "Get notified when staff approach hour limits" },
                { key: "dailyDigest", label: "Daily digest", description: "Receive a daily summary of swap activity" },
                { key: "pushNotifications", label: "Push notifications", description: "Enable browser push notifications" },
              ].map((setting) => (
                <div
                  key={setting.key}
                  className="flex items-center justify-between p-3 bg-slate-50 rounded-lg"
                >
                  <div>
                    <Label className="font-medium">{setting.label}</Label>
                    <p className="text-sm text-slate-500">{setting.description}</p>
                  </div>
                  <Switch
                    checked={settings?.notificationSettings?.[setting.key as keyof FacilitySettings["notificationSettings"]] ?? false}
                    onCheckedChange={() =>
                      settings && handleNotificationChange(setting.key as keyof FacilitySettings["notificationSettings"])
                    }
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Unit Dialog */}
      <Dialog open={isUnitDialogOpen} onOpenChange={setIsUnitDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingUnit ? "Edit Unit" : "Add Unit"}</DialogTitle>
            <DialogDescription>
              {editingUnit ? "Update unit details" : "Create a new unit for your facility"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="unit-name">Unit Name</Label>
              <Input
                id="unit-name"
                value={unitForm.name}
                onChange={(e) => setUnitForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Intensive Care Unit"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="unit-code">Unit Code</Label>
              <Input
                id="unit-code"
                value={unitForm.code}
                onChange={(e) => setUnitForm((prev) => ({ ...prev, code: e.target.value }))}
                placeholder="e.g., ICU"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="unit-color">Color</Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  id="unit-color"
                  value={unitForm.color}
                  onChange={(e) => setUnitForm((prev) => ({ ...prev, color: e.target.value }))}
                  className="w-12 h-10 rounded cursor-pointer"
                />
                <code className="text-sm bg-slate-100 px-2 py-1 rounded">{unitForm.color}</code>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUnitDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveUnit} className="bg-teal-600 hover:bg-teal-700">
              {editingUnit ? "Save Changes" : "Create Unit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Unit</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {editingUnit?.name}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteUnit}
              className="bg-red-500 hover:bg-red-600"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
