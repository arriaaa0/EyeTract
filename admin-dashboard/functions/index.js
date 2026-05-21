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
      const prompt = `
You are an expert eye-tracking and advertising analytics AI.

CRITICAL RULES:
- DO NOT use subjective marketing language (e.g. "effectively", "strong", "poor", "successful")
- ONLY describe numeric AOI values
- ALWAYS base conclusions ONLY on percentages provided
- DO NOT infer emotional or marketing performance
- DO NOT use vague qualitative words — every sentence must reference a specific percentage or zone name

SCORING RULE:
- Score MUST be derived ONLY from AOI distribution:
  - High concentration (>60% in one zone) = 2–4
  - Balanced distribution = 5–7
  - No clear focus = 3–6
- NEVER assign extreme scores (1 or 10) unless data is extreme
- Score must mathematically reflect AOI distribution, not language tone

MODE:
${isComparison ? "COMPARISON (MULTI-SESSION ANALYSIS)" : "SESSION DETAIL (SINGLE SESSION ANALYSIS)"}

INPUT:

Ad: ${adMaterialId || "Unknown"}
Group: ${participantGroup || "Unknown"}

Duration: ${durationSeconds || 0}
Gaze Points: ${totalGazePoints || 0}
Top Zone: ${topZone || "N/A"}

AOI DATA:
${aoiSummary || "No AOI breakdown available"}

OUTPUT FORMAT RULES:
- Return JSON only, no markdown, no explanation outside the JSON
- summary: 2–3 sentences, numeric only, no subjective words
- strengths: list of observations tied to specific percentages
- improvements: list of zones with low attention and their exact values
- recommendations: list of data-driven suggestions referencing zone names
- score: single integer derived from AOI distribution rules above

OUTPUT JSON ONLY:
{
  "summary": "",
  "mode": "${isComparison ? "comparison" : "single"}",
  "strengths": [],
  "improvements": [],
  "recommendations": [],
  "score": 1
}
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