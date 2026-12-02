package expo.modules.lifeboardnotifications

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object NotificationStore {

  private const val PREFS_NAME = "lifeboard_notifications"
  private const val KEY_NOTIFICATIONS = "pending_notifications"
  private const val MAX_NOTIFICATIONS = 100

  @Synchronized
  fun add(
    context: Context,
    data: Map<String, Any?>
  ) {
    val prefs = context.getSharedPreferences(
      PREFS_NAME,
      Context.MODE_PRIVATE
    )

    val existingString =
      prefs.getString(KEY_NOTIFICATIONS, "[]") ?: "[]"

    val existing = JSONArray(existingString)

    val notificationKey =
      data["notificationKey"]?.toString()

    val postTime =
      (data["postTime"] as? Number)?.toDouble() ?: 0.0

    // Vérifie si cette notification est déjà enregistrée
    for (i in 0 until existing.length()) {
      val item = existing.getJSONObject(i)

      val existingKey =
        if (item.isNull("notificationKey")) {
          null
        } else {
          item.optString("notificationKey")
        }

      val existingPostTime =
        item.optDouble("postTime", 0.0)

      if (
        existingKey == notificationKey &&
        existingPostTime == postTime
      ) {
        return
      }
    }

    val updated = JSONArray()

    val newItem = JSONObject().apply {
      put(
        "notificationKey",
        data["notificationKey"] ?: JSONObject.NULL
      )

      put(
        "packageName",
        data["packageName"] ?: JSONObject.NULL
      )

      put(
        "title",
        data["title"] ?: JSONObject.NULL
      )

      put(
        "text",
        data["text"] ?: JSONObject.NULL
      )

      put(
        "bigText",
        data["bigText"] ?: JSONObject.NULL
      )

      put(
        "postTime",
        data["postTime"] ?: 0
      )
    }

    // La plus récente en premier
    updated.put(newItem)

    val numberToKeep =
      minOf(
        existing.length(),
        MAX_NOTIFICATIONS - 1
      )

    for (i in 0 until numberToKeep) {
      updated.put(existing.get(i))
    }

    prefs.edit()
      .putString(
        KEY_NOTIFICATIONS,
        updated.toString()
      )
      .apply()
  }

  @Synchronized
  fun getAll(
    context: Context
  ): List<Map<String, Any?>> {

    val prefs = context.getSharedPreferences(
      PREFS_NAME,
      Context.MODE_PRIVATE
    )

    val existingString =
      prefs.getString(KEY_NOTIFICATIONS, "[]") ?: "[]"

    val json = JSONArray(existingString)

    val result =
      mutableListOf<Map<String, Any?>>()

    for (i in 0 until json.length()) {
      val item =
        json.getJSONObject(i)

      result.add(
        mapOf(
          "notificationKey" to
                  if (item.isNull("notificationKey")) {
                    null
                  } else {
                    item.optString("notificationKey")
                  },

          "packageName" to
                  if (item.isNull("packageName")) {
                    null
                  } else {
                    item.optString("packageName")
                  },

          "title" to
                  if (item.isNull("title")) {
                    null
                  } else {
                    item.optString("title")
                  },

          "text" to
                  if (item.isNull("text")) {
                    null
                  } else {
                    item.optString("text")
                  },

          "bigText" to
                  if (item.isNull("bigText")) {
                    null
                  } else {
                    item.optString("bigText")
                  },

          "postTime" to
                  item.optDouble(
                    "postTime",
                    0.0
                  )
        )
      )
    }

    return result
  }

  @Synchronized
  fun remove(
    context: Context,
    notificationKey: String?,
    postTime: Double
  ): Boolean {
    val prefs = context.getSharedPreferences(
      PREFS_NAME,
      Context.MODE_PRIVATE
    )

    val existingString =
      prefs.getString(KEY_NOTIFICATIONS, "[]") ?: "[]"

    val existing = JSONArray(existingString)
    val updated = JSONArray()

    var removed = false

    for (i in 0 until existing.length()) {
      val item = existing.getJSONObject(i)

      val existingKey =
        if (item.isNull("notificationKey")) {
          null
        } else {
          item.optString("notificationKey")
        }

      val existingPostTime =
        item.optDouble("postTime", 0.0)

      val isTarget =
        existingKey == notificationKey &&
                existingPostTime == postTime

      if (isTarget) {
        removed = true
      } else {
        updated.put(item)
      }
    }

    prefs.edit()
      .putString(
        KEY_NOTIFICATIONS,
        updated.toString()
      )
      .apply()

    return removed
  }

  @Synchronized
  fun clear(
    context: Context
  ) {
    context
      .getSharedPreferences(
        PREFS_NAME,
        Context.MODE_PRIVATE
      )
      .edit()
      .remove(KEY_NOTIFICATIONS)
      .apply()
  }
}