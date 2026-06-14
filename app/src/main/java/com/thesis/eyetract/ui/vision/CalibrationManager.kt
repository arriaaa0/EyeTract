package com.thesis.eyetract.ui.vision

import android.util.Log
import kotlin.math.absoluteValue
import kotlin.math.pow

class CalibrationManager {

    var screenWidth: Float = 720f
    var screenHeight: Float = 1604f

    private var coefX: FloatArray? = null
    private var coefY: FloatArray? = null

    private val calibrationSamples = mutableListOf<Sample>()

    data class Sample(
        val rawX: Float,
        val rawY: Float,
        val screenX: Float,
        val screenY: Float,
        val dotIndex: Int = -1   // which calibration dot this sample belongs to
    )

    fun setScreenSize(w: Float, h: Float) {
        screenWidth = w
        screenHeight = h
        Log.d("EyeTract_Cal", "Screen size set: $screenWidth x $screenHeight")
    }

    fun addSample(
        rawX: Float, rawY: Float, faceX: Float,
        faceY: Float, foreheadY: Float,
        screenX: Float, screenY: Float,
        dotIndex: Int = -1
    ) {
        // faceX, faceY, foreheadY ignored — narrow ranges cause coefficient explosion
        calibrationSamples.add(Sample(rawX, rawY, screenX, screenY, dotIndex))
    }

    // Removes all samples belonging to a specific dot.
    // Called when a dot is aborted (face lost mid-collection) so the partial
    // samples don't pollute the regression when the dot is retried.
    fun purgeSamplesForDot(dotIndex: Int) {
        val before = calibrationSamples.size
        calibrationSamples.removeAll { it.dotIndex == dotIndex }
        val removed = before - calibrationSamples.size
        Log.d("EyeTract_Cal", "purgeSamplesForDot($dotIndex): removed $removed samples, total now ${calibrationSamples.size}")
    }

    fun sampleCount(): Int = calibrationSamples.size

    fun reset() {
        calibrationSamples.clear()
        coefX = null
        coefY = null
        Log.d("EyeTract_Cal", "Calibration reset")
    }

    fun isCalibrated(): Boolean = coefX != null && coefY != null

    fun getCoefXString(): String = coefX?.joinToString(",") ?: ""

    fun getCoefYString(): String = coefY?.joinToString(",") ?: ""

    fun getCalibrationSampleCount(): Int = calibrationSamples.size


    fun predict(
        rawX: Float, rawY: Float,
        faceX: Float, faceY: Float,
        foreheadY: Float
    ): Pair<Float, Float>? {
        val cx = coefX ?: return null
        val cy = coefY ?: return null

        // 6-term polynomial: [rawX, rawY, rawX*rawY, rawX², rawY², 1]
        val features = floatArrayOf(
            rawX,
            rawY,
            rawX * rawY,
            rawX.pow(2),
            rawY.pow(2),
            1f
        )

        var predX = 0f
        var predY = 0f
        for (i in features.indices) {
            predX += cx[i] * features[i]
            predY += cy[i] * features[i]
        }

        val clampedX = predX.coerceIn(0f, screenWidth)
        val clampedY = predY.coerceIn(0f, screenHeight)

        return clampedX to clampedY
    }

    fun computeCalibration(): Boolean {
        val filteredSamples = removeOutliers(calibrationSamples)

        if (filteredSamples.size < 6) {
            Log.w("EyeTract_Cal", "Not enough samples after outlier removal: ${filteredSamples.size} < 6")
            return false
        }

        val nTerms = 6
        val featureMatrix = Array(filteredSamples.size) { FloatArray(nTerms) }
        val screenXVector = FloatArray(filteredSamples.size)
        val screenYVector = FloatArray(filteredSamples.size)

        for ((i, sample) in filteredSamples.withIndex()) {
            featureMatrix[i] = floatArrayOf(
                sample.rawX,
                sample.rawY,
                sample.rawX * sample.rawY,
                sample.rawX.pow(2),
                sample.rawY.pow(2),
                1f
            )
            screenXVector[i] = sample.screenX
            screenYVector[i] = sample.screenY
        }

        // Diagnostic ranges
        val minRawX = filteredSamples.minOf { it.rawX }
        val maxRawX = filteredSamples.maxOf { it.rawX }
        val minRawY = filteredSamples.minOf { it.rawY }
        val maxRawY = filteredSamples.maxOf { it.rawY }
        val rangeX = maxRawX - minRawX
        val rangeY = maxRawY - minRawY

        Log.d("EyeTract_Cal", "Input Ranges -> X: [${"%.4f".format(minRawX)}, ${"%.4f".format(maxRawX)}] (range=${"%.4f".format(rangeX)}), Y: [${"%.4f".format(minRawY)}, ${"%.4f".format(maxRawY)}] (range=${"%.4f".format(rangeY)})")

        if (rangeY < 0.05f) {
            Log.w("EyeTract_Cal", "WARNING: Vertical eye range is small (${"%.4f".format(rangeY)}). Y accuracy may be reduced. Ask participant to look more deliberately at top/bottom dots.")
        }

        return try {
            val newCoefX = solveNormalEquations(featureMatrix, screenXVector)
            val newCoefY = solveNormalEquations(featureMatrix, screenYVector)

            val instabilityThreshold = 500000f
            val maxCX = newCoefX.maxOf { it.absoluteValue }
            val maxCY = newCoefY.maxOf { it.absoluteValue }

            if (maxCX > instabilityThreshold || maxCY > instabilityThreshold) {
                Log.w("EyeTract_Cal", "REJECTED: Unstable coefficients. MaxCX=${"%.0f".format(maxCX)}, MaxCY=${"%.0f".format(maxCY)} (Limit=$instabilityThreshold)")
                Log.d("EyeTract_Cal", "CoefX: ${newCoefX.joinToString { "%.1f".format(it) }}")
                Log.d("EyeTract_Cal", "CoefY: ${newCoefY.joinToString { "%.1f".format(it) }}")
                return false
            }

            coefX = newCoefX
            coefY = newCoefY

            Log.d("EyeTract_Cal", "Calibration SUCCESS. Samples: ${filteredSamples.size}")
            Log.d("EyeTract_Cal", "CoefX: ${coefX!!.joinToString { "%.1f".format(it) }}")
            Log.d("EyeTract_Cal", "CoefY: ${coefY!!.joinToString { "%.1f".format(it) }}")
            true

        } catch (e: Exception) {
            Log.e("EyeTract_Cal", "Calibration exception: ${e.message}")
            false
        }
    }

    private fun removeOutliers(samples: List<Sample>): List<Sample> {
        if (samples.size < 10) return samples

        // ── Step 1: per-dot filtering at 2.5× IQR ────────────────────────────
        // Kills blink spikes and sudden face-slip values within a single dot
        // (e.g. rawY=0.32 when the rest of the dot sits around 0.02)
        val perDotFiltered: List<Sample> = if (samples.any { it.dotIndex >= 0 }) {
            samples.groupBy { it.dotIndex }.flatMap { (dotIdx, dotSamples) ->
                if (dotSamples.size < 4) {
                    Log.d("EyeTract_Cal", "dot=$dotIdx: too few samples for per-dot filter, keeping all")
                    return@flatMap dotSamples
                }

                fun iqrFences(values: List<Float>, multiplier: Float): Pair<Float, Float> {
                    val sorted = values.sorted()
                    val q1 = sorted[(sorted.size * 0.25).toInt()]
                    val q3 = sorted[(sorted.size * 0.75).toInt()]
                    val iqr = q3 - q1
                    return (q1 - multiplier * iqr) to (q3 + multiplier * iqr)
                }

                val (loX, hiX) = iqrFences(dotSamples.map { it.rawX }, 2.5f)
                val (loY, hiY) = iqrFences(dotSamples.map { it.rawY }, 2.5f)

                val kept = dotSamples.filter { it.rawX in loX..hiX && it.rawY in loY..hiY }
                val removed = dotSamples.size - kept.size
                if (removed > 0) {
                    Log.d("EyeTract_Cal", "dot=$dotIdx: per-dot filter removed $removed/${dotSamples.size} samples (rawY fence [${"%.4f".format(loY)}, ${"%.4f".format(hiY)}])")
                }
                kept
            }
        } else {
            samples
        }

        // ── Step 2: global 1.5× IQR (standard Tukey) on per-dot-cleaned data ─
        // Catches any remaining cross-dot anomalies
        fun globalFences(values: List<Float>): Pair<Float, Float> {
            if (values.isEmpty()) return 0f to 0f
            val sorted = values.sorted()
            val q1 = sorted[(sorted.size * 0.25).toInt()]
            val q3 = sorted[(sorted.size * 0.75).toInt()]
            val iqr = q3 - q1
            return (q1 - 1.5f * iqr) to (q3 + 1.5f * iqr)
        }

        val (lowX, highX) = globalFences(perDotFiltered.map { it.rawX })
        val (lowY, highY) = globalFences(perDotFiltered.map { it.rawY })

        val finalFiltered = perDotFiltered.filter {
            it.rawX in lowX..highX && it.rawY in lowY..highY
        }

        val globalRemoved = perDotFiltered.size - finalFiltered.size
        if (globalRemoved > 0) {
            Log.d("EyeTract_Cal", "Global filter removed $globalRemoved/${perDotFiltered.size} samples")
        }

        return finalFiltered
    }

    private fun solveNormalEquations(X: Array<FloatArray>, y: FloatArray): FloatArray {
        val m = X.size
        val n = X[0].size
        val XtX = Array(n) { FloatArray(n) }
        val Xty = FloatArray(n)

        for (i in 0 until n) {
            for (j in 0 until n) {
                for (k in 0 until m) {
                    XtX[i][j] += X[k][i] * X[k][j]
                }
            }
            for (k in 0 until m) {
                Xty[i] += X[k][i] * y[k]
            }
        }

        val coef = FloatArray(n)
        val A = XtX.map { it.copyOf() }.toTypedArray()
        val b = Xty.copyOf()

        // Gaussian elimination with partial pivoting
        for (i in 0 until n) {
            var maxRow = i
            for (k in i + 1 until n) {
                if (A[k][i].absoluteValue > A[maxRow][i].absoluteValue) maxRow = k
            }
            val temp = A[i]; A[i] = A[maxRow]; A[maxRow] = temp
            val t = b[i]; b[i] = b[maxRow]; b[maxRow] = t

            if (A[i][i].absoluteValue < 1e-18) continue

            for (k in i + 1 until n) {
                val factor = A[k][i] / A[i][i]
                for (j in i until n) A[k][j] -= factor * A[i][j]
                b[k] -= factor * b[i]
            }
        }

        // Back substitution
        for (i in n - 1 downTo 0) {
            var sum = 0f
            for (j in i + 1 until n) sum += A[i][j] * coef[j]
            coef[i] = if (A[i][i].absoluteValue > 1e-18) {
                (b[i] - sum) / A[i][i]
            } else {
                0f
            }
        }

        return coef
    }
}