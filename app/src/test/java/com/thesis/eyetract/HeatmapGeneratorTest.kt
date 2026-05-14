package com.thesis.eyetract

import com.thesis.eyetract.ui.vision.GazeCoordinateBuffer
import com.thesis.eyetract.ui.vision.HeatmapGenerator
import org.junit.Assert.*
import org.junit.Test

/**
 * HeatmapGenerator unit tests.
 * Only tests computeAoiStats() — pure Kotlin math, no Android APIs.
 * Bitmap-dependent tests (generate()) are excluded because android.graphics.Bitmap
 * cannot be mocked in JUnit without Robolectric.
 * Visual heatmap output is verified manually during UAT on the Oppo A3.
 */
class HeatmapGeneratorTest {

    private fun makeSamples(
        points: List<Pair<Float, Float>>
    ): List<GazeCoordinateBuffer.GazeSample> {
        return points.mapIndexed { index, (x, y) ->
            GazeCoordinateBuffer.GazeSample(
                x = x,
                y = y,
                timestampMs = index * 100L
            )
        }
    }

    @Test
    fun testComputeAoiStatsReturnsNonEmptyList() {
        val samples = makeSamples(listOf(
            Pair(100f, 200f),
            Pair(500f, 200f),
            Pair(100f, 1000f),
            Pair(500f, 1000f)
        ))
        val stats = HeatmapGenerator.computeAoiStats(samples, 720, 1604)
        assertTrue(stats.isNotEmpty())
    }

    @Test
    fun testComputeAoiStatsReturnsFourZones() {
        val samples = makeSamples(listOf(
            Pair(100f, 200f),
            Pair(500f, 200f),
            Pair(100f, 1000f),
            Pair(500f, 1000f)
        ))
        val stats = HeatmapGenerator.computeAoiStats(samples, 720, 1604)
        assertEquals(4, stats.size)
    }

    @Test
    fun testComputeAoiStatsPercentagesSumTo100() {
        val samples = makeSamples(listOf(
            Pair(100f, 200f),
            Pair(500f, 200f),
            Pair(100f, 1000f),
            Pair(500f, 1000f)
        ))
        val stats = HeatmapGenerator.computeAoiStats(samples, 720, 1604)
        val total = stats.sumOf { it.percent }
        assertEquals(100, total)
    }

    @Test
    fun testComputeAoiStatsWithEmptySamplesReturnsEmptyList() {
        val samples = makeSamples(emptyList())
        val stats = HeatmapGenerator.computeAoiStats(samples, 720, 1604)
        assertTrue(stats.isEmpty())
    }

    @Test
    fun testComputeAoiStatsTopZoneHasHighestPercentWhenGazeCenteredTop() {
        // All gaze points in top half — top zones should dominate
        val samples = makeSamples(listOf(
            Pair(100f, 100f),
            Pair(300f, 150f),
            Pair(500f, 200f),
            Pair(200f, 300f),
            Pair(400f, 250f)
        ))
        val stats = HeatmapGenerator.computeAoiStats(samples, 720, 1604)
        val topTotal = stats
            .filter { it.label.contains("Top", ignoreCase = true) }
            .sumOf { it.percent }
        val bottomTotal = stats
            .filter { it.label.contains("Bottom", ignoreCase = true) }
            .sumOf { it.percent }
        assertTrue(
            "Top zones should have more attention than bottom when gaze is at top",
            topTotal >= bottomTotal
        )
    }

    @Test
    fun testComputeAoiStatsBottomZoneHasHighestPercentWhenGazeCenteredBottom() {
        // All gaze points in bottom half — bottom zones should dominate
        val samples = makeSamples(listOf(
            Pair(100f, 1200f),
            Pair(300f, 1300f),
            Pair(500f, 1400f),
            Pair(200f, 1100f),
            Pair(400f, 1500f)
        ))
        val stats = HeatmapGenerator.computeAoiStats(samples, 720, 1604)
        val topTotal = stats
            .filter { it.label.contains("Top", ignoreCase = true) }
            .sumOf { it.percent }
        val bottomTotal = stats
            .filter { it.label.contains("Bottom", ignoreCase = true) }
            .sumOf { it.percent }
        assertTrue(
            "Bottom zones should have more attention than top when gaze is at bottom",
            bottomTotal >= topTotal
        )
    }

    @Test
    fun testComputeAoiStatsSortedByDescendingPercent() {
        val samples = makeSamples(listOf(
            Pair(100f, 200f),  // top-left
            Pair(150f, 250f),  // top-left
            Pair(120f, 180f),  // top-left
            Pair(500f, 200f),  // top-right
            Pair(100f, 1000f)  // bottom-left
        ))
        val stats = HeatmapGenerator.computeAoiStats(samples, 720, 1604)
        // Verify sorted descending
        for (i in 0 until stats.size - 1) {
            assertTrue(
                "Stats should be sorted descending by percent",
                stats[i].percent >= stats[i + 1].percent
            )
        }
    }

    @Test
    fun testComputeAoiStatsWithSinglePoint() {
        val samples = makeSamples(listOf(Pair(100f, 200f))) // top-left
        val stats = HeatmapGenerator.computeAoiStats(samples, 720, 1604)
        assertEquals(4, stats.size)
        // Top-left should have 100%
        val topLeft = stats.find { it.label == "Top-left" }
        assertNotNull(topLeft)
        assertEquals(100, topLeft!!.percent)
    }
}