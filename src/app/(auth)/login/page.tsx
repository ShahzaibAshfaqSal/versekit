import AuthForm from "@/components/auth-form";

export const metadata = { title: "Log in | Versekit" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
