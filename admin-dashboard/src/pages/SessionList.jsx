import { useState } from "react";
import { Search, Filter, Users, BarChart3, Image } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { MetricCard } from "../components/MetricCard";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/Button";
import { mockSessions, dashboardStats } from "../data/mockData";

export default function SessionList() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterAd, setFilterAd] = useState("All");
  const [filterGroup, setFilterGroup] = useState("All");
  const [showFilters, setShowFilters] = useState(false);

  const advertisements = ["All", ...new Set(mockSessions.map((s) => s.advertisement))];
  const groups = ["All", ...new Set(mockSessions.map((s) => s.group))];

  const filteredSessions = mockSessions.filter((session) => {
    const matchesSearch =
      session.participantCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      session.advertisement.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesAd = filterAd === "All" || session.advertisement === filterAd;
    const matchesGroup = filterGroup === "All" || session.group === filterGroup;
    return matchesSearch && matchesAd && matchesGroup;
  });

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#2A2B30] mb-1">Sessions Dashboard</h1>
        <p className="text-[#6B7280]">Overview of all completed eye-tracking sessions</p>
      </div>

      <div className="grid grid-cols-3 gap-6 mb-8">
        <MetricCard title="Sessions Recorded" value={dashboardStats.sessionsRecorded} icon={BarChart3} />
        <MetricCard title="Participants Tested" value={dashboardStats.participantsTested} icon={Users} />
        <MetricCard title="Ads Analyzed" value={dashboardStats.adsAnalyzed} icon={Image} />
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8]">
        <div className="p-6 border-b border-[#E0E4E8]">
          <h2 className="text-lg font-semibold text-[#2A2B30] mb-4">All Sessions</h2>
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#6B7280]" />
              <input
                type="text"
                placeholder="Search by participant code or advertisement..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] focus:border-transparent bg-[#F4F6F8] text-sm"
              />
            </div>
            <Button variant="outline" onClick={() => setShowFilters(!showFilters)}>
              <Filter className="w-4 h-4 mr-2" />
              {showFilters ? "Hide Filters" : "Filter"}
            </Button>
          </div>

          {/* Filter dropdowns */}
          {showFilters && (
            <div className="flex gap-4 mt-4">
              <div className="flex-1">
                <label className="block text-xs font-medium text-[#6B7280] mb-1">Advertisement</label>
                <select
                  value={filterAd}
                  onChange={(e) => setFilterAd(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
                >
                  {advertisements.map((ad) => (
                    <option key={ad} value={ad}>{ad}</option>
                  ))}
                </select>
              </div>
              <div className="flex-1">
                <label className="block text-xs font-medium text-[#6B7280] mb-1">Participant Group</label>
                <select
                  value={filterGroup}
                  onChange={(e) => setFilterGroup(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
                >
                  {groups.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <Button variant="outline" onClick={() => { setFilterAd("All"); setFilterGroup("All"); setSearchQuery(""); }}>
                  Clear Filters
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#F4F6F8] border-b border-[#E0E4E8]">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Participant Code</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Advertisement</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Group</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E0E4E8]">
              {filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-gray-400 text-sm">
                    No sessions match your search or filters.
                  </td>
                </tr>
              ) : (
                filteredSessions.map((session) => (
                  <tr key={session.id} className="hover:bg-[#F4F6F8]/50 transition-colors cursor-pointer">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="font-mono text-sm text-[#2A2B30]">{session.participantCode}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-[#2A2B30]">{session.date}</td>
                    <td className="px-6 py-4 text-sm text-[#2A2B30]">{session.advertisement}</td>
                    <td className="px-6 py-4 text-sm text-[#2A2B30]">{session.group}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusBadge status={session.status} />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Button variant="outline" className="text-sm" onClick={() => navigate(`/sessions/${session.id}`)}>
                        View
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-4 border-t border-[#E0E4E8] flex items-center justify-between">
          <p className="text-sm text-[#6B7280]">
            Showing {filteredSessions.length} of {mockSessions.length} sessions
          </p>
          <p className="text-xs text-[#6B7280] italic">
            Pagination available when sessions exceed 10 records.
          </p>
        </div>
      </div>
    </div>
  );
}