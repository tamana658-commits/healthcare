// src/components/Video/ConsultChat.js
//
// Compact chat for the video consultation page. It uses the SAME messages
// API and socket as the full Messages page, so everything written here also
// shows up in Messages (and the other way round).
import { useState, useEffect, useRef, useCallback } from "react";
import { API_BASE } from "../../config";
import { getSocket } from "../../socket";

const QUICK_REPLIES = ["Can you hear me?", "Give me a minute", "Please check your camera"];

const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token")}`,
});

const timeOf = (iso) =>
    new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

function dayLabel(iso) {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function ConsultChat({ otherUserId, otherName, myUserId, visible, onUnread }) {
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);

    const bottomRef = useRef(null);
    const visibleRef = useRef(visible);
    visibleRef.current = visible;

    // Loading the thread also marks the other person's messages as read (server side).
    const load = useCallback(
        async (silent) => {
            try {
                const res = await fetch(`${API_BASE}/messages/${otherUserId}`, { headers: authHeaders() });
                const data = await res.json();
                if (res.ok) {
                    setMessages(data.messages || []);
                    setError("");
                } else if (!silent) {
                    setError(data.message || "Could not load the chat.");
                }
            } catch (e) {
                if (!silent) setError("Could not connect to the server.");
            } finally {
                setLoading(false);
            }
        },
        [otherUserId]
    );

    useEffect(() => {
        load(false);
    }, [load]);

    // Opening the tab refreshes the thread, which marks it read.
    useEffect(() => {
        if (visible) load(true);
    }, [visible, load]);

    // Live messages from the other person.
    useEffect(() => {
        const socket = getSocket();
        if (!socket) return undefined;
        const onNew = (msg) => {
            if (String(msg.sender_id) !== String(otherUserId)) return;
            setMessages((prev) => (prev.some((m) => m.message_id === msg.message_id) ? prev : [...prev, msg]));
            if (visibleRef.current) load(true);
            else if (onUnread) onUnread();
        };
        const onConnect = () => load(true);
        socket.on("new_message", onNew);
        socket.on("connect", onConnect);
        return () => {
            socket.off("new_message", onNew);
            socket.off("connect", onConnect);
        };
    }, [otherUserId, load, onUnread]);

    useEffect(() => {
        if (visible && bottomRef.current) bottomRef.current.scrollIntoView({ block: "end" });
    }, [messages, visible]);

    const send = async (content) => {
        const body = (content ?? text).trim();
        if (!body || sending) return;
        setSending(true);
        setError("");
        try {
            const res = await fetch(`${API_BASE}/messages`, {
                method: "POST",
                headers: authHeaders(),
                body: JSON.stringify({ to_user_id: otherUserId, content: body }),
            });
            const data = await res.json();
            if (res.ok) {
                setMessages((prev) =>
                    prev.some((m) => m.message_id === data.message.message_id) ? prev : [...prev, data.message]
                );
                if (content === undefined) setText("");
            } else {
                setError(data.message || "Could not send your message.");
            }
        } catch (e) {
            setError("Could not connect to the server.");
        } finally {
            setSending(false);
        }
    };

    const onKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            send();
        }
    };

    let lastDay = "";

    return (
        <div style={C.wrap}>
            <div style={C.list} role="log" aria-live="polite" aria-label={`Chat with ${otherName}`}>
                {loading && <p style={C.hint}>Loading chat...</p>}

                {!loading && messages.length === 0 && (
                    <div style={C.empty}>
                        <div style={C.emptyIcon} aria-hidden="true">
                            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
                            </svg>
                        </div>
                        <p style={C.emptyTitle}>No messages yet</p>
                        <p style={C.hint}>Say hello to {otherName}. Messages here also appear in your Messages page.</p>
                    </div>
                )}

                {messages.map((m) => {
                    const mine = String(m.sender_id) === String(myUserId);
                    const label = dayLabel(m.created_at);
                    const showDay = label !== lastDay;
                    lastDay = label;
                    return (
                        <div key={m.message_id}>
                            {showDay && <div style={C.day}><span style={C.dayText}>{label}</span></div>}
                            <div style={{ ...C.row, justifyContent: mine ? "flex-end" : "flex-start" }}>
                                <div style={{ ...C.bubble, ...(mine ? C.mine : C.theirs) }}>
                                    <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{m.content}</div>
                                    <div style={{ ...C.time, color: mine ? "rgba(255,255,255,0.75)" : "#94A3B8" }}>{timeOf(m.created_at)}</div>
                                </div>
                            </div>
                        </div>
                    );
                })}
                <div ref={bottomRef} />
            </div>

            <div style={C.composer}>
                <div style={C.chips}>
                    {QUICK_REPLIES.map((q) => (
                        <button key={q} type="button" style={C.chip} onClick={() => send(q)} disabled={sending}>
                            {q}
                        </button>
                    ))}
                </div>
                {error && <p style={C.error}>{error}</p>}
                <div style={C.inputRow}>
                    <textarea
                        style={C.input}
                        rows={1}
                        value={text}
                        maxLength={2000}
                        placeholder={`Message ${otherName}`}
                        aria-label="Type a message"
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={onKeyDown}
                    />
                    <button
                        type="button"
                        style={{ ...C.sendBtn, ...(text.trim() ? {} : C.sendBtnOff) }}
                        onClick={() => send()}
                        disabled={!text.trim() || sending}
                        aria-label="Send message"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    );
}

const C = {
    wrap: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0 },
    list: { flex: 1, minHeight: 0, overflowY: "auto", padding: "14px 16px 6px", background: "#F8FAFD" },
    hint: { margin: 0, color: "#94A3B8", fontSize: 13, lineHeight: 1.5, textAlign: "center" },
    empty: { display: "flex", flexDirection: "column", alignItems: "center", padding: "36px 20px 10px" },
    emptyIcon: { width: 54, height: 54, borderRadius: "50%", background: "#E0EDFA", color: "#0B5FA5", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 },
    emptyTitle: { margin: "0 0 4px", fontWeight: 700, color: "#1E293B", fontSize: 15 },
    day: { textAlign: "center", margin: "10px 0 8px" },
    dayText: { background: "#E8EEF6", color: "#64748B", fontSize: 11.5, fontWeight: 600, padding: "3px 11px", borderRadius: 10 },
    row: { display: "flex", marginBottom: 8 },
    bubble: { maxWidth: "82%", padding: "9px 13px 6px", borderRadius: 16, fontSize: 14, lineHeight: 1.45 },
    mine: { background: "#0B5FA5", color: "#fff", borderBottomRightRadius: 5 },
    theirs: { background: "#fff", color: "#1E293B", border: "1px solid #E6ECF5", borderBottomLeftRadius: 5 },
    time: { fontSize: 10.5, marginTop: 3, textAlign: "right" },
    composer: { padding: "10px 14px 14px", borderTop: "1px solid #E6ECF5", background: "#fff" },
    chips: { display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 },
    chip: { background: "#EEF4FB", color: "#0B5FA5", border: "1px solid #D6E6F6", borderRadius: 14, padding: "5px 11px", fontSize: 12, fontWeight: 600, cursor: "pointer" },
    error: { margin: "0 0 8px", fontSize: 12.5, color: "#B91C1C" },
    inputRow: { display: "flex", alignItems: "flex-end", gap: 8 },
    input: { flex: 1, resize: "none", border: "1.5px solid #D9E2EE", borderRadius: 14, padding: "10px 14px", fontSize: 14, fontFamily: "inherit", outline: "none", maxHeight: 110, background: "#F8FAFD", boxSizing: "border-box" },
    sendBtn: { width: 42, height: 42, flexShrink: 0, borderRadius: "50%", border: "none", background: "#0B5FA5", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" },
    sendBtnOff: { background: "#CBD5E1", cursor: "not-allowed" },
};

export default ConsultChat;