// API configuration for local and cloud environments

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD
    ? "https://royal-jewels-93no.onrender.com"
    : "http://localhost:8080");