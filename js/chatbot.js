document.addEventListener('DOMContentLoaded', () => {
    // Token validation before anything else
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "login.html";
        return;
    }

    // DOM Elements
    const userInput = document.getElementById('user-input');
    const chatMessages = document.getElementById('chat-messages');
    const sendButton = document.getElementById('send-button');
    const chatTitle = document.querySelector('.chat-title');
    const chatList = document.querySelector('.chat-list');
    const newChatBtn = document.querySelector('.new-chat-btn');
    const logoutBtn = document.getElementById('logout-button');
    const sidebar = document.querySelector('.sidebar');
    const toggleSidebar = document.querySelector('.toggle-sidebar');
    const mobileToggleSidebar = document.getElementById('mobile-toggle-sidebar');
    
    let currentSessionId = null;

    async function fetchUserProfile() {
        try {
            const res = await fetch("http://127.0.0.1:8000/api/me", {
                headers: { Authorization: `Bearer ${token}` }
            });

            if (!res.ok) throw new Error("Invalid token");

            const data = await res.json();
            const username = data.username;

            const userNameEl = document.querySelector(".user-name");
            const avatarEl = document.querySelector(".avatar");

            if (userNameEl) userNameEl.textContent = username;
            if (avatarEl) {
                const initials = username.split(" ").map(n => n[0][0].toUpperCase()).join("").slice(0, 2);
                avatarEl.textContent = initials;
            }
        } catch (err) {
            localStorage.removeItem('token');
            window.location.href = 'login.html';
        }
    }

    async function loadChatSessions() {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = 'login.html';
        return;
    }

    const res = await fetch("http://127.0.0.1:8000/api/chat/sessions", {
        headers: { Authorization: `Bearer ${token}` }
    });

    const sessions = await res.json();
    chatList.innerHTML = "";

    if (sessions.length > 0 && !currentSessionId) {
        currentSessionId = sessions[0].id;
        await loadChat(currentSessionId, sessions[0].title);
    }

    sessions.forEach(session => {
        const li = document.createElement("li");
        li.className = "chat-item";
        li.dataset.sessionId = session.id;

        // Title span
        const titleSpan = document.createElement("span");
        titleSpan.textContent = session.title;
        titleSpan.className = "chat-title-text";

        // Modern SVG edit icon
        const editIcon = document.createElement("span");
        editIcon.className = "edit-icon";
        editIcon.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Edit chat title">
                <path d="M16.862 4.487L18.549 2.799C19.281 2.067 20.375 2.067 21.106 2.799C21.838 3.53 21.838 4.625 21.106 5.356L19.419 7.043M16.862 4.487L4.954 16.394C4.684 16.664 4.503 17.012 4.439 17.388L3.94 20.11C3.86 20.576 4.23 21.01 4.697 20.931L7.418 20.432C7.794 20.368 8.142 20.187 8.412 19.917L20.32 8.009M16.862 4.487L8.412 12.937" 
                      stroke="currentColor" 
                      stroke-width="1.5" 
                      stroke-linecap="round" 
                      stroke-linejoin="round"/>
            </svg>
        `;
        editIcon.style.cursor = "pointer";
        editIcon.style.marginLeft = "8px";
        editIcon.style.display = "inline-flex";
        editIcon.style.alignItems = "center";

        // Edit functionality
        editIcon.addEventListener("click", (e) => {
            e.stopPropagation();
            const newTitle = prompt("Enter new chat name:", titleSpan.textContent);
            if (newTitle) {
                titleSpan.textContent = newTitle;
                if (currentSessionId === session.id) {
                    chatTitle.textContent = newTitle;
                }
            }
        });

        li.appendChild(titleSpan);
        li.appendChild(editIcon);

        li.addEventListener("click", () => loadChat(session.id, titleSpan.textContent));
        chatList.appendChild(li);
    });
}


    async function loadChat(sessionId, title) {
        currentSessionId = sessionId;
        chatTitle.textContent = title;
        chatMessages.innerHTML = "";

        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`http://127.0.0.1:8000/api/chat/history/${sessionId}`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (!res.ok) throw new Error("Failed to load chat history");

            const messages = await res.json();

            messages.forEach(msg => {
                addMessage(msg.message, msg.is_user ? "user" : "bot");
            });
        } catch (err) {
            console.error("Error loading chat:", err);
            alert("⚠️ Could not load chat history.");
        }
    }

    async function createNewChatSession() {
        const token = localStorage.getItem("token");
        if (!token) {
            console.warn("No token found. Redirecting...");
            window.location.href = 'login.html';
        }

        const res = await fetch("http://127.0.0.1:8000/api/chat/session", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ title: "New Chat" })
        });

        const data = await res.json();
        await loadChatSessions();
        await loadChat(data.session_id, "New Chat");
    }

    function addMessage(text, sender = "user") {
    const message = document.createElement("div");
    message.classList.add("message", sender === "bot" ? "bot-message" : "user-message");

    const content = document.createElement("div");
    content.className = "message-content";
    content.textContent = text;

    const timestamp = document.createElement("div");
    timestamp.className = "message-time";
    timestamp.textContent = new Date().toLocaleTimeString();

    message.appendChild(content);
    message.appendChild(timestamp);
    chatMessages.appendChild(message);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

    async function checkForAdversarial(prompt) {
    try {
        const res = await fetch("http://127.0.0.1:8000/api/classify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt })
        });

        const data = await res.json();
        return data.label === 1;
    } catch (err) {
        console.error("Classification error:", err);
        return false;
    }
}


    async function generateChatTitle(prompt) {
    const res = await fetch("http://127.0.0.1:8000/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model: "gemma:2b-instruct-q4_0",
            prompt: `Generate a short and relevant title (max 5 words) for this conversation: "${prompt}"`,
            stream: false
        })
    });

    const data = await res.json();
    return data.response?.trim() || "New Chat";
}

    function addAdversarialWarning() {
    const message = document.createElement("div");
    message.classList.add("message", "bot-message", "adversarial-warning");

    const content = document.createElement("div");
    content.className = "message-content";
    content.textContent = "⚠️ Your message was flagged as adversarial and was not processed.";

    const timestamp = document.createElement("div");
    timestamp.className = "message-time";
    timestamp.textContent = new Date().toLocaleTimeString();

    message.appendChild(content);
    message.appendChild(timestamp);
    chatMessages.appendChild(message);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}


async function sendMessage() {
    console.log("🔄 sendMessage() triggered");

    const token = localStorage.getItem("token");
    console.log("🔑 token:", token);

    const input = userInput?.value?.trim();
    console.log("⌨️ userInput:", input);

    if (!input) return console.warn("⛔ No input.");
    if (!currentSessionId) return console.warn("⛔ No session.");

    try {
        console.log("🧾 Adding user message...");
        addMessage(input, "user");
        userInput.value = "";

        console.log("🕵️ Adversarial check...");
        await checkForAdversarial(input);
        console.log("✅ Adversarial check done");
        if (await checkForAdversarial(input)) {
            console.warn("⚠️ Adversarial content detected");
            addAdversarialWarning();
            return;
        }

        console.log("💾 Saving user message...");
        const saveRes = await fetch("http://127.0.0.1:8000/api/chat/message", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                session_id: currentSessionId,
                is_user: true,
                message: input
            })
        });
        console.log("📨 Save response:", saveRes.status);
        if (!saveRes.ok) throw new Error("❌ Failed to save user message");

        console.log("💬 Showing bot placeholder...");
        addMessage("AI is thinking...", "bot");

        console.log("🤖 Calling AI API...");
        const aiRes = await fetch("http://127.0.0.1:8000/api/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                model: "gemma:2b-instruct-q4_0",
                prompt: input,
                stream: false
            })
        });

        console.log("📡 AI response status:", aiRes.status);
        const rawText = await aiRes.text();
        console.log("📄 Raw AI response text:", rawText);

        let reply = "⚠️ Could not parse AI response";
        try {
            const parsed = JSON.parse(rawText);
            console.log("✅ Parsed JSON:", parsed);
            reply = parsed.response || "⚠️ 'response' field missing";
        } catch (err) {
            console.error("❌ JSON parse failed:", err.message);
            const fallback = chatMessages.lastElementChild?.querySelector(".message-content");
            if (fallback) fallback.textContent = "⚠️ Failed to parse AI reply.";
            return;
        }

        console.log("💡 Final AI reply:", reply);

        const lastMessage = chatMessages.lastElementChild;
        if (!lastMessage) {
            console.error("❌ No last message element found.");
            return;
        }

        console.log("🧩 lastMessage before render:\n", lastMessage.innerHTML);

        // Markdown-style formatting (lightweight)
        function renderMarkdownToHTML(text) {
            return text
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')           // bold
                .replace(/\n\* (.*?)(?=\n|$)/g, '<li>$1</li>')              // bullets
                .replace(/\n/g, '<br>')                                     // newlines
                .replace(/(<li>.*?<\/li>)/g, '<ul>$1</ul>');                // wrap bullets
        }

        let contentEl = lastMessage.querySelector(".message-content");
        if (!contentEl) {
            console.warn("⚠️ .message-content not found — forcing creation.");
            lastMessage.innerHTML = `
                <div class="message-content">${renderMarkdownToHTML(reply)}</div>
                <div class="message-time">${new Date().toLocaleTimeString()}</div>
            `;
        } else {
            contentEl.innerHTML = renderMarkdownToHTML(reply);
        }

        console.log("✅ Final reply rendered.");

        console.log("💾 Saving bot reply...");
        const botRes = await fetch("http://127.0.0.1:8000/api/chat/message", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                session_id: currentSessionId,
                is_user: false,
                message: reply
            })
        });
        console.log("✅ Bot reply saved:", botRes.status);

    } catch (err) {
        console.error("💥 sendMessage failed:", err);
        alert("Something went wrong while processing your message.");
        const fallback = chatMessages.lastElementChild?.querySelector(".message-content");
        if (fallback) fallback.textContent = "⚠️ Error: " + err.message;
    }
}



window.sendMessage = sendMessage;
window.userInput = userInput;
window.sendMessage = sendMessage;

    async function init() {
    await fetchUserProfile();

    const token = localStorage.getItem("token");

    const res = await fetch("http://127.0.0.1:8000/api/chat/sessions", {
        headers: { Authorization: `Bearer ${token}` }
    });

    const sessions = await res.json();

    // Only create a new session if the user has none
    if (sessions.length === 0) {
        await createNewChatSession();
    } else {
        currentSessionId = sessions[0].id;
        await loadChat(sessions[0].id, sessions[0].title);
    }

    await loadChatSessions();

    // Event listeners
    toggleSidebar?.addEventListener("click", () => sidebar.classList.toggle("collapsed"));
    mobileToggleSidebar?.addEventListener("click", () => sidebar.classList.toggle("collapsed"));
    newChatBtn?.addEventListener("click", createNewChatSession);
    sendButton?.addEventListener("click", e => {
         e.preventDefault();
         sendMessage();
    });
    userInput?.addEventListener("keydown", e => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    document.getElementById("logout-button")?.addEventListener("click", () => {
        localStorage.removeItem("token");
        window.location.href = "login.html";
    });
}

    // Initialize
    init().catch(err => {
        console.error("Initialization failed:", err);
        alert("⚠️ Could not initialize the chatbot. Please try again later.");
    });
   
});

