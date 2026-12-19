import { FamilyProvider } from "@/components/FamilyProvider";
import { TabBar } from "@/components/TabBar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <FamilyProvider>
      {children}
      <TabBar />
    </FamilyProvider>
  );
}
