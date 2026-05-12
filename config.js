// ============ RESTOHUB API CONFIGURATION ============
// Automatically detects API base URL based on deployment environment

const API_CONFIG = {
  // Automatically set based on environment
  API_BASE: (() => {
    // In development: http://localhost:5000
    // In production on Railway: https://your-app.up.railway.app
    const isDevelopment = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    
    if (isDevelopment) {
      return 'http://localhost:5000/api';
    } else {
      // Production: use same origin (Railway serves both frontend and backend)
      return `${window.location.origin}/api`;
    }
  })()
};

// Export for use
const API_BASE = API_CONFIG.API_BASE;

console.log('[RestoHub Config] API Base URL:', API_BASE);
console.log('[RestoHub Config] Environment:', window.location.hostname);
