import { useState, useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { clearSession } from "../utils/auth";

function Header() {
    const [hoveredLink, setHoveredLink] = useState(null);
    const navigate = useNavigate();
    const { cartCount } = useCart();

    const [auth, setAuth] = useState({
        userId: localStorage.getItem("user_id"),
        name: localStorage.getItem("name"),
        role: localStorage.getItem("role"),
    });

    useEffect(() => {
        const syncAuth = () => {
            setAuth({
                userId: localStorage.getItem("user_id"),
                name: localStorage.getItem("name"),
                role: localStorage.getItem("role"),
            });
        };

        window.addEventListener("authchange", syncAuth);
        window.addEventListener("storage", syncAuth);

        return () => {
            window.removeEventListener("authchange", syncAuth);
            window.removeEventListener("storage", syncAuth);
        };
    }, []);

    const handleLogout = () => {
        // clearSession() closes the chat socket, removes every saved login
        // value and fires the "authchange" event that updates the UI.
        clearSession();
        navigate("/login");
    };

    // FIXED — "Health Records" used to always point to /health (the
    // public sign-in landing page), even for an already-logged-in
    // patient. Now it goes straight to their actual records. Doctors
    // and admins don't have personal health records here, so it still
    // points to the informational page for them.
    const navItems = [
        { to: "/doctors", label: "Find Doctors" },
        { to: "/medicines", label: "Buy Medicines" },
        { to: "/lab-tests", label: "Lab Tests" },
        {
            to: auth.userId && auth.role === "patient" ? "/medical-history" : "/health",
            label: "Health Records",
        },
        { to: "/membership", label: "Membership" },
        { to: "/about", label: "About" },
        { to: "/contact", label: "Contact" },
    ];

    return (
        <header style={styles.header}>
            <div style={styles.topRow}>
                <div style={styles.topContainer}>
                    <div style={styles.leftGroup}>
                        <Link to="/" style={styles.logo}>
                            Apollo<span style={{ color: "#4ca0ab" }}>Care</span>
                        </Link>
                    </div>

                    <div style={styles.rightSide}>
                        <Link to="/cart" style={styles.cartBtn}>
                            <svg
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <circle cx="9" cy="21" r="1" />
                                <circle cx="20" cy="21" r="1" />
                                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                            </svg>
                            {cartCount > 0 && (
                                <span style={styles.cartBadge}>{cartCount}</span>
                            )}
                        </Link>

                        {auth.userId ? (
                            <div style={styles.userGroup}>
                                <Link
                                    to={
                                        auth.role === "admin"
                                            ? "/admin-dashboard"
                                            : auth.role === "doctor"
                                            ? "/doctor-dashboard"
                                            : "/patient-dashboard"
                                    }
                                    style={styles.profileIconBtn}
                                    title={auth.name}
                                >
                                    <svg
                                        width="22"
                                        height="22"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <circle cx="12" cy="8" r="4" />
                                        <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
                                    </svg>
                                </Link>
                                <button
                                    onClick={handleLogout}
                                    style={styles.logoutBtn}
                                >
                                    Logout
                                </button>
                            </div>
                        ) : (
                            <Link to="/login" style={styles.loginBtn}>
                                Login
                                <svg
                                    width="18"
                                    height="18"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <circle cx="12" cy="8" r="4" />
                                    <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
                                </svg>
                            </Link>
                        )}
                    </div>
                </div>
            </div>

            <div style={styles.navRow}>
                <div style={styles.navContainer}>
                    {navItems.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            onMouseEnter={() => setHoveredLink(item.to)}
                            onMouseLeave={() => setHoveredLink(null)}
                            style={({ isActive }) => ({
                                ...styles.navLink,
                                ...(isActive || hoveredLink === item.to
                                    ? styles.navLinkActive
                                    : {}),
                            })}
                        >
                            {item.label}
                        </NavLink>
                    ))}
                </div>
            </div>
        </header>
    );
}

const styles = {
    header: {
        position: "sticky",
        top: 0,
        zIndex: 100,
        background: "#fff",
    },
    topContainer: {
        maxWidth: "1300px",
        margin: "0 auto",
        padding: "0 40px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
    },
    leftGroup: {
        display: "flex",
        alignItems: "center",
        gap: "28px",
    },
    navContainer: {
        maxWidth: "1300px",
        margin: "0 auto",
        padding: "0 40px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "60px",
    },
    topRow: {
        padding: "14px 0",
        background: "#fff",
        borderBottom: "1px solid #E2E8F0",
    },

    logo: {
        fontFamily: "'Poppins', sans-serif",
        fontWeight: 700,
        fontSize: "22px",
        color: "#0B5FA5",
        textDecoration: "none",
    },

    rightSide: {
        display: "flex",
        alignItems: "center",
        gap: "24px",
    },

    cartBtn: {
        position: "relative",
        color: "#1F2937",
        display: "flex",
        alignItems: "center",
        textDecoration: "none",
    },

    cartBadge: {
        position: "absolute",
        top: "-8px",
        right: "-10px",
        background: "#DC2626",
        color: "#fff",
        fontSize: "10px",
        fontWeight: 700,
        borderRadius: "50%",
        width: "16px",
        height: "16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
    },

    loginBtn: {
        border: "1px solid #0B5FA5",
        color: "#0B5FA5",
        padding: "8px 18px",
        borderRadius: "24px",
        fontWeight: 600,
        textDecoration: "none",
        display: "flex",
        alignItems: "center",
        gap: "6px",
    },

    userGroup: {
        display: "flex",
        alignItems: "center",
        gap: "12px",
    },

    profileIconBtn: {
        width: "38px",
        height: "38px",
        borderRadius: "50%",
        border: "1.5px solid #4ca0ab",
        color: "#4ca0ab",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textDecoration: "none",
        flexShrink: 0,
    },

    logoutBtn: {
        border: "1px solid #0B5FA5",
        background: "transparent",
        color: "#0B5FA5",
        padding: "8px 18px",
        borderRadius: "24px",
        fontWeight: 600,
        cursor: "pointer",
        fontSize: "14px",
    },

    navRow: {
        padding: "12px 0",
        background: "#fff",
        borderBottom: "1px solid #E2E8F0",
    },

    navLink: {
        color: "#1F2937",
        fontWeight: 600,
        fontSize: "15px",
        textDecoration: "none",
        paddingBottom: "10px",
        borderBottom: "2px solid transparent",
        transition: "color 0.15s",
        outline: "none",
    },

    navLinkActive: {
        color: "#4ca0ab",
        borderBottom: "2px solid #4ca0ab",
    },
};

export default Header;