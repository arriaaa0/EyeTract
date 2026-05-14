// ─── EyeTract — app/build.gradle.kts ───────────────────────────────────────
// Matches thesis Table 7: Kotlin · Android SDK API 26+ · CameraX · MediaPipe
// Face Mesh · SQLite + SQLCipher · Firebase · JUnit · Jetpack Compose
// ────────────────────────────────────────────────────────────────────────────

import java.util.Properties

val localProperties = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) load(file.inputStream())
}

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    // Firebase – Google services plugin for google-services.json processing
    id("com.google.gms.google-services")
}

android {
    namespace = "com.thesis.eyetract"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.thesis.eyetract"
        // Thesis Table 7: Android SDK API 26+ (Android 8.0 Oreo)
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        // Exposes db_password from local.properties as BuildConfig.DB_PASSWORD
        buildConfigField(
            "String",
            "DB_PASSWORD",
            "\"${localProperties.getProperty("db_password", "eyetract2026")}\""
        )
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }

    kotlinOptions {
        jvmTarget = "11"
    }

    buildFeatures {
        compose = true
        buildConfig = true  // needed for BuildConfig.DB_PASSWORD
    }

    // Allows android.util.Log and other Android stubs to return default values
    // in JUnit tests instead of throwing RuntimeException.
    // Does NOT affect the running app — only JUnit behavior.
    testOptions {
        unitTests {
            isReturnDefaultValues = true
        }
    }

    // Exclude conflicting META-INF files from MediaPipe / TFLite transitive deps
    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
            excludes += "META-INF/DEPENDENCIES"
        }
    }
}

dependencies {

    // ── Jetpack Compose BOM ────────────────────────────────────────────────
    val composeBom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(composeBom)
    androidTestImplementation(composeBom)

    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    debugImplementation("androidx.compose.ui:ui-tooling")
    debugImplementation("androidx.compose.ui:ui-test-manifest")

    // ── Core AndroidX ──────────────────────────────────────────────────────
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.activity:activity-compose:1.9.3")

    // ── Navigation (Compose) ───────────────────────────────────────────────
    implementation("androidx.navigation:navigation-compose:2.8.5")

    // ── ViewModel + StateFlow (Compose-aware) ──────────────────────────────
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")

    // ── CameraX (thesis Table 7: real-time camera frame capture) ──────────
    val cameraVersion = "1.4.1"
    implementation("androidx.camera:camera-core:$cameraVersion")
    implementation("androidx.camera:camera-camera2:$cameraVersion")
    implementation("androidx.camera:camera-lifecycle:$cameraVersion")
    implementation("androidx.camera:camera-view:$cameraVersion")          // PreviewView

    // ── MediaPipe Face Mesh (thesis: 478-point facial landmark detection) ──
    // MediaPipe Tasks Vision includes Face Landmarker (replaces legacy FaceMesh)
    implementation("com.google.mediapipe:tasks-vision:0.10.14")

    // ── Firebase BOM (thesis Table 7: Auth, Firestore, Storage, Hosting) ──
    val firebaseBom = platform("com.google.firebase:firebase-bom:33.7.0")
    implementation(firebaseBom)
    implementation("com.google.firebase:firebase-auth-ktx")
    implementation("com.google.firebase:firebase-firestore-ktx")
    implementation("com.google.firebase:firebase-storage-ktx")

    // ── SQLCipher + SQLite (thesis: AES-256 on-device encrypted database) ─
    implementation("net.zetetic:sqlcipher-android:4.5.7")
    implementation("androidx.sqlite:sqlite-ktx:2.4.0")

    // ── Coroutines ─────────────────────────────────────────────────────────
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.8.1")

    // ── Image loading (advertisement display) ─────────────────────────────
    implementation("io.coil-kt:coil-compose:2.7.0")

    // ── DataStore (lightweight preferences for session state) ─────────────
    implementation("androidx.datastore:datastore-preferences:1.1.1")

    // ── Accompanist (permissions — camera runtime permission) ─────────────
    implementation("com.google.accompanist:accompanist-permissions:0.36.0")

    // ── Testing (thesis Table 7: JUnit + Android Testing Support Library) ─
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.6.1")
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.8.1")
    testImplementation("io.mockk:mockk:1.13.13")
}