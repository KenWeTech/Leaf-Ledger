document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');
    const messageArea = document.getElementById('login-message-area');

    const params = new URLSearchParams(window.location.search);
    const message = params.get('message');
    const messageType = params.get('messageType') || 'error';
    if (message && messageArea) {
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert ${messageType === 'error' ? 'alert-error' : 'alert-success'}`;
        alertDiv.textContent = decodeURIComponent(message);
        messageArea.appendChild(alertDiv);
        window.history.replaceState({}, document.title, "/login.html");
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            messageArea.innerHTML = '';

            const username = loginForm.username.value;
            const password = loginForm.password.value;

            try {
                const response = await fetch('/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ username, password }),
                });

                const result = await response.json();

                if (response.ok) {
                    const redirectUrl = params.get('redirect') || '/';
                    window.location.href = redirectUrl;
                } else {
                    const alertDiv = document.createElement('div');
                    alertDiv.className = 'alert alert-error';
                    alertDiv.textContent = result.error || 'Login failed. Please try again.';
                    messageArea.appendChild(alertDiv);
                }
            } catch (error) {
                console.error('Login request error:', error);
                const alertDiv = document.createElement('div');
                alertDiv.className = 'alert alert-error';
                alertDiv.textContent = 'An error occurred during login. Please try again later.';
                messageArea.appendChild(alertDiv);
            }
        });
    }
});