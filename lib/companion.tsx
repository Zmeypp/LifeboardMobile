import AsyncStorage from "@react-native-async-storage/async-storage";
import type { CalendarEvent, Repeat } from "./calendarRecurrence";
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, Vibration } from "react-native";

export type Language = "fr" | "en" | "pt-BR";
export type Shopping = {
  id: string;
  name: string;
  done: boolean;
  quantity?: number;
  unit?: string;
  category?: string;
  cost?: number;
};
export type Task = {
  id: string;
  name: string;
  interval: number;
  lastDone?: number;
  category: string;
};
export type Meal = {
  id: string;
  title: string;
  description: string;
  minutes: number;
  portions: number;
  cooked: boolean;
  image: string;
  ingredients: { name: string; quantity: number; unit: string }[];
  steps: string[];
};
export type Snapshot = {
  events?: CalendarEvent[];
  history?: (Meal & {rating:number;favorite:boolean;saved:string})[];
  shopping: Shopping[];
  tasks: Task[];
  meals: Meal[];
  wishes: string[];
  updatedAt: number;
};
export type Change =
  | { kind: "shopping.set"; itemId: string; done: boolean }
  | { kind: "shopping.add"; itemId: string; name: string }
  | { kind: "task.set"; itemId: string; lastDone: number | null }
  | { kind: "wish.add"; name: string }
  | { kind: "wish.remove"; name: string }
  | { kind: "meal.set"; itemId: string; cooked: boolean }
  | { kind:"recipe.rate";itemId:string;rating:number }
  | { kind:"recipe.favorite";itemId:string;favorite:boolean }
  | {kind:"event.add";itemId:string;title:string;date:string;time:string;repeat:Repeat;interval?:number;until?:string}
  | {kind:"event.delete";itemId:string};
export type Operation = Change & { id: string };
export type Pairing = {
  type: "lifeboard-pair";
  version: 2;
  baseUrl: string;
  token: string;
};
export const uid = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
export const empty: Snapshot = {
  shopping: [],
  tasks: [],
  meals: [],
  wishes: [],
  updatedAt: 0,
};
export function applyOperations(
  snapshot: Snapshot,
  ops: Operation[],
): Snapshot {
  let s = snapshot;
  for (const o of ops) {
    if(o.kind==="recipe.rate")s={...s,history:(s.history??[]).map(h=>h.id===o.itemId?{...h,rating:o.rating}:h)};
    if(o.kind==="recipe.favorite")s={...s,history:(s.history??[]).map(h=>h.id===o.itemId?{...h,favorite:o.favorite}:h)};
    if(o.kind==="event.add"&&!(s.events??[]).some(e=>e.id===o.itemId))s={...s,events:[...(s.events??[]),{id:o.itemId,title:o.title,date:o.date,time:o.time,repeat:o.repeat,interval:o.interval,until:o.until}]};
    if(o.kind==="event.delete")s={...s,events:(s.events??[]).filter(e=>e.id!==o.itemId)};
    if (o.kind === "shopping.set")
      s = {
        ...s,
        shopping: s.shopping.map((x) =>
          x.id === o.itemId ? { ...x, done: o.done } : x,
        ),
      };
    if (o.kind === "shopping.add" && !s.shopping.some((x) => x.id === o.itemId))
      s = {
        ...s,
        shopping: [...s.shopping, { id: o.itemId, name: o.name, done: false }],
      };
    if (o.kind === "task.set")
      s = {
        ...s,
        tasks: s.tasks.map((x) =>
          x.id === o.itemId ? { ...x, lastDone: o.lastDone ?? undefined } : x,
        ),
      };
    if (o.kind === "wish.add" && !s.wishes.includes(o.name))
      s = { ...s, wishes: [...s.wishes, o.name] };
    if (o.kind === "wish.remove")
      s = { ...s, wishes: s.wishes.filter((x) => x !== o.name) };
    if (o.kind === "meal.set")
      s = {
        ...s,
        meals: s.meals.map((x) =>
          x.id === o.itemId ? { ...x, cooked: o.cooked } : x,
        ),
      };
  }
  return s;
}
const KEY = "lifeboard_companion_v2";
type Stored = {
  pair: Pairing | null;
  snapshot: Snapshot;
  queue: Operation[];
  remote: Operation[];
  local: Shopping[];
  language: Language;
  theme: "dark" | "light";
  haptics: boolean;
  hideCooked: boolean;
  calendarReminders:boolean;
};
const initial: Stored = {
  pair: null,
  snapshot: empty,
  queue: [],
  remote: [],
  local: [],
  language: "fr",
  theme: "dark",
  haptics: true,
  hideCooked: false,
  calendarReminders:false,
};
type ContextValue = {
  state: Stored;
  view: Snapshot;
  connected: boolean;
  syncing: boolean;
  ready: boolean;
  sync: () => Promise<void>;
  pair: (data: Pairing) => Promise<void>;
  disconnect: () => void;
  mutate: (change: Change) => void;
  importList: (items: Shopping[]) => void;
  setLanguage: (l: Language) => void;
  setTheme: (t: Stored["theme"]) => void;
  setHaptics: (v: boolean) => void;
  setHideCooked: (v:boolean)=>void;
  setCalendarReminders:(v:boolean)=>void;
  tap: () => void;
};
const Context = createContext<ContextValue | null>(null);
export const useCompanion = () => {
  const v = useContext(Context);
  if (!v) throw Error("Companion provider missing");
  return v;
};
export function validPairing(v: unknown): v is Pairing {
  if (!v || typeof v !== "object") return false;
  const p = v as Pairing;
  if (
    p.type !== "lifeboard-pair" ||
    p.version !== 2 ||
    typeof p.token !== "string" ||
    !/^[a-f0-9]{64}$/.test(p.token)
  )
    return false;
  try {
    const u = new URL(p.baseUrl);
    const h = u.hostname;
    const n = h.split(".").map(Number);
    const lan =
      n.length === 4 &&
      n.every((v) => Number.isInteger(v) && v >= 0 && v <= 255) &&
      (n[0] === 10 ||
        (n[0] === 192 && n[1] === 168) ||
        (n[0] === 172 && n[1] >= 16 && n[1] <= 31));
    return (
      u.protocol === "http:" &&
      !u.username &&
      !u.password &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash &&
      (lan || h.endsWith(".local"))
    );
  } catch {
    return false;
  }
}
async function request(pair: Pairing, options?: RequestInit) {
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), 6500);
  try {
    const r = await fetch(
      `${pair.baseUrl.replace(/\/$/, "")}/api/mobile/companion`,
      {
        ...options,
        signal: c.signal,
        headers: {
          Authorization: `Bearer ${pair.token}`,
          "Content-Type": "application/json",
        },
      },
    );
    if (!r.ok) throw Error(`HTTP ${r.status}`);
    return (await r.json()) as {
      snapshot: Snapshot | null;
      pending: Operation[];
      accepted?: string[];
    };
  } finally {
    clearTimeout(timer);
  }
}
export function CompanionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Stored>(initial),
    [ready, setReady] = useState(false),
    [connected, setConnected] = useState(false),
    [syncing, setSyncing] = useState(false);
  const current = useRef(initial),
    busy = useRef(false),
    writes = useRef(Promise.resolve());
  const change = (fn: (s: Stored) => Stored) => {
    const next = fn(current.current);
    if (next === current.current) return;
    current.current = next;
    setState(next);
    writes.current = writes.current
      .catch(() => {})
      .then(() => AsyncStorage.setItem(KEY, JSON.stringify(next)))
      .catch(() => {});
  };
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        let next = raw ? { ...initial, ...JSON.parse(raw) } : initial;
        if (!raw) {
          const old = await AsyncStorage.getItem("lifeboard_shopping_list"),
            checked = JSON.parse(
              (await AsyncStorage.getItem("lifeboard_checked_items")) || "{}",
            );
          if (old) {
            const list = JSON.parse(old).shopping_list;
            next = {
              ...next,
              local: Object.entries(list || {}).flatMap(([category, items]) =>
                Array.isArray(items)
                  ? items.map((i: any) => ({
                      id: `legacy-${category}-${i.name}`,
                      name: String(i.name),
                      done: !!checked[`${category}-${i.name}`],
                      quantity: i.quantity,
                      unit: i.unit,
                      category,
                      cost: i.estimated_cost,
                    }))
                  : [],
              ),
            };
          }
        }
        if (alive) {
          current.current = next;
          setState(next);
        }
      } catch {
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  async function sync() {
    const p = current.current.pair;
    if (!p || busy.current) return;
    busy.current = true;
    setSyncing(true);
    try {
      const batch = current.current.queue.slice(0, 200);
      const data = await request(
        p,
        batch.length
          ? {
              method: "POST",
              body: JSON.stringify({ action: "operations", operations: batch }),
            }
          : undefined,
      );
      if (current.current.pair?.token !== p.token) return;
      const accepted = new Set(data.accepted || []);
      change((s) => {
        const snapshot=data.snapshot??s.snapshot;
        const remote=data.pending??[];
        const queue=s.queue.filter((x)=>!accepted.has(x.id));
        const sameSnapshot=snapshot===s.snapshot||JSON.stringify(snapshot)===JSON.stringify(s.snapshot);
        const sameRemote=JSON.stringify(remote)===JSON.stringify(s.remote);
        if(sameSnapshot&&sameRemote&&queue.length===s.queue.length)return s;
        return {...s,snapshot:sameSnapshot?s.snapshot:snapshot,remote:sameRemote?s.remote:remote,queue};
      });
      setConnected(true);
    } catch {
      setConnected(false);
    } finally {
      busy.current = false;
      setSyncing(false);
    }
  }
  useEffect(() => {
    if (!ready) return;
    void sync();
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void sync();
    }, 8000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void sync();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [ready, state.pair?.token]);
  async function pair(p: Pairing) {
    if (!validPairing(p)) throw Error("Invalid QR");
    const data = await request(p);
    change((s) => ({
      ...s,
      pair: p,
      snapshot: data.snapshot ?? empty,
      remote: data.pending ?? [],
      queue: !s.pair || s.pair.baseUrl === p.baseUrl ? s.queue : [],
    }));
    setConnected(true);
  }
  const tap = () => {
    if (current.current.haptics) Vibration.vibrate(12);
  };
  function mutate(o: Change) {
    tap();
    change((s) => {
      if (o.kind === "shopping.set" && s.local.some((x) => x.id === o.itemId))
        return {
          ...s,
          local: s.local.map((x) =>
            x.id === o.itemId ? { ...x, done: o.done } : x,
          ),
        };
      if (!s.pair && o.kind === "shopping.add")
        return {
          ...s,
          local: [...s.local, { id: o.itemId, name: o.name, done: false }],
        };
      return { ...s, queue: [...s.queue, { ...o, id: uid() }] };
    });
    void sync();
  }
  const base = applyOperations(state.snapshot, [
    ...state.remote,
    ...state.queue,
  ]);
  const view = { ...base, shopping: [...base.shopping, ...state.local] };
  return (
    <Context.Provider
      value={{
        state,
        view,
        connected,
        syncing,
        ready,
        sync,
        pair,
        disconnect: () => {
          change((s) => ({
            ...s,
            pair: null,
            snapshot: empty,
            remote: [],
            queue: [],
          }));
          setConnected(false);
        },
        mutate,
        importList: (local) => change((s) => ({ ...s, local })),
        setLanguage: (language) => change((s) => ({ ...s, language })),
        setTheme: (theme) => change((s) => ({ ...s, theme })),
        setHaptics: (haptics) => change((s) => ({ ...s, haptics })),
        setHideCooked: (hideCooked)=>change(s=>({...s,hideCooked})),
        setCalendarReminders: (calendarReminders)=>change(s=>({...s,calendarReminders})),
        tap,
      }}
    >
      {children}
    </Context.Provider>
  );
}
