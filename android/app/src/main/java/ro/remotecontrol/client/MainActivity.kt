package ro.remotecontrol.client

import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    private lateinit var server: EditText
    private lateinit var code: EditText
    private lateinit var status: TextView
    private val projectionRequest = 4102

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 48, 32, 32)
        }
        fun label(text: String) = TextView(this).apply { this.text = text; textSize = 16f }
        server = EditText(this).apply { hint = "wss://domeniul-tău.ro/ws"; setSingleLine(true) }
        code = EditText(this).apply { hint = "Cod din 6 cifre"; setSingleLine(true) }
        status = label("Client Android. Conexiunea securizată nu este configurată.")
        val host = Button(this).apply { text = "Pregătește acest dispozitiv" }
        val join = Button(this).apply { text = "Solicită conectarea" }
        val share = Button(this).apply { text = "Partajează ecranul"; isEnabled = false }
        val stop = Button(this).apply { text = "Oprește partajarea"; isEnabled = false }
        layout.addView(label("Control la distanță"))
        layout.addView(label("Server securizat (WSS)"))
        layout.addView(server)
        layout.addView(host)
        layout.addView(label("Codul sesiunii"))
        layout.addView(code)
        layout.addView(join)
        layout.addView(status)
        layout.addView(share)
        layout.addView(stop)
        setContentView(layout)

        host.setOnClickListener {
            status.text = "Pentru a primi o sesiune, conectează clientul la serverul WSS. Aprobarea va fi cerută aici."
        }
        join.setOnClickListener {
            val value = code.text.toString().trim()
            status.text = if (value.matches(Regex("\\d{6}"))) {
                "Codul are format valid. Clientul Android va solicita conectarea după configurarea semnalizării."
            } else "Introdu un cod de 6 cifre."
        }
        share.setOnClickListener { requestScreenCapture() }
        stop.setOnClickListener { stopService(Intent(this, ScreenShareService::class.java)); stop.isEnabled = false; status.text = "Partajarea a fost oprită." }
    }

    private fun requestScreenCapture() {
        // Android afișează dialogul oficial de consimțământ înainte de capturarea ecranului.
        val manager = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        startActivityForResult(manager.createScreenCaptureIntent(), projectionRequest)
    }

    @Deprecated("Callback compatibil pentru demonstrația MediaProjection")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == projectionRequest && resultCode == Activity.RESULT_OK && data != null) {
            val service = Intent(this, ScreenShareService::class.java).apply {
                putExtra("resultCode", resultCode)
                putExtra("projectionData", data)
            }
            startForegroundService(service)
            status.text = "Permisiunea de captură a fost acordată. Fluxul WebRTC nu este încă conectat."
        } else if (requestCode == projectionRequest) {
            status.text = "Ai refuzat partajarea ecranului."
        }
    }
}
