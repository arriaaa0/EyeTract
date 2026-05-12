package com.thesis.eyetract.ui.screens.newsession

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.google.firebase.firestore.ktx.firestore
import com.google.firebase.ktx.Firebase
import com.google.firebase.storage.ktx.storage
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

data class AdMaterial(
    val docId: String,
    val name: String,
    val category: String,
    val downloadUrl: String
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NewSessionScreen(
    onConfirm: (participantCode: String, adMaterialId: String) -> Unit,
    onBack: () -> Unit
) {
    val context  = LocalContext.current
    val scope    = rememberCoroutineScope()
    val db       = remember { Firebase.firestore }
    val storage  = remember { Firebase.storage }

    var participantCode  by remember { mutableStateOf("") }
    var selectedAdId     by remember { mutableStateOf("") }
    var ads              by remember { mutableStateOf<List<AdMaterial>>(emptyList()) }
    var isLoadingAds     by remember { mutableStateOf(true) }
    var isUploading      by remember { mutableStateOf(false) }
    var uploadProgress   by remember { mutableFloatStateOf(0f) }
    var errorMessage     by remember { mutableStateOf<String?>(null) }
    var showUploadDialog by remember { mutableStateOf(false) }
    var uploadAdName     by remember { mutableStateOf("") }
    var uploadAdCategory by remember { mutableStateOf("") }
    var uploadUri        by remember { mutableStateOf<Uri?>(null) }

    LaunchedEffect(Unit) {
        val currentUser = com.google.firebase.auth.FirebaseAuth.getInstance().currentUser
        android.util.Log.d("EyeTract_Auth", "Current user: $currentUser")

        try {
            val snapshot = db.collection("adMaterials")
                .get()
                .await()
            ads = snapshot.documents.mapNotNull { doc ->
                val name     = doc.getString("name") ?: return@mapNotNull null
                val category = doc.getString("category") ?: ""
                val url      = doc.getString("downloadUrl") ?: ""
                AdMaterial(doc.id, name, category, url)
            }.sortedBy { it.name }
        } catch (e: Exception) {
            errorMessage = "Failed to load ads: ${e.message}"
        } finally {
            isLoadingAds = false
        }
    }

    val imagePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri -> uploadUri = uri }

    if (showUploadDialog) {
        AlertDialog(
            onDismissRequest = { if (!isUploading) showUploadDialog = false },
            containerColor = Color(0xFF161B22),
            title = {
                Text("Upload New Ad", color = Color.White, fontWeight = FontWeight.Bold)
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    OutlinedTextField(
                        value = uploadAdName,
                        onValueChange = { uploadAdName = it },
                        label = { Text("Ad Name", color = Color(0xFF8B949E)) },
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor     = Color.White,
                            unfocusedTextColor   = Color.White,
                            focusedBorderColor   = Color(0xFF1F6FEB),
                            unfocusedBorderColor = Color(0xFF30363D)
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = uploadAdCategory,
                        onValueChange = { uploadAdCategory = it },
                        label = { Text("Category (e.g. E-Commerce)", color = Color(0xFF8B949E)) },
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor     = Color.White,
                            unfocusedTextColor   = Color.White,
                            focusedBorderColor   = Color(0xFF1F6FEB),
                            unfocusedBorderColor = Color(0xFF30363D)
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedButton(
                        onClick = { imagePicker.launch("image/*") },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ButtonDefaults.outlinedButtonColors(
                            contentColor = Color(0xFF58A6FF)
                        )
                    ) {
                        Text(if (uploadUri != null) "Image selected ✓" else "Choose Image (JPEG/PNG)")
                    }
                    if (isUploading) {
                        LinearProgressIndicator(
                            progress = { uploadProgress },
                            modifier = Modifier.fillMaxWidth(),
                            color = Color(0xFF1F6FEB),
                            trackColor = Color(0xFF30363D)
                        )
                        Text(
                            "${(uploadProgress * 100).toInt()}%",
                            color = Color(0xFF8B949E),
                            fontSize = 12.sp,
                            modifier = Modifier.fillMaxWidth(),
                            textAlign = TextAlign.Center
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val uri = uploadUri ?: return@Button
                        if (uploadAdName.isBlank()) return@Button
                        scope.launch {
                            isUploading = true
                            try {
                                val docId = uploadAdName.lowercase()
                                    .replace(" ", "_")
                                    .replace(Regex("[^a-z0-9_]"), "")
                                    .let { "ad_$it" }
                                val fileName = "$docId.jpg"
                                val ref = storage.reference.child("ads/$fileName")
                                val uploadTask = ref.putFile(uri)
                                uploadTask.addOnProgressListener { snapshot ->
                                    uploadProgress = snapshot.bytesTransferred.toFloat() /
                                            snapshot.totalByteCount.toFloat()
                                }
                                uploadTask.await()
                                val downloadUrl = ref.downloadUrl.await().toString()
                                db.collection("adMaterials").document(docId).set(  // ← fixed
                                    mapOf(
                                        "name"            to uploadAdName.trim(),
                                        "category"        to uploadAdCategory.trim(),
                                        "storageFileName" to fileName,
                                        "downloadUrl"     to downloadUrl,
                                        "status"          to "Active",
                                        "dateUploaded"    to com.google.firebase.Timestamp.now()
                                    )
                                ).await()
                                ads = ads + AdMaterial(
                                    docId, uploadAdName.trim(),
                                    uploadAdCategory.trim(), downloadUrl
                                )
                                uploadAdName     = ""
                                uploadAdCategory = ""
                                uploadUri        = null
                                uploadProgress   = 0f
                                showUploadDialog = false
                            } catch (e: Exception) {
                                errorMessage = "Upload failed: ${e.message}"
                            } finally {
                                isUploading = false
                            }
                        }
                    },
                    enabled = !isUploading && uploadUri != null && uploadAdName.isNotBlank(),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF238636))
                ) { Text("Upload", color = Color.White) }
            },
            dismissButton = {
                TextButton(
                    onClick = { if (!isUploading) showUploadDialog = false }
                ) { Text("Cancel", color = Color(0xFF8B949E)) }
            }
        )
    }

    Scaffold(
        containerColor = Color(0xFF0D1117),
        topBar = {
            TopAppBar(
                title = {
                    Text("New Session", color = Color.White, fontWeight = FontWeight.Bold)
                },
                navigationIcon = {
                    TextButton(onClick = onBack) {
                        Text("Back", color = Color(0xFF58A6FF))
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color(0xFF161B22)
                )
            )
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            item { Spacer(modifier = Modifier.height(8.dp)) }

            item {
                Text("Step 1 of 5", color = Color(0xFF8B949E), fontSize = 13.sp)
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    "Session Setup",
                    color = Color.White,
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold
                )
            }

            item {
                Text(
                    "Participant Code",
                    color = Color(0xFF8B949E),
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium
                )
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedTextField(
                    value = participantCode,
                    onValueChange = { participantCode = it.uppercase() },
                    placeholder = { Text("e.g. LZD-001", color = Color(0xFF30363D)) },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor     = Color.White,
                        unfocusedTextColor   = Color.White,
                        focusedBorderColor   = Color(0xFF1F6FEB),
                        unfocusedBorderColor = Color(0xFF30363D),
                        cursorColor          = Color(0xFF58A6FF)
                    ),
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true
                )
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        "Select Advertisement",
                        color = Color(0xFF8B949E),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium
                    )
                    TextButton(onClick = { showUploadDialog = true }) {
                        Text("+ Upload New", color = Color(0xFF58A6FF), fontSize = 13.sp)
                    }
                }
            }

            errorMessage?.let { msg ->
                item {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFF3D1F1F), RoundedCornerShape(8.dp))
                            .padding(12.dp)
                    ) {
                        Text(msg, color = Color(0xFFF0883E), fontSize = 13.sp)
                    }
                }
            }

            if (isLoadingAds) {
                item {
                    Box(
                        modifier = Modifier.fillMaxWidth().height(120.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(color = Color(0xFF58A6FF))
                    }
                }
            } else if (ads.isEmpty()) {
                item {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFF161B22), RoundedCornerShape(12.dp))
                            .padding(32.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(
                                "No ads uploaded yet",
                                color = Color.White,
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Medium
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                "Use '+ Upload New' to add advertisement materials",
                                color = Color(0xFF8B949E),
                                fontSize = 13.sp,
                                textAlign = TextAlign.Center
                            )
                        }
                    }
                }
            } else {
                items(ads) { ad ->
                    val isSelected = ad.docId == selectedAdId
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(
                                if (isSelected) Color(0xFF1F3A5F) else Color(0xFF161B22)
                            )
                            .border(
                                width = if (isSelected) 2.dp else 1.dp,
                                color = if (isSelected) Color(0xFF1F6FEB) else Color(0xFF30363D),
                                shape = RoundedCornerShape(12.dp)
                            )
                            .clickable { selectedAdId = ad.docId }
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        AsyncImage(
                            model = ad.downloadUrl,
                            contentDescription = ad.name,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(72.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(Color(0xFF30363D))
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                ad.name,
                                color = Color.White,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                ad.category,
                                color = Color(0xFF8B949E),
                                fontSize = 12.sp
                            )
                        }
                        if (isSelected) {
                            Box(
                                modifier = Modifier
                                    .size(24.dp)
                                    .background(Color(0xFF1F6FEB), RoundedCornerShape(12.dp)),
                                contentAlignment = Alignment.Center
                            ) {
                                Text("✓", color = Color.White, fontSize = 12.sp)
                            }
                        }
                    }
                }
            }

            item {
                Spacer(modifier = Modifier.height(8.dp))
                Button(
                    onClick = { onConfirm(participantCode.trim(), selectedAdId) },
                    enabled = participantCode.isNotBlank() && selectedAdId.isNotEmpty(),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF238636)),
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text(
                        "Confirm & Continue",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                }
                Spacer(modifier = Modifier.height(32.dp))
            }
        }
    }
}