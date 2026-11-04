import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { API_BASE } from "../config";
import { clearSession } from "../utils/auth";

const CartContext = createContext();

const toastStyle = {
    position: "fixed",
    bottom: "24px",
    left: "50%",
    transform: "translateX(-50%)",
    background: "#FDECEC",
    color: "#B3261E",
    border: "1px solid #F5C2C0",
    padding: "12px 20px",
    borderRadius: "10px",
    fontSize: "14px",
    fontWeight: 600,
    boxShadow: "0 6px 20px rgba(0,0,0,0.12)",
    zIndex: 1000,
};

export function CartProvider({ children }) {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);
    const [toast, setToast] = useState("");
    const toastTimer = useRef(null);

    // userId AND token must be REAL state, not a plain const read once at mount.
    // CartProvider sits at the top of the app and mounts before login happens.
    const [userId, setUserId] = useState(localStorage.getItem("user_id"));
    const [token, setToken] = useState(localStorage.getItem("token"));

    useEffect(() => {
        const syncAuth = () => {
            setUserId(localStorage.getItem("user_id"));
            setToken(localStorage.getItem("token"));
        };
        window.addEventListener("authchange", syncAuth);
        window.addEventListener("storage", syncAuth);
        return () => {
            window.removeEventListener("authchange", syncAuth);
            window.removeEventListener("storage", syncAuth);
        };
    }, []);

    useEffect(() => () => clearTimeout(toastTimer.current), []);

    // Shows a short error message at the bottom of the screen for 4 seconds.
    const showError = useCallback((message) => {
        setToast(message);
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(""), 4000);
    }, []);

    const authHeaders = useCallback(
        (extra = {}) => ({
            ...extra,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        }),
        [token]
    );

    const refreshCart = useCallback(async () => {
        if (!userId || !token) {
            setItems([]);
            return;
        }

        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/cart/${userId}`, {
                headers: authHeaders(),
            });

            if (res.status === 401) {
                // Token expired or invalid: end the session cleanly.
                clearSession();
                setItems([]);
                return;
            }
            if (res.status === 403) {
                setItems([]);
                return;
            }

            const data = await res.json();

            if (res.ok) {
                setItems(
                    data.items.map((item) => ({
                        id: item.medicine_id,
                        cart_item_id: item.cart_item_id,
                        name: item.name,
                        price: Number(item.price),
                        qty: item.quantity,
                    }))
                );
            }
        } catch (err) {
            console.error("Could not load cart:", err);
        } finally {
            setLoading(false);
        }
    }, [userId, token, authHeaders]);

    useEffect(() => {
        refreshCart();
    }, [refreshCart]);

    // One place for every change to the cart. Returns true on success. On
    // failure it shows the server's own message (for example "You can have
    // at most 20 of one medicine in your cart.") instead of failing silently.
    const mutate = async (url, method, body, fallbackMessage) => {
        try {
            const res = await fetch(url, {
                method,
                headers: authHeaders(body ? { "Content-Type": "application/json" } : {}),
                body: body ? JSON.stringify(body) : undefined,
            });

            if (res.status === 401) {
                clearSession();
                window.location.href = "/login";
                return false;
            }
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                showError(data.message || fallbackMessage);
                return false;
            }

            await refreshCart();
            return true;
        } catch (err) {
            showError("Could not connect to server.");
            return false;
        }
    };

    const addToCart = async (product) => {
        if (!userId || !token) {
            window.location.href = "/login";
            return;
        }
        // user_id is not sent: the server reads it from the token.
        await mutate(
            `${API_BASE}/cart`,
            "POST",
            { medicine_id: product.id, quantity: 1 },
            "Could not add to cart."
        );
    };

    const removeFromCart = async (id) => {
        const cartItem = items.find((i) => i.id === id);
        if (!cartItem) return;
        await mutate(`${API_BASE}/cart/${cartItem.cart_item_id}`, "DELETE", null, "Could not remove item.");
    };

    const updateQty = async (id, qty) => {
        if (qty < 1) return;
        const cartItem = items.find((i) => i.id === id);
        if (!cartItem) return;
        await mutate(
            `${API_BASE}/cart/${cartItem.cart_item_id}`,
            "PATCH",
            { quantity: qty },
            "Could not update quantity."
        );
    };

    const cartCount = items.reduce((sum, i) => sum + i.qty, 0);
    const cartTotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);

    return (
        <CartContext.Provider
            value={{
                items,
                loading,
                addToCart,
                removeFromCart,
                updateQty,
                cartCount,
                cartTotal,
                refreshCart,
            }}
        >
            {children}
            {toast && (
                <div role="alert" style={toastStyle}>
                    {toast}
                </div>
            )}
        </CartContext.Provider>
    );
}

export function useCart() {
    return useContext(CartContext);
}