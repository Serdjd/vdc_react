import LoadingScreen from "@/component/ui/loading-screen";

/**
 * Waiting state of every `[lng]` route: the login and register pages stream this while their reads
 * and the language bundle resolve.
 */
export default function Loading() {
  return <LoadingScreen />;
}
