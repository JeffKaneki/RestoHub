// ============ REGISTRATION FUNCTIONS ============

// Handle registration form submission
async function handleRegister(event) {
  event.preventDefault();
  
  const username = document.getElementById('registerUsername').value.trim();
  const password = document.getElementById('registerPassword').value;
  const confirmPassword = document.getElementById('registerConfirmPassword').value;
  const errorEl = document.getElementById('registerError');
  
  // Validation
  if (!username || !password || !confirmPassword) {
    errorEl.textContent = 'All fields are required';
    return;
  }
  
  if (password !== confirmPassword) {
    errorEl.textContent = 'Passwords do not match';
    return;
  }
  
  if (password.length < 6) {
    errorEl.textContent = 'Password must be at least 6 characters';
    return;
  }
  
  try {
    // Call registration API
    const response = await fetch('http://localhost:5000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    
    if (data.success) {
      alert('Admin account created successfully! Please log in.');
      window.location.href = 'loginUI.html';
    } else {
      errorEl.textContent = data.message || 'Registration failed';
    }
  } catch (error) {
    errorEl.textContent = 'Error: ' + error.message;
  }
}

// Toggle between login and register forms
function toggleRegisterForm() {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  
  if (loginForm.style.display === 'none') {
    loginForm.style.display = 'block';
    registerForm.style.display = 'none';
  } else {
    loginForm.style.display = 'none';
    registerForm.style.display = 'block';
  }
}
