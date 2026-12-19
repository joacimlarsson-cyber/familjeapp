import { FamilyProvider } from "@/components/FamilyProvider";
import { TabBar } from "@/components/TabBar";
import { ServiceWorker } from "@/components/ServiceWorker";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <FamilyProvider>
      {children}
      <TabBar />
      <ServiceWorker />
    </FamilyProvider>
  );
}
