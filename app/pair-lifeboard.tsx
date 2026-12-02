import { Ionicons } from "@expo/vector-icons";
import {
  CameraView,
  useCameraPermissions,
} from "expo-camera";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";

const LIFEBOARD_SERVER_STORAGE_KEY =
  "lifeboard_server";

type PairingData = {
  type: "lifeboard-pair";
  version: number;
  baseUrl: string;
};

export default function PairLifeBoard() {
  const [permission, requestPermission] =
    useCameraPermissions();

  const [scanned, setScanned] =
    useState(false);

  const connectLifeBoard = async (
    baseUrl: string
  ) => {
    const normalizedUrl =
      baseUrl.trim().replace(/\/+$/, "");

    const controller =
      new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, 4000);

    try {
      const response = await fetch(
        `${normalizedUrl}/api/mobile/status`,
        {
          method: "GET",
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error(
          `Erreur HTTP ${response.status}`
        );
      }

      const data =
        await response.json();

      if (
        data.success !== true ||
        data.service !== "lifeboard"
      ) {
        throw new Error(
          "Ce serveur n'est pas un LifeBoard."
        );
      }

      await AsyncStorage.setItem(
        LIFEBOARD_SERVER_STORAGE_KEY,
        JSON.stringify({
          baseUrl: normalizedUrl,
          name: data.name || "LifeBoard",
          version:
            data.version || "inconnue",
        })
      );

      router.back();
    } catch (error) {
      console.error(
        "Connexion LifeBoard :",
        error
      );

      Alert.alert(
        "Connexion impossible",
        "Le QR code est valide, mais LifeBoard n'est pas accessible.",
        [
          {
            text: "Réessayer",
            onPress: () =>
              setScanned(false),
          },
        ]
      );
    } finally {
      clearTimeout(timeout);
    }
  };

  const handleBarcodeScanned = ({
    data,
  }: {
    data: string;
  }) => {
    if (scanned) {
      return;
    }

    try {
      const pairingData =
        JSON.parse(data) as PairingData;

      if (
        pairingData.type !==
          "lifeboard-pair" ||
        pairingData.version !== 1 ||
        typeof pairingData.baseUrl !==
          "string"
      ) {
        throw new Error();
      }

      setScanned(true);

      void connectLifeBoard(
        pairingData.baseUrl
      );
    } catch {
      setScanned(true);

      Alert.alert(
        "QR code invalide",
        "Ce QR code ne permet pas de connecter LifeBoard Mobile.",
        [
          {
            text: "Réessayer",
            onPress: () =>
              setScanned(false),
          },
        ]
      );
    }
  };

  if (!permission) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>
          Chargement de la caméra...
        </Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView
        style={styles.permissionContainer}
      >
        <Ionicons
          name="camera-outline"
          size={64}
          color="#818cf8"
        />

        <Text style={styles.permissionTitle}>
          Caméra requise
        </Text>

        <Text
          style={styles.permissionDescription}
        >
          LifeBoard Mobile a besoin de
          la caméra pour scanner le QR
          code affiché sur LifeBoard.
        </Text>

        <TouchableOpacity
          style={styles.permissionButton}
          onPress={requestPermission}
        >
          <Text
            style={styles.permissionButtonText}
          >
            Autoriser la caméra
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => router.back()}
        >
          <Text
            style={styles.cancelButtonText}
          >
            Annuler
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        barcodeScannerSettings={{
          barcodeTypes: ["qr"],
        }}
        onBarcodeScanned={
          scanned
            ? undefined
            : handleBarcodeScanned
        }
        onCameraReady={() => {
          console.log(
            "Caméra LifeBoard prête"
          );
        }}
        onMountError={(error) => {
          console.error(
            "Erreur CameraView :",
            error
          );
        }}
      />

      <SafeAreaView
        style={styles.overlay}
        pointerEvents="box-none"
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() =>
              router.back()
            }
          >
            <Ionicons
              name="close"
              size={28}
              color="white"
            />
          </TouchableOpacity>

          <Text style={styles.title}>
            Scanner LifeBoard
          </Text>

          <View style={{ width: 48 }} />
        </View>

        <View style={styles.center}>
          <View
            style={styles.scanFrame}
            pointerEvents="none"
          />

          <Text
            style={styles.description}
          >
            Place le QR code affiché
            dans les paramètres de
            LifeBoard dans le cadre.
          </Text>

          {scanned && (
            <View
              style={styles.connecting}
            >
              <Ionicons
                name="sync"
                size={18}
                color="#22c55e"
              />

              <Text
                style={
                  styles.connectingText
                }
              >
                Connexion à LifeBoard...
              </Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },

  loading: {
    flex: 1,
    backgroundColor: "#101014",
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    color: "#888",
  },

  overlay: {
    flex: 1,
  },

  header: {
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent:
      "space-between",
  },

  closeButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor:
      "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },

  title: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  scanFrame: {
    width: 270,
    height: 270,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: "#818cf8",
  },

  description: {
    color: "white",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 25,
    paddingHorizontal: 50,
    textShadowColor:
      "rgba(0,0,0,0.8)",
    textShadowRadius: 4,
  },

  connecting: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 20,
    backgroundColor:
      "rgba(0,0,0,0.75)",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 14,
  },

  connectingText: {
    color: "#22c55e",
    fontWeight: "bold",
  },

  permissionContainer: {
    flex: 1,
    backgroundColor: "#101014",
    alignItems: "center",
    justifyContent: "center",
    padding: 30,
  },

  permissionTitle: {
    color: "white",
    fontSize: 24,
    fontWeight: "bold",
    marginTop: 20,
  },

  permissionDescription: {
    color: "#888",
    textAlign: "center",
    marginTop: 10,
    lineHeight: 21,
  },

  permissionButton: {
    backgroundColor: "#4f46e5",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 14,
    marginTop: 25,
  },

  permissionButtonText: {
    color: "white",
    fontWeight: "bold",
  },

  cancelButton: {
    marginTop: 15,
    padding: 12,
  },

  cancelButtonText: {
    color: "#777",
  },
});