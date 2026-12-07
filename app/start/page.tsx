import { redirect } from "next/navigation";
import { getCurrentUser } from "../lib/auth";
import StartClient from "./start-client";

export default async function StartPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return <StartClient />;
}
