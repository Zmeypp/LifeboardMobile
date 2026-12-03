import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { gcm } from "@noble/ciphers/aes";
import { hexToBytes, bytesToHex } from "@noble/ciphers/utils";
import { decodeLinkyReadings, type Reading } from "./linkyReadings";
export type EnergyConfig = {
  prm: string;
  token: string;
  price: number;
  subscription: number;
  budget: number;
};
export type EnergyCache = { readings: Reading[]; lastSync: number };
const configKey = "lifeboard.energy.config.v1",
  cacheKey = "lifeboard.energy.cache.v1";
export const blankCache: EnergyCache = { readings: [], lastSync: 0 };
export const validConfig = (c: EnergyConfig) =>
  /^\d{14}$/.test(c.prm) &&
  !!c.token &&
  c.token.length <= 4096 &&
  !/[^\x21-\x7e]/.test(c.token) &&
  [c.price, c.subscription, c.budget].every(
    (n) => Number.isFinite(n) && n >= 0 && n <= 10000,
  );
export async function loadEnergy() {
  const raw = await SecureStore.getItemAsync(configKey);
  const config: EnergyConfig | null = raw ? JSON.parse(raw) : null;
  const cached = await AsyncStorage.getItem(cacheKey);
  return {
    config,
    cache: config && cached ? (JSON.parse(cached) as EnergyCache) : blankCache,
  };
}
export async function saveEnergy(
  config: EnergyConfig,
  previous: EnergyConfig | null,
) {
  if (!validConfig(config)) throw Error("PRM, jeton ou tarifs invalides.");
  if (
    !previous ||
    previous.prm !== config.prm ||
    previous.token !== config.token
  )
    await AsyncStorage.removeItem(cacheKey);
  await SecureStore.setItemAsync(configKey, JSON.stringify(config));
}
export async function removeEnergy() {
  await SecureStore.deleteItemAsync(configKey);
  await AsyncStorage.removeItem(cacheKey);
}
export function parisDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const val = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${val("year")}-${val("month")}-${val("day")}`;
}
export async function refreshEnergy(config: EnergyConfig, cache: EnergyCache) {
  const end = parisDate(),
    startDate = new Date(end + "T12:00:00Z");
  startDate.setUTCDate(startDate.getUTCDate() - 30);
  const start = startDate.toISOString().slice(0, 10);
  const url =
    "https://conso.boris.sh/api/consommation_quotidienne?" +
    new URLSearchParams({
      pointId: config.prm,
      dateDebut: start,
      dateFin: end,
    }).toString();
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const r = await fetch(url, {
      headers: {
        Authorization: `Bearer ${config.token}`,
        "User-Agent": "https://github.com/Zmeypp/LifeboardMobile",
      },
      signal: controller.signal,
    });
    if (!r.ok)
      throw Error(
        `Conso API : ${r.status}. Vérifie le jeton et le consentement.`,
      );
    const readings = decodeLinkyReadings(
      await r.json(),
      config.prm,
      start,
      end,
    );
    if (!readings.length) throw Error("Aucune mesure exploitable reçue.");
    const next = {
      readings: [
        ...new Map(
          [...cache.readings, ...readings].map((r) => [r.date, r]),
        ).values(),
      ].sort((a, b) => a.date.localeCompare(b.date)),
      lastSync: Date.now(),
    };
    await AsyncStorage.setItem(cacheKey, JSON.stringify(next));
    return next;
  } finally {
    clearTimeout(timeout);
  }
}
// All transfer fields are ASCII (validated before saving). No browser crypto globals required.
const ascii = (value: string) => Uint8Array.from(value, (c) => c.charCodeAt(0));
export async function transferEnergy(
  config: EnergyConfig,
  baseUrl: string,
  raw: string,
) {
  const qr = JSON.parse(raw);
  if (
    qr.type !== "lifeboard-energy-transfer" ||
    qr.version !== 1 ||
    typeof qr.id !== "string" ||
    !/^[a-f0-9]{32}$/.test(qr.id) ||
    typeof qr.key !== "string" ||
    !/^[a-f0-9]{64}$/.test(qr.key) ||
    typeof qr.expires !== "number" ||
    qr.expires < Date.now()
  )
    throw Error("QR code invalide ou expiré.");
  if (!validConfig(config)) throw Error("Enregistre d’abord ton compteur.");
  const key = hexToBytes(qr.key),
    nonce = await Crypto.getRandomBytesAsync(12);
  const sealed = gcm(key, nonce, ascii("lifeboard-energy-v1:" + qr.id)).encrypt(
    ascii(JSON.stringify(config)),
  );
  key.fill(0);
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const r = await fetch(baseUrl.replace(/\/$/, "") + "/api/energy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "transfer.import",
        id: qr.id,
        nonce: bytesToHex(nonce),
        sealed: bytesToHex(sealed),
      }),
      signal: controller.signal,
    });
    const result = await r.json();
    if (!r.ok || !result.ok)
      throw Error(result.error || "Transfert impossible.");
  } finally {
    clearTimeout(timeout);
  }
}
