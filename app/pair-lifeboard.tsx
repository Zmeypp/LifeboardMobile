import { useRef, useState } from "react";
import { Alert, View, Text } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { Page, Card, Label, Button, useUI } from "../components/ui";
import { validPairing } from "../lib/companion";
export default function PairLifeBoard() {
  const { p, t, pair, state } = useUI();
  const [permission, request] = useCameraPermissions();
  const locked = useRef(false);
  const [loading, setLoading] = useState(false);
  const scan = async ({ data }: { data: string }) => {
    if (locked.current) return;
    locked.current = true;
    setLoading(true);
    try {
      const code = JSON.parse(data);
      if (!validPairing(code)) throw Error("QR");
      if (
        state.pair &&
        state.pair.baseUrl !== code.baseUrl &&
        state.queue.length
      ) {
        const ok = await new Promise<boolean>((resolve) =>
          Alert.alert(
            t("Déconnexion"),
            t(
              "Les opérations non synchronisées seront supprimées. Continuer ?",
            ),
            [
              {
                text: t("Annuler"),
                onPress: () => resolve(false),
                style: "cancel",
              },
              { text: t("Continuer"), onPress: () => resolve(true) },
            ],
            { cancelable: false },
          ),
        );
        if (!ok) return;
      }
      await pair(code);
      router.back();
    } catch {
      Alert.alert(
        t("Connexion impossible"),
        t(
          "Scanne le QR code de synchronisation dans les paramètres de LifeBoard.",
        ),
      );
    } finally {
      locked.current = false;
      setLoading(false);
    }
  };
  return (
    <Page title={t("Associer mon Raspberry Pi")}>
      <Label muted>
        {t(
          "Scanne le QR code de synchronisation dans les paramètres de LifeBoard.",
        )}
      </Label>
      {permission?.granted ? (
        <View
          style={{
            height: 340,
            borderRadius: 24,
            overflow: "hidden",
            backgroundColor: p.card,
          }}
        >
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={loading ? undefined : scan}
          />
        </View>
      ) : (
        <Card>
          <Label bold>{t("Caméra requise")}</Label>
          <Button
            title={t("Autoriser la caméra")}
            icon="camera"
            onPress={() => void request()}
          />
        </Card>
      )}
      {loading && <Label muted>{t("Synchronisation…")}</Label>}
      <Button
        title={t("Retour")}
        icon="arrow-back"
        secondary
        onPress={() => router.back()}
      />
    </Page>
  );
}
