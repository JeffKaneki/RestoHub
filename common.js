// ============ COMMON AUTHENTICATION FUNCTIONS ============
let currentUser = null;

// Initialize users database on first load
function initUsers() {
  let users = localStorage.getItem('restoUsers');
  if (!users) {
    const defaultUsers = [
      { username: 'admin', password: 'Admin123', role: 'admin', createdBy: null, staffId: null }
    ];
    localStorage.setItem('restoUsers', JSON.stringify(defaultUsers));
  } else {
    // Migrate existing users to new structure if needed
    const existingUsers = JSON.parse(users);
    let needsUpdate = false;
    existingUsers.forEach(user => {
      if (user.createdBy === undefined) {
        user.createdBy = null;
        user.staffId = null;
        needsUpdate = true;
      }
      // Update old password
      if (user.username === 'admin' && user.password === 'Admin') {
        user.password = 'Admin123';
        needsUpdate = true;
      }
    });
    if (needsUpdate) {
      localStorage.setItem('restoUsers', JSON.stringify(existingUsers));
    }
  }
}

function getUsers() {
  return JSON.parse(localStorage.getItem('restoUsers')) || [];
}

function saveUsers(users) {
  localStorage.setItem('restoUsers', JSON.stringify(users));
}

// Get staff accounts created by current admin
function getMyStaff() {
  if (!currentUser || currentUser.role !== 'admin') return [];
  const users = getUsers();
  return users.filter(u => u.role === 'staff' && u.createdBy === currentUser.username);
}

// Get all users in the same creator chain (admin + their staff)
function getMyCreatorChain() {
  if (!currentUser) return [];
  
  const users = getUsers();
  let creatorUsername;
  
  if (currentUser.role === 'admin') {
    creatorUsername = currentUser.username;
  } else if (currentUser.role === 'staff') {
    // Find the staff user record to get their creator
    const staffUser = users.find(u => u.username === currentUser.username && u.role === 'staff');
    creatorUsername = staffUser ? staffUser.createdBy : null;
  }
  
  if (!creatorUsername) return [currentUser];
  
  // Return the admin and all their staff
  return users.filter(u => 
    (u.role === 'admin' && u.username === creatorUsername) || 
    (u.role === 'staff' && u.createdBy === creatorUsername)
  );
}

// Check if user is logged in
function checkUserLoggedIn() {
  const session = sessionStorage.getItem('currentSession');
  if (session) {
    currentUser = JSON.parse(session);
    return true;
  }
  return false;
}

// Enforce authentication - redirect if not logged in
function enforceAuthenticationOrRedirect() {
  if (!checkUserLoggedIn()) {
    window.location.href = 'loginUI.html';
    return false;
  }
  return true;
}
// ============ END COMMON ============