package com.thesis.eyetract.ui.screens.heatmap

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun HeatmapResultScreen(
    sessionId: String,
    onSaveAndSync: () -> Unit,
    onNewSession: () -> Unit,
    onHome: () -> Unit
) {
    var isSyncing by remember { mutableStateOf(false) }
    var isSynced by remember { mutableStateOf(false) }
    val scrollState = rememberScrollState()

    Box(
        modifier = Modifier.fillMaxSize().background(Color(0xFF0D1117))
    ) {
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(scrollState).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(modifier = Modifier.height(40.dp))
            Text(text = "Step 5 of 5", color = Color(0xFF8B949E), fontSize = 13.sp)
            Spacer(modifier = Modifier.height(8.dp))
            Text(text = "Attention Map", color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold)
            Spacer(modifier = Modifier.height(4.dp))
            Text(text = "Here's where attention was focused", color = Color(0xFF8B949E), fontSize = 14.sp, textAlign = TextAlign.Center)
            Spacer(modifier = Modifier.height(24.dp))

            Box(
                modifier = Modifier.fillMaxWidth().height(300.dp)
                    .background(Color(0xFF161B22), RoundedCornerShape(16.dp)),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier.fillMaxSize().background(
                        Brush.radialGradient(
                            colors = listOf(
                                Color(0xFFFF4444).copy(alpha = 0.7f),
                                Color(0xFFFF8800).copy(alpha = 0.5f),
                                Color(0xFFFFFF00).copy(alpha = 0.3f),
                                Color(0xFF0088FF).copy(alpha = 0.1f),
                                Color.Transparent
                            )
                        ),
                        RoundedCornerShape(16.dp)
                    )
                )
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(text = "Advertisement Image", color = Color.White.copy(alpha = 0.6f), fontSize = 13.sp)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(text = "+ Attention Map Overlay", color = Color(0xFFFF4444).copy(alpha = 0.8f), fontSize = 12.sp)
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(text = "Low attention", color = Color(0xFF8B949E), fontSize = 11.sp)
                Box(
                    modifier = Modifier.weight(1f).height(8.dp).padding(horizontal = 8.dp)
                        .background(
                            Brush.horizontalGradient(colors = listOf(Color(0xFF0088FF), Color(0xFF00FFFF), Color(0xFFFFFF00), Color(0xFFFF8800), Color(0xFFFF0000))),
                            RoundedCornerShape(4.dp)
                        )
                )
                Text(text = "High attention", color = Color(0xFFFF4444), fontSize = 11.sp)
            }

            Spacer(modifier = Modifier.height(24.dp))
            Text(text = "Attention by Area", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.fillMaxWidth())
            Spacer(modifier = Modifier.height(12.dp))

            val aoiData = listOf(
                Triple("Center area", 42, Color(0xFFFF4444)),
                Triple("Top-left area", 28, Color(0xFFFF8800)),
                Triple("Bottom-right area", 18, Color(0xFFFFFF00)),
                Triple("Top-right area", 12, Color(0xFF0088FF))
            )

            aoiData.forEach { (label, percent, color) ->
                AoiCard(label = label, percent = percent, color = color)
                Spacer(modifier = Modifier.height(8.dp))
            }

            Spacer(modifier = Modifier.height(24.dp))

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                StatCard(label = "Total viewing time", value = "12.4s", modifier = Modifier.weight(1f))
                StatCard(label = "Top zone", value = "Center", modifier = Modifier.weight(1f))
            }

            Spacer(modifier = Modifier.height(32.dp))

            Button(
                onClick = { isSyncing = true },
                enabled = !isSyncing && !isSynced,
                colors = ButtonDefaults.buttonColors(containerColor = if (isSynced) Color(0xFF238636) else Color(0xFF1F6FEB)),
                modifier = Modifier.fillMaxWidth().height(52.dp),
                shape = RoundedCornerShape(10.dp)
            ) {
                Text(
                    text = when { isSynced -> "✓ Saved securely"; isSyncing -> "Saving..."; else -> "Save & Sync" },
                    fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Color.White
                )
            }

            if (isSyncing && !isSynced) {
                Spacer(modifier = Modifier.height(8.dp))
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth(), color = Color(0xFF1F6FEB), trackColor = Color(0xFF161B22))
                LaunchedEffect(isSyncing) {
                    kotlinx.coroutines.delay(2000)
                    isSyncing = false
                    isSynced = true
                    kotlinx.coroutines.delay(1000)
                    onSaveAndSync()
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            OutlinedButton(
                onClick = onNewSession,
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFF8B949E))
            ) {
                Text(text = "Start New Session", fontSize = 14.sp)
            }

            Spacer(modifier = Modifier.height(40.dp))
        }
    }
}

@Composable
fun AoiCard(label: String, percent: Int, color: Color) {
    Row(
        modifier = Modifier.fillMaxWidth().background(Color(0xFF161B22), RoundedCornerShape(10.dp)).padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(modifier = Modifier.size(10.dp).background(color, RoundedCornerShape(2.dp)))
            Spacer(modifier = Modifier.width(10.dp))
            Text(text = label, color = Color.White, fontSize = 14.sp)
        }
        Text(text = "$percent% attention", color = color, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
fun StatCard(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.background(Color(0xFF161B22), RoundedCornerShape(10.dp)).padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(text = value, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
        Spacer(modifier = Modifier.height(4.dp))
        Text(text = label, color = Color(0xFF8B949E), fontSize = 11.sp, textAlign = TextAlign.Center)
    }
}