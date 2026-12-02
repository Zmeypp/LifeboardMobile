import { useRef, useState } from "react";
import { Alert, View } from "react-native";
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from "expo-camera";
import { router } from "expo-router";
import { Page, Card, Label, Button, Input, useUI } from "../components/ui";
import { uid, type Shopping } from "../lib/companion";
export default function Scanner() {
  const { p, t, importList, mutate, state } = useUI();
  const [permission, request] = useCameraPermissions();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(false);
  const [name, setName] = useState("");
  const add = () => {
    if (!name.trim()) return;
    mutate({ kind: "shopping.add", itemId: uid(), name: name.trim() });
    router.replace("/shopping");
  };
  const scan = async ({ data, type }: BarcodeScanningResult) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (type === "qr") {
        if(data.length>100000)throw Error("QR too large");
        let items: Shopping[] = [];
        try {
          const o = JSON.parse(data);
          if (!o.shopping_list) throw Error();
          items = Object.entries(o.shopping_list).flatMap(([category, arr]) =>
            Array.isArray(arr)
              ? arr
                  .filter((i) => i && typeof i.name === "string")
                  .map((i) => ({
                    id: "legacy-" + uid(),
                    name: i.name.slice(0, 180),
                    done: false,
                    quantity: typeof i.quantity === "number" ? i.quantity : undefined,
                    unit: typeof i.unit === "string" ? i.unit : undefined,
                    category,
                    cost: typeof i.estimated_cost === "number" ? i.estimated_cost : undefined,
                  }))
              : [],
          );
        } catch {
          if (
            data.length > 3000 ||
            data.includes("://") ||
            data.startsWith("{")
          )
            throw Error("Invalid QR");
          items = data
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean)
            .map((name) => ({
              id: "legacy-" + uid(),
              name: name.slice(0, 180),
              done: false,
            }));
        }
        if (!items.length) throw Error("Empty");
        if(state.local.length){const ok=await new Promise<boolean>(resolve=>Alert.alert(t("Courses importées"),t("Remplacer la liste importée ?"),[{text:t("Annuler"),style:"cancel",onPress:()=>resolve(false)},{text:t("Continuer"),onPress:()=>resolve(true)}],{cancelable:false}));if(!ok){lock.current=false;return;}}
        importList(items);
        Alert.alert(t("Liste importée"));
        router.replace("/shopping");
      } else {
        if (!/^\d{8,14}$/.test(data)) throw Error("Invalid EAN");
        const c = new AbortController();
        const timer = setTimeout(() => c.abort(), 5000);
        try {
          const res = await fetch(
            "https://world.openfoodfacts.org/api/v2/product/" +
              encodeURIComponent(data) +
              ".json?fields=product_name,product_name_fr",
            { signal: c.signal },
          );
          const product = await res.json();
          setName(
            String(
              product.product?.product_name ??
                product.product?.product_name_fr ??
                "",
            ).slice(0, 100),
          );
        } catch {
          setName("");
        } finally {
          clearTimeout(timer);
        }
        setManual(true);
      }
    } catch {
      Alert.alert(t("QR code invalide"));
      lock.current = false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page title={t("Scanner")}>
      <Label muted>
        {t("Scanne une liste LifeBoard ou un code-barres produit.")}
      </Label>
      {manual ? (
        <Card>
          <Label bold>{name || t("Produit introuvable")}</Label>
          <Label muted>{t("Saisis son nom pour l’ajouter.")}</Label>
          <Input
            value={name}
            onChangeText={setName}
            placeholder={t("Nom du produit")}
          />
          <Button
            title={t("Ajouter")}
            icon="add"
            onPress={add}
            disabled={!name.trim()}
          />
          <Button
            secondary
            title={t("Réessayer")}
            onPress={() => {
              setManual(false);
              lock.current = false;
            }}
          />
        </Card>
      ) : permission?.granted ? (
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
            barcodeScannerSettings={{
              barcodeTypes: ["qr", "ean13", "ean8", "upc_a", "upc_e"],
            }}
            onBarcodeScanned={busy ? undefined : scan}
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
      <Button
        title={t("Retour")}
        icon="arrow-back"
        secondary
        onPress={() => router.back()}
      />
    </Page>
  );
}
