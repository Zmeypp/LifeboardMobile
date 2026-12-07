import { AppState } from "react-native";
import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import { useCompanion } from "./companion";
import { nextOccurrences } from "./calendarRecurrence";
export { occurs } from "./calendarRecurrence";

type Event = NonNullable<
  ReturnType<typeof useCompanion>["view"]["events"]
>[number];

export function localDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
let queue = Promise.resolve();
async function reconcile(events: Event[], enabled: boolean) {
  // Only calendar-owned notifications belong to this scheduler. Timers are independent.
  const planned = await Notifications.getAllScheduledNotificationsAsync();
  const existing = planned.filter(
    (n) => typeof n.content.data?.lifeboardCalendar === "string",
  );
  const wants = new Map<string, { title: string; at: Date }>();
  if (enabled && (await Notifications.getPermissionsAsync()).granted) {
    await Notifications.setNotificationChannelAsync("calendar", {
      name: "Calendrier",
      importance: Notifications.AndroidImportance.HIGH,
    });
    for (const event of events)
      if (event.time) {
        for (const date of nextOccurrences(event, localDate(new Date()), 51)) {
          const at = new Date(date + "T" + event.time + ":00");
          if (at.getTime() > Date.now() + 1000)
            wants.set(
              event.id + ":" + date + ":" + event.time + ":" + event.title,
              { title: event.title, at },
            );
        }
      }
  }
  // Keep the 50 nearest events within platform scheduling limits.
  const target = new Map(
    [...wants]
      .sort((a, b) => a[1].at.getTime() - b[1].at.getTime())
      .slice(0, 50),
  );
  for (const n of existing) {
    const key = String(n.content.data.lifeboardCalendar);
    if (!target.delete(key))
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }
  for (const [key, event] of target)
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "LifeBoard • Calendrier",
        body: event.title,
        sound: true,
        data: { lifeboardCalendar: key },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: event.at,
        channelId: "calendar",
      },
    });
}
export function useCalendarReminders() {
  const { view, state, ready } = useCompanion();
  const signature = JSON.stringify(view.events ?? []);
  useEffect(() => {
    if (!ready) return;
    const refresh = () => {
      queue = queue
        .catch(() => {})
        .then(() => reconcile(JSON.parse(signature), state.calendarReminders))
        .catch(() => {});
    };
    refresh();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    return () => sub.remove();
  }, [signature, state.calendarReminders, ready]);
}
