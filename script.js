const messageList = document.getElementById('messageList');
const messageInput = document.getElementById('messageInput');
const usernameInput = document.getElementById('usernameInput');
const sendBtn = document.getElementById('sendBtn');
const typingIndicator = document.getElementById('typingIndicator');
const headerStatus = document.getElementById('headerStatus');
const onlineDot = document.getElementById('onlineDot');
const imageInput = document.getElementById('imageInput');
const appContainer = document.getElementById('appContainer');
const scrollTopBtn = document.getElementById('scrollTopBtn');
const contextMenu = document.getElementById('contextMenu');

const imagePreviewArea = document.getElementById('imagePreviewArea');
const previewImage = document.getElementById('previewImage');
const captionInput = document.getElementById('captionInput');
const headerAvatar = document.getElementById('headerAvatar');
const headerUsername = document.getElementById('headerUsername');
const settingsRow = document.getElementById('settingsRow');
const replyBar = document.getElementById('replyBar');
const searchBar = document.getElementById('searchBar');
const searchInput = document.getElementById('searchInput');
const unreadDivider = document.getElementById('unreadDivider');

let selectedAvatar = 'https://ui-avatars.com/api/?name=User&background=0D8ABC&color=fff';
let replyingToMsg = null;
let currentImageBase64 = null;
let lastClickTime = 0;
let contextMenuMsgId = null;
let messageCountBeforeFetch = 0;

updateHeaderInfo();
fetchMessages();
setInterval(fetchMessages, 2000);

// Input Auto-Expand
messageInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = (this.scrollHeight) + 'px';
    handleTyping(true);
    clearTimeout(currentTypingTimeout);
    currentTypingTimeout = setTimeout(() => { handleTyping(false); }, 1000);
});
messageInput.addEventListener('keydown', (e) => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }});

// GIF
function insertGIF() {
    const gifs = ["https://media.giphy.com/media/l0MYC0LajbaPoEADu/giphy.gif", "https://media.giphy.com/media/3o7TKoWXm3okO1kgHC/giphy.gif", "https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/giphy.gif"];
    const randomGif = gifs[Math.floor(Math.random() * gifs.length)];
    currentImageBase64 = randomGif;
    previewImage.src = randomGif;
    imagePreviewArea.classList.add('show');
    captionInput.focus();
}

// UI Toggles
document.getElementById('themeToggle').addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    const icon = document.getElementById('themeToggle');
    icon.classList.toggle('fa-moon'); icon.classList.toggle('fa-sun');
});
document.getElementById('searchToggle').addEventListener('click', () => {
    searchBar.classList.toggle('show'); if(searchBar.classList.contains('show')) searchInput.focus();
});
document.getElementById('closeSearch').addEventListener('click', () => {
    searchBar.classList.remove('show'); searchInput.value = ''; fetchMessages();
});
searchInput.addEventListener('input', () => {
    const query = searchInput.value.toLowerCase();
    const allMessages = document.querySelectorAll('.message-row');
    allMessages.forEach(row => { row.style.display = row.innerText.toLowerCase().includes(query) ? 'flex' : 'none'; });
});

document.getElementById('chatWindow').addEventListener('scroll', () => {
    scrollTopBtn.classList.toggle('show', document.getElementById('chatWindow').scrollTop > 300);
});
scrollTopBtn.addEventListener('click', () => { document.getElementById('chatWindow').scrollTop = 0; });

sendBtn.addEventListener('click', sendMessage);
usernameInput.addEventListener('input', updateHeaderInfo);

function toggleSettings() { settingsRow.classList.toggle('show'); }

function setAvatar(url) {
    const name = usernameInput.value.trim() || 'User';
    const dynamicUrl = url.replace('User', name);
    selectedAvatar = dynamicUrl;
    headerAvatar.src = dynamicUrl;
}

function updateHeaderInfo() {
    const name = usernameInput.value.trim() || 'User';
    headerUsername.textContent = name;
    if (selectedAvatar.includes('ui-avatars.com')) {
        const newUrl = `https://ui-avatars.com/api/?name=${name}&background=random&color=fff`;
        headerAvatar.src = newUrl; selectedAvatar = newUrl;
    }
}

// --- Core Logic ---

async function fetchMessages() {
    messageCountBeforeFetch = messageList.childElementCount;
    const myUsername = usernameInput.value.trim() || 'Anonymous';
    try {
        const response = await fetch('/messages');
        const data = await response.json();
        renderMessages(data.messages, myUsername);
        updateTypingIndicator(data.typing_users, myUsername);
        
        if (data.messages.length > messageCountBeforeFetch && messageCountBeforeFetch > 0) {
            unreadDivider.classList.add('show');
            setTimeout(() => unreadDivider.classList.remove('show'), 3000);
        }
    } catch (error) { console.error('Error:', error); }
}

function renderMessages(messages, myUsername) {
    if (messageList.childElementCount === messages.length) return;
    
    const currentScroll = document.getElementById('chatWindow').scrollTop;
    const isAtBottom = document.getElementById('chatWindow').scrollHeight - document.getElementById('chatWindow').scrollTop === document.getElementById('chatWindow').clientHeight;

    messageList.innerHTML = '';
    
    messages.forEach(msg => {
        const isMe = msg.username === myUsername;
        const row = document.createElement('div');
        row.className = `message-row ${isMe ? 'sent' : 'received'}`;
        
        row.addEventListener('click', (e) => handleDoubleTap(e, row, msg));
        addSwipeEvents(row, msg);
        row.addEventListener('contextmenu', (e) => showContextMenu(e, msg.id));

        let contentHtml = '';
        let displayText = msg.text;
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        displayText = displayText.replace(urlRegex, url => `<a href="${url}" target="_blank">${url}</a>`);
        const mentionRegex = /(@\w+)/g;
        displayText = displayText.replace(mentionRegex, '<span class="mention">$1</span>');

        if (msg.type === 'image') {
            contentHtml = `<img src="${msg.text}" alt="Image">`;
        } else {
            contentHtml = displayText;
        }

        let replyHtml = '';
        if (msg.reply_to) {
            replyHtml = `<div class="reply-context"><i class="fas fa-reply" style="margin-right:5px; font-size:0.7rem"></i> <b>${msg.reply_to.username}</b>: ${msg.reply_to.text.substring(0, 20)}...</div>`;
        }

        let statusIcon = '';
        if (isMe) {
            if (msg.seen_by.length > 0) statusIcon = `<i class="fas fa-check-double tick-seen delivery-status"></i>`;
            else if (msg.delivered_to && msg.delivered_to.length > 0) statusIcon = `<i class="fas fa-check-double tick-delivered delivery-status"></i>`;
            else statusIcon = `<i class="fas fa-check tick-sent delivery-status"></i>`;
        }

        const starIcon = msg.is_starred ? `<i class="fas fa-star star-icon"></i>` : '';
        let reactionsHtml = '';
        if (msg.reactions && msg.reactions.length > 0) {
            reactionsHtml = `<span style="margin-left:5px; font-size:1.1rem">${msg.reactions.map(r => r.emoji).join(' ')}</span>`;
        }

        let seenHtml = '';
        if (isMe && msg.seen_by.length > 0) {
            seenHtml = `<span class="seen-text">Seen by ${msg.seen_by.join(', ')}</span>`;
        } else if (!isMe && !msg.seen_by.includes(myUsername)) {
            markAsSeen(msg.id, myUsername);
        }

        const reactionBtn = `<button class="reaction-btn" onclick="sendReaction('${msg.id}', '❤️')">❤️</button>`;

        row.innerHTML = `
            <div class="username-label">${msg.username}</div>
            <div class="message-bubble" title="${msg.full_time}">
                ${replyHtml}
                ${contentHtml}
                <i class="fas fa-heart heart-animation"></i>
            </div>
            <div class="message-meta">
                ${statusIcon}
                <span>${msg.timestamp}</span>
                ${reactionsHtml}
                ${seenHtml}
                ${starIcon}
                ${reactionBtn}
            </div>
        `;
        messageList.appendChild(row);
    });

    if(isAtBottom) scrollToBottom();
    else document.getElementById('chatWindow').scrollTop = currentScroll;
}

function handleDoubleTap(e, row, msg) {
    const currentTime = new Date().getTime();
    const tapLength = currentTime - lastClickTime;
    if (tapLength < 300 && tapLength > 0) {
        const heart = row.querySelector('.heart-animation');
        heart.classList.remove('animate'); void heart.offsetWidth; heart.classList.add('animate');
        sendReaction(msg.id, '❤️'); e.preventDefault();
    }
    lastClickTime = currentTime;
}

// --- Typing Logic (Fixed) ---
function updateTypingIndicator(typingUsers, myUsername) {
    const others = typingUsers.filter(u => u !== myUsername);
    
    // Header Status Update
    if (others.length > 0) {
        headerStatus.textContent = "Typing...";
        headerStatus.style.color = 'var(--accent-color)';
        headerStatus.style.fontWeight = 'bold';
        onlineDot.classList.add('show');
    } else {
        headerStatus.textContent = "Active now";
        headerStatus.style.color = 'var(--accent-color)';
        headerStatus.style.fontWeight = '500';
        onlineDot.classList.remove('show');
    }

    // Chat Area Visual Update (Only Dots)
    if (others.length > 0) {
        typingIndicator.classList.remove('hidden');
        scrollToBottom();
    } else {
        typingIndicator.classList.add('hidden');
    }
}

// --- Context Menu ---
function showContextMenu(e, msgId) {
    e.preventDefault(); contextMenuMsgId = msgId;
    contextMenu.style.top = `${e.pageY}px`; contextMenu.style.left = `${e.pageX}px`;
    contextMenu.classList.add('show');
}
document.addEventListener('click', () => contextMenu.classList.remove('show'));

async function deleteMessageAction() {
    if (contextMenuMsgId) { await fetch(`/messages/${contextMenuMsgId}`, { method: 'DELETE' }); fetchMessages(); }
}
function copyMessage() {
    const msg = messages.find(m => m.id === contextMenuMsgId);
    if(msg && msg.type === 'text') { navigator.clipboard.writeText(msg.text); alert('Message copied!'); }
}
function replyMessageAction() {
    const msg = messages.find(m => m.id === contextMenuMsgId);
    if(msg) startReply(msg);
}
async function starMessageAction() {
    if (contextMenuMsgId) {
        await fetch(`/messages/${contextMenuMsgId}/star`, { method: 'POST' });
        fetchMessages();
    }
}
function forwardMessageAction() {
    const msg = messages.find(m => m.id === contextMenuMsgId);
    if(msg) {
        messageInput.value = msg.text;
        messageInput.focus();
        messageInput.style.height = 'auto';
        messageInput.style.height = (messageInput.scrollHeight) + 'px';
    }
}

function startReply(msg) {
    replyingToMsg = { username: msg.username, text: msg.text };
    document.getElementById('replyingToName').textContent = `Replying to ${msg.username}`;
    let previewText = msg.text;
    if(msg.type === 'image') previewText = "📷 Photo";
    if(previewText.length > 30) previewText = previewText.substring(0, 30) + '...';
    document.getElementById('replyingToText').textContent = previewText;
    replyBar.classList.add('show'); messageInput.focus();
}
function cancelReply() {
    replyingToMsg = null; replyBar.classList.remove('show');
}

async function sendMessage() {
    const text = messageInput.value.trim();
    const caption = captionInput.value.trim();
    const username = usernameInput.value.trim() || 'Anonymous';
    let finalText = text;
    if(currentImageBase64 && caption) finalText = caption;
    if (!finalText && !currentImageBase64) return;

    const payload = {
        username: username, text: currentImageBase64 || finalText, avatar: selectedAvatar,
        type: currentImageBase64 ? 'image' : 'text', reply_to: replyingToMsg
    };
    try {
        await fetch('/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        messageInput.value = ''; messageInput.style.height = 'auto';
        captionInput.value = ''; currentImageBase64 = null; imagePreviewArea.classList.remove('show');
        cancelReply(); handleTyping(false); fetchMessages();
    } catch (error) { console.error(error); }
}

function addSwipeEvents(element, msgData) {
    let startX = 0, currentX = 0, isDragging = false, threshold = 80;
    element.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; isDragging = true; }, {passive: true});
    element.addEventListener('touchmove', (e) => { if(!isDragging) return; currentX = e.touches[0].clientX; const diff = startX - currentX; if(diff > 0) element.style.opacity = 1 - (diff / 300); }, {passive: true});
    element.addEventListener('touchend', () => { if(!isDragging) return; const diff = startX - currentX; if (diff > threshold) startReply(msgData); element.style.opacity = 1; isDragging = false; });
}

async function handleTyping(isTyping) {
    const username = usernameInput.value.trim() || 'Anonymous';
    await fetch('/typing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, typing: isTyping }) });
}

async function markAsSeen(messageId, username) {
    await fetch('/seen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, message_id: messageId }) });
}

async function clearChat() {
    if(confirm("Clear chat for everyone?")) { await fetch('/clear', { method: 'POST' }); fetchMessages(); }
}

async function sendReaction(msgId, emoji) {
    const username = usernameInput.value.trim() || 'Anonymous';
    await fetch('/react', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message_id: msgId, username, emoji }) });
    fetchMessages();
}

function scrollToBottom() {
    document.getElementById('chatWindow').scrollTop = document.getElementById('chatWindow').scrollHeight;
}