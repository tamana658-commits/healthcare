import { useState } from "react";

const faqs = [
    {
        q: "How do I order medicines online from ApolloCare?",
        a: "Ordering is quick and hassle-free. Go to the 'Buy Medicines' section, search for the product you need, add it to your cart, and proceed to payment. Once confirmed, we start prepping your order for delivery.",
    },
    {
        q: "Is online medicine delivery safe?",
        a: "Yes. All medicines and products sold on our platform are inspected for authenticity and quality, and our delivery team follows strict safety protocols throughout.",
    },
    {
        q: "How do I know if there's a delay in delivery?",
        a: "If your order is delayed for any reason, our team will notify you by SMS, call, or email. You can also check your order status directly from your account.",
    },
    {
        q: "Can ApolloCare provide express delivery?",
        a: "Express delivery is available in select cities, with faster delivery windows shown at checkout based on your location.",
    },
];

function MedicineInfo() {
    const [openIndex, setOpenIndex] = useState(null);

    const toggle = (i) => {
        setOpenIndex(openIndex === i ? null : i);
    };

    return (
        <div style={styles.wrapper}>
            {/* --- Info section --- */}
            <div style={styles.section}>
                <h2 style={styles.title}>Effortless Online Medicine Orders</h2>
                <p style={styles.text}>
                    Ordering medicines online shouldn't be complicated. With
                    ApolloCare, it's simple:
                </p>
                <ul style={styles.list}>
                    <li style={styles.listItem}>Browse through our wide variety of products</li>
                    <li style={styles.listItem}>Add products to your cart and complete the payment</li>
                    <li style={styles.listItem}>Your order will be on its way to you</li>
                </ul>
                <p style={styles.text}>
                    We're your go-to online pharmacy for all your medicine needs,
                    along with a range of products across personal care, baby care,
                    health and nutrition, wellness, and lifestyle categories.
                </p>

                <h3 style={styles.subTitle}>Reasons to Buy Medicine From ApolloCare</h3>
                <ul style={styles.list}>
                    <li style={styles.listItem}>Super-fast deliveries — as quick as same-day in select cities</li>
                    <li style={styles.listItem}>Wide network of verified pharmacy partners across India</li>
                    <li style={styles.listItem}>Attractive deals on medicines and other health products</li>
                    <li style={styles.listItem}>100% genuine, quality-checked products every time</li>
                </ul>
            </div>

            <div style={styles.divider} />

            {/* --- FAQ section --- */}
            <div style={styles.section}>
                <h2 style={styles.title}>Frequently Asked Questions</h2>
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
        </div>
    );
}

const styles = {
    wrapper: {
        maxWidth: "1100px",
        margin: "50px auto",
        padding: "0 40px",
    },
    section: {
        padding: "10px 0",
    },
    divider: {
        borderTop: "1px solid #E2E8F0",
        margin: "30px 0",
    },
    title: {
        fontSize: "22px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "14px",
    },
    subTitle: {
        fontSize: "18px",
        fontFamily: "'Poppins', sans-serif",
        margin: "28px 0 14px",
    },
    text: {
        color: "#374151",
        fontSize: "14.5px",
        lineHeight: "1.8",
        marginBottom: "14px",
    },
    list: {
        paddingLeft: "22px",
        margin: "0 0 14px",
    },
    listItem: {
        color: "#374151",
        fontSize: "14.5px",
        lineHeight: "1.9",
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
        fontSize: "15.5px",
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
        fontSize: "14.5px",
        lineHeight: "1.8",
        marginTop: "10px",
    },
};

export default MedicineInfo;