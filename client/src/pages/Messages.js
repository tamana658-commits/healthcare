// src/pages/Messages.js
//
// Chat screen for patients and doctors. Left: conversation list (with search,
// unread badges and a "New chat" picker). Right: the open conversation.
//
// Reliability notes:
//  - Handles getSocket() returning null (logged out) without crashing.
//  - Removes its socket listeners on unmount, so messages never duplicate.
//  - De-duplicates messages by message_id (HTTP reply + socket can overlap).
//  - Re-fetches the list and open chat after the socket reconnects, so
//    messages sent while offline are not missed.
//  - Ignores slow responses for a chat you have already switched away from.
//  - Keeps your typed text if sending fails.
import { useState, useEffect, useRef, useCallback } from "react";
import PatientLayout from "../components/PatientLayout";
import DoctorLayout from "../components/DoctorLayout";
import { API_BASE } from "../config";
import { getSocket } from "../socket";

const MAX_LENGTH = 2000;

function authHeaders(extra = {}) {
    const token = localStorage.getItem("token");
    return { ...extra, Authorization: `Bearer ${token}` };
}

function useIsMobile() {
    const [mobile, setMobile] = useState(window.innerWidth < 820);
    useEffect(() => {
        const onResize = () => setMobile(window.innerWidth < 820);
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);
    return mobile;
}

function initialOf(name) {
    const clean = String(name || "?").replace(/^Dr\.?\s+/i, "").trim();
    return (clean.charAt(0) || "?").toUpperCase();
}

function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function formatTime(value) {
    return new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

// Short stamp for the conversation list: time if today, otherwise a date.
function formatListStamp(value) {
    if (!value) return "";
    const d = new Date(value);
    return sameDay(d, new Date())
        ? formatTime(value)
        : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function formatDayLabel(value) {
    const d = new Date(value);
    const now = new Date();
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    if (sameDay(d, now)) return "Today";
    if (sameDay(d, yesterday)) return "Yesterday";
    return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}

function Messages() {
    const role = localStorage.getItem("role");
    const myId = Number(localStorage.getItem("user_id"));
    const Layout = role === "doctor" ? DoctorLayout : PatientLayout;
    const isMobile = useIsMobile();

    const [conversations, setConversations] = useState([]);
    const [listLoading, setListLoading] = useState(true);
    const [search, setSearch] = useState("");

    const [active, setActive] = useState(null); // { id, name, sub }
    const [messages, setMessages] = useState([]);
    const [threadLoading, setThreadLoading] = useState(false);

    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    const [showNew, setShowNew] = useState(false);
    const [contacts, setContacts] = useState([]);
    const [contactsLoading, setContactsLoading] = useState(false);

    const activeIdRef = useRef(null);
    const bottomRef = useRef(null);
    const inputRef = useRef(null);

    // Patients see "Dr. Name"; doctors see the patient's plain name.
    const displayName = useCallback(
        (name) => {
            const n = String(name || "Unknown");
            if (role === "patient" && !/^dr\.?\s/i.test(n)) return `Dr. ${n}`;
            return n;
        },
        [role]
    );

    const fetchConversations = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE}/messages/conversations`, { headers: authHeaders() });
            const data = await res.json();
            if (res.ok) setConversations(data.conversations || []);
        } catch (err) {
            // The list is refreshed again on the next event; stay quiet here.
        } finally {
            setListLoading(false);
        }
    }, []);

    // Loading a thread also marks the other side's messages as read (server side).
    const loadThread = useCallback(async (otherId, silent = false) => {
        if (!silent) setThreadLoading(true);
        try {
            const res = await fetch(`${API_BASE}/messages/${otherId}`, { headers: authHeaders() });
            const data = await res.json();
            if (activeIdRef.current !== otherId) return; // user already switched chats
            if (res.ok) {
                setMessages(data.messages || []);
                setError("");
            } else {
                setError(data.message || "Could not load this conversation.");
            }
        } catch (err) {
            if (activeIdRef.current === otherId) setError("Could not connect to the server.");
        } finally {
            if (!silent && activeIdRef.current === otherId) setThreadLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchConversations();
    }, [fetchConversations]);

    // Live updates
    useEffect(() => {
        const socket = getSocket();
        if (!socket) return undefined;

        const onNewMessage = (msg) => {
            const fromId = Number(msg.sender_id);
            if (activeIdRef.current === fromId) {
                setMessages((prev) => (prev.some((m) => m.message_id === msg.message_id) ? prev : [...prev, msg]));
                loadThread(fromId, true); // marks it read
            }
            fetchConversations();
        };

        const onConnect = () => {
            fetchConversations();
            if (activeIdRef.current) loadThread(activeIdRef.current, true);
        };

        socket.on("new_message", onNewMessage);
        socket.on("connect", onConnect);
        return () => {
            socket.off("new_message", onNewMessage);
            socket.off("connect", onConnect);
        };
    }, [fetchConversations, loadThread]);

    // Keep the newest message in view
    useEffect(() => {
        if (bottomRef.current) bottomRef.current.scrollIntoView({ block: "end" });
    }, [messages, active]);

    const openChat = async (chat) => {
        activeIdRef.current = chat.id;
        setActive(chat);
        setMessages([]);
        setText("");
        setError("");
        setShowNew(false);
        await loadThread(chat.id);
        fetchConversations(); // refresh unread badges after the thread is marked read
        if (inputRef.current) inputRef.current.focus();
    };

    const closeChat = () => {
        activeIdRef.current = null;
        setActive(null);
        setMessages([]);
        setError("");
    };

    const toggleNewChat = async () => {
        const next = !showNew;
        setShowNew(next);
        if (!next || contacts.length > 0) return;

        setContactsLoading(true);
        try {
            const url = role === "doctor" ? "/appointments/my-patients" : "/appointments/my-doctors";
            const res = await fetch(`${API_BASE}${url}`, { headers: authHeaders() });
            const data = await res.json();
            if (res.ok) {
                const list =
                    role === "doctor"
                        ? (data.patients || []).map((p) => ({ id: p.patient_id, name: p.patient_name, sub: "Patient" }))
                        : (data.doctors || []).map((d) => ({
                              id: d.doctor_id,
                              name: displayName(d.doctor_name),
                              sub: d.doctor_specialty || "Doctor",
                          }));
                setContacts(list);
            }
        } catch (err) {
            // Shows the empty state below
        } finally {
            setContactsLoading(false);
        }
    };

    const handleSend = async () => {
        const content = text.trim();
        if (!content || sending || !active) return;

        setSending(true);
        setError("");
        try {
            const res = await fetch(`${API_BASE}/messages`, {
                method: "POST",
                headers: authHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify({ to_user_id: active.id, content }),
            });
            const data = await res.json();
            if (res.ok) {
                setMessages((prev) =>
                    prev.some((m) => m.message_id === data.message.message_id) ? prev : [...prev, data.message]
                );
                setText("");
                fetchConversations();
            } else {
                setError(data.message || "Could not send your message.");
            }
        } catch (err) {
            setError("Could not connect to the server. Your message is still in the box.");
        } finally {
            setSending(false);
            if (inputRef.current) inputRef.current.focus();
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const filtered = conversations.filter((c) =>
        displayName(c.other_user_name).toLowerCase().includes(search.trim().toLowerCase())
    );

    const showList = !isMobile || !active;
    const showChat = !isMobile || Boolean(active);

    // ---------- pieces of the screen ----------
    const sidebar = (
        <div style={styles.listPane}>
            <div style={styles.listHeader}>
                <h2 style={styles.title}>Messages</h2>
                <button style={showNew ? styles.newBtnActive : styles.newBtn} onClick={toggleNewChat}>
                    {showNew ? "Close" : "New chat"}
                </button>
            </div>

            {showNew ? (
                <div style={styles.scroll}>
                    <p style={styles.hint}>
                        {role === "doctor"
                            ? "Patients you have a confirmed or completed appointment with."
                            : "Doctors you have a confirmed or completed appointment with."}
                    </p>
                    {contactsLoading && <p style={styles.hint}>Loading...</p>}
                    {!contactsLoading && contacts.length === 0 && (
                        <p style={styles.hint}>
                            Nobody to message yet. Once an appointment is confirmed, you can start a chat here.
                        </p>
                    )}
                    {contacts.map((c) => (
                        <button key={c.id} style={styles.row} onClick={() => openChat(c)}>
                            <div style={styles.avatar}>{initialOf(c.name)}</div>
                            <div style={styles.rowBody}>
                                <span style={styles.rowName}>{c.name}</span>
                                <span style={styles.rowPreview}>{c.sub}</span>
                            </div>
                        </button>
                    ))}
                </div>
            ) : (
                <>
                    <input
                        type="text"
                        placeholder="Search conversations"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={styles.search}
                    />
                    <div style={styles.scroll}>
                        {listLoading && <p style={styles.hint}>Loading conversations...</p>}
                        {!listLoading && conversations.length === 0 && (
                            <div style={styles.emptyList}>
                                <p style={styles.emptyTitle}>No conversations yet</p>
                                <p style={styles.hint}>Choose "New chat" to message someone you have met.</p>
                            </div>
                        )}
                        {!listLoading && conversations.length > 0 && filtered.length === 0 && (
                            <p style={styles.hint}>No conversation matches "{search}".</p>
                        )}
                        {filtered.map((c) => {
                            const isActive = active && active.id === c.other_user_id;
                            const unread = isActive ? 0 : Number(c.unread_count) || 0;
                            return (
                                <button
                                    key={c.other_user_id}
                                    style={isActive ? styles.rowActive : styles.row}
                                    onClick={() =>
                                        openChat({
                                            id: c.other_user_id,
                                            name: displayName(c.other_user_name),
                                            sub: c.other_user_specialty || (role === "doctor" ? "Patient" : "Doctor"),
                                        })
                                    }
                                >
                                    <div style={styles.avatar}>{initialOf(c.other_user_name)}</div>
                                    <div style={styles.rowBody}>
                                        <div style={styles.rowTop}>
                                            <span style={styles.rowName}>{displayName(c.other_user_name)}</span>
                                            <span style={styles.rowTime}>{formatListStamp(c.last_message_at)}</span>
                                        </div>
                                        <div style={styles.rowTop}>
                                            <span style={unread > 0 ? styles.rowPreviewBold : styles.rowPreview}>
                                                {c.last_message}
                                            </span>
                                            {unread > 0 && <span style={styles.badge}>{unread}</span>}
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );

    const chat = (
        <div style={styles.chatPane}>
            {!active ? (
                <div style={styles.placeholder}>
                    <div style={styles.placeholderIcon}>
                        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                        </svg>
                    </div>
                    <p style={styles.emptyTitle}>Pick a conversation</p>
                    <p style={styles.hint}>Your messages with {role === "doctor" ? "patients" : "doctors"} appear here.</p>
                </div>
            ) : (
                <>
                    <div style={styles.chatHeader}>
                        {isMobile && (
                            <button style={styles.backBtn} onClick={closeChat} aria-label="Back to conversations">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M15 18l-6-6 6-6" />
                                </svg>
                            </button>
                        )}
                        <div style={styles.avatar}>{initialOf(active.name)}</div>
                        <div>
                            <p style={styles.chatName}>{active.name}</p>
                            <p style={styles.chatSub}>{active.sub}</p>
                        </div>
                    </div>

                    <div style={styles.thread}>
                        {threadLoading && <p style={styles.hint}>Loading messages...</p>}
                        {!threadLoading && messages.length === 0 && !error && (
                            <p style={styles.hint}>No messages yet. Say hello to start the conversation.</p>
                        )}
                        {messages.map((m, i) => {
                            const mine = Number(m.sender_id) === myId;
                            const prev = messages[i - 1];
                            const newDay = !prev || !sameDay(new Date(prev.created_at), new Date(m.created_at));
                            return (
                                <div key={m.message_id}>
                                    {newDay && (
                                        <div style={styles.dayWrap}>
                                            <span style={styles.dayChip}>{formatDayLabel(m.created_at)}</span>
                                        </div>
                                    )}
                                    <div style={{ ...styles.bubbleRow, justifyContent: mine ? "flex-end" : "flex-start" }}>
                                        <div style={mine ? styles.bubbleMine : styles.bubbleTheirs}>
                                            <span style={styles.bubbleText}>{m.content}</span>
                                            <span style={mine ? styles.timeMine : styles.timeTheirs}>
                                                {formatTime(m.created_at)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                        <div ref={bottomRef} />
                    </div>

                    {error && <div style={styles.errorBar}>{error}</div>}

                    <div style={styles.composer}>
                        <textarea
                            ref={inputRef}
                            value={text}
                            onChange={(e) => setText(e.target.value.slice(0, MAX_LENGTH))}
                            onKeyDown={handleKeyDown}
                            placeholder="Write a message. Enter sends, Shift+Enter adds a new line."
                            rows={1}
                            style={styles.input}
                        />
                        <button
                            style={!text.trim() || sending ? styles.sendBtnDisabled : styles.sendBtn}
                            onClick={handleSend}
                            disabled={!text.trim() || sending}
                        >
                            {sending ? "Sending..." : "Send"}
                        </button>
                    </div>
                    {text.length > MAX_LENGTH - 200 && (
                        <p style={styles.counter}>
                            {text.length} / {MAX_LENGTH}
                        </p>
                    )}
                </>
            )}
        </div>
    );

    return (
        <Layout active="messages">
            <div style={styles.page}>
                <div style={styles.shell}>
                    {showList && sidebar}
                    {showChat && chat}
                </div>
            </div>
        </Layout>
    );
}

const styles = {
    page: { background: "#F7F9FC", padding: "28px 20px", minHeight: "700px", boxSizing: "border-box" },
    shell: {
        maxWidth: "1100px",
        margin: "0 auto",
        height: "calc(100vh - 260px)",
        minHeight: "520px",
        display: "flex",
        background: "#fff",
        borderRadius: "18px",
        overflow: "hidden",
        boxShadow: "0 4px 20px rgba(11, 95, 165, 0.08)",
    },

    // ----- left pane -----
    listPane: {
        width: "330px",
        flexShrink: 0,
        flex: "0 0 330px",
        maxWidth: "100%",
        borderRight: "1px solid #E2E8F0",
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
    },
    listHeader: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "20px 18px 12px",
    },
    title: { margin: 0, fontFamily: "'Poppins', sans-serif", fontSize: "20px", color: "#1F2937" },
    newBtn: {
        background: "#0B5FA5",
        color: "#fff",
        border: "none",
        borderRadius: "18px",
        padding: "7px 14px",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
    },
    newBtnActive: {
        background: "#fff",
        color: "#0B5FA5",
        border: "1px solid #0B5FA5",
        borderRadius: "18px",
        padding: "7px 14px",
        fontSize: "13px",
        fontWeight: 600,
        cursor: "pointer",
    },
    search: {
        margin: "0 18px 10px",
        padding: "10px 14px",
        border: "1px solid #E2E8F0",
        borderRadius: "10px",
        fontSize: "13.5px",
        background: "#F7F9FC",
        outline: "none",
    },
    scroll: { flex: 1, overflowY: "auto", padding: "0 10px 12px" },
    hint: { color: "#6B7280", fontSize: "13px", lineHeight: "1.6", padding: "6px 10px", margin: 0 },
    emptyList: { textAlign: "center", padding: "40px 12px" },
    emptyTitle: { margin: "0 0 4px", fontWeight: 700, color: "#1F2937", fontSize: "15px" },

    row: {
        width: "100%",
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "11px 10px",
        background: "none",
        border: "none",
        borderRadius: "12px",
        cursor: "pointer",
        textAlign: "left",
        fontFamily: "inherit",
    },
    rowActive: {
        width: "100%",
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "11px 10px",
        background: "#E8F3F5",
        border: "none",
        borderRadius: "12px",
        cursor: "pointer",
        textAlign: "left",
        fontFamily: "inherit",
    },
    avatar: {
        width: "42px",
        height: "42px",
        borderRadius: "50%",
        background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: "16px",
        flexShrink: 0,
    },
    rowBody: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "3px" },
    rowTop: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" },
    rowName: {
        fontWeight: 700,
        fontSize: "14.5px",
        color: "#1F2937",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
    },
    rowTime: { fontSize: "11.5px", color: "#9CA3AF", flexShrink: 0 },
    rowPreview: {
        fontSize: "13px",
        color: "#6B7280",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
    },
    rowPreviewBold: {
        fontSize: "13px",
        color: "#1F2937",
        fontWeight: 600,
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
    },
    badge: {
        background: "#DC2626",
        color: "#fff",
        fontSize: "11px",
        fontWeight: 700,
        borderRadius: "10px",
        padding: "1px 7px",
        minWidth: "18px",
        textAlign: "center",
        flexShrink: 0,
    },

    // ----- right pane -----
    chatPane: { flex: 1, display: "flex", flexDirection: "column", minWidth: 0, background: "#FBFCFE" },
    placeholder: {
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "20px",
    },
    placeholderIcon: {
        width: "64px",
        height: "64px",
        borderRadius: "50%",
        background: "#E8F3F5",
        color: "#0B5FA5",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: "14px",
    },
    chatHeader: {
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "14px 20px",
        background: "#fff",
        borderBottom: "1px solid #E2E8F0",
    },
    backBtn: {
        background: "none",
        border: "none",
        color: "#0B5FA5",
        cursor: "pointer",
        padding: "4px",
        display: "flex",
    },
    chatName: { margin: 0, fontWeight: 700, fontSize: "15.5px", color: "#1F2937" },
    chatSub: { margin: "2px 0 0", fontSize: "12.5px", color: "#4ca0ab", fontWeight: 600 },
    thread: { flex: 1, overflowY: "auto", padding: "18px 22px" },
    dayWrap: { textAlign: "center", margin: "14px 0 10px" },
    dayChip: {
        background: "#EEF2F6",
        color: "#6B7280",
        fontSize: "12px",
        fontWeight: 600,
        padding: "4px 12px",
        borderRadius: "12px",
    },
    bubbleRow: { display: "flex", marginBottom: "6px" },
    bubbleMine: {
        maxWidth: "70%",
        background: "linear-gradient(135deg, #0B5FA5 0%, #4ca0ab 100%)",
        color: "#fff",
        padding: "9px 13px 6px",
        borderRadius: "16px 16px 4px 16px",
        display: "flex",
        flexDirection: "column",
        gap: "3px",
    },
    bubbleTheirs: {
        maxWidth: "70%",
        background: "#fff",
        color: "#1F2937",
        border: "1px solid #E2E8F0",
        padding: "9px 13px 6px",
        borderRadius: "16px 16px 16px 4px",
        display: "flex",
        flexDirection: "column",
        gap: "3px",
    },
    bubbleText: { fontSize: "14.5px", lineHeight: "1.5", whiteSpace: "pre-wrap", wordBreak: "break-word" },
    timeMine: { fontSize: "10.5px", color: "rgba(255,255,255,0.8)", alignSelf: "flex-end" },
    timeTheirs: { fontSize: "10.5px", color: "#9CA3AF", alignSelf: "flex-end" },
    errorBar: {
        background: "#FDECEC",
        color: "#B3261E",
        fontSize: "13px",
        padding: "9px 20px",
    },
    composer: {
        display: "flex",
        alignItems: "flex-end",
        gap: "10px",
        padding: "12px 16px",
        background: "#fff",
        borderTop: "1px solid #E2E8F0",
    },
    input: {
        flex: 1,
        resize: "none",
        maxHeight: "110px",
        padding: "11px 14px",
        border: "1px solid #E2E8F0",
        borderRadius: "14px",
        fontSize: "14px",
        fontFamily: "inherit",
        lineHeight: "1.5",
        outline: "none",
        background: "#F7F9FC",
    },
    sendBtn: {
        background: "#0B5FA5",
        color: "#fff",
        border: "none",
        borderRadius: "14px",
        padding: "11px 22px",
        fontWeight: 700,
        fontSize: "14px",
        cursor: "pointer",
    },
    sendBtnDisabled: {
        background: "#B6C7D8",
        color: "#fff",
        border: "none",
        borderRadius: "14px",
        padding: "11px 22px",
        fontWeight: 700,
        fontSize: "14px",
        cursor: "not-allowed",
    },
    counter: { margin: 0, padding: "0 20px 8px", textAlign: "right", fontSize: "11.5px", color: "#9CA3AF", background: "#fff" },
};

export default Messages;