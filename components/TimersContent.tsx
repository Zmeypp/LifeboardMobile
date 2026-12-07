import { useCallback, useState } from "react";
import { Alert, View } from "react-native";
import { useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Card, Label, Button, Input } from "./ui";
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
type Timer = { id: string; title: string; end: number };
const key = "lifeboard_timers_v1";
export default function TimersContent({
  initialTitle = "Cuisson",
}: {
  initialTitle?: string;
}) {
  const [title, setTitle] = useState(initialTitle),
    [minutes, setMinutes] = useState("10"),
    [timers, setTimers] = useState<Timer[]>([]),
    [now, setNow] = useState(Date.now()),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setReady(false);
      void AsyncStorage.getItem(key)
        .then((s) => {
          if (active) setTimers(s ? JSON.parse(s) : []);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setReady(true);
        });
      setNow(Date.now());
      const t = setInterval(() => setNow(Date.now()), 1000);
      return () => {
        active = false;
        clearInterval(t);
      };
    }, []),
  );
  async function start() {
    const n = Number(minutes);
    if (!Number.isFinite(n) || n <= 0 || n > 1440 || busy) return;
    setBusy(true);
    try {
      await Notifications.setNotificationChannelAsync("timers", {
        name: "Minuteries",
        importance: Notifications.AndroidImportance.HIGH,
        sound: "default",
      });
      const permission = await Notifications.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Notifications désactivées",
          "Autorise les notifications pour être averti à la fin de la cuisson.",
        );
        return;
      }
      const seconds = Math.max(1, Math.round(n * 60));
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: "Minuterie terminée",
          body: title || "Cuisson",
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds,
          channelId: "timers",
        },
      });
      const next = [
        ...timers,
        { id, title: title || "Cuisson", end: Date.now() + seconds * 1000 },
      ];
      await AsyncStorage.setItem(key, JSON.stringify(next));
      setTimers(next);
    } catch {
      Alert.alert("Erreur", "Impossible de démarrer la minuterie.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Card>
        <Label bold>Nouvelle minuterie</Label>
        <Input value={title} onChangeText={setTitle} placeholder="Nom" />
        <Input
          value={minutes}
          onChangeText={setMinutes}
          placeholder="Minutes"
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {[5, 10, 15, 20, 30].map((m) => (
            <Button
              key={m}
              secondary
              title={m + " min"}
              onPress={() => setMinutes(String(m))}
            />
          ))}
        </View>
        <Button
          title="Démarrer"
          icon="timer"
          disabled={!ready || busy}
          onPress={() => void start()}
        />
      </Card>
      {timers.map((t) => {
        const left = Math.max(0, Math.ceil((t.end - now) / 1000));
        return (
          <Card key={t.id}>
            <Label bold>{t.title}</Label>
            <Label size={36} bold>
              {left
                ? Math.floor(left / 60) +
                  ":" +
                  String(left % 60).padStart(2, "0")
                : "Terminé !"}
            </Label>
            <Button
              secondary
              title={left ? "Annuler" : "Supprimer"}
              disabled={!ready || busy}
              onPress={() =>
                void (async () => {
                  setBusy(true);
                  try {
                    await Notifications.cancelScheduledNotificationAsync(
                      t.id,
                    ).catch(() => {});
                    const next = timers.filter((x) => x.id !== t.id);
                    await AsyncStorage.setItem(key, JSON.stringify(next));
                    setTimers(next);
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            />
          </Card>
        );
      })}
    </>
  );
}
