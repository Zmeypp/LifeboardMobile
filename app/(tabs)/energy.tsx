import { useState, useEffect, useRef, useCallback } from "react";
import { Alert, TextInput, View, ScrollView, Linking } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useFocusEffect } from "expo-router";
import { Page, Card, Label, Button, useUI } from "../../components/ui";
import {
  blankCache,
  loadEnergy,
  saveEnergy,
  removeEnergy,
  refreshEnergy,
  transferEnergy,
  parisDate,
  type EnergyConfig,
  type EnergyCache,
} from "../../lib/energy";
import { energyCycleStats } from "../../lib/energyCycle";

export default function Energy() {
  const { p, state, t } = useUI();
  const [config, setConfig] = useState<EnergyConfig | null>(null),
    [cache, setCache] = useState<EnergyCache>(blankCache);
  const [prm, setPrm] = useState(""),
    [token, setToken] = useState(""),
    [price, setPrice] = useState(""),
    [subscription, setSubscription] = useState(""),
    [budget, setBudget] = useState(""),
    [cycleDay, setCycleDay] = useState("1");
  const [editing, setEditing] = useState(false),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [note, setNote] = useState(""),
    [scanning, setScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [today, setToday] = useState(parisDate);
  useEffect(() => {
    const timer = setInterval(() => setToday(parisDate()), 60000);
    return () => clearInterval(timer);
  }, []);
  const lock = useRef(false),
    lastAttempt = useRef(0),
    hasLoaded = useRef(false);
  const locale =
    state.language === "en"
      ? "en-GB"
      : state.language === "pt-BR"
        ? "pt-BR"
        : "fr-FR";
  const fmt = (n: number) =>
    n.toLocaleString(locale, { maximumFractionDigits: 2 });
  async function refresh(c: EnergyConfig, old: EnergyCache, automatic = false) {
    if (lock.current) return;
    if (automatic && Date.now() - old.lastSync < 6 * 3600000) return;
    if (Date.now() - lastAttempt.current < 60000) {
      setNote("Dernière vérification récente. Réessaie dans une minute.");
      return;
    }
    lock.current = true;
    lastAttempt.current = Date.now();
    setBusy(true);
    setError("");
    setNote("");
    try {
      setCache(await refreshEnergy(c, old));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connexion impossible");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!lock.current)
        void loadEnergy()
          .then(({ config: c, cache: old }) => {
            if (!active || lock.current) return;
            setConfig(c);
            setCache(old);
            if (!hasLoaded.current) {
              setPrm(c?.prm ?? "");
              setPrice(String(c?.price ?? ""));
              setSubscription(String(c?.subscription ?? ""));
              setBudget(String(c?.budget ?? ""));
              setCycleDay(String(c?.cycleDay ?? 1));
              setEditing(!c);
            }
            hasLoaded.current = true;
            setReady(true);
            if (c) void refresh(c, old, true);
          })
          .catch(() => {
            if (!active) return;
            setError("Stockage sécurisé indisponible.");
            setReady(true);
          });
      return () => {
        active = false;
        setScanning(false);
      };
    }, []),
  );
  async function save() {
    if (lock.current) return;
    const c: EnergyConfig = {
      prm: prm.trim(),
      token: token.trim() || config?.token || "",
      price: Number(price.replace(",", ".")),
      subscription: Number(subscription.replace(",", ".")),
      budget: Number(budget.replace(",", ".")),
      cycleDay: Number(cycleDay),
    };
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await saveEnergy(c, config);
      const changed =
        !config || config.prm !== c.prm || config.token !== c.token;
      const old = changed ? blankCache : cache;
      setConfig(c);
      setCache(old);
      setToken("");
      setEditing(false);
      setNote(
        "Configuration enregistrée. Envoie-la au Raspberry avec son QR code.",
      );
      if (changed || config?.cycleDay !== c.cycleDay) {
        lastAttempt.current = 0;
        lock.current = false;
        await refresh(c, old);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function scan({ data }: { data: string }) {
    if (lock.current || !config || !state.pair) return;
    lock.current = true;
    setBusy(true);
    setScanning(false);
    setError("");
    try {
      await transferEnergy(config, state.pair.baseUrl, data);
      setNote("Configuration transmise au Raspberry !");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transfert impossible");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const recent = cache.readings.slice(-30),
    last = recent.at(-1);
  const stats = energyCycleStats(
    today,
    config?.cycleDay ?? 1,
    cache.readings,
    config?.price ?? 0,
    config?.subscription ?? 0,
    config?.budget ?? 0,
  );
  const dateLabel = (date: string) =>
    new Date(date + "T12:00:00Z").toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Europe/Paris",
    });
  const total = stats.kwh;
  const max = Math.max(1, ...recent.map((r) => r.kwh)),
    cost = stats.cost;
  const field = (
    title: string,
    value: string,
    set: (s: string) => void,
    placeholder: string,
    secure = false,
    numeric = false,
  ) => (
    <View>
      <Label muted>{title}</Label>
      <TextInput
        value={value}
        onChangeText={set}
        placeholder={placeholder}
        placeholderTextColor={p.muted}
        secureTextEntry={secure}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={numeric ? "decimal-pad" : "default"}
        style={{
          backgroundColor: p.bg,
          color: p.fg,
          borderColor: p.border,
          borderWidth: 1,
          borderRadius: 12,
          padding: 12,
          marginTop: 4,
        }}
      />
    </View>
  );
  return (
    <Page title={t("Électricité")} eyebrow="LIFEBOARD / LINKY" settings>
      <Label muted>
        Consultation depuis n’importe quel réseau Internet, même hors de chez
        toi. Relevés journaliers Enedis.
      </Label>
      {!!error && (
        <Card>
          <Label color={p.danger}>{error}</Label>
        </Card>
      )}
      {!!note && (
        <Card>
          <Label color={p.accent}>{note}</Label>
        </Card>
      )}
      {config && (
        <>
          <Card style={{ backgroundColor: p.accent, borderColor: p.accent }}>
            <Label color={p.ink}>Dernier relevé {last?.date ?? ""}</Label>
            <Label color={p.ink} size={38} bold>
              {last ? fmt(last.kwh) + " kWh" : "—"}
            </Label>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 6,
                justifyContent: "space-between",
              }}
            >
              <Label color={p.ink}>
                Cycle : {stats.observed ? fmt(total) + " kWh" : "—"}
              </Label>
              <Label color={p.ink}>
                {config.price && stats.observed
                  ? fmt(cost) + " € estimés"
                  : config.price
                    ? "En attente de relevés"
                    : "Tarif non renseigné"}
              </Label>
            </View>
          </Card>
          <Card>
            <Label bold size={20}>
              Période de facturation
            </Label>
            <Label color={p.accent} bold>
              {dateLabel(stats.start)} – {dateLabel(stats.lastDay)}
            </Label>
            <Label muted>
              {stats.remaining} jour(s) restant(s) · {stats.observed}/
              {stats.elapsed} jours échus relevés
            </Label>
            <Label muted>Projection en fin de cycle</Label>
            <Label size={25} bold>
              {stats.projectedKwh === null
                ? "—"
                : fmt(stats.projectedKwh) + " kWh"}
              {stats.projectedCost !== null
                ? " · " + fmt(stats.projectedCost) + " €"
                : ""}
            </Label>
            <Label muted size={12}>
              Basée sur la moyenne des jours disponibles. Abonnement inclus une
              fois ; les relevés manquants ne valent pas zéro.
            </Label>
          </Card>
          <Button
            title={busy ? "Chargement…" : "Actualiser mes relevés"}
            icon="refresh"
            disabled={busy}
            onPress={() => void refresh(config, cache)}
          />
          <Card>
            <Label bold size={20}>
              30 derniers relevés
            </Label>
            {recent.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View
                  style={{
                    flexDirection: "row",
                    gap: 6,
                    height: 160,
                    alignItems: "flex-end",
                  }}
                >
                  {recent.map((r) => (
                    <View
                      key={r.date}
                      style={{
                        width: 28,
                        alignItems: "center",
                        justifyContent: "flex-end",
                        height: "100%",
                      }}
                    >
                      <Label size={10}>{fmt(r.kwh)}</Label>
                      <View
                        style={{
                          width: 22,
                          height: Math.max(3, (110 * r.kwh) / max),
                          backgroundColor: p.accent,
                          borderTopLeftRadius: 5,
                          borderTopRightRadius: 5,
                        }}
                      />
                      <Label muted size={10}>
                        {r.date.slice(8)}
                      </Label>
                    </View>
                  ))}
                </View>
              </ScrollView>
            ) : (
              <Label muted>Aucune donnée enregistrée.</Label>
            )}
            {cache.lastSync > 0 && (
              <Label muted size={12}>
                Dernière synchronisation :{" "}
                {new Date(cache.lastSync).toLocaleString(locale)}
              </Label>
            )}
            {config.budget > 0 &&
              stats.budgetPercent !== null &&
              stats.observed > 0 && (
                <>
                  <Label>
                    Budget du cycle : {fmt(cost)} / {fmt(config.budget)} € (
                    {fmt(stats.budgetPercent)} %)
                  </Label>
                  <View
                    style={{
                      height: 8,
                      borderRadius: 5,
                      backgroundColor: p.bg,
                    }}
                  >
                    <View
                      style={{
                        height: 8,
                        borderRadius: 5,
                        backgroundColor:
                          cost > config.budget ? p.danger : p.accent,
                        width: `${Math.min(100, (cost / config.budget) * 100)}%`,
                      }}
                    />
                  </View>
                </>
              )}
            <Label muted size={12}>
              Estimation au tarif unique, abonnement inclus. Les données ne sont
              pas en temps réel.
            </Label>
          </Card>
          <Card>
            <Label bold>Configuration partagée</Label>
            <Label muted>
              Compteur ••••{config.prm.slice(-4)}. Sur le Raspberry, ouvre
              Électricité et affiche le QR code de transfert.
            </Label>
            <Button
              title="Envoyer au Raspberry"
              icon="qr-code"
              disabled={busy || !state.pair}
              onPress={() => {
                setScanning(true);
                setNote("");
              }}
            />
            {!state.pair && (
              <Label muted>
                Associe d’abord ton Raspberry dans les paramètres.
              </Label>
            )}
            {scanning &&
              (permission?.granted ? (
                <View
                  style={{ height: 280, borderRadius: 16, overflow: "hidden" }}
                >
                  <CameraView
                    style={{ flex: 1 }}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                    onBarcodeScanned={scan}
                  />
                </View>
              ) : (
                <Button
                  title="Autoriser la caméra"
                  onPress={() => void requestPermission()}
                />
              ))}
            {scanning && (
              <Button
                secondary
                title="Annuler"
                onPress={() => setScanning(false)}
              />
            )}
            <Button
              secondary
              title="Modifier la configuration"
              icon="settings"
              onPress={() => setEditing((v) => !v)}
            />
          </Card>
        </>
      )}
      {ready && editing && (
        <Card>
          <Label bold size={20}>
            Configurer mon Linky
          </Label>
          <Button
            secondary
            title="Obtenir mon jeton Conso API"
            onPress={() => void Linking.openURL("https://conso.boris.sh/")}
          />
          {field(
            "PRM (14 chiffres)",
            prm,
            setPrm,
            "00000000000000",
            false,
            true,
          )}
          {field(
            "Jeton Conso API",
            token,
            setToken,
            config ? "Jeton enregistré" : "Colle le jeton personnel",
            true,
          )}
          {field("Prix TTC du kWh (€)", price, setPrice, "0,20", false, true)}
          {field(
            "Abonnement mensuel (€)",
            subscription,
            setSubscription,
            "15",
            false,
            true,
          )}
          {field("Budget mensuel (€)", budget, setBudget, "60", false, true)}
          {field(
            "Jour de début du cycle (1 à 31)",
            cycleDay,
            setCycleDay,
            "23",
            false,
            true,
          )}
          <Label muted size={12}>
            Ex. 23 : du 23 au 22 inclus du mois suivant. Les mois plus courts
            utilisent leur dernier jour.
          </Label>
          <Button
            title="Enregistrer"
            icon="checkmark"
            disabled={busy}
            onPress={() => void save()}
          />
          {config && (
            <Button
              secondary
              title="Déconnecter ce téléphone"
              disabled={busy}
              onPress={() =>
                Alert.alert(
                  "Retirer la configuration ?",
                  "Le Raspberry ne sera pas modifié.",
                  [
                    { text: "Annuler" },
                    {
                      text: "Retirer",
                      style: "destructive",
                      onPress: () =>
                        void removeEnergy().then(() => {
                          setConfig(null);
                          setCache(blankCache);
                          setPrm("");
                          setToken("");
                          setPrice("");
                          setSubscription("");
                          setBudget("");
                          setCycleDay("1");
                          setEditing(true);
                        }),
                    },
                  ],
                )
              }
            />
          )}
        </Card>
      )}
    </Page>
  );
}
