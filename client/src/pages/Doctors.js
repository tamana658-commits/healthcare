import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { API_BASE } from "../config";
import Pagination from "../components/Pagination";

// HealthConditions.js links here with ?condition=X, but the doctors table
// only has a `specialty` column, not a "condition" — this maps each
// condition category to the specialty that actually treats it, so a
// condition-based link still produces a real, filtered result.
const CONDITION_TO_SPECIALTY = {
    "Diabetes Care": "Diabetology",
    "Cardiac Care": "Cardiology",
    "Stomach Care": "Gastroenterology",
    "Pain Relief": "Orthopaedics",
    "Liver Care": "Gastroenterology",
    "Oral Care": "Dentist",
    "Respiratory": "Pulmonology",
    "Sexual Health": "Urology",
    "Elderly Care": "General Physician",
    "Cold & Immunity": "General Physician",
};

function FindDoctors() {
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [pagination, setPagination] = useState(null);
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const citySearch = searchParams.get("city") || "";
    const conditionSearch = searchParams.get("condition") || "";
    // A condition maps to a specialty; an explicit ?specialty= always wins
    // if somehow both were present.
    const specialtySearch =
        searchParams.get("specialty") || CONDITION_TO_SPECIALTY[conditionSearch] || "";
    // Which page of results, kept in the address bar (?page=2) so the browser
    // Back button and a shared link both land on the right page.
    const page = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);

    useEffect(() => {
        async function fetchDoctors() {
            setLoading(true);
            setError("");
            try {
                // The backend (doctorController.getAllDoctors) already
                // supports ?specialty= and ?city= filters — this just
                // forwards whatever came in through the URL instead of
                // always fetching the unfiltered full list.
                const params = new URLSearchParams();
                if (specialtySearch) params.set("specialty", specialtySearch);
                if (citySearch) params.set("city", citySearch);
                params.set("page", String(page));

                const url = params.toString()
                    ? `${API_BASE}/doctors?${params.toString()}`
                    : `${API_BASE}/doctors`;

                const res = await fetch(url);
                const data = await res.json();

                if (res.ok) {
                    setDoctors(data.doctors);
                    setPagination(data.pagination || null);
                } else {
                    setError(data.message || "Could not load doctors.");
                }
            } catch (err) {
                setError("Could not connect to server.");
            } finally {
                setLoading(false);
            }
        }

        fetchDoctors();
    }, [specialtySearch, citySearch, page]);

    const clearFilter = (key) => {
        const next = new URLSearchParams(searchParams);
        next.delete(key);
        next.delete("page");
        // Clearing specialty should also clear a condition that mapped to
        // it, otherwise the filter would silently reappear next render.
        if (key === "specialty") next.delete("condition");
        setSearchParams(next);
    };

    const goToPage = (p) => {
        const next = new URLSearchParams(searchParams);
        if (p <= 1) next.delete("page");
        else next.set("page", String(p));
        setSearchParams(next);
    };

    const hasFilters = Boolean(specialtySearch || citySearch);

    return (
        <div style={{ maxWidth: "800px", margin: "50px auto", padding: "0 20px" }}>
            <h2>Find a Doctor</h2>

            {hasFilters && (
                <div style={styles.filterRow}>
                    {specialtySearch && (
                        <span style={styles.chip}>
                            {specialtySearch}
                            <button
                                onClick={() => clearFilter("specialty")}
                                style={styles.chipRemove}
                                aria-label="Remove specialty filter"
                            >
                                ×
                            </button>
                        </span>
                    )}
                    {citySearch && (
                        <span style={styles.chip}>
                            {citySearch}
                            <button
                                onClick={() => clearFilter("city")}
                                style={styles.chipRemove}
                                aria-label="Remove city filter"
                            >
                                ×
                            </button>
                        </span>
                    )}
                    <button onClick={() => setSearchParams({})} style={styles.clearAllBtn}>
                        Clear all
                    </button>
                </div>
            )}

            {loading && <p>Loading doctors...</p>}
            {error && <p style={{ color: "red" }}>{error}</p>}
            {!loading && !error && doctors.length === 0 && (
                <p>
                    {hasFilters
                        ? "No doctors match these filters yet."
                        : "No doctors have completed their profile yet."}
                </p>
            )}

            <div style={{ display: "grid", gap: "16px", marginTop: "20px" }}>
                {doctors.map((doc) => (
                    <div
                        key={doc.user_id}
                        style={{
                            border: "1px solid #E2E8F0",
                            borderRadius: "10px",
                            padding: "20px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                        }}
                    >
                        <div>
                            <h3 style={{ margin: "0 0 4px" }}>Dr. {doc.name}</h3>
                            <p style={{ margin: "0 0 4px", color: "#14B8A6" }}>
                                {doc.specialty}
                            </p>
                            <p style={{ margin: "0 0 4px", color: "#6B7280", fontSize: "13px" }}>
                                {doc.city}
                            </p>
                            {doc.consultation_fee != null && (
                                <p style={{ margin: 0, color: "#1F2937", fontSize: "14px", fontWeight: 600 }}>
                                    ₹{doc.consultation_fee} consultation fee
                                </p>
                            )}
                        </div>
                        <button
                            style={{
                                background: "#0B5FA5",
                                color: "#fff",
                                border: "none",
                                padding: "10px 20px",
                                borderRadius: "8px",
                                fontWeight: 600,
                                cursor: "pointer",
                            }}
                            onClick={() => navigate(`/book-appointment/${doc.user_id}`)}
                        >
                            Book
                        </button>
                    </div>
                ))}
            </div>

            {pagination && (
                <Pagination
                    page={pagination.page}
                    totalPages={pagination.totalPages}
                    total={pagination.total}
                    pageSize={pagination.pageSize}
                    onPageChange={goToPage}
                />
            )}
        </div>
    );
}

const styles = {
    filterRow: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        flexWrap: "wrap",
        margin: "16px 0 4px",
    },
    chip: {
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        background: "#E0F2FE",
        color: "#075985",
        fontSize: "13px",
        fontWeight: 600,
        padding: "6px 8px 6px 14px",
        borderRadius: "20px",
    },
    chipRemove: {
        background: "none",
        border: "none",
        color: "#075985",
        fontSize: "16px",
        lineHeight: 1,
        cursor: "pointer",
        padding: "0 4px",
    },
    clearAllBtn: {
        background: "none",
        border: "none",
        color: "#6B7280",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
        textDecoration: "underline",
    },
};

export default FindDoctors;