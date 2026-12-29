import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { request } from "../api";

type Props = { mode: "login" | "signup"; onSignIn: (email: string) => void };

export default function Account({ mode, onSignIn }: Props) {
  const [error, setError] = useState("");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const title = mode === "login" ? "Log in" : "Sign up";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const { email } = await request<{ email: string }>(`/${mode}`, "POST", form);
      onSignIn(email);
      navigate(params.get("next") === "/checkout" ? "/checkout" : params.get("next") === "/orders" ? "/orders" : "/");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <>
      <h1>{title}</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <form className="stack" onSubmit={submit}>
        <label>
          Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
          />
        </label>
        <button>{title}</button>
      </form>
    </>
  );
}
