import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { getUser } from "@/lib/auth";

export default async function RegisterPage() {
  const user = await getUser();
  if (user) redirect(`/${user.role}/dashboard`);
  return <AuthForm mode="register" />;
}
