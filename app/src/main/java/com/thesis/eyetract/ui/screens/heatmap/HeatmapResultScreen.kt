package com.thesis.eyetract.ui.screens.heatmap

import android.graphics.Bitmap
import android.util.Log
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import com.google.firebase.firestore.ktx.firestore
import com.google.firebase.ktx.Firebase
import com.google.firebase.storage.ktx.storage
import com.thesis.eyetract.BuildConfig
import com.thesis.eyetract.data.DatabaseHelper
import com.thesis.eyetract.ui.viewmodel.GazeViewModel
import com.thesis.eyetract.ui.vision.HeatmapGenerator
import kotlinx.coroutines.delay
import kotlinx.coroutines.tasks.await
import java.io.ByteArrayOutputStream
import java.text.SimpleDateFormat
import java.util.*

private const val TAG = "EyeTract_Sync"

@Composable
fun HeatmapResultScreen(
    sessionId: String,
    adMaterialId: String,
    onSaveAndSync: () -> Unit,
    onNewSession: () -> Unit,
    onHome: () -> Unit,
    gazeViewModel: GazeViewModel = viewModel()
) {
    val context = LocalContext.current
    val scrollState = rememberScrollState()
    val gazeSamples = remember { gazeViewModel.getGazeSnapshot() }

    var isSyncing      by remember { mutableStateOf(false) }
    var isSynced       by remember { mutableStateOf(false) }
    var syncError      by remember { mutableStateOf<String?>(null) }
    var boxW           by remember { mutableIntStateOf(0) }
    var boxH           by remember { mutableIntStateOf(0) }
    var showFullScreen by remember { mutableStateOf(false) }
    var adDownloadUrl  by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(adMaterialId) {
        if (adMaterialId.isNotBlank()) {
            try {
                val doc = Firebase.firestore
                    .collection("adMaterials")
                    .document(adMaterialId)
                    .get()
                    .await()
                adDownloadUrl = doc.getString("downloadUrl")
            } catch (_: Exception) { }
        }
    }

    val scaledSamples = gazeSamples.map {
        it.copy(
            x = it.x / 720f * boxW,
            y = it.y / 1604f * boxH
        )
    }

    val heatmapBitmap: Bitmap? by remember(boxW, boxH) {
        derivedStateOf {
            if (boxW > 0 && boxH > 0 && scaledSamples.isNotEmpty())
                HeatmapGenerator.generate(scaledSamples, boxW, boxH)
            else null
        }
    }

    val aoiStats = remember(gazeSamples, boxW, boxH) {
        if (gazeSamples.isNotEmpty() && boxW > 0)
            HeatmapGenerator.computeAoiStats(gazeSamples, boxW, boxH)
        else emptyList()
    }

    val durationSecs = remember {
        if (gazeSamples.size >= 2) {
            val ms = gazeSamples.last().timestampMs - gazeSamples.first().timestampMs
            "%.1fs".format(ms / 1000f)
        } else "—"
    }

    val durationInt = remember {
        if (gazeSamples.size >= 2) {
            ((gazeSamples.last().timestampMs - gazeSamples.first().timestampMs) / 1000).toInt()
        } else 0
    }

    val topZone   = aoiStats.firstOrNull()?.label ?: "—"
    val aoiColors = listOf(
        Color(0xFFFF4444), Color(0xFFFF8800),
        Color(0xFFFFFF00), Color(0xFF0088FF)
    )

    if (showFullScreen) {
        Dialog(
            onDismissRequest = { showFullScreen = false },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black)
                    .clickable { showFullScreen = false }
            ) {
                if (adDownloadUrl != null) {
                    AsyncImage(
                        model = adDownloadUrl,
                        contentDescription = null,
                        contentScale = ContentScale.Fit,
                        modifier = Modifier.fillMaxSize()
                    )
                }
                if (heatmapBitmap != null) {
                    Image(
                        bitmap = heatmapBitmap!!.asImageBitmap(),
                        contentDescription = "Full screen heatmap",
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Fit,
                        alpha = 0.75f
                    )
                }
                Text(
                    "Tap to close",
                    color = Color.White.copy(alpha = 0.6f),
                    fontSize = 12.sp,
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(bottom = 32.dp)
                )
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize().background(Color(0xFF0D1117))) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(scrollState)
                .padding(horizontal = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(modifier = Modifier.height(40.dp))

            Text("Step 5 of 5", color = Color(0xFF8B949E), fontSize = 13.sp)
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                "Attention Map", color = Color.White,
                fontSize = 26.sp, fontWeight = FontWeight.Bold
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                if (gazeSamples.isEmpty()) "No gaze data recorded"
                else "${gazeSamples.size} gaze points recorded",
                color = Color(0xFF8B949E), fontSize = 14.sp,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(24.dp))

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(720f / 1604f)
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color(0xFF161B22))
                    .onGloballyPositioned { coordinates ->
                        boxW = coordinates.size.width
                        boxH = coordinates.size.height
                    }
                    .clickable {
                        if (heatmapBitmap != null || adDownloadUrl != null)
                            showFullScreen = true
                    }
            ) {
                if (adDownloadUrl != null) {
                    AsyncImage(
                        model = adDownloadUrl,
                        contentDescription = "Advertisement",
                        contentScale = ContentScale.FillBounds,
                        modifier = Modifier.fillMaxSize()
                    )
                } else if (gazeSamples.isEmpty()) {
                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("No gaze data", color = Color(0xFF8B949E), fontSize = 14.sp)
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                "Complete an ad viewing session first",
                                color = Color(0xFF30363D), fontSize = 12.sp
                            )
                        }
                    }
                }

                if (heatmapBitmap != null) {
                    Image(
                        bitmap = heatmapBitmap!!.asImageBitmap(),
                        contentDescription = "Attention heatmap",
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.FillBounds,
                        alpha = 0.72f
                    )
                } else if (gazeSamples.isNotEmpty() && (boxW == 0 || boxH == 0)) {
                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(color = Color(0xFF58A6FF))
                    }
                }

                if (heatmapBitmap != null || adDownloadUrl != null) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(8.dp)
                            .background(Color(0x88000000), RoundedCornerShape(4.dp))
                            .padding(horizontal = 8.dp, vertical = 4.dp)
                    ) {
                        Text("⤢ Tap to expand", color = Color.White, fontSize = 10.sp)
                    }
                }
                if (heatmapBitmap != null) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(8.dp)
                            .background(Color(0x88000000), RoundedCornerShape(4.dp))
                            .padding(horizontal = 8.dp, vertical = 4.dp)
                    ) {
                        Text(
                            "KDE  •  ${gazeSamples.size} pts",
                            color = Color.White,
                            fontSize = 10.sp
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Low", color = Color(0xFF8B949E), fontSize = 11.sp)
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(8.dp)
                        .padding(horizontal = 8.dp)
                        .background(
                            Brush.horizontalGradient(
                                colors = listOf(
                                    Color(0xFF0088FF), Color(0xFF00FFFF),
                                    Color(0xFFFFFF00), Color(0xFFFF8800),
                                    Color(0xFFFF0000)
                                )
                            ),
                            RoundedCornerShape(4.dp)
                        )
                )
                Text("High", color = Color(0xFFFF4444), fontSize = 11.sp)
            }

            Spacer(modifier = Modifier.height(24.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                StatCard(
                    label = "Viewing time",
                    value = durationSecs,
                    modifier = Modifier.weight(1f)
                )
                StatCard(
                    label = "Top zone",
                    value = topZone,
                    modifier = Modifier.weight(1f)
                )
                StatCard(
                    label = "Gaze points",
                    value = "${gazeSamples.size}",
                    modifier = Modifier.weight(1f)
                )
            }

            Spacer(modifier = Modifier.height(24.dp))

            Text(
                "Attention by Area",
                color = Color.White,
                fontSize = 16.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(12.dp))

            if (aoiStats.isEmpty()) {
                Text("No area data", color = Color(0xFF8B949E), fontSize = 14.sp)
            } else {
                aoiStats.forEachIndexed { index, aoi ->
                    AoiCard(
                        label   = aoi.label,
                        percent = aoi.percent,
                        color   = aoiColors.getOrElse(index) { Color(0xFF58A6FF) }
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFF161B22), RoundedCornerShape(10.dp))
                    .padding(16.dp)
            ) {
                Text(
                    "ℹ Full session report and detailed analytics are available on the admin dashboard after syncing.",
                    color = Color(0xFF8B949E),
                    fontSize = 12.sp,
                    textAlign = TextAlign.Center
                )
            }

            Spacer(modifier = Modifier.height(24.dp))

            // Show sync error if any
            if (syncError != null) {
                Text(
                    text = "⚠ $syncError",
                    color = Color(0xFFFF4444),
                    fontSize = 12.sp,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(8.dp))
            }

            Button(
                onClick = { isSyncing = true },
                enabled = !isSyncing && !isSynced,
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (isSynced) Color(0xFF238636) else Color(0xFF1F6FEB)
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                shape = RoundedCornerShape(10.dp)
            ) {
                Text(
                    text = when {
                        isSynced  -> "✓ Saved & Synced"
                        isSyncing -> "Saving..."
                        else      -> "Save & Sync to Dashboard"
                    },
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            }

            if (isSyncing && !isSynced) {
                Spacer(modifier = Modifier.height(8.dp))
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
                    color = Color(0xFF1F6FEB),
                    trackColor = Color(0xFF161B22)
                )
                LaunchedEffect(isSyncing) {
                    try {
                        val db = DatabaseHelper.getInstance(context, BuildConfig.DB_PASSWORD)
                        val dateStr = SimpleDateFormat(
                            "yyyy-MM-dd HH:mm:ss", Locale.getDefault()
                        ).format(Date())

                        // ── Step 1: Save SESSION to SQLCipher ──────────────
                        Log.d(TAG, "Saving session $sessionId to SQLCipher")
                        db.insertSession(
                            sessionId        = sessionId,
                            participantCode  = "",
                            adMaterialId     = adMaterialId,
                            participantGroup = "",
                            dateConducted    = dateStr,
                            durationSeconds  = durationInt,
                            totalGazePoints  = gazeSamples.size,
                            calibrationSuccess = 1
                        )

                        // ── Step 2: Save HEATMAP_OUTPUT to SQLCipher ───────
                        Log.d(TAG, "Saving heatmap stats to SQLCipher")
                        val zone1 = aoiStats.getOrNull(0)
                        val zone2 = aoiStats.getOrNull(1)
                        val zone3 = aoiStats.getOrNull(2)
                        val zone4 = aoiStats.getOrNull(3)
                        db.insertHeatmapOutput(
                            sessionId          = sessionId,
                            topZone            = topZone,
                            zone1Label         = zone1?.label ?: "",
                            zone1Percent       = zone1?.percent ?: 0,
                            zone2Label         = zone2?.label ?: "",
                            zone2Percent       = zone2?.percent ?: 0,
                            zone3Label         = zone3?.label ?: "",
                            zone3Percent       = zone3?.percent ?: 0,
                            zone4Label         = zone4?.label ?: "",
                            zone4Percent       = zone4?.percent ?: 0,
                            firebaseStoragePath = "heatmaps/$sessionId.png"
                        )

                        // ── Step 3: Upload heatmap PNG to Firebase Storage ─
                        Log.d(TAG, "Uploading heatmap to Firebase Storage")
                        val storagePath = "heatmaps/$sessionId.png"
                        if (heatmapBitmap != null) {
                            val baos = ByteArrayOutputStream()
                            heatmapBitmap!!.compress(Bitmap.CompressFormat.PNG, 100, baos)
                            val imageBytes = baos.toByteArray()
                            val storageRef = Firebase.storage.reference.child(storagePath)
                            storageRef.putBytes(imageBytes).await()
                            Log.d(TAG, "Heatmap uploaded to $storagePath")
                        } else {
                            Log.d(TAG, "No heatmap bitmap — skipping Storage upload")
                        }

                        // ── Step 4: Write to Firestore sessions collection ─
                        Log.d(TAG, "Writing session metadata to Firestore")
                        val sessionData = hashMapOf(
                            "sessionId"          to sessionId,
                            "adMaterialId"       to adMaterialId,
                            "dateConducted"      to dateStr,
                            "durationSeconds"    to durationInt,
                            "totalGazePoints"    to gazeSamples.size,
                            "topZone"            to topZone,
                            "zone1Label"         to (zone1?.label ?: ""),
                            "zone1Percent"       to (zone1?.percent ?: 0),
                            "zone2Label"         to (zone2?.label ?: ""),
                            "zone2Percent"       to (zone2?.percent ?: 0),
                            "zone3Label"         to (zone3?.label ?: ""),
                            "zone3Percent"       to (zone3?.percent ?: 0),
                            "zone4Label"         to (zone4?.label ?: ""),
                            "zone4Percent"       to (zone4?.percent ?: 0),
                            "heatmapStoragePath" to storagePath,
                            "calibrationSuccess" to true
                        )
                        Firebase.firestore
                            .collection("sessions")
                            .document(sessionId)
                            .set(sessionData)
                            .await()
                        Log.d(TAG, "Firestore write complete for session $sessionId")

                        // ── Step 5: Mark both records synced ───────────────
                        db.markSessionSynced(sessionId)
                        db.markHeatmapSynced(sessionId)
                        Log.d(TAG, "SQLCipher records marked synced")

                        isSyncing = false
                        isSynced  = true
                        delay(1000)
                        onSaveAndSync()

                    } catch (e: Exception) {
                        Log.e(TAG, "Save & Sync failed: ${e.message}")
                        syncError = "Sync failed: ${e.message}"
                        isSyncing = false
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                OutlinedButton(
                    onClick = onHome,
                    modifier = Modifier.weight(1f).height(48.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.outlinedButtonColors(
                        contentColor = Color(0xFF8B949E)
                    )
                ) { Text("Dashboard", fontSize = 14.sp) }

                OutlinedButton(
                    onClick = onNewSession,
                    modifier = Modifier.weight(1f).height(48.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.outlinedButtonColors(
                        contentColor = Color(0xFF58A6FF)
                    )
                ) { Text("New Session", fontSize = 14.sp) }
            }

            Spacer(modifier = Modifier.height(40.dp))
        }
    }
}

@Composable
fun AoiCard(label: String, percent: Int, color: Color) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFF161B22), RoundedCornerShape(10.dp))
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(10.dp)
                    .background(color, RoundedCornerShape(2.dp))
            )
            Spacer(modifier = Modifier.width(10.dp))
            Text(label, color = Color.White, fontSize = 14.sp)
        }
        Text(
            "$percent%",
            color = color,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
fun StatCard(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .background(Color(0xFF161B22), RoundedCornerShape(10.dp))
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            value,
            color = Color.White,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            label,
            color = Color(0xFF8B949E),
            fontSize = 11.sp,
            textAlign = TextAlign.Center
        )
    }
}