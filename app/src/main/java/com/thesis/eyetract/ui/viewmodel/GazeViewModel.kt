package com.thesis.eyetract.ui.viewmodel

import android.app.Application
import android.content.Context
import android.graphics.Bitmap
import android.util.Log
import androidx.camera.core.ImageProxy
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.firestore.ktx.firestore
import com.google.firebase.ktx.Firebase
import com.google.firebase.storage.ktx.storage
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarkerResult
import com.thesis.eyetract.BuildConfig
import com.thesis.eyetract.data.DatabaseHelper
import com.thesis.eyetract.ui.vision.CalibrationManager
import com.thesis.eyetract.ui.vision.FaceLandmarkerHelper
import com.thesis.eyetract.ui.vision.GazeCoordinateBuffer
import com.thesis.eyetract.ui.vision.GazePredictor
import com.thesis.eyetract.ui.vision.HeatmapGenerator
import com.thesis.eyetract.ui.vision.PupilCoordinateExtractor
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.io.File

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

    /**
     * Saves session data to SQLCipher and syncs to Firebase.
     * Uses viewModelScope so navigation away from HeatmapResultScreen
     * does NOT cancel this coroutine — fixes the coroutine scope cancellation bug.
     */
    fun saveAndSync(
        context: Context,
        sessionId: String,
        adMaterialId: String,
        durationInt: Int,
        gazeSampleSize: Int,
        topZone: String,
        aoiStats: List<HeatmapGenerator.AoiResult>,
        heatmapBitmap: Bitmap?,
        onSuccess: () -> Unit,
        onError: (String) -> Unit
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val db = DatabaseHelper.getInstance(context, BuildConfig.DB_PASSWORD)
                val dateStr = SimpleDateFormat(
                    "yyyy-MM-dd HH:mm:ss", Locale.getDefault()
                ).format(Date())

                // Determine participant group from sessionId prefix
                val group = when {
                    sessionId.startsWith("LZD") -> "Group A"
                    sessionId.startsWith("CVG") -> "Group B"
                    sessionId.startsWith("MCD") -> "Group C"
                    else -> "Unknown"
                }

                val zone1 = aoiStats.getOrNull(0)
                val zone2 = aoiStats.getOrNull(1)
                val zone3 = aoiStats.getOrNull(2)
                val zone4 = aoiStats.getOrNull(3)
                val storagePath = "heatmaps/$sessionId.png"

                // ── Step 1: Save SESSION to SQLCipher ──────────────────────
                db.insertSession(
                    sessionId          = sessionId,
                    participantCode    = sessionId,
                    adMaterialId       = adMaterialId,
                    participantGroup   = group,
                    dateConducted      = dateStr,
                    durationSeconds    = durationInt,
                    totalGazePoints    = gazeSampleSize,
                    calibrationSuccess = 1
                )
                Log.d("EyeTract_Sync", "SESSION saved to SQLCipher: $sessionId")

                // ── Step 2: Save HEATMAP_OUTPUT to SQLCipher ──────────────
                db.insertHeatmapOutput(
                    sessionId           = sessionId,
                    topZone             = topZone,
                    zone1Label          = zone1?.label ?: "",
                    zone1Percent        = zone1?.percent ?: 0,
                    zone2Label          = zone2?.label ?: "",
                    zone2Percent        = zone2?.percent ?: 0,
                    zone3Label          = zone3?.label ?: "",
                    zone3Percent        = zone3?.percent ?: 0,
                    zone4Label          = zone4?.label ?: "",
                    zone4Percent        = zone4?.percent ?: 0,
                    firebaseStoragePath = storagePath
                )
                Log.d("EyeTract_Sync", "HEATMAP_OUTPUT saved to SQLCipher: $sessionId")

                // ── Step 3: Upload heatmap PNG to Firebase Storage ─────────
                if (heatmapBitmap != null) {
                    val baos = ByteArrayOutputStream()
                    heatmapBitmap.compress(Bitmap.CompressFormat.PNG, 100, baos)
                    val imageBytes = baos.toByteArray()
                    val storageRef = Firebase.storage.reference.child(storagePath)
                    storageRef.putBytes(imageBytes).await()
                    Log.d("EyeTract_Sync", "Heatmap PNG uploaded to Firebase Storage: $storagePath")
                } else {
                    Log.d("EyeTract_Sync", "No heatmap bitmap — skipping Storage upload")
                }

                // ── Step 4: Write session metadata to Firestore ────────────
                val sessionData = hashMapOf(
                    "sessionId"        to sessionId,
                    "participantCode"  to sessionId,
                    "adMaterialId"     to adMaterialId,
                    "participantGroup" to group,
                    "dateConducted"    to dateStr,
                    "durationSeconds"  to durationInt,
                    "totalGazePoints"  to gazeSampleSize,
                    "topZone"          to topZone,
                    "heatmapPath"      to storagePath,
                    "aoiZone1Label"    to (zone1?.label ?: ""),
                    "aoiZone1Percent"  to (zone1?.percent ?: 0),
                    "aoiZone2Label"    to (zone2?.label ?: ""),
                    "aoiZone2Percent"  to (zone2?.percent ?: 0),
                    "aoiZone3Label"    to (zone3?.label ?: ""),
                    "aoiZone3Percent"  to (zone3?.percent ?: 0),
                    "aoiZone4Label"    to (zone4?.label ?: ""),
                    "aoiZone4Percent"  to (zone4?.percent ?: 0)
                )
                Firebase.firestore
                    .collection("sessions")
                    .document(sessionId)
                    .set(sessionData)
                    .await()
                Log.d("EyeTract_Sync", "Session written to Firestore: $sessionId")

                // ── Step 5: Mark as synced in SQLCipher ───────────────────
                db.markSessionSynced(sessionId)
                db.markHeatmapSynced(sessionId)
                Log.d("EyeTract_Sync", "Marked synced in SQLCipher: $sessionId")

                // ── Step 6: Purge gaze buffer (R.A. 10173 compliance) ──────
                gazeBuffer.purge()
                Log.d("EyeTract_Sync", "Gaze buffer purged after sync")

                // Callback on main thread
                withContext(Dispatchers.Main) {
                    onSuccess()
                }

            } catch (e: Exception) {
                Log.e("EyeTract_Sync", "saveAndSync failed: ${e.message}", e)
                withContext(Dispatchers.Main) {
                    onError(e.message ?: "Unknown error")
                }
            }
        }
    }

    fun retrySyncSession(
        context: Context,
        session: Map<String, String>,
        heatmapOutput: Map<String, String>,
        onSuccess: () -> Unit,
        onError: (String) -> Unit
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val db = DatabaseHelper.getInstance(context, BuildConfig.DB_PASSWORD)

                val sessionId = session["session_id"] ?: throw Exception("Missing session ID")
                val storagePath = heatmapOutput["firebase_storage_path"] ?: "heatmaps/$sessionId.png"

                val localHeatmapFile = File(context.filesDir, "heatmaps/$sessionId.png")

                if (!localHeatmapFile.exists()) {
                    throw Exception("Local heatmap file not found. Retry sync is only available for sessions saved after this update.")
                }

                val imageBytes = localHeatmapFile.readBytes()

                Firebase.storage.reference
                    .child(storagePath)
                    .putBytes(imageBytes)
                    .await()

                val sessionData = hashMapOf(
                    "sessionId" to sessionId,
                    "participantCode" to (session["participant_code"] ?: sessionId),
                    "adMaterialId" to (session["ad_material_id"] ?: ""),
                    "participantGroup" to (session["participant_group"] ?: ""),
                    "dateConducted" to (session["date_conducted"] ?: ""),
                    "durationSeconds" to ((session["duration_seconds"] ?: "0").toIntOrNull() ?: 0),
                    "totalGazePoints" to ((session["total_gaze_points"] ?: "0").toIntOrNull() ?: 0),
                    "topZone" to (heatmapOutput["top_zone"] ?: ""),
                    "heatmapPath" to storagePath,
                    "aoiZone1Label" to (heatmapOutput["zone_1_label"] ?: ""),
                    "aoiZone1Percent" to ((heatmapOutput["zone_1_percent"] ?: "0").toIntOrNull() ?: 0),
                    "aoiZone2Label" to (heatmapOutput["zone_2_label"] ?: ""),
                    "aoiZone2Percent" to ((heatmapOutput["zone_2_percent"] ?: "0").toIntOrNull() ?: 0),
                    "aoiZone3Label" to (heatmapOutput["zone_3_label"] ?: ""),
                    "aoiZone3Percent" to ((heatmapOutput["zone_3_percent"] ?: "0").toIntOrNull() ?: 0),
                    "aoiZone4Label" to (heatmapOutput["zone_4_label"] ?: ""),
                    "aoiZone4Percent" to ((heatmapOutput["zone_4_percent"] ?: "0").toIntOrNull() ?: 0)
                )

                Firebase.firestore
                    .collection("sessions")
                    .document(sessionId)
                    .set(sessionData)
                    .await()

                db.markSessionSynced(sessionId)
                db.markHeatmapSynced(sessionId)

                Log.d("EyeTract_Sync", "Retry sync successful: $sessionId")

                withContext(Dispatchers.Main) {
                    onSuccess()
                }
            } catch (e: Exception) {
                Log.e("EyeTract_Sync", "Retry sync failed: ${e.message}", e)
                withContext(Dispatchers.Main) {
                    onError(e.message ?: "Unknown retry sync error")
                }
            }
        }
    }

    override fun onCleared() {
        super.onCleared()
        faceLandmarker?.shutdown()
        gazeBuffer.purge()
    }
}