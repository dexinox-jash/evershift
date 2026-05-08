"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Clock,
  MapPin,
  ChevronRight,
  ChevronLeft,
  Check,
  Coins,
  SlidersHorizontal,
  Target,
  Sparkles,
  ArrowRightLeft,
  AlertCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";

import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

// Types
interface Shift {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  unit: string;
  duration: number;
  payTier: string;
}

interface Match {
  id: string;
  user: {
    name: string;
    avatar?: string;
    unit: string;
    rating: number;
  };
  shift: Shift;
  matchScore: number;
  matchReasons: string[];
}

interface Flexibility {
  minHours: number;
  maxHours: number;
  preferredUnits: string[];
  acceptablePayTiers: string[];
}

interface SwapWizardProps {
  isOpen: boolean;
  onClose: () => void;
  userShifts: Shift[];
  availableUnits: string[];
  userCoins: number;
}

type WizardStep = 1 | 2 | 3 | 4;

// Mock data
const mockMatches: Match[] = [
  {
    id: "m1",
    user: { name: "Sarah Chen", unit: "ICU", rating: 4.8 },
    shift: {
      id: "s1",
      date: "2024-01-25",
      startTime: "07:00",
      endTime: "19:00",
      unit: "ICU",
      duration: 12,
      payTier: "Standard",
    },
    matchScore: 95,
    matchReasons: ["Same unit", "Equal hours", "High rating"],
  },
  {
    id: "m2",
    user: { name: "Mike Johnson", unit: "ER", rating: 4.5 },
    shift: {
      id: "s2",
      date: "2024-01-26",
      startTime: "07:00",
      endTime: "15:00",
      unit: "ER",
      duration: 8,
      payTier: "Premium",
    },
    matchScore: 82,
    matchReasons: ["Within hour range", "Cross-unit approved"],
  },
  {
    id: "m3",
    user: { name: "Lisa Brown", unit: "Med-Surg", rating: 4.2 },
    shift: {
      id: "s3",
      date: "2024-01-24",
      startTime: "19:00",
      endTime: "07:00",
      unit: "Med-Surg",
      duration: 12,
      payTier: "Night Differential",
    },
    matchScore: 68,
    matchReasons: ["Night shift match"],
  },
];

export function SwapWizard({
  isOpen,
  onClose,
  userShifts,
  availableUnits,
  userCoins,
}: SwapWizardProps) {
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [flexibility, setFlexibility] = useState<Flexibility>({
    minHours: 8,
    maxHours: 12,
    preferredUnits: [],
    acceptablePayTiers: ["Standard"],
  });
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const totalSteps = 4;
  const progress = (currentStep / totalSteps) * 100;

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep((prev) => (prev + 1) as WizardStep);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as WizardStep);
    }
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    toast({
      title: "Creating Swap Request...",
      description: "Please wait while we process your request",
    });

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1500));

    setIsSubmitting(false);
    toast({
      title: "Success!",
      description: "Your swap request has been created",
    });
    onClose();
    resetWizard();
  };

  const resetWizard = () => {
    setCurrentStep(1);
    setSelectedShift(null);
    setFlexibility({
      minHours: 8,
      maxHours: 12,
      preferredUnits: [],
      acceptablePayTiers: ["Standard"],
    });
    setSelectedMatch(null);
  };

  const canProceed = () => {
    switch (currentStep) {
      case 1:
        return selectedShift !== null;
      case 2:
        return flexibility.acceptablePayTiers.length > 0;
      case 3:
        return selectedMatch !== null;
      default:
        return true;
    }
  };

  const coinCost = selectedShift?.duration === 12 ? 10 : 5;
  const hasEnoughCoins = userCoins >= coinCost;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-teal-600" />
            Create Swap Request
          </DialogTitle>
          <DialogDescription>
            Find the perfect shift swap in {totalSteps} easy steps
          </DialogDescription>
        </DialogHeader>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm text-slate-500">
            <span>Step {currentStep} of {totalSteps}</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        {/* Step Indicators */}
        <div className="flex justify-between mb-4">
          {[
            { step: 1, label: "Select Shift" },
            { step: 2, label: "Preferences" },
            { step: 3, label: "Matches" },
            { step: 4, label: "Confirm" },
          ].map(({ step, label }) => (
            <div
              key={step}
              className={cn(
                "flex flex-col items-center gap-1",
                currentStep >= step ? "text-teal-600" : "text-slate-400"
              )}
            >
              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors",
                  currentStep > step
                    ? "bg-teal-600 text-white"
                    : currentStep === step
                    ? "bg-teal-100 text-teal-700 border-2 border-teal-600"
                    : "bg-slate-100 text-slate-500"
                )}
              >
                {currentStep > step ? <Check className="w-4 h-4" /> : step}
              </div>
              <span className="text-xs hidden sm:block">{label}</span>
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* Step 1: Select Shift */}
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <h3 className="font-medium text-slate-800">Select a shift to give away</h3>
              <div className="space-y-3">
                {userShifts.length === 0 ? (
                  <div className="text-center py-8 text-slate-500">
                    <Calendar className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                    <p>No upcoming shifts found</p>
                  </div>
                ) : (
                  userShifts.map((shift) => (
                    <Card
                      key={shift.id}
                      className={cn(
                        "cursor-pointer transition-all duration-200",
                        selectedShift?.id === shift.id
                          ? "border-teal-500 ring-2 ring-teal-500/20"
                          : "hover:border-teal-200"
                      )}
                      onClick={() => setSelectedShift(shift)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-4 h-4 text-slate-400" />
                              <span className="font-medium">{shift.date}</span>
                            </div>
                            <div className="flex items-center gap-4 text-sm text-slate-500">
                              <span className="flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                {shift.startTime} - {shift.endTime}
                              </span>
                              <span className="flex items-center gap-1">
                                <MapPin className="w-4 h-4" />
                                {shift.unit}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <Badge variant="secondary">{shift.duration}h</Badge>
                            <p className="text-xs text-slate-400 mt-1">{shift.payTier}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </motion.div>
          )}

          {/* Step 2: Define Flexibility */}
          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <h3 className="font-medium text-slate-800">Define your flexibility</h3>

              {/* Hour Range */}
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-400" />
                  Acceptable Hours: {flexibility.minHours}h - {flexibility.maxHours}h
                </Label>
                <Slider
                  value={[flexibility.minHours, flexibility.maxHours]}
                  onValueChange={(values) =>
                    setFlexibility((prev) => ({ ...prev, minHours: values[0], maxHours: values[1] || values[0] }))
                  }
                  min={4}
                  max={16}
                  step={1}
                />
              </div>

              {/* Preferred Units */}
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  Preferred Units
                </Label>
                <div className="flex flex-wrap gap-2">
                  {availableUnits.map((unit) => (
                    <Badge
                      key={unit}
                      variant={flexibility.preferredUnits.includes(unit) ? "default" : "outline"}
                      className={cn(
                        "cursor-pointer transition-colors",
                        flexibility.preferredUnits.includes(unit)
                          ? "bg-teal-600 hover:bg-teal-700"
                          : "hover:border-teal-300"
                      )}
                      onClick={() =>
                        setFlexibility((prev) => ({
                          ...prev,
                          preferredUnits: prev.preferredUnits.includes(unit)
                            ? prev.preferredUnits.filter((u) => u !== unit)
                            : [...prev.preferredUnits, unit],
                        }))
                      }
                    >
                      {unit}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Pay Tiers */}
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <Coins className="w-4 h-4 text-slate-400" />
                  Acceptable Pay Tiers
                </Label>
                <div className="space-y-2">
                  {["Standard", "Premium", "Night Differential", "Weekend"].map((tier) => (
                    <div key={tier} className="flex items-center space-x-2">
                      <Checkbox
                        id={`tier-${tier}`}
                        checked={flexibility.acceptablePayTiers.includes(tier)}
                        onCheckedChange={(checked) =>
                          setFlexibility((prev) => ({
                            ...prev,
                            acceptablePayTiers: checked
                              ? [...prev.acceptablePayTiers, tier]
                              : prev.acceptablePayTiers.filter((t) => t !== tier),
                          }))
                        }
                      />
                      <Label htmlFor={`tier-${tier}`} className="cursor-pointer">
                        {tier}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 3: Smart Matches */}
          {currentStep === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-slate-800">Smart Matches</h3>
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  AI Powered
                </Badge>
              </div>

              <div className="space-y-3">
                {mockMatches.map((match) => (
                  <Card
                    key={match.id}
                    className={cn(
                      "cursor-pointer transition-all duration-200",
                      selectedMatch?.id === match.id
                        ? "border-teal-500 ring-2 ring-teal-500/20"
                        : "hover:border-teal-200"
                    )}
                    onClick={() => setSelectedMatch(match)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-medium text-sm">
                              {match.user.name.charAt(0)}
                            </div>
                            <div>
                              <p className="font-medium">{match.user.name}</p>
                              <p className="text-xs text-slate-500">
                                {match.user.unit} • ★ {match.user.rating}
                              </p>
                            </div>
                          </div>
                          <div className="text-sm text-slate-600">
                            <p>{match.shift.date}</p>
                            <p className="text-slate-400">
                              {match.shift.startTime} - {match.shift.endTime} • {match.shift.unit}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {match.matchReasons.map((reason) => (
                              <Badge
                                key={reason}
                                variant="outline"
                                className="text-xs bg-green-50 text-green-700 border-green-200"
                              >
                                {reason}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        <div className="text-center">
                          <div
                            className={cn(
                              "w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold",
                              match.matchScore >= 90
                                ? "bg-green-100 text-green-700"
                                : match.matchScore >= 70
                                ? "bg-amber-100 text-amber-700"
                                : "bg-slate-100 text-slate-700"
                            )}
                          >
                            {match.matchScore}%
                          </div>
                          <p className="text-xs text-slate-400 mt-1">Match</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </motion.div>
          )}

          {/* Step 4: Confirmation */}
          {currentStep === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <h3 className="font-medium text-slate-800">Confirm your swap request</h3>

              <Card className="bg-slate-50">
                <CardContent className="p-4 space-y-4">
                  {/* Your Shift */}
                  <div>
                    <p className="text-sm text-slate-500 mb-2">You&apos;re giving away:</p>
                    <div className="flex items-center gap-3 p-3 bg-white rounded-lg">
                      <Calendar className="w-5 h-5 text-teal-600" />
                      <div>
                        <p className="font-medium">{selectedShift?.date}</p>
                        <p className="text-sm text-slate-500">
                          {selectedShift?.startTime} - {selectedShift?.endTime} • {selectedShift?.unit}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <ArrowRightLeft className="w-6 h-6 text-slate-400" />
                  </div>

                  {/* Their Shift */}
                  <div>
                    <p className="text-sm text-slate-500 mb-2">You&apos;ll receive:</p>
                    <div className="flex items-center gap-3 p-3 bg-white rounded-lg">
                      <Calendar className="w-5 h-5 text-orange-500" />
                      <div>
                        <p className="font-medium">{selectedMatch?.shift.date}</p>
                        <p className="text-sm text-slate-500">
                          {selectedMatch?.shift.startTime} - {selectedMatch?.shift.endTime} • {selectedMatch?.shift.unit}
                        </p>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  {/* Partner Info */}
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-medium">
                      {selectedMatch?.user.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium">{selectedMatch?.user.name}</p>
                      <p className="text-sm text-slate-500">
                        {selectedMatch?.user.unit} • ★ {selectedMatch?.user.rating}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Coin Cost */}
              <Card className={cn(!hasEnoughCoins && "border-red-200")}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Coins className="w-5 h-5 text-amber-500" />
                      <span className="font-medium">Coin Cost</span>
                    </div>
                    <span className="text-lg font-bold">{coinCost} coins</span>
                  </div>
                  <div className="flex items-center justify-between mt-2 text-sm">
                    <span className="text-slate-500">Your balance</span>
                    <span className={cn(!hasEnoughCoins && "text-red-600 font-medium")}>
                      {userCoins} coins
                    </span>
                  </div>
                  {!hasEnoughCoins && (
                    <div className="flex items-center gap-2 mt-3 text-red-600 text-sm">
                      <AlertCircle className="w-4 h-4" />
                      <span>Insufficient coins</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation Buttons */}
        <div className="flex justify-between pt-4 border-t">
          <Button
            variant="outline"
            onClick={currentStep === 1 ? onClose : handleBack}
            disabled={isSubmitting}
          >
            {currentStep === 1 ? "Cancel" : <><ChevronLeft className="w-4 h-4 mr-1" /> Back</>}
          </Button>
          {currentStep < 4 ? (
            <Button
              onClick={handleNext}
              disabled={!canProceed()}
              className="bg-teal-600 hover:bg-teal-700"
            >
              Next <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={!canProceed() || isSubmitting || !hasEnoughCoins}
              className="bg-teal-600 hover:bg-teal-700"
            >
              {isSubmitting ? (
                <>
                  <span className="animate-spin mr-2">⏳</span>
                  Submitting...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 mr-1" />
                  Submit Request
                </>
              )}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Label component for the wizard
function Label({
  children,
  className,
  htmlFor,
}: {
  children: React.ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={cn("text-sm font-medium text-slate-700", className)}>
      {children}
    </label>
  );
}
