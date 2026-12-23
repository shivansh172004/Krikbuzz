
import { useState } from "react";
import {
  Activity,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  User,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "../context/useAuth";

export default function AuthScreen() {
  const { login, signup, authLoading } = useAuth();

  const [isSignup, setIsSignup] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (isSignup && form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    try {
      if (isSignup) {
        await signup(form.name.trim(), form.email.trim(), form.password);

        setSuccess("Account created successfully. Please log in.");

        setIsSignup(false);
        setForm({
          name: "",
          email: form.email,
          password: "",
        });
      } else {
        await login(form.email.trim(), form.password);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Something went wrong. Please try again."
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#080d19] text-white flex items-center justify-center px-5 py-10">

      <div className="w-full max-w-md">

        {/* Branding */}
        <div className="text-center mb-8">

          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10">
            <Activity className="h-8 w-8 text-emerald-400" />
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight">
            <span className="text-emerald-400">KRIK</span>BUZZ
            <span className="ml-2 text-xs text-gray-400">LIVE</span>
          </h1>

          <p className="mt-3 text-sm text-gray-400">
            Your match. Your predictions. Your community.
          </p>

        </div>

        {/* Authentication Card */}
        <div className="rounded-2xl border border-white/10 bg-[#111a2b] p-7 shadow-2xl">

          <div className="mb-7">

            <h2 className="text-2xl font-bold">
              {isSignup ? "Create your account" : "Welcome back"}
            </h2>

            <p className="mt-2 text-sm text-gray-400">
              {isSignup
                ? "Join the Krikbuzz cricket community."
                : "Log in to join the live cricket action."}
            </p>

          </div>

          {/* Error */}
          {error && (
            <div className="mb-5 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          {/* Success */}
          {success && (
            <div className="mb-5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-400">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Name */}
            {isSignup && (
              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Full name
                </label>

                <div className="relative">
                  <User className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" />

                  <input
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Enter your name"
                    required
                    maxLength={100}
                    autoComplete="name"
                    className="w-full rounded-lg border border-white/10 bg-[#080d19] py-3 pl-11 pr-4 text-sm outline-none transition focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Email address
              </label>

              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" />

                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  className="w-full rounded-lg border border-white/10 bg-[#080d19] py-3 pl-11 pr-4 text-sm outline-none transition focus:border-emerald-400"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Password
              </label>

              <div className="relative">
                <LockKeyhole className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" />

                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  required
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  className="w-full rounded-lg border border-white/10 bg-[#080d19] py-3 pl-11 pr-12 text-sm outline-none transition focus:border-emerald-400"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={authLoading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-400 py-3 font-semibold text-[#080d19] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {authLoading
                ? "Please wait..."
                : isSignup
                  ? "Create Account"
                  : "Login to Krikbuzz"}

              {!authLoading && <ArrowRight size={18} />}
            </button>

          </form>

          {/* Toggle */}
          <div className="mt-7 border-t border-white/10 pt-6 text-center text-sm text-gray-400">

            {isSignup
              ? "Already have an account?"
              : "New to Krikbuzz?"}

            <button
              type="button"
              onClick={() => {
                setIsSignup(!isSignup);
                setError("");
                setSuccess("");
                setShowPassword(false);
              }}
              className="ml-2 font-semibold text-emerald-400 hover:text-emerald-300"
            >
              {isSignup ? "Login" : "Create account"}
            </button>

          </div>

        </div>

        <p className="mt-7 text-center text-xs text-gray-500">
          Experience every ball. Predict every over. Enjoy every moment.
        </p>

      </div>
    </div>
  );
}
