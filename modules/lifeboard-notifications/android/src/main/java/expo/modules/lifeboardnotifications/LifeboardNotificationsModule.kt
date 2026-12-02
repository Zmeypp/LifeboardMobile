package expo.modules.lifeboardnotifications

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.provider.Settings

class LifeboardNotificationsModule : Module() {

  override fun definition() = ModuleDefinition {

    Name("LifeBoardNotifications")

    Events("onNotificationReceived")

    AsyncFunction("isNotificationAccessGranted") {
      val context = appContext.reactContext
        ?: return@AsyncFunction false

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
        val notificationManager =
          context.getSystemService(
            Context.NOTIFICATION_SERVICE
          ) as NotificationManager

        val component = ComponentName(
          context,
          LifeBoardNotificationListenerService::class.java
        )

        return@AsyncFunction notificationManager
          .isNotificationListenerAccessGranted(component)
      }

      // Fallback Android 7 / 8.0
      val enabledListeners =
        Settings.Secure.getString(
          context.contentResolver,
          "enabled_notification_listeners"
        ) ?: ""

      val isEnabled = enabledListeners
        .split(":")
        .mapNotNull {
          ComponentName.unflattenFromString(it)
        }
        .any {
          it.packageName == context.packageName &&
                  it.className ==
                  LifeBoardNotificationListenerService::class.java.name
        }

      return@AsyncFunction isEnabled
    }

    AsyncFunction("getPendingNotifications") {
      val context = appContext.reactContext
        ?: return@AsyncFunction emptyList<Map<String, Any?>>()

      NotificationStore.getAll(context)
    }

    AsyncFunction("removePendingNotification") {
        notificationKey: String?,
        postTime: Double ->

      val context = appContext.reactContext
        ?: return@AsyncFunction false

      NotificationStore.remove(
        context,
        notificationKey,
        postTime
      )
    }

    AsyncFunction("clearPendingNotifications") {
      val context = appContext.reactContext
        ?: return@AsyncFunction false

      NotificationStore.clear(context)

      true
    }

    OnStartObserving("onNotificationReceived") {
      NotificationBridge.listener = { data ->
        this@LifeboardNotificationsModule.sendEvent(
          "onNotificationReceived",
          data
        )
      }
    }

    OnStopObserving("onNotificationReceived") {
      NotificationBridge.listener = null
    }
  }
}