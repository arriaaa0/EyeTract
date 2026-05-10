package com.thesis.eyetract.ui.vision

class GazePredictor(
    private val calibrationManager: CalibrationManager
) {
    private val smoothingAlpha = 0.6f
    private var smoothedX: Float? = null
    private var smoothedY: Float? = null

    data class GazePoint(val x: Float, val y: Float)

    fun predict(
        rawX: Float, rawY: Float,
        faceX: Float, faceY: Float,
        foreheadY: Float
    ): GazePoint? {
        val predicted = calibrationManager.predict(rawX, rawY, faceX, faceY, foreheadY)
            ?: return null

        val (predX, predYRaw) = predicted

        // Clamp predicted Y to screen range
        val predY = predYRaw.coerceIn(0f, calibrationManager.screenHeight)

        smoothedX = if (smoothedX == null) predX
        else smoothingAlpha * predX + (1f - smoothingAlpha) * smoothedX!!

        smoothedY = if (smoothedY == null) predY
        else smoothingAlpha * predY + (1f - smoothingAlpha) * smoothedY!!

        return GazePoint(smoothedX!!, smoothedY!!)
    }

    fun resetSmoothing() {
        smoothedX = null
        smoothedY = null
    }
}