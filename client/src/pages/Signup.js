import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE } from "../config";

function Signup() {
    const [form, setForm] = useState({
        name: "",
        email: "",
        phone: "",
        password: "",
    });
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSignup = async (e) => {
        e.preventDefault();
        setError("");

        if (form.phone && form.phone.length !== 10) {
            setError("Phone number must be exactly 10 digits.");
            return;
        }

        setLoading(true);

        try {
            const res = await fetch(`${API_BASE}/signup`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });

            const data = await res.json();

            if (!res.ok) {
                setError(data.message || "Signup failed.");
                setLoading(false);
                return;
            }

            localStorage.setItem("user_id", data.user.user_id);
            localStorage.setItem("role", data.user.role);
            localStorage.setItem("name", data.user.name);
            localStorage.setItem("token", data.token);
            window.dispatchEvent(new Event("authchange"));

            if (data.user.role === "doctor") {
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
            <form style={styles.card} onSubmit={handleSignup}>
                <Link to="/" style={styles.logo}>
                    Apollo<span style={{ color: "#4ca0ab" }}>Care</span>
                </Link>

                <h1 style={styles.heading}>Create account</h1>
                <p style={styles.subtitle}>Sign up to get started.</p>

                {error && <div style={styles.error}>{error}</div>}

                <label style={styles.label}>Full name</label>
                <input
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    required
                    style={styles.input}
                />

                <label style={styles.label}>Email</label>
                <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    required
                    style={styles.input}
                />

                <label style={styles.label}>Phone</label>
                <input
                    type="text"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    required
                    style={styles.input}
                />

                <label style={styles.label}>Password</label>
                <input
                    type="password"
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    required
                    minLength={6}
                    style={styles.input}
                />

                <button type="submit" disabled={loading} style={styles.button}>
                    {loading ? "Creating account..." : "Sign up"}
                </button>

                <p style={styles.switchText}>
                    Already have an account? <Link to="/login" style={styles.switchLink}>Log in</Link>
                </p>
            </form>
        </div>
    );
}

const styles = {
    page: {
        minHeight: "750px",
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

export default Signup;