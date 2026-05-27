import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { ref, getDownloadURL } from "firebase/storage";
import { db, storage } from "../firebase";
import { ChevronRight, ArrowLeft, AlertCircle, Sparkles } from "lucide-react";
import { Button } from "../components/Button";
import { HeatmapLegend } from "../components/HeatmapLegend";
import { StatusBadge } from "../components/StatusBadge";

const VIEW_HEATMAP = "heatmap";
const VIEW_AD = "ad";
const VIEW_OVERLAY = "overlay";

export default function SessionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState(VIEW_OVERLAY);
  const [heatmapUrl, setHeatmapUrl] = useState(null);
  const [adImageUrl, setAdImageUrl] = useState(null);
  const [heatmapLoading, setHeatmapLoading] = useState(false);

  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState("");

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const docSnap = await getDoc(doc(db, "sessions", id));
        if (docSnap.exists()) {
          const data = { id: docSnap.id, ...docSnap.data() };
          setSession(data);

          if (data.heatmapPath) {
            setHeatmapLoading(true);
            try {
              const heatmapRef = ref(storage, data.heatmapPath);
              const url = await getDownloadURL(heatmapRef);
              setHeatmapUrl(url);
            } catch (err) {
              console.error("Failed to load heatmap:", err);
            } finally {
              setHeatmapLoading(false);
            }
          }

          if (data.adMaterialId) {
            try {
              const adSnap = await getDoc(doc(db, "adMaterials", data.adMaterialId));
              if (adSnap.exists() && adSnap.data().downloadUrl) {
                setAdImageUrl(adSnap.data().downloadUrl);
              }
            } catch (err) {
              console.error("Failed to load ad material:", err);
            }
          }
        } else {
          setError("not_found");
        }
      } catch (err) {
        console.error("Failed to fetch session:", err);
        setError("fetch_failed");
      } finally {
        setLoading(false);
      }
    };
    fetchSession();
  }, [id]);

  const buildAoiMetrics = (session) => {
    if (!session) return [];
    const metrics = [];
    for (let i = 1; i <= 4; i++) {
      const label = session[`aoiZone${i}Label`];
      const percent = session[`aoiZone${i}Percent`];
      if (label) {
        metrics.push({ zone: label, attentionPercent: percent || 0 });
      }
    }
    return metrics;
  };

  const formatDuration = (seconds) => {
    if (!seconds) return "N/A";

    const m = Math.floor(seconds / 60);
    const s = seconds % 60;

    return `${m}m ${s}s`;
  };

  const getGroupFromCode = (code) => {
    if (!code) return "Unknown";

    const prefix = code.toUpperCase();

    if (prefix.startsWith("IT")) return "IT Students";
    if (prefix.startsWith("MKT")) return "Marketing Students";
    if (prefix.startsWith("ADT")) return "Marketing Professionals";

    return code.split("-")[0] || "Unknown";
  };

  const resolvedGroup =
    session?.participantGroup && session.participantGroup !== "Unknown"
      ? session.participantGroup
      : getGroupFromCode(session?.participantCode);

  const generateInsights = async () => {
    if (!session) return;

    setInsightsLoading(true);
    setInsightsError("");
    setInsights(null);

    const aoiMetrics = buildAoiMetrics(session);

    try {
      const response = await fetch(
        "https://us-central1-eyetract.cloudfunctions.net/generateInsights",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            adMaterialId: session.adMaterialId,
            participantGroup: session.participantGroup,
            durationSeconds: session.durationSeconds,
            totalGazePoints: session.totalGazePoints,
            topZone: session.topZone,
            aoiMetrics,
          }),
        }
      );

      const data = await response.json();
      console.log("AI response:", data);

      if (!response.ok) {
        console.error("Backend error:", data);
        setInsightsError(data.error || "Failed to generate insights");
        return;
      }

      const safeData = {
        summary: data.summary || "No summary returned",
        score: data.score ?? 0,
        strengths: data.strengths || [],
        improvements: data.improvements || [],
        recommendations: data.recommendations || [],
      };

      setInsights(safeData);
    } catch (err) {
      console.error("AI insights fetch error:", err);
      setInsightsError("Failed to connect to AI service.");
    } finally {
      setInsightsLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="w-8 h-8 border-4 border-[#2E9E8F] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p className="text-sm text-[#6B7280]">Loading session...</p>
      </div>
    );
  }

  if (error === "not_found") {
    return (
      <div className="p-8 text-center">
        <div className="text-4xl mb-4">🔍</div>
        <h2 className="text-lg font-semibold text-[#2A2B30] mb-2">Session not found</h2>
        <p className="text-sm text-[#6B7280] mb-6">
          This session may have been removed or the link is invalid.
        </p>
        <Button variant="outline" onClick={() => navigate("/sessions")}>
          Back to Sessions
        </Button>
      </div>
    );
  }

  if (error === "fetch_failed") {
    return (
      <div className="p-8 text-center">
        <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-4" />
        <h2 className="text-lg font-semibold text-[#2A2B30] mb-2">Failed to load session</h2>
        <p className="text-sm text-[#6B7280] mb-6">
          There was a problem connecting to the database. Please check your connection and try again.
        </p>
        <div className="flex gap-3 justify-center">
          <Button onClick={() => { setError(null); setLoading(true); }}>Try Again</Button>
          <Button variant="outline" onClick={() => navigate("/sessions")}>Back to Sessions</Button>
        </div>
      </div>
    );
  }

  const aoiMetrics = buildAoiMetrics(session);

  return (
    <div className="p-6">

      <div className="flex items-center gap-2 text-sm text-[#6B7280] mb-4">
        <button onClick={() => navigate("/sessions")} className="hover:text-[#2E9E8F]">
          Sessions
        </button>
        <ChevronRight className="w-4 h-4" />
        <span className="font-mono">{session.participantCode}</span>
        <ChevronRight className="w-4 h-4" />
        <span className="text-[#2A2B30]">Session Detail</span>
      </div>

      <Button variant="outline" className="mb-4" onClick={() => navigate("/sessions")}>
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Sessions
      </Button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">

            <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
              <div>
                <h2 className="text-lg font-semibold text-[#2A2B30]">
                  Attention Map — {session.adMaterialId}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Switch views to analyze gaze attention on the advertisement.
                </p>
              </div>

              <div className="flex rounded-lg border border-[#E0E4E8] overflow-hidden text-sm">
                {[
                  { mode: VIEW_HEATMAP, label: "Heatmap" },
                  { mode: VIEW_OVERLAY, label: "Overlay" },
                  { mode: VIEW_AD, label: "Ad Only" },
                ].map(({ mode, label }) => (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode)}
                    className={`px-3 py-1.5 transition-colors ${
                      viewMode === mode
                        ? "bg-[#2E9E8F] text-white font-medium"
                        : "text-[#6B7280] hover:bg-[#F4F6F8]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="relative w-full bg-[#F4F6F8] rounded-lg overflow-hidden border border-[#E0E4E8] flex items-center justify-center mx-auto"
              style={{ aspectRatio: "9/16", maxHeight: "520px", maxWidth: "292px" }}
            >
              {heatmapLoading ? (
                <div className="text-center">
                  <div className="w-6 h-6 border-4 border-[#2E9E8F] border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                  <p className="text-xs text-[#6B7280]">Loading...</p>
                </div>
              ) : (
                <>
                  {viewMode === VIEW_AD && (
                    adImageUrl ? (
                      <img src={adImageUrl} alt="Advertisement material" className="w-full h-full object-contain" />
                    ) : (
                      <div className="text-center p-8">
                        <div className="w-24 h-24 mx-auto mb-4 bg-[#E0E4E8] rounded-lg flex items-center justify-center">
                          <span className="text-4xl">📢</span>
                        </div>
                        <p className="text-[#6B7280] text-sm">Advertisement image not available</p>
                        <p className="text-xs text-[#6B7280] mt-1">{session.adMaterialId}</p>
                      </div>
                    )
                  )}

                  {viewMode === VIEW_HEATMAP && (
                    heatmapUrl ? (
                      <img
                        src={heatmapUrl}
                        alt="Heatmap"
                        className="w-full h-full object-contain"
                        style={{ objectPosition: "center top" }}
                      />
                    ) : (
                      <div
                        className="absolute inset-0 flex flex-col items-center justify-center"
                        style={{ background: "radial-gradient(ellipse at center, rgba(239,68,68,0.7) 0%, rgba(251,191,36,0.5) 25%, rgba(34,197,94,0.3) 50%, rgba(59,130,246,0.2) 75%, transparent 100%)" }}
                      >
                        <p className="text-xs text-white bg-black/30 px-3 py-1 rounded-full mt-auto mb-3">
                          Heatmap preview — real image will appear once mobile app syncs
                        </p>
                      </div>
                    )
                  )}

                  {viewMode === VIEW_OVERLAY && (
                    <div className="relative w-full h-full">
                      {adImageUrl ? (
                        <img src={adImageUrl} alt="Advertisement" className="absolute inset-0 w-full h-full object-contain" />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-[#F4F6F8]">
                          <div className="text-center">
                            <span className="text-4xl">📢</span>
                            <p className="text-xs text-[#6B7280] mt-2">{session.adMaterialId}</p>
                          </div>
                        </div>
                      )}
                      <div
                        className="ad-dim-overlay absolute inset-0 bg-black rounded-lg"
                        style={{ opacity: 0.42, pointerEvents: "none" }}
                      />
                      {heatmapUrl ? (
                       <img
                          src={heatmapUrl}
                          alt="Heatmap overlay"
                          className="absolute inset-0 w-full h-full object-contain heatmap-overlay-img"
                          style={{ opacity: 0.7, mixBlendMode: "screen", objectPosition: "center top" }}
                        />
                      ) : (
                        <div
                          className="absolute inset-0"
                          style={{ background: "radial-gradient(ellipse at center, rgba(239,68,68,0.5) 0%, rgba(251,191,36,0.3) 25%, rgba(34,197,94,0.2) 50%, transparent 75%)" }}
                        />
                      )}
                      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-max">
                        <span className="text-xs text-white bg-black/40 px-3 py-1 rounded-full whitespace-nowrap">
                          Heatmap overlaid on advertisement
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {viewMode === VIEW_OVERLAY && heatmapUrl && (
              <div className="mt-3 flex items-center gap-3">
                <span className="text-xs text-[#6B7280] whitespace-nowrap">Heatmap opacity</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  defaultValue="70"
                  className="flex-1 accent-[#2E9E8F]"
                  onChange={(e) => {
                    const val = e.target.value / 100;
                    document.querySelectorAll(".heatmap-overlay-img").forEach((img) => { img.style.opacity = val; });
                    document.querySelectorAll(".ad-dim-overlay").forEach((dim) => { dim.style.opacity = val * 0.6; });
                    const label = document.querySelector(".opacity-label");
                    if (label) label.textContent = `${Math.round(val * 100)}%`;
                  }}
                />
                <span className="opacity-label text-xs text-[#6B7280] whitespace-nowrap">70%</span>
              </div>
            )}

            <HeatmapLegend />
          </div>

          {/* AOI Metrics Table */}
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <h3 className="text-lg font-semibold text-[#2A2B30] mb-4">
              Area of Interest (AOI) Metrics
            </h3>
            {aoiMetrics.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#F4F6F8] border-b border-[#E0E4E8]">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-[#6B7280] uppercase">Zone</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-[#6B7280] uppercase">Attention %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E4E8]">
                    {aoiMetrics.map((metric, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-3 text-sm text-[#2A2B30]">{metric.zone}</td>
                        <td className="px-4 py-3 text-sm text-[#2A2B30]">
                          <div className="flex items-center gap-3">
                            <div className="flex-1 bg-[#E0E4E8] rounded-full h-2 overflow-hidden max-w-[200px]">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${metric.attentionPercent}%`, backgroundColor: "#2E9E8F" }}
                              />
                            </div>
                            <span className="font-medium">{metric.attentionPercent}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>

                  {/* Divider */}
                  <tr>
                    <td colSpan={2} className="px-4 py-2">
                      <div className="border-t border-dashed border-[#E0E4E8]" />
                    </td>
                  </tr>

                  {/* Section label */}
                  <tr>
                    <td colSpan={2} className="px-4 py-2 text-xs font-semibold text-[#6B7280] uppercase tracking-wide">
                      Total Gaze Points
                    </td>
                  </tr>

                  {/* Final total row */}
                  <tr className="bg-[#F9FAFB] border-t border-[#E0E4E8]">
                    <td className="px-4 py-3 text-sm font-semibold text-[#2A2B30]">
                      TOTAL
                    </td>

                    <td className="px-4 py-3 text-sm font-bold text-[#2E9E8F]">
                      {session.totalGazePoints || "N/A"}
                    </td>
                  </tr>
                </table>
              </div>
            ) : (
              <p className="text-sm text-[#6B7280] text-center py-4">
                No AOI metrics available for this session.
              </p>
            )}
          </div>

          {/* AI Insights Panel */}
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#2E9E8F]" />
                <h3 className="text-lg font-semibold text-[#2A2B30]">AI Insights</h3>
              </div>
              <Button
                onClick={generateInsights}
                disabled={insightsLoading || aoiMetrics.length === 0}
              >
                {insightsLoading ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Analyzing...
                  </span>
                ) : insights ? "Regenerate" : "Generate Insights"}
              </Button>
            </div>

            {insightsError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-600 mb-4">
                {insightsError}
              </div>
            )}

            {!insights && !insightsLoading && !insightsError && (
              <div className="text-center py-8 text-[#6B7280]">
                <Sparkles className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Click "Generate Insights" to get AI-powered recommendations based on this session's attention data.</p>
              </div>
            )}

            {insightsLoading && (
              <div className="text-center py-8 text-[#6B7280]">
                <div className="w-8 h-8 border-4 border-[#2E9E8F] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                <p className="text-sm">Analyzing attention patterns...</p>
              </div>
            )}

            {insights && !insightsLoading && insights.summary && (
              <div className="space-y-5">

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
                    <p className="text-sm font-medium text-[#2A2B30] mb-1">Attention Effectiveness Score</p>
                    <p className="text-sm text-[#6B7280]">{insights.summary}</p>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-[#2A2B30] mb-2 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
                    What's Working
                  </h4>
                  <ul className="space-y-2">
                    {(insights.strengths || []).map((s, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-[#2A2B30]">
                        <span className="text-green-500 mt-0.5 flex-shrink-0">✓</span>
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-[#2A2B30] mb-2 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                    Areas to Improve
                  </h4>
                  <ul className="space-y-2">
                    {(insights.improvements || []).map((s, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-[#2A2B30]">
                        <span className="text-amber-500 mt-0.5 flex-shrink-0">!</span>
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-[#2A2B30] mb-2 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#2E9E8F] inline-block" />
                    Actionable Recommendations
                  </h4>
                  <ul className="space-y-2">
                    {(insights.recommendations || []).map((s, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-[#2A2B30]">
                        <span className="text-[#2E9E8F] font-bold mt-0.5 flex-shrink-0">{i + 1}.</span>
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="text-xs text-[#6B7280] border-t border-[#E0E4E8] pt-3">
                  AI-generated analysis based on eye-tracking AOI data. For research purposes only.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right — Session Info */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <h3 className="text-lg font-semibold text-[#2A2B30] mb-4">Session Metadata</h3>
            <div className="space-y-3">
              {[
                { label: "Session ID", value: session.sessionId || session.id, mono: true },
                { label: "Participant Code", value: session.participantCode, mono: true },
                { label: "Date Conducted", value: session.dateConducted },
                { label: "Duration", value: formatDuration(session.durationSeconds) },
                { label: "Advertisement", value: session.adMaterialId },
                { label: "Participant Group", value:
                    session.participantGroup &&
                    session.participantGroup !== "Unknown"
                      ? session.participantGroup
                      : resolvedGroup || "N/A" },
                { label: "Total Gaze Points", value: session.totalGazePoints || "N/A" },
              ].map(({ label, value, mono }) => (
                <div key={label}>
                  <p className="text-xs text-[#6B7280] mb-1">{label}</p>
                  <p className={`text-sm text-[#2A2B30] ${mono ? "font-mono" : ""}`}>{value}</p>
                </div>
              ))}
              <div>
                <p className="text-xs text-[#6B7280] mb-1">Status</p>
                <StatusBadge status="Completed" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <h3 className="text-lg font-semibold text-[#2A2B30] mb-4">Attention Summary</h3>
            <div className="space-y-3">
              <div>
                <p className="text-xs text-[#6B7280] mb-1">Top Focus Zone</p>
                <p className="text-sm font-medium text-[#2E9E8F]">{session.topZone || "N/A"}</p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280] mb-1">Total Gaze Points</p>
                <p className="text-sm text-[#2A2B30]">{session.totalGazePoints || "N/A"}</p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280] mb-1">Duration</p>
                <p className="text-sm text-[#2A2B30]">{formatDuration(session.durationSeconds)}</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <Button variant="outline" className="w-full" onClick={() => navigate("/comparison")}>
              Compare Sessions
            </Button>
            <Button
              className="w-full"
              onClick={() => navigate("/export", { state: { sessionId: session.id } })}
            >
              Export
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}