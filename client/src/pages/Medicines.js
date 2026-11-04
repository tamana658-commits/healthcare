// src/pages/Medicines.js
import { useState, useEffect, useRef } from "react";
import MedicineCard from "../components/Medicines/MedicineCard";
import HealthConditions from "../components/Medicines/HealthConditions";
import MedicineInfo from "../components/Medicines/MedicineInfo";
import { API_BASE } from "../config";
import Pagination, { paginate } from "../components/Pagination";

function Medicines() {
    const [medicines, setMedicines] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [page, setPage] = useState(1);
    const resultsRef = useRef(null);

    useEffect(() => {
        async function fetchMedicines() {
            try {
                const res = await fetch(`${API_BASE}/medicines`);
                const data = await res.json();

                if (res.ok) {
                    const mapped = data.medicines.map((med) => ({
                        id: med.medicine_id,
                        name: med.name,
                        description: [med.category, med.pack].filter(Boolean).join(" · "),
                        price: med.price,
                    }));
                    setMedicines(mapped);
                } else {
                    setError(data.message || "Could not load medicines.");
                }
            } catch (err) {
                setError("Could not connect to server.");
            } finally {
                setLoading(false);
            }
        }

        fetchMedicines();
    }, []);

    // Filters the already-loaded list client-side — no separate route or
    // API call needed. Matches on name (case-insensitive), which covers
    // the common "search medicines" use case without a backend endpoint.
    const filteredMedicines = searchTerm.trim()
        ? medicines.filter((med) =>
              med.name.toLowerCase().includes(searchTerm.trim().toLowerCase())
          )
        : medicines;

    // 10 medicines per page, cut from whatever the search matched.
    const view = paginate(filteredMedicines, page);
    const goToPage = (p) => {
        setPage(p);
        if (resultsRef.current) resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    return (
        <div>
            <section style={styles.hero}>
                <div style={styles.heroInner}>
                    <h1 style={styles.heading}>Buy Medicines Online</h1>
                    <p style={styles.subtext}>
                        Order genuine medicines and health essentials, delivered to
                        your doorstep.
                    </p>
                    <div style={styles.searchBar}>
                        <input
                            type="text"
                            placeholder="Search medicines..."
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
                            style={styles.input}
                        />
                        {searchTerm && (
                            <button onClick={() => { setSearchTerm(""); setPage(1); }} style={styles.clearBtn}>
                                Clear
                            </button>
                        )}
                    </div>
                </div>
            </section>

            <HealthConditions />

            <div style={styles.resultsContainer} ref={resultsRef}>
                <p style={styles.resultCount}>
                    {searchTerm
                        ? `${filteredMedicines.length} result${filteredMedicines.length === 1 ? "" : "s"} for "${searchTerm}"`
                        : "Popular Products"}
                </p>

                {loading && <p>Loading medicines...</p>}
                {error && <p style={{ color: "red" }}>{error}</p>}
                {!loading && !error && filteredMedicines.length === 0 && (
                    <p>
                        {searchTerm
                            ? "No medicines match your search."
                            : "No medicines available right now."}
                    </p>
                )}

                {view.pageItems.map((med) => (
                    <MedicineCard key={med.id} medicine={med} />
                ))}

                <Pagination
                    page={view.page}
                    totalPages={view.totalPages}
                    total={view.total}
                    onPageChange={goToPage}
                    scroll={false}
                />
            </div>
            <MedicineInfo />
        </div>
    );
}

const styles = {
    hero: {
        background: "linear-gradient(180deg, #e5f5f7 0%, #f1f8f8 60%, #F7F9FC 100%) ",
        padding: "50px 0 60px",
        textAlign: "center",
    },
    heroInner: {
        maxWidth: "1300px",
        margin: "0 auto",
        padding: "0 40px",
    },
    heading: {
        fontSize: "32px",
        fontFamily: "'Poppins', sans-serif",
        marginBottom: "10px",
    },
    subtext: {
        color: "#374151",
        fontSize: "15px",
        marginBottom: "24px",
    },
    searchBar: {
        maxWidth: "600px",
        margin: "0 auto",
        display: "flex",
        background: "#fff",
        borderRadius: "8px",
        overflow: "hidden",
        alignItems: "center",
    },
    input: {
        flex: 1,
        border: "none",
        padding: "14px 16px",
        fontSize: "15px",
        background: "transparent",
        outline: "none",
    },
    clearBtn: {
        background: "none",
        border: "none",
        color: "#6B7280",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
        padding: "0 16px",
    },
    resultsContainer: {
        maxWidth: "1300px",
        margin: "30px auto",
        padding: "0 40px",
    },
    resultCount: {
        color: "#6B7280",
        fontSize: "14px",
        marginBottom: "16px",
        fontWeight: 600,
    },
};

export default Medicines;