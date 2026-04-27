package com.thesis.eyetract.ui.screens.adviewing

import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

@Composable
fun AdViewingScreen(
    sessionId: String,
    adMaterialId: String,
    onSessionEnd: () -> Unit
) {
    var showFaceLostBanner by remember { mutableStateOf(false) }
    var sessionEnded by remember { mutableStateOf(false) }
    var elapsedSeconds by remember { mutableStateOf(0) }

    LaunchedEffect(sessionEnded) {
        while (!sessionEnded) {
            delay(1000)
            elapsedSeconds++
            if (elapsedSeconds == 5) {
                showFaceLostBanner = true
                delay(2500)
                showFaceLostBanner = false
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
            .pointerInput(Unit) {
                detectTapGestures(
                    onLongPress = {
                        sessionEnded = true
                        onSessionEnd()
                    }
                )
            }
    ) {
        Box(
            modifier = Modifier.fillMaxSize().background(Color(0xFF161B22)),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(text = "📢", fontSize = 64.sp)
                Spacer(modifier = Modifier.height(16.dp))
                Text(text = "Advertisement", color = Color(0xFF8B949E), fontSize = 22.sp, fontWeight = FontWeight.Medium)
                Spacer(modifier = Modifier.height(8.dp))
                Text(text = "Eye tracking in progress...", color = Color(0xFF3FB950), fontSize = 14.sp)
                Spacer(modifier = Modifier.height(24.dp))
                Text(text = "Gaze data: memory only ✓", color = Color(0xFF8B949E), fontSize = 11.sp)
            }
        }

        Text(
            text = "Step 4 of 5",
            color = Color.White.copy(alpha = 0.3f), fontSize = 11.sp,
            modifier = Modifier.align(Alignment.TopEnd).padding(16.dp)
        )

        Text(
            text = "${elapsedSeconds}s",
            color = Color.White.copy(alpha = 0.3f), fontSize = 11.sp,
            modifier = Modifier.align(Alignment.TopStart).padding(16.dp)
        )

        AnimatedVisibility(
            visible = showFaceLostBanner,
            enter = slideInVertically(initialOffsetY = { -it }) + fadeIn(),
            exit = slideOutVertically(targetOffsetY = { -it }) + fadeOut(),
            modifier = Modifier.align(Alignment.TopCenter)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 48.dp, start = 16.dp, end = 16.dp)
                    .background(Color(0xFF9E6A03).copy(alpha = 0.92f), RoundedCornerShape(8.dp))
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "Please look at the screen",
                    color = Color.White, fontSize = 14.sp,
                    fontWeight = FontWeight.Medium, textAlign = TextAlign.Center
                )
            }
        }

        Text(
            text = "Hold anywhere to end session",
            color = Color.White.copy(alpha = 0.2f), fontSize = 10.sp,
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 24.dp)
        )
    }
}