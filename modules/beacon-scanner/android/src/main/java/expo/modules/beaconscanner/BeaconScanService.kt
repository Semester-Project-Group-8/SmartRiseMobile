package expo.modules.beaconscanner

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.bluetooth.BluetoothManager
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class BeaconScanService : Service() {
    private var scanCallback: ScanCallback? = null
    private var beaconName: String? = null
    private var apiUrl: String? = null
    private var authToken: String? = null
    private val networkExecutor = Executors.newSingleThreadExecutor()
    private val trackedBeacons = mutableMapOf<String, TrackedBeacon>()
    private val pendingFinalExits = mutableMapOf<String, PendingFinalExit>()
    private val handler = android.os.Handler(android.os.Looper.getMainLooper())
    private val expireBeaconsRunnable = object : Runnable {
        override fun run() {
            expireBeacons()
            handler.postDelayed(this, BEACON_LOST_TIMEOUT_MS)
        }
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        try {
            ServiceCompat.startForeground(
                this,
                NOTIFICATION_ID,
                buildNotification(),
                foregroundServiceTypes(),
            )
        } catch (error: SecurityException) {
            Log.w(TAG, "Location FGS type not allowed, falling back.", error)
            ServiceCompat.startForeground(
                this,
                NOTIFICATION_ID,
                buildNotification(),
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE
                } else {
                    0
                },
            )
        }
    }

    private fun foregroundServiceTypes(): Int {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return 0
        }
        var types = ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE
        val hasLocation = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_FINE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED
        if (hasLocation) {
            types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
        }
        return types
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopScanning()
            stopSelf()
            return START_NOT_STICKY
        }

        // When Android restarts a sticky service after killing the app, the intent is null.
        // Fall back to the settings saved on the last start so heartbeats keep going.
        val prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
        val nextBeaconName: String?
        if (intent != null) {
            nextBeaconName = intent.getStringExtra(EXTRA_BEACON_NAME)
            apiUrl = intent.getStringExtra(EXTRA_API_URL)
            authToken = intent.getStringExtra(EXTRA_AUTH_TOKEN)
            prefs.edit()
                .putString(EXTRA_BEACON_NAME, nextBeaconName)
                .putString(EXTRA_API_URL, apiUrl)
                .putString(EXTRA_AUTH_TOKEN, authToken)
                .apply()
        } else {
            Log.d(TAG, "Service restarted by the system, restoring saved settings.")
            nextBeaconName = prefs.getString(EXTRA_BEACON_NAME, null)
            apiUrl = prefs.getString(EXTRA_API_URL, null)
            authToken = prefs.getString(EXTRA_AUTH_TOKEN, null)
        }

        if (nextBeaconName.isNullOrBlank()) {
            Log.w(TAG, "No beacon name configured.")
            stopSelf()
            return START_NOT_STICKY
        }

        if (scanCallback != null && beaconName != nextBeaconName) {
            stopScanning()
        }

        beaconName = nextBeaconName
        startScanning()
        return START_STICKY
    }

    override fun onDestroy() {
        stopScanning()
        handler.removeCallbacks(expireBeaconsRunnable)
        networkExecutor.shutdown()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startScanning() {
        
        val expectedName = beaconName
        if (expectedName.isNullOrBlank()) {
            Log.w(TAG, "No beacon name configured.")
            stopSelf()
            return
        }
        
        if (scanCallback != null) {
            return
        }

        if (!hasBluetoothPermission()) {
            Log.e(TAG, "Bluetooth scan permission is not granted.")
            stopSelf()
            return
        }

        val scanner = getSystemService(BluetoothManager::class.java)
            ?.adapter
            ?.bluetoothLeScanner

        if (scanner == null) {
            Log.e(TAG, "BLE scanner is unavailable.")
            stopSelf()
            return
        }

        val settings = ScanSettings.Builder()
            .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
            .build()
        val callback = object : ScanCallback() {
            override fun onScanResult(callbackType: Int, result: ScanResult) {
                handleBeaconDetected(result)
            }

            override fun onScanFailed(errorCode: Int) {
                Log.e(TAG, "BLE scan failed with error code $errorCode.")
                BeaconEventBus.emit(
                    "scanError",
                    mapOf("errorCode" to errorCode),
                )
            }
        }

        try {
            // Pass null to avoid hardware name filtering dropping beacons that don't put name in adv packet
            scanner.startScan(null, settings, callback)
            scanCallback = callback
            handler.post(expireBeaconsRunnable)
        } catch (error: SecurityException) {
            Log.e(TAG, "BLE scan permission was rejected.", error)
            stopSelf()
        }
    }

    private fun stopScanning() {
        handler.removeCallbacks(expireBeaconsRunnable)
        val callback = scanCallback
        if (callback != null && hasBluetoothPermission()) {
            getSystemService(BluetoothManager::class.java)
                ?.adapter
                ?.bluetoothLeScanner
                ?.stopScan(callback)
        }
        scanCallback = null
        trackedBeacons.clear()
        pendingFinalExits.clear()
    }

    private fun handleBeaconDetected(result: ScanResult) {
        val address = result.device.address
        val now = System.currentTimeMillis()
        val trackedBeacon = trackedBeacons[address]
        val expectedName = beaconName?.takeIf { it.isNotBlank() } ?: "BLESmart"
        val detectedName = result.scanRecord?.deviceName ?: result.device.name

        // Target and match only BLESmart_****** or matching expectedName
        val matches = (detectedName != null && detectedName.startsWith("BLESmart", ignoreCase = true)) ||
                      (result.device.name != null && result.device.name!!.startsWith("BLESmart", ignoreCase = true)) ||
                      (detectedName != null && detectedName.contains(expectedName, ignoreCase = true)) ||
                      (result.device.name != null && result.device.name!!.contains(expectedName, ignoreCase = true))

        if (!matches) {
            return
        }

        Log.d(TAG, "Matched BLESmart device: name=$detectedName, address=$address, rssi=${result.rssi}")
        
        if (trackedBeacon != null) {
            trackedBeacon.lastSeenAt = now
            trackedBeacon.rssi = result.rssi
            emitHeartbeatIfDue(trackedBeacon, now)
            return
        }
        
        val pendingExit = pendingFinalExits.remove(address)
        val beacon = if (pendingExit != null) {
            Log.d(TAG, "SmartRise returned before final exit: $address")
            TrackedBeacon(
                name = pendingExit.name,
                address = address,
                rssi = result.rssi,
                lastSeenAt = now,
                lastHeartbeatAt = pendingExit.lastHeartbeatAt,
            )
        } else {
            Log.d(TAG, "SmartRise entered range: $address, RSSI ${result.rssi}")
            TrackedBeacon(
                name = result.device.name ?: "SmartRise",
                address = address,
                rssi = result.rssi,
                lastSeenAt = now,
                lastHeartbeatAt = now,
            )
        }
            trackedBeacons[address] = beacon
            
            if (pendingExit == null) {
                BeaconEventBus.emit("beaconEntered", beacon.toEvent())
            } else {
                emitHeartbeatIfDue(beacon, now)
            }
            updateNotification()
    }

    private fun emitHeartbeatIfDue(beacon: TrackedBeacon, now: Long) {
        if (now - beacon.lastHeartbeatAt < BEACON_HEARTBEAT_INTERVAL_MS) {
            return
        }

        beacon.lastHeartbeatAt = now
        BeaconEventBus.emit("beaconHeartbeat", beacon.toEvent())
        sendHeartbeat()
    }

    // Sent from native code so it still works when the JS side is gone (app swiped away).
    private fun sendHeartbeat() {
        val baseUrl = apiUrl?.trimEnd('/')
        val token = authToken
        if (baseUrl.isNullOrBlank() || token.isNullOrBlank()) {
            Log.w(TAG, "Heartbeat skipped: API URL or auth token missing.")
            return
        }

        networkExecutor.execute {
            var connection: HttpURLConnection? = null
            try {
                connection = (URL("$baseUrl/api/desks/heartbeat").openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10_000
                    readTimeout = 10_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $token")
                }
                connection.outputStream.use { it.write("{}".toByteArray()) }
                val status = connection.responseCode
                if (status in 200..299) {
                    Log.d(TAG, "Heartbeat sent (HTTP $status).")
                } else {
                    Log.w(TAG, "Heartbeat rejected (HTTP $status).")
                }
            } catch (error: Exception) {
                Log.w(TAG, "Heartbeat request failed.", error)
            } finally {
                connection?.disconnect()
            }
        }
    }

    private fun expireBeacons() {
        val iterator = trackedBeacons.iterator()
        var changed = false
        val now = System.currentTimeMillis()
        val cutoff = now - BEACON_LOST_TIMEOUT_MS

        while (iterator.hasNext()) {
            val (address, beacon) = iterator.next()
            if (beacon.lastSeenAt < cutoff) {
                Log.d(TAG, "SmartRise left range: ${beacon.address}")
                iterator.remove()
                pendingFinalExits[address] = PendingFinalExit(
                    name = beacon.name,
                    address = beacon.address,
                    rssi = beacon.rssi,
                    leftAt = now,
                    lastHeartbeatAt = beacon.lastHeartbeatAt,
                )
                changed = true
            }
        }
        val pendingIterator = pendingFinalExits.iterator()
        while (pendingIterator.hasNext()) {
            val (address, pendingExit) = pendingIterator.next()
            if (pendingExit.leftAt < now - BEACON_FINAL_EXIT_TIMEOUT_MS) {
                pendingIterator.remove()
                BeaconEventBus.emit("beaconExited", pendingExit.toEvent())
                changed = true
            }
        }

        if (changed) {
            updateNotification()
        }
    }

    private fun updateNotification() {
        getSystemService(NotificationManager::class.java)
            ?.notify(NOTIFICATION_ID, buildNotification())
    }

    private fun hasBluetoothPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.BLUETOOTH_SCAN,
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.ACCESS_FINE_LOCATION,
            ) == PackageManager.PERMISSION_GRANTED ||
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.ACCESS_COARSE_LOCATION,
            ) == PackageManager.PERMISSION_GRANTED
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Beacon scanning",
                NotificationManager.IMPORTANCE_LOW,
            )
            getSystemService(NotificationManager::class.java)
                ?.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(): Notification {
        val nearest = trackedBeacons.values.maxByOrNull { it.rssi }
        val text = if (nearest == null) {
            "SmartRise is looking for nearby beacons."
        } else {
            "Near ${nearest.name} (${nearest.address})"
        }
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Beacon scanning active")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.stat_sys_data_bluetooth)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build()
    }

    private data class TrackedBeacon(
        val name: String,
        val address: String,
        var rssi: Int,
        var lastSeenAt: Long,
        var lastHeartbeatAt: Long,
    ) {
        fun toEvent(): Map<String, Any> = mapOf(
            "name" to name,
            "address" to address,
            "rssi" to rssi,
        )
    }
    
    private data class PendingFinalExit(
        val name: String,
        val address: String,
        var rssi: Int,
        var leftAt: Long,
        var lastHeartbeatAt: Long,
    ) {
        fun toEvent(): Map<String, Any> = mapOf(
            "name" to name,
            "address" to address,
            "rssi" to rssi,
        )
    }

    companion object {
        const val ACTION_START = "expo.modules.beaconscanner.action.START"
        const val ACTION_STOP = "expo.modules.beaconscanner.action.STOP"
        private const val CHANNEL_ID = "beacon_scanning"
        private const val NOTIFICATION_ID = 1001
        private const val TAG = "BeaconScanService"
        private const val BEACON_LOST_TIMEOUT_MS = 5000L
        private const val BEACON_HEARTBEAT_INTERVAL_MS = 30_000L
        const val EXTRA_BEACON_NAME = "extra_beacon_name"
        const val EXTRA_API_URL = "extra_api_url"
        const val EXTRA_AUTH_TOKEN = "extra_auth_token"
        const val PREFS_NAME = "beacon_scanner_service"
        private const val BEACON_FINAL_EXIT_TIMEOUT_MS = 60 * 60 * 1000L
    }
}
