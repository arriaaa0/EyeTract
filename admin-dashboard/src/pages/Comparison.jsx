import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "../firebase";
import { ref, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";
import { ArrowLeft } from "lucide-react";
import { Button } from "../components/Button";
import { Alert } from "../components/Alert";
import { HeatmapLegend } from "../components/HeatmapLegend";

export default function Comparison() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [viewMode, setViewMode] = useState("side-by-side");
  const [filterAd, setFilterAd] = useState("All");
  const [filterGroup, setFilterGroup] = useState("All");
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const q = query(collection(db, "sessions"), orderBy("dateConducted", "desc"));
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

        // Resolve heatmap download URLs from Storage paths
        const dataWithUrls = await Promise.all(
          data.map(async (session) => {
            if (session.heatmapPath) {
              try {
                const url = await getDownloadURL(ref(storage, session.heatmapPath));
                return { ...session, heatmapUrl: url };
              } catch {
                return session;
              }
            }
            return session;
          })
        );

        setSessions(dataWithUrls);
        if (dataWithUrls.length >= 2) {
          setSelectedIds([dataWithUrls[0].id, dataWithUrls[1].id]);
        } else if (dataWithUrls.length === 1) {
          setSelectedIds([dataWithUrls[0].id]);
        }
      } catch (err) {
        console.error("Failed to fetch sessions:", err);
        setError("Failed to load sessions. Please refresh and try again.");
      } finally {
        setFetchLoading(false);
      }
    };
    fetchSessions();
  }, []);

  const advertisements = ["All", ...new Set(sessions.map((s) => s.adMaterialId).filter(Boolean))];
  const groups = ["All", ...new Set(sessions.map((s) => s.participantGroup).filter(Boolean))];

  const availableSessions = sessions.filter((s) => {
    const matchAd = filterAd === "All" || s.adMaterialId === filterAd;
    const matchGroup = filterGroup === "All" || s.participantGroup === filterGroup;
    return matchAd && matchGroup;
  });

  const selectedSessions = availableSessions.filter((s) => selectedIds.includes(s.id));
  const adSet = new Set(selectedSessions.map((s) => s.adMaterialId));
  const hasMixedAds = adSet.size > 1;

  const aggregatedMetrics = selectedSessions.length > 0 ? (() => {
    const allZones = new Set();
    selectedSessions.forEach((s) => {
      for (let i = 1; i <= 4; i++) {
        if (s[`aoiZone${i}Label`]) allZones.add(s[`aoiZone${i}Label`]);
      }
    });

    return Array.from(allZones).map((zone) => {
      const percents = selectedSessions.map((s) => {
        for (let i = 1; i <= 4; i++) {
          if (s[`aoiZone${i}Label`] === zone) return s[`aoiZone${i}Percent`] || 0;
        }
        return 0;
      });
      const avgAttention = Math.round(percents.reduce((a, b) => a + b, 0) / selectedSessions.length);
      return {
        zone,
        avgAttention,
        avgDwell: "N/A",
        sessionsIncluded: selectedSessions.length,
      };
    });
  })() : [];

  const topZone =
    aggregatedMetrics.length > 0
      ? aggregatedMetrics.reduce(
          (max, m) => (m.avgAttention > max.avgAttention ? m : max),
          aggregatedMetrics[0]
        )
      : null;

  const handleSelect = (e) => {
    setSelectedIds(Array.from(e.target.selectedOptions, (o) => o.value));
  };

  if (fetchLoading) {
    return (
      <div className="p-8 text-center text-[#6B7280] text-sm">
        Loading sessions...
      </div>
    );
  }

  return (
    <div className="p-6">
      <Button variant="outline" className="mb-4" onClick={() => navigate("/sessions")}>
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Sessions
      </Button>

      {error && <Alert type="error">{error}</Alert>}

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#2A2B30] mb-1">
          Multi-Session Comparison
        </h1>
        <p className="text-[#6B7280]">
          Compare visual attention patterns across multiple participants
        </p>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6 mb-6">
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-[#2A2B30] mb-2">
              Select Sessions
            </label>
            <select
              multiple
              value={selectedIds}
              onChange={handleSelect}
              className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
              size={5}
            >
              {availableSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.participantCode} — {s.dateConducted}
                </option>
              ))}
            </select>
            <p className="text-xs text-[#6B7280] mt-1">Hold Ctrl to select multiple</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#2A2B30] mb-2">
              Filter by Advertisement
            </label>
            <select
              value={filterAd}
              onChange={(e) => { setFilterAd(e.target.value); setSelectedIds([]); }}
              className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
            >
              {advertisements.map((ad) => (
                <option key={ad} value={ad}>{ad}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#2A2B30] mb-2">
              Filter by Group
            </label>
            <select
              value={filterGroup}
              onChange={(e) => { setFilterGroup(e.target.value); setSelectedIds([]); }}
              className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
            >
              {groups.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>
        {hasMixedAds && (
          <Alert type="warning">
            Mixed advertisement materials selected. Comparison is only valid for the same ad material.
          </Alert>
        )}
        {sessions.length === 0 && (
          <Alert type="info">
            No sessions available yet. Sessions will appear here once the mobile app syncs data to Firebase.
          </Alert>
        )}
      </div>

      {/* Heatmap view */}
      <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6 mb-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-[#2A2B30]">Combined Attention Map</h2>
          <div className="flex gap-2">
            {["side-by-side", "overlay"].map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${
                  viewMode === mode
                    ? "bg-[#2E9E8F] text-white"
                    : "bg-[#F4F6F8] text-[#6B7280] hover:bg-[#E0E4E8]"
                }`}
              >
                {mode === "side-by-side" ? "Side by Side" : "Overlay"}
              </button>
            ))}
          </div>
        </div>

        {selectedSessions.length === 0 ? (
          <div className="text-center py-12 text-[#6B7280] text-sm">
            Select at least one session from the list above to view the attention map.
          </div>
        ) : viewMode === "side-by-side" ? (
          <div className="grid grid-cols-2 gap-6">
            {selectedSessions.slice(0, 2).map((session) => (
              <div key={session.id}>
                <div className="relative aspect-video bg-[#F4F6F8] rounded-lg overflow-hidden border border-[#E0E4E8] mb-2">
                  {session.heatmapUrl ? (
                    <img
                      src={session.heatmapUrl}
                      alt="Heatmap"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div
                      className="absolute inset-0 flex items-end justify-center pb-3"
                      style={{
                        background:
                          "radial-gradient(ellipse at center, rgba(239,68,68,0.7) 0%, rgba(251,191,36,0.5) 25%, rgba(34,197,94,0.3) 50%, rgba(59,130,246,0.2) 75%, transparent 100%)",
                      }}
                    >
                      <p className="text-xs text-white bg-black/30 px-3 py-1 rounded-full">
                        Heatmap not yet available
                      </p>
                    </div>
                  )}
                </div>
                <p className="text-center text-sm text-[#6B7280]">
                  <span className="font-mono">{session.participantCode}</span> •{" "}
                  {session.dateConducted}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="max-w-2xl mx-auto">
            <div className="relative aspect-video bg-[#F4F6F8] rounded-lg overflow-hidden border border-[#E0E4E8] mb-2">
              {selectedSessions[0]?.heatmapUrl ? (
                <img
                  src={selectedSessions[0].heatmapUrl}
                  alt="Heatmap overlay"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(ellipse at center, rgba(239,68,68,0.8) 0%, rgba(251,191,36,0.6) 25%, rgba(34,197,94,0.4) 50%, rgba(59,130,246,0.3) 75%, transparent 100%)",
                  }}
                />
              )}
            </div>
            <p className="text-center text-sm text-[#6B7280]">
              Combined overlay of {selectedSessions.length} sessions
            </p>
          </div>
        )}

        <div className="max-w-2xl mx-auto mt-4">
          <HeatmapLegend />
        </div>
      </div>

      {/* Aggregated Summary */}
      <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6 mb-6">
        <h2 className="text-lg font-semibold text-[#2A2B30] mb-4">
          Aggregated Attention Summary
        </h2>
        {topZone && selectedSessions.length > 0 && (
          <div
            className="mb-6 p-4 rounded-lg"
            style={{ backgroundColor: "rgba(46,158,143,0.05)" }}
          >
            <p className="text-sm text-[#2A2B30]">
              <strong>Key Insight:</strong> Across {selectedSessions.length} sessions, the{" "}
              {topZone.zone.toLowerCase()} captured the highest average attention at{" "}
              {topZone.avgAttention}%.
            </p>
          </div>
        )}
        {aggregatedMetrics.length === 0 ? (
          <p className="text-sm text-[#6B7280] text-center py-4">
            Select sessions above to view aggregated metrics.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#F4F6F8] border-b border-[#E0E4E8]">
                <tr>
                  {["Zone", "Avg. Attention %", "Avg. Dwell Time (sec)", "Sessions Included"].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-xs font-medium text-[#6B7280] uppercase"
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E4E8]">
                {aggregatedMetrics.map((metric, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3 text-sm text-[#2A2B30]">{metric.zone}</td>
                    <td className="px-4 py-3 text-sm font-medium text-[#2A2B30]">
                      {metric.avgAttention}%
                    </td>
                    <td className="px-4 py-3 text-sm font-mono text-[#2A2B30]">
                      {metric.avgDwell}s
                    </td>
                    <td className="px-4 py-3 text-sm text-[#6B7280]">
                      {metric.sessionsIncluded}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <Button
          className="flex-1"
          onClick={() => {
            if (selectedSessions.length === 0) return;
            navigate("/export");
          }}
          disabled={selectedSessions.length === 0}
        >
          Generate Aggregated Report
        </Button>
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => navigate("/export")}
        >
          Export
        </Button>
      </div>
    </div>
  );
}