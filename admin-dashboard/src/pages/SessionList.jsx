import { useState, useEffect } from "react";
import { Search, Filter, Users, BarChart3, Image, Archive, ArchiveRestore } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { collection, query, orderBy, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { MetricCard } from "../components/MetricCard";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/Button";
import { useAuth } from "../hooks/useAuth";

export default function SessionList() {
  const navigate = useNavigate();
  const { userRole } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterAd, setFilterAd] = useState("All");
  const [filterGroup, setFilterGroup] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [archiveConfirm, setArchiveConfirm] = useState(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const sessionsPerPage = 10;

  // Restore filters from sessionStorage
  useEffect(() => {
    const saved = sessionStorage.getItem("sessionListState");
    if (saved) {
      const { search, ad, group, dateFrom, dateTo } = JSON.parse(saved);
      setSearchQuery(search || "");
      setFilterAd(ad || "All");
      setFilterGroup(group || "All");
      setDateFrom(dateFrom || "");
      setDateTo(dateTo || "");
    }
  }, []);

  // Save filters to sessionStorage
  useEffect(() => {
    sessionStorage.setItem(
      "sessionListState",
      JSON.stringify({ search: searchQuery, ad: filterAd, group: filterGroup, dateFrom, dateTo })
    );
  }, [searchQuery, filterAd, filterGroup, dateFrom, dateTo]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterAd, filterGroup, dateFrom, dateTo, showArchived]);

  // Real-time Firestore listener
  useEffect(() => {
    const q = query(collection(db, "sessions"), orderBy("dateConducted", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const getGroupFromCode = (code) => {
          if (!code) return "Unknown";
          const prefix = code.toUpperCase();
          if (prefix.startsWith("IT")) return "IT Students";
          if (prefix.startsWith("MKT")) return "Marketing Students";
          if (prefix.startsWith("ADT")) return "Marketing Professionals";
          return code.split("-")[0] || "Unknown";
        };

      const data = snapshot.docs.map((doc) => {
        const d = doc.data();
        const resolvedGroup =
          d.participantGroup && d.participantGroup !== "Unknown"
            ? d.participantGroup
            : getGroupFromCode(d.participantCode);
        return {
          id: doc.id,
          ...d,
          date: d.dateConducted,
          advertisement: d.adMaterialId,
          group: resolvedGroup,
          participantGroup: resolvedGroup,
        };
      });
        setSessions(data);
        setLoading(false);
      },
      (err) => {
        console.error("Failed to fetch sessions:", err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const advertisements = ["All", ...new Set(sessions.map((s) => s.adMaterialId).filter(Boolean))];
  const groups = ["All", ...new Set(sessions.map((s) => s.participantGroup).filter(Boolean))];

  // Filter sessions — hide archived by default
  const filteredSessions = sessions.filter((session) => {
    const isArchived = session.archivedStatus === "Archived";
    if (!showArchived && isArchived) return false;
    if (showArchived && !isArchived) return false;

    const matchesSearch =
      session.participantCode?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      session.adMaterialId?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesAd = filterAd === "All" || session.adMaterialId === filterAd;
    const matchesGroup = filterGroup === "All" || session.participantGroup === filterGroup;
    const matchesDateFrom = !dateFrom || session.dateConducted >= dateFrom;
    const matchesDateTo = !dateTo || session.dateConducted <= dateTo;
    return matchesSearch && matchesAd && matchesGroup && matchesDateFrom && matchesDateTo;
  });

  // Pagination
  const totalPages = Math.ceil(filteredSessions.length / sessionsPerPage);
  const paginatedSessions = filteredSessions.slice(
    (currentPage - 1) * sessionsPerPage,
    currentPage * sessionsPerPage
  );

  const activeSessions = sessions.filter((s) => s.archivedStatus !== "Archived");
  const archivedCount = sessions.filter((s) => s.archivedStatus === "Archived").length;

  const dashboardStats = {
    sessionsRecorded: activeSessions.length,
    participantsTested: new Set(activeSessions.map((s) => s.participantCode)).size,
    adsAnalyzed: new Set(activeSessions.map((s) => s.adMaterialId)).size,
  };

  // Archive / unarchive session
  const handleArchive = async (session) => {
    setArchiveLoading(true);
    try {
      const newStatus = session.archivedStatus === "Archived" ? "Active" : "Archived";
      await updateDoc(doc(db, "sessions", session.id), {
        archivedStatus: newStatus,
      });
      setSuccessMessage(
        newStatus === "Archived"
          ? `Session ${session.participantCode} archived successfully.`
          : `Session ${session.participantCode} restored successfully.`
      );
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (err) {
      console.error("Failed to archive session:", err);
    } finally {
      setArchiveLoading(false);
      setArchiveConfirm(null);
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#2A2B30] mb-1">Sessions Dashboard</h1>
        <p className="text-[#6B7280]">Overview of all completed eye-tracking sessions</p>
      </div>

      {/* Success message */}
      {successMessage && (
        <div className="mb-4 px-4 py-3 bg-green-50 border border-green-200 text-green-800 rounded-lg text-sm">
          {successMessage}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
        <MetricCard title="Sessions Recorded" value={dashboardStats.sessionsRecorded} icon={BarChart3} />
        <MetricCard title="Participants Tested" value={dashboardStats.participantsTested} icon={Users} />
        <MetricCard title="Ads Analyzed" value={dashboardStats.adsAnalyzed} icon={Image} />
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8]">
        <div className="p-6 border-b border-[#E0E4E8]">

          {/* Header row */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-[#2A2B30]">
              {showArchived ? "Archived Sessions" : "All Sessions"}
            </h2>
            {["Super Admin", "IT Admin"].includes(userRole) && (
              <button
                onClick={() => setShowArchived(!showArchived)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                  showArchived
                    ? "bg-orange-50 border-orange-200 text-orange-700 hover:bg-orange-100"
                    : "bg-[#F4F6F8] border-[#E0E4E8] text-[#6B7280] hover:bg-[#E0E4E8]"
                }`}
              >
                {showArchived ? (
                  <><ArchiveRestore className="w-4 h-4" />Hide Archived ({archivedCount})</>
                ) : (
                  <><Archive className="w-4 h-4" />Show Archived {archivedCount > 0 && `(${archivedCount})`}</>
                )}
              </button>
            )}
          </div>

          {/* Search and filter */}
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

          {showFilters && (
            <div className="flex gap-4 mt-4 flex-wrap">
              <div className="flex-1 min-w-[150px]">
                <label className="block text-xs font-medium text-[#6B7280] mb-1">Advertisement</label>
                <select
                  value={filterAd}
                  onChange={(e) => setFilterAd(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
                >
                  {advertisements.map((ad) => <option key={ad} value={ad}>{ad}</option>)}
                </select>
              </div>
              <div className="flex-1 min-w-[150px]">
                <label className="block text-xs font-medium text-[#6B7280] mb-1">Participant Group</label>
                <select
                  value={filterGroup}
                  onChange={(e) => setFilterGroup(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
                >
                  {groups.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="flex-1 min-w-[150px]">
                <label className="block text-xs font-medium text-[#6B7280] mb-1">Date From</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
                />
              </div>
              <div className="flex-1 min-w-[150px]">
                <label className="block text-xs font-medium text-[#6B7280] mb-1">Date To</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
                />
              </div>
              <div className="flex items-end">
                <Button variant="outline" onClick={() => {
                  setFilterAd("All");
                  setFilterGroup("All");
                  setSearchQuery("");
                  setDateFrom("");
                  setDateTo("");
                }}>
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
                {["Participant Code", "Date", "Advertisement", "Group", "Status", "Action"].map((h) => (
                  <th key={h} className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">{h}</th>
                ))}
                {["Super Admin", "IT Admin"].includes(userRole) && (
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Archive</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E0E4E8]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10">
                    <div className="w-6 h-6 border-4 border-[#2E9E8F] border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p className="text-sm text-[#6B7280]">Loading sessions...</p>
                  </td>
                </tr>
              ) : filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-[#6B7280] text-sm">
                    {sessions.length === 0
                      ? "No sessions yet. Sessions will appear here once the mobile app syncs data."
                      : showArchived
                      ? "No archived sessions found."
                      : "No sessions match your search or filters."}
                  </td>
                </tr>
              ) : (
                paginatedSessions.map((session) => (
                  <tr
                    key={session.id}
                    className={`hover:bg-[#F4F6F8]/50 transition-colors cursor-pointer ${
                      session.archivedStatus === "Archived" ? "opacity-60 bg-orange-50/30" : ""
                    }`}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="font-mono text-sm text-[#2A2B30]">{session.participantCode}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-[#2A2B30]">
                      {session.dateConducted}
                    </td>
                    <td className="px-6 py-4 text-sm text-[#2A2B30]">{session.adMaterialId}</td>
                    <td className="px-6 py-4 text-sm text-[#2A2B30]">{session.participantGroup || "N/A"}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {session.archivedStatus === "Archived" ? (
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-orange-100 text-orange-600">
                          Archived
                        </span>
                      ) : (
                        <StatusBadge status="Completed" />
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Button
                        variant="outline"
                        className="text-sm"
                        onClick={() => navigate(`/sessions/${session.id}`)}
                      >
                        View
                      </Button>
                    </td>
                    {["Super Admin", "IT Admin"].includes(userRole) && (
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() => setArchiveConfirm(session)}
                          className={`flex items-center gap-1.5 text-sm font-medium transition-colors ${
                            session.archivedStatus === "Archived"
                              ? "text-green-600 hover:text-green-800"
                              : "text-orange-500 hover:text-orange-700"
                          }`}
                        >
                          {session.archivedStatus === "Archived" ? (
                            <><ArchiveRestore className="w-4 h-4" />Restore</>
                          ) : (
                            <><Archive className="w-4 h-4" />Archive</>
                          )}
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer — count + pagination */}
        <div className="px-6 py-4 border-t border-[#E0E4E8] flex items-center justify-between flex-wrap gap-3">
          <p className="text-sm text-[#6B7280]">
            Showing{" "}
            {filteredSessions.length === 0
              ? 0
              : (currentPage - 1) * sessionsPerPage + 1}
            –{Math.min(currentPage * sessionsPerPage, filteredSessions.length)} of{" "}
            {filteredSessions.length}{" "}
            {showArchived ? "archived" : "active"} sessions
          </p>

          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-[#E0E4E8] text-sm text-[#6B7280] hover:bg-[#F4F6F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                if (
                  page === 1 ||
                  page === totalPages ||
                  page === currentPage ||
                  page === currentPage - 1 ||
                  page === currentPage + 1
                ) {
                  return (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        page === currentPage
                          ? "text-white"
                          : "border border-[#E0E4E8] text-[#6B7280] hover:bg-[#F4F6F8]"
                      }`}
                      style={page === currentPage ? { backgroundColor: "#2E9E8F" } : {}}
                    >
                      {page}
                    </button>
                  );
                }
                if (page === currentPage - 2 || page === currentPage + 2) {
                  return (
                    <span key={page} className="px-1 text-[#6B7280] text-sm">...</span>
                  );
                }
                return null;
              })}

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-[#E0E4E8] text-sm text-[#6B7280] hover:bg-[#F4F6F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Archive confirmation modal */}
      {archiveConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm mx-4">
            <div className="text-3xl mb-3 text-center">
              {archiveConfirm.archivedStatus === "Archived" ? "📂" : "🗃️"}
            </div>
            <h2 className="text-lg font-semibold text-[#2A2B30] mb-2 text-center">
              {archiveConfirm.archivedStatus === "Archived"
                ? "Restore Session?"
                : "Archive Session?"}
            </h2>
            <p className="text-sm text-[#6B7280] mb-2 text-center">
              <span className="font-mono font-medium text-[#2A2B30]">{archiveConfirm.participantCode}</span>
              {" "}— {archiveConfirm.adMaterialId}
            </p>
            <p className="text-xs text-[#6B7280] text-center mb-6">
              {archiveConfirm.archivedStatus === "Archived"
                ? "This session will be restored to the active Sessions Dashboard."
                : "This session will be hidden from the Sessions Dashboard. All data is preserved in Firestore and can be restored at any time."}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => handleArchive(archiveConfirm)}
                disabled={archiveLoading}
                className={`flex-1 py-2 rounded-lg text-sm font-medium text-white transition-colors disabled:opacity-50 ${
                  archiveConfirm.archivedStatus === "Archived"
                    ? "bg-green-500 hover:bg-green-600"
                    : "bg-orange-500 hover:bg-orange-600"
                }`}
              >
                {archiveLoading
                  ? "Processing..."
                  : archiveConfirm.archivedStatus === "Archived"
                  ? "Restore"
                  : "Archive"}
              </button>
              <button
                onClick={() => setArchiveConfirm(null)}
                className="flex-1 py-2 border border-[#E0E4E8] text-[#2A2B30] rounded-lg text-sm font-medium hover:bg-[#F4F6F8] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}