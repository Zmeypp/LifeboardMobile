package expo.modules.lifeboardnotifications

object NotificationBridge {

  var listener: ((Map<String, Any?>) -> Unit)? = null

  fun emit(data: Map<String, Any?>) {
    listener?.invoke(data)
  }
}