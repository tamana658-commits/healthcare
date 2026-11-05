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