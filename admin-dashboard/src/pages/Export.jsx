import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, FileImage, FileSpreadsheet, FileText, CheckCircle } from "lucide-react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "../firebase";
import jsPDF from "jspdf";
import { Button } from "../components/Button";
import { Alert } from "../components/Alert";

export default function Export() {
  const navigate = useNavigate();
  const location = useLocation();
  const [format, setFormat] = useState(null);
  const [scope, setScope] = useState(null);
  const [selectedSession, setSelectedSession] = useState("");
  const [exported, setExported] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const q = query(collection(db, "sessions"), orderBy("date", "desc"));
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setSessions(data);
      } catch (err) {
        console.error("Failed to fetch sessions:", err);
        setError("Failed to load sessions. Please refresh and try again.");
      } finally {
        setFetchLoading(false);
      }
    };
    fetchSessions();
  }, []);

  // Pre-select session if navigated from Session Detail
  useEffect(() => {
    if (location.state?.sessionId) {
      setScope("single");
      setSelectedSession(location.state.sessionId);
    }
  }, [location.state]);

  const canExport = format && scope && (scope === "aggregated" || selectedSession);

  const getSessionData = () => {
    if (scope === "single") {
      return sessions.filter((s) => s.id === selectedSession);
    }
    return sessions;
  };

  const exportCSV = (sessions) => {
    const rows = [
      [
        "Participant Code",
        "Date",
        "Advertisement",
        "Group",
        "Status",
        "Duration",
        "Top Focus Zone",
        "Total Fixation Time",
        "Insight",
        "Zone",
        "Attention %",
        "Dwell Time (s)",
      ],
    ];

    sessions.forEach((s) => {
      if (s.aoiMetrics && Array.isArray(s.aoiMetrics)) {
        s.aoiMetrics.forEach((m, idx) => {
          rows.push([
            s.participantCode,
            s.date,
            s.advertisement,
            s.group || "",
            s.status || "",
            // Only include session-level fields in the first AOI row
            idx === 0 ? s.duration || "" : "",
            idx === 0 ? s.topFocusZone || "" : "",
            idx === 0 ? s.totalFixationTime || "" : "",
            idx === 0 ? `"${(s.insight || "").replace(/"/g, '""')}"` : "",
            m.zone,
            m.attentionPercent,
            m.dwellTime,
          ]);
        });
      } else {
        // Session with no AOI metrics
        rows.push([
          s.participantCode,
          s.date,
          s.advertisement,
          s.group || "",
          s.status || "",
          s.duration || "",
          s.topFocusZone || "",
          s.totalFixationTime || "",
          `"${(s.insight || "").replace(/"/g, '""')}"`,
          "N/A", "N/A", "N/A",
        ]);
      }
    });

    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      scope === "single"
        ? `EyeTract_${sessions[0]?.participantCode}_AOI.csv`
        : "EyeTract_Aggregated_AOI.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = (sessions) => {
    const pdf = new jsPDF();
    const teal = [46, 158, 143];

    pdf.setFillColor(...teal);
    pdf.rect(0, 0, 210, 20, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(14);
    pdf.setFont("helvetica", "bold");
    pdf.text("EyeTract — Session Report", 14, 13);

    pdf.setTextColor(40, 40, 40);
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "normal");
    pdf.text(`Generated: ${new Date().toLocaleString()}`, 14, 28);
    pdf.text(
      `Scope: ${scope === "single" ? "Single Session" : "Aggregated — All Sessions"}`,
      14,
      35
    );

    let y = 45;

    sessions.forEach((s) => {
      if (y > 250) {
        pdf.addPage();
        y = 20;
      }

      pdf.setFillColor(244, 246, 248);
      pdf.rect(14, y, 182, 8, "F");
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10);
      pdf.text(
        `${s.participantCode} — ${s.advertisement} (${s.date})`,
        16,
        y + 5.5
      );
      y += 12;

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.text(
        `Duration: ${s.duration || "N/A"} | Group: ${s.group || "N/A"} | Top Focus: ${s.topFocusZone || "N/A"}`,
        16,
        y
      );
      y += 7;

      pdf.setFont("helvetica", "bold");
      pdf.text("Zone", 16, y);
      pdf.text("Attention %", 70, y);
      pdf.text("Dwell Time", 120, y);
      y += 5;
      pdf.setDrawColor(224, 228, 232);
      pdf.line(14, y, 196, y);
      y += 4;

      pdf.setFont("helvetica", "normal");
      if (s.aoiMetrics && Array.isArray(s.aoiMetrics)) {
        s.aoiMetrics.forEach((m) => {
          pdf.text(m.zone, 16, y);
          pdf.text(`${m.attentionPercent}%`, 70, y);
          pdf.text(`${m.dwellTime}s`, 120, y);
          y += 6;
        });
      }

      if (s.insight) {
        pdf.setFont("helvetica", "italic");
        pdf.setTextColor(107, 114, 128);
        const insight = pdf.splitTextToSize(s.insight, 175);
        pdf.text(insight, 16, y);
        y += insight.length * 5 + 8;
        pdf.setTextColor(40, 40, 40);
      }

      y += 4;
    });

    pdf.save(
      scope === "single"
        ? `EyeTract_${sessions[0]?.participantCode}_Report.pdf`
        : "EyeTract_Aggregated_Report.pdf"
    );
  };

  const handleExport = () => {
    setError("");
    setLoading(true);
    const sessionData = getSessionData();

    if (sessionData.length === 0) {
      setError("No session data available to export.");
      setLoading(false);
      return;
    }

    try {
      if (format === "csv") exportCSV(sessionData);
      if (format === "pdf") exportPDF(sessionData);
      if (format === "png") {
        if (sessionData[0]?.heatmapUrl) {
          const link = document.createElement("a");
          link.href = sessionData[0].heatmapUrl;
          link.download = `EyeTract_${sessionData[0].participantCode}_Heatmap.png`;
          link.click();
        } else {
          setError(
            "PNG heatmap export is not yet available for this session. Heatmap images will be available once the mobile app syncs session data to Firebase."
          );
          setLoading(false);
          return;
        }
      }
      setTimeout(() => {
        setExported(true);
        setLoading(false);
      }, 500);
    } catch (err) {
      console.error(err);
      setError("Export failed. Please try again.");
      setLoading(false);
    }
  };

  if (fetchLoading) {
    return (
      <div className="p-8 text-center text-[#6B7280] text-sm">
        Loading sessions...
      </div>
    );
  }

  if (exported) {
    return (
      <div className="p-6">
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center bg-green-50">
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
            <h2 className="text-2xl font-bold text-[#2A2B30] mb-2">Export Complete!</h2>
            <p className="text-[#6B7280] mb-6">
              Your file has been downloaded successfully.
            </p>
            <div className="flex gap-3 justify-center">
              <Button
                onClick={() => {
                  setExported(false);
                  setFormat(null);
                  setScope(null);
                  setSelectedSession("");
                  setError("");
                }}
              >
                Export Another
              </Button>
              <Button variant="outline" onClick={() => navigate("/sessions")}>
                Back to Sessions
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <Button variant="outline" className="mb-4" onClick={() => navigate("/sessions")}>
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Sessions
      </Button>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#2A2B30] mb-1">Export Research Data</h1>
        <p className="text-[#6B7280]">
          Generate reports and export attention data for ADT Market Research Services
        </p>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      <div className="max-w-3xl mx-auto space-y-6 mt-4">

        {/* Step 1 */}
        <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
          <h2 className="text-lg font-semibold text-[#2A2B30] mb-4">Step 1: Choose Format</h2>
          <div className="grid grid-cols-3 gap-4">
            {[
              { id: "png", icon: FileImage, label: "Image (PNG)", desc: "Heatmap image — available once mobile app syncs" },
              { id: "csv", icon: FileSpreadsheet, label: "Spreadsheet (CSV)", desc: "AOI metrics: zones, attention %, dwell time" },
              { id: "pdf", icon: FileText, label: "Report (PDF)", desc: "Full session report: metadata, AOI table, insights" },
            ].map(({ id, icon: Icon, label, desc }) => (
              <button
                key={id}
                onClick={() => setFormat(id)}
                className={`p-4 rounded-lg border-2 text-left transition-all ${
                  format === id
                    ? "border-[#2E9E8F] bg-[#2E9E8F]/5"
                    : "border-[#E0E4E8] hover:border-[#2E9E8F]/50"
                }`}
              >
                <Icon className="w-8 h-8 mb-2 text-[#2E9E8F]" />
                <h3 className="font-semibold text-[#2A2B30] mb-1 text-sm">{label}</h3>
                <p className="text-xs text-[#6B7280]">{desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Step 2 */}
        {format && (
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <h2 className="text-lg font-semibold text-[#2A2B30] mb-4">Step 2: Choose Scope</h2>
            <div className="space-y-4">
              <label
                className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                  scope === "single"
                    ? "border-[#2E9E8F] bg-[#2E9E8F]/5"
                    : "border-[#E0E4E8] hover:border-[#2E9E8F]/50"
                }`}
              >
                <input
                  type="radio"
                  name="scope"
                  value="single"
                  checked={scope === "single"}
                  onChange={(e) => setScope(e.target.value)}
                  className="mt-1"
                />
                <div className="flex-1">
                  <p className="font-medium text-[#2A2B30] mb-1 text-sm">Single Session</p>
                  {scope === "single" && (
                    <select
                      value={selectedSession}
                      onChange={(e) => setSelectedSession(e.target.value)}
                      className="mt-2 w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
                    >
                      <option value="">Select a session...</option>
                      {sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.participantCode} — {s.advertisement}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                  scope === "aggregated"
                    ? "border-[#2E9E8F] bg-[#2E9E8F]/5"
                    : "border-[#E0E4E8] hover:border-[#2E9E8F]/50"
                }`}
              >
                <input
                  type="radio"
                  name="scope"
                  value="aggregated"
                  checked={scope === "aggregated"}
                  onChange={(e) => setScope(e.target.value)}
                  className="mt-1"
                />
                <div>
                  <p className="font-medium text-[#2A2B30] mb-1 text-sm">
                    Aggregated (All Sessions)
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Export combined data from all {sessions.length} sessions
                  </p>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {format && scope && (
          <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] p-6">
            <h2 className="text-lg font-semibold text-[#2A2B30] mb-4">
              Step 3: Review & Export
            </h2>
            <div className="space-y-3 mb-6 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Format:</span>
                <span className="font-medium text-[#2A2B30]">
                  {format === "png" && "Image (PNG)"}
                  {format === "csv" && "Spreadsheet (CSV)"}
                  {format === "pdf" && "Report (PDF)"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Scope:</span>
                <span className="font-medium text-[#2A2B30]">
                  {scope === "single" ? "Single Session" : "Aggregated Sessions"}
                </span>
              </div>
              {scope === "single" && selectedSession && (
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Session:</span>
                  <span className="font-medium font-mono text-[#2A2B30]">
                    {sessions.find((s) => s.id === selectedSession)?.participantCode}
                  </span>
                </div>
              )}
              {scope === "aggregated" && (
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Sessions count:</span>
                  <span className="font-medium text-[#2A2B30]">
                    {sessions.length} sessions
                  </span>
                </div>
              )}
            </div>
            <Button
              onClick={handleExport}
              disabled={!canExport || loading}
              className="w-full"
            >
              {loading ? "Generating..." : "Export / Download"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}