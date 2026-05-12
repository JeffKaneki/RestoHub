// ============ LOGIN FUNCTIONS ============
// Handle login form submission
function handleLogin(event) {
  event.preventDefault(); // Prevent form from refreshing the page

  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;

  // Try API login first, fall back to localStorage
  loginAPI(username, password);
}

// Async login function - tries API first, then localStorage
async function loginAPI(username, password) {
  const errorEl = document.getElementById('loginError');
  errorEl.textContent = 'Logging in...';
  
  try {
    // Try API first
    const response = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    
    if (data.success) {
      // API login successful
      console.log('API login response:', data.user);
      sessionStorage.setItem('currentSession', JSON.stringify(data.user));
      currentUser = data.user;
      
      // Clear form and redirect
      document.getElementById('loginUsername').value = '';
      document.getElementById('loginPassword').value = '';
      errorEl.textContent = '';
      window.location.href = 'index.html';
      return;
    }
    // API returned error - fall through to localStorage
    console.warn('API login failed:', data.message);
  } catch (e) {
    console.warn('API connection failed, trying localStorage:', e.message);
  }
  
  // Fallback to localStorage login
  initUsers(); // Make sure users are initialized
  const users = getUsers();
  const user = users.find(u => u.username === username && u.password === password);

  if (user) {
    const session = {
      user_id: user.user_id || 1,  // Fallback to user_id 1 for admin if not defined
      username: user.username,
      role: user.role,
      loginTime: new Date().toLocaleString()
    };
    sessionStorage.setItem('currentSession', JSON.stringify(session));
    currentUser = session;

    // Clear form and redirect to main app
    document.getElementById('loginUsername').value = '';
    document.getElementById('loginPassword').value = '';
    document.getElementById('loginError').textContent = '';
    window.location.href = 'index.html';
  } else {
    document.getElementById('loginError').textContent = 'Invalid username or password';
  }
}

// Legacy sync login (kept for backward compatibility)
function login(username, password) {
  loginAPI(username, password);
}

// ============ STARTUP ============
initUsers();
if (checkUserLoggedIn()) {
  window.location.href = 'index.html';
}
// ============ END STARTUP ============