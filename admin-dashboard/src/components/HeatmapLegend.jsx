export function HeatmapLegend() {
  const steps = [
    { color: "rgba(59,130,246,0.6)" },
    { color: "rgba(34,197,94,0.6)" },
    { color: "rgba(251,191,36,0.6)" },
    { color: "rgba(249,115,22,0.6)" },
    { color: "rgba(239,68,68,0.8)" },
  ];

  return (
    <div className="flex flex-col items-center mt-4 gap-1">
      <span className="text-xs text-[#6B7280] self-start">Attention level:</span>
      <div className="flex w-full">
        {steps.map((step, i) => (
          <div
            key={i}
            className="flex-1 h-3 rounded-sm"
            style={{ backgroundColor: step.color }}
          />
        ))}
      </div>
      <div className="flex justify-between w-full text-xs text-[#6B7280]">
        <span>Low</span>
        <span>High</span>
      </div>
    </div>
  );
}