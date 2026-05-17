import { useState, useCallback } from "react";
import ScanScreen from "@/components/ScanScreen";
import StudentDashboard from "@/components/StudentDashboard";
import TravelMode from "@/components/TravelMode";
import ArrivalScreen from "@/components/ArrivalScreen";
import ThemeToggle from "@/components/ThemeToggle";
import { getStudent, type Student, type Lecture } from "@/data/mockData";

type Screen = "scan" | "dashboard" | "travel" | "arrival";

const Index = () => {
  const [screen, setScreen] = useState<Screen>("scan");
  const [student, setStudent] = useState<Student | null>(null);
  const [wheelchair, setWheelchair] = useState(false);
  const [selectedLecture, setSelectedLecture] = useState<Lecture | null>(null);

  const handleLogin = useCallback((studentId: string, wc: boolean) => {
    const s = getStudent(studentId);
    if (s) {
      setStudent(s);
      setWheelchair(wc);
      setScreen("dashboard");
    }
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem("ucd_student_id");
    localStorage.removeItem("ucd_wheelchair");
    setStudent(null);
    setSelectedLecture(null);
    setScreen("scan");
  }, []);

  const handleSelectLecture = useCallback((lecture: Lecture) => {
    setSelectedLecture(lecture);
    setScreen("travel");
  }, []);

  const handleArrive = useCallback(() => {
    setScreen("arrival");
  }, []);

  const handleNewTrip = useCallback(() => {
    setSelectedLecture(null);
    setScreen("dashboard");
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <ThemeToggle />
      {screen === "scan" && <ScanScreen onLogin={handleLogin} />}
      {screen === "dashboard" && student && (
        <StudentDashboard
          student={student}
          wheelchair={wheelchair}
          onSelectLecture={handleSelectLecture}
          onLogout={handleLogout}
        />
      )}
      {screen === "travel" && selectedLecture && (
        <TravelMode
          lecture={selectedLecture}
          wheelchair={wheelchair}
          onArrive={handleArrive}
          onBack={handleNewTrip}
        />
      )}
      {screen === "arrival" && selectedLecture && (
        <ArrivalScreen
          lecture={selectedLecture}
          wheelchair={wheelchair}
          onNewTrip={handleNewTrip}
        />
      )}
    </div>
  );
};

export default Index;
