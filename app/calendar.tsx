import { Redirect } from "expo-router";
export default function CalendarRedirect() {
  return (
    <Redirect href={{ pathname: "/house", params: { section: "calendar" } }} />
  );
}
