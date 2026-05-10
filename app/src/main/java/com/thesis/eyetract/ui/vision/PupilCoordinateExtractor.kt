package com.thesis.eyetract.ui.vision

import android.util.Log
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarkerResult
import kotlin.math.sqrt

object PupilCoordinateExtractor {

    private const val LEFT_IRIS_CENTER  = 468
    private const val RIGHT_IRIS_CENTER = 473

    private const val LEFT_EYE_INNER  = 133
    private const val LEFT_EYE_OUTER  = 33
    private const val RIGHT_EYE_INNER = 362
    private const val RIGHT_EYE_OUTER = 263

    private const val LEFT_EYE_TOP    = 159
    private const val LEFT_EYE_BOTTOM = 145
    private const val RIGHT_EYE_TOP   = 386
    private const val RIGHT_EYE_BOT   = 374

    private const val EAR_THRESHOLD = 0.07f
    private var earLogCounter = 0

    data class EyeCoordinates(
        val leftX: Float,
        val leftY: Float,
        val rightX: Float,
        val rightY: Float,
        val faceCenterX: Float,
        val faceCenterY: Float,
        val foreheadY: Float
    ) {
        val gazeX: Float get() = (leftX + rightX) / 2f
        val gazeY: Float get() = (leftY + rightY) / 2f
    }

    fun extract(result: FaceLandmarkerResult): EyeCoordinates? {
        val landmarks = result.faceLandmarks()
        if (landmarks.isEmpty()) return null

        val face = landmarks[0]
        if (face.size <= RIGHT_IRIS_CENTER) return null

        val ear = computeEAR(face)
        earLogCounter++
        if (earLogCounter % 20 == 0) {
            Log.d("EyeTract_EAR",
                "EAR=%.4f threshold=%.4f open=${ear >= EAR_THRESHOLD}"
                    .format(ear, EAR_THRESHOLD))
        }
        if (ear < EAR_THRESHOLD) return null

        val leftIris  = face[LEFT_IRIS_CENTER]
        val rightIris = face[RIGHT_IRIS_CENTER]

        val leftInner  = face[LEFT_EYE_INNER]
        val leftOuter  = face[LEFT_EYE_OUTER]
        val rightInner = face[RIGHT_EYE_INNER]
        val rightOuter = face[RIGHT_EYE_OUTER]
        val leftTop    = face[LEFT_EYE_TOP]
        val leftBot    = face[LEFT_EYE_BOTTOM]
        val rightTop   = face[RIGHT_EYE_TOP]
        val rightBot   = face[RIGHT_EYE_BOT]

        val leftEyeCenterX  = (leftInner.x()  + leftOuter.x())  / 2f
        val leftEyeCenterY  = (leftTop.y()     + leftBot.y())   / 2f
        val leftEyeWidth    = dist(leftInner.x(),  leftInner.y(),  leftOuter.x(),  leftOuter.y())
        val leftEyeHeight   = dist(leftTop.x(),    leftTop.y(),    leftBot.x(),    leftBot.y())

        val rightEyeCenterX = (rightInner.x() + rightOuter.x()) / 2f
        val rightEyeCenterY = (rightTop.y()    + rightBot.y())  / 2f
        val rightEyeWidth   = dist(rightInner.x(), rightInner.y(), rightOuter.x(), rightOuter.y())
        val rightEyeHeight  = dist(rightTop.x(),   rightTop.y(),   rightBot.x(),   rightBot.y())

        if (leftEyeWidth < 0.001f || leftEyeHeight < 0.001f ||
            rightEyeWidth < 0.001f || rightEyeHeight < 0.001f) return null

        val leftGazeX  = (leftIris.x()  - leftEyeCenterX)  / (leftEyeWidth  / 2f)
        val leftGazeY  = -((leftIris.y()  - leftEyeCenterY)  / (leftEyeHeight / 2f))
        val rightGazeX = (rightIris.x() - rightEyeCenterX) / (rightEyeWidth / 2f)
        val rightGazeY = -((rightIris.y() - rightEyeCenterY) / (rightEyeHeight / 2f))

        val noseTip  = face[1]
        val forehead = face[10]

        return EyeCoordinates(
            leftX       = leftGazeX,
            leftY       = leftGazeY,
            rightX      = rightGazeX,
            rightY      = rightGazeY,
            faceCenterX = noseTip.x(),
            faceCenterY = noseTip.y(),
            foreheadY   = noseTip.y() - forehead.y()
        )
    }

    private fun computeEAR(
        face: List<com.google.mediapipe.tasks.components.containers.NormalizedLandmark>
    ): Float {
        if (face.size <= RIGHT_EYE_BOT) return 1f

        val leftTop    = face[LEFT_EYE_TOP]
        val leftBot    = face[LEFT_EYE_BOTTOM]
        val rightTop   = face[RIGHT_EYE_TOP]
        val rightBot   = face[RIGHT_EYE_BOT]
        val leftInner  = face[LEFT_EYE_INNER]
        val leftOuter  = face[LEFT_EYE_OUTER]
        val rightInner = face[RIGHT_EYE_INNER]
        val rightOuter = face[RIGHT_EYE_OUTER]

        val leftVertical  = dist(leftTop.x(),    leftTop.y(),    leftBot.x(),    leftBot.y())
        val rightVertical = dist(rightTop.x(),   rightTop.y(),   rightBot.x(),   rightBot.y())
        val leftHoriz     = dist(leftInner.x(),  leftInner.y(),  leftOuter.x(),  leftOuter.y())
        val rightHoriz    = dist(rightInner.x(), rightInner.y(), rightOuter.x(), rightOuter.y())

        val leftEar  = if (leftHoriz  > 0f) leftVertical  / leftHoriz  else 0f
        val rightEar = if (rightHoriz > 0f) rightVertical / rightHoriz else 0f

        return (leftEar + rightEar) / 2f
    }

    private fun dist(x1: Float, y1: Float, x2: Float, y2: Float): Float {
        val dx = x2 - x1
        val dy = y2 - y1
        return sqrt(dx * dx + dy * dy)
    }
}