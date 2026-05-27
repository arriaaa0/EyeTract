import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "../firebase";
import { ref, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Button } from "../components/Button";
import { Alert } from "../components/Alert";
import { HeatmapLegend } from "../components/HeatmapLegend";

  const getGroupFromCode = (code) => {
  if (!code) return "Unknown";

  const prefix = code.toUpperCase();

  if (prefix.startsWith("IT")) return "IT Students";
  if (prefix.startsWith("MKT")) return "Marketing Students";
  if (prefix.startsWith("ADT")) return "Marketing Professionals";

  return code.split("-")[0] || "Unknown";
};

const resolveParticipantGroup = (session) => {
  return session.participantGroup && session.participantGroup !== "Unknown"
    ? session.participantGroup
    : getGroupFromCode(session.participantCode);
};

export default function Comparison() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [viewMode, setViewMode] = useState("side-by-side");
  const [filterAd, setFilterAd] = useState("All");
  const [filterGroup, setFilterGroup] = useState("All");
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState("");
  const [overlayOpacity, setOverlayOpacity] = useState(60); // opacity slider
  const [selectionWarning, setSelectionWarning] = useState(""); 
    
// Aggregated AI Insights state
  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState("");

  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const q = query(collection(db, "sessions"), orderBy("dateConducted", "desc"));
        const snapshot = await getDocs(q);

        const data = snapshot.docs.map((doc) => {
          const d = doc.data();
          const resolvedGroup = resolveParticipantGroup(d);

          return {
            id: doc.id,
            ...d,
            participantGroup: resolvedGroup,
          };
        });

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
  const groups = [
    "All",
    ...new Set(
      sessions
        .map((s) => resolveParticipantGroup(s))
        .filter(Boolean)
    ),
  ];

  const availableSessions = sessions.filter((s) => {
    const matchAd = filterAd === "All" || s.adMaterialId === filterAd;
    const matchGroup =
      filterGroup === "All" ||
      resolveParticipantGroup(s) === filterGroup;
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

  const MAX_SESSIONS = 4;

    const handleSelect = (e) => {
      const values = Array.from(e.target.selectedOptions, (o) => o.value);
      if (values.length > MAX_SESSIONS) {
        setSelectionWarning(`You can only select up to ${MAX_SESSIONS} sessions at a time.`);
        return;
      }
      setSelectionWarning("");
      setSelectedIds(values);
    };

  // Reset insights when selection changes
  useEffect(() => {
    setInsights(null);
    setInsightsError("");
  }, [selectedIds]);

  const generateInsights = async () => {
    if (selectedSessions.length === 0) return;
    setInsightsLoading(true);
    setInsightsError("");
    setInsights(null);

    const participantGroups = [
      ...new Set(
        selectedSessions
          .map((s) => resolveParticipantGroup(s))
          .filter(Boolean)
      ),
    ].join(", ");
    const adMaterialId = [...adSet][0] || "Unknown";

    try {
      const response = await fetch(
        "https://us-central1-eyetract.cloudfunctions.net/generateInsights",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            adMaterialId,
            participantGroup: participantGroups,
            durationSeconds:
              selectedSessions.reduce(
                (sum, s) => sum + Number(s.durationSeconds || 0),
                0
              ),

            totalGazePoints:
              selectedSessions.reduce(
                (sum, s) => sum + Number(s.totalGazePoints || 0),
                0
              ),

            topZone: topZone?.zone || "N/A",

            aoiMetrics: aggregatedMetrics,
          }),
        }
      );

      const data = await response.json();
      if (data.error) {
        setInsightsError(data.error);
      } else {
        setInsights(data);
      }
    } catch (err) {
      console.error("Aggregated AI insights error:", err);
      setInsightsError("Failed to generate insights. Please check your connection and try again.");
    } finally {
      setInsightsLoading(false);
    }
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
            <p className="text-xs mt-1" style={{ color: selectedIds.length === 4 ? "#B45309" : "#6B7280" }}>
              {selectedIds.length}/4 selected (max 4 sessions)
            </p>
            {selectionWarning && (          
              <div className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700">
                ⚠ {selectionWarning}
              </div>
            )}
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
          <div className={`grid gap-4 justify-items-center mx-auto w-full ${
            selectedSessions.length === 1 ? "grid-cols-1 max-w-xs" :
            selectedSessions.length === 2 ? "grid-cols-2 max-w-lg" :
            selectedSessions.length === 3 ? "grid-cols-3 max-w-2xl" :
            "grid-cols-2 lg:grid-cols-4"
          }`}>
              {selectedSessions.slice(0, 4).map((session) => (
              <div key={session.id} className="flex flex-col items-center"> 
                <div
                  className="relative bg-[#F4F6F8] rounded-lg overflow-hidden border border-[#E0E4E8] flex items-center justify-center"
                  style={{
                    aspectRatio: "9/16",
                    maxHeight: "520px",
                    maxWidth: "292px",
                    width: "100%",
                  }}
                >
                  {session.heatmapUrl ? (
                    <img
                      src={session.heatmapUrl}
                      alt="Heatmap"
                      className="absolute inset-0 w-full h-full object-contain"
                      style={{ objectPosition: "center top" }}
                    />
                  ) : (
                    <div className="text-center p-4 text-xs text-[#6B7280]">
                      Heatmap not available
                    </div>
                  )}
                </div>

                {/* label stays outside frame */}
                <p className="text-center text-sm text-[#6B7280] mt-2">
                  <span className="font-mono">{session.participantCode}</span> •{" "}
                  {session.dateConducted}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center w-full"> 
            <div
              className="relative bg-[#F4F6F8] rounded-lg overflow-hidden border border-[#E0E4E8] flex items-center justify-center"
              style={{
                aspectRatio: "9/16",
                maxHeight: "520px",
                maxWidth: "292px",
                width: "100%",
              }}
            >
              {selectedSessions.some(s => s.heatmapUrl) ? (
                <div className="relative" style={{ maxHeight: "500px", overflow: "hidden" }}>
                  {/* First heatmap as base to define container height */}
                  <img
                    src={selectedSessions.find(s => s.heatmapUrl)?.heatmapUrl}
                    alt="Base heatmap"
                    className="w-full object-contain opacity-0 pointer-events-none"
                    style={{ maxHeight: "500px" }}
                  />
                  {/* All heatmaps overlaid absolutely */}
                  {selectedSessions.slice(0, 4).map((session, index) => (
                    session.heatmapUrl && (
                      <img
                        key={session.id}
                        src={session.heatmapUrl}
                        alt={`Heatmap ${index + 1}`}
                        className="absolute inset-0 w-full h-full object-contain"
                        style={{
                          opacity: overlayOpacity / 100,
                          mixBlendMode: "normal",
                        }}
                      />
                    )
                  ))}
                </div>
              ) : (
                <div
                  className="h-64"
                  style={{
                    background: "radial-gradient(ellipse at center, rgba(239,68,68,0.8) 0%, rgba(251,191,36,0.6) 25%, rgba(34,197,94,0.4) 50%, rgba(59,130,246,0.3) 75%, transparent 100%)",
                  }}
                />
              )}
            </div>

            {selectedSessions.some(s => s.heatmapUrl) && (
              <div className="mt-3 flex items-center gap-3">
                <span className="text-xs text-[#6B7280] whitespace-nowrap">Heatmap opacity</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={overlayOpacity}
                  className="flex-1 accent-[#2E9E8F]"
                  onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                />
                <span className="text-xs text-[#6B7280] whitespace-nowrap">{overlayOpacity}%</span>
              </div>
            )}

            <p className="text-center text-sm text-[#6B7280] mt-3">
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
                  {["Zone", "Avg. Attention %", "Sessions Included"].map(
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

      {/* Aggregated AI Insights Panel */}
      <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#2E9E8F]" />
            <h2 className="text-lg font-semibold text-[#2A2B30]">Aggregated AI Insights</h2>
          </div>
          <Button
            onClick={generateInsights}
            disabled={insightsLoading || selectedSessions.length === 0 || aggregatedMetrics.length === 0}
          >
            {insightsLoading ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Analyzing...
              </span>
            ) : insights ? "Regenerate" : "Generate Group Insights"}
          </Button>
        </div>

        {selectedSessions.length < 2 && (
          <p className="text-sm text-[#6B7280] text-center py-4">
            Select at least 2 sessions to generate group-level insights.
          </p>
        )}

        {insightsError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-600 mb-4">
            {insightsError}
          </div>
        )}

        {!insights && !insightsLoading && !insightsError && selectedSessions.length >= 2 && (
          <div className="text-center py-8 text-[#6B7280]">
            <Sparkles className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Click "Generate Group Insights" to get AI-powered analysis across all {selectedSessions.length} selected sessions.</p>
          </div>
        )}

        {insightsLoading && (
          <div className="text-center py-8 text-[#6B7280]">
            <div className="w-8 h-8 border-4 border-[#2E9E8F] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-sm">Analyzing patterns across {selectedSessions.length} sessions...</p>
          </div>
        )}

        {insights && !insightsLoading && (
          <div className="space-y-5">

            {/* Score */}
            <div className="flex items-center gap-4 p-4 rounded-lg" style={{ backgroundColor: "rgba(46,158,143,0.05)" }}>
              <div className="text-center">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold text-white"
                  style={{ backgroundColor: insights.score >= 7 ? "#2E9E8F" : insights.score >= 5 ? "#F59E0B" : "#EF4444" }}
                >
                  {insights.score}
                </div>
                <p className="text-xs text-[#6B7280] mt-1">/ 10</p>
              </div>
              <div>
                <p className="text-sm font-medium text-[#2A2B30] mb-1">
                  Group Effectiveness Score — {selectedSessions.length} sessions
                </p>
                <p className="text-sm text-[#6B7280]">{insights.summary}</p>
              </div>
            </div>

            {/* Consistent Patterns */}
            <div>
              <h4 className="text-sm font-semibold text-[#2A2B30] mb-2 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
                Consistent Patterns Across Participants
              </h4>
              <ul className="space-y-2">
                {insights.patterns?.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#2A2B30]">
                    <span className="text-green-500 mt-0.5 flex-shrink-0">✓</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>

            {/* Improvements */}
            <div>
              <h4 className="text-sm font-semibold text-[#2A2B30] mb-2 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                Areas to Improve
              </h4>
              <ul className="space-y-2">
                {insights.improvements?.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#2A2B30]">
                    <span className="text-amber-500 mt-0.5 flex-shrink-0">!</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>

            {/* Recommendations */}
            <div>
              <h4 className="text-sm font-semibold text-[#2A2B30] mb-2 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#2E9E8F] inline-block" />
                Actionable Recommendations for Advertiser
              </h4>
              <ul className="space-y-2">
                {insights.recommendations?.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-[#2A2B30]">
                    <span className="text-[#2E9E8F] font-bold mt-0.5 flex-shrink-0">{i + 1}.</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-xs text-[#6B7280] border-t border-[#E0E4E8] pt-3">
              AI-generated analysis based on aggregated eye-tracking AOI data from {selectedSessions.length} sessions. For research purposes only.
            </p>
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