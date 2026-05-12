// ============ RESTOHUB CONFIGURATION FOR INFINITYFREE + EXTERNAL BACKEND ============
// Update BACKEND_URL with your actual backend URL (Railway, Render, etc.)

const CONFIG = {
  // 🔧 CHANGE THIS: Your backend API URL
  BACKEND_URL: 'https://your-backend-app.up.railway.app', // Replace with your Railway/Render URL

  // Automatically set based on environment
  API_BASE: (() => {
    // In production on InfinityFree: use external backend
    const isInfinityFree = window.location.hostname.includes('infinityfree') ||
                          window.location.hostname.includes('epizy.com');

    if (isInfinityFree) {
      return CONFIG.BACKEND_URL + '/api';
    } else {
      // Development fallback
      return 'http://localhost:5000/api';
    }
  })()
};

// Export for use
const API_BASE = CONFIG.API_BASE;

console.log('[RestoHub Config] Backend URL:', CONFIG.BACKEND_URL);
console.log('[RestoHub Config] API Base URL:', API_BASE);
console.log('[RestoHub Config] Environment:', window.location.hostname);
