console.log("VERTEX AI DEPLOY SAFE MODE");

const { onRequest } = require("firebase-functions/v2/https");
const corsLib = require("cors")({ origin: true });

// =============================
// SAFE IMPORT (prevents crash)
// =============================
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

// =============================
// INSIGHTS FUNCTION
// =============================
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

      // 🔴 HARD FALLBACK (prevents total crash)
      if (!model) {
        return res.status(200).json({
          summary: "AI offline (safe mode)",
          strengths: ["System running"],
          improvements: ["AI not initialized"],
          recommendations: ["Retry later"],
          score: 5,
        });
      }

      const aoiSummary = (aoiMetrics || [])
        .map((m) => `${m.zone || "Unknown"}: ${m.attentionPercent || 0}%`)
        .join(", ");

      const prompt = `
You are an advertising analyst.

Return ONLY valid JSON.

Ad: ${adMaterialId || "Unknown"}
Group: ${participantGroup || "Unknown"}
Duration: ${durationSeconds || 0}
Gaze Points: ${totalGazePoints || 0}
Top Zone: ${topZone || "N/A"}
AOI: ${aoiSummary}

Format:
{
  "summary": "",
  "strengths": [],
  "improvements": [],
  "recommendations": [],
  "score": 1
}
`;

      const result = await model.generateContent(prompt);

      const text =
        result?.response?.candidates?.[0]?.content?.parts?.[0]?.text;

      // 🔴 CRITICAL FIX: prevent crash if empty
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
          recommendations: ["Retry"],
          score: 5,
        });
      }

      clean = clean.substring(first, last + 1);

      let parsed;
      try {
        parsed = JSON.parse(clean);
      } catch (err) {
        return res.status(200).json({
          summary: "Parse failed but handled safely",
          strengths: [],
          improvements: ["JSON malformed"],
          recommendations: ["Retry"],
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