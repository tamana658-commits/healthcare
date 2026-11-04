// src/components/Pagination.js
//
// One reusable "Previous  1  2  3 … 9  Next" bar, plus a tiny helper that
// cuts a long list into pages of 10. Every list page in the app uses this,
// so they all look and behave the same.
//
// Two ways to use it:
//
// 1) The whole list is already in the browser (cart, orders, appointments):
//      const view = paginate(items, page);          // page = a useState(1) value
//      view.pageItems.map(...)                      // show only this page
//      <Pagination page={view.page} totalPages={view.totalPages}
//                  total={view.total} onPageChange={setPage} />
//
// 2) The server sends one page at a time (public doctor list): pass the
//    page/totalPages/total numbers the server returned.

export const PAGE_SIZE = 10;

// Cuts a list into pages. `page` is clamped, so asking for page 5 of 3 (for
// example right after removing the last item on the last page) quietly gives
// the last page instead of an empty screen.
export function paginate(items, page, pageSize = PAGE_SIZE) {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const start = (current - 1) * pageSize;
    return {
        pageItems: items.slice(start, start + pageSize),
        page: current,
        totalPages,
        total,
    };
}

// Which buttons to show. Few pages: all of them. Many pages: always the
// first and last, plus the ones around the current page, with "…" in the gaps
// (for example:  1 … 4 5 6 … 20).
export function pageNumbers(current, totalPages) {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const wanted = new Set([1, totalPages, current - 1, current, current + 1]);
    if (current <= 3) [2, 3, 4].forEach((p) => wanted.add(p));
    if (current >= totalPages - 2) [totalPages - 3, totalPages - 2, totalPages - 1].forEach((p) => wanted.add(p));

    const sorted = [...wanted].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    const result = [];
    sorted.forEach((p, i) => {
        if (i > 0 && p - sorted[i - 1] > 1) result.push("…");
        result.push(p);
    });
    return result;
}

function Pagination({ page, totalPages, total, pageSize = PAGE_SIZE, onPageChange, scroll = true }) {
    // One page or less: nothing to flip through, so show nothing at all.
    if (!totalPages || totalPages <= 1) return null;

    const from = (page - 1) * pageSize + 1;
    const to = Math.min(page * pageSize, total);

    const go = (p) => {
        if (p < 1 || p > totalPages || p === page) return;
        onPageChange(p);
        if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <nav aria-label="Pagination" style={styles.wrap}>
            <p style={styles.info}>
                Showing {from}–{to} of {total}
            </p>

            <div style={styles.row}>
                <button
                    type="button"
                    style={page === 1 ? { ...styles.btn, ...styles.btnDisabled } : styles.btn}
                    disabled={page === 1}
                    onClick={() => go(page - 1)}
                >
                    ‹ Previous
                </button>

                {pageNumbers(page, totalPages).map((p, i) =>
                    p === "…" ? (
                        <span key={`gap-${i}`} style={styles.gap}>…</span>
                    ) : (
                        <button
                            key={p}
                            type="button"
                            aria-current={p === page ? "page" : undefined}
                            style={p === page ? { ...styles.btn, ...styles.btnActive } : styles.btn}
                            onClick={() => go(p)}
                        >
                            {p}
                        </button>
                    )
                )}

                <button
                    type="button"
                    style={page === totalPages ? { ...styles.btn, ...styles.btnDisabled } : styles.btn}
                    disabled={page === totalPages}
                    onClick={() => go(page + 1)}
                >
                    Next ›
                </button>
            </div>
        </nav>
    );
}

const styles = {
    wrap: {
        marginTop: "26px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "10px",
    },
    info: { margin: 0, color: "#6B7280", fontSize: "13px" },
    row: {
        display: "flex",
        gap: "6px",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
    },
    btn: {
        background: "#fff",
        border: "1px solid #E2E8F0",
        color: "#1F2937",
        padding: "8px 14px",
        borderRadius: "8px",
        fontSize: "13.5px",
        fontWeight: 600,
        cursor: "pointer",
        minWidth: "38px",
    },
    btnActive: {
        background: "#0B5FA5",
        borderColor: "#0B5FA5",
        color: "#fff",
    },
    btnDisabled: {
        color: "#9CA3AF",
        cursor: "not-allowed",
        background: "#F7F9FC",
    },
    gap: { color: "#9CA3AF", padding: "0 4px" },
};

export default Pagination;