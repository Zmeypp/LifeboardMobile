import { useState } from "react";
import { View, Pressable, Image } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Page, Card, Label, Button, Input, useUI } from "../../components/ui";
export default function Meals() {
  const { p, t, state, view, mutate } = useUI();
  const [wish, setWish] = useState("");
  return (
    <Page title={t("Mes recettes")}>
      <Label muted>{t("Choisis ce qui te fait envie.")}</Label>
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
      {!view.meals.length && (
        <Card>
          <Label muted>{t("Aucune recette synchronisée")}</Label>
        </Card>
      )}
      {view.meals.map((m) => (
        <Pressable key={m.id} onPress={() => router.push({ pathname: "/recipe", params: { id: m.id } })}>
          <Card style={{ padding: 10, opacity: m.cooked ? 0.7 : 1 }}>
            {state.pair && (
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
    </Page>
  );
}
