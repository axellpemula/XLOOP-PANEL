import { redirect } from "next/navigation";
import { ResellerManager } from "@/components/dashboard/ResellerManager";
import { getSessionUser } from "@/lib/supabase/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "User | Open Panel" };

export default async function ResellersPage() {
  const user = await getSessionUser();
  if (user.role !== "owner" && user.role !== "admin") redirect("/dashboard");
  return <ResellerManager role={user.role} />;
}
