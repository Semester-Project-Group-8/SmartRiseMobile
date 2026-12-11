package expo.modules.beaconscanner

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.content.Intent
import androidx.core.content.ContextCompat
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class StartOptions : Record {
    @Field
    val beaconName: String? = null

    @Field
    val apiUrl: String? = null

    @Field
    val authToken: String? = null
}

class BeaconScannerModule : Module() {

    override fun definition() = ModuleDefinition {
        Name("BeaconScanner")

        Events("beaconEntered", "beaconExited", "beaconHeartbeat", "scanError")

        Function("startBackgroundScanning") { options: StartOptions? ->
            val context = appContext.reactContext
                ?: throw IllegalStateException("Android context is unavailable.")
            val intent = Intent(context, BeaconScanService::class.java).apply {
                action = BeaconScanService.ACTION_START
                putExtra(BeaconScanService.EXTRA_BEACON_NAME, options?.beaconName)
                putExtra(BeaconScanService.EXTRA_API_URL, options?.apiUrl)
                putExtra(BeaconScanService.EXTRA_AUTH_TOKEN, options?.authToken)
            }

            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                ContextCompat.startForegroundService(context, intent)
            } else {
                context.startService(intent)
            }
        }

        Function("stopBackgroundScanning") {
            val context = appContext.reactContext
                ?: throw IllegalStateException("Android context is unavailable.")
            // Explicit stop (logout): forget the saved token so a restart can't reuse it.
            context.getSharedPreferences(BeaconScanService.PREFS_NAME, android.content.Context.MODE_PRIVATE)
                .edit()
                .clear()
                .apply()
            context.stopService(Intent(context, BeaconScanService::class.java))
        }

        OnCreate {
            BeaconEventBus.addListener { eventName, event ->
                sendEvent(eventName, event)
            }
        }

        OnDestroy {
            BeaconEventBus.removeListener()
        }
    }
}