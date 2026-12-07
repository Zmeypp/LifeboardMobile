import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";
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
          paddingTop: 7,
          minHeight: 66,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700", marginTop: 3 },
        tabBarHideOnKeyboard: true,
        animation: "fade",
      }}
    >
      {(
        [
          ["index", "Accueil", "home"],
          ["meals", "Cuisine", "restaurant"],
          ["shopping", "Courses", "cart"],
          ["house", "Maison", "calendar"],
          ["energy", "Énergie", "flash"],
        ] as const
      ).map(([name, label, icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: t(label),
            tabBarIcon: ({ focused, color }) => (
              <View
                style={{
                  height: 30,
                  width: 48,
                  borderRadius: 15,
                  backgroundColor: focused ? p.accent : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons
                  name={icon}
                  color={focused ? p.ink : color}
                  size={22}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
