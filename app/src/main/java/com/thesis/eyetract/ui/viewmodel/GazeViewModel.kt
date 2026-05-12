package com.thesis.eyetract.ui.viewmodel

import android.app.Application
import android.util.Log
import androidx.camera.core.ImageProxy
import androidx.lifecycle.AndroidViewModel
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarkerResult
import com.thesis.eyetract.ui.vision.CalibrationManager
import com.thesis.eyetract.ui.vision.FaceLandmarkerHelper
import com.thesis.eyetract.ui.vision.GazeCoordinateBuffer
import com.thesis.eyetract.ui.vision.GazePredictor
import com.thesis.eyetract.ui.vision.PupilCoordinateExtractor
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

class GazeViewModel(application: Application) : AndroidViewModel(application),
    FaceLandmarkerHelper.LandmarkListener {

    private val calibrationManager = CalibrationManager()
    private val gazePredictor      = GazePredictor(calibrationManager)
    val gazeBuffer                 = GazeCoordinateBuffer()
    private var faceLandmarker: FaceLandmarkerHelper? = null

    // Controls whether onLandmarks() adds points to gazeBuffer.
    // Set to true after gaze settle delay in AdViewingScreen.
    // Set to false when AdViewingScreen disposes.
    @Volatile var gazeRecordingActive: Boolean = false

    private val _gazePoint = MutableStateFlow<GazePredictor.GazePoint?>(null)
    val gazePoint: StateFlow<GazePredictor.GazePoint?> = _gazePoint

    private val _faceDetected = MutableStateFlow(false)
    val faceDetected: StateFlow<Boolean> = _faceDetected

    private val _isCalibrated = MutableStateFlow(false)
    val isCalibrated: StateFlow<Boolean> = _isCalibrated

    private val _calibrationSampleCount = MutableStateFlow(0)
    val calibrationSampleCount: StateFlow<Int> = _calibrationSampleCount

    private val _errorMessage = MutableStateFlow<String?>(null)
    val errorMessage: StateFlow<String?> = _errorMessage

    @Volatile
    private var lastEyeCoords: PupilCoordinateExtractor.EyeCoordinates? = null

    private var logCounter = 0

    fun hasEyeCoords(): Boolean = lastEyeCoords != null

    fun getGazeSnapshot(): List<GazeCoordinateBuffer.GazeSample> = gazeBuffer.getSnapshot()

    fun initializeFaceLandmarker() {
        if (faceLandmarker != null) return
        faceLandmarker = FaceLandmarkerHelper(getApplication(), this)
    }

    fun setCalibrationScreenSize(w: Float, h: Float) {
        calibrationManager.setScreenSize(w, h)
    }

    fun processFrame(imageProxy: ImageProxy) {
        faceLandmarker?.detectLiveStream(imageProxy)
    }

    override fun onLandmarks(result: FaceLandmarkerResult) {
        val coords = PupilCoordinateExtractor.extract(result)

        if (coords == null) {
            _faceDetected.value = false
            _gazePoint.value    = null
            gazePredictor.resetSmoothing()
            return
        }

        _faceDetected.value = true
        lastEyeCoords = coords

        if (calibrationManager.isCalibrated()) {
            val gaze = gazePredictor.predict(
                coords.gazeX, coords.gazeY,
                coords.faceCenterX, coords.faceCenterY,
                coords.foreheadY
            )
            _gazePoint.value = gaze
            gaze?.let {
                logCounter++
                if (logCounter % 15 == 0) {
                    Log.d("EyeTract",
                        "raw=(%.3f, %.3f) face=(%.3f, %.3f) forehead=%.3f predicted=(%.0f, %.0f)".format(
                            coords.gazeX, coords.gazeY,
                            coords.faceCenterX, coords.faceCenterY,
                            coords.foreheadY,
                            it.x, it.y
                        )
                    )
                }
                // Only add to buffer when AdViewingScreen has enabled recording
                if (gazeRecordingActive) {
                    gazeBuffer.add(it.x, it.y)
                }
            }
        }
    }

    override fun onNoFace() {
        _faceDetected.value = false
        _gazePoint.value    = null
        gazePredictor.resetSmoothing()
    }

    override fun onError(error: String) {
        _errorMessage.value = error
        Log.e("EyeTract", "MediaPipe error: $error")
    }

    fun computeCalibration(): Boolean {
        Log.d("EyeTract_Cal", "computeCalibration called, samples=${calibrationManager.sampleCount()}")
        val success = calibrationManager.computeCalibration()
        _isCalibrated.value = success
        Log.d("EyeTract_Cal", "Calibration result: success=$success samples=${calibrationManager.sampleCount()}")
        return success
    }

    fun recordCalibrationSample(screenX: Float, screenY: Float, dotIndex: Int = -1) {
        val coords = lastEyeCoords ?: run {
            Log.w("EyeTract_Cal", "recordCalibrationSample skipped — lastEyeCoords is null")
            return
        }
        Log.d("EyeTract_Cal",
            "sample raw=(${coords.gazeX}, ${coords.gazeY}) " +
                    "face=(${coords.faceCenterX}, ${coords.faceCenterY}) " +
                    "forehead=${coords.foreheadY} " +
                    "screen=($screenX, $screenY)"
        )
        calibrationManager.addSample(
            coords.gazeX, coords.gazeY,
            coords.faceCenterX, coords.faceCenterY,
            coords.foreheadY,
            screenX, screenY,
            dotIndex
        )
        _calibrationSampleCount.value = calibrationManager.sampleCount()
    }

    fun purgeSamplesForDot(dotIndex: Int) {
        calibrationManager.purgeSamplesForDot(dotIndex)
        _calibrationSampleCount.value = calibrationManager.sampleCount()
    }

    fun resetCalibration() {
        calibrationManager.reset()
        gazePredictor.resetSmoothing()
        gazeBuffer.purge()
        _isCalibrated.value           = false
        _calibrationSampleCount.value = 0
        _gazePoint.value              = null
        logCounter                    = 0
    }

    fun purgeGazeBuffer() {
        gazeBuffer.purge()
    }

    fun filterGazeToAdBounds(adLeft: Float, adTop: Float, adRight: Float, adBottom: Float) {
        gazeBuffer.filterInPlace { sample ->
            sample.x >= adLeft && sample.x <= adRight &&
                    sample.y >= adTop  && sample.y <= adBottom
        }
        Log.d("EyeTract", "filterGazeToAdBounds: kept ${gazeBuffer.size()} points within ad rect " +
                "[${adLeft.toInt()},${adTop.toInt()}] → [${adRight.toInt()},${adBottom.toInt()}]")
    }

    override fun onCleared() {
        super.onCleared()
        faceLandmarker?.shutdown()
        gazeBuffer.purge()
    }
}