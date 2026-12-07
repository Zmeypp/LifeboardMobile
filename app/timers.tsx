import { useLocalSearchParams } from "expo-router";
import { Page, useUI } from "../components/ui";
import TimersContent from "../components/TimersContent";
export default function Timers() {
  const { t } = useUI(),
    params = useLocalSearchParams<{ title?: string }>();
  return (
    <Page title={t("Minuteries")} back>
      <TimersContent initialTitle={params.title} />
    </Page>
  );
}
