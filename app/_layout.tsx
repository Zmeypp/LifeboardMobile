import { Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { CompanionProvider, useCompanion } from "../lib/companion";
import { useEffect, useRef } from "react";
import { View, ActivityIndicator, Alert } from "react-native";
import Constants from "expo-constants";
import { latestRelease, newerVersion } from "../lib/releases";
import { translate } from "../lib/i18n";
import { useCalendarReminders } from "../lib/calendarReminders";
function Navigation() {
  useCalendarReminders();
  const { state, ready } = useCompanion();
  const checked = useRef(false);
  useEffect(() => {
    if (!ready || checked.current) return;
    checked.current = true;
    const t = (s: string) => translate(state.language, s);
    void latestRelease()
      .then((r) => {
        if (
          r &&
          newerVersion(r.tag_name, Constants.expoConfig?.version ?? "1.0.0")
        )
          Alert.alert(t("Mise à jour disponible"), r.tag_name, [
            { text: t("Annuler"), style: "cancel" },
            { text: t("Continuer"), onPress: () => router.push("/settings") },
          ]);
      })
      .catch(() => {});
  }, [ready, state.language]);
  return (
    <>
      <StatusBar style={state.theme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{ headerShown: false, animation: "slide_from_right" }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="recipe" />
        <Stack.Screen name="scanner" />
        <Stack.Screen name="pair-lifeboard" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="timers" />
      </Stack>
      {!ready && <View style={{position:"absolute",top:0,bottom:0,left:0,right:0,alignItems:"center",justifyContent:"center",backgroundColor:"#101816"}}><ActivityIndicator color="#a9ebc6" /></View>}
    </>
  );
}
export default function RootLayout() {
  return (
    <CompanionProvider>
      <Navigation />
    </CompanionProvider>
  );
}
