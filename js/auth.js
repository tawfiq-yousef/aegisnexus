document.addEventListener('DOMContentLoaded', function() {
    // Common elements
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    // Initialize particles effect
    initParticles();
    
    // Setup password validation for all password inputs
    document.querySelectorAll('input[type="password"]').forEach(input => {
        input.addEventListener('input', function() {
            validatePassword(this);
        });
    });
    
    // Setup form validation
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
    
    // Password validation function
    function validatePassword(input) {
        const password = input.value;
        const rules = {
            uppercase: /[A-Z]/.test(password),
            number: /[0-9]/.test(password),
            special: /[!@#$%^&*]/.test(password),
            length: password.length >= 8
        };
        
        // Count how many rules are satisfied
        const satisfiedRules = Object.values(rules).filter(rule => rule).length;
        
        // Find the closest password rules container
        const container = input.closest('.input-group');
        if (container) {
            container.querySelectorAll('.rule-uppercase').forEach(el => 
                el.classList.toggle('valid', rules.uppercase));
            container.querySelectorAll('.rule-number').forEach(el => 
                el.classList.toggle('valid', rules.number));
            container.querySelectorAll('.rule-special').forEach(el => 
                el.classList.toggle('valid', rules.special));
            container.querySelectorAll('.rule-length').forEach(el => 
                el.classList.toggle('valid', rules.length));
        }
        
        // Update security level with 4 distinct levels
        const securityLevel = input.parentElement.querySelector('.security-level');
        if (securityLevel) {
            if (password.length === 0) {
                securityLevel.style.background = 'var(--dark-3)'; // Empty - gray
            } else {
                // Set color based on number of satisfied rules (4 levels)
                switch(satisfiedRules) {
                    case 0:
                        securityLevel.style.background = 'var(--danger)'; // Red - 0 rules
                        break;
                    case 1:
                        securityLevel.style.background = '#ff6b6b'; // Light red - 1 rule
                        break;
                    case 2:
                        securityLevel.style.background = '#ffa500'; // Orange - 2 rules
                        break;
                    case 3:
                        securityLevel.style.background = '#9acd32'; // Yellow-green - 3 rules
                        break;
                    case 4:
                        securityLevel.style.background = 'var(--success)'; // Green - all rules
                        break;
                }
            }
        }
    }
    
    // Form handlers
    async function handleLogin(e) {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        
        try {
        const response = await fetch('http://127.0.0.1:8000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })  
    });
    const data = await response.json();

    if (data.access_token) {
        localStorage.setItem('token', data.access_token);
        window.location.href = 'chatbot.html';
    } else {
        alert(data.detail || 'Login failed');
    }
} catch (err) {
    console.error(err);
    alert('Login error');
}

    }
    
    async function handleRegister(e) {
        e.preventDefault();
        const username = document.getElementById('register-username').value;
        const email = document.getElementById('register-email').value;
        const password = document.getElementById('register-password').value;
        
        // Validate password rules
        const rules = {
            uppercase: /[A-Z]/.test(password),
            number: /[0-9]/.test(password),
            special: /[!@#$%^&*]/.test(password),
            length: password.length >= 8
        };
        
        if (!username || !email || !password) {
            alert('Please fill in all fields');
            return;
        }
        
        if (!Object.values(rules).every(rule => rule)) {
            alert('Password does not meet all requirements');
            return;
        }
        
        try {
    const response = await fetch('http://127.0.0.1:8000/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
    });
    const data = await response.json();
    if (data.access_token) {
        localStorage.setItem('token', data.access_token);
        window.location.href = 'chatbot.html';
    } else {
        alert(data.detail || 'Registration failed');
    }
} catch (err) {
    console.error(err);
    alert('Registration failed');
}
    }
    
    // Particles effect
    function initParticles() {
        const particles = document.querySelector('.particles');
        if (!particles) return;
        
        // Create animated particles
        for (let i = 0; i < 20; i++) {
            const particle = document.createElement('div');
            particle.style.position = 'absolute';
            particle.style.width = `${Math.random() * 5 + 1}px`;
            particle.style.height = particle.style.width;
            particle.style.backgroundColor = `rgba(110, 72, 170, ${Math.random() * 0.3 + 0.1})`;
            particle.style.borderRadius = '50%';
            particle.style.top = `${Math.random() * 100}%`;
            particle.style.left = `${Math.random() * 100}%`;
            
            // Animation
            const duration = Math.random() * 20 + 10;
            const delay = Math.random() * -20;
            particle.style.animation = `float ${duration}s linear ${delay}s infinite`;
            
            particles.appendChild(particle);
        }
        
        // Add animation keyframes
        const style = document.createElement('style');
        style.textContent = `
            @keyframes float {
                0% {
                    transform: translate(0, 0);
                    opacity: 0;
                }
                10% {
                    opacity: 1;
                }
                90% {
                    opacity: 1;
                }
                100% {
                    transform: translate(${Math.random() * 100 - 50}px, ${Math.random() * 100 - 50}px);
                    opacity: 0;
                }
            }
        `;
        document.head.appendChild(style);
    }
});