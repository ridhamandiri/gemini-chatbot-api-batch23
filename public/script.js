// script.js - Frontend chat logic (Vanilla JS)

(() => {
  const form = document.getElementById('chat-form');
  const input = document.getElementById('user-input');
  const chatBox = document.getElementById('chat-box');
  const welcomeMsg = document.getElementById('welcome-msg');

  // Conversation history to send to backend (role: "user" | "model")
  const conversation = [];

  // Config
  const API_ENDPOINT = '/api/chat';
  const FETCH_TIMEOUT_MS = 30000;

  // Helpers
  function createMessageElement(role, text, { temporary = false, error = false } = {}) {
    const wrapper = document.createElement('div');
    wrapper.className = `message ${role === 'user' ? 'user' : 'bot'}`;
    if (temporary) wrapper.classList.add('temporary');
    if (error) wrapper.classList.add('error');

    const content = document.createElement('div');
    content.className = 'message-text';
    content.textContent = text;

    wrapper.appendChild(content);
    return wrapper;
  }

  function appendMessage(role, text, opts = {}) {
    // Hide welcome message on first message
    if (welcomeMsg && !welcomeMsg.classList.contains('hidden')) {
      welcomeMsg.classList.add('hidden');
    }

    const el = createMessageElement(role, text, opts);
    chatBox.appendChild(el);
    scrollChatToBottom();
    return el;
  }

  function replaceMessageElement(el, role, text, opts = {}) {
    const newEl = createMessageElement(role, text, opts);
    chatBox.replaceChild(newEl, el);
    scrollChatToBottom();
    return newEl;
  }

  function scrollChatToBottom() {
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  function setControlsEnabled(enabled) {
    input.disabled = !enabled;
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = !enabled;
  }

  // Build payload per backend spec
  function buildPayload(conversationArray) {
    return JSON.stringify({ conversation: conversationArray });
  }

  // Fetch with timeout via AbortController
  async function fetchWithTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(id);
      return res;
    } catch (err) {
      clearTimeout(id);
      throw err;
    }
  }

  // Main submit handler
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    // Add user's message locally and to conversation state
    appendMessage('user', text);
    conversation.push({ role: 'user', text });

    // Clear input and disable controls while waiting
    input.value = '';
    setControlsEnabled(false);

    // Show temporary "Thinking..." bot message
    const thinkingEl = appendMessage('bot', '✨ Thinking...', { temporary: true });

    // Prepare payload (send full conversation history)
    const payload = buildPayload(conversation);

    try {
      const res = await fetchWithTimeout(API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });

      if (!res.ok) {
        // HTTP error
        replaceMessageElement(thinkingEl, 'bot', 'Failed to get response from server.', { error: true });
        setControlsEnabled(true);
        return;
      }

      const data = await res.json().catch(() => null);

      if (data && typeof data.result === 'string' && data.result.trim().length > 0) {
        const aiText = data.result.trim();
        // Replace thinking with real reply and update conversation state
        replaceMessageElement(thinkingEl, 'bot', aiText);
        conversation.push({ role: 'model', text: aiText });
      } else {
        // No result field or empty
        replaceMessageElement(thinkingEl, 'bot', 'Sorry, no response received.', { error: true });
      }
    } catch (err) {
      // Network / timeout / aborted / parse errors
      const isAbort = err.name === 'AbortError';
      const msg = isAbort ? 'Request timed out. Please try again.' : 'Failed to get response from server.';
      replaceMessageElement(thinkingEl, 'bot', msg, { error: true });
    } finally {
      setControlsEnabled(true);
      input.focus();
    }
  });

  // Optional: Allow sending with Enter when input is focused (form handles it)
  // Accessibility: focus input on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => input.focus());
  } else {
    input.focus();
  }

  // Expose for debugging (optional)
  window.__chat = {
    conversation,
    appendMessage,
  };
})();