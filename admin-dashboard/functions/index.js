const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const corsLib = require("cors")({ origin: true });

const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

exports.generateInsights = onRequest(
  { secrets: [GEMINI_API_KEY] },
  async (req, res) => {
    corsLib(req, res, async () => {
      if (req.method !== "POST") {
        res.status(405).json({ error: "Method not allowed" });
        return;
      }

      const {
        adMaterialId,
        participantGroup,
        durationSeconds,
        totalGazePoints,
        topZone,
        aoiMetrics,
      } = req.body;

      if (!aoiMetrics || aoiMetrics.length === 0) {
        res.status(400).json({ error: "No AOI metrics provided" });
        return;
      }

      const aoiSummary = aoiMetrics
        .map((m) => `${m.zone}: ${m.attentionPercent}%`)
        .join(", ");

      const formatDuration = (seconds) => {
        if (!seconds) return "N/A";
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}m ${s}s`;
      };

      const prompt = `You are an expert advertising research analyst working for ADT Market Research Services in the Philippines. You are analyzing eye-tracking data from a participant who viewed an advertisement.

Session data:
- Advertisement: ${adMaterialId}
- Participant Group: ${participantGroup || "Unknown"}
- Duration: ${formatDuration(durationSeconds)}
- Total Gaze Points: ${totalGazePoints || "N/A"}
- Top Focus Zone: ${topZone || "N/A"}
- AOI Zone Attention Distribution: ${aoiSummary}

Based on this eye-tracking data, provide a structured analysis in the following JSON format exactly, no markdown, no extra text, no code blocks:
{
  "summary": "2-3 sentence overall summary of where attention was focused and what it means",
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "improvements": ["improvement suggestion 1", "improvement suggestion 2", "improvement suggestion 3"],
  "recommendations": ["actionable recommendation 1", "actionable recommendation 2", "actionable recommendation 3"],
  "score": <attention effectiveness score from 1-10 as a number>
}

Base your analysis on advertising best practices — CTAs and brand elements should be in high-attention zones, visual hierarchy should guide the eye naturally, and key messages should not be in low-attention areas. Return only the JSON object, nothing else.`;

      try {
        const genAI = new GoogleGenerativeAI(GEMINI_API_KEY.value());
        const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
        const result = await model.generateContent(prompt);
        const text = result.response.text();

        try {
          const clean = text.replace(/```json|```/g, "").trim();
          const parsed = JSON.parse(clean);
          res.status(200).json(parsed);
        } catch {
          res.status(500).json({ error: "Failed to parse AI response" });
        }
      } catch (err) {
        console.error("Gemini error:", err);
        res.status(500).json({ error: "Failed to generate insights" });
      }
    });
  }
);
exports.generateAggregatedInsights = onRequest(
  { secrets: [GEMINI_API_KEY] },
  async (req, res) => {
    corsLib(req, res, async () => {
      if (req.method !== "POST") {
        res.status(405).json({ error: "Method not allowed" });
        return;
      }

      const { adMaterialId, sessionCount, participantGroups, aggregatedMetrics } = req.body;

      if (!aggregatedMetrics || aggregatedMetrics.length === 0) {
        res.status(400).json({ error: "No aggregated metrics provided" });
        return;
      }

      const aoiSummary = aggregatedMetrics
        .map((m) => `${m.zone}: ${m.avgAttention}% average across ${m.sessionsIncluded} sessions`)
        .join(", ");

      const prompt = `You are an expert advertising research analyst working for ADT Market Research Services in the Philippines. You are analyzing aggregated eye-tracking data from multiple participants who viewed the same advertisement.

Aggregated session data:
- Advertisement: ${adMaterialId || "Unknown"}
- Total Sessions Analyzed: ${sessionCount}
- Participant Groups: ${participantGroups || "Mixed"}
- Aggregated AOI Zone Attention Distribution: ${aoiSummary}

Based on this aggregated eye-tracking data from multiple participants, provide a structured group-level analysis in the following JSON format exactly, no markdown, no extra text, no code blocks:
{
  "summary": "2-3 sentence overall summary of collective attention patterns and what they mean for the advertisement",
  "patterns": ["consistent pattern 1 observed across participants", "consistent pattern 2", "consistent pattern 3"],
  "improvements": ["group-level improvement suggestion 1", "group-level improvement suggestion 2", "group-level improvement suggestion 3"],
  "recommendations": ["actionable recommendation for the advertiser 1", "actionable recommendation 2", "actionable recommendation 3"],
  "score": <overall advertisement effectiveness score from 1-10 as a number>
}

Base your analysis on advertising best practices. Focus on patterns that appear consistently across multiple participants as these are more statistically meaningful than single-session findings. Return only the JSON object, nothing else.`;

      try {
        const genAI = new GoogleGenerativeAI(GEMINI_API_KEY.value());
        const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
        const result = await model.generateContent(prompt);
        const text = result.response.text();

        try {
          const clean = text.replace(/```json|```/g, "").trim();
          const parsed = JSON.parse(clean);
          res.status(200).json(parsed);
        } catch {
          res.status(500).json({ error: "Failed to parse AI response" });
        }
      } catch (err) {
        console.error("Gemini aggregated error:", err);
        res.status(500).json({ error: "Failed to generate aggregated insights" });
      }
    });
  }
);