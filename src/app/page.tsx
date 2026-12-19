import { redirect } from "next/navigation";

/** La radice non ha contenuto: il proxy manda ognuno alla sua area, qui resta il login. */
export default function HomePage() {
  redirect("/login");
}
