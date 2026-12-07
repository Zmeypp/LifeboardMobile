import { useState } from "react";
import { Alert, View, Pressable } from "react-native";
import { Card, Label, Button, Input, useUI } from "./ui";
import { uid } from "../lib/companion";
import { localDate, occurs } from "../lib/calendarReminders";
import {
  repeatLabel,
  validInterval,
  validDate,
  type Repeat,
} from "../lib/calendarRecurrence";
import * as Notifications from "expo-notifications";
export default function CalendarContent() {
  const { view, mutate, p, state, setCalendarReminders } = useUI();
  const [title, setTitle] = useState(""),
    [date, setDate] = useState(localDate(new Date())),
    [time, setTime] = useState(""),
    [repeat, setRepeat] = useState<Repeat>("none");
  const [interval, setInterval] = useState("1"),
    [until, setUntil] = useState("");
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const events = (view.events ?? [])
    .slice()
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(),
    offset = (month.getDay() + 6) % 7;
  const locale =
    state.language === "pt-BR"
      ? "pt-BR"
      : state.language === "en"
        ? "en-GB"
        : "fr-FR";
  async function toggleReminders() {
    if (state.calendarReminders) {
      setCalendarReminders(false);
      return;
    }
    await Notifications.setNotificationChannelAsync("calendar", {
      name: "Calendrier",
      importance: Notifications.AndroidImportance.HIGH,
    });
    if ((await Notifications.requestPermissionsAsync()).granted)
      setCalendarReminders(true);
    else Alert.alert("Notifications désactivées");
  }
  return (
    <>
      <Card>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Button
            secondary
            title="‹"
            onPress={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
            }
          />
          <Label bold>
            {month.toLocaleDateString(
              state.language === "pt-BR"
                ? "pt-BR"
                : state.language === "en"
                  ? "en-GB"
                  : "fr-FR",
              { month: "long", year: "numeric" },
            )}
          </Label>
          <Button
            secondary
            title="›"
            onPress={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
            }
          />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {Array.from({ length: 7 }, (_, i) => (
            <View
              key={"weekday" + i}
              style={{
                width: "14.2857%",
                alignItems: "center",
                paddingVertical: 6,
              }}
            >
              <Label muted size={11}>
                {new Date(2026, 0, 5 + i).toLocaleDateString(locale, {
                  weekday: "short",
                })}
              </Label>
            </View>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <View key={"empty" + i} style={{ width: "14.2857%" }} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const d = localDate(
              new Date(month.getFullYear(), month.getMonth(), i + 1),
            );
            return (
              <Pressable
                key={d}
                onPress={() => setDate(d)}
                style={{ width: "14.2857%", padding: 4 }}
              >
                <View
                  style={{
                    backgroundColor: d === date ? p.accent : p.bg,
                    borderRadius: 10,
                    height: 44,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Label bold color={d === date ? p.ink : p.fg}>
                    {i + 1}
                  </Label>
                  {events.some((e) => occurs(e, d)) && (
                    <View
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 3,
                        backgroundColor: d === date ? p.ink : p.accent,
                      }}
                    />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>
      <Button
        secondary
        title={
          state.calendarReminders ? "Rappels activés" : "Activer les rappels"
        }
        icon="notifications"
        onPress={() => void toggleReminders()}
      />
      <Label bold>{date}</Label>
      {events
        .filter((e) => occurs(e, date))
        .map((e) => (
          <Card key={e.id}>
            <Label bold>{e.title}</Label>
            <Label muted>
              {e.time} {e.repeat === "none" ? "" : "↻ " + repeatLabel(e)}
            </Label>
            <Button
              secondary
              title="Supprimer"
              onPress={() =>
                Alert.alert(
                  "Supprimer l’événement et ses répétitions ?",
                  e.title,
                  [
                    { text: "Annuler" },
                    {
                      text: "Supprimer",
                      style: "destructive",
                      onPress: () =>
                        mutate({ kind: "event.delete", itemId: e.id }),
                    },
                  ],
                )
              }
            />
          </Card>
        ))}
      <Card>
        <Label bold>Nouvel événement</Label>
        <Input value={title} onChangeText={setTitle} placeholder="Titre" />
        <Input
          value={time}
          onChangeText={setTime}
          placeholder="HH:MM (facultatif)"
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {(["none", "daily", "weekly", "monthly", "yearly"] as const).map(
            (r, i) => (
              <Button
                key={r}
                secondary={repeat !== r}
                title={["Une fois", "Jour", "Semaine", "Mois", "Année"][i]}
                onPress={() => setRepeat(r)}
              />
            ),
          )}
        </View>
        {repeat !== "none" && (
          <>
            <Label>Intervalle de répétition</Label>
            <Input
              value={interval}
              onChangeText={setInterval}
              placeholder="Ex. 2"
            />
            <Label muted>
              {repeatLabel({ repeat, interval: Number(interval), until })}
            </Label>
            <Input
              value={until}
              onChangeText={setUntil}
              placeholder="Fin facultative : AAAA-MM-JJ"
            />
            <Label muted size={12}>
              Les mois courts utilisent leur dernier jour.
            </Label>
          </>
        )}
        <Button
          disabled={
            !state.pair ||
            !title.trim() ||
            title.length > 100 ||
            !/^(?:(?:[01]\d|2[0-3]):[0-5]\d)?$/.test(time) ||
            (repeat !== "none" &&
              (!validInterval(Number(interval)) ||
                (!!until && (!validDate(until) || until < date))))
          }
          title="Ajouter"
          onPress={() => {
            mutate({
              kind: "event.add",
              itemId: uid(),
              title: title.trim(),
              date,
              time,
              repeat,
              interval: repeat === "none" ? 1 : Number(interval),
              until: repeat !== "none" && until ? until : undefined,
            });
            setTitle("");
            setTime("");
            setRepeat("none");
            setInterval("1");
            setUntil("");
          }}
        />
        {!state.pair && (
          <Label muted>
            Associe ton Raspberry pour utiliser le calendrier partagé.
          </Label>
        )}
      </Card>
    </>
  );
}
