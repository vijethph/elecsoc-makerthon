import { MapPin, Monitor, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Lecture, BUILDINGS } from "@/data/mockData";

interface ArrivalScreenProps {
  lecture: Lecture;
  wheelchair: boolean;
  onNewTrip: () => void;
}

const ArrivalScreen = ({
  lecture,
  wheelchair,
  onNewTrip,
}: ArrivalScreenProps) => {
  const building = BUILDINGS[lecture.buildingId];
  const speedMultiplier = wheelchair ? 1.5 : 1;
  const tripTime = Math.ceil(lecture.duration * speedMultiplier);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 gap-6">
      {/* Arrival animation */}
      <div className="w-24 h-24 rounded-full glass-card neon-glow-green flex items-center justify-center animate-pulse-neon">
        <MapPin className="w-12 h-12 text-secondary" />
      </div>

      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold font-mono text-foreground">
          You've Arrived!
        </h1>
        <p className="text-muted-foreground">
          {building.name} · Room {lecture.room}
        </p>
      </div>

      {/* Trip Summary */}
      <div className="glass-card rounded-xl p-4 w-full max-w-sm space-y-3">
        <h3 className="font-mono text-sm text-muted-foreground uppercase tracking-wider">
          Trip Summary
        </h3>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <p className="text-lg font-mono font-bold text-primary">
              {tripTime} min
            </p>
            <p className="text-xs text-muted-foreground">Duration</p>
          </div>
          <div>
            <p className="text-lg font-mono font-bold text-foreground">
              {lecture.distance} km
            </p>
            <p className="text-xs text-muted-foreground">Distance</p>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1">
              <span
                className={`w-2.5 h-2.5 rounded-full bg-lane-${lecture.lane}`}
              />
              <span className="text-lg font-mono font-bold text-foreground capitalize">
                {lecture.lane}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">Lane</p>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-3 w-full max-w-sm">
        <Button className="w-full haptic-press neon-glow-green text-lg py-6">
          <MapPin className="w-5 h-5 mr-2" /> Resume In-Person
        </Button>
        <Button variant="outline" className="w-full haptic-press">
          <Monitor className="w-5 h-5 mr-2" /> Continue Online
        </Button>
      </div>

      <Button variant="ghost" onClick={onNewTrip} className="haptic-press mt-4">
        <RotateCcw className="w-4 h-4 mr-2" /> New Trip
      </Button>
    </div>
  );
};

export default ArrivalScreen;
