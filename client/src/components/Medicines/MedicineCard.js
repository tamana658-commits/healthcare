import { useCart } from "../../context/CartContext";

function MedicineCard({ medicine }) {
    const { items, addToCart, updateQty, removeFromCart } = useCart();
    const cartItem = items.find((i) => i.id === medicine.id);

    const handleIncrease = () => {
        if (cartItem) {
            updateQty(medicine.id, cartItem.qty + 1);
        } else {
            addToCart({ id: medicine.id, name: medicine.name, price: medicine.price });
        }
    };

    const handleDecrease = () => {
        if (cartItem && cartItem.qty > 1) {
            updateQty(medicine.id, cartItem.qty - 1);
        } else if (cartItem) {
            removeFromCart(medicine.id);
        }
    };

    return (
        <div style={styles.card}>
            <div style={styles.imageBox}>💊</div>
            <div style={{ flex: 1 }}>
                <h4 style={styles.name}>{medicine.name}</h4>
                <p style={styles.desc}>{medicine.description}</p>
                <p style={styles.price}>₹{medicine.price}</p>
            </div>

            {cartItem ? (
                <div style={styles.qtyBox}>
                    <button style={styles.qtyBtn} onClick={handleDecrease}>−</button>
                    <span style={styles.qtyValue}>{cartItem.qty}</span>
                    <button style={styles.qtyBtn} onClick={handleIncrease}>+</button>
                </div>
            ) : (
                <button style={styles.btn} onClick={handleIncrease}>
                    Add to Cart
                </button>
            )}
        </div>
    );
}

const styles = {
    card: {
        display: "flex",
        alignItems: "center",
        gap: "16px",
        background: "#fff",
        border: "1px solid #E2E8F0",
        borderRadius: "10px",
        padding: "18px",
        marginBottom: "14px",
    },
    imageBox: {
        width: "60px",
        height: "60px",
        borderRadius: "8px",
        background: "#F0F4F8",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "26px",
        flexShrink: 0,
    },
    name: {
        margin: "0 0 4px",
        fontFamily: "'Poppins', sans-serif",
        fontSize: "16px",
    },
    desc: {
        color: "#6B7280",
        fontSize: "13px",
        margin: "0 0 4px",
    },
    price: {
        color: "#4ca0ab",
        fontWeight: 700,
        fontSize: "15px",
        margin: 0,
    },
    btn: {
        background: "#4ca0ab",
        color: "#fff",
        border: "none",
        padding: "8px 18px",
        borderRadius: "6px",
        fontWeight: 600,
        fontSize: "14px",
        cursor: "pointer",
        flexShrink: 0,
    },
    qtyBox: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        flexShrink: 0,
    },
    qtyBtn: {
        width: "30px",
        height: "30px",
        borderRadius: "6px",
        border: "1px solid #E2E8F0",
        background: "#F7F9FC",
        fontWeight: 700,
        fontSize: "16px",
        cursor: "pointer",
    },
    qtyValue: {
        minWidth: "18px",
        textAlign: "center",
        fontWeight: 700,
        fontSize: "15px",
    },
};

export default MedicineCard;