package expo.modules.lifeboardnotifications

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log

class LifeBoardNotificationListenerService : NotificationListenerService() {

  override fun onListenerConnected() {
    super.onListenerConnected()

    Log.d(
      "LifeBoardWallet",
      "Notification Listener connecté"
    )
  }

  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    super.onNotificationPosted(sbn)

    if (sbn == null) return

    val packageName = sbn.packageName

    val isGoogleWallet =
      packageName == "com.google.android.apps.walletnfcrel"

    val isTest =
      packageName == "com.android.shell"

    if (!isGoogleWallet && !isTest) {
      return
    }

    val extras = sbn.notification.extras

    val title = extras
      .getCharSequence(Notification.EXTRA_TITLE)
      ?.toString()

    val text = extras
      .getCharSequence(Notification.EXTRA_TEXT)
      ?.toString()

    val bigText = extras
      .getCharSequence(Notification.EXTRA_BIG_TEXT)
      ?.toString()

    Log.d(
      "LifeBoardWallet",
      "Package=$packageName | Title=$title | Text=$text"
    )

    val notificationData = mapOf<String, Any?>(
      "notificationKey" to sbn.key,
      "packageName" to packageName,
      "title" to title,
      "text" to text,
      "bigText" to bigText,
      "postTime" to sbn.postTime.toDouble()
    )

    NotificationStore.add(
      applicationContext,
      notificationData
    )

    NotificationBridge.emit(notificationData)

    if (packageName == "com.google.android.apps.walletnfcrel") {

      Log.d(
        "LifeBoardWallet",
        "GOOGLE WALLET DETECTE : $title / $text"
      )
    }
  }
}