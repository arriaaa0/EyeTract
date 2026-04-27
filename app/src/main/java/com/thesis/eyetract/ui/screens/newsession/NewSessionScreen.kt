package com.thesis.eyetract.ui.screens.newsession

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NewSessionScreen(
    onConfirm: (participantCode: String, adMaterialId: String) -> Unit,
    onBack: () -> Unit
) {
    var participantCode by remember { mutableStateOf("") }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("New Session — Step 1 of 5") },
                navigationIcon = {
                    TextButton(onClick = onBack) { Text("Back") }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text("Participant Code", style = MaterialTheme.typography.labelLarge)
            OutlinedTextField(
                value = participantCode,
                onValueChange = { participantCode = it },
                placeholder = { Text("e.g. IT-001") },
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.weight(1f))
            Button(
                onClick = { onConfirm(participantCode, "placeholder_ad_id") },
                enabled = participantCode.isNotBlank(),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Confirm & Continue")
            }
        }
    }
}