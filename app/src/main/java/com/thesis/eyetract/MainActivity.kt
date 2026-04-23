package com.thesis.eyetract

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.thesis.eyetract.navigation.EyeTractNavGraph
import com.thesis.eyetract.ui.theme.EyeTractTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            EyeTractTheme {
                EyeTractNavGraph()
            }
        }
    }
}