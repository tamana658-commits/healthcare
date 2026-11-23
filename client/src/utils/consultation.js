// src/utils/consultation.js
// Small helpers so every page describes a visit the same way.

export function isOnline(appointment) {
    return appointment && appointment.consultation_mode === "online";
}

export function modeLabel(appointment) {
    return isOnline(appointment) ? "Online" : "In-clinic";
}

// Colours for the small badge next to an appointment.
export function modeBadgeStyle(appointment) {
    return isOnline(appointment)
        ? { background: "#EDE9FE", color: "#5B21B6" }
        : { background: "#F3F4F6", color: "#374151" };
}

// Opens the video room for an online appointment in a new tab. The tab is
// opened immediately (inside the click) so popup blockers allow it, then
// pointed at the room once the server confirms the person may join.
export async function joinVideoCall(appointmentId, apiBase) {
    const tab = window.open("", "_blank");
    try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${apiBase}/appointments/${appointmentId}/video`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) {
            if (tab) tab.close();
            alert(data.message || "Could not start the video call.");
            return;
        }
        if (tab) tab.location.href = data.url;
        else window.location.href = data.url;
    } catch (err) {
        if (tab) tab.close();
        alert("Could not connect to server.");
    }
}