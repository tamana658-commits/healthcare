const reviews = [
    { name: "Ritu S.", text: "The free consultations alone paid for my membership in the first month.", rating: 5 },
    { name: "Arjun K.", text: "Home delivery is always on time, and the discounts add up fast.", rating: 5 },
    { name: "Priya M.", text: "Booking lab tests used to be a hassle — membership made it instant.", rating: 4 },
];

function MemberReviews() {
    return (
        <div style={styles.section}>
            <h2 style={styles.title}>What Members Say</h2>
            <div style={styles.grid}>
                {reviews.map((review, i) => (
                    <div key={i} style={styles.card}>
                        <p style={styles.stars}>
                            {"★".repeat(review.rating)}
                            {"☆".repeat(5 - review.rating)}
                        </p>
                        <p style={styles.text}>"{review.text}"</p>
                        <p style={styles.name}>— {review.name}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

const styles = {
    section: {
        maxWidth: "1100px",
        margin: "0 auto",
        padding: "20px 40px 50px",
    },
    title: {
        fontSize: "22px",
        fontFamily: "'Poppins', sans-serif",
        textAlign: "center",
        marginBottom: "26px",
    },
    grid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
        gap: "18px",
    },
    card: {
        border: "1px solid #E2E8F0",
        borderRadius: "12px",
        padding: "22px",
        background: "#fff",
    },
    stars: { color: "#F59E0B", fontSize: "15px", margin: "0 0 10px" },
    text: {
        color: "#374151",
        fontSize: "14px",
        lineHeight: "1.7",
        fontStyle: "italic",
        margin: "0 0 12px",
    },
    name: { color: "#6B7280", fontSize: "13px", fontWeight: 600, margin: 0 },
};

export default MemberReviews;