package app.maapp

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Starts the focus guard again after the phone restarts or the app updates. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == Intent.ACTION_BOOT_COMPLETED || i.action == Intent.ACTION_MY_PACKAGE_REPLACED) GuardService.ensure(c)
    }
}
