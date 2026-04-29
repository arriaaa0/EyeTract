package com.thesis.eyetract.ui.screens.calibration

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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

@Composable
fun CalibrationScreen(
    participantCode: String,
    adMaterialId: String,
    onCalibrationPassed: (sessionId: String) -> Unit,
    onCalibrationFailed: () -> Unit
) {
    val totalPoints = 9
    var currentPoint by remember { mutableStateOf(1) }
    var isComplete by remember { mutableStateOf(false) }
    var showRetry by remember { mutableStateOf(false) }

    val infiniteTransition = rememberInfiniteTransition(label = "pulse")
    val scale by infiniteTransition.animateFloat(
        initialValue = 1f,
        targetValue = 1.4f,
        animationSpec = infiniteRepeatable(
            animation = tween(600, easing = EaseInOut),
            repeatMode = RepeatMode.Reverse
        ),
        label = "dotScale"
    )

    LaunchedEffect(currentPoint) {
        if (currentPoint <= totalPoints && !isComplete) {
            delay(2000)
            if (currentPoint < totalPoints) {
                currentPoint++
            } else {
                isComplete = true
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0D1117))
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(modifier = Modifier.height(40.dp))

            Text(text = "Step 3 of 5", color = Color(0xFF8B949E), fontSize = 13.sp)
            Spacer(modifier = Modifier.height(8.dp))
            Text(text = "Eye Setup", color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold)
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "Look at the dot, then tap it",
                color = Color(0xFF8B949E), fontSize = 15.sp, textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(24.dp))

            Text(
                text = if (isComplete) "Setup complete!" else "$currentPoint of $totalPoints done",
                color = Color(0xFF58A6FF), fontSize = 14.sp, fontWeight = FontWeight.Medium
            )
            Spacer(modifier = Modifier.height(40.dp))

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(280.dp)
                    .background(Color(0xFF161B22), androidx.compose.foundation.shape.RoundedCornerShape(16.dp)),
                contentAlignment = Alignment.Center
            ) {
                if (!isComplete) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .scale(scale)
                                .background(Color(0xFF238636), CircleShape)
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                        Text(text = "Camera Preview", color = Color(0xFF8B949E), fontSize = 12.sp)
                    }
                } else {
                    Text(
                        text = "✓ Eyes detected successfully",
                        color = Color(0xFF3FB950), fontSize = 15.sp, fontWeight = FontWeight.Medium
                    )
                }
            }

            Spacer(modifier = Modifier.height(32.dp))

            if (showRetry) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(text = "Let's try again!", color = Color(0xFFF0883E), fontSize = 16.sp, fontWeight = FontWeight.Medium)
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(
                        onClick = { currentPoint = 1; isComplete = false; showRetry = false },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF238636)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Start Eye Setup Again", color = Color.White)
                    }
                }
            } else if (isComplete) {
                Button(
                    onClick = {
                        val sessionId = "${participantCode}-${System.currentTimeMillis()}"
                        onCalibrationPassed(sessionId)
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF238636)),
                    modifier = Modifier.fillMaxWidth().height(52.dp)
                ) {
                    Text(text = "Continue", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White)
                }
            } else {
                OutlinedButton(
                    onClick = { showRetry = true },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFF8B949E))
                ) {
                    Text("Simulate Setup Failure")
                }
            }
        }
    }
}