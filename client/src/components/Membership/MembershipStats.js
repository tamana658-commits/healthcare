const stats = [
    { number: "10,000+", label: "Active Members" },
    { number: "₹4,500", label: "Average Yearly Savings" },
    { number: "500+", label: "Partner Doctors" },
    { number: "4.8★", label: "Member Rating" },
];

function MembershipStats() {
    return (
        <div style={styles.section}>
            {stats.map((item, i) => (
                <div key={i} style={styles.stat}>
                    <h3 style={styles.number}>{item.number}</h3>
                    <p style={styles.label}>{item.label}</p>
                </div>
            ))}
        </div>
    );
}

const styles = {
    section: {
        display: "flex",
        justifyContent: "center",
        gap: "60px",
        flexWrap: "wrap",
        padding: "40px",
        background: "#F7F9FC",
        margin: "20px 0",
    },
    stat: { textAlign: "center" },
    number: {
        fontSize: "28px",
        color: "#4ca0ab",
        fontFamily: "'Poppins', sans-serif",
        margin: "0 0 4px",
    },
    label: { fontSize: "13px", color: "#6B7280", margin: 0 },
};

export default MembershipStats;