import { Link } from "react-router-dom";

const specialties = [
    { name: "General Physician", image: "/Doctor/general-physician.png" },
    { name: "Dermatology", image: "/Doctor/dermatology.png" },
    { name: "Obstetrics & Gynaecology", image: "/Doctor/obstetrics-gynaecology.png" },
    { name: "Orthopaedics", image: "/Doctor/orthopaedics.png" },
    { name: "ENT", image: "/Doctor/ent.png" },
    { name: "Neurology", image: "/Doctor/neurology.png" },
    { name: "Cardiology", image: "/Doctor/cardiology.png" },
    { name: "Urology", image: "/Doctor/urology.png" },
    { name: "Gastroenterology", image: "/Doctor/gastroenterology.png" },
    { name: "Psychiatry", image: "/Doctor/psychiatry.png" },
    { name: "Paediatrics", image: "/Doctor/paediatrics.png" },
    { name: "Pulmonology", image: "/Doctor/pulmonology.png" },
    { name: "Endocrinology", image: "/Doctor/endocrinology.png" },
    { name: "Nephrology", image: "/Doctor/nephrology.png" },
    { name: "Neurosurgery", image: "/Doctor/neurosurgery.png" },
    { name: "Rheumatology", image: "/Doctor/rheumatology.png" },
    { name: "Ophthalmology", image: "/Doctor/ophthalmology.png" },
    { name: "Surgical Gastroenterology", image: "/Doctor/surgical-gastroenterology.png" },
    { name: "Infectious Disease", image: "/Doctor/infectious-disease.png" },
    { name: "General & Laparoscopic Surgery", image: "/Doctor/general-laparoscopic-surgery.png" },
    { name: "Psychology", image: "/Doctor/psychology.png" },
    { name: "Medical Oncology", image: "/Doctor/medical-oncology.png" },
    { name: "Diabetology", image: "/Doctor/diabetology.png" },
    { name: "Dentist", image: "/Doctor/dentist.png" },
];

function SpecialtyList() {
    return (
        <div style={styles.section}>
            <h2 style={styles.title}>Browse by Specialties</h2>
            <div style={styles.grid}>
                {specialties.map((item, i) => (
                    <Link
                        key={i}
                        to={`/doctors/search?specialty=${encodeURIComponent(item.name)}`}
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
        gridTemplateColumns: "repeat(6, 1fr)",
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

export default SpecialtyList;
