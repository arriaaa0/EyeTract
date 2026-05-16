import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { ref, getDownloadURL } from "firebase/storage";
import { db } from "../firebase";
import { storage } from "../firebase";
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
  const [heatmapUrl, setHeatmapUrl] = useState(null);
  const [heatmapLoading, setHeatmapLoading] = useState(false);
  const [adImageUrl, setAdImageUrl] = useState(null);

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
              const storageRef = ref(storage, data.heatmapPath);
              const url = await getDownloadURL(storageRef);
              setHeatmapUrl(url);
            } catch (storageErr) {
              console.error("Failed to load heatmap image:", storageErr);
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
            } catch (adErr) {
              console.error("Failed to load ad material image:", adErr);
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
        metrics.push({
          zone: label,
          attentionPercent: percent || 0,
          dwellTime: "N/A",
        });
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

      <Button variant="outline" className="mb-4" onClick={() => navigate("/sessions")}>
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Sessions
      </Button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left — Heatmap */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#2A2B30]">
                Attention Map — {session.adMaterialId}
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

            {/* Portrait container — matches mobile screen ratio */}
            <div className="relative w-full max-w-sm mx-auto" style={{ aspectRatio: "9/16" }}>
              <div className="absolute inset-0 bg-[#F4F6F8] rounded-lg overflow-hidden border border-[#E0E4E8] flex items-center justify-center">
                {showHeatmap ? (
                  heatmapLoading ? (
                    <div className="text-center">
                      <div className="w-6 h-6 border-4 border-[#2E9E8F] border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                      <p className="text-xs text-[#6B7280]">Loading heatmap...</p>
                    </div>
                  ) : heatmapUrl ? (
                    <img
                      src={heatmapUrl}
                      alt="Heatmap overlay"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center"
                      style={{
                        background: "radial-gradient(ellipse at center, rgba(239,68,68,0.7) 0%, rgba(251,191,36,0.5) 25%, rgba(34,197,94,0.3) 50%, rgba(59,130,246,0.2) 75%, transparent 100%)",
                      }}
                    >
                      <p className="text-xs text-white bg-black/30 px-3 py-1 rounded-full mt-auto mb-3">
                        Heatmap preview — real image will appear once mobile app syncs
                      </p>
                    </div>
                  )
                ) : (
                  adImageUrl ? (
                    <img
                      src={adImageUrl}
                      alt={session.adMaterialId}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="text-center p-8">
                      <div className="w-24 h-24 mx-auto mb-4 bg-[#E0E4E8] rounded-lg flex items-center justify-center">
                        <span className="text-4xl">📢</span>
                      </div>
                      <p className="text-[#6B7280]">Advertisement Material</p>
                      <p className="text-sm text-[#6B7280] mt-1">{session.adMaterialId}</p>
                    </div>
                  )
                )}
              </div>
            </div>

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
                      <th className="px-4 py-3 text-left text-xs font-medium text-[#6B7280] uppercase">Total Gaze Points</th>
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
                          {session.totalGazePoints || "N/A"}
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
                { label: "Session ID", value: session.sessionId || session.id, mono: true },
                { label: "Participant Code", value: session.participantCode, mono: true },
                { label: "Date Conducted", value: session.dateConducted },
                { label: "Duration", value: formatDuration(session.durationSeconds) },
                { label: "Advertisement", value: session.adMaterialId },
                { label: "Participant Group", value: session.participantGroup || "N/A" },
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
                <p className="text-sm text-[#2A2B30]">{session.topZone || "N/A"}</p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280] mb-1">Total Gaze Points Recorded</p>
                <p className="text-sm text-[#2A2B30]">{session.totalGazePoints || "N/A"}</p>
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