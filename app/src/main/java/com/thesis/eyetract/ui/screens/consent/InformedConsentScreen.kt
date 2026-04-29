package com.thesis.eyetract.ui.screens.consent

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InformedConsentScreen(
    participantCode: String,
    adMaterialId: String,
    onAgree: () -> Unit,
    onDecline: () -> Unit
) {
    Scaffold(
        topBar = {
            TopAppBar(title = { Text("Consent — Step 2 of 5") })
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(24.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("Participant: $participantCode",
                    style = MaterialTheme.typography.labelLarge)
                Text("What we collect",
                    style = MaterialTheme.typography.titleMedium)
                Text("During this session, we will track where you look on the screen. Your eye movement data is kept private and will only be used for this research study.")
                Text("Your rights",
                    style = MaterialTheme.typography.titleMedium)
                Text("Under R.A. 10173 (Data Privacy Act of 2012), you have the right to decline at any time. If you decline, no data will be saved.")
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = onAgree,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("I Agree")
                }
                OutlinedButton(
                    onClick = onDecline,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Decline")
                }
            }
        }
    }
} 