import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { Page, Card, Label, useUI, Segmented } from "../../components/ui";
import CalendarContent from "../../components/CalendarContent";
export default function House() {
  const { p, t, view, mutate, state } = useUI();
  const due = (x: (typeof view.tasks)[number]) =>
    !x.lastDone ||
    (x.interval > 0 && Date.now() - x.lastDone >= x.interval * 86400000);
  const pending = view.tasks.filter(due);
  const { section } = useLocalSearchParams<{ section?: string }>();
  const active = section === "tasks" ? "tasks" : "calendar";
  return (
    <Page
      title={t("Maison")}
      settings
      scrollKey={active}
      navigation={
        <Segmented
          options={[
            { id: "calendar", label: t("Calendrier"), icon: "calendar" },
            { id: "tasks", label: t("Tâches"), icon: "checkmark-done" },
          ]}
          value={active}
          onChange={(section) => router.setParams({ section })}
        />
      }
    >
      {active === "calendar" ? (
        <CalendarContent />
      ) : (
        <>
          <Card>
            <Label bold size={25}>
              {pending.length} · {t("Tâches à faire")}
            </Label>
            <Label muted>{t("Routine de la maison")}</Label>
          </Card>
          {!view.tasks.length ? (
            <Card>
              <Label muted>{t("Aucune tâche synchronisée")}</Label>
            </Card>
          ) : (
            [...view.tasks]
              .sort((a, b) => Number(due(b)) - Number(due(a)))
              .map((x) => (
                <Pressable
                  key={x.id}
                  onPress={() =>
                    mutate({
                      kind: "task.set",
                      itemId: x.id,
                      lastDone: due(x) ? Date.now() : null,
                    })
                  }
                >
                  <Card style={{ flexDirection: "row", alignItems: "center" }}>
                    <Ionicons
                      name={due(x) ? "ellipse-outline" : "checkmark-circle"}
                      size={30}
                      color={p.accent}
                    />
                    <View style={{ flex: 1 }}>
                      <Label bold>{x.name}</Label>
                      <Label muted size={12}>
                        {x.category} · {due(x) ? t("À faire") : t("Terminé")}
                        {x.lastDone
                          ? ` · ${new Date(x.lastDone).toLocaleDateString(state.language)}`
                          : ""}
                      </Label>
                    </View>
                  </Card>
                </Pressable>
              ))
          )}
        </>
      )}
    </Page>
  );
}
