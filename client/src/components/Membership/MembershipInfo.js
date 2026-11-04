import { useState } from "react";

const faqs = [
    {
        q: "How much does membership cost?",
        a: "ApolloCare membership costs ₹199 per month or ₹1,999 per year. It is a one-time payment for that period and does not renew automatically.",
    },
    {
        q: "Can I cancel anytime?",
        a: "Yes. Membership doesn't auto-renew without confirmation, and you can stop it anytime from your account.",
    },
    {
        q: "Do the medicine discounts apply automatically?",
        a: "Yes — once you're a member, the extra discount is applied at checkout automatically, with no code needed.",
    },
];

function MembershipInfo() {
    const [openIndex, setOpenIndex] = useState(null);

    const toggle = (i) => {
        setOpenIndex(openIndex === i ? null : i);
    };

    return (
        <div style={styles.wrapper}>
            <h2 style={styles.title}>Membership FAQs</h2>
            {faqs.map((item, i) => (
                <div key={i} style={styles.item}>
                    <button style={styles.question} onClick={() => toggle(i)}>
                        <span>{item.q}</span>
                        <span style={styles.chevron}>{openIndex === i ? "▲" : "▼"}</span>
                    </button>
                    {openIndex === i && <p style={styles.answer}>{item.a}</p>}
                </div>
            ))}
        </div>
    );
}

const styles = {
    wrapper: {
        maxWidth: "800px",
        margin: "0 auto",
        padding: "20px 40px 60px",
    },
    title: {
        fontSize: "22px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "16px",
    },
    item: {
        borderBottom: "1px solid #E2E8F0",
        padding: "14px 0",
    },
    question: {
        width: "100%",
        background: "none",
        border: "none",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: "15px",
        fontWeight: 700,
        color: "#1F2937",
        cursor: "pointer",
        padding: 0,
        textAlign: "left",
    },
    chevron: {
        fontSize: "12px",
        color: "#6B7280",
        flexShrink: 0,
        marginLeft: "12px",
    },
    answer: {
        color: "#374151",
        fontSize: "14px",
        lineHeight: "1.8",
        marginTop: "10px",
    },
};

export default MembershipInfo;