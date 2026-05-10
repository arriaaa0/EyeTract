package com.thesis.eyetract.ui.vision

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Matrix
import android.os.SystemClock
import androidx.camera.core.ImageProxy
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarker
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarkerResult

/**
 * FaceLandmarkerHelper
 * Wraps MediaPipe Face Landmarker (478-point detection).
 * Used by CalibrationScreen and AdViewingScreen.
 * Confidence raised to 0.75 to require full face visibility.
 */
class FaceLandmarkerHelper(
    private val context: Context,
    private val listener: LandmarkListener
) {

    interface LandmarkListener {
        fun onLandmarks(result: FaceLandmarkerResult)
        fun onNoFace()
        fun onError(error: String)
    }

    private var faceLandmarker: FaceLandmarker? = null

    init {
        setupFaceLandmarker()
    }

    private fun setupFaceLandmarker() {
        try {
            val baseOptions = BaseOptions.builder()
                .setModelAssetPath("face_landmarker.task")
                .build()

            val options = FaceLandmarker.FaceLandmarkerOptions.builder()
                .setBaseOptions(baseOptions)
                .setRunningMode(RunningMode.LIVE_STREAM)
                .setNumFaces(1)
                // Raised to 0.75 — requires full face to be clearly visible
                .setMinFaceDetectionConfidence(0.75f)
                .setMinFacePresenceConfidence(0.75f)
                .setMinTrackingConfidence(0.75f)
                .setResultListener { result, _ ->
                    if (result.faceLandmarks().isEmpty()) {
                        listener.onNoFace()
                    } else {
                        listener.onLandmarks(result)
                    }
                }
                .setErrorListener { error ->
                    listener.onError(error.message ?: "MediaPipe error")
                }
                .build()

            faceLandmarker = FaceLandmarker.createFromOptions(context, options)
        } catch (e: Exception) {
            listener.onError("Failed to initialize MediaPipe: ${e.message}")
        }
    }

    fun detectLiveStream(imageProxy: ImageProxy) {
        try {
            val bitmap = imageProxy.toBitmap()

            // FIX: The Oppo A3 front camera outputs frames at 270° rotation
            // (confirmed in Logcat: getRotationDegrees=270).
            // We must rotate FIRST, then mirror horizontally.
            // Previous code only mirrored — MediaPipe was receiving a sideways
            // face, causing X/Y axes to be swapped in landmark output.
            val rotationDegrees = imageProxy.imageInfo.rotationDegrees
            val matrix = Matrix().apply {
                postRotate(rotationDegrees.toFloat())
                // Mirror horizontally for front camera after rotation is applied
                postScale(-1f, 1f, bitmap.width / 2f, bitmap.height / 2f)
            }
            val correctedBitmap = Bitmap.createBitmap(
                bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true
            )

            val mpImage   = BitmapImageBuilder(correctedBitmap).build()
            val frameTime = SystemClock.uptimeMillis()
            faceLandmarker?.detectAsync(mpImage, frameTime)
        } catch (e: Exception) {
            listener.onError("Frame processing error: ${e.message}")
        } finally {
            imageProxy.close()
        }
    }

    fun shutdown() {
        faceLandmarker?.close()
        faceLandmarker = null
    }
}