import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { API_BASE } from "../config";

function ResetPassword() {
    const { token } = useParams();
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (password !== confirm) {
            setError("The two passwords do not match.");
            return;
        }

        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/reset-password`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token, password }),
            });
            const data = await res.json();

            if (res.ok) {
                setMessage(data.message);
            } else {
                setError(data.message || "Could not reset your password.");
            }
        } catch (err) {
            setError("Could not connect to server.");
        } finally {
            setLoading(false);
        }
    };

    if (message) {
        return (
            <div style={styles.page}>
                <div style={styles.card}>
                    <h1 style={styles.heading}>Password updated</h1>
                    <div style={styles.success}>{message}</div>
                    <Link to="/login" style={{ ...styles.button, textAlign: "center", textDecoration: "none" }}>
                        Go to log in
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div style={styles.page}>
            <form style={styles.card} onSubmit={handleSubmit}>
                <Link to="/" style={styles.logo}>
                    Apollo<span style={{ color: "#4ca0ab" }}>Care</span>
                </Link>

                <h1 style={styles.heading}>Choose a new password</h1>
                <p style={styles.subtitle}>Use at least 6 characters.</p>

                {error && <div style={styles.error}>{error}</div>}

                <label style={styles.label}>New password</label>
                <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    style={styles.input}
                />

                <label style={styles.label}>Confirm new password</label>
                <input
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                    minLength={6}
                    style={styles.input}
                />

                <button type="submit" disabled={loading} style={styles.button}>
                    {loading ? "Saving..." : "Update password"}
                </button>

                <p style={styles.switchText}>
                    <Link to="/forgot-password" style={styles.switchLink}>Link expired? Get a new one</Link>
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
    heading: { margin: "0 0 4px", fontSize: "24px", color: "#0B5FA5", fontFamily: "'Poppins', sans-serif" },
    subtitle: { margin: "0 0 20px", color: "#6B7A78", fontSize: "14px", lineHeight: "1.5" },
    label: { fontSize: "13px", fontWeight: 600, color: "#1F2937", marginBottom: "6px", marginTop: "14px" },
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
    error: {
        background: "#FDECEC",
        color: "#B3261E",
        padding: "10px 12px",
        borderRadius: "8px",
        fontSize: "13px",
        marginBottom: "8px",
    },
    success: {
        background: "#E9F7EF",
        color: "#1E7E42",
        padding: "10px 12px",
        borderRadius: "8px",
        fontSize: "13px",
        marginBottom: "8px",
    },
    switchText: { marginTop: "20px", fontSize: "13px", textAlign: "center", color: "#6B7A78" },
    switchLink: { color: "#4ca0ab", fontWeight: 600, textDecoration: "none" },
};

export default ResetPassword;