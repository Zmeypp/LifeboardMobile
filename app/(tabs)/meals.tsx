import { useState } from "react";
import { View, Pressable, Image } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  Page,
  Card,
  Label,
  Button,
  Input,
  useUI,
  Segmented,
} from "../../components/ui";
import TimersContent from "../../components/TimersContent";
export default function Meals() {
  const { p, t, state, view, mutate, setHideCooked } = useUI();
  const [wish, setWish] = useState("");
  const [history, setHistory] = useState(false);
  const { section } = useLocalSearchParams<{ section?: string }>();
  const active =
    section === "wishes"
      ? "wishes"
      : section === "timers"
        ? "timers"
        : "recipes";
  return (
    <Page
      title={t("Cuisine")}
      settings
      scrollKey={active}
      navigation={
        <Segmented
          options={[
            { id: "recipes", label: t("Recettes"), icon: "restaurant" },
            { id: "wishes", label: t("Envies"), icon: "heart" },
            { id: "timers", label: t("Minuteries"), icon: "timer" },
          ]}
          value={active}
          onChange={(section) => router.setParams({ section })}
        />
      }
    >
      {active === "recipes" && (
        <>
          <Label muted>{t("Choisis ce qui te fait envie.")}</Label>
          <Button
            secondary
            title={t(history ? "Sélection actuelle" : "Historique et favoris")}
            icon="time"
            onPress={() => setHistory((v) => !v)}
          />
          {!history && (
            <Button
              secondary
              title={t(
                state.hideCooked
                  ? "Afficher les plats cuisinés"
                  : "Masquer les plats cuisinés",
              )}
              icon={state.hideCooked ? "eye" : "eye-off"}
              onPress={() => setHideCooked(!state.hideCooked)}
            />
          )}
        </>
      )}
      {active === "wishes" && (
        <Card>
          <Label bold size={20}>
            {t("Mes envies")}
          </Label>
          <Input
            value={wish}
            onChangeText={setWish}
            placeholder={t("Une envie de plat…")}
          />
          <Button
            title={t("Ajouter")}
            icon="heart"
            disabled={!wish.trim()}
            onPress={() => {
              mutate({ kind: "wish.add", name: wish.trim() });
              setWish("");
            }}
          />
          {view.wishes.length ? (
            view.wishes.map((w) => (
              <View
                key={w}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Label>{w}</Label>
                </View>
                <Pressable
                  accessibilityLabel={t("Supprimer cette envie")}
                  onPress={() => mutate({ kind: "wish.remove", name: w })}
                >
                  <Ionicons name="close-circle" color={p.muted} size={24} />
                </Pressable>
              </View>
            ))
          ) : (
            <Label muted>{t("Aucune envie en attente")}</Label>
          )}
        </Card>
      )}
      {active === "timers" && <TimersContent />}
      {active === "recipes" && (
        <>
          {!(history
            ? (view.history ?? []).length
            : view.meals.filter((m) => !state.hideCooked || !m.cooked)
                .length) && (
            <Card>
              <Label muted>{t("Aucune recette synchronisée")}</Label>
            </Card>
          )}
          {(history
            ? (view.history ?? [])
                .slice()
                .sort(
                  (a, b) =>
                    Number(b.favorite) - Number(a.favorite) ||
                    b.saved.localeCompare(a.saved),
                )
            : view.meals.filter((m) => !state.hideCooked || !m.cooked)
          ).map((m) => (
            <Pressable
              key={m.id}
              onPress={() =>
                router.push({ pathname: "/recipe", params: { id: m.id } })
              }
            >
              <Card style={{ padding: 10, opacity: m.cooked ? 0.7 : 1 }}>
                {state.pair && !!m.image && (
                  <Image
                    source={{ uri: state.pair.baseUrl + m.image }}
                    style={{
                      width: "100%",
                      height: 175,
                      borderRadius: 15,
                      backgroundColor: p.bg,
                    }}
                  />
                )}
                <View style={{ padding: 7, gap: 6 }}>
                  <Label bold size={20}>
                    {m.title}
                  </Label>
                  <Label muted>
                    {m.minutes} min · {m.portions} {t("Portions")}
                    {m.cooked ? ` · ${t("Cuisiné")}` : ""}
                  </Label>
                </View>
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </Page>
  );
}
