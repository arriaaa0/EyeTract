package com.thesis.eyetract.ui.screens.home

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.google.firebase.auth.ktx.auth
import com.google.firebase.ktx.Firebase
import com.thesis.eyetract.BuildConfig
import com.thesis.eyetract.data.DatabaseHelper
import com.thesis.eyetract.ui.viewmodel.GazeViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    onNewSessionClick: () -> Unit,
    onSessionClick: (sessionId: String) -> Unit,
    onLogout: () -> Unit,
    gazeViewModel: GazeViewModel = viewModel()
) {
    val context = LocalContext.current
    val auth = remember { Firebase.auth }
    val adminEmail = auth.currentUser?.email ?: "Admin"

    var showLogoutDialog by remember { mutableStateOf(false) }
    var sessionToDelete by remember { mutableStateOf<String?>(null) }
    var sessions by remember { mutableStateOf<List<Map<String, String>>>(emptyList()) }
    var syncMessage by remember { mutableStateOf<String?>(null) }
    var isRetryingSync by remember { mutableStateOf(false) }

    fun refreshSessions() {
        val db = DatabaseHelper.getInstance(context, BuildConfig.DB_PASSWORD)
        sessions = db.getAllSessions()
    }

    LaunchedEffect(Unit) {
        refreshSessions()
    }

    if (showLogoutDialog) {
        AlertDialog(
            onDismissRequest = { showLogoutDialog = false },
            containerColor = Color(0xFF161B22),
            title = {
                Text("Sign Out?", color = Color.White, fontWeight = FontWeight.Bold)
            },
            text = {
                Text(
                    "You will be returned to the login screen.",
                    color = Color(0xFF8B949E)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showLogoutDialog = false
                        auth.signOut()
                        onLogout()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDA3633))
                ) {
                    Text("Sign Out", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showLogoutDialog = false }) {
                    Text("Cancel", color = Color(0xFF8B949E))
                }
            }
        )
    }

    if (sessionToDelete != null) {
        AlertDialog(
            onDismissRequest = { sessionToDelete = null },
            containerColor = Color(0xFF161B22),
            title = {
                Text("Delete Session?", color = Color.White, fontWeight = FontWeight.Bold)
            },
            text = {
                Text(
                    "This will permanently delete this session record from the device. This action cannot be undone.",
                    color = Color(0xFF8B949E)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        val idToDelete = sessionToDelete
                        sessionToDelete = null

                        if (idToDelete != null) {
                            val db = DatabaseHelper.getInstance(context, BuildConfig.DB_PASSWORD)
                            db.deleteSession(idToDelete)
                            refreshSessions()
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDA3633))
                ) {
                    Text("Delete", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { sessionToDelete = null }) {
                    Text("Cancel", color = Color(0xFF8B949E))
                }
            }
        )
    }

    Scaffold(
        containerColor = Color(0xFF0D1117),
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            "EyeTract",
                            color = Color.White,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold
                        )

                        Text(
                            adminEmail,
                            color = Color(0xFF8B949E),
                            fontSize = 11.sp
                        )
                    }
                },
                actions = {
                    TextButton(onClick = { showLogoutDialog = true }) {
                        Text("Sign Out", color = Color(0xFFF0883E))
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color(0xFF161B22)
                )
            )
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = onNewSessionClick,
                containerColor = Color(0xFF238636),
                contentColor = Color.White,
                shape = RoundedCornerShape(16.dp)
            ) {
                Text(
                    "+ New",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 24.dp)
        ) {
            Spacer(modifier = Modifier.height(16.dp))

            Text(
                "Session Dashboard",
                color = Color.White,
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold
            )

            Spacer(modifier = Modifier.height(4.dp))

            Text(
                "ADT Market Research Services",
                color = Color(0xFF8B949E),
                fontSize = 13.sp
            )

            if (syncMessage != null) {
                Spacer(modifier = Modifier.height(12.dp))

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF161B22), RoundedCornerShape(8.dp))
                        .padding(12.dp)
                ) {
                    Text(
                        syncMessage ?: "",
                        color = if (syncMessage?.contains("successfully", ignoreCase = true) == true) {
                            Color(0xFF3FB950)
                        } else {
                            Color(0xFFF0883E)
                        },
                        fontSize = 12.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }

            if (isRetryingSync) {
                Spacer(modifier = Modifier.height(8.dp))

                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
                    color = Color(0xFF1F6FEB),
                    trackColor = Color(0xFF161B22)
                )
            }

            Spacer(modifier = Modifier.height(24.dp))

            if (sessions.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .background(Color(0xFF161B22), RoundedCornerShape(12.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            "No sessions yet",
                            color = Color.White,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Medium
                        )

                        Text(
                            "Tap '+ New' to start a session",
                            color = Color(0xFF8B949E),
                            fontSize = 13.sp,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            } else {
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(sessions) { session ->
                        SessionRow(
                            session = session,
                            onClick = {
                                val sessionId = session["session_id"] ?: ""
                                if (sessionId.isNotBlank()) onSessionClick(sessionId)
                            },
                            onDeleteRequest = {
                                sessionToDelete = session["session_id"]
                            },
                            onRetrySync = {
                                val sessionId = session["session_id"]

                                if (sessionId.isNullOrBlank()) {
                                    syncMessage = "Missing session ID."
                                    return@SessionRow
                                }

                                val db = DatabaseHelper.getInstance(context, BuildConfig.DB_PASSWORD)
                                val heatmapOutput = db.getHeatmapOutput(sessionId)

                                if (heatmapOutput == null) {
                                    syncMessage = "No heatmap output found for retry."
                                    return@SessionRow
                                }

                                isRetryingSync = true
                                syncMessage = "Retrying sync..."

                                gazeViewModel.retrySyncSession(
                                    context = context,
                                    session = session,
                                    heatmapOutput = heatmapOutput,
                                    onSuccess = {
                                        refreshSessions()
                                        isRetryingSync = false
                                        syncMessage = "Session synced successfully."
                                    },
                                    onError = { error: String ->
                                        isRetryingSync = false
                                        syncMessage = "Retry failed: $error"
                                    }
                                )
                            }
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(80.dp))
        }
    }
}

@Composable
fun SessionRow(
    session: Map<String, String>,
    onClick: () -> Unit,
    onDeleteRequest: () -> Unit,
    onRetrySync: () -> Unit
) {
    val participantCode = session["participant_code"]?.ifBlank { "—" } ?: "—"
    val adMaterialId = session["ad_material_id"]?.ifBlank { "—" } ?: "—"
    val dateConducted = session["date_conducted"]?.ifBlank { "—" } ?: "—"
    val synced = session["synced"] == "1"

    var showMenu by remember { mutableStateOf(false) }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFF161B22), RoundedCornerShape(10.dp))
            .clickable { onClick() }
            .padding(start = 16.dp, end = 4.dp, top = 12.dp, bottom = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = participantCode,
                color = Color.White,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold
            )

            Spacer(modifier = Modifier.height(2.dp))

            Text(
                text = adMaterialId,
                color = Color(0xFF8B949E),
                fontSize = 12.sp
            )

            Spacer(modifier = Modifier.height(2.dp))

            Text(
                text = dateConducted,
                color = Color(0xFF8B949E),
                fontSize = 11.sp
            )
        }

        Box(
            modifier = Modifier
                .background(
                    if (synced) Color(0xFF238636) else Color(0xFF9E6A03),
                    RoundedCornerShape(6.dp)
                )
                .padding(horizontal = 8.dp, vertical = 4.dp)
        ) {
            Text(
                text = if (synced) "✓ Synced" else "Pending",
                color = Color.White,
                fontSize = 11.sp,
                fontWeight = FontWeight.Medium
            )
        }

        Spacer(modifier = Modifier.width(4.dp))

        Box {
            IconButton(
                onClick = { showMenu = true },
                modifier = Modifier.size(36.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.MoreVert,
                    contentDescription = "More options",
                    tint = Color(0xFF8B949E),
                    modifier = Modifier.size(18.dp)
                )
            }

            DropdownMenu(
                expanded = showMenu,
                onDismissRequest = { showMenu = false },
                containerColor = Color(0xFF21262D)
            ) {
                if (!synced) {
                    DropdownMenuItem(
                        text = {
                            Text(
                                "Retry Sync",
                                color = Color(0xFF58A6FF),
                                fontSize = 14.sp
                            )
                        },
                        onClick = {
                            showMenu = false
                            onRetrySync()
                        }
                    )
                }

                DropdownMenuItem(
                    text = {
                        Text(
                            "Delete Session",
                            color = Color(0xFFFF4444),
                            fontSize = 14.sp
                        )
                    },
                    onClick = {
                        showMenu = false
                        onDeleteRequest()
                    }
                )
            }
        }
    }
}