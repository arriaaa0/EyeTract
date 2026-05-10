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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.viewmodel.compose.viewModel
import com.thesis.eyetract.ui.viewmodel.GazeViewModel
import kotlinx.coroutines.delay
import java.util.concurrent.Executors

private const val MIN_VIEWING_SECONDS = 10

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

    var showFaceLostBanner by remember { mutableStateOf(false) }
    var elapsedSeconds     by remember { mutableIntStateOf(0) }
    var showEndButton      by remember { mutableStateOf(false) }
    var sessionEnded       by remember { mutableStateOf(false) }
    var showEndConfirm     by remember { mutableStateOf(false) }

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
                // FIX: Target a resolution with aspect ratio closer to the Oppo A3 screen
                // (720x1604 = 0.45 ratio). Default 640x480 after 270° rotation becomes
                // 480x640 (0.75 ratio) — too wide, causing landmark coordinate mismatch.
                // 720x1280 gives 0.56 ratio, much closer to screen proportions.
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
        onDispose { cameraExecutor.shutdown() }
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

        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color(0xFF1A1A2E), Color(0xFF16213E), Color(0xFF0F3460)
                        )
                    )
                )
        )

        Column(
            modifier = Modifier.fillMaxSize().padding(32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceEvenly
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth().height(60.dp)
                    .background(Color(0xFFE94560), RoundedCornerShape(8.dp)),
                contentAlignment = Alignment.Center
            ) {
                Text("BRAND NAME", color = Color.White,
                    fontSize = 22.sp, fontWeight = FontWeight.Bold)
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth().height(200.dp)
                    .background(Color(0xFF533483), RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("🖼", fontSize = 64.sp)
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("Product Image Here",
                        color = Color.White.copy(alpha = 0.7f), fontSize = 14.sp)
                }
            }

            Text(
                "Discover Something Amazing Today",
                color = Color.White, fontSize = 24.sp,
                fontWeight = FontWeight.Bold, textAlign = TextAlign.Center
            )

            Text(
                "Experience the difference with our premium product. Limited time offer!",
                color = Color.White.copy(alpha = 0.8f),
                fontSize = 14.sp, textAlign = TextAlign.Center
            )

            Box(
                modifier = Modifier
                    .fillMaxWidth().height(56.dp)
                    .background(Color(0xFFE94560), RoundedCornerShape(28.dp)),
                contentAlignment = Alignment.Center
            ) {
                Text("SHOP NOW", color = Color.White,
                    fontSize = 18.sp, fontWeight = FontWeight.Bold)
            }

            Text(
                "Terms and conditions apply.",
                color = Color.White.copy(alpha = 0.4f),
                fontSize = 10.sp, textAlign = TextAlign.Center
            )
        }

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
                    if (faceDetected) "● ${gazeViewModel.gazeBuffer.size()} pts"
                    else "● No face",
                    color = if (faceDetected) Color(0xFF3FB950) else Color(0xFFF0883E),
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
            visible = showFaceLostBanner,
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
                .background(
                    Brush.verticalGradient(
                        colors = listOf(Color.Transparent, Color(0x99000000))
                    )
                )
                .padding(bottom = 40.dp, top = 24.dp),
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
                    color = Color.White.copy(alpha = 0.4f),
                    fontSize = 11.sp
                )
            }
        }
    }
}