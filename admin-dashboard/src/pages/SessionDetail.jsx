import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { ChevronRight, ArrowLeft, AlertCircle } from "lucide-react";
import { Button } from "../components/Button";
import { HeatmapLegend } from "../components/HeatmapLegend";
import { StatusBadge } from "../components/StatusBadge";

export default function SessionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showHeatmap, setShowHeatmap] = useState(true);

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const docSnap = await getDoc(doc(db, "sessions", id));
        if (docSnap.exists()) {
          setSession({ id: docSnap.id, ...docSnap.data() });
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
          <Button onClick={() => { setError(null); setLoading(true); }}>
            Try Again
          </Button>
          <Button variant="outline" onClick={() => navigate("/sessions")}>
            Back to Sessions
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-[#6B7280] mb-4">
        <button onClick={() => navigate("/sessions")} className="hover:text-[#2E9E8F]">
          Sessions
        </button>
        <ChevronRight className="w-4 h-4" />
        <span className="font-mono">{session.participantCode}</span>
        <ChevronRight className="w-4 h-4" />
        <span className="text-[#2A2B30]">Session Detail</span>
      </div>

      {/* Back Button */}
      <Button variant="outline" className="mb-4" onClick={() => navigate("/sessions")}>
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Sessions
      </Button>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left — Heatmap */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#2A2B30]">
                Attention Map — {session.advertisement}
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-sm text-[#6B7280]">
                  {showHeatmap ? "Show Original Ad" : "Show Attention Map"}
                </span>
                <button
                  onClick={() => setShowHeatmap(!showHeatmap)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    showHeatmap ? "bg-[#2E9E8F]" : "bg-[#D1D5DB]"
                  }`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    showHeatmap ? "translate-x-6" : "translate-x-1"
                  }`} />
                </button>
              </div>
            </div>

            <div className="relative aspect-video bg-[#F4F6F8] rounded-lg overflow-hidden border border-[#E0E4E8] flex items-center justify-center">
              {showHeatmap ? (
                session.heatmapUrl ? (
                  <img
                    src={session.heatmapUrl}
                    alt="Heatmap overlay"
                    className="w-full h-full object-contain"
                    onError={(e) => {
                      e.target.style.display = "none";
                      e.target.nextSibling.style.display = "flex";
                    }}
                  />
                ) : null
              ) : null}

              {/* Placeholder — shows when no heatmapUrl or image fails to load */}
              {(!session.heatmapUrl || !showHeatmap) && (
                <div
                  className={`absolute inset-0 flex flex-col items-center justify-center ${
                    !showHeatmap ? "" : ""
                  }`}
                  style={showHeatmap ? {
                    background: "radial-gradient(ellipse at center, rgba(239,68,68,0.7) 0%, rgba(251,191,36,0.5) 25%, rgba(34,197,94,0.3) 50%, rgba(59,130,246,0.2) 75%, transparent 100%)",
                  } : {}}
                >
                  {!showHeatmap && (
                    <div className="text-center p-8">
                      <div className="w-24 h-24 mx-auto mb-4 bg-[#E0E4E8] rounded-lg flex items-center justify-center">
                        <span className="text-4xl">📢</span>
                      </div>
                      <p className="text-[#6B7280]">Advertisement Material</p>
                      <p className="text-sm text-[#6B7280] mt-1">{session.advertisement}</p>
                    </div>
                  )}
                  {showHeatmap && !session.heatmapUrl && (
                    <p className="text-xs text-white bg-black/30 px-3 py-1 rounded-full mt-auto mb-3">
                      Heatmap preview — real image will appear once mobile app syncs
                    </p>
                  )}
                </div>
              )}
            </div>
            <HeatmapLegend />
          </div>

          {/* AOI Metrics Table */}
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <h3 className="text-lg font-semibold text-[#2A2B30] mb-4">
              Area of Interest (AOI) Metrics
            </h3>
            {session.aoiMetrics && session.aoiMetrics.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#F4F6F8] border-b border-[#E0E4E8]">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-[#6B7280] uppercase">Zone</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-[#6B7280] uppercase">Attention %</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-[#6B7280] uppercase">Dwell Time (sec)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E4E8]">
                    {session.aoiMetrics.map((metric, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-3 text-sm text-[#2A2B30]">{metric.zone}</td>
                        <td className="px-4 py-3 text-sm text-[#2A2B30]">
                          <div className="flex items-center gap-3">
                            <div className="flex-1 bg-[#E0E4E8] rounded-full h-2 overflow-hidden max-w-[200px]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${metric.attentionPercent}%`,
                                  backgroundColor: "#2E9E8F",
                                }}
                              />
                            </div>
                            <span className="font-medium">{metric.attentionPercent}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-[#2A2B30] font-mono">
                          {metric.dwellTime}s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-[#6B7280] text-center py-4">
                No AOI metrics available for this session.
              </p>
            )}
          </div>
        </div>

        {/* Right — Session Info */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <h3 className="text-lg font-semibold text-[#2A2B30] mb-4">Session Metadata</h3>
            <div className="space-y-3">
              {[
                { label: "Participant Code", value: session.participantCode, mono: true },
                { label: "Date", value: session.date },
                { label: "Duration", value: session.duration || "N/A" },
                { label: "Advertisement", value: session.advertisement },
                { label: "Group", value: session.group || "N/A" },
              ].map(({ label, value, mono }) => (
                <div key={label}>
                  <p className="text-xs text-[#6B7280] mb-1">{label}</p>
                  <p className={`text-sm text-[#2A2B30] ${mono ? "font-mono" : ""}`}>{value}</p>
                </div>
              ))}
              <div>
                <p className="text-xs text-[#6B7280] mb-1">Status</p>
                <StatusBadge status={session.status} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <h3 className="text-lg font-semibold text-[#2A2B30] mb-4">Attention Summary</h3>
            <div className="space-y-3">
              <div>
                <p className="text-xs text-[#6B7280] mb-1">Top Focus Zone</p>
                <p className="text-sm text-[#2A2B30]">{session.topFocusZone || "N/A"}</p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280] mb-1">Total Fixation Time</p>
                <p className="text-sm text-[#2A2B30]">{session.totalFixationTime || "N/A"}</p>
              </div>
              {session.insight && (
                <div className="pt-3 border-t border-[#E0E4E8]">
                  <p className="text-sm text-[#2A2B30] leading-relaxed">{session.insight}</p>
                </div>
              )}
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