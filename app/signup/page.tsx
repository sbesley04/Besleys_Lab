import SignupForm from "./SignupForm";
import styles from "../admin/_components/accountArea.module.css";

// The query is read here rather than in the form, so the form is in the HTML.
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const { callbackUrl } = await searchParams;
  return (
    <main className={styles.authShell}>
      <SignupForm callback={typeof callbackUrl === "string" ? callbackUrl : undefined} />
    </main>
  );
}
