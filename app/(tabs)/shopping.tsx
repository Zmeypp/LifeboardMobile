import AsyncStorage from "@react-native-async-storage/async-storage";
import { Link, useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const STORAGE_KEY = "lifeboard_shopping_list";
const CHECKED_KEY = "lifeboard_checked_items";

export default function Home() {
  const [items, setItems] = useState<any[]>([]);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const loadList = async () => {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    const savedChecked = await AsyncStorage.getItem(CHECKED_KEY);

    setChecked(savedChecked ? JSON.parse(savedChecked) : {});

    if (!saved) {
      setItems([]);
      return;
    }

    const parsed = JSON.parse(saved);

    const flat = Object.entries(parsed.shopping_list).flatMap(([category, list]: any) =>
      list.map((item: any) => ({
        ...item,
        category,
        id: `${category}-${item.name}`,
      }))
    );

    setItems(flat);
  };

  useFocusEffect(
    useCallback(() => {
      loadList();
    }, [])
  );

  const toggleItem = async (id: string) => {
    const updated = {
      ...checked,
      [id]: !checked[id],
    };

    setChecked(updated);
    await AsyncStorage.setItem(CHECKED_KEY, JSON.stringify(updated));
  };

  const clearList = async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    await AsyncStorage.removeItem(CHECKED_KEY);
    setItems([]);
    setChecked({});
  };

  const inCart = items.filter((item) => checked[item.id]);
  const remaining = items.filter((item) => !checked[item.id]);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <Text style={styles.title}>Courses</Text>

      <Link href="/scanner" asChild>
        <TouchableOpacity style={styles.scanButton}>
          <Text style={styles.buttonText}>Scanner un QR Code</Text>
        </TouchableOpacity>
      </Link>

      {items.length === 0 ? (
        <Text style={styles.empty}>Aucune liste enregistrée.</Text>
      ) : (
        <>
          <Text style={styles.sectionTitle}>
            À acheter ({remaining.length})
          </Text>

          <FlatList
            data={remaining}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.item} onPress={() => toggleItem(item.id)}>
                <View style={styles.checkbox} />
                <View style={styles.itemContent}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemDetails}>
                    {item.quantity} {item.unit} — {formatCategory(item.category)}
                  </Text>
                </View>
                <Text style={styles.price}>{item.estimated_cost?.toFixed(2)} €</Text>
              </TouchableOpacity>
            )}
            ListFooterComponent={
              inCart.length > 0 ? (
                <View>
                  <Text style={styles.sectionTitle}>
                    Dans mon panier ({inCart.length})
                  </Text>

                  {inCart.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.item, styles.itemChecked]}
                      onPress={() => toggleItem(item.id)}
                    >
                      <View style={styles.checkboxChecked}>
                        <Text style={styles.checkmark}>✓</Text>
                      </View>

                      <View style={styles.itemContent}>
                        <Text style={styles.itemNameChecked}>{item.name}</Text>
                        <Text style={styles.itemDetails}>
                          {item.quantity} {item.unit} — {formatCategory(item.category)}
                        </Text>
                      </View>

                      <Text style={styles.price}>{item.estimated_cost?.toFixed(2)} €</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null
            }
          />
        </>
      )}

      {items.length > 0 && (
        <TouchableOpacity
          style={styles.clearButton}
          onPress={() =>
            Alert.alert("Effacer ?", "Supprimer la liste de courses ?", [
              { text: "Annuler", style: "cancel" },
              { text: "Effacer", style: "destructive", onPress: clearList },
            ])
          }
        >
          <Text style={styles.buttonText}>Effacer la liste de courses</Text>
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

function formatCategory(category: string) {
  const labels: Record<string, string> = {
    vegetables: "Légumes",
    meat: "Viande",
    dairy: "Produits frais",
    grocery: "Épicerie",
    frozen: "Surgelé",
    seasoning: "Assaisonnement",
  };

  return labels[category] || category;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#101014", padding: 20 },
  title: { color: "white", fontSize: 30, fontWeight: "bold", marginBottom: 16 },
  scanButton: { backgroundColor: "#4f46e5", padding: 14, borderRadius: 14, marginBottom: 20 },
  clearButton: { backgroundColor: "#7f1d1d", padding: 14, borderRadius: 14, marginTop: 12 },
  buttonText: { color: "white", textAlign: "center", fontWeight: "bold" },
  empty: { color: "#aaa", textAlign: "center", marginTop: 40 },
  sectionTitle: { color: "white", fontSize: 20, fontWeight: "bold", marginBottom: 10, marginTop: 10 },
  item: { backgroundColor: "#1c1c24", padding: 14, borderRadius: 14, marginBottom: 10, flexDirection: "row", alignItems: "center" },
  itemChecked: { opacity: 0.65 },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: "#aaa", marginRight: 12 },
  checkboxChecked: { width: 24, height: 24, borderRadius: 6, backgroundColor: "#22c55e", marginRight: 12, alignItems: "center", justifyContent: "center" },
  checkmark: { color: "white", fontWeight: "bold" },
  itemContent: { flex: 1 },
  itemName: { color: "white", fontWeight: "bold", fontSize: 16 },
  itemNameChecked: { color: "#aaa", fontWeight: "bold", fontSize: 16, textDecorationLine: "line-through" },
  itemDetails: { color: "#aaa", marginTop: 4 },
  price: { color: "#22c55e", fontWeight: "bold", marginLeft: 8 },
});