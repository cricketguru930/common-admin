"use client";

import axiosInstance from "@/axiosInstance/axiosInstance";
import { Icon } from "@iconify/react/dist/iconify.js";
import { useState } from "react";
import toast from "react-hot-toast";
import { SIDEBAR_TABS } from "@/lib/sidebarTabs";

const SignInLayer = () => {
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { email, password } = form;

    if (!email || !password) {
      setError("Email and password are required.");
      setLoading(false);
      return;
    }

    try {
      const response = await axiosInstance.post("admin/login", {
        email,
        password,
      });
      const data = response.data?.data ?? response.data;
      const token = data?.token;
      const userInfo = data && (data.user != null || token) ? data : null;

      if (!userInfo || !token) {
        setError("Invalid login response. Please try again.");
        setLoading(false);
        return;
      }

      localStorage.setItem("authToken", token);
      localStorage.setItem("user", JSON.stringify(userInfo));
      toast.success("Login successfully");

      // Pick a landing page based on role + permissions so subadmins don't land
      // on a forbidden dashboard (which would just bounce them anyway).
      const inner = userInfo.user || userInfo;
      let landing = "/";
      if (inner?.userType === "subadmin") {
        const tabs = Array.isArray(inner.allowedTabs) ? inner.allowedTabs : [];
        const firstAllowed = SIDEBAR_TABS.find((t) => tabs.includes(t.key));
        landing = firstAllowed?.href || "/";
      }

      if (typeof window !== "undefined") {
        window.location.href = landing;
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to log in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="classic-signin">
      <div className="classic-signin__shell">
        <div className="classic-signin__card">
          <div className="classic-signin__head">
            <div className="classic-signin__mark" aria-hidden="true">
              <Icon icon="mdi:shield-account-outline" />
            </div>
            <div className="classic-signin__headText">
              <p className="classic-signin__kicker">Administrator</p>
              <p className="classic-signin__title">Sign in</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="classic-signin__form" noValidate>
            <div className="classic-signin__field">
              <label htmlFor="classic-signin-email" className="classic-signin__label">
                Email
              </label>
              <input
                id="classic-signin-email"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                className="classic-signin__input"
                placeholder="you@example.com"
                autoComplete="email"
                autoCapitalize="off"
                spellCheck={false}
              />
            </div>

            <div className="classic-signin__field">
              <label htmlFor="classic-signin-password" className="classic-signin__label">
                Password
              </label>
              <div className="classic-signin__password-wrap">
                <input
                  id="classic-signin-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  className="classic-signin__input classic-signin__input--password"
                  placeholder="Enter password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="classic-signin__eye"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <Icon icon={showPassword ? "mdi:eye-off-outline" : "mdi:eye-outline"} />
                </button>
              </div>
            </div>

            {error ? (
              <div className="classic-signin__error" role="alert">
                {error}
              </div>
            ) : null}

            <button type="submit" className="classic-signin__submit" disabled={loading}>
              {loading ? (
                <>
                  <Icon icon="svg-spinners:90-ring-with-bg" className="classic-signin__spin" />
                  Signing in…
                </>
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          <p className="classic-signin__note">Authorized access only</p>
        </div>
      </div>
    </div>
  );
};

export default SignInLayer;
