console.log("VERTEX AI DEPLOY 2026-05-19");

const { onRequest } = require("firebase-functions/v2/https");
const corsLib = require("cors")({ origin: true });

const { VertexAI } = require("@google-cloud/vertexai");

// Vertex AI client
const vertexAI = new VertexAI({
  project: "eyetract",
  location: "us-central1",
});

// ✅ FIXED MODEL (correct Vertex format)
const model = vertexAI.getGenerativeModel({
  model: "gemini-2.5-flash",
});

exports.generateInsights = onRequest(async (req, res) => {
  corsLib(req, res, async () => {
    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    try {
      const {
        adMaterialId,
        participantGroup,
        durationSeconds,
        totalGazePoints,
        topZone,
        aoiMetrics,
      } = req.body;

      if (!aoiMetrics || aoiMetrics.length === 0) {
        return res.status(400).json({ error: "No AOI metrics provided" });
      }

      const aoiSummary = aoiMetrics
        .map((m) => `${m.zone}: ${m.attentionPercent}%`)
        .join(", ");

      // =========================
      // STEP 6: FIXED PROMPT (STRICT JSON RULES)
      // =========================
      const prompt = `
You are an expert advertising research analyst.

Analyze this eye-tracking data:

Ad: ${adMaterialId}
Group: ${participantGroup || "Unknown"}
Duration: ${durationSeconds || 0}s
Gaze Points: ${totalGazePoints || 0}
Top Zone: ${topZone || "N/A"}
AOI: ${aoiSummary}

Return ONLY raw JSON.
Do not use markdown.
Do not use code blocks.
Do not explain anything.

Format:
{
  "summary": "...",
  "strengths": ["...", "...", "..."],
  "improvements": ["...", "...", "..."],
  "recommendations": ["...", "...", "..."],
  "score": 1
}
      `;

      // =========================
      // STEP 7: CALL MODEL
      // =========================
      const result = await model.generateContent(prompt);

      const response = result.response;

      const text =
        response.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text) {
        throw new Error("Empty Vertex response text");
      }

      console.log("VERTEX RAW:", text);

      if (!text) {
        throw new Error("Empty Vertex response");
      }

      // =========================
      // STEP 8: CLEAN RESPONSE SAFELY
      // =========================
      let clean = text.replace(/```.*?```/gs, "").trim();

      const first = clean.indexOf("{");
      const last = clean.lastIndexOf("}");

      if (first !== -1 && last !== -1) {
        clean = clean.substring(first, last + 1);
      }

      // =========================
      // STEP 9: PARSE SAFELY (NO CRASHES)
      // =========================
      let parsed;
      try {
        parsed = JSON.parse(clean);
      } catch (err) {
        console.error("Invalid JSON from model:", clean);
        throw new Error("Model returned invalid JSON");
      }

      return res.status(200).json(parsed);
    } catch (err) {
      console.error("VERTEX ERROR:", err);
      return res.status(500).json({
        error: "Vertex AI failed",
        details: err.message,
      });
    }
  });
});