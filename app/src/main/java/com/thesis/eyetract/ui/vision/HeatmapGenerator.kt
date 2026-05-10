package com.thesis.eyetract.ui.vision

import android.graphics.Bitmap
import android.graphics.Color
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min

object HeatmapGenerator {

    // Gaze is recorded in full screen pixel space on Oppo A3
    private const val GAZE_SCREEN_W = 720f
    private const val GAZE_SCREEN_H = 1604f

    fun generate(
        samples: List<GazeCoordinateBuffer.GazeSample>,
        width: Int,
        height: Int,
        radius: Int = 80
    ): Bitmap {
        if (samples.isEmpty()) return Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)

        val grid = Array(height) { FloatArray(width) }
        var maxDensity = 0f

        for (sample in samples) {
            // Scale gaze coords from screen space [0,720]x[0,1604] to box space [0,boxW]x[0,boxH]
            val scaledX = (sample.x / GAZE_SCREEN_W) * width
            val scaledY = (sample.y / GAZE_SCREEN_H) * height

            val cx = scaledX.toInt().coerceIn(0, width  - 1)
            val cy = scaledY.toInt().coerceIn(0, height - 1)

            val x0 = max(0, cx - radius)
            val x1 = min(width  - 1, cx + radius)
            val y0 = max(0, cy - radius)
            val y1 = min(height - 1, cy + radius)

            for (y in y0..y1) {
                for (x in x0..x1) {
                    val dx = (x - cx).toFloat() / radius
                    val dy = (y - cy).toFloat() / radius
                    val dist2 = dx * dx + dy * dy
                    if (dist2 <= 1f) {
                        val weight = exp((-dist2 * 3.0).toFloat().toDouble()).toFloat()
                        grid[y][x] += weight
                        if (grid[y][x] > maxDensity) maxDensity = grid[y][x]
                    }
                }
            }
        }

        if (maxDensity == 0f) return Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)

        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        for (y in 0 until height) {
            for (x in 0 until width) {
                val norm = grid[y][x] / maxDensity
                if (norm > 0.01f) {
                    bitmap.setPixel(x, y, densityToColor(norm))
                }
            }
        }
        return bitmap
    }

    private fun densityToColor(norm: Float): Int {
        val alpha = (min(norm * 2f, 1f) * 200).toInt()
        return when {
            norm < 0.25f -> {
                val t = norm / 0.25f
                Color.argb(alpha, 0, (t * 255).toInt(), 255)
            }
            norm < 0.5f -> {
                val t = (norm - 0.25f) / 0.25f
                Color.argb(alpha, 0, 255, (255 * (1f - t)).toInt())
            }
            norm < 0.75f -> {
                val t = (norm - 0.5f) / 0.25f
                Color.argb(alpha, (t * 255).toInt(), 255, 0)
            }
            else -> {
                val t = (norm - 0.75f) / 0.25f
                Color.argb(alpha, 255, (255 * (1f - t)).toInt(), 0)
            }
        }
    }

    fun computeAoiStats(
        samples: List<GazeCoordinateBuffer.GazeSample>,
        width: Int,
        height: Int
    ): List<AoiResult> {
        if (samples.isEmpty()) return emptyList()

        val midX = width  / 2f
        val midY = height / 2f

        var topLeft     = 0
        var topRight    = 0
        var bottomLeft  = 0
        var bottomRight = 0

        // Scale gaze to box space before AOI bucketing
        for (s in samples) {
            val sx = (s.x / GAZE_SCREEN_W) * width
            val sy = (s.y / GAZE_SCREEN_H) * height
            when {
                sx < midX && sy < midY  -> topLeft++
                sx >= midX && sy < midY -> topRight++
                sx < midX && sy >= midY -> bottomLeft++
                else                    -> bottomRight++
            }
        }

        val total = samples.size.toFloat()
        return listOf(
            AoiResult("Top-left",     (topLeft     / total * 100).toInt()),
            AoiResult("Top-right",    (topRight    / total * 100).toInt()),
            AoiResult("Bottom-left",  (bottomLeft  / total * 100).toInt()),
            AoiResult("Bottom-right", (bottomRight / total * 100).toInt())
        ).sortedByDescending { it.percent }
    }

    data class AoiResult(val label: String, val percent: Int)
}