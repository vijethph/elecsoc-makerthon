import { LogOut, Accessibility } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Student, Lecture, BUILDINGS } from "@/data/mockData";

interface DashboardProps {
  student: Student;
  wheelchair: boolean;
  onSelectLecture: (lecture: Lecture) => void;
  onLogout: () => void;
}

const laneClasses: Record<string, string> = {
  red: "bg-lane-red",
  blue: "bg-lane-blue",
  green: "bg-lane-green",
  yellow: "bg-lane-yellow",
};

const laneBorderClasses: Record<string, string> = {
  red: "border-lane-red/40",
  blue: "border-lane-blue/40",
  green: "border-lane-green/40",
  yellow: "border-lane-yellow/40",
};

const StudentDashboard = ({
  student,
  wheelchair,
  onSelectLecture,
  onLogout,
}: DashboardProps) => {
  const speedMultiplier = wheelchair ? 1.5 : 1;

  return (
    <div className="flex flex-col min-h-screen p-4 md:p-6 gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl md:text-2xl font-bold font-mono text-foreground">
            Welcome,{" "}
            <span className="text-primary">{student.name.split(" ")[0]}</span>
          </h1>
          <p className="text-xs text-muted-foreground">{student.programme}</p>
        </div>
        <div className="flex items-center gap-2">
          {wheelchair && (
            <div className="flex items-center gap-1 text-primary text-xs glass-card px-2 py-1 rounded-full">
              <Accessibility className="w-3 h-3" />
              <span>WC</span>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={onLogout}
            className="haptic-press"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Lectures Label */}
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
        <span className="text-sm font-mono text-muted-foreground uppercase tracking-wider">
          Today's Schedule
        </span>
      </div>

      {/* Lecture Cards */}
      <div className="flex-1 space-y-3 overflow-auto">
        {student.lectures.map((lecture) => {
          const building = BUILDINGS[lecture.buildingId];
          const adjustedDuration = Math.ceil(
            lecture.duration * speedMultiplier,
          );
          return (
            <button
              key={lecture.id}
              onClick={() => onSelectLecture(lecture)}
              className={`w-full text-left glass-card rounded-xl p-4 border ${laneBorderClasses[lecture.lane]} haptic-press hover:scale-[1.02] transition-all`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${laneClasses[lecture.lane]}`}
                    />
                    <span className="font-mono text-xs text-muted-foreground">
                      {lecture.courseCode}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      · {lecture.time}
                    </span>
                  </div>
                  <h3 className="font-semibold text-foreground">
                    {lecture.courseName}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {building.name} · Room {lecture.room}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-mono font-bold text-primary">
                    {adjustedDuration} min
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {lecture.distance} km
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default StudentDashboard;
