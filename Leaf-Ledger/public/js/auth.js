// public/js/auth.js

(async function checkAuthentication() {
    try {
        const response = await fetch('/session-check');
        if (!response.ok) {
            // If the server returns an error (e.g., 500), redirect to login
            throw new Error('Session check failed');
        }
        
        const data = await response.json();

        if (data.loggedIn) {
            document.body.classList.remove('is-loading');
        } else {
            const currentPath = window.location.pathname + window.location.search;
            window.location.href = `/login.html?redirect=${encodeURIComponent(currentPath)}`;
        }
    } catch (error) {
        console.error('Authentication check failed:', error);
        window.location.href = '/login.html';
    }
})();

async function checkSessionAndRedirect() {
    try {
        const response = await fetch('/session-check');
        if (!response.ok) { // Network error or server issue
            console.error('Session check failed with status:', response.status);
            window.location.href = '/login.html?message=Error validating session. Please log in.&messageType=error';
            return;
        }
        const data = await response.json();
        if (!data.loggedIn) {
            const currentPath = window.location.pathname + window.location.search;
            let message = 'Your session has expired or you are not logged in. Please log in again.';
            if (window.location.pathname === '/' && !currentPath.includes('message=')) {
                 message = 'Please log in to access the application.';
            }
            window.location.href = `/login.html?redirect=${encodeURIComponent(currentPath)}&message=${encodeURIComponent(message)}&messageType=error`;
        }
    } catch (error) {
        console.error('Error during session check:', error);
        // Redirect to login on any unexpected error during session check, as we can't verify auth state
        window.location.href = '/login.html?message=Could not verify session. Please log in.&messageType=error';
    }
}

const originalFetch = window.fetch;
window.fetch = async function (...args) {
    let requestUrl = '';
    if (typeof args[0] === 'string') {
        requestUrl = args[0];
    } else if (args[0] instanceof Request) {
        requestUrl = args[0].url;
    }

    const response = await originalFetch(...args);

    if (response.status === 401 && requestUrl.startsWith('/api/')) {
        console.warn('API request returned 401 Unauthorized. Redirecting to login.');
        const currentPath = window.location.pathname + window.location.search;
        window.location.href = `/login.html?redirect=${encodeURIComponent(currentPath)}&message=Your session has timed out. Please log in again.&messageType=error`;
        return new Promise(() => {});
    }
    return response;
};

if (window.location.pathname !== '/login.html') {
    checkSessionAndRedirect();

}

document.addEventListener('DOMContentLoaded', () => {
    const logoutButton = document.getElementById('logoutButton');
    if (logoutButton) {
        logoutButton.addEventListener('click', async (e) => {
            e.preventDefault();
            try {
                const response = await fetch('/logout', { method: 'POST' });
                if (response.ok) {
                    window.location.href = '/login.html?message=Logged out successfully&messageType=success';
                } else {
                    alert('Logout failed. Please try again.');
                }
            } catch (error) {
                console.error('Logout error:', error);
                alert('An error occurred during logout.');
            }
        });
    }
});