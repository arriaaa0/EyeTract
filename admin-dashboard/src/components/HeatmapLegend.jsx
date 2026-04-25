export function HeatmapLegend() {
  const steps = [
    { color: "rgba(59,130,246,0.6)", label: "Low" },
    { color: "rgba(34,197,94,0.6)", label: "" },
    { color: "rgba(251,191,36,0.6)", label: "Medium" },
    { color: "rgba(249,115,22,0.6)", label: "" },
    { color: "rgba(239,68,68,0.8)", label: "High" },
  ];

  return (
    <div className="flex items-center gap-3 mt-4">
      <span className="text-xs text-[#6B7280]">Attention level:</span>
      <div className="flex items-center gap-1">
        {steps.map((step, i) => (
          <div
            key={i}
            className="w-8 h-3 rounded-sm"
            style={{ backgroundColor: step.color }}
          />
        ))}
      </div>
      <div className="flex justify-between text-xs text-[#6B7280] w-24">
        <span>Low</span>
        <span>High</span>
      </div>
    </div>
  );
}