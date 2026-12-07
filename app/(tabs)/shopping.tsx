import React, { useState } from "react";
import {
  View,
  Pressable,
  LayoutAnimation,
  Platform,
  UIManager,
  Text,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Page, Card, Label, Button, Input, useUI } from "../../components/ui";
import { uid, type Shopping } from "../../lib/companion";
if (Platform.OS === "android")
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
export default function ShoppingPage() {
  const { p, t, view, mutate, state, importList } = useUI();
  const [name, setName] = useState("");
  const left = view.shopping.filter((x) => !x.done),
    done = view.shopping.filter((x) => x.done);
  function add() {
    if (!name.trim()) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    mutate({ kind: "shopping.add", itemId: uid(), name: name.trim() });
    setName("");
  }
  const row = (x: Shopping) => (
    <Pressable
      key={x.id}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: x.done }}
      onPress={() => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        mutate({ kind: "shopping.set", itemId: x.id, done: !x.done });
      }}
    >
      <Card
        style={{
          flexDirection: "row",
          alignItems: "center",
          padding: 13,
          opacity: x.done ? 0.65 : 1,
        }}
      >
        <View
          style={{
            width: 27,
            height: 27,
            borderRadius: 9,
            borderColor: p.accent,
            borderWidth: 2,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: x.done ? p.accent : "transparent",
          }}
        >
          {x.done && <Ionicons name="checkmark" size={20} color={p.ink} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: p.fg,
              fontSize: 16,
              fontWeight: "700",
              textDecorationLine: x.done ? "line-through" : "none",
            }}
          >
            {x.name}
          </Text>
          {x.quantity != null && (
            <Label muted size={12}>
              {x.quantity} {x.unit}
            </Label>
          )}
        </View>
        {x.cost != null && (
          <Label bold size={13}>
            {x.cost.toFixed(2)} €
          </Label>
        )}
      </Card>
    </Pressable>
  );
  return (
    <Page title={t("Courses")} settings>
      <Card>
        <Label bold size={20}>
          {left.length} {t("À acheter")}
        </Label>
        <View
          style={{
            height: 8,
            borderRadius: 10,
            backgroundColor: p.bg,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 8,
              borderRadius: 10,
              backgroundColor: p.accent,
              width: `${view.shopping.length ? (done.length / view.shopping.length) * 100 : 0}%`,
            }}
          />
        </View>
        <Input
          value={name}
          onChangeText={setName}
          placeholder={t("Ajouter un article")}
        />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button
              title={t("Ajouter")}
              icon="add"
              onPress={add}
              disabled={!name.trim()}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              title={t("Scanner")}
              icon="scan"
              secondary
              onPress={() => router.push("/scanner")}
            />
          </View>
        </View>
      </Card>
      {state.local.length>0&&<Button title={t("Effacer les courses importées")} secondary icon="trash" onPress={()=>Alert.alert(t("Effacer les courses importées"),t("Les articles locaux seront supprimés."),[{text:t("Annuler"),style:"cancel"},{text:t("Continuer"),style:"destructive",onPress:()=>importList([])}])}/>}
      <Label bold size={19}>
        {t("À acheter")} ({left.length})
      </Label>
      {left.length ? (
        left.map(row)
      ) : (
        <Card>
          <Label muted>{t("Aucun article")}</Label>
        </Card>
      )}
      {done.length > 0 && (
        <>
          <Label bold size={19}>
            {t("Dans mon panier")} ({done.length})
          </Label>
          {done.map(row)}
        </>
      )}
    </Page>
  );
}
