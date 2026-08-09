/* =========================================================
   DERMAI FRONTEND INTERFACE & CLINICAL ENGINE
   ========================================================= */

/* =========================================================
   STATE
   ========================================================= */
const API_URL = "https://exist-festivals-bonds-loads.trycloudflare.com";
let currentScreening = null;
let conversationId = null;

/* =========================================================
   DOM ELEMENTS
   ========================================================= */

// Upload
const form = document.getElementById("uploadForm");
const imageInput = document.getElementById("imageInput");
const uploadBox = document.getElementById("uploadBox");
const analyzeButton = document.getElementById("analyzeButton");
const previewContainer = document.getElementById("previewContainer");
const previewImage = document.getElementById("previewImage");
const fileNameText = document.getElementById("fileNameText");
const fileSizeText = document.getElementById("fileSizeText");
const removeImageBtn = document.getElementById("removeImageBtn");

// Loading
const loading = document.getElementById("loading");

// Result
const result = document.getElementById("result");
const resultBadge = document.getElementById("resultBadge");
const resultTitle = document.getElementById("resultTitle");
const resultSummary = document.getElementById("resultSummary");
const probabilityGaugeContainer = document.getElementById("probabilityGaugeContainer");
const probabilityMeterFill = document.getElementById("probabilityMeterFill");
const probabilityPercentText = document.getElementById("probabilityPercentText");
const imageResults = document.getElementById("imageResults");
const originalImage = document.getElementById("originalImage");
const gradcamCard = document.getElementById("gradcamCard");
const gradcamImage = document.getElementById("gradcamImage");
const qualityInfo = document.getElementById("qualityInfo");

// Error
const error = document.getElementById("error");
const errorMessage = document.getElementById("errorMessage");

// Buttons
const newAnalysisButton = document.getElementById("newAnalysisButton");
const retryButton = document.getElementById("retryButton");

// Chat
const chatSection = document.getElementById("chatSection");
const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const chatSendButton = document.getElementById("chatSendButton");
const chatPromptChips = document.getElementById("chatPromptChips");

/* =========================================================
   DRAG & DROP + FILE SELECTION
   ========================================================= */

uploadBox.addEventListener("click", function() {
    imageInput.click();
});

// Drag & drop handlers
["dragenter", "dragover"].forEach(eventName => {
    uploadBox.addEventListener(eventName, function(e) {
        e.preventDefault();
        e.stopPropagation();
        uploadBox.classList.add("drag-over");
    }, false);
});

["dragleave", "drop"].forEach(eventName => {
    uploadBox.addEventListener(eventName, function(e) {
        e.preventDefault();
        e.stopPropagation();
        uploadBox.classList.remove("drag-over");
    }, false);
});

uploadBox.addEventListener("drop", function(e) {
    const dt = e.dataTransfer;
    const files = dt.files;

    if (files && files.length > 0) {
        imageInput.files = files;
        handleFileSelection(files[0]);
    }
});

imageInput.addEventListener("change", function() {
    const file = imageInput.files[0];
    if (file) {
        handleFileSelection(file);
    } else {
        analyzeButton.disabled = true;
    }
});

function handleFileSelection(file) {
    if (!file) return;

    // Display File Details
    if (fileNameText) fileNameText.textContent = file.name;
    if (fileSizeText) fileSizeText.textContent = "(" + formatFileSize(file.size) + ")";

    // Preview image
    const reader = new FileReader();
    reader.onload = function(event) {
        previewImage.src = event.target.result;
        previewContainer.classList.remove("hidden");
    };
    reader.readAsDataURL(file);

    analyzeButton.disabled = false;
}

if (removeImageBtn) {
    removeImageBtn.addEventListener("click", function(e) {
        e.stopPropagation();
        imageInput.value = "";
        previewImage.src = "";
        previewContainer.classList.add("hidden");
        analyzeButton.disabled = true;
    });
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

/* =========================================================
   IMAGE ANALYSIS SUBMISSION
   ========================================================= */

form.addEventListener("submit", async function(event) {
    event.preventDefault();
    const file = imageInput.files[0];

    if (!file) return;

    // Reset UI sections
    result.classList.add("hidden");
    error.classList.add("hidden");
    chatSection.classList.add("hidden");

    // Loading state
    loading.classList.remove("hidden");
    analyzeButton.disabled = true;

    // Scroll to loading area
    loading.scrollIntoView({ behavior: "smooth", block: "center" });

    const formData = new FormData();
    formData.append("image", file);

    try {
        const response = await fetch(`${API_URL}/predict`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to analyze image.");
        }

        currentScreening = data;
        showResult(data);

    } catch (err) {
        showError(err.message);
    } finally {
        loading.classList.add("hidden");
        analyzeButton.disabled = false;
    }
});

/* =========================================================
   SHOW SCREENING RESULT
   ========================================================= */

function showResult(data) {
    result.classList.remove("hidden");

    // Scroll smoothly to results
    result.scrollIntoView({ behavior: "smooth", block: "start" });

    // Recommendation Badge & Title
    resultBadge.textContent = data.recommendation;
    resultBadge.className = "result-badge " + getResultClass(data.recommendation);
    resultTitle.textContent = getResultTitle(data.recommendation);

    // Summary Text
    resultSummary.textContent = data.summary || data.reason || "";

    // Probability Confidence Gauge
    if (probabilityGaugeContainer && data.probability_percent !== null && data.probability_percent !== undefined) {
        const percent = parseFloat(data.probability_percent);
        probabilityPercentText.textContent = percent.toFixed(1) + "%";
        probabilityMeterFill.style.width = Math.min(Math.max(percent, 5), 100) + "%";
        probabilityGaugeContainer.classList.remove("hidden");
    } else if (probabilityGaugeContainer) {
        probabilityGaugeContainer.classList.add("hidden");
    }

    // Reset Image Sections
    imageResults.classList.add("hidden");
    gradcamCard.classList.add("hidden");

    // Original Uploaded Image
    if (data.filename) {
        originalImage.src = `${API_URL}/uploads/${encodeURIComponent(data.filename)}`;
        imageResults.classList.remove("hidden");
    }

    // Grad-CAM Heatmap
    if (data.recommendation === "BETTER TO VISIT" && data.gradcam) {
        gradcamImage.src = `${API_URL}${data.gradcam}`;
        gradcamCard.classList.remove("hidden");
    }

    // Photo Quality Feedback
    if (data.quality) {
        const quality = data.quality;
        qualityInfo.innerHTML = "<strong>Photo Quality Assessment:</strong> " + escapeHtml(quality.reason || "Quality evaluation complete.");
    } else {
        qualityInfo.innerHTML = "";
    }

    // Initialize DermAI Assistant Conversation
    openChat();
}

/* =========================================================
   RESULT HELPERS
   ========================================================= */

function getResultTitle(recommendation) {
    if (recommendation === "NO VISIT") {
        return "No concerning pattern detected";
    }
    if (recommendation === "BETTER TO VISIT") {
        return "Dermatologist consultation recommended";
    }
    if (recommendation === "CLEAR PHOTO") {
        return "Please provide a clearer, well-lit photo";
    }
    return recommendation;
}

function getResultClass(recommendation) {
    if (recommendation === "NO VISIT") {
        return "no-visit";
    }
    if (recommendation === "BETTER TO VISIT") {
        return "better-visit";
    }
    return "clear-photo";
}

/* =========================================================
   DERMAI CHAT ASSISTANT
   ========================================================= */

async function createConversation() {
    const response = await fetch(`${API_URL}/api/conversations`, {
        method: "POST"
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not create DermAI conversation.");
    }

    conversationId = data.conversation_id;
    return conversationId;
}

async function openChat() {
    try {
        await createConversation();
        chatSection.classList.remove("hidden");

        chatMessages.innerHTML = "";
        addAssistantMessage(
            "Your screening analysis is complete. " +
            "You can ask me what your recommendation means, " +
            "why specific patterns were evaluated, or what questions to prepare for your dermatologist."
        );

    } catch (err) {
        console.error("DermAI conversation error:", err);
    }
}

async function sendChatMessage() {
    const message = chatInput.value.trim();

    if (!message) return;

    if (!conversationId) {
        addAssistantMessage("The DermAI conversation session is not ready. Please try refreshing.");
        return;
    }

    addUserMessage(message);
    chatInput.value = "";

    chatSendButton.disabled = true;
    chatInput.disabled = true;

    const typingMessage = addAssistantMessage("Thinking...");

    try {
        const body = {
            conversation_id: conversationId,
            screening_id: currentScreening ? currentScreening.screening_id : null,
            message: message
        };

        const response = await fetch(`${API_URL}/api/chat`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.error || "DermAI could not generate a response.");
        }

        const bubble = typingMessage.querySelector(".chat-bubble");
        bubble.textContent = data.response;

    } catch (err) {
        const bubble = typingMessage.querySelector(".chat-bubble");
        bubble.textContent = "Sorry, I could not process that question right now. Please try again.";
        console.error("DermAI chat error:", err);

    } finally {
        chatSendButton.disabled = false;
        chatInput.disabled = false;
        chatInput.focus();
    }
}

// Prompt Chips Click Handlers
if (chatPromptChips) {
    chatPromptChips.addEventListener("click", function(e) {
        const chip = e.target.closest(".prompt-chip");
        if (chip) {
            const promptText = chip.getAttribute("data-prompt") || chip.textContent.trim();
            chatInput.value = promptText;
            sendChatMessage();
        }
    });
}

/* =========================================================
   CHAT MESSAGE UI HELPERS
   ========================================================= */

function addUserMessage(message) {
    const wrapper = document.createElement("div");
    wrapper.className = "chat-message user-message";

    const label = document.createElement("div");
    label.className = "chat-message-label";
    label.textContent = "You";

    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    bubble.textContent = message;

    wrapper.appendChild(label);
    wrapper.appendChild(bubble);
    chatMessages.appendChild(wrapper);

    scrollChatToBottom();
    return wrapper;
}

function addAssistantMessage(message) {
    const wrapper = document.createElement("div");
    wrapper.className = "chat-message assistant-message";

    const label = document.createElement("div");
    label.className = "chat-message-label";
    label.textContent = "DermAI Assistant";

    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    bubble.textContent = message;

    wrapper.appendChild(label);
    wrapper.appendChild(bubble);
    chatMessages.appendChild(wrapper);

    scrollChatToBottom();
    return wrapper;
}

function scrollChatToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

chatSendButton.addEventListener("click", sendChatMessage);

chatInput.addEventListener("keydown", function(event) {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendChatMessage();
    }
});

/* =========================================================
   RESET & ERROR
   ========================================================= */

newAnalysisButton.addEventListener("click", resetPage);
retryButton.addEventListener("click", resetPage);

function resetPage() {
    imageInput.value = "";
    previewImage.src = "";
    previewContainer.classList.add("hidden");

    result.classList.add("hidden");
    error.classList.add("hidden");
    chatSection.classList.add("hidden");

    chatMessages.innerHTML = `
        <div class="chat-message assistant-message">
            <div class="chat-message-label">DermAI Assistant</div>
            <div class="chat-bubble">
                I can help explain your screening result and answer questions about it.
            </div>
        </div>
    `;

    currentScreening = null;
    conversationId = null;

    analyzeButton.disabled = true;
    chatInput.value = "";
    chatSendButton.disabled = false;
    chatInput.disabled = false;

    // Scroll to top
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function showError(msg) {
    error.classList.remove("hidden");
    errorMessage.textContent = msg;
    error.scrollIntoView({ behavior: "smooth", block: "center" });
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = String(text);
    return div.innerHTML;
}