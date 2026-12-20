package ro.remotecontrol.client

import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject

class MainActivity : AppCompatActivity() {
    private lateinit var server: EditText
    private lateinit var code: EditText
    private lateinit var status: TextView
    private lateinit var share: Button
    private lateinit var stop: Button
    private lateinit var host: Button
    private lateinit var join: Button
    private var socket: WebSocket? = null
    private val client = OkHttpClient()
    private val projectionRequest = 4102
    private var approved = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val layout = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(32, 48, 32, 32) }
        fun label(text: String) = TextView(this).apply { this.text = text; textSize = 16f }
        server = EditText(this).apply { setText("wss://control-la-distanta-signaling.onrender.com"); setSingleLine(true) }
        code = EditText(this).apply { hint = "Cod din 6 cifre"; setSingleLine(true) }
        status = label("Client Android. Introdu adresa WSS a serverului.")
        host = Button(this).apply { text = "Pregătește acest dispozitiv" }
        join = Button(this).apply { text = "Solicită conectarea" }
        share = Button(this).apply { text = "Partajează ecranul"; isEnabled = false }
        stop = Button(this).apply { text = "Oprește sesiunea"; isEnabled = false }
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

        host.setOnClickListener { connectAsHost() }
        join.setOnClickListener { connectAsController() }
        share.setOnClickListener { if (approved) requestScreenCapture() }
        stop.setOnClickListener { send("stop"); stopSharing(); closeSocket() }
    }

    private fun connectAsHost() {
        val url = server.text.toString().trim()
        if (!url.startsWith("wss://")) { status.text = "Adresa trebuie să înceapă cu wss://"; return }
        openSocket(url) { send("host") }
    }

    private fun connectAsController() {
        val url = server.text.toString().trim()
        val value = code.text.toString().trim()
        if (!url.startsWith("wss://")) { status.text = "Adresa trebuie să înceapă cu wss://"; return }
        if (!value.matches(Regex("\\d{6}"))) { status.text = "Introdu un cod din 6 cifre."; return }
        openSocket(url) { send("join", "code" to value) }
    }

    private fun openSocket(url: String, afterOpen: () -> Unit) {
        closeSocket()
        status.text = "Se conectează la serverul securizat..."
        val request = Request.Builder().url(url).build()
        socket = client.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                runOnUiThread { status.text = "Conectat la serverul WSS."; afterOpen() }
            }
            override fun onMessage(webSocket: WebSocket, text: String) {
                runOnUiThread { handleMessage(text) }
            }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                runOnUiThread { status.text = "Eroare WSS: ${t.localizedMessage ?: "conexiune indisponibilă"}" }
            }
            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                runOnUiThread { approved = false; share.isEnabled = false; stop.isEnabled = false; status.text = "Conexiunea s-a închis." }
            }
        })
    }

    private fun send(type: String, vararg values: Pair<String, String>) {
        val json = JSONObject().put("type", type)
        values.forEach { json.put(it.first, it.second) }
        socket?.send(json.toString())
    }

    private fun handleMessage(raw: String) {
        val msg = JSONObject(raw)
        when (msg.optString("type")) {
            "host-ready" -> { code.setText(msg.optString("code")); status.text = "Codul sesiunii este afișat. Așteaptă solicitarea." }
            "approval-request" -> AlertDialog.Builder(this)
                .setTitle("Solicitare de conectare")
                .setMessage("Un dispozitiv solicită acces. Aprobi numai dacă recunoști persoana și ai autorizat sesiunea.")
                .setPositiveButton("Aprobă") { _, _ -> send("approve") }
                .setNegativeButton("Refuză") { _, _ -> send("reject") }
                .setCancelable(false).show()
            "waiting-approval" -> status.text = "Solicitarea a fost trimisă. Așteaptă aprobarea."
            "approved" -> { approved = true; share.isEnabled = true; stop.isEnabled = true; status.text = "Sesiune aprobată. Partajarea ecranului pornește numai după confirmarea Android." }
            "join-error", "rejected", "session-ended", "error" -> status.text = msg.optString("message")
        }
    }

    private fun requestScreenCapture() {
        val manager = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        startActivityForResult(manager.createScreenCaptureIntent(), projectionRequest)
    }

    @Deprecated("Callback compatibil pentru demonstrația MediaProjection")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == projectionRequest && resultCode == Activity.RESULT_OK && data != null && approved) {
            val service = Intent(this, ScreenShareService::class.java).apply {
                putExtra("resultCode", resultCode)
                putExtra("projectionData", data)
            }
            startForegroundService(service)
            status.text = "Captura locală este autorizată. Transmiterea WebRTC nu este încă implementată."
        } else if (requestCode == projectionRequest) status.text = "Partajarea a fost refuzată sau sesiunea nu mai este aprobată."
    }

    private fun stopSharing() {
        stopService(Intent(this, ScreenShareService::class.java))
        approved = false
        share.isEnabled = false
        stop.isEnabled = false
        status.text = "Sesiunea a fost oprită."
    }

    private fun closeSocket() { socket?.close(1000, "Închis de utilizator"); socket = null }
    override fun onDestroy() { stopSharing(); closeSocket(); client.dispatcher.executorService.shutdown(); super.onDestroy() }
}
