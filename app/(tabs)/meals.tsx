import { useState } from "react";
import { View, Pressable, Image, Modal, ScrollView, Text } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Page, Card, Label, Button, Input, useUI } from "../../components/ui";
export default function Meals() {
  const { p, t, state, view, mutate } = useUI();
  const [wish, setWish] = useState("");
  const [detail, setDetail] = useState<string | null>(null);
  const selected = view.meals.find((x) => x.id === detail);
  return (
    <>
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
          <Pressable key={m.id} onPress={() => setDetail(m.id)}>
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
      <Modal
        visible={!!selected}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setDetail(null)}
      >
        {selected && (
          <SafeAreaProvider style={{ flex: 1 }}>
            <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }}>
              <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8 }}>
                <Button
                  title={t("Fermer")}
                  icon="close"
                  secondary
                  onPress={() => setDetail(null)}
                />
              </View>
              <ScrollView
                key={selected.id}
                style={{ flex: 1 }}
                contentContainerStyle={{
                  paddingHorizontal: 20,
                  paddingTop: 12,
                  paddingBottom: 24,
                  gap: 16,
                }}
                showsVerticalScrollIndicator
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
              >
                {state.pair && (
                  <Image
                    source={{ uri: state.pair.baseUrl + selected.image }}
                    style={{
                      height: 210,
                      borderRadius: 20,
                      backgroundColor: p.card,
                    }}
                  />
                )}
                <Label bold size={30}>
                  {selected.title}
                </Label>
                <Label muted>{selected.description}</Label>
                <Card>
                  <Label bold size={20}>
                    {t("Ingrédients")}
                  </Label>
                  {selected.ingredients.map((i, n) => (
                    <Label key={n}>
                      {i.quantity} {i.unit} · {i.name}
                    </Label>
                  ))}
                </Card>
                <Card>
                  <Label bold size={20}>
                    {t("Préparation")}
                  </Label>
                  {selected.steps.map((step, n) => (
                    <View
                      key={n}
                      style={{
                        flexDirection: "row",
                        gap: 12,
                        alignItems: "flex-start",
                      }}
                    >
                      <Text
                        style={{
                          color: p.accent,
                          fontSize: 19,
                          fontWeight: "800",
                        }}
                      >
                        {n + 1}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <Label>{step}</Label>
                      </View>
                    </View>
                  ))}
                </Card>
              </ScrollView>
              <View
                style={{
                  paddingHorizontal: 20,
                  paddingTop: 10,
                  paddingBottom: 12,
                  borderTopWidth: 1,
                  borderTopColor: p.border,
                }}
              >
                <Button
                  title={t(
                    selected.cooked
                      ? "Remettre dans mes choix"
                      : "Marquer comme cuisiné",
                  )}
                  icon="checkmark"
                  onPress={() => {
                    mutate({
                      kind: "meal.set",
                      itemId: selected.id,
                      cooked: !selected.cooked,
                    });
                    setDetail(null);
                  }}
                />
              </View>
            </SafeAreaView>
          </SafeAreaProvider>
        )}
      </Modal>
    </>
  );
}
