package com.thesis.eyetract.navigation

import androidx.compose.runtime.Composable
import androidx.lifecycle.viewmodel.compose.viewModel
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
import com.thesis.eyetract.ui.viewmodel.GazeViewModel

object EyeTractRoutes {
    const val LOGIN          = "login"
    const val HOME           = "home"
    const val NEW_SESSION    = "new_session"
    const val CONSENT        = "consent/{participantCode}/{adMaterialId}"
    const val CALIBRATION    = "calibration/{participantCode}/{adMaterialId}"
    const val AD_VIEWING     = "ad_viewing/{sessionId}/{adMaterialId}"
    const val HEATMAP_RESULT = "heatmap_result/{sessionId}/{adMaterialId}"  // ← added adMaterialId
    const val SESSION_SAVED  = "session_saved/{sessionId}"

    fun consent(participantCode: String, adMaterialId: String) =
        "consent/$participantCode/$adMaterialId"
    fun calibration(participantCode: String, adMaterialId: String) =
        "calibration/$participantCode/$adMaterialId"
    fun adViewing(sessionId: String, adMaterialId: String) =
        "ad_viewing/$sessionId/$adMaterialId"
    fun heatmapResult(sessionId: String, adMaterialId: String) =  // ← added param
        "heatmap_result/$sessionId/$adMaterialId"
    fun sessionSaved(sessionId: String) =
        "session_saved/$sessionId"
}

@Composable
fun EyeTractNavGraph(
    navController: NavHostController = rememberNavController(),
    startDestination: String = EyeTractRoutes.LOGIN
) {
    val gazeViewModel: GazeViewModel = viewModel()

    NavHost(navController = navController, startDestination = startDestination) {

        composable(EyeTractRoutes.LOGIN) {
            LoginScreen(
                onLoginSuccess = {
                    navController.navigate(EyeTractRoutes.HOME) {
                        popUpTo(EyeTractRoutes.LOGIN) { inclusive = true }
                    }
                }
            )
        }

        composable(EyeTractRoutes.HOME) {
            HomeScreen(
                onNewSessionClick = {
                    navController.navigate(EyeTractRoutes.NEW_SESSION)
                },
                onSessionClick = { sessionId ->
                    // Home viewing past sessions — no ad overlay needed, pass empty
                    navController.navigate(EyeTractRoutes.heatmapResult(sessionId, ""))
                },
                onLogout = {
                    navController.navigate(EyeTractRoutes.LOGIN) {
                        popUpTo(EyeTractRoutes.HOME) { inclusive = true }
                    }
                }
            )
        }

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
                adMaterialId    = adMaterialId,
                onAgree = {
                    navController.navigate(
                        EyeTractRoutes.calibration(participantCode, adMaterialId)
                    )
                },
                onDecline = {
                    navController.navigate(EyeTractRoutes.HOME) {
                        popUpTo(EyeTractRoutes.NEW_SESSION) { inclusive = true }
                    }
                }
            )
        }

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
                participantCode     = participantCode,
                adMaterialId        = adMaterialId,
                onCalibrationPassed = { sessionId ->
                    navController.navigate(
                        EyeTractRoutes.adViewing(sessionId, adMaterialId)
                    ) {
                        popUpTo(
                            EyeTractRoutes.calibration(participantCode, adMaterialId)
                        ) { inclusive = true }
                    }
                },
                onCalibrationFailed = { },
                gazeViewModel = gazeViewModel
            )
        }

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
                sessionId    = sessionId,
                adMaterialId = adMaterialId,
                onSessionEnd = {
                    navController.navigate(
                        EyeTractRoutes.heatmapResult(sessionId, adMaterialId)  // ← passes adMaterialId
                    ) {
                        popUpTo(EyeTractRoutes.AD_VIEWING.split("/")[0]) { inclusive = true }
                    }
                },
                gazeViewModel = gazeViewModel
            )
        }

        composable(
            route = EyeTractRoutes.HEATMAP_RESULT,
            arguments = listOf(
                navArgument("sessionId")    { type = NavType.StringType },
                navArgument("adMaterialId") { type = NavType.StringType }  // ← new
            )
        ) { backStackEntry ->
            val sessionId    = backStackEntry.arguments?.getString("sessionId") ?: ""
            val adMaterialId = backStackEntry.arguments?.getString("adMaterialId") ?: ""
            HeatmapResultScreen(
                sessionId    = sessionId,
                adMaterialId = adMaterialId,                                // ← new
                onSaveAndSync = {
                    navController.navigate(EyeTractRoutes.sessionSaved(sessionId)) {
                        popUpTo(
                            EyeTractRoutes.heatmapResult(sessionId, adMaterialId)
                        ) { inclusive = true }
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
                },
                gazeViewModel = gazeViewModel
            )
        }

        composable(
            route = EyeTractRoutes.SESSION_SAVED,
            arguments = listOf(
                navArgument("sessionId") { type = NavType.StringType }
            )
        ) { backStackEntry ->
            val sessionId = backStackEntry.arguments?.getString("sessionId") ?: ""
            SessionSavedScreen(
                sessionId          = sessionId,
                onStartNextSession = {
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