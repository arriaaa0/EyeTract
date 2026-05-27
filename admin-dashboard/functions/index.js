console.log("VERTEX AI DEPLOY SAFE MODE");

const { onRequest } = require("firebase-functions/v2/https");
const corsLib = require("cors")({ origin: true });

let VertexAI;
let model;

try {
  ({ VertexAI } = require("@google-cloud/vertexai"));

  const vertexAI = new VertexAI({
    project: "eyetract",
    location: "us-central1",
  });

  model = vertexAI.getGenerativeModel({
    model: "gemini-2.5-flash",
  });

  console.log("Vertex AI initialized successfully");
} catch (err) {
  console.error("Vertex AI init failed:", err);
}

exports.generateInsights = onRequest((req, res) => {
  corsLib(req, res, async () => {
    try {
      if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
      }

      const {
        adMaterialId,
        participantGroup,
        durationSeconds,
        totalGazePoints,
        topZone,
        aoiMetrics = [],
      } = req.body || {};

      if (!model) {
        return res.status(200).json({
          summary: "AI offline (safe mode)",
          strengths: ["System running"],
          improvements: ["Vertex AI not initialized"],
          recommendations: ["Retry later"],
          score: 5,
        });
      }

      const isComparison =
        Array.isArray(aoiMetrics) &&
        aoiMetrics.length > 1 &&
        aoiMetrics[0]?.sessionsIncluded !== undefined;

      const aoiSummary = (aoiMetrics || [])
        .map((m) => {
          const value = Number(m.avgAttention ?? m.attentionPercent ?? 0);
          return `${m.zone || "Unknown"}: ${value}%`;
        })
        .join(", ");

      if (!aoiMetrics) {
        return res.status(200).json({
          summary: "No AOI data available",
          strengths: [],
          improvements: ["Missing AOI data"],
          recommendations: ["Check data pipeline"],
          score: 5,
        });
      }

      // =============================
      // PROMPT
      // =============================
      const sessionContext = isComparison
      ? `This is a MULTI-SESSION COMPARISON across ${aoiMetrics[0]?.sessionsIncluded || "multiple"} participants from group: ${participantGroup || "Unknown"}.`
      : `This is a SINGLE SESSION analysis for one participant from group: ${participantGroup || "Unknown"}.`;

    const prompt = `
    You are an advertising research analyst working for ADT, an eye-tracking research firm. Your role is to interpret visual attention data from eye-tracking sessions and generate clear, actionable insights that help ADT's clients — advertisers and brand managers — understand how viewers engage with their advertisement materials and how to improve them.

    CONTEXT:
    ${sessionContext}
    Advertisement ID: ${adMaterialId || "Unknown"}
    Total Viewing Duration: ${durationSeconds || 0} seconds
    Total Gaze Points Recorded: ${totalGazePoints || 0}
    Highest Attention Zone: ${topZone || "N/A"}

    AOI ATTENTION DISTRIBUTION:
    ${aoiSummary || "No AOI data available"}

    STRICT WRITING RULES:
    - Every sentence must cite a specific zone name and/or percentage value
    - Do not use emotional or marketing language (e.g. "great", "poor", "failed", "successfully")
    - Do not infer intent, emotion, or campaign success beyond what the numbers show
    - Use neutral academic language: "X% of gaze points were recorded in [zone]"
    - If a zone has 0%, state it plainly: "[zone] recorded 0% attention across sessions"

    SCORING RULES (derive score mathematically, show your work in summary):
    - Start at 5 (baseline)
    - Top zone > 60%: +2 (very strong focal point)
    - Top zone 40–60%: +1 (clear focal point)
    - Top zone < 20%: -1 (no clear focal point)
    - 3 or more zones above 15% each: +1 (healthy distribution)
    - Any zone at 0%: -1 per zone (attention gap)
    - Total gaze points > 500: +1 (high data reliability)
    - Total gaze points < 100: -2 (low data reliability)
    - Final score must be between 2–9, never 1 or 10
    - You MUST incorporate the score reasoning naturally into the summary paragraph, not as a separate formula

    ${isComparison ? `
    {
      "summary": "2-3 sentences describing attention distribution numerically across sessions",
      "mode": "comparison",
      "patterns": ["observation with % value", "observation with % value"],
      "improvements": ["zone name recorded X% average attention across N sessions"],
      "recommendations": ["specific suggestion referencing zone name and percentage"],
      "score": 5
    }
    ` : `
    {
      "summary": "2-3 sentences describing attention distribution numerically",
      "mode": "single",
      "strengths": ["observation with % value"],
      "improvements": ["zone name recorded X% attention"],
      "recommendations": ["specific suggestion referencing zone name and percentage"],
      "score": 5
    }
    `}
    `;

      const result = await model.generateContent(prompt);

      const text =
        result?.response?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text || typeof text !== "string") {
        return res.status(200).json({
          summary: "AI returned empty response",
          strengths: [],
          improvements: ["No AI output"],
          recommendations: ["Retry request"],
          score: 5,
        });
      }

      let clean = text.replace(/```/g, "").trim();

      const first = clean.indexOf("{");
      const last = clean.lastIndexOf("}");

      if (first === -1 || last === -1) {
        return res.status(200).json({
          summary: "Invalid AI format",
          strengths: [],
          improvements: ["Bad formatting"],
          recommendations: ["Retry request"],
          score: 5,
        });
      }

      clean = clean.substring(first, last + 1);

      let parsed;
      try {
        parsed = JSON.parse(clean);
      } catch (err) {
        return res.status(200).json({
          summary: "Parse failed safely handled",
          strengths: [],
          improvements: ["Invalid JSON"],
          recommendations: ["Retry request"],
          score: 5,
        });
      }

      return res.status(200).json(parsed);
    } catch (err) {
      console.error("generateInsights CRASH:", err);

      return res.status(500).json({
        error: "Backend failed safely",
        details: err.message,
      });
    }
  });
});