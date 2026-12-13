import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./Auth.css";

const API_BASE = "http://localhost:8000/api/auth";

export default function AuthPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const endpoint = isRegister ? `${API_BASE}/register` : `${API_BASE}/login`;
      const payload = isRegister ? { name, email, password } : { email, password };

      const { data } = await axios.post(endpoint, payload, {
        headers: { "Content-Type": "application/json" },
      });

      localStorage.setItem("token", data.token);
      localStorage.setItem("userId", data.userId);
      localStorage.setItem("userName", data.name);
      navigate("/movies");
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        (isRegister ? "Registration failed. Try another email." : "Invalid email or password.");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cinebook-auth-bg">
      {/* Decorative floating cinema icons */}
      <span className="bg-icon icon-clapper" aria-hidden="true">🎬</span>
      <span className="bg-icon icon-popcorn" aria-hidden="true">🍿</span>
      <span className="bg-icon icon-music" aria-hidden="true">🎵</span>
      <span className="bg-icon icon-pizza" aria-hidden="true">🍕</span>

      <main className="cinebook-auth-card" aria-labelledby="auth-heading">
        <h1 id="auth-heading" className="auth-title">
          <span className="ticket-icon" aria-hidden="true">🎟️</span>
          {isRegister ? "Movie Ticket Register" : "Movie Ticket Login"}
        </h1>

        <form onSubmit={handleSubmit} className="auth-form">
          {isRegister && (
            <div className="form-group">
              <label htmlFor="name-input">Name</label>
              <input
                id="name-input"
                type="text"
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email-input">Email</label>
            <input
              id="email-input"
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password-input">Password</label>
            <input
              id="password-input"
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading ? "Please wait..." : isRegister ? "Register" : "Login"}
          </button>
        </form>

        <p className="auth-toggle-text">
          {isRegister ? "Already have an account?" : "New to CineBook?"}{" "}
          <button
            type="button"
            className="auth-toggle-link"
            onClick={() => {
              setIsRegister(!isRegister);
              setError("");
            }}
          >
            {isRegister ? "Login" : "Register"}
          </button>
        </p>
      </main>
    </div>
  );
}

