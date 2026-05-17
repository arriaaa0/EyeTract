package com.thesis.eyetract.ui.screens.login

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.firebase.auth.ktx.auth
import com.google.firebase.ktx.Firebase
import com.thesis.eyetract.R
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

@Composable
fun LoginScreen(
    onLoginSuccess: () -> Unit
) {
    val auth         = remember { Firebase.auth }
    val scope        = rememberCoroutineScope()
    val focusManager = LocalFocusManager.current

    var email        by remember { mutableStateOf("") }
    var password     by remember { mutableStateOf("") }
    var isLoading    by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var showPassword by remember { mutableStateOf(false) }

    // If already signed in, skip login
    LaunchedEffect(Unit) {
        if (auth.currentUser != null) {
            onLoginSuccess()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0D1117)),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(0.dp)
        ) {
            // App logo
            Image(
                painter = painterResource(id = R.mipmap.ic_launcher_foreground),
                contentDescription = "EyeTract Logo",
                modifier = Modifier
                    .size(80.dp)
                    .background(Color(0xFF1A3A6B), RoundedCornerShape(16.dp))
            )

            Spacer(modifier = Modifier.height(16.dp))

            // Logo / Title
            Text(
                "EyeTract",
                color = Color.White,
                fontSize = 36.sp,
                fontWeight = FontWeight.Bold
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                "Advertisement Attention Analytics",
                color = Color(0xFF8B949E),
                fontSize = 13.sp,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                "ADT Market Research Services",
                color = Color(0xFF58A6FF),
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                textAlign = TextAlign.Center
            )

            Spacer(modifier = Modifier.height(40.dp))

            // Card
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFF161B22), RoundedCornerShape(16.dp))
                    .padding(24.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    Text(
                        "Admin Sign In",
                        color = Color.White,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold
                    )

                    // Email field
                    OutlinedTextField(
                        value = email,
                        onValueChange = {
                            email = it.trim()
                            errorMessage = null
                        },
                        label = { Text("Email", color = Color(0xFF8B949E)) },
                        placeholder = { Text("admin@adt.com", color = Color(0xFF30363D)) },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Email,
                            imeAction    = ImeAction.Next
                        ),
                        keyboardActions = KeyboardActions(
                            onNext = { focusManager.moveFocus(FocusDirection.Down) }
                        ),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor     = Color.White,
                            unfocusedTextColor   = Color.White,
                            focusedBorderColor   = Color(0xFF1F6FEB),
                            unfocusedBorderColor = Color(0xFF30363D),
                            cursorColor          = Color(0xFF58A6FF)
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )

                    // Password field
                    OutlinedTextField(
                        value = password,
                        onValueChange = {
                            password = it
                            errorMessage = null
                        },
                        label = { Text("Password", color = Color(0xFF8B949E)) },
                        singleLine = true,
                        visualTransformation = if (showPassword)
                            VisualTransformation.None
                        else
                            PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Password,
                            imeAction    = ImeAction.Done
                        ),
                        keyboardActions = KeyboardActions(
                            onDone = {
                                focusManager.clearFocus()
                                if (email.isNotBlank() && password.isNotBlank() && !isLoading) {
                                    scope.launch {
                                        isLoading = true
                                        errorMessage = null
                                        try {
                                            auth.signInWithEmailAndPassword(email, password).await()
                                            onLoginSuccess()
                                        } catch (e: Exception) {
                                            errorMessage = when {
                                                e.message?.contains("password") == true ->
                                                    "Incorrect password."
                                                e.message?.contains("user") == true ->
                                                    "No account found with this email."
                                                e.message?.contains("network") == true ->
                                                    "Network error. Check your connection."
                                                else -> "Sign in failed. Please try again."
                                            }
                                        } finally {
                                            isLoading = false
                                        }
                                    }
                                }
                            }
                        ),
                        trailingIcon = {
                            TextButton(
                                onClick = { showPassword = !showPassword },
                                contentPadding = PaddingValues(horizontal = 8.dp)
                            ) {
                                Text(
                                    if (showPassword) "Hide" else "Show",
                                    color = Color(0xFF8B949E),
                                    fontSize = 12.sp
                                )
                            }
                        },
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor     = Color.White,
                            unfocusedTextColor   = Color.White,
                            focusedBorderColor   = Color(0xFF1F6FEB),
                            unfocusedBorderColor = Color(0xFF30363D),
                            cursorColor          = Color(0xFF58A6FF)
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )

                    // Error message
                    errorMessage?.let { msg ->
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(Color(0xFF3D1F1F), RoundedCornerShape(8.dp))
                                .padding(horizontal = 12.dp, vertical = 8.dp)
                        ) {
                            Text(msg, color = Color(0xFFF0883E), fontSize = 13.sp)
                        }
                    }

                    // Sign in button
                    Button(
                        onClick = {
                            focusManager.clearFocus()
                            scope.launch {
                                isLoading = true
                                errorMessage = null
                                try {
                                    auth.signInWithEmailAndPassword(email, password).await()
                                    onLoginSuccess()
                                } catch (e: Exception) {
                                    errorMessage = when {
                                        e.message?.contains("password") == true ->
                                            "Incorrect password."
                                        e.message?.contains("user") == true ->
                                            "No account found with this email."
                                        e.message?.contains("network") == true ->
                                            "Network error. Check your connection."
                                        else -> "Sign in failed. Please try again."
                                    }
                                } finally {
                                    isLoading = false
                                }
                            }
                        },
                        enabled = email.isNotBlank() && password.isNotBlank() && !isLoading,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color(0xFF238636),
                            disabledContainerColor = Color(0xFF238636).copy(alpha = 0.4f)
                        ),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp)
                    ) {
                        if (isLoading) {
                            CircularProgressIndicator(
                                color = Color.White,
                                modifier = Modifier.size(20.dp),
                                strokeWidth = 2.dp
                            )
                        } else {
                            Text(
                                "Sign In",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(24.dp))

            Text(
                "Authorized personnel only",
                color = Color(0xFF30363D),
                fontSize = 11.sp,
                textAlign = TextAlign.Center
            )
        }
    }
}