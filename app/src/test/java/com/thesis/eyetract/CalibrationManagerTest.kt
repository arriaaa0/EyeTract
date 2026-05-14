package com.thesis.eyetract

import com.thesis.eyetract.ui.vision.CalibrationManager
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class CalibrationManagerTest {

    private lateinit var manager: CalibrationManager

    @Before
    fun setup() {
        manager = CalibrationManager()
        manager.setScreenSize(720f, 1604f)
    }

    @Test
    fun testIsNotCalibratedInitially() {
        assertFalse(manager.isCalibrated())
    }

    @Test
    fun testSampleCountStartsAtZero() {
        assertEquals(0, manager.sampleCount())
    }

    @Test
    fun testAddSampleIncreasesSampleCount() {
        manager.addSample(0.1f, 0.1f, 0.5f, 0.6f, 0.15f, 108f, 240f, 0)
        manager.addSample(0.2f, 0.1f, 0.5f, 0.6f, 0.15f, 612f, 240f, 1)
        assertEquals(2, manager.sampleCount())
    }

    @Test
    fun testResetClearsSamples() {
        manager.addSample(0.1f, 0.1f, 0.5f, 0.6f, 0.15f, 108f, 240f, 0)
        manager.reset()
        assertEquals(0, manager.sampleCount())
        assertFalse(manager.isCalibrated())
    }

    @Test
    fun testPurgeSamplesForDotRemovesCorrectSamples() {
        manager.addSample(0.1f, 0.1f, 0.5f, 0.6f, 0.15f, 108f, 240f, 0)
        manager.addSample(0.2f, 0.1f, 0.5f, 0.6f, 0.15f, 612f, 240f, 1)
        manager.addSample(0.1f, 0.2f, 0.5f, 0.6f, 0.15f, 108f, 1363f, 2)
        manager.purgeSamplesForDot(1)
        assertEquals(2, manager.sampleCount())
    }

    @Test
    fun testComputeCalibrationFailsWithTooFewSamples() {
        manager.addSample(0.1f, 0.1f, 0.5f, 0.6f, 0.15f, 108f, 240f, 0)
        manager.addSample(0.2f, 0.1f, 0.5f, 0.6f, 0.15f, 612f, 240f, 1)
        val result = manager.computeCalibration()
        assertFalse(result)
        assertFalse(manager.isCalibrated())
    }

    @Test
    fun testComputeCalibrationSucceedsWithSufficientSamples() {
        // Add synthetic samples covering all 9 dot positions
        // with distinct rawX and faceY values per dot
        val dots = listOf(
            Triple(0.15f, 0.15f, 0.58f), // dot 0 — top left
            Triple(0.85f, 0.15f, 0.58f), // dot 1 — top right
            Triple(0.15f, 0.85f, 0.67f), // dot 2 — bottom left
            Triple(0.85f, 0.85f, 0.67f), // dot 3 — bottom right
            Triple(0.50f, 0.15f, 0.58f), // dot 4 — top center
            Triple(0.50f, 0.85f, 0.67f), // dot 5 — bottom center
            Triple(0.15f, 0.50f, 0.62f), // dot 6 — middle left
            Triple(0.85f, 0.50f, 0.62f), // dot 7 — middle right
            Triple(0.50f, 0.50f, 0.62f)  // dot 8 — center
        )
        val screenTargets = listOf(
            Pair(108f, 240f), Pair(612f, 240f),
            Pair(108f, 1363f), Pair(612f, 1363f),
            Pair(360f, 240f), Pair(360f, 1363f),
            Pair(108f, 802f), Pair(612f, 802f),
            Pair(360f, 802f)
        )
        dots.forEachIndexed { dotIndex, (rawX, rawY, faceY) ->
            val (screenX, screenY) = screenTargets[dotIndex]
            repeat(10) { s ->
                // Add small variation per sample to avoid singular matrix
                val noise = s * 0.001f
                manager.addSample(
                    rawX + noise, rawY + noise,
                    0.5f, faceY + noise,
                    0.15f,
                    screenX, screenY,
                    dotIndex
                )
            }
        }
        val result = manager.computeCalibration()
        assertTrue(result)
        assertTrue(manager.isCalibrated())
    }

    @Test
    fun testPredictReturnsNullBeforeCalibration() {
        val result = manager.predict(0.1f, 0.1f, 0.5f, 0.62f, 0.15f)
        assertNull(result)
    }

    @Test
    fun testPredictReturnsPairAfterCalibration() {
        // Use same synthetic data as calibration test
        val dots = listOf(
            Triple(0.15f, 0.15f, 0.58f),
            Triple(0.85f, 0.15f, 0.58f),
            Triple(0.15f, 0.85f, 0.67f),
            Triple(0.85f, 0.85f, 0.67f),
            Triple(0.50f, 0.15f, 0.58f),
            Triple(0.50f, 0.85f, 0.67f),
            Triple(0.15f, 0.50f, 0.62f),
            Triple(0.85f, 0.50f, 0.62f),
            Triple(0.50f, 0.50f, 0.62f)
        )
        val screenTargets = listOf(
            Pair(108f, 240f), Pair(612f, 240f),
            Pair(108f, 1363f), Pair(612f, 1363f),
            Pair(360f, 240f), Pair(360f, 1363f),
            Pair(108f, 802f), Pair(612f, 802f),
            Pair(360f, 802f)
        )
        dots.forEachIndexed { dotIndex, (rawX, rawY, faceY) ->
            val (screenX, screenY) = screenTargets[dotIndex]
            repeat(10) { s ->
                val noise = s * 0.001f
                manager.addSample(
                    rawX + noise, rawY + noise,
                    0.5f, faceY + noise,
                    0.15f,
                    screenX, screenY,
                    dotIndex
                )
            }
        }
        manager.computeCalibration()
        val result = manager.predict(0.5f, 0.5f, 0.5f, 0.62f, 0.15f)
        assertNotNull(result)
    }

    @Test
    fun testPredictOutputClampedToScreenBounds() {
        // Same synthetic calibration
        val dots = listOf(
            Triple(0.15f, 0.15f, 0.58f),
            Triple(0.85f, 0.15f, 0.58f),
            Triple(0.15f, 0.85f, 0.67f),
            Triple(0.85f, 0.85f, 0.67f),
            Triple(0.50f, 0.15f, 0.58f),
            Triple(0.50f, 0.85f, 0.67f),
            Triple(0.15f, 0.50f, 0.62f),
            Triple(0.85f, 0.50f, 0.62f),
            Triple(0.50f, 0.50f, 0.62f)
        )
        val screenTargets = listOf(
            Pair(108f, 240f), Pair(612f, 240f),
            Pair(108f, 1363f), Pair(612f, 1363f),
            Pair(360f, 240f), Pair(360f, 1363f),
            Pair(108f, 802f), Pair(612f, 802f),
            Pair(360f, 802f)
        )
        dots.forEachIndexed { dotIndex, (rawX, rawY, faceY) ->
            val (screenX, screenY) = screenTargets[dotIndex]
            repeat(10) { s ->
                val noise = s * 0.001f
                manager.addSample(
                    rawX + noise, rawY + noise,
                    0.5f, faceY + noise,
                    0.15f,
                    screenX, screenY,
                    dotIndex
                )
            }
        }
        manager.computeCalibration()
        // Feed extreme input values — output should still be clamped to screen
        val result = manager.predict(99f, 99f, 0.5f, 0.99f, 0.15f)
        assertNotNull(result)
        result?.let { (x, y) ->
            assertTrue("X should be within screen bounds", x >= 0f && x <= 720f)
            assertTrue("Y should be within screen bounds", y >= 0f && y <= 1604f)
        }
    }

    @Test
    fun testSetScreenSizeUpdatesCorrectly() {
        manager.setScreenSize(1080f, 1920f)
        assertEquals(1080f, manager.screenWidth, 0.001f)
        assertEquals(1920f, manager.screenHeight, 0.001f)
    }
}