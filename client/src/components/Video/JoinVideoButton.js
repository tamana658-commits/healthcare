// src/components/Video/JoinVideoButton.js
//
// "Join video call" button for online appointments. It links to the in-app
// consultation page (/video/:id), which handles the camera check and the call.
// It is a solid button while the room is open (1 min before the start until
// 3 h after) and an outlined one before that.
import { Link } from "react-router-dom";

const OPENS_BEFORE_MIN = 1; // keep in step with VIDEO_OPENS_MINUTES_BEFORE on the server
const CLOSES_AFTER_MIN = 180;

function VideoIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2" y="6" width="13" height="12" rx="3" />
            <path d="m15 10 6-3v10l-6-3" />
        </svg>
    );
}

function JoinVideoButton({ appointment }) {
    const start = new Date(appointment.scheduled_at).getTime();
    const now = Date.now();
    const isOpen = now >= start - OPENS_BEFORE_MIN * 60000 && now <= start + CLOSES_AFTER_MIN * 60000;

    const style = {
        display: "inline-flex",
        alignItems: "center",
        gap: "7px",
        padding: "8px 16px",
        borderRadius: "8px",
        fontSize: "13.5px",
        fontWeight: 600,
        whiteSpace: "nowrap",
        textDecoration: "none",
        border: "1px solid #0B5FA5",
        background: isOpen ? "#0B5FA5" : "#fff",
        color: isOpen ? "#fff" : "#0B5FA5",
    };

    return (
        <Link to={`/video/${appointment.appointment_id}`} style={style}>
            <VideoIcon />
            {isOpen ? "Join video call" : "Video call"}
        </Link>
    );
}

export default JoinVideoButton;