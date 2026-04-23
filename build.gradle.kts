// ─── EyeTract — build.gradle.kts (Project level) ───────────────────────────

plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.compose) apply false
    // Required for Firebase google-services.json processing
    id("com.google.gms.google-services") version "4.4.2" apply false
}
