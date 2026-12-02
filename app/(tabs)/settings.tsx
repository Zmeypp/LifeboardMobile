import { useEffect, useState } from "react";
import { Alert, Linking, Switch, View } from "react-native";
import Constants from "expo-constants";
import { router } from "expo-router";
import { Page, Card, Label, Button, Status, useUI } from "../../components/ui";
import {
  latestRelease,
  newerVersion,
  releaseApk,
  type Release,
} from "../../lib/releases";
export default function Settings() {
  const {
    p,
    t,
    state,
    setLanguage,
    setTheme,
    setHaptics,
    sync,
    disconnect,
    syncing,
  } = useUI();
  const version = Constants.expoConfig?.version ?? "1.0.0";
  const [release, setRelease] = useState<Release | null>(null),
    [checking, setChecking] = useState(false),
    [message, setMessage] = useState("");
  async function check() {
    setChecking(true);
    try {
      const r = await latestRelease();
      setRelease(r && newerVersion(r.tag_name, version) ? r : null);
      setMessage(
        r
          ? newerVersion(r.tag_name, version)
            ? "Mise à jour disponible"
            : "Application à jour"
          : "Aucune version publiée",
      );
    } catch {
      setMessage("Vérification impossible");
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    void check();
  }, []);
  const apk = release && releaseApk(release);
  return (
    <Page title={t("Paramètres")}>
      <Card>
        <Label bold size={20}>
          LifeBoard
        </Label>
        <Status />
        {state.pair && (
          <Label muted size={13}>
            {state.pair.baseUrl}
          </Label>
        )}
        <Label muted>
          {state.queue.length} · {t("Modifications en attente")}
        </Label>
        {state.snapshot.updatedAt > 0 && (
          <Label muted size={12}>
            {t("Dernière synchronisation")} ·{" "}
            {new Date(state.snapshot.updatedAt).toLocaleString(state.language)}
          </Label>
        )}
        <Button
          title={t("Associer mon Raspberry Pi")}
          icon="qr-code"
          onPress={() => router.push("/pair-lifeboard")}
        />
        {state.pair && (
          <>
            <Button
              title={t("Synchroniser")}
              disabled={syncing}
              icon="sync"
              secondary
              onPress={() => void sync()}
            />
            <Button
              title={t("Déconnecter")}
              secondary
              onPress={() =>
                Alert.alert(
                  t("Déconnexion"),
                  t(
                    "Les opérations non synchronisées seront supprimées. Continuer ?",
                  ),
                  [
                    { text: t("Annuler"), style: "cancel" },
                    {
                      text: t("Continuer"),
                      style: "destructive",
                      onPress: disconnect,
                    },
                  ],
                )
              }
            />
          </>
        )}
      </Card>
      <Card>
        <Label bold size={20}>
          {t("Langue")}
        </Label>
        {(
          [
            ["fr", "🇫🇷 Français"],
            ["en", "🇬🇧 English"],
            ["pt-BR", "🇧🇷 Português (Brasil)"],
          ] as const
        ).map(([v, label]) => (
          <Button
            key={v}
            title={label}
            secondary={state.language !== v}
            onPress={() => setLanguage(v)}
          />
        ))}
      </Card>
      <Card>
        <Label bold size={20}>
          {t("Apparence")}
        </Label>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {(
            [
              ["dark", "Sombre"],
              ["light", "Clair"],
            ] as const
          ).map(([v, label]) => (
            <View key={v} style={{ flex: 1 }}>
              <Button
                title={t(label)}
                secondary={state.theme !== v}
                onPress={() => setTheme(v)}
              />
            </View>
          ))}
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Label>{t("Retour haptique")}</Label>
          <Switch
            value={state.haptics}
            onValueChange={setHaptics}
            trackColor={{ true: p.accent }}
          />
        </View>
      </Card>
      <Card>
        <Label bold size={20}>
          {t("Version de l’application")} · {version}
        </Label>
        <Button
          title={t("Vérifier les mises à jour")}
          icon="cloud-download"
          secondary
          disabled={checking}
          onPress={() => void check()}
        />
        {message && <Label muted>{t(message)}</Label>}
        {release && (
          <>
            <Label bold>
              {t("Nouvelle version")} · {release.tag_name}
            </Label>
            {release.body && <Label muted>{release.body.slice(0, 2000)}</Label>}
            {apk && (
              <Button
                title={t("Télécharger l’APK")}
                icon="download"
                onPress={() =>
                  Alert.alert(
                    t("Télécharger l’APK"),
                    t("Android te demandera de confirmer l’installation."),
                    [
                      { text: t("Annuler"), style: "cancel" },
                      {
                        text: t("Continuer"),
                        onPress: () =>
                          void Linking.openURL(apk.browser_download_url),
                      },
                    ],
                  )
                }
              />
            )}
          </>
        )}
      </Card>
    </Page>
  );
}
