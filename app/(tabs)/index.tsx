import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View, Text, Pressable, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Page, Card, Label, Button, Status, useUI } from "../../components/ui";
import { localDate } from "../../lib/calendarReminders";
import { nextOccurrences } from "../../lib/calendarRecurrence";
import { loadEnergy } from "../../lib/energy";

export default function Home() {
  const { p, t, state, view, sync, syncing } = useUI();
  const [lastEnergy, setLastEnergy] = useState<{
    date: string;
    kwh: number;
  } | null>(null);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadEnergy()
        .then(({ cache }) => {
          if (active) setLastEnergy(cache.readings.at(-1) ?? null);
        })
        .catch(() => {
          if (active) setLastEnergy(null);
        });
      return () => {
        active = false;
      };
    }, []),
  );
  const now = new Date(),
    today = localDate(now);
  const due = view.tasks.filter(
    (x) =>
      !x.lastDone ||
      (x.interval > 0 && Date.now() - x.lastDone >= x.interval * 86400000),
  ).length;
  const meals = view.meals.filter((m) => !m.cooked),
    left = view.shopping.filter((x) => !x.done).length;
  const locale =
    state.language === "pt-BR"
      ? "pt-BR"
      : state.language === "en"
        ? "en-GB"
        : "fr-FR";
  const next = (view.events ?? [])
    .flatMap((e) => nextOccurrences(e, today, 2).map((date) => ({ date, e })))
    .filter(
      ({ date, e }) =>
        date > today ||
        !e.time ||
        new Date(date + "T" + e.time + ":00").getTime() >= now.getTime(),
    )
    .sort((a, b) => (a.date + a.e.time).localeCompare(b.date + b.e.time))[0];
  const metrics = [
    {
      n: meals.length,
      label: "Recettes disponibles",
      icon: "restaurant",
      onPress: () =>
        router.navigate({ pathname: "/meals", params: { section: "recipes" } }),
    },
    {
      n: left,
      label: "À acheter",
      icon: "cart",
      onPress: () => router.navigate("/shopping"),
    },
    {
      n: due,
      label: "Tâches à faire",
      icon: "checkmark-done",
      onPress: () =>
        router.navigate({ pathname: "/house", params: { section: "tasks" } }),
    },
    {
      n: lastEnergy
        ? lastEnergy.kwh.toLocaleString(locale, { maximumFractionDigits: 2 }) +
          " kWh"
        : "—",
      label: "Dernier relevé",
      icon: "flash",
      onPress: () => router.navigate("/energy"),
    },
  ] as const;
  return (
    <Page title={t("Accueil")} settings>
      <Card
        style={{
          backgroundColor: p.accent,
          borderColor: p.accent,
          padding: 22,
        }}
      >
        <Text
          style={{
            color: p.ink,
            fontWeight: "700",
            textTransform: "capitalize",
            fontSize: 13,
          }}
        >
          {now.toLocaleDateString(locale, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </Text>
        <Label color={p.ink} bold size={29}>
          {t("Bonjour")} ☀
        </Label>
        <Label color={p.ink}>{t("Ton quotidien, partout.")}</Label>
      </Card>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ gap: 3, flex: 1 }}>
          <Status />
          {state.queue.length > 0 && (
            <Label muted size={12}>
              {state.queue.length} · {t("Modifications en attente")}
            </Label>
          )}
        </View>
        {state.pair ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Synchroniser")}
            disabled={syncing}
            onPress={() => void sync()}
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: p.card,
              borderColor: p.border,
              borderWidth: 1,
              alignItems: "center",
              justifyContent: "center",
              opacity: syncing ? 0.5 : 1,
            }}
          >
            <Ionicons name="sync" color={p.accent} size={22} />
          </Pressable>
        ) : (
          <Button
            title={t("Associer mon Raspberry Pi")}
            icon="qr-code"
            secondary
            onPress={() => router.push("/pair-lifeboard")}
          />
        )}
      </View>
      <Label bold size={20}>
        {t("Vue d’ensemble")}
      </Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {metrics.map((m) => (
          <Pressable
            key={m.label}
            accessibilityRole="button"
            onPress={m.onPress}
            style={{ width: "48%", flexGrow: 1 }}
          >
            <Card style={{ minHeight: 126, gap: 5 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Ionicons name={m.icon} size={23} color={p.accent} />
                <Ionicons name="chevron-forward" size={16} color={p.muted} />
              </View>
              <Label bold size={25}>
                {m.n}
              </Label>
              <Label muted size={12}>
                {t(m.label)}
              </Label>
            </Card>
          </Pressable>
        ))}
      </View>
      <Pressable
        onPress={() =>
          router.navigate({
            pathname: "/house",
            params: { section: "calendar" },
          })
        }
        accessibilityRole="button"
      >
        <Card>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Label bold>{t("Prochain événement")}</Label>
            <Ionicons name="calendar-outline" color={p.accent} size={22} />
          </View>
          {next ? (
            <>
              <Label bold size={21}>
                {next.e.title}
              </Label>
              <Label muted>
                {new Date(next.date + "T12:00:00").toLocaleDateString(locale, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
                {next.e.time ? " · " + next.e.time : ""}
              </Label>
            </>
          ) : (
            <Label muted>{t("Aucun événement prévu")}</Label>
          )}
        </Card>
      </Pressable>
      {meals[0] && (
        <Pressable
          onPress={() =>
            router.push({ pathname: "/recipe", params: { id: meals[0].id } })
          }
        >
          <Card>
            {state.pair && !!meals[0].image && (
              <Image
                source={{ uri: state.pair.baseUrl + meals[0].image }}
                style={{
                  width: "100%",
                  height: 156,
                  borderRadius: 14,
                  backgroundColor: p.bg,
                }}
              />
            )}
            <Label bold size={20}>
              {meals[0].title}
            </Label>
            <Label muted>
              {meals[0].minutes} min · {meals[0].portions} {t("Portions")}
            </Label>
          </Card>
        </Pressable>
      )}
    </Page>
  );
}
