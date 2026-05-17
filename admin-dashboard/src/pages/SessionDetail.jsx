import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { ref, getDownloadURL } from "firebase/storage";
import { db, storage } from "../firebase";
import { ChevronRight, ArrowLeft, AlertCircle } from "lucide-react";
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

        {/* Left — Heatmap Viewer */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">

            {/* Header + view mode toggle */}
            <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
              <div>
                <h2 className="text-lg font-semibold text-[#2A2B30]">
                  Attention Map — {session.adMaterialId}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Switch views to analyze gaze attention on the advertisement.
                </p>
              </div>

              {/* 3-way view mode selector */}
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

            {/* Image viewer */}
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
                  {/* AD ONLY mode */}
                  {viewMode === VIEW_AD && (
                    adImageUrl ? (
                      <img
                        src={adImageUrl}
                        alt="Advertisement material"
                        className="w-full h-full object-contain"
                      />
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

                  {/* HEATMAP ONLY mode */}
                  {viewMode === VIEW_HEATMAP && (
                    heatmapUrl ? (
                      <img
                        src={heatmapUrl}
                        alt="Heatmap"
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
                  )}

                  {/* OVERLAY mode — ad image underneath, heatmap on top */}
                  {viewMode === VIEW_OVERLAY && (
                    <div className="relative w-full h-full">
                      {/* Base ad image */}
                      {adImageUrl ? (
                        <img
                          src={adImageUrl}
                          alt="Advertisement"
                          className="absolute inset-0 w-full h-full object-contain"
                        />
                     ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#F4F6F8]">
                        <div className="text-center">
                          <span className="text-4xl">📢</span>
                          <p className="text-xs text-[#6B7280] mt-2">{session.adMaterialId}</p>
                        </div>
                      </div>
                    )}

                    {/* Dark dim layer — gets more opaque as heatmap slider increases */}
                    <div
                      className="ad-dim-overlay absolute inset-0 bg-black rounded-lg"
                      style={{ opacity: 0.42, pointerEvents: "none" }}
                    />

                      {/* Heatmap overlay on top at 70% opacity */}
                      {heatmapUrl ? (
                        <img
                          src={heatmapUrl}
                          alt="Heatmap overlay"
                          className="absolute inset-0 w-full h-full object-contain heatmap-overlay-img"
                          style={{ opacity: 0.7, mixBlendMode: "screen" }}
                        />
                      ) : (
                        <div
                          className="absolute inset-0"
                          style={{
                            background: "radial-gradient(ellipse at center, rgba(239,68,68,0.5) 0%, rgba(251,191,36,0.3) 25%, rgba(34,197,94,0.2) 50%, transparent 75%)",
                          }}
                        />
                      )}

                      {/* Overlay label */}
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

            {/* Opacity slider — only shows in overlay mode */}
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
                  // Heatmap becomes more visible
                  const imgs = document.querySelectorAll(".heatmap-overlay-img");
                  imgs.forEach((img) => { img.style.opacity = val; });
                  // Ad darkens as heatmap becomes more prominent
                  const dims = document.querySelectorAll(".ad-dim-overlay");
                  dims.forEach((dim) => { dim.style.opacity = val * 0.6; });
                  // Update label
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
                          {idx === 0 ? session.totalGazePoints || "N/A" : "—"}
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