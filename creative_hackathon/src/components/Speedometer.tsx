interface SpeedometerProps {
  speed: number; // 0-25 km/h
  maxSpeed?: number;
}

const Speedometer = ({ speed, maxSpeed = 25 }: SpeedometerProps) => {
  const percentage = Math.min(speed / maxSpeed, 1);
  const angle = -135 + percentage * 270; // -135 to 135 degrees

  return (
    <div className="relative w-32 h-32 mx-auto">
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {/* Background arc */}
        <circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth="6"
          strokeDasharray="188.5 251.3"
          strokeDashoffset="-31.4"
          strokeLinecap="round"
        />

        {/* Speed arc */}
        <circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="6"
          strokeDasharray={`${percentage * 188.5} 251.3`}
          strokeDashoffset="-31.4"
          strokeLinecap="round"
          className="transition-all duration-300"
          style={{
            filter: "drop-shadow(0 0 6px hsl(var(--primary) / 0.5))",
          }}
        />

        {/* Needle */}
        <line
          x1="50"
          y1="50"
          x2="50"
          y2="18"
          stroke="hsl(var(--foreground))"
          strokeWidth="1.5"
          strokeLinecap="round"
          transform={`rotate(${angle}, 50, 50)`}
          className="transition-all duration-300"
        />

        {/* Center dot */}
        <circle cx="50" cy="50" r="3" fill="hsl(var(--primary))" />

        {/* Speed text */}
        <text
          x="50"
          y="72"
          textAnchor="middle"
          fontSize="14"
          fontFamily="monospace"
          fontWeight="bold"
          fill="hsl(var(--foreground))"
        >
          {Math.round(speed)}
        </text>
        <text
          x="50"
          y="82"
          textAnchor="middle"
          fontSize="5"
          fill="hsl(var(--muted-foreground))"
          fontFamily="monospace"
        >
          km/h
        </text>
      </svg>
    </div>
  );
};

export default Speedometer;
