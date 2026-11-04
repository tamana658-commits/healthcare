// src/config.js
//
// Single source of truth for the backend's base URL. Every file that used
// to hardcode "http://localhost:5001" should import API_BASE from here
// instead. That means the day you deploy this anywhere other than your
// own machine, you change ONE line instead of ~20 files.
//
// REACT_APP_API_BASE_URL can be set in a .env file at the project root:
//   REACT_APP_API_BASE_URL=http://localhost:5001/api
// If it's not set, this falls back to the same localhost URL you were
// already using, so nothing breaks if you don't add a .env file yet.

export const API_BASE = process.env.REACT_APP_API_BASE_URL || "http://localhost:5001/api";