import AsyncStorage from "@react-native-async-storage/async-storage";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import React, { useState } from "react";
import { Alert, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const STORAGE_KEY = "lifeboard_shopping_list";

export default function Scanner() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  const onScan = async ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);

    try {
      const parsed = JSON.parse(data);

      if (!parsed.generated_at || !parsed.shopping_list) {
        Alert.alert("QR Code invalide", "Ce QR Code ne contient pas de liste LifeBoard.");
        setScanned(false);
        return;
      }

      await AsyncStorage.removeItem("lifeboard_checked_items");

      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));

      Alert.alert("Liste importée", "Ta liste de courses a été mise à jour.", [
        { text: "OK", onPress: () => router.replace("/shopping") },
      ]);
    } catch {
      Alert.alert("Erreur", "Impossible de lire ce QR Code.");
      setScanned(false);
    }
  };

  if (!permission?.granted) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.title}>Caméra requise</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Autoriser la caméra</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={onScan}
      />

      <View style={styles.overlay}>
        <Text style={styles.title}>Scanne le QR Code LifeBoard</Text>
        <TouchableOpacity
          style={styles.button}
          onPress={() => router.replace("/shopping")}
        >
          <Text style={styles.buttonText}>Retour</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "black" },
  camera: { flex: 1 },
  center: { flex: 1, backgroundColor: "#101014", justifyContent: "center", alignItems: "center", padding: 20 },
  overlay: { position: "absolute", bottom: 50, left: 20, right: 20, alignItems: "center" },
  title: { color: "white", fontSize: 24, fontWeight: "bold", marginBottom: 20, textAlign: "center" },
  button: { backgroundColor: "#4f46e5", padding: 14, borderRadius: 14, width: "100%" },
  buttonText: { color: "white", textAlign: "center", fontWeight: "bold" },
});