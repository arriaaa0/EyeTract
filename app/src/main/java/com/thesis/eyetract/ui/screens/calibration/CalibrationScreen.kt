package com.thesis.eyetract.ui.screens.calibration

import android.util.DisplayMetrics
import android.util.Log
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.viewmodel.compose.viewModel
import com.google.accompanist.permissions.ExperimentalPermissionsApi
import com.google.accompanist.permissions.isGranted
import com.google.accompanist.permissions.rememberPermissionState
import com.thesis.eyetract.ui.viewmodel.GazeViewModel
import kotlinx.coroutines.delay
import java.util.concurrent.Executors

private val CALIBRATION_TARGETS = listOf(
    Pair(0.15f, 0.15f), Pair(0.85f, 0.15f),
    Pair(0.15f, 0.85f), Pair(0.85f, 0.85f),
    Pair(0.5f,  0.15f), Pair(0.5f,  0.85f),
    Pair(0.15f, 0.5f),  Pair(0.85f, 0.5f),
    Pair(0.5f,  0.5f)
)

// Samples collected per calibration dot.
// 90 samples × 100ms = ~9 seconds per dot.
private const val SAMPLES_PER_DOT = 90
private const val MIN_SAMPLES_PER_DOT = 30
private const val SAMPLE_DELAY_MS = 100L

@OptIn(ExperimentalPermissionsApi::class)
@Composable
fun CalibrationScreen(
    participantCode: String,
    adMaterialId: String,
    onCalibrationPassed: (sessionId: String) -> Unit,
    onCalibrationFailed: () -> Unit,
    gazeViewModel: GazeViewModel = viewModel()
) {
    val context        = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val density        = LocalDensity.current

    val cameraPermission = rememberPermissionState(android.Manifest.permission.CAMERA)

    val faceDetected     by gazeViewModel.faceDetected.collectAsState()
    val calibrationCount by gazeViewModel.calibrationSampleCount.collectAsState()

    val totalPoints  = CALIBRATION_TARGETS.size
    var currentPoint by remember { mutableIntStateOf(0) }
    var isComplete   by remember { mutableStateOf(false) }
    var showRetry    by remember { mutableStateOf(false) }
    var countdown    by remember { mutableIntStateOf(3) }
    var collecting   by remember { mutableStateOf(false) }

    // Compute screen size ONCE using remember — never in composable body directly
    val (screenW, screenH) = remember {
        val dm = DisplayMetrics()
        @Suppress("DEPRECATION")
        (context as android.app.Activity).windowManager.defaultDisplay.getRealMetrics(dm)
        dm.widthPixels to dm.heightPixels
    }

    val previewView = remember {
        PreviewView(context).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        }
    }

    // ── ALL side effects BEFORE any early return ───────────────────────────

    // Runs ONCE on composition — initialize everything
    LaunchedEffect(Unit) {
        if (!cameraPermission.status.isGranted) cameraPermission.launchPermissionRequest()
        gazeViewModel.initializeFaceLandmarker()
        gazeViewModel.setCalibrationScreenSize(screenW.toFloat(), screenH.toFloat())

        val wm = (context as android.app.Activity).windowManager
        val realMetrics = DisplayMetrics()
        val appMetrics  = DisplayMetrics()
        @Suppress("DEPRECATION")
        wm.defaultDisplay.getRealMetrics(realMetrics)
        @Suppress("DEPRECATION")
        wm.defaultDisplay.getMetrics(appMetrics)
        val systemBarH = realMetrics.heightPixels - appMetrics.heightPixels
        Log.d("EyeTract_Screen",
            "realH=${realMetrics.heightPixels} appH=${appMetrics.heightPixels} " +
                    "systemBars≈$systemBarH usableH=${appMetrics.heightPixels}"
        )
        Log.d("EyeTract_Cal", "screenW=$screenW screenH=$screenH")
    }

    // 'retryKey' increments on retry button press — triggers LaunchedEffect(retryKey)
    // cleanly without doubling samples
    var retryKey by remember { mutableIntStateOf(0) }

    LaunchedEffect(retryKey) {
        gazeViewModel.resetCalibration()
        var pointIndex = 0
        while (pointIndex < totalPoints) {
            currentPoint = pointIndex
            countdown    = 3
            collecting   = false

            // Wait for face
            var waitCount = 0
            while (!gazeViewModel.faceDetected.value) {
                delay(100)
                waitCount++
                if (waitCount % 10 == 0) {
                    Log.d("EyeTract_Cal", "waiting for face... dot=$pointIndex hasCoords=${gazeViewModel.hasEyeCoords()}")
                }
            }

            // Countdown
            var countdownAborted = false
            for (i in 3 downTo 1) {
                countdown = i
                var ms = 0
                while (ms < 1000) {
                    delay(100)
                    ms += 100
                    if (!gazeViewModel.faceDetected.value) {
                        countdownAborted = true
                        break
                    }
                }
                if (countdownAborted) break
            }

            if (countdownAborted) continue

            collecting = true
            var samplesThisDot = 0
            var faceLostDuringCollection = false

            Log.d("EyeTract_Cal", "--- collecting dot $pointIndex screenW=$screenW screenH=$screenH ---")

            for (s in 0 until SAMPLES_PER_DOT) {
                delay(SAMPLE_DELAY_MS)
                if (s % 5 == 0) {
                    Log.d("EyeTract_Cal", "dot=$pointIndex s=$s face=${gazeViewModel.faceDetected.value} hasCoords=${gazeViewModel.hasEyeCoords()}")
                }
                if (!gazeViewModel.faceDetected.value) {
                    faceLostDuringCollection = true
                    break
                }
                val target = CALIBRATION_TARGETS[pointIndex]
                // Pass pointIndex so CalibrationManager can do per-dot outlier filtering
                gazeViewModel.recordCalibrationSample(
                    target.first  * screenW,
                    target.second * screenH,
                    pointIndex
                )
                samplesThisDot++
            }
            collecting = false

            Log.d("EyeTract_Cal", "dot $pointIndex done: samplesThisDot=$samplesThisDot faceLost=$faceLostDuringCollection")

            if (faceLostDuringCollection || samplesThisDot < MIN_SAMPLES_PER_DOT) {
                // Purge any partial samples collected for this dot before retrying,
                // so they don't double-count when the dot runs again
                gazeViewModel.purgeSamplesForDot(pointIndex)
                continue
            }

            delay(200)
            pointIndex++
        }

        val success = gazeViewModel.computeCalibration()
        if (success) isComplete = true else showRetry = true
    }

    val cameraExecutor = remember { Executors.newSingleThreadExecutor() }
    DisposableEffect(Unit) {
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            val provider = future.get()
            val preview  = Preview.Builder().build().also {
                it.surfaceProvider = previewView.surfaceProvider
            }
            val analysis = ImageAnalysis.Builder()
                .setTargetResolution(android.util.Size(720, 1280))
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .build().also {
                    it.setAnalyzer(cameraExecutor) { imageProxy ->
                        gazeViewModel.processFrame(imageProxy)
                    }
                }
            try {
                provider.unbindAll()
                provider.bindToLifecycle(
                    lifecycleOwner, CameraSelector.DEFAULT_FRONT_CAMERA, preview, analysis
                )
            } catch (e: Exception) { e.printStackTrace() }
        }, ContextCompat.getMainExecutor(context))
        onDispose { cameraExecutor.shutdown() }
    }

    // ── Permission guard ───────────────────────────────────────────────────

    if (!cameraPermission.status.isGranted) {
        Box(
            modifier = Modifier.fillMaxSize().background(Color(0xFF0D1117)),
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.padding(32.dp)
            ) {
                Text(
                    "Camera Permission Required",
                    color = Color.White, fontSize = 20.sp,
                    fontWeight = FontWeight.Bold, textAlign = TextAlign.Center
                )
                Spacer(modifier = Modifier.height(12.dp))
                Text(
                    "EyeTract needs camera access to track eye movement.",
                    color = Color(0xFF8B949E), fontSize = 14.sp, textAlign = TextAlign.Center
                )
                Spacer(modifier = Modifier.height(24.dp))
                Button(
                    onClick = { cameraPermission.launchPermissionRequest() },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF238636))
                ) { Text("Grant Camera Permission", color = Color.White) }
            }
        }
        return
    }

    // ── UI ─────────────────────────────────────────────────────────────────

    val infiniteTransition = rememberInfiniteTransition(label = "pulse")
    val dotScale by infiniteTransition.animateFloat(
        initialValue = 1f, targetValue = 1.6f,
        animationSpec = infiniteRepeatable(
            animation = tween(500, easing = EaseInOut),
            repeatMode = RepeatMode.Reverse
        ), label = "dotScale"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0D1117))
    ) {
        AndroidView(factory = { previewView }, modifier = Modifier.fillMaxSize())
        Box(modifier = Modifier.fillMaxSize().background(Color(0x99000000)))

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.TopCenter)
                .padding(top = 52.dp, start = 24.dp, end = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("Step 3 of 5", color = Color(0xFF8B949E), fontSize = 13.sp)
            Spacer(modifier = Modifier.height(4.dp))
            Text("Eye Setup", color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold)
            Spacer(modifier = Modifier.height(8.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .background(
                            if (faceDetected) Color(0xFF3FB950) else Color(0xFFF0883E),
                            CircleShape
                        )
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (faceDetected) "Face detected ✓" else "Looking for face...",
                    color = if (faceDetected) Color(0xFF3FB950) else Color(0xFFF0883E),
                    fontSize = 13.sp
                )
            }

            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = when {
                    isComplete    -> "✓ Calibration complete!"
                    showRetry     -> "⚠ Calibration failed"
                    !faceDetected -> "Keep your full face in view"
                    collecting    -> "Hold still... dot ${currentPoint + 1} of $totalPoints"
                    else          -> "Get ready for dot ${currentPoint + 1} of $totalPoints"
                },
                color = when {
                    isComplete    -> Color(0xFF3FB950)
                    showRetry     -> Color(0xFFF0883E)
                    !faceDetected -> Color(0xFF8B949E)
                    collecting    -> Color(0xFF1F6FEB)
                    else          -> Color(0xFF58A6FF)
                },
                fontSize = 15.sp,
                fontWeight = FontWeight.Medium,
                textAlign = TextAlign.Center
            )

            if (!isComplete && !showRetry && faceDetected) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    "$calibrationCount samples collected",
                    color = Color(0xFF8B949E), fontSize = 12.sp
                )
            }
        }

        if (!isComplete && !showRetry) {
            val target = CALIBRATION_TARGETS[currentPoint]
            val dotXDp = with(density) { (target.first  * screenW - 28f).toDp() }
            val dotYDp = with(density) { (target.second * screenH - 28f).toDp() }

            Box(
                modifier = Modifier
                    .offset(x = dotXDp, y = dotYDp)
                    .size(56.dp)
                    .scale(if (faceDetected && !collecting) dotScale else 1f)
                    .background(
                        when {
                            !faceDetected -> Color(0xFF8B949E)
                            collecting    -> Color(0xFF1F6FEB)
                            else          -> Color(0xFF238636)
                        },
                        CircleShape
                    ),
                contentAlignment = Alignment.Center
            ) {
                if (faceDetected && !collecting) {
                    Text(
                        text = "$countdown",
                        color = Color.White,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.BottomCenter)
                .padding(bottom = 52.dp, start = 24.dp, end = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            when {
                showRetry -> {
                    Text(
                        "Let's try again!",
                        color = Color(0xFFF0883E), fontSize = 16.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(
                        onClick = {
                            gazeViewModel.resetCalibration()
                            currentPoint = 0
                            isComplete   = false
                            showRetry    = false
                            retryKey++   // triggers LaunchedEffect(retryKey) cleanly
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF238636)),
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Start Eye Setup Again", color = Color.White) }
                }
                isComplete -> {
                    Button(
                        onClick = {
                            val sessionId = "$participantCode-${System.currentTimeMillis()}"
                            onCalibrationPassed(sessionId)
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF238636)),
                        modifier = Modifier.fillMaxWidth().height(52.dp)
                    ) {
                        Text(
                            "Continue", fontSize = 16.sp,
                            fontWeight = FontWeight.Bold, color = Color.White
                        )
                    }
                }
                else -> {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        repeat(totalPoints) { index ->
                            Box(
                                modifier = Modifier
                                    .size(if (index == currentPoint) 12.dp else 8.dp)
                                    .background(
                                        when {
                                            index < currentPoint  -> Color(0xFF3FB950)
                                            index == currentPoint -> Color(0xFF58A6FF)
                                            else                  -> Color(0xFF30363D)
                                        },
                                        CircleShape
                                    )
                            )
                        }
                    }
                }
            }
        }
    }
}