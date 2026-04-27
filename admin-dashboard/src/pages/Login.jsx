import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { Button } from "../components/Button";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(false);
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate("/sessions");
    } catch (err) {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: "linear-gradient(135deg, #19475F 0%, #2A3F54 100%)" }}
    >
      <div className="w-full max-w-md">
        <div className="bg-white rounded-xl shadow-2xl p-8">

          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Eye className="w-8 h-8" style={{ color: "#2E9E8F" }} />
              <h1 className="text-3xl font-bold" style={{ color: "#19475F" }}>
                EyeTract
              </h1>
            </div>
            <p className="text-[#6B7280] text-sm">
              ADT Market Research Services — Admin Dashboard
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#2A2B30] mb-2">
                Email address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(false); }}
                className="w-full px-4 py-2.5 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] focus:border-transparent bg-[#F4F6F8]"
                placeholder="your.email@adtmr.com"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#2A2B30] mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(false); }}
                  className="w-full px-4 py-2.5 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] focus:border-transparent bg-[#F4F6F8] pr-10"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#2A2B30]"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Signing in..." : "Sign In"}
            </Button>

            {error && (
              <p className="text-[#EF4444] text-sm text-center">
                Incorrect credentials or unauthorized account.
              </p>
            )}
          </form>

          <p className="mt-6 text-xs text-[#6B7280] text-center">
            Access restricted to authorized ADT personnel. Contact your IT Admin for account issues.
          </p>
        </div>
      </div>
    </div>
  );
}