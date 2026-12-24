package expo.modules.sukoonprivaterecents

import android.app.Activity
import android.content.Context
import android.os.Build
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/**
 * Keeps health details out of Android's recent-apps view: it shows a blank card for Sukoon instead of a
 * picture of the last screen, which may be a chat, a result or a prescription.
 *
 * Only that picture. The person's own screenshots, to show a doctor, still work. Android can do this from
 * version 13; before that the only way is FLAG_SECURE, which blocks every screenshot, so older phones are
 * left as they are.
 */
class SukoonPrivateRecentsPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context): List<ReactActivityLifecycleListener> =
    listOf(PrivateRecents())
}

private class PrivateRecents : ReactActivityLifecycleListener {
  override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      activity.setRecentsScreenshotEnabled(false)
    }
  }
}
