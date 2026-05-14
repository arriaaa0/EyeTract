package com.thesis.eyetract

import android.app.Application
import com.thesis.eyetract.data.DatabaseHelper

class EyeTractApp : Application() {

    lateinit var database: DatabaseHelper
        private set

    override fun onCreate() {
        super.onCreate()
        database = DatabaseHelper.getInstance(this, BuildConfig.DB_PASSWORD)
    }
}