import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE } from "../config";

function Login() {
    const [phoneOrEmail, setPhoneOrEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");

        const isDigitsOnly = /^\d+$/.test(phoneOrEmail);
        if (isDigitsOnly && phoneOrEmail.length !== 10) {
            setError("Phone number must be exactly 10 digits.");
            return;
        }

        setLoading(true);

        try {
            const res = await fetch(`${API_BASE}/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    phone_or_email: phoneOrEmail,
                    password,
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                setError(data.message || "Login failed.");
                setLoading(false);
                return;
            }

            localStorage.setItem("user_id", data.user.user_id);
            localStorage.setItem("role", data.user.role);
            localStorage.setItem("name", data.user.name);
            localStorage.setItem("token", data.token);
            window.dispatchEvent(new Event("authchange"));

            if (data.user.role === "admin") {
                navigate("/admin-dashboard");
            } else if (data.user.role === "doctor") {
                navigate("/doctor-dashboard");
            } else {
                navigate("/patient-dashboard");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={styles.page}>
            <form style={styles.card} onSubmit={handleLogin}>
                <Link to="/" style={styles.logo}>
                    Apollo<span style={{ color: "#4ca0ab" }}>Care</span>
                </Link>

                <h1 style={styles.heading}>Log in</h1>
                <p style={styles.subtitle}>Welcome back— enter your details.</p>

                {error && <div style={styles.error}>{error}</div>}

                <label style={styles.label}>Email or Phone</label>
                <input
                    type="text"
                    value={phoneOrEmail}
                    onChange={(e) => setPhoneOrEmail(e.target.value)}
                    required
                    style={styles.input}
                />

                <label style={styles.label}>Password</label>
                <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    style={styles.input}
                />

                <Link to="/forgot-password" style={styles.forgotLink}>Forgot password?</Link>

                <button type="submit" disabled={loading} style={styles.button}>
                    {loading ? "Logging in..." : "Log in"}
                </button>

                <p style={styles.switchText}>
                    Don't have an account? <Link to="/signup" style={styles.switchLink}>Sign up</Link>
                </p>
            </form>
        </div>
    );
}

const styles = {
    page: {
        minHeight: "660px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#F3F7F6",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    },
    card: {
        background: "#FFFFFF",
        padding: "40px",
        borderRadius: "16px",
        boxShadow: "0 4px 24px rgba(11, 95, 165, 0.08)",
        width: "100%",
        maxWidth: "380px",
        display: "flex",
        flexDirection: "column",
    },
    logo: {
        fontFamily: "'Poppins', sans-serif",
        fontWeight: 700,
        fontSize: "22px",
        color: "#0B5FA5",
        textDecoration: "none",
        marginBottom: "20px",
    },
    heading: {
        margin: "0 0 4px",
        fontSize: "26px",
        color: "#0B5FA5",
        fontFamily: "'Poppins', sans-serif",
    },
    subtitle: {
        margin: "0 0 20px",
        color: "#6B7A78",
        fontSize: "14px",
    },
    label: {
        fontSize: "13px",
        fontWeight: 600,
        color: "#1F2937",
        marginBottom: "6px",
        marginTop: "14px",
    },
    input: {
        width: "100%",
        padding: "10px 12px",
        border: "1px solid #D8E3E1",
        borderRadius: "8px",
        fontSize: "14px",
        boxSizing: "border-box",
        outline: "none",
    },
    button: {
        marginTop: "24px",
        padding: "11px",
        background: "#0B5FA5",
        color: "#fff",
        border: "none",
        borderRadius: "24px",
        fontSize: "15px",
        fontWeight: 600,
        cursor: "pointer",
    },
    forgotLink: {
        alignSelf: "flex-end",
        marginTop: "10px",
        fontSize: "13px",
        color: "#4ca0ab",
        fontWeight: 600,
        textDecoration: "none",
    },
    switchText: {
        marginTop: "20px",
        fontSize: "13px",
        textAlign: "center",
        color: "#6B7A78",
    },
    switchLink: {
        color: "#4ca0ab",
        fontWeight: 600,
        textDecoration: "none",
    },
    error: {
        background: "#FDECEC",
        color: "#B3261E",
        padding: "10px 12px",
        borderRadius: "8px",
        fontSize: "13px",
        marginBottom: "8px",
    },
};

export default Login;