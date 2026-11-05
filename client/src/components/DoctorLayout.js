import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { clearSession } from "../utils/auth";
import { API_BASE } from "../config";
import { getSocket } from "../socket";

const navItems = [
    {
        to: "/doctor-dashboard",
        key: "dashboard",
        label: "Dashboard",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
        ),
    },
    {
        to: "/doctor-appointments",
        key: "appointments",
        label: "Appointments",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M16 3v4M8 3v4M3 10h18" />
                <path d="m9 15 2 2 4-4" />
            </svg>
        ),
    },
    {
        to: "/doctor-availability",
        key: "availability",
        label: "Availability",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 3" />
            </svg>
        ),
    },
    {
        to: "/doctor-lab-tests",
        key: "lab-tests",
        label: "Lab Tests",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 2v6.5L4.5 17a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L15 8.5V2" />
                <path d="M9 2h6M8 15h8" />
            </svg>
        ),
    },
    {
        to: "/messages",
        key: "messages",
        label: "Messages",
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
        ),
    },
];

// Wraps any doctor page with a persistent left sidebar. The menu stays
// visible and highlights the current page.
//
// Usage: <DoctorLayout active="dashboard">...your page content...</DoctorLayout>
// "active" must match one of the "key" values above.
function DoctorLayout({ active, children }) {
    const navigate = useNavigate();
    const doctorName = localStorage.getItem("name") || "Doctor";
    const [profileHover, setProfileHover] = useState(false);
    const [hoveredNav, setHoveredNav] = useState(null);
    const isProfileActive = active === "profile";

    // Unread chat messages, shown as a badge on the Messages item.
    const [unreadMessages, setUnreadMessages] = useState(0);

    useEffect(() => {
        async function fetchUnread() {
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API_BASE}/messages/conversations`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const data = await res.json();
                if (res.ok) {
                    setUnreadMessages(
                        (data.conversations || []).reduce((sum, c) => sum + Number(c.unread_count || 0), 0)
                    );
                }
            } catch (err) {
                // Badge is a convenience, not critical — fail silently.
            }
        }

        fetchUnread();

        // Recount when a new message arrives, after a reconnect, and when
        // the Messages page marks a chat as read.
        const socket = getSocket();
        if (socket) {
            socket.on("new_message", fetchUnread);
            socket.on("connect", fetchUnread);
        }
        window.addEventListener("messages-updated", fetchUnread);

        return () => {
            if (socket) {
                socket.off("new_message", fetchUnread);
                socket.off("connect", fetchUnread);
            }
            window.removeEventListener("messages-updated", fetchUnread);
        };
    }, []);

    // Also closes the chat connection so the next person to log in on
    // this browser never inherits it.
    const handleLogout = () => {
        clearSession();
        navigate("/login");
    };

    // Clicking the name/avatar goes to the Dashboard page with a
    // ?tab=profile flag — DoctorDashboard.js reads this to open the
    // "Edit Profile" tab directly.
    const goToProfile = () => navigate("/doctor-dashboard?tab=profile");

    return (
        <div className="app-shell" style={styles.shell}>
            <aside className="app-sidebar" style={styles.sidebar}>
                <div
                    role="button"
                    tabIndex={0}
                    onClick={goToProfile}
                    onKeyDown={(e) => { if (e.key === "Enter") goToProfile(); }}
                    onMouseEnter={() => setProfileHover(true)}
                    onMouseLeave={() => setProfileHover(false)}
                    style={{
                        ...styles.sidebarTop,
                        ...(isProfileActive ? styles.sidebarTopActive : profileHover ? styles.sidebarTopHover : {}),
                    }}
                >
                    <div
                        style={{
                            ...styles.avatarCircle,
                            ...(isProfileActive ? styles.avatarRing : {}),
                        }}
                    >
                        {doctorName.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ ...styles.doctorName, ...(isProfileActive ? styles.textWhite : {}) }}>
                            Dr. {doctorName}
                        </p>
                        <p style={{ ...styles.doctorSub, ...(isProfileActive ? styles.textWhiteMuted : {}) }}>
                            {isProfileActive ? "Editing profile" : "View profile"}
                        </p>
                    </div>
                    <svg
                        width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                        strokeLinecap="round" strokeLinejoin="round"
                        style={{
                            color: isProfileActive ? "#fff" : profileHover ? "#0B5FA5" : "#C4CDD5",
                            flexShrink: 0,
                            transition: "color 0.15s",
                        }}
                    >
                        <path d="M9 18l6-6-6-6" />
                    </svg>
                </div>

                <nav className="app-nav" style={styles.nav}>
                    {navItems.map((item) => {
                        const badge = item.key === "messages" && unreadMessages > 0 ? unreadMessages : null;
                        return (
                            <Link
                                key={item.key}
                                to={item.to}
                                onMouseEnter={() => setHoveredNav(item.key)}
                                onMouseLeave={() => setHoveredNav(null)}
                                style={{
                                    ...styles.navItem,
                                    ...(active === item.key
                                        ? styles.navItemActive
                                        : hoveredNav === item.key
                                        ? styles.navItemHover
                                        : {}),
                                }}
                            >
                                {item.icon}
                                <span style={{ flex: 1 }}>{item.label}</span>
                                {badge != null && (
                                    <span
                                        style={{
                                            ...styles.navBadge,
                                            ...(active === item.key ? styles.navBadgeActive : {}),
                                        }}
                                    >
                                        {badge}
                                    </span>
                                )}
                            </Link>
                        );
                    })}
                </nav>

                <button style={styles.logoutBtn} onClick={handleLogout}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    <span>Logout</span>
                </button>
            </aside>

            <main className="app-main" style={styles.main}>{children}</main>
        </div>
    );
}

const styles = {
    shell: { display: "flex", minHeight: "700px" },
    sidebar: {
        width: "230px",
        flexShrink: 0,
        background: "#fff",
        borderRight: "1px solid #E2E8F0",
        display: "flex",
        flexDirection: "column",
        padding: "18px 14px",
    },
    sidebarTop: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "10px",
        borderRadius: "12px",
        marginBottom: "18px",
        cursor: "pointer",
        transition: "background 0.15s",
    },
    sidebarTopHover: {
        background: "#F0F6FB",
    },
    sidebarTopActive: {
        background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)",
        boxShadow: "0 4px 10px rgba(11, 95, 165, 0.25)",
    },
    textWhite: { color: "#fff" },
    textWhiteMuted: { color: "rgba(255,255,255,0.8)" },
    avatarRing: {
        boxShadow: "0 0 0 2px rgba(255,255,255,0.7)",
    },
    avatarCircle: {
        width: "38px",
        height: "38px",
        borderRadius: "50%",
        background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: "15px",
        flexShrink: 0,
    },
    doctorName: {
        margin: 0,
        fontWeight: 700,
        fontSize: "13.5px",
        color: "#1F2937",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
    },
    doctorSub: { margin: 0, fontSize: "11.5px", color: "#9CA3AF" },
    nav: { display: "flex", flexDirection: "column", gap: "4px", flex: 1 },
    navItem: {
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "11px 12px",
        borderRadius: "10px",
        color: "#374151",
        textDecoration: "none",
        fontSize: "14px",
        fontWeight: 600,
        transition: "background 0.15s, color 0.15s",
    },
    navItemHover: {
        background: "#F7F9FC",
        color: "#0B5FA5",
    },
    navItemActive: {
        background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)",
        color: "#fff",
        boxShadow: "0 4px 10px rgba(11, 95, 165, 0.25)",
    },
    navBadge: {
        background: "#DC2626",
        color: "#fff",
        fontSize: "11px",
        fontWeight: 700,
        borderRadius: "10px",
        padding: "1px 7px",
        minWidth: "18px",
        textAlign: "center",
    },
    navBadgeActive: {
        background: "rgba(255,255,255,0.3)",
    },
    logoutBtn: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        background: "none",
        border: "none",
        padding: "11px 12px",
        color: "#DC2626",
        fontWeight: 600,
        fontSize: "13.5px",
        cursor: "pointer",
        marginTop: "12px",
        borderTop: "1px solid #F0F4F8",
        paddingTop: "16px",
    },
    main: { flex: 1, minWidth: 0 },
};

export default DoctorLayout;