import { router } from "expo-router";
import { View, Text, Pressable, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Page, Card, Label, Button, Status, useUI } from "../../components/ui";
export default function Home() {
  const { p, t, state, view, sync } = useUI();
  const due = view.tasks.filter(
    (x) =>
      !x.lastDone ||
      (x.interval > 0 && Date.now() - x.lastDone >= x.interval * 86400000),
  ).length;
  const meals = view.meals.filter((m) => !m.cooked);
  const left = view.shopping.filter((x) => !x.done).length;
  return (
    <Page title={t("Ton quotidien, partout.")}>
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
            fontWeight: "900",
            fontSize: 16,
            letterSpacing: 2,
          }}
        >
          LIFEBOARD MOBILE
        </Text>
        <Text
          style={{
            color: p.ink,
            fontSize: 26,
            fontWeight: "800",
            letterSpacing: -0.8,
          }}
        >
          {t("Bonjour")} ☀
        </Text>
        <Text style={{ color: p.ink, fontSize: 14 }}>
          {t("Tout reste disponible hors connexion.")}
        </Text>
        <View
          style={{
            marginTop: 8,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Ionicons name="wifi" size={16} color={p.ink} />
          <Text style={{ color: p.ink, fontWeight: "700" }}>
            {t("Réseau domestique")}
          </Text>
        </View>
      </Card>
      <Card>
        <Status />
        <Label muted>
          {state.queue.length} · {t("Modifications en attente")}
        </Label>
        <Button
          title={t(state.pair ? "Synchroniser" : "Associer mon Raspberry Pi")}
          icon="sync"
          onPress={() =>
            state.pair ? void sync() : router.push("/pair-lifeboard")
          }
        />
      </Card>
      <View style={{ gap: 10 }}>
        <Button secondary title={t("Électricité")} icon="flash" onPress={()=>router.push("/energy")}/>
        <Button secondary title={t("Calendrier")} icon="calendar" onPress={()=>router.push("/calendar")}/>
        <Button secondary title={t("Minuteries")} icon="timer" onPress={()=>router.push("/timers")}/>
        {(
          [
            { n: left, label: "À acheter", icon: "cart", link: "/shopping" },
            {
              n: meals.length,
              label: "Recettes disponibles",
              icon: "restaurant",
              link: "/meals",
            },
            {
              n: due,
              label: "Tâches à faire",
              icon: "checkmark-done",
              link: "/house",
            },
          ] as const
        ).map((s) => (
          <Pressable key={s.link} onPress={() => router.push(s.link)}>
            <Card style={{ flexDirection: "row", alignItems: "center" }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  backgroundColor: p.bg,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name={s.icon} size={24} color={p.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Label muted>{t(s.label)}</Label>
                <Label bold size={25}>
                  {s.n}
                </Label>
              </View>
              <Ionicons name="chevron-forward" color={p.muted} size={22} />
            </Card>
          </Pressable>
        ))}
      </View>
      {meals[0] && (
        <Pressable onPress={() => router.push("/meals")}>
          <Card>
            {state.pair && (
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
