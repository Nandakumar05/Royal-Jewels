import { API_BASE_URL } from "../api";
import { useState } from "react";
import "./Auth.css";

function Login({ onLogin, onSwitch, onClose }) {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {

      // Create authentication header
      const credentials = new TextEncoder().encode(
        email.trim().toLowerCase() + ":" + password
      );

      const authorization =
        "Basic " + btoa(String.fromCharCode(...credentials));

      // Send login request to Spring Boot
      const response = await fetch(
        `${API_BASE_URL}/api/auth/login`,
        {
          method: "POST",
          headers: {
            Authorization: authorization,
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        throw new Error("Invalid email or password");
      }

      if (!response.ok) {
        throw new Error("Login failed. Please try again.");
      }

      const data = await response.json();

      // Pass user details and authentication header
      onLogin(data, authorization);

      setPassword("");

    } catch (err) {

      setError(
        err instanceof TypeError
          ? "Unable to connect to the server. Please try again."
          : err.message
      );

    } finally {
      setLoading(false);
    }
  };

  return (

    <div className="auth-overlay">

      <div className="auth-card">

        <button
          type="button"
          className="auth-close"
          onClick={onClose}
          aria-label="Close login"
        >
          ×
        </button>

        <div className="auth-logo">♛</div>

        <h2>Royal Jewels</h2>

        <h3>Welcome Back</h3>

        <p className="auth-subtitle">
          Discover elegance. Experience luxury.
        </p>

        <form onSubmit={handleLogin}>

          <label htmlFor="login-email">
            Email Address
          </label>

          <input
            id="login-email"
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          <label htmlFor="login-password">
            Password
          </label>

          <div className="password-wrapper">

            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>

          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>

        </form>

        <p className="auth-switch">

          Don't have an account?

          <button
            type="button"
            onClick={onSwitch}
          >
            Create Account
          </button>

        </p>

      </div>

    </div>
  );
}

export default Login;
