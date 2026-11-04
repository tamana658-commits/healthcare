import { Link } from "react-router-dom";

function Cards() {
    const isLoggedIn = Boolean(localStorage.getItem("token"));

    // CHANGED — "Lab Tests" used to link to the public catalog page
    // (/lab-tests), which is being removed since tests should only ever
    // be visible to the specific patient they're assigned to, not
    // browsable by anyone. Now it goes straight to the patient's own
    // bookings (or login, if not signed in) — same pattern already used
    // for "Health Records" below.
    const cardData = [
        { title: "Doctor Appointment", subtitle: "Book Now", to: "/doctors" },
        { title: "Buy Medicines", subtitle: "Shop Now", to: "/medicines" },
        {
            title: "Lab Tests",
            subtitle: "View My Bookings",
            to: isLoggedIn ? "/my-lab-bookings" : "/login",
        },
        {
            title: "Health Records",
            subtitle: "View Records",
            to: isLoggedIn ? "/medical-history" : "/health",
        },
    ];

    return (
        <div style={styles.grid}>
            {cardData.map((card, i) => (
                <Link key={i} to={card.to} style={styles.card}>
                    <div>
                        <h4 style={{ margin: "0 0 4px" }}>{card.title}</h4>
                        <span style={styles.small}>{card.subtitle}</span>
                    </div>
                    <span>›</span>
                </Link>
            ))}
        </div>
    );
}

const styles = {
    grid: {
        display: "grid",
        gridTemplateColumns: "repeat(4, 1fr)",
        gap: "20px",
        maxWidth: "1300px",
        margin: "60px auto 60px",
        padding: "0 40px",
    },
    card: {
        background: "#fff",
        borderRadius: "10px",
        padding: "20px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        textDecoration: "none",
        color: "#1F2937",
    },
    small: { fontSize: "12px", color: "#6B7280", textTransform: "uppercase" },
};

export default Cards;