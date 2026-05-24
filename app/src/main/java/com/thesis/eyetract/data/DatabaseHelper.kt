package com.thesis.eyetract.data

import android.content.ContentValues
import android.content.Context
import android.util.Log
import net.sqlcipher.database.SQLiteDatabase

private const val TAG = "EyeTract_DB"
private const val DATABASE_NAME = "eyetract.db"
private const val DATABASE_VERSION = 1

class DatabaseHelper private constructor(
    context: Context,
    password: String
) {

    private val db: SQLiteDatabase

    init {
        SQLiteDatabase.loadLibs(context)
        val dbPath = context.getDatabasePath(DATABASE_NAME)
        dbPath.parentFile?.mkdirs()
        db = SQLiteDatabase.openOrCreateDatabase(dbPath, password, null, null)
        createTables()
        Log.d(TAG, "SQLCipher AES-256 encrypted database opened successfully")
    }

    private fun createTables() {
        Log.d(TAG, "Creating database tables")

        db.execSQL("""
            CREATE TABLE IF NOT EXISTS SESSION (
                session_id TEXT PRIMARY KEY,
                participant_code TEXT,
                ad_material_id TEXT,
                participant_group TEXT,
                date_conducted TEXT,
                duration_seconds INTEGER,
                total_gaze_points INTEGER,
                calibration_success INTEGER,
                synced INTEGER DEFAULT 0
            )
        """.trimIndent())

        db.execSQL("""
            CREATE TABLE IF NOT EXISTS PARTICIPANT (
                participant_code TEXT PRIMARY KEY,
                session_id TEXT,
                group_label TEXT,
                consent_given INTEGER,
                date_registered TEXT
            )
        """.trimIndent())

        db.execSQL("""
            CREATE TABLE IF NOT EXISTS ADVERTISEMENT (
                ad_material_id TEXT PRIMARY KEY,
                ad_name TEXT,
                ad_category TEXT,
                download_url TEXT
            )
        """.trimIndent())

        db.execSQL("""
            CREATE TABLE IF NOT EXISTS CALIBRATION_PARAMETERS (
                session_id TEXT PRIMARY KEY,
                coef_x TEXT,
                coef_y TEXT,
                sample_count INTEGER,
                screen_width REAL,
                screen_height REAL
            )
        """.trimIndent())

        db.execSQL("""
            CREATE TABLE IF NOT EXISTS HEATMAP_OUTPUT (
                session_id TEXT PRIMARY KEY,
                top_zone TEXT,
                zone_1_label TEXT,
                zone_1_percent INTEGER,
                zone_2_label TEXT,
                zone_2_percent INTEGER,
                zone_3_label TEXT,
                zone_3_percent INTEGER,
                zone_4_label TEXT,
                zone_4_percent INTEGER,
                firebase_storage_path TEXT,
                synced INTEGER DEFAULT 0
            )
        """.trimIndent())

        Log.d(TAG, "All 5 tables created successfully")
    }

    // ─── SESSION ────────────────────────────────────────────────

    fun insertSession(
        sessionId: String,
        participantCode: String,
        adMaterialId: String,
        participantGroup: String,
        dateConducted: String,
        durationSeconds: Int,
        totalGazePoints: Int,
        calibrationSuccess: Int
    ): Boolean {
        return try {
            val values = ContentValues().apply {
                put("session_id", sessionId)
                put("participant_code", participantCode)
                put("ad_material_id", adMaterialId)
                put("participant_group", participantGroup)
                put("date_conducted", dateConducted)
                put("duration_seconds", durationSeconds)
                put("total_gaze_points", totalGazePoints)
                put("calibration_success", calibrationSuccess)
                put("synced", 0)
            }
            db.insertOrThrow("SESSION", null, values)
            Log.d(TAG, "Session inserted: $sessionId")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to insert session: ${e.message}")
            false
        }
    }

    fun markSessionSynced(sessionId: String): Boolean {
        return try {
            val values = ContentValues().apply { put("synced", 1) }
            db.update("SESSION", values, "session_id = ?", arrayOf(sessionId))
            Log.d(TAG, "Session marked synced: $sessionId")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to mark session synced: ${e.message}")
            false
        }
    }

    fun getAllSessions(): List<Map<String, String>> {
        val sessions = mutableListOf<Map<String, String>>()
        return try {
            val cursor = db.rawQuery(
                "SELECT * FROM SESSION ORDER BY date_conducted DESC", null
            )
            while (cursor.moveToNext()) {
                val row = mutableMapOf<String, String>()
                for (i in 0 until cursor.columnCount) {
                    row[cursor.getColumnName(i)] = cursor.getString(i) ?: ""
                }
                sessions.add(row)
            }
            cursor.close()
            Log.d(TAG, "Fetched ${sessions.size} sessions")
            sessions
        } catch (e: Exception) {
            Log.e(TAG, "Failed to get sessions: ${e.message}")
            sessions
        }
    }

    fun deleteSession(sessionId: String): Boolean {
        return try {
            db.delete("SESSION", "session_id = ?", arrayOf(sessionId))
            db.delete("HEATMAP_OUTPUT", "session_id = ?", arrayOf(sessionId))
            db.delete("CALIBRATION_PARAMETERS", "session_id = ?", arrayOf(sessionId))
            Log.d(TAG, "Session deleted: $sessionId")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to delete session: ${e.message}")
            false
        }
    }

    // ─── HEATMAP OUTPUT ─────────────────────────────────────────

    fun insertHeatmapOutput(
        sessionId: String,
        topZone: String,
        zone1Label: String, zone1Percent: Int,
        zone2Label: String, zone2Percent: Int,
        zone3Label: String, zone3Percent: Int,
        zone4Label: String, zone4Percent: Int,
        firebaseStoragePath: String
    ): Boolean {
        return try {
            val values = ContentValues().apply {
                put("session_id", sessionId)
                put("top_zone", topZone)
                put("zone_1_label", zone1Label)
                put("zone_1_percent", zone1Percent)
                put("zone_2_label", zone2Label)
                put("zone_2_percent", zone2Percent)
                put("zone_3_label", zone3Label)
                put("zone_3_percent", zone3Percent)
                put("zone_4_label", zone4Label)
                put("zone_4_percent", zone4Percent)
                put("firebase_storage_path", firebaseStoragePath)
                put("synced", 0)
            }
            db.insertOrThrow("HEATMAP_OUTPUT", null, values)
            Log.d(TAG, "Heatmap output inserted for session: $sessionId")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to insert heatmap output: ${e.message}")
            false
        }
    }

    fun markHeatmapSynced(sessionId: String): Boolean {
        return try {
            val values = ContentValues().apply { put("synced", 1) }
            db.update("HEATMAP_OUTPUT", values, "session_id = ?", arrayOf(sessionId))
            Log.d(TAG, "Heatmap marked synced: $sessionId")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to mark heatmap synced: ${e.message}")
            false
        }
    }

    // ─── CALIBRATION PARAMETERS ─────────────────────────────────

    fun insertCalibrationParameters(
        sessionId: String,
        coefX: String,
        coefY: String,
        sampleCount: Int,
        screenWidth: Float,
        screenHeight: Float
    ): Boolean {
        return try {
            val values = ContentValues().apply {
                put("session_id", sessionId)
                put("coef_x", coefX)
                put("coef_y", coefY)
                put("sample_count", sampleCount)
                put("screen_width", screenWidth)
                put("screen_height", screenHeight)
            }
            db.insertOrThrow("CALIBRATION_PARAMETERS", null, values)
            Log.d(TAG, "Calibration parameters inserted for session: $sessionId")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to insert calibration parameters: ${e.message}")
            false
        }
    }

    // ─── PARTICIPANT ─────────────────────────────────────────────

    fun insertParticipant(
        participantCode: String,
        sessionId: String,
        groupLabel: String,
        consentGiven: Int,
        dateRegistered: String
    ): Boolean {
        return try {
            val values = ContentValues().apply {
                put("participant_code", participantCode)
                put("session_id", sessionId)
                put("group_label", groupLabel)
                put("consent_given", consentGiven)
                put("date_registered", dateRegistered)
            }
            db.insertOrThrow("PARTICIPANT", null, values)
            Log.d(TAG, "Participant inserted: $participantCode")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to insert participant: ${e.message}")
            false
        }
    }

    // ─── ADVERTISEMENT ───────────────────────────────────────────

    fun insertAdvertisement(
        adMaterialId: String,
        adName: String,
        adCategory: String,
        downloadUrl: String
    ): Boolean {
        return try {
            val values = ContentValues().apply {
                put("ad_material_id", adMaterialId)
                put("ad_name", adName)
                put("ad_category", adCategory)
                put("download_url", downloadUrl)
            }
            db.insertOrThrow("ADVERTISEMENT", null, values)
            Log.d(TAG, "Advertisement inserted: $adMaterialId")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to insert advertisement: ${e.message}")
            false
        }
    }

    fun getHeatmapOutput(sessionId: String): Map<String, String>? {
        return try {
            val cursor = db.rawQuery(
                "SELECT * FROM HEATMAP_OUTPUT WHERE session_id = ?",
                arrayOf(sessionId)
            )

            val row = if (cursor.moveToFirst()) {
                val map = mutableMapOf<String, String>()
                for (i in 0 until cursor.columnCount) {
                    map[cursor.getColumnName(i)] = cursor.getString(i) ?: ""
                }
                map
            } else null

            cursor.close()
            row
        } catch (e: Exception) {
            Log.e(TAG, "Failed to get heatmap output: ${e.message}")
            null
        }
    }

    companion object {
        @Volatile
        private var instance: DatabaseHelper? = null

        fun getInstance(context: Context, password: String): DatabaseHelper {
            return instance ?: synchronized(this) {
                instance ?: DatabaseHelper(
                    context.applicationContext,
                    password
                ).also { instance = it }
            }
        }
    }
}