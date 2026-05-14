package com.thesis.eyetract.ui.vision

/**
 * GazeCoordinateBuffer
 * In-memory only storage for gaze coordinates during an active session.
 * Raw coordinates are NEVER written to disk — thesis data minimization requirement.
 * Buffer is purged automatically after heatmap generation.
 */
class GazeCoordinateBuffer {

    /**
     * One recorded gaze point with timestamp.
     * Timestamp is used for fixation duration calculations.
     */
    data class GazeSample(
        val x: Float,           // screen pixel X
        val y: Float,           // screen pixel Y
        val timestampMs: Long   // System.currentTimeMillis()
    )

    // The in-memory buffer — never persisted to disk
    private val buffer = mutableListOf<GazeSample>()

    // Safety cap: max samples to prevent memory overflow
    // At 15 FPS for 3 minutes = ~2700 samples max
    private val maxSamples = 5000

    /** Add a new gaze point to the buffer. */
    fun add(x: Float, y: Float) {
        if (buffer.size >= maxSamples) {
            buffer.removeAt(0) // Drop oldest if at capacity
        }
        buffer.add(GazeSample(x, y, System.currentTimeMillis()))
    }

    /** Returns a snapshot copy of all samples (safe for heatmap computation). */
    fun getSnapshot(): List<GazeSample> = buffer.toList()

    /** How many samples are currently stored. */
    fun size(): Int = buffer.size

    /** Returns true if the buffer has enough data to generate a heatmap. */
    fun hasEnoughData(): Boolean = buffer.size >= 30

    /**
     * Filters the buffer in-place, keeping only samples that match the predicate.
     * Used to remove gaze points outside the ad image bounds before heatmap generation,
     * so black bar areas (ContentScale.Fit letterboxing) don't appear in the heatmap.
     */
    fun filterInPlace(predicate: (GazeSample) -> Boolean) {
        buffer.retainAll(predicate)
    }

    /**
     * Purge all coordinates from memory.
     * Call this AFTER heatmap has been generated — never before.
     * This fulfills the data minimization requirement of R.A. 10173.
     */
    fun purge() {
        buffer.clear()
    }
}