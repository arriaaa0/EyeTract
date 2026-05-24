package com.thesis.eyetract.ui.screens.adviewing

import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import com.google.firebase.firestore.ktx.firestore
import com.google.firebase.ktx.Firebase
import com.thesis.eyetract.ui.viewmodel.GazeViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.tasks.await
import java.util.concurrent.Executors

private const val MIN_VIEWING_SECONDS = 30
private const val GAZE_SETTLE_SECONDS = 2

@Composable
fun AdViewingScreen(
    sessionId: String,
    adMaterialId: String,
    onSessionEnd: () -> Unit,
    gazeViewModel: GazeViewModel = viewModel()
) {
    val context        = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val faceDetected   by gazeViewModel.faceDetected.collectAsState()
    val gazePoint      by gazeViewModel.gazePoint.collectAsState()

    var showFaceLostBanner  by remember { mutableStateOf(false) }
    var elapsedSeconds      by remember { mutableIntStateOf(0) }
    var showEndButton       by remember { mutableStateOf(false) }
    var sessionEnded        by remember { mutableStateOf(false) }
    var showEndConfirm      by remember { mutableStateOf(false) }
    var adDownloadUrl       by remember { mutableStateOf<String?>(null) }
    var gazeRecordingActive by remember { mutableStateOf(false) }

    var adLeft           by remember { mutableFloatStateOf(0f) }
    var adTop            by remember { mutableFloatStateOf(0f) }
    var adRight          by remember { mutableFloatStateOf(720f) }
    var adBottom         by remember { mutableFloatStateOf(1604f) }
    var adBoundsMeasured by remember { mutableStateOf(false) }

    LaunchedEffect(adMaterialId) {
        if (adMaterialId.isNotBlank()) {
            try {
                val doc = Firebase.firestore
                    .collection("adMaterials")
                    .document(adMaterialId)
                    .get()
                    .await()
                adDownloadUrl = doc.getString("downloadUrl")
                gazeViewModel.purgeGazeBuffer()
                delay(GAZE_SETTLE_SECONDS * 1000L)
                gazeRecordingActive = true
                gazeViewModel.gazeRecordingActive = true
            } catch (e: Exception) {
                gazeRecordingActive = true
                gazeViewModel.gazeRecordingActive = true
            }
        }
    }

    LaunchedEffect(faceDetected) {
        if (!faceDetected) {
            delay(800)
            if (!faceDetected) showFaceLostBanner = true
        } else {
            showFaceLostBanner = false
        }
    }

    LaunchedEffect(Unit) {
        while (!sessionEnded) {
            delay(1000)
            elapsedSeconds++
            if (elapsedSeconds >= MIN_VIEWING_SECONDS) showEndButton = true
        }
    }

    val cameraExecutor = remember { Executors.newSingleThreadExecutor() }
    DisposableEffect(Unit) {
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            val provider = future.get()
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
                    lifecycleOwner, CameraSelector.DEFAULT_FRONT_CAMERA, analysis
                )
            } catch (e: Exception) { e.printStackTrace() }
        }, ContextCompat.getMainExecutor(context))
        onDispose {
            gazeViewModel.gazeRecordingActive = false
            cameraExecutor.shutdown()
        }
    }

    if (showEndConfirm) {
        AlertDialog(
            onDismissRequest = { showEndConfirm = false },
            containerColor = Color(0xFF161B22),
            title = {
                Text("End Session?", color = Color.White, fontWeight = FontWeight.Bold)
            },
            text = {
                Text(
                    "This will stop eye tracking and generate the attention map.",
                    color = Color(0xFF8B949E)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showEndConfirm = false
                        sessionEnded   = true
                        gazeViewModel.gazeRecordingActive = false
                        if (adBoundsMeasured) {
                            gazeViewModel.filterGazeToAdBounds(adLeft, adTop, adRight, adBottom)
                        }
                        onSessionEnd()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF238636))
                ) { Text("End Session", color = Color.White) }
            },
            dismissButton = {
                TextButton(onClick = { showEndConfirm = false }) {
                    Text("Continue", color = Color(0xFF8B949E))
                }
            }
        )
    }

    Box(modifier = Modifier.fillMaxSize().background(Color.Black)) {

        if (adDownloadUrl != null) {
            AsyncImage(
                model = adDownloadUrl,
                contentDescription = "Advertisement",
                contentScale = ContentScale.Fit,
                modifier = Modifier
                    .fillMaxSize()
                    .onGloballyPositioned { coords ->
                        val pos  = coords.positionInRoot()
                        adLeft   = pos.x
                        adTop    = pos.y
                        adRight  = pos.x + coords.size.width
                        adBottom = pos.y + coords.size.height
                        adBoundsMeasured = true
                    }
            )
        } else {
            Box(
                modifier = Modifier.fillMaxSize().background(Color.Black),
                contentAlignment = Alignment.Center
            ) {
                if (adMaterialId.isNotBlank()) {
                    CircularProgressIndicator(color = Color(0xFF58A6FF))
                }
            }
        }

        // HUD overlay
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.TopCenter)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .background(Color(0x88000000), RoundedCornerShape(6.dp))
                    .padding(horizontal = 10.dp, vertical = 4.dp)
            ) {
                Text("${elapsedSeconds}s", color = Color.White.copy(alpha = 0.8f), fontSize = 12.sp)
            }

            Box(
                modifier = Modifier
                    .background(Color(0x88000000), RoundedCornerShape(6.dp))
                    .padding(horizontal = 10.dp, vertical = 4.dp)
            ) {
                Text(
                    if (!gazeRecordingActive) "● Settling..."
                    else if (faceDetected) "● ${gazeViewModel.gazeBuffer.size()} pts"
                    else "● No face",
                    color = if (!gazeRecordingActive) Color(0xFF8B949E)
                    else if (faceDetected) Color(0xFF3FB950)
                    else Color(0xFFF0883E),
                    fontSize = 12.sp
                )
            }

            Box(
                modifier = Modifier
                    .background(Color(0x88000000), RoundedCornerShape(6.dp))
                    .padding(horizontal = 10.dp, vertical = 4.dp)
            ) {
                Text("Step 4 of 5", color = Color.White.copy(alpha = 0.6f), fontSize = 11.sp)
            }
        }

        AnimatedVisibility(
            visible = showFaceLostBanner && gazeRecordingActive,
            enter = slideInVertically(initialOffsetY = { -it }) + fadeIn(),
            exit  = slideOutVertically(targetOffsetY = { -it }) + fadeOut(),
            modifier = Modifier.align(Alignment.TopCenter)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 56.dp, start = 16.dp, end = 16.dp)
                    .background(Color(0xFF9E6A03).copy(alpha = 0.92f), RoundedCornerShape(8.dp))
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    "Please look at the screen",
                    color = Color.White, fontSize = 14.sp,
                    fontWeight = FontWeight.Medium, textAlign = TextAlign.Center
                )
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.BottomCenter)
                .background(Color(0x66000000))
                .padding(bottom = 40.dp, top = 16.dp),
            contentAlignment = Alignment.Center
        ) {
            if (showEndButton) {
                Button(
                    onClick = { showEndConfirm = true },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF238636)),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth(0.55f).height(50.dp)
                ) {
                    Text(
                        "End Session",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                }
            } else {
                Text(
                    "Session ends in ${MIN_VIEWING_SECONDS - elapsedSeconds}s",
                    color = Color.White.copy(alpha = 0.5f),
                    fontSize = 11.sp
                )
            }
        }
    }
}