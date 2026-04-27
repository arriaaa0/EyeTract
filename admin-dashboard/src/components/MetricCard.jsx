export function MetricCard({ title, value, icon: Icon }) {
  return (
    <div className="bg-white rounded-xl border border-[#E0E4E8] p-6 flex items-center gap-4 shadow-sm">
      <div className="bg-[#EAF6F4] p-3 rounded-lg">
        <Icon className="w-6 h-6 text-[#2E9E8F]" />
      </div>
      <div>
        <p className="text-sm text-[#6B7280]">{title}</p>
        <p className="text-2xl font-bold text-[#19475F]">{value}</p>
      </div>
    </div>
  );
}