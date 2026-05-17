import { useState, useEffect } from "react";
import { Wifi, Accessibility, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { isValidStudentId, getStudent } from "@/data/mockData";

interface ScanScreenProps {
  onLogin: (studentId: string, wheelchair: boolean) => void;
}

const ScanScreen = ({ onLogin }: ScanScreenProps) => {
  const [studentId, setStudentId] = useState("");
  const [error, setError] = useState(false);
  const [wheelchair, setWheelchair] = useState(false);
  const [scanning, setScanning] = useState(false);

  const handleScan = () => {
    setScanning(true);
    setTimeout(() => {
      setScanning(false);
      // Simulate NFC scan with first student
      handleSubmit("12345678");
    }, 1500);
  };

  const handleSubmit = (id?: string) => {
    const targetId = id || studentId;
    if (!isValidStudentId(targetId)) {
      setError(true);
      setTimeout(() => setError(false), 600);
      return;
    }
    const student = getStudent(targetId);
    if (!student) {
      setError(true);
      setTimeout(() => setError(false), 600);
      return;
    }
    localStorage.setItem("ucd_student_id", targetId);
    localStorage.setItem("ucd_wheelchair", String(wheelchair));
    onLogin(targetId, wheelchair);
  };

  useEffect(() => {
    const savedId = localStorage.getItem("ucd_student_id");
    if (savedId && getStudent(savedId)) {
      const wc = localStorage.getItem("ucd_wheelchair") === "true";
      onLogin(savedId, wc);
    }
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 gap-8">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl md:text-4xl font-bold font-mono tracking-tight text-foreground">
          UCD <span className="text-primary">Future</span> Transport
        </h1>
        <p className="text-muted-foreground text-sm">
          Autonomous Campus Navigation System
        </p>
      </div>

      {/* NFC Scan Zone */}
      <button
        onClick={handleScan}
        disabled={scanning}
        className={`relative w-40 h-40 rounded-full glass-card flex items-center justify-center cursor-pointer haptic-press transition-all ${
          scanning ? "animate-pulse-neon" : "neon-glow-blue hover:scale-105"
        }`}
      >
        <Wifi className="w-16 h-16 text-primary" />
        <div className="absolute -bottom-8 text-sm text-muted-foreground">
          {scanning ? "Scanning..." : "Tap to Scan"}
        </div>
      </button>

      {/* Divider */}
      <div className="flex items-center gap-3 w-full max-w-xs">
        <div className="flex-1 h-px bg-border" />
        <span className="text-xs text-muted-foreground uppercase tracking-wider">
          or enter ID
        </span>
        <div className="flex-1 h-px bg-border" />
      </div>

      {/* Manual Input */}
      <div
        className={`w-full max-w-xs space-y-3 ${error ? "animate-shake" : ""}`}
      >
        <Input
          type="text"
          maxLength={8}
          placeholder="8-digit Student ID"
          value={studentId}
          onChange={(e) => {
            setStudentId(e.target.value.replace(/\D/g, ""));
            setError(false);
          }}
          className="text-center text-lg font-mono tracking-widest bg-muted/50 border-border/50 focus:border-primary"
        />
        {error && (
          <p className="text-destructive text-xs text-center">
            Invalid Student ID. Please try again.
          </p>
        )}
        <Button
          onClick={() => handleSubmit()}
          className="w-full haptic-press neon-glow-blue"
          disabled={studentId.length !== 8}
        >
          Login <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      {/* Wheelchair Toggle */}
      <div className="flex items-center gap-3 glass-card rounded-lg px-4 py-3">
        <Accessibility className="w-5 h-5 text-primary" />
        <span className="text-sm text-foreground">Wheelchair Attachment</span>
        <Switch checked={wheelchair} onCheckedChange={setWheelchair} />
      </div>

      {/* Demo hint */}
      <p className="text-xs text-muted-foreground/60 text-center max-w-xs">
        Demo IDs: 12345678, 23456789, 34567890, 45678901, 56789012
      </p>
    </div>
  );
};

export default ScanScreen;
