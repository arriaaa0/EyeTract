package com.thesis.eyetract.ui.screens.consent

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InformedConsentScreen(
    participantCode: String,
    adMaterialId: String,
    onAgree: () -> Unit,
    onDecline: () -> Unit
) {
    Scaffold(
        containerColor = Color(0xFF0D1117),
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        "Informed Consent",
                        color = Color.White,
                        fontWeight = FontWeight.Bold
                    )
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color(0xFF161B22)
                )
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 24.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
            ) {
                Spacer(modifier = Modifier.height(24.dp))

                // Step indicator
                Text(
                    "Step 2 of 5",
                    color = Color(0xFF8B949E),
                    fontSize = 13.sp
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    "Informed Consent",
                    color = Color.White,
                    fontSize = 26.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    "Participant: $participantCode",
                    color = Color(0xFF58A6FF),
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium
                )

                Spacer(modifier = Modifier.height(24.dp))

                // What we collect section
                ConsentSection(
                    title = "What We Collect",
                    body = "During this session, we will track where you look on the screen using your device's front-facing camera. Your eye movement data is kept private and will only be used for this research study. Raw gaze data is never stored on the device."
                )

                Spacer(modifier = Modifier.height(12.dp))

                // Your rights section
                ConsentSection(
                    title = "Your Rights",
                    body = "Under R.A. 10173 (Data Privacy Act of 2012), you have the right to decline participation at any time. If you decline, no data will be collected or saved."
                )

                Spacer(modifier = Modifier.height(12.dp))

                // How data is used section
                ConsentSection(
                    title = "How Your Data Is Used",
                    body = "Only aggregated attention outputs such as heatmaps and area of interest metrics are retained. These outputs are used solely for advertisement analysis by ADT Market Research Services and will not be shared with unauthorized parties."
                )

                Spacer(modifier = Modifier.height(24.dp))

                // Privacy notice banner
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF161B22), RoundedCornerShape(10.dp))
                        .padding(16.dp)
                ) {
                    Text(
                        "ℹ  By tapping \"I Agree\", you confirm that you have read and understood the above information and voluntarily consent to participate in this eye-tracking session.",
                        color = Color(0xFF8B949E),
                        fontSize = 12.sp,
                        textAlign = TextAlign.Center
                    )
                }

                Spacer(modifier = Modifier.height(24.dp))
            }

            // Buttons — logic unchanged
            Column(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.padding(bottom = 40.dp)
            ) {
                Button(
                    onClick = onAgree,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFF238636)
                    )
                ) {
                    Text(
                        "I Agree",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                }

                OutlinedButton(
                    onClick = onDecline,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.outlinedButtonColors(
                        contentColor = Color(0xFF8B949E)
                    )
                ) {
                    Text(
                        "Decline",
                        fontSize = 14.sp
                    )
                }
            }
        }
    }
}

@Composable
private fun ConsentSection(title: String, body: String) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFF161B22), RoundedCornerShape(10.dp))
            .padding(16.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                title,
                color = Color.White,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                body,
                color = Color(0xFF8B949E),
                fontSize = 13.sp,
                lineHeight = 20.sp
            )
        }
    }
}