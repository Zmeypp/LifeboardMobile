import React, { useEffect, useRef, type ReactNode } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCompanion } from "../lib/companion";
import { translate } from "../lib/i18n";
export const palettes = {
  dark: {
    bg: "#101816",
    card: "#1c2923",
    border: "#34463c",
    fg: "#f4f7f0",
    muted: "#a1b4a8",
    accent: "#a9ebc6",
    ink: "#153a29",
    warm: "#f6c68c",
    danger: "#ffb3bb",
  },
  light: {
    bg: "#f2f5ef",
    card: "#fff",
    border: "#dce7df",
    fg: "#1a2e23",
    muted: "#557362",
    accent: "#206c49",
    ink: "#fff",
    warm: "#9b5b16",
    danger: "#a53245",
  },
};
export function useUI() {
  const c = useCompanion();
  return {
    ...c,
    p: palettes[c.state.theme],
    t: (s: string) => translate(c.state.language, s),
  };
}
export function Page({
  title,
  eyebrow,
  children,
  settings = false,
  back = false,
  navigation,
  scrollKey,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
  settings?: boolean;
  back?: boolean;
  navigation?: ReactNode;
  scrollKey?: string;
}) {
  const { p, t } = useUI();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    a.setValue(0);
    Animated.timing(a, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [a, scrollKey]);
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: p.bg }}>
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 12,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {back && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Retour")}
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
              style={{
                height: 46,
                width: 46,
                borderRadius: 16,
                backgroundColor: p.card,
                borderColor: p.border,
                borderWidth: 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="arrow-back" size={23} color={p.fg} />
            </Pressable>
          )}
          <View style={{ gap: 5, flex: 1, minWidth: 0 }}>
            <Text
              style={{
                color: p.accent,
                fontSize: 11,
                fontWeight: "800",
                letterSpacing: 2,
              }}
            >
              {eyebrow || "LIFEBOARD / MOBILE"}
            </Text>
            <Text
              style={{
                color: p.fg,
                fontSize: 32,
                fontWeight: "800",
                letterSpacing: -1.6,
              }}
            >
              {title}
            </Text>
          </View>
          {settings && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Paramètres")}
              onPress={() => router.push("/settings")}
              style={{
                height: 46,
                width: 46,
                borderRadius: 16,
                backgroundColor: p.card,
                borderColor: p.border,
                borderWidth: 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="settings-outline" size={23} color={p.accent} />
            </Pressable>
          )}
        </View>
        {navigation}
      </View>
      <ScrollView
        key={scrollKey}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 4,
          paddingBottom: 36,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View
          style={{
            opacity: a,
            transform: [
              {
                translateY: a.interpolate({
                  inputRange: [0, 1],
                  outputRange: [8, 0],
                }),
              },
            ],
            gap: 16,
          }}
        >
          {children}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: {
    id: T;
    label: string;
    icon?: React.ComponentProps<typeof Ionicons>["name"];
  }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { p } = useUI();
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: p.card,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: p.border,
        padding: 4,
        gap: 4,
      }}
    >
      {options.map((o) => {
        const selected = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.id)}
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: 13,
              backgroundColor: selected ? p.accent : "transparent",
              alignItems: "center",
              justifyContent: "center",
              gap: 3,
              paddingHorizontal: 3,
              paddingVertical: 6,
            }}
          >
            {o.icon && (
              <Ionicons
                name={o.icon}
                size={19}
                color={selected ? p.ink : p.muted}
              />
            )}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={{
                color: selected ? p.ink : p.muted,
                fontWeight: "700",
                fontSize: 12,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: ViewStyle;
}) {
  const { p } = useUI();
  return (
    <View
      style={[
        {
          backgroundColor: p.card,
          borderColor: p.border,
          borderWidth: 1,
          borderRadius: 22,
          padding: 16,
          gap: 10,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Label({
  children,
  muted = false,
  size = 15,
  bold = false,
  color,
}: {
  children: ReactNode;
  muted?: boolean;
  size?: number;
  bold?: boolean;
  color?: string;
}) {
  const { p } = useUI();
  return (
    <Text
      style={{
        color: color ?? (muted ? p.muted : p.fg),
        fontSize: size,
        fontWeight: bold ? "700" : "400",
        lineHeight: size * 1.35,
      }}
    >
      {children}
    </Text>
  );
}
export function Button({
  title,
  onPress,
  icon,
  secondary = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  secondary?: boolean;
  disabled?: boolean;
}) {
  const { p, tap } = useUI();
  const scale = useRef(new Animated.Value(1)).current;
  const animate = (toValue: number) =>
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      speed: 30,
      bounciness: 3,
    }).start();
  return (
    <Animated.View
      style={{ transform: [{ scale }], opacity: disabled ? 0.5 : 1 }}
    >
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPressIn={() => animate(0.97)}
        onPressOut={() => animate(1)}
        onPress={() => {
          tap();
          onPress();
        }}
        style={{
          padding: 14,
          minHeight: 50,
          backgroundColor: secondary ? p.card : p.accent,
          borderRadius: 15,
          borderWidth: 1,
          borderColor: secondary ? p.border : p.accent,
          flexDirection: "row",
          gap: 9,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon && (
          <Ionicons
            name={icon}
            color={secondary ? p.accent : p.ink}
            size={19}
          />
        )}
        <Text
          style={{
            color: secondary ? p.fg : p.ink,
            fontWeight: "800",
            fontSize: 14,
            textAlign: "center",
          }}
        >
          {title}
        </Text>
      </Pressable>
    </Animated.View>
  );
}
export function Input({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
}) {
  const { p } = useUI();
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={p.muted}
      maxLength={100}
      style={{
        minHeight: 50,
        paddingHorizontal: 14,
        borderRadius: 13,
        borderWidth: 1,
        borderColor: p.border,
        backgroundColor: p.bg,
        color: p.fg,
        fontSize: 16,
      }}
    />
  );
}
export function Status() {
  const { p, connected, syncing, state, t } = useUI();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
      <View
        style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: connected ? p.accent : p.warm,
        }}
      />
      <Text style={{ color: p.muted, fontWeight: "600", fontSize: 13 }}>
        {t(
          syncing
            ? "Synchronisation…"
            : connected
              ? "Connecté"
              : state.pair
                ? "Hors connexion"
                : "Non associé",
        )}
      </Text>
    </View>
  );
}
