"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  AlertCircle,
  ArrowRightLeft,
  Coins,
  Info,
  X,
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
import { Alert, AlertDescription } from "@/components/ui/alert";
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

interface RequestedSwap {
  id: string;
  requester: {
    name: string;
    avatar?: string;
    unit: string;
  };
  shift: Shift;
  flexibility: {
    minHours: number;
    maxHours: number;
    preferredUnits: string[];
  };
  notes?: string;
}

interface OfferModalProps {
  isOpen: boolean;
  onClose: () => void;
  requestedSwap: RequestedSwap | null;
  userShifts: Shift[];
  userCoins: number;
}

interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export function OfferModal({
  isOpen,
  onClose,
  requestedSwap,
  userShifts,
  userCoins,
}: OfferModalProps) {
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validation, setValidation] = useState<ValidationResult>({
    isValid: false,
    errors: [],
    warnings: [],
  });
  const { toast } = useToast();

  // Validate selection whenever it changes
  useEffect(() => {
    if (selectedShift && requestedSwap) {
      validateOffer(selectedShift, requestedSwap);
    } else {
      setValidation({ isValid: false, errors: [], warnings: [] });
    }
  }, [selectedShift, requestedSwap]);

  const validateOffer = (
    userShift: Shift,
    request: RequestedSwap
  ): ValidationResult => {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check hours match
    if (
      userShift.duration < request.flexibility.minHours ||
      userShift.duration > request.flexibility.maxHours
    ) {
      errors.push(
        `Your shift (${userShift.duration}h) doesn't match their preferred hours (${request.flexibility.minHours}-${request.flexibility.maxHours}h)`
      );
    }

    // Check unit compatibility
    if (
      request.flexibility.preferredUnits.length > 0 &&
      !request.flexibility.preferredUnits.includes(userShift.unit)
    ) {
      warnings.push(
        `Your unit (${userShift.unit}) is not in their preferred units`
      );
    }

    // Check for scheduling conflicts (simplified)
    const userShiftDate = new Date(userShift.date);
    const requestShiftDate = new Date(request.shift.date);
    const dayDiff = Math.abs(
      (userShiftDate.getTime() - requestShiftDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (dayDiff < 1) {
      warnings.push("Shifts are on the same day - verify no conflicts exist");
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  };

  const handleSubmit = async () => {
    if (!selectedShift || !requestedSwap) return;

    if (!validation.isValid) {
      toast({
        title: "Cannot Submit",
        description: "Please fix the validation errors first",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    toast({
      title: "Submitting Offer...",
      description: "Please wait while we process your offer",
    });

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1500));

    setIsSubmitting(false);
    toast({
      title: "Offer Submitted!",
      description: `Your offer has been sent to ${requestedSwap.requester.name}`,
    });
    onClose();
    setSelectedShift(null);
  };

  const coinCost = selectedShift?.duration === 12 ? 10 : 5;
  const hasEnoughCoins = userCoins >= coinCost;

  if (!requestedSwap) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-teal-600" />
            Make an Offer
          </DialogTitle>
          <DialogDescription>
            Select one of your shifts to offer in exchange
          </DialogDescription>
        </DialogHeader>

        {/* Requested Shift Info */}
        <Card className="bg-teal-50 border-teal-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Info className="w-4 h-4 text-teal-600" />
              <span className="text-sm font-medium text-teal-800">
                They&apos;re looking for:
              </span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-medium text-sm">
                  {requestedSwap.requester.name.charAt(0)}
                </div>
                <div>
                  <p className="font-medium text-slate-800">{requestedSwap.requester.name}</p>
                  <p className="text-xs text-slate-500">{requestedSwap.requester.unit}</p>
                </div>
              </div>
              <div className="pl-10">
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span>{requestedSwap.shift.date}</span>
                </div>
                <div className="flex items-center gap-4 text-sm text-slate-500 mt-1">
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {requestedSwap.shift.startTime} - {requestedSwap.shift.endTime}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-4 h-4" />
                    {requestedSwap.shift.unit}
                  </span>
                </div>
              </div>
              {requestedSwap.notes && (
                <p className="pl-10 text-sm text-slate-600 italic">
                  &ldquo;{requestedSwap.notes}&rdquo;
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Flexibility Requirements */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-slate-700">Their Preferences:</h4>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="bg-slate-50">
              Hours: {requestedSwap.flexibility.minHours}-{requestedSwap.flexibility.maxHours}h
            </Badge>
            {requestedSwap.flexibility.preferredUnits.map((unit) => (
              <Badge key={unit} variant="outline" className="bg-slate-50">
                {unit}
              </Badge>
            ))}
          </div>
        </div>

        <Separator />

        {/* User's Available Shifts */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-slate-700">Select your shift to offer:</h4>
          {userShifts.length === 0 ? (
            <div className="text-center py-6 text-slate-500">
              <Calendar className="w-10 h-10 mx-auto mb-2 text-slate-300" />
              <p className="text-sm">No available shifts</p>
            </div>
          ) : (
            <div className="space-y-2">
              {userShifts.map((shift) => (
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
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          <span className="font-medium text-sm">{shift.date}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {shift.startTime} - {shift.endTime}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {shift.unit}
                          </span>
                        </div>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {shift.duration}h
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Validation Feedback */}
        <AnimatePresence>
          {selectedShift && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
            >
              {validation.errors.length > 0 && (
                <Alert variant="destructive" className="mb-3">
                  <AlertCircle className="w-4 h-4" />
                  <AlertDescription>
                    <ul className="list-disc list-inside space-y-1">
                      {validation.errors.map((error, i) => (
                        <li key={i}>{error}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              {validation.warnings.length > 0 && (
                <Alert className="mb-3 bg-amber-50 border-amber-200 text-amber-800">
                  <Info className="w-4 h-4" />
                  <AlertDescription>
                    <ul className="list-disc list-inside space-y-1">
                      {validation.warnings.map((warning, i) => (
                        <li key={i}>{warning}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}

              {validation.isValid && validation.errors.length === 0 && (
                <Alert className="mb-3 bg-green-50 border-green-200 text-green-800">
                  <CheckCircle2 className="w-4 h-4" />
                  <AlertDescription>
                    This shift meets all requirements!
                  </AlertDescription>
                </Alert>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Coin Cost */}
        {selectedShift && (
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
        )}

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              !selectedShift ||
              isSubmitting ||
              !validation.isValid ||
              !hasEnoughCoins
            }
            className="bg-teal-600 hover:bg-teal-700"
          >
            {isSubmitting ? (
              <>
                <span className="animate-spin mr-2">⏳</span>
                Submitting...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mr-1" />
                Submit Offer
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
