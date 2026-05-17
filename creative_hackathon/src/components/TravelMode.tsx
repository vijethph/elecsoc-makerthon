import { useState, useEffect, useRef, useCallback } from "react";
import {
  Navigation,
  AlertTriangle,
  Video,
  Mail,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Lecture, BUILDINGS, type LaneColor } from "@/data/mockData";
import CampusMap from "./CampusMap";
import Speedometer from "./Speedometer";

interface TravelModeProps {
  lecture: Lecture;
  wheelchair: boolean;
  onArrive: () => void;
  onBack: () => void;
}

type Phase = "preview" | "traveling" | "delayed";

const TravelMode = ({
  lecture,
  wheelchair,
  onArrive,
  onBack,
}: TravelModeProps) => {
  const [phase, setPhase] = useState<Phase>("preview");
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [showDelayModal, setShowDelayModal] = useState(false);
  const [showVideoOverlay, setShowVideoOverlay] = useState(false);
  const [delayAdded, setDelayAdded] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const delayTriggered = useRef(false);

  const building = BUILDINGS[lecture.buildingId];
  const speedMultiplier = wheelchair ? 1.5 : 1;
  const baseDuration = lecture.duration * speedMultiplier;
  const maxSpeed = wheelchair ? 12 : 20;

  const startNavigation = () => {
    setPhase("traveling");
    setProgress(0);
    delayTriggered.current = false;
  };

  useEffect(() => {
    if (phase !== "traveling") return;

    intervalRef.current = setInterval(() => {
      setProgress((prev) => {
        // Simulate speed variation
        const baseIncrement = 100 / (baseDuration * 20); // ~20 ticks per simulated minute
        const variation = 0.5 + Math.random();
        const increment = baseIncrement * variation;
        const next = prev + increment;

        // Speed simulation
        setSpeed(maxSpeed * (0.6 + Math.random() * 0.4));

        // Random delay trigger between 30-60%
        if (
          !delayTriggered.current &&
          !delayAdded &&
          next > 30 + Math.random() * 30
        ) {
          delayTriggered.current = true;
          setShowDelayModal(true);
          if (intervalRef.current) clearInterval(intervalRef.current);
          return prev; // Pause progress
        }

        if (next >= 100) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          setSpeed(0);
          setTimeout(onArrive, 500);
          return 100;
        }
        return next;
      });
    }, 150);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [phase, delayAdded, baseDuration, maxSpeed]);

  const handleContinueNotify = () => {
    setShowDelayModal(false);
    setDelayAdded(true);
    toast({
      title: "📧 Lecturer Notified",
      description: `${lecture.courseName} lecturer has been notified of your +2 min delay.`,
    });
    // Resume traveling
    setPhase("traveling");
  };

  const handleStreamOnline = () => {
    setShowDelayModal(false);
    setShowVideoOverlay(true);
    setDelayAdded(true);
    // Resume in background
    setPhase("traveling");
  };

  return (
    <div className="flex flex-col min-h-screen p-4 md:p-6 gap-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onBack}
          className="haptic-press"
        >
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div className="flex-1">
          <h2 className="font-mono font-bold text-foreground">
            {lecture.courseName}
          </h2>
          <p className="text-xs text-muted-foreground">
            {building.name} · Room {lecture.room}
          </p>
        </div>
        <div className="text-right">
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full bg-lane-${lecture.lane}`} />
            <span className="text-xs font-mono text-muted-foreground uppercase">
              {lecture.lane} lane
            </span>
          </div>
        </div>
      </div>

      {/* Map */}
      <CampusMap
        targetBuildingId={lecture.buildingId}
        lane={lecture.lane}
        progress={progress}
      />

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="glass-card rounded-lg p-3 text-center">
          <p className="text-xs text-muted-foreground">ETA</p>
          <p className="text-lg font-mono font-bold text-primary">
            {Math.max(
              0,
              Math.ceil(
                baseDuration * (1 - progress / 100) + (delayAdded ? 2 : 0),
              ),
            )}{" "}
            min
          </p>
        </div>
        <div className="glass-card rounded-lg p-3 text-center">
          <p className="text-xs text-muted-foreground">Distance</p>
          <p className="text-lg font-mono font-bold text-foreground">
            {(lecture.distance * (1 - progress / 100)).toFixed(1)} km
          </p>
        </div>
        <div className="glass-card rounded-lg p-3 text-center">
          <p className="text-xs text-muted-foreground">Progress</p>
          <p className="text-lg font-mono font-bold text-secondary">
            {Math.round(progress)}%
          </p>
        </div>
      </div>

      {phase === "preview" ? (
        <Button
          onClick={startNavigation}
          className="w-full haptic-press neon-glow-blue text-lg py-6"
        >
          <Navigation className="w-5 h-5 mr-2" /> Start Navigation
        </Button>
      ) : (
        <div className="space-y-4">
          <Progress value={progress} className="h-3" />
          <Speedometer speed={speed} maxSpeed={maxSpeed} />
        </div>
      )}

      {/* Delay Modal */}
      <Dialog open={showDelayModal} onOpenChange={setShowDelayModal}>
        <DialogContent className="glass-card border-destructive/30">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Obstacle Detected
            </DialogTitle>
            <DialogDescription>
              An obstacle has been detected on your route. Estimated delay: +2
              minutes.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 mt-2">
            <Button
              onClick={handleContinueNotify}
              className="haptic-press neon-glow-blue"
            >
              <Mail className="w-4 h-4 mr-2" /> Continue & Notify Lecturer
            </Button>
            <Button
              onClick={handleStreamOnline}
              variant="outline"
              className="haptic-press"
            >
              <Video className="w-4 h-4 mr-2" /> Stream Lecture Online
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Video Overlay */}
      {showVideoOverlay && (
        <div className="fixed inset-x-0 bottom-0 z-40 p-4">
          <div className="glass-card rounded-xl p-4 neon-glow-green">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-secondary">
                ● LIVE STREAM
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowVideoOverlay(false)}
                className="text-xs"
              >
                Minimize
              </Button>
            </div>
            <div className="bg-muted/50 rounded-lg aspect-video flex items-center justify-center">
              <div className="text-center space-y-2">
                <Video className="w-8 h-8 text-muted-foreground mx-auto" />
                <p className="text-sm text-muted-foreground">
                  {lecture.courseName}
                </p>
                <p className="text-xs text-muted-foreground/60">
                  Mock lecture stream active
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TravelMode;
