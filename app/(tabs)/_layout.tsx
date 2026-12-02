import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useUI } from "../../components/ui";
export default function TabsLayout() {
  const { p, t } = useUI();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.accent,
        tabBarInactiveTintColor: p.muted,
        tabBarStyle: {
          backgroundColor: p.card,
          borderTopColor: p.border,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700" },
        animation: "fade",
      }}
    >
      {(
        [
          ["index", "Accueil", "home"],
          ["shopping", "Courses", "cart"],
          ["meals", "Cuisine", "restaurant"],
          ["house", "Maison", "checkmark-done"],
          ["settings", "Paramètres", "settings"],
        ] as const
      ).map(([name, label, icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: t(label),
            tabBarIcon: ({ color, size }) => (
              <Ionicons name={icon} color={color} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
