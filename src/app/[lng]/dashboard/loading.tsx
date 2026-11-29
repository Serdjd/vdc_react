import LoadingScreen from "@/component/ui/loading-screen";

/**
 * Waiting state of the dashboard tree: each route swap inside the shell shows the crest instead of
 * an empty panel, because the reads happen on the server and arrive after the navigation.
 */
export default function Loading() {
  return <LoadingScreen />;
}
