import {
  BUILDINGS,
  CURRENT_LOCATION,
  type LaneColor,
  LANE_COLORS,
} from "@/data/mockData";

interface CampusMapProps {
  targetBuildingId: string;
  lane: LaneColor;
  progress?: number; // 0-100
}

const CampusMap = ({
  targetBuildingId,
  lane,
  progress = 0,
}: CampusMapProps) => {
  const target = BUILDINGS[targetBuildingId];
  const laneColor = LANE_COLORS[lane];

  // Calculate current position along the route
  const currentX =
    CURRENT_LOCATION.x + (target.x - CURRENT_LOCATION.x) * (progress / 100);
  const currentY =
    CURRENT_LOCATION.y + (target.y - CURRENT_LOCATION.y) * (progress / 100);

  return (
    <div className="w-full aspect-[4/3] glass-card rounded-xl overflow-hidden p-2">
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {/* Background grid */}
        <defs>
          <pattern
            id="grid"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 10 0 L 0 0 0 10"
              fill="none"
              stroke="hsl(var(--border))"
              strokeWidth="0.2"
              opacity="0.3"
            />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#grid)" />

        {/* Buildings */}
        {Object.values(BUILDINGS).map((b) => (
          <g key={b.id}>
            <rect
              x={b.x - 4}
              y={b.y - 3}
              width="8"
              height="6"
              rx="1"
              fill={b.id === targetBuildingId ? laneColor : "hsl(var(--muted))"}
              opacity={b.id === targetBuildingId ? 0.8 : 0.4}
              stroke={b.id === targetBuildingId ? laneColor : "none"}
              strokeWidth="0.3"
            />
            <text
              x={b.x}
              y={b.y + 0.5}
              textAnchor="middle"
              fontSize="2.5"
              fill="hsl(var(--foreground))"
              fontFamily="monospace"
              fontWeight={b.id === targetBuildingId ? "bold" : "normal"}
            >
              {b.shortName}
            </text>
          </g>
        ))}

        {/* Route line (full) */}
        <line
          x1={CURRENT_LOCATION.x}
          y1={CURRENT_LOCATION.y}
          x2={target.x}
          y2={target.y}
          stroke={laneColor}
          strokeWidth="1.2"
          strokeDasharray="3 2"
          opacity="0.3"
        />

        {/* Route line (progress) */}
        <line
          x1={CURRENT_LOCATION.x}
          y1={CURRENT_LOCATION.y}
          x2={currentX}
          y2={currentY}
          stroke={laneColor}
          strokeWidth="1.5"
          opacity="0.9"
        />

        {/* Start point */}
        <circle
          cx={CURRENT_LOCATION.x}
          cy={CURRENT_LOCATION.y}
          r="2"
          fill="hsl(var(--primary))"
          opacity="0.6"
        />
        <text
          x={CURRENT_LOCATION.x}
          y={CURRENT_LOCATION.y + 5}
          textAnchor="middle"
          fontSize="2.2"
          fill="hsl(var(--muted-foreground))"
          fontFamily="monospace"
        >
          HUB
        </text>

        {/* Current position (vehicle) */}
        {progress > 0 && progress < 100 && (
          <g>
            <circle
              cx={currentX}
              cy={currentY}
              r="2.5"
              fill={laneColor}
              opacity="0.3"
            >
              <animate
                attributeName="r"
                values="2.5;4;2.5"
                dur="1.5s"
                repeatCount="indefinite"
              />
            </circle>
            <circle cx={currentX} cy={currentY} r="1.5" fill={laneColor} />
          </g>
        )}

        {/* Target marker */}
        <circle cx={target.x} cy={target.y - 6} r="1.5" fill={laneColor}>
          <animate
            attributeName="cy"
            values={`${target.y - 7};${target.y - 5};${target.y - 7}`}
            dur="1s"
            repeatCount="indefinite"
          />
        </circle>
      </svg>
    </div>
  );
};

export default CampusMap;
