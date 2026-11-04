import { Link } from "react-router-dom";

const conditions = [
    { name: "Diabetes Care", image: "/HealthConditions/diabetes-care.png" },
    { name: "Cardiac Care", image: "/HealthConditions/cardiac-care.png" },
    { name: "Stomach Care", image: "/HealthConditions/stomach-care.png" },
    { name: "Pain Relief", image: "/HealthConditions/pain-relief.png" },
    { name: "Liver Care", image: "/HealthConditions/liver-care.png" },
    { name: "Oral Care", image: "/HealthConditions/oral-care.png" },
    { name: "Respiratory", image: "/HealthConditions/respiratory.png" },
    { name: "Sexual Health", image: "/HealthConditions/sexual-health.png" },
    { name: "Elderly Care", image: "/HealthConditions/elderly-care.png" },
    { name: "Cold & Immunity", image: "/HealthConditions/cold-immunity.png" },
];

function HealthConditions() {
    return (
        <div style={styles.section}>
            <h2 style={styles.title}>Browse by Health Conditions</h2>
            <div style={styles.grid}>
                {conditions.map((item, i) => (
                    <Link
                        key={i}
                        to={`/doctors/search?condition=${encodeURIComponent(item.name)}`}
                        style={styles.card}
                    >
                        <div style={styles.iconBox}>
                            <img src={item.image} alt={item.name} style={styles.icon} />
                        </div>
                        <span style={styles.name}>{item.name}</span>
                    </Link>
                ))}
            </div>
        </div>
    );
}

const styles = {
    section: {
        maxWidth: "1300px",
        margin: "40px auto",
        padding: "0 40px",
    },
    title: {
        fontSize: "24px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "20px",
    },
    grid: {
        display: "grid",
        gridTemplateColumns: "repeat(5, 1fr)",
        gap: "16px",
    },
    card: {
        display: "flex",
        alignItems: "center",
        gap: "12px",
        border: "1px solid #E2E8F0",
        borderRadius: "10px",
        padding: "14px",
        cursor: "pointer",
        background: "#fff",
        textDecoration: "none",
        color: "inherit",
        transition: "box-shadow 0.15s, border-color 0.15s",
        minWidth: 0,
        overflow: "hidden",
    },
    iconBox: {
        width: "56px",
        height: "56px",
        borderRadius: "8px",
        background: "#F0F4F8",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        overflow: "hidden",
    },
    icon: {
        width: "36px",
        height: "36px",
        objectFit: "contain",
    },
    name: {
        fontWeight: 700,
        fontSize: "14.5px",
        color: "#1F2937",
        lineHeight: "1.25",
        flex: 1,
        minWidth: 0,
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
        textOverflow: "ellipsis",
    },
};

export default HealthConditions;