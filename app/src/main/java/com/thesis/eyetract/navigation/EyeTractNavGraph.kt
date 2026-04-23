// ─── EyeTract — navigation/EyeTractNavGraph.kt ──────────────────────────────
// Wires all 7 mobile screens per the thesis navigation flow:
// Login → Home → NewSession → Consent → Calibration → AdViewing → Heatmap → SessionSaved
// ────────────────────────────────────────────────────────────────────────────

package com.thesis.eyetract.navigation

import androidx.compose.runtime.Composable
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.thesis.eyetract.ui.screens.adviewing.AdViewingScreen
import com.thesis.eyetract.ui.screens.calibration.CalibrationScreen
import com.thesis.eyetract.ui.screens.consent.InformedConsentScreen
import com.thesis.eyetract.ui.screens.heatmap.HeatmapResultScreen
import com.thesis.eyetract.ui.screens.home.HomeScreen
import com.thesis.eyetract.ui.screens.login.LoginScreen
import com.thesis.eyetract.ui.screens.newsession.NewSessionScreen
import com.thesis.eyetract.ui.screens.sessionsaved.SessionSavedScreen

// ── Route constants ──────────────────────────────────────────────────────────
object EyeTractRoutes {
    const val LOGIN            = "login"
    const val HOME             = "home"
    const val NEW_SESSION      = "new_session"
    const val CONSENT          = "consent/{participantCode}/{adMaterialId}"
    const val CALIBRATION      = "calibration/{participantCode}/{adMaterialId}"
    const val AD_VIEWING       = "ad_viewing/{sessionId}/{adMaterialId}"
    const val HEATMAP_RESULT   = "heatmap_result/{sessionId}"
    const val SESSION_SAVED    = "session_saved/{sessionId}"

    // Builder helpers — avoids string interpolation at call sites
    fun consent(participantCode: String, adMaterialId: String) =
        "consent/$participantCode/$adMaterialId"

    fun calibration(participantCode: String, adMaterialId: String) =
        "calibration/$participantCode/$adMaterialId"

    fun adViewing(sessionId: String, adMaterialId: String) =
        "ad_viewing/$sessionId/$adMaterialId"

    fun heatmapResult(sessionId: String) =
        "heatmap_result/$sessionId"

    fun sessionSaved(sessionId: String) =
        "session_saved/$sessionId"
}

// ── Nav graph ────────────────────────────────────────────────────────────────
@Composable
fun EyeTractNavGraph(
    navController: NavHostController = rememberNavController(),
    startDestination: String = EyeTractRoutes.LOGIN
) {
    NavHost(
        navController = navController,
        startDestination = startDestination
    ) {

        // ── Screen 1: Splash / Login ──────────────────────────────────────
        composable(EyeTractRoutes.LOGIN) {
            LoginScreen(
                onLoginSuccess = {
                    navController.navigate(EyeTractRoutes.HOME) {
                        // Clear login from back stack — user cannot go back to login
                        popUpTo(EyeTractRoutes.LOGIN) { inclusive = true }
                    }
                }
            )
        }

        // ── Screen 2: Home / Session Dashboard ───────────────────────────
        composable(EyeTractRoutes.HOME) {
            HomeScreen(
                onNewSessionClick = {
                    navController.navigate(EyeTractRoutes.NEW_SESSION)
                },
                onSessionClick = { sessionId ->
                    navController.navigate(EyeTractRoutes.heatmapResult(sessionId))
                },
                onLogout = {
                    navController.navigate(EyeTractRoutes.LOGIN) {
                        popUpTo(EyeTractRoutes.HOME) { inclusive = true }
                    }
                }
            )
        }

        // ── Screen 3: New Session Setup ───────────────────────────────────
        composable(EyeTractRoutes.NEW_SESSION) {
            NewSessionScreen(
                onConfirm = { participantCode, adMaterialId ->
                    navController.navigate(
                        EyeTractRoutes.consent(participantCode, adMaterialId)
                    )
                },
                onBack = { navController.popBackStack() }
            )
        }

        // ── Screen 4: Informed Consent (R.A. 10173) ───────────────────────
        composable(
            route = EyeTractRoutes.CONSENT,
            arguments = listOf(
                navArgument("participantCode") { type = NavType.StringType },
                navArgument("adMaterialId")   { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val participantCode = backStackEntry.arguments?.getString("participantCode") ?: ""
            val adMaterialId    = backStackEntry.arguments?.getString("adMaterialId") ?: ""
            InformedConsentScreen(
                participantCode = participantCode,
                adMaterialId = adMaterialId,
                onAgree = {
                    navController.navigate(
                        EyeTractRoutes.calibration(participantCode, adMaterialId)
                    )
                },
                onDecline = {
                    // Thesis: decline exits session, deletes all data, returns Home
                    navController.navigate(EyeTractRoutes.HOME) {
                        popUpTo(EyeTractRoutes.NEW_SESSION) { inclusive = true }
                    }
                }
            )
        }

        // ── Screen 5: Calibration ─────────────────────────────────────────
        composable(
            route = EyeTractRoutes.CALIBRATION,
            arguments = listOf(
                navArgument("participantCode") { type = NavType.StringType },
                navArgument("adMaterialId")   { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val participantCode = backStackEntry.arguments?.getString("participantCode") ?: ""
            val adMaterialId    = backStackEntry.arguments?.getString("adMaterialId") ?: ""
            CalibrationScreen(
                participantCode = participantCode,
                adMaterialId = adMaterialId,
                onCalibrationPassed = { sessionId ->
                    navController.navigate(
                        EyeTractRoutes.adViewing(sessionId, adMaterialId)
                    ) {
                        // Cannot go back to calibration once ad viewing starts
                        popUpTo(EyeTractRoutes.calibration(participantCode, adMaterialId)) {
                            inclusive = true
                        }
                    }
                },
                onCalibrationFailed = {
                    // Stay on calibration (recalibrate) — no nav needed, handled in screen
                }
            )
        }

        // ── Screen 6: Advertisement Viewing / Eye-Tracking ────────────────
        composable(
            route = EyeTractRoutes.AD_VIEWING,
            arguments = listOf(
                navArgument("sessionId")    { type = NavType.StringType },
                navArgument("adMaterialId") { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val sessionId    = backStackEntry.arguments?.getString("sessionId") ?: ""
            val adMaterialId = backStackEntry.arguments?.getString("adMaterialId") ?: ""
            AdViewingScreen(
                sessionId = sessionId,
                adMaterialId = adMaterialId,
                onSessionEnd = {
                    navController.navigate(EyeTractRoutes.heatmapResult(sessionId)) {
                        popUpTo(EyeTractRoutes.AD_VIEWING.split("/")[0]) { inclusive = true }
                    }
                }
            )
        }

        // ── Screen 7: Heatmap Result ──────────────────────────────────────
        composable(
            route = EyeTractRoutes.HEATMAP_RESULT,
            arguments = listOf(
                navArgument("sessionId") { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val sessionId = backStackEntry.arguments?.getString("sessionId") ?: ""
            HeatmapResultScreen(
                sessionId = sessionId,
                onSaveAndSync = {
                    navController.navigate(EyeTractRoutes.sessionSaved(sessionId)) {
                        popUpTo(EyeTractRoutes.heatmapResult(sessionId)) { inclusive = true }
                    }
                },
                onNewSession = {
                    navController.navigate(EyeTractRoutes.NEW_SESSION) {
                        popUpTo(EyeTractRoutes.HOME) { inclusive = false }
                    }
                },
                onHome = {
                    navController.navigate(EyeTractRoutes.HOME) {
                        popUpTo(EyeTractRoutes.HOME) { inclusive = true }
                    }
                }
            )
        }

        // ── Screen 8: Session Saved Confirmation ──────────────────────────
        composable(
            route = EyeTractRoutes.SESSION_SAVED,
            arguments = listOf(
                navArgument("sessionId") { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val sessionId = backStackEntry.arguments?.getString("sessionId") ?: ""
            SessionSavedScreen(
                sessionId = sessionId,
                onStartNextSession = {
                    // Thesis: loops directly to New Session Setup (screen 3)
                    navController.navigate(EyeTractRoutes.NEW_SESSION) {
                        popUpTo(EyeTractRoutes.HOME) { inclusive = false }
                    }
                },
                onReturnHome = {
                    navController.navigate(EyeTractRoutes.HOME) {
                        popUpTo(EyeTractRoutes.HOME) { inclusive = true }
                    }
                }
            )
        }
    }
}