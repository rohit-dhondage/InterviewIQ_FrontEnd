// API Base URL Detection
const API_BASE = window.location.origin.includes('8080') ? '' : 'http://localhost:8080';

// Global State
let state = {
    token: localStorage.getItem('token') || null,
    user: JSON.parse(localStorage.getItem('user')) || null,
    currentView: 'auth', // auth, dashboard, interview, report
    authTab: 'login', // login, register
    resumeText: '',
    resumeFileName: '',
    session: null,
    currentQuestion: null,
    questionsAnswered: 0,
    answersList: [],
    isRecording: false,
    mediaRecorder: null,
    audioChunks: [],
    visualizerId: null,
    reportData: null,
    history: []
};

// Toast notification helper
function showToast(message, type = 'info') {
    // Remove existing toast
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `toast show ${type}`;
    
    let iconClass = 'info';
    if (type === 'success') iconClass = 'check-circle';
    if (type === 'error') iconClass = 'alert-triangle';
    if (type === 'warning') iconClass = 'alert-circle';

    toast.innerHTML = `
        <i data-lucide="${iconClass}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Global Headers Helper
function getHeaders(contentType = 'application/json') {
    const headers = {};
    if (contentType) {
        headers['Content-Type'] = contentType;
    }
    if (state.token) {
        headers['Authorization'] = `Bearer ${state.token}`;
    }
    return headers;
}

// Router and Rendering
function setView(view) {
    state.currentView = view;
    render();
}

function render() {
    const app = document.getElementById('app');
    
    // Header Navbar (Shown only when authenticated)
    let headerHtml = '';
    if (state.token && state.user) {
        headerHtml = `
            <header>
                <div class="brand">
                    <i data-lucide="brain-circuit"></i>
                    <span>InterviewIQ</span>
                </div>
                <div class="nav-actions">
                    <div class="user-profile">
                        <i data-lucide="user"></i>
                        <span>Hi, ${state.user.name || 'User'}</span>
                    </div>
                    <button class="btn btn-outline" id="logout-btn" style="padding: 8px 16px; font-size: 0.85rem;">
                        <i data-lucide="log-out"></i> Logout
                    </button>
                </div>
            </header>
        `;
    }

    let bodyHtml = '';
    switch (state.currentView) {
        case 'auth':
            bodyHtml = renderAuthView();
            break;
        case 'dashboard':
            bodyHtml = renderDashboardView();
            break;
        case 'interview':
            bodyHtml = renderInterviewView();
            break;
        case 'report':
            bodyHtml = renderReportView();
            break;
        default:
            bodyHtml = renderAuthView();
    }

    app.innerHTML = `
        ${headerHtml}
        <main style="flex: 1; display: flex; flex-direction: column;">
            ${bodyHtml}
        </main>
    `;
    
    lucide.createIcons();
    attachEventListeners();
}

// Render Authentication View
function renderAuthView() {
    const isLogin = state.authTab === 'login';
    return `
        <div class="auth-container glass-panel" style="margin-top: 80px;">
            <div class="auth-header">
                <div style="font-size: 3rem; color: var(--primary); margin-bottom: 12px; display: inline-block;">
                    <i data-lucide="brain-circuit" style="width: 48px; height: 48px;"></i>
                </div>
                <h2>InterviewIQ</h2>
                <p style="color: var(--text-muted); font-size: 0.9rem;">Your AI-powered Smart Interview Assistant</p>
            </div>
            
            <div class="auth-tabs">
                <button class="auth-tab-btn ${isLogin ? 'active' : ''}" id="tab-login">Login</button>
                <button class="auth-tab-btn ${!isLogin ? 'active' : ''}" id="tab-register">Register</button>
            </div>

            <form id="auth-form">
                ${!isLogin ? `
                <div class="form-group">
                    <label>Full Name</label>
                    <div class="input-wrapper">
                        <i data-lucide="user"></i>
                        <input type="text" class="form-control" id="auth-name" placeholder="John Doe" required />
                    </div>
                </div>
                ` : ''}
                <div class="form-group">
                    <label>Email Address</label>
                    <div class="input-wrapper">
                        <i data-lucide="mail"></i>
                        <input type="email" class="form-control" id="auth-email" placeholder="you@example.com" required />
                    </div>
                </div>
                <div class="form-group">
                    <label>Password</label>
                    <div class="input-wrapper">
                        <i data-lucide="lock"></i>
                        <input type="password" class="form-control" id="auth-password" placeholder="••••••••" required />
                    </div>
                </div>
                <button type="submit" class="btn btn-primary" style="margin-top: 12px;">
                    <span>${isLogin ? 'Sign In' : 'Create Account'}</span>
                    <i data-lucide="arrow-right"></i>
                </button>
            </form>
        </div>
    `;
}

// Render Dashboard View
function renderDashboardView() {
    return `
        <div class="dashboard-grid">
            <div class="glass-panel">
                <h3 class="dashboard-card-title">
                    <i data-lucide="file-text"></i>
                    <span>Resume Upload</span>
                </h3>
                <p style="color: var(--text-muted); margin-bottom: 24px; font-size: 0.95rem;">
                    Upload your PDF resume to start a customized technical interview. Our AI will analyze your experience and formulate tailored, challenging questions.
                </p>

                <div class="upload-zone" id="upload-zone">
                    <i data-lucide="upload-cloud" class="upload-icon"></i>
                    <p style="font-weight: 500; margin-bottom: 6px;">
                        ${state.resumeFileName ? state.resumeFileName : 'Drag & Drop your resume PDF here'}
                    </p>
                    <p style="font-size: 0.8rem; color: var(--text-muted);">Supports PDF files up to 5MB</p>
                    <input type="file" class="file-input" id="resume-file-input" accept=".pdf" />
                </div>

                <div class="upload-progress-container" id="upload-progress" style="display: none;">
                    <div style="display: flex; justify-content: space-between; font-size: 0.85rem;">
                        <span style="color: var(--primary);">Analyzing resume structure...</span>
                        <span id="upload-percent">0%</span>
                    </div>
                    <div class="progress-bar-outer">
                        <div class="progress-bar-inner" id="upload-bar"></div>
                    </div>
                </div>

                ${state.resumeText ? `
                    <div style="margin-top: 24px;">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span style="font-weight: 600; font-size: 0.9rem;">Parsed Content Preview</span>
                            <span style="color: var(--success); font-size: 0.8rem; display: flex; align-items: center; gap: 4px;">
                                <i data-lucide="check-circle" style="width: 14px; height: 14px;"></i> Extracted
                            </span>
                        </div>
                        <div class="resume-summary-box">${state.resumeText}</div>
                        <button class="btn btn-primary" id="start-interview-btn" style="margin-top: 24px;">
                            <i data-lucide="play"></i> Start Interview Session
                        </button>
                    </div>
                ` : ''}
            </div>

            <div class="glass-panel" style="display: flex; flex-direction: column; gap: 24px;">
                <div>
                    <h3 class="dashboard-card-title">
                        <i data-lucide="help-circle"></i>
                        <span>How it works</span>
                    </h3>
                    <ul style="color: var(--text-muted); list-style: none; display: flex; flex-direction: column; gap: 12px; font-size: 0.9rem;">
                        <li style="display: flex; gap: 10px;">
                            <span style="color: var(--primary); font-weight: bold;">1.</span>
                            <span>Upload a modern PDF resume (text-based rather than scanned image).</span>
                        </li>
                        <li style="display: flex; gap: 10px;">
                            <span style="color: var(--primary); font-weight: bold;">2.</span>
                            <span>The AI parses details to start a dynamic 5-question interview loop.</span>
                        </li>
                        <li style="display: flex; gap: 10px;">
                            <span style="color: var(--primary); font-weight: bold;">3.</span>
                            <span>Use your microphone to speak your answer clearly.</span>
                        </li>
                        <li style="display: flex; gap: 10px;">
                            <span style="color: var(--primary); font-weight: bold;">4.</span>
                            <span>Get instant scores and granular feedback for each response.</span>
                        </li>
                    </ul>
                </div>

                <div style="border-top: 1px solid var(--panel-border); padding-top: 24px;">
                    <h3 class="dashboard-card-title">
                        <i data-lucide="history"></i>
                        <span>Session History</span>
                    </h3>
                    <div id="history-container" class="history-list">
                        <p style="color: var(--text-muted); font-size: 0.85rem; text-align: center; padding: 12px;">
                            No previous sessions recorded. Upload a resume to begin.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Render Interview Simulation View
function renderInterviewView() {
    const qIndex = state.questionsAnswered;
    const progressPercent = (qIndex / 5) * 100;
    
    return `
        <div class="interview-container glass-panel">
            <div class="interview-progress">
                <span>Question ${qIndex + 1} of 5</span>
                <div class="progress-dots">
                    ${Array.from({length: 5}).map((_, i) => `
                        <div class="dot ${i === qIndex ? 'active' : (i < qIndex ? 'completed' : '')}"></div>
                    `).join('')}
                </div>
            </div>

            <div class="progress-bar-outer" style="margin-bottom: 32px; height: 6px;">
                <div class="progress-bar-inner" style="width: ${progressPercent}%"></div>
            </div>

            <div class="question-card">
                <div style="font-size: 0.85rem; color: var(--primary); text-transform: uppercase; letter-spacing: 1px; font-weight: 700; margin-bottom: 12px;">
                    AI INTERVIEWER
                </div>
                <div class="question-text" id="question-prompt-text">
                    ${state.currentQuestion ? state.currentQuestion.prompt : 'Loading next question...'}
                </div>
            </div>

            <div class="recording-panel">
                <canvas class="visualizer-canvas" id="visualizer-canvas"></canvas>
                
                <div class="record-btn-wrapper">
                    <button class="record-btn ${state.isRecording ? 'recording' : ''}" id="record-btn">
                        <i data-lucide="${state.isRecording ? 'square' : 'mic'}"></i>
                    </button>
                </div>
                
                <div class="recording-status ${state.isRecording ? 'active' : ''}" id="recording-status">
                    ${state.isRecording ? 'Recording voice answer... click to stop' : 'Click microphone to record your answer'}
                </div>
            </div>

            <div id="interview-loading" style="display: none; text-align: center; margin: 24px 0;">
                <div class="spinner" style="margin: 0 auto 12px auto;"></div>
                <p style="color: var(--text-muted); font-size: 0.9rem;">Evaluating answer & transcribing audio...</p>
            </div>

            ${state.latestFeedback ? `
                <div class="feedback-summary">
                    <div class="score-pill-container">
                        <div class="score-pill ${state.latestFeedback.score < 6 ? 'warning' : ''}">
                            Score: ${state.latestFeedback.score.toFixed(1)} / 10
                        </div>
                        <span style="font-weight: 600; font-size: 0.95rem;">Answer Assessment</span>
                    </div>
                    
                    <div style="margin-bottom: 20px;">
                        <div style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); margin-bottom: 4px; font-weight: 600;">
                            Your Transcript
                        </div>
                        <p style="font-size: 0.95rem; font-style: italic; line-height: 1.6; color: var(--text-muted);">
                            "${state.latestFeedback.transcript}"
                        </p>
                    </div>

                    <div>
                        <div style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); margin-bottom: 4px; font-weight: 600;">
                            Feedback Details
                        </div>
                        <p style="font-size: 0.95rem; line-height: 1.6;">
                            ${state.latestFeedback.feedback}
                        </p>
                    </div>

                    <button class="btn btn-primary" id="next-question-btn" style="margin-top: 24px;">
                        <span>${state.questionsAnswered === 5 ? 'Finish & Generate Report' : 'Next Question'}</span>
                        <i data-lucide="chevron-right"></i>
                    </button>
                </div>
            ` : ''}
        </div>
    `;
}

// Render Evaluation Report View
function renderReportView() {
    if (!state.reportData) return `<div class="glass-panel" style="text-align:center;"><div class="spinner"></div><p>Fetching report...</p></div>`;

    const avgScore = state.reportData.averageScore || 0;
    // Circular progress stroke calculation (440 is the circle circumference)
    const dashOffset = 440 - (440 * (avgScore / 10));

    return `
        <div class="glass-panel" style="max-width: 900px; margin: 0 auto 40px auto; width:100%;">
            <div class="report-header">
                <h2 style="font-size: 2rem; font-weight: 700; margin-bottom: 8px;">Interview Performance Report</h2>
                <p style="color: var(--text-muted); font-size: 0.95rem;">Comprehensive assessment by InterviewIQ AI</p>
            </div>

            <div class="score-circle-wrapper">
                <svg class="score-svg">
                    <defs>
                        <linearGradient id="score-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="var(--primary)" />
                            <stop offset="100%" stop-color="var(--secondary)" />
                        </linearGradient>
                    </defs>
                    <circle cx="80" cy="80" r="70" class="score-svg-bg"></circle>
                    <circle cx="80" cy="80" r="70" class="score-svg-val" style="stroke-dashoffset: ${dashOffset}"></circle>
                </svg>
                <div class="score-text-overlay">
                    <div class="score-number">${avgScore.toFixed(1)}</div>
                    <div class="score-label">Avg Score</div>
                </div>
            </div>

            <div style="margin-top: 24px;">
                <h4 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                    <i data-lucide="award" style="color: var(--primary);"></i>
                    <span>Executive Summary</span>
                </h4>
                <div class="report-summary-text">
                    ${state.reportData.summaryFeedback ? state.reportData.summaryFeedback.replace(/\n/g, '<br>') : 'Generating interview summary feedback...'}
                </div>
            </div>

            <div class="report-qas-list">
                <h4 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 16px; display: flex; align-items: center; gap: 8px;">
                    <i data-lucide="list-checks" style="color: var(--primary);"></i>
                    <span>Question Breakdown</span>
                </h4>

                ${state.reportData.questionsAndAnswers.map((qa, index) => `
                    <div class="qa-card" id="qa-card-${qa.questionId}">
                        <div class="qa-header" onclick="toggleQaCard(${qa.questionId})">
                            <span class="qa-title">Question ${index + 1}: ${qa.prompt.substring(0, 70)}...</span>
                            <div class="qa-header-meta">
                                <span class="score-pill ${qa.score < 6 ? 'warning' : ''}" style="padding: 4px 10px; font-size: 0.8rem;">
                                    Score: ${qa.score !== null ? qa.score.toFixed(1) : '0.0'}/10
                                </span>
                                <i data-lucide="chevron-down" class="chevron-icon"></i>
                            </div>
                        </div>
                        <div class="qa-body" id="qa-body-${qa.questionId}">
                            <div class="qa-section">
                                <div class="qa-section-title">Full Question</div>
                                <div class="qa-section-content">${qa.prompt}</div>
                            </div>
                            <div class="qa-section">
                                <div class="qa-section-title">Your Answer</div>
                                <div class="qa-section-content" style="font-style: italic; color: var(--text-muted);">
                                    "${qa.transcript || 'No answer recorded.'}"
                                </div>
                            </div>
                            <div class="qa-section">
                                <div class="qa-section-title">AI Evaluation & Suggestions</div>
                                <div class="qa-section-content">${qa.feedback}</div>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>

            <div style="margin-top: 40px; display: flex; gap: 16px; justify-content: center;">
                <button class="btn btn-secondary" id="back-dashboard-btn" style="width: auto;">
                    <i data-lucide="layout-dashboard"></i> Back to Dashboard
                </button>
            </div>
        </div>
    `;
}

// Global Toggle for QA Expansion
window.toggleQaCard = function(id) {
    const body = document.getElementById(`qa-body-${id}`);
    const card = document.getElementById(`qa-card-${id}`);
    if (body) {
        body.classList.toggle('show');
        const chevron = card.querySelector('.chevron-icon');
        if (body.classList.contains('show')) {
            chevron.style.transform = 'rotate(180deg)';
        } else {
            chevron.style.transform = 'none';
        }
    }
};

// Event Listeners mounting and delegation
function attachEventListeners() {
    // Logout Action
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            state.token = null;
            state.user = null;
            state.currentView = 'auth';
            showToast('Logged out successfully', 'success');
            render();
        });
    }

    // Auth Form Toggle & Submit
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    
    if (tabLogin) {
        tabLogin.addEventListener('click', () => {
            state.authTab = 'login';
            render();
        });
    }
    if (tabRegister) {
        tabRegister.addEventListener('click', () => {
            state.authTab = 'register';
            render();
        });
    }

    const authForm = document.getElementById('auth-form');
    if (authForm) {
        authForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('auth-email').value;
            const password = document.getElementById('auth-password').value;
            
            if (state.authTab === 'login') {
                try {
                    // Endpoint PUT /auth/login
                    const res = await fetch(`${API_BASE}/auth/login`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email, password })
                    });
                    
                    if (!res.ok) {
                        const errText = await res.text();
                        throw new Error(errText || 'Invalid credentials');
                    }
                    
                    const token = await res.text();
                    state.token = token;
                    state.user = { name: email.split('@')[0], email };
                    
                    localStorage.setItem('token', token);
                    localStorage.setItem('user', JSON.stringify(state.user));
                    
                    showToast('Logged in successfully', 'success');
                    setView('dashboard');
                } catch (err) {
                    showToast(err.message, 'error');
                }
            } else {
                const name = document.getElementById('auth-name').value;
                try {
                    // Endpoint POST /auth/register
                    const res = await fetch(`${API_BASE}/auth/register`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name, email, password })
                    });
                    
                    if (!res.ok) throw new Error('Registration failed');
                    
                    showToast('Account created successfully! Please log in.', 'success');
                    state.authTab = 'login';
                    render();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            }
        });
    }

    // Dashboard Upload Drag & Drop Actions
    const uploadZone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('resume-file-input');

    if (uploadZone) {
        uploadZone.addEventListener('click', () => fileInput.click());
        
        uploadZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadZone.classList.add('dragover');
        });

        uploadZone.addEventListener('dragleave', () => {
            uploadZone.classList.remove('dragover');
        });

        uploadZone.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadZone.classList.remove('dragover');
            if (e.dataTransfer.files.length) {
                handleResumeUpload(e.dataTransfer.files[0]);
            }
        });
    }

    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length) {
                handleResumeUpload(e.target.files[0]);
            }
        });
    }

    // Start Interview Action
    const startBtn = document.getElementById('start-interview-btn');
    if (startBtn) {
        startBtn.addEventListener('click', async () => {
            try {
                startBtn.disabled = true;
                startBtn.innerHTML = `<div class="spinner" style="width: 20px; height: 20px; margin: 0 auto;"></div>`;
                
                const res = await fetch(`${API_BASE}/interview/start`, {
                    method: 'POST',
                    headers: getHeaders(),
                    body: JSON.stringify({ resumeText: state.resumeText })
                });

                if (!res.ok) throw new Error('Failed to start interview session');
                
                const session = await res.json();
                state.session = session;
                state.questionsAnswered = 0;
                state.answersList = [];
                state.latestFeedback = null;
                
                // Set first question from list
                if (session.questions && session.questions.length > 0) {
                    state.currentQuestion = session.questions[0];
                } else {
                    throw new Error('No interview questions generated');
                }
                
                setView('interview');
            } catch (err) {
                showToast(err.message, 'error');
                render();
            }
        });
    }

    // Recording and mic action
    const recordBtn = document.getElementById('record-btn');
    if (recordBtn) {
        recordBtn.addEventListener('click', () => {
            if (!state.isRecording) {
                startRecording();
            } else {
                stopRecording();
            }
        });
    }

    // Next Question Action
    const nextBtn = document.getElementById('next-question-btn');
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            if (state.questionsAnswered === 5) {
                fetchReport();
            } else {
                state.latestFeedback = null;
                render();
            }
        });
    }

    // Back to Dashboard Action
    const backBtn = document.getElementById('back-dashboard-btn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            state.resumeText = '';
            state.resumeFileName = '';
            state.session = null;
            state.currentQuestion = null;
            state.latestFeedback = null;
            setView('dashboard');
        });
    }
}

// Resume Upload Handler (XHR with progress indicator)
async function handleResumeUpload(file) {
    if (!file.name.endsWith('.pdf')) {
        showToast('Only PDF files are supported', 'error');
        return;
    }

    state.resumeFileName = file.name;
    const progressContainer = document.getElementById('upload-progress');
    const uploadBar = document.getElementById('upload-bar');
    const uploadPercent = document.getElementById('upload-percent');

    if (progressContainer) progressContainer.style.display = 'block';

    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/resume/upload`);
    
    // Add JWT Token if authenticated
    if (state.token) {
        xhr.setRequestHeader('Authorization', `Bearer ${state.token}`);
    }

    xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
            const percent = Math.round((e.loaded / e.total) * 100);
            if (uploadBar) uploadBar.style.width = `${percent}%`;
            if (uploadPercent) uploadPercent.textContent = `${percent}%`;
        }
    };

    xhr.onload = () => {
        if (xhr.status === 200) {
            try {
                const response = JSON.parse(xhr.responseText);
                state.resumeText = response.resumeText;
                showToast('Resume uploaded and parsed successfully!', 'success');
            } catch (err) {
                showToast('Failed to parse upload response', 'error');
            }
        } else {
            showToast('Error uploading resume file', 'error');
        }
        render();
    };

    xhr.onerror = () => {
        showToast('Network error during upload', 'error');
        render();
    };

    xhr.send(formData);
}

// Audio Recording Logic using MediaRecorder & Web Audio API Visualizer
async function startRecording() {
    state.audioChunks = [];
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        state.mediaRecorder = new MediaRecorder(stream);
        
        state.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                state.audioChunks.push(event.data);
            }
        };

        state.mediaRecorder.onstop = () => {
            const audioBlob = new Blob(state.audioChunks, { type: 'audio/wav' });
            submitVoiceAnswer(audioBlob);
        };

        state.mediaRecorder.start();
        state.isRecording = true;
        render();

        // Audio Visualizer Initialization
        setupVisualizer(stream);
    } catch (err) {
        showToast('Microphone access denied or not available', 'error');
    }
}

function stopRecording() {
    if (state.mediaRecorder && state.isRecording) {
        state.mediaRecorder.stop();
        // Stop all audio track streams to release hardware lock
        state.mediaRecorder.stream.getTracks().forEach(track => track.stop());
        state.isRecording = false;
        
        if (state.visualizerId) {
            cancelAnimationFrame(state.visualizerId);
        }
    }
}

function setupVisualizer(stream) {
    const canvas = document.getElementById('visualizer-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    
    analyser.fftSize = 256;
    source.connect(analyser);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    function draw() {
        if (!state.isRecording) return;
        state.visualizerId = requestAnimationFrame(draw);

        analyser.getByteFrequencyData(dataArray);

        ctx.fillStyle = '#090b11';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const barWidth = (canvas.width / bufferLength) * 1.5;
        let barHeight;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
            barHeight = dataArray[i] / 2;

            // Gradient bar
            const grad = ctx.createLinearGradient(0, canvas.height, 0, 0);
            grad.addColorStop(0, '#6366f1');
            grad.addColorStop(1, '#06b6d4');

            ctx.fillStyle = grad;
            ctx.fillRect(x, canvas.height - barHeight, barWidth - 2, barHeight);

            x += barWidth;
        }
    }

    draw();
}

// Submit Audio Blob to Backend
async function submitVoiceAnswer(audioBlob) {
    const loadingEl = document.getElementById('interview-loading');
    if (loadingEl) loadingEl.style.display = 'block';

    const formData = new FormData();
    // Rename to match expected parameter 'audioFile' in InterviewController
    formData.append('audioFile', audioBlob, 'answer.wav');

    try {
        const res = await fetch(`${API_BASE}/interview/${state.session.id}/questions/${state.currentQuestion.id}/submit-answer`, {
            method: 'POST',
            headers: getHeaders(null), // Empty Content-Type to let browser set boundary
            body: formData
        });

        if (!res.ok) throw new Error('Failed to evaluate answer. Try again.');

        const nextStep = await res.json();
        
        state.questionsAnswered += 1;
        state.latestFeedback = {
            score: nextStep.currentAnswer.score,
            transcript: nextStep.currentAnswer.transcript,
            feedback: nextStep.currentAnswer.feedback
        };
        
        if (!nextStep.interviewFinished && nextStep.nextQuestion) {
            state.currentQuestion = nextStep.nextQuestion;
        } else {
            state.questionsAnswered = 5; // force finished
        }
        
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        if (loadingEl) loadingEl.style.display = 'none';
        render();
    }
}

// Fetch Full Report
async function fetchReport() {
    setView('report');
    try {
        const res = await fetch(`${API_BASE}/interview/${state.session.id}/report`, {
            method: 'GET',
            headers: getHeaders()
        });

        if (!res.ok) throw new Error('Failed to load final report');

        const report = await res.json();
        state.reportData = report;
        
        // Save session details to simple history in localStorage
        const hist = JSON.parse(localStorage.getItem('interview_history') || '[]');
        hist.unshift({
            id: state.session.id,
            score: report.averageScore,
            date: new Date().toLocaleDateString()
        });
        localStorage.setItem('interview_history', JSON.stringify(hist));

    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        render();
    }
}

// Bootstrapper initialization
window.addEventListener('DOMContentLoaded', () => {
    // If token exists, direct to dashboard
    if (state.token) {
        state.currentView = 'dashboard';
    } else {
        state.currentView = 'auth';
    }
    render();
    
    // Lazy load history
    const hist = JSON.parse(localStorage.getItem('interview_history') || '[]');
    const histContainer = document.getElementById('history-container');
    if (histContainer && hist.length > 0) {
        histContainer.innerHTML = hist.map(item => `
            <div class="history-item" onclick="loadHistoricalReport(${item.id})">
                <div class="history-meta">
                    <span class="history-title">Interview Session #${item.id}</span>
                    <span class="history-date">${item.date}</span>
                </div>
                <span class="history-score">${item.score.toFixed(1)} / 10</span>
            </div>
        `).join('');
    }
});

// View history reports helper
window.loadHistoricalReport = async function(sessionId) {
    state.session = { id: sessionId };
    setView('report');
    await fetchReport();
};
