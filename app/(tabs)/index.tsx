import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Home() {
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <Text style={styles.title}>LifeBoard</Text>
      <Text style={styles.subtitle}>
        Ton compagnon mobile LifeBoard
      </Text>

      <View style={styles.cards}>
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/shopping")}
        >
          <View style={styles.iconContainer}>
            <Ionicons name="cart" size={28} color="#818cf8" />
          </View>

          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Courses</Text>
            <Text style={styles.cardDescription}>
              Importe et suis ta liste de courses
            </Text>
          </View>

          <Ionicons name="chevron-forward" size={24} color="#666" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/payments")}
        >
          <View style={styles.iconContainer}>
            <Ionicons name="card" size={28} color="#22c55e" />
          </View>

          <View style={styles.cardContent}>
            <Text style={styles.cardTitle}>Paiements</Text>
            <Text style={styles.cardDescription}>
              Enregistre automatiquement tes dépenses
            </Text>
          </View>

          <Ionicons name="chevron-forward" size={24} color="#666" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#101014",
    padding: 20,
  },

  title: {
    color: "white",
    fontSize: 32,
    fontWeight: "bold",
  },

  subtitle: {
    color: "#888",
    fontSize: 16,
    marginTop: 4,
    marginBottom: 30,
  },

  cards: {
    gap: 14,
  },

  card: {
    backgroundColor: "#1c1c24",
    borderRadius: 18,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
  },

  iconContainer: {
    width: 52,
    height: 52,
    backgroundColor: "#27272f",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },

  cardContent: {
    flex: 1,
  },

  cardTitle: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },

  cardDescription: {
    color: "#888",
    marginTop: 4,
  },
});