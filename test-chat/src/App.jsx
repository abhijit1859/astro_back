import { useState, useRef, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';

const DEFAULT_API = '';

export default function App() {
  const [apiUrl, setApiUrl] = useState(DEFAULT_API);
  const [phone, setPhone] = useState('+911234567890');
  const [otp, setOtp] = useState('');
  const [token, setToken] = useState(null);
  const [authCollapsed, setAuthCollapsed] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [typingText, setTypingText] = useState(null);
  const [logs, setLogs] = useState([]);
  const [logsOpen, setLogsOpen] = useState(false);

  const socketRef = useRef(null);
  const streamingRef = useRef({});
  const activeSessionRef = useRef(null);
  const tokenRef = useRef(null);
  const refreshTokenRef = useRef(null);
  const refreshingRef = useRef(false);
  const chatPanelRef = useRef(null);
  const logsEndRef = useRef(null);

  // Keep refs in sync
  useEffect(() => {
    activeSessionRef.current = activeSessionId;
  }, [activeSessionId]);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const baseUrl = useCallback(() => apiUrl.replace(/\/+$/, ''), [apiUrl]);

  const log = useCallback((msg, type = 'info') => {
    const ts = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, { ts, msg, type }]);
  }, []);

  const apiFetch = useCallback(
    async (path, opts = {}) => {
      const url = baseUrl() + '/api/v1' + path;
      const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
      if (tokenRef.current) headers['Authorization'] = 'Bearer ' + tokenRef.current;
      log(`${opts.method || 'GET'} ${path}`, 'info');
      const res = await fetch(url, { ...opts, headers });
      const data = await res.json();
      if (!res.ok) {
        log(`${res.status} ${path}: ${data.message || JSON.stringify(data)}`, 'err');
        throw new Error(data.message || `HTTP ${res.status}`);
      }
      log(`${res.status} ${path} OK`, 'ok');
      return data;
    },
    [baseUrl, log],
  );

  // Refresh access token using refresh token
  const refreshAccessToken = useCallback(async () => {
    if (refreshingRef.current || !refreshTokenRef.current) return null;
    refreshingRef.current = true;
    try {
      const url = baseUrl() + '/api/v1/auth/refresh';
      log('Refreshing access token...', 'info');
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: refreshTokenRef.current }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      const newAccess = data.data?.accessToken || data.data?.tokens?.accessToken;
      const newRefresh = data.data?.refreshToken || data.data?.tokens?.refreshToken;
      if (!newAccess) throw new Error('No accessToken in refresh response');
      setToken(newAccess);
      tokenRef.current = newAccess;
      if (newRefresh) refreshTokenRef.current = newRefresh;
      log('Token refreshed successfully', 'ok');
      return newAccess;
    } catch (e) {
      log('Token refresh failed: ' + e.message, 'err');
      return null;
    } finally {
      refreshingRef.current = false;
    }
  }, [baseUrl, log]);

  // Proactive token refresh — refresh every 12 min (before 15 min expiry)
  useEffect(() => {
    if (!token || !refreshTokenRef.current) return;
    const interval = setInterval(
      async () => {
        const newToken = await refreshAccessToken();
        if (newToken && socketRef.current) {
          log('Proactive token refresh done, socket auth updated', 'ok');
        }
      },
      12 * 60 * 1000,
    );
    return () => clearInterval(interval);
  }, [token, refreshAccessToken, log]);

  // Scroll helpers
  const scrollChat = useCallback(() => {
    if (chatPanelRef.current) chatPanelRef.current.scrollTop = chatPanelRef.current.scrollHeight;
  }, []);

  useEffect(() => {
    scrollChat();
  }, [messages, typingText, scrollChat]);
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Load sessions
  const loadSessions = useCallback(async () => {
    try {
      const data = await apiFetch('/chat/ai/sessions');
      const list = data.data || [];
      setSessions(list);
      return list;
    } catch (e) {
      log('Load sessions failed: ' + e.message, 'err');
      return [];
    }
  }, [apiFetch, log]);

  // Load messages for a session
  const loadMessages = useCallback(
    async (sessionId) => {
      try {
        const data = await apiFetch('/chat/ai/sessions/' + sessionId + '/messages');
        const msgs = data.data || [];
        const bubbles = [];
        msgs.forEach((m) => {
          if (m.role === 'system') return;
          if (m.role === 'assistant') {
            m.content
              .split('|||')
              .map((p) => p.trim())
              .filter(Boolean)
              .forEach((part) => {
                bubbles.push({ role: 'assistant', content: part });
              });
          } else {
            bubbles.push({ role: m.role, content: m.content });
          }
        });
        setMessages(bubbles);
      } catch (e) {
        log('Load messages failed: ' + e.message, 'err');
        setMessages([]);
      }
    },
    [apiFetch, log],
  );

  // Connect socket
  const connectSocket = useCallback(
    (authToken) => {
      if (socketRef.current) socketRef.current.disconnect();

      const url = baseUrl() + '/chat';
      log('Connecting socket to ' + url, 'info');
      const s = io(url, {
        auth: (cb) => cb({ token: tokenRef.current }),
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 10000,
      });
      socketRef.current = s;

      s.on('connect', () => {
        log('Socket connected (id: ' + s.id + ')', 'ok');
        setSocketConnected(true);
      });
      s.on('disconnect', (reason) => {
        log('Socket disconnected: ' + reason, 'err');
        setSocketConnected(false);
      });
      s.on('connect_error', async (err) => {
        log('Socket error: ' + err.message, 'err');
        setSocketConnected(false);
        // If auth-related error, try refreshing the token
        if (refreshTokenRef.current && !refreshingRef.current) {
          const newToken = await refreshAccessToken();
          if (newToken) {
            log('Reconnecting socket with refreshed token...', 'info');
            // tokenRef is already updated, socket.io auth callback will use it
            s.connect();
          }
        }
      });

      s.on('ai:typing', (data) => {
        log(`ai:typing [${data.sessionId?.slice(-6)}]: ${data.text}`, 'info');
        if (data.sessionId === activeSessionRef.current) {
          setTypingText(data.text || 'Thinking...');
        }
      });

      s.on('ai:chunk', (data) => {
        const sid = data.sessionId;
        log(
          `ai:chunk [${sid?.slice(-6)}] #${data.index}/${data.total}: ${data.chunk?.slice(0, 50)}...`,
          'info',
        );
        if (!streamingRef.current[sid]) streamingRef.current[sid] = {};
        streamingRef.current[sid][data.index] = data.chunk;

        if (sid === activeSessionRef.current) {
          setTypingText(null);
          // Build streaming messages from chunks
          const chunks = streamingRef.current[sid];
          const streamMsgs = Object.keys(chunks)
            .sort((a, b) => a - b)
            .map((i) => ({
              role: 'assistant',
              content: chunks[i],
              streaming: true,
              key: `stream-${sid}-${i}`,
            }));
          setMessages((prev) => {
            const base = prev.filter((m) => !m.streaming);
            return [...base, ...streamMsgs];
          });
        }
      });

      s.on('ai:done', (data) => {
        const sid = data.sessionId;
        log(`ai:done [${sid?.slice(-6)}]`, 'ok');
        setTypingText(null);
        setSending(false);

        if (sid === activeSessionRef.current) {
          // Finalize: remove streaming flag
          setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)));
        }
        delete streamingRef.current[sid];
        loadSessions();
      });
    },
    [baseUrl, log, loadSessions, refreshAccessToken],
  );

  // Auth actions
  const doSendOtp = async () => {
    if (!phone.trim()) return;
    try {
      await apiFetch('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim() }),
      });
      log('OTP sent to ' + phone, 'ok');
    } catch (e) {
      log('Send OTP failed: ' + e.message, 'err');
    }
  };

  const doVerifyOtp = async () => {
    const code = otp.trim() || '1234';
    try {
      const data = await apiFetch('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), otp: code }),
      });
      const t = data.data?.tokens?.accessToken;
      const rt = data.data?.tokens?.refreshToken;
      if (!t)
        throw new Error(
          'No accessToken in response. Got: ' + JSON.stringify(Object.keys(data.data || {})),
        );
      setToken(t);
      tokenRef.current = t;
      refreshTokenRef.current = rt || null;
      log('Login successful' + (rt ? ' (refresh token saved)' : ''), 'ok');
      setAuthCollapsed(true);
      connectSocket(t);
      const list = await loadSessions();
      if (list.length > 0) {
        const id = list[0]._id || list[0].id;
        setActiveSessionId(id);
        activeSessionRef.current = id;
        loadMessages(id);
      }
    } catch (e) {
      log('Verify OTP failed: ' + e.message, 'err');
    }
  };

  const doLogout = () => {
    setToken(null);
    tokenRef.current = null;
    refreshTokenRef.current = null;
    setActiveSessionId(null);
    activeSessionRef.current = null;
    setSessions([]);
    setMessages([]);
    setSending(false);
    setTypingText(null);
    streamingRef.current = {};
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setSocketConnected(false);
    setAuthCollapsed(false);
    log('Logged out', 'info');
  };

  // Session actions
  const selectSession = async (id) => {
    setActiveSessionId(id);
    activeSessionRef.current = id;
    await loadMessages(id);
  };

  const doNewSession = async () => {
    // Only one session allowed - this will get or create the single session
    try {
      const data = await apiFetch('/chat/ai/session', { method: 'POST' });
      const session = data.data;
      const id = session._id || session.id;
      log('Session loaded: ' + id, 'ok');
      const list = await loadSessions();
      setActiveSessionId(id);
      activeSessionRef.current = id;
      await loadMessages(id);
    } catch (e) {
      log('Session load failed: ' + e.message, 'err');
    }
  };

  const doDeleteSession = async (id) => {
    if (!confirm('Delete this session?')) return;
    try {
      await apiFetch('/chat/ai/sessions/' + id + '/delete', { method: 'POST' });
      log('Session deleted: ' + id, 'ok');
      if (activeSessionId === id) {
        setActiveSessionId(null);
        activeSessionRef.current = null;
        setMessages([]);
      }
      await loadSessions();
    } catch (e) {
      log('Delete session failed: ' + e.message, 'err');
    }
  };

  // Send message
  const doSendMessage = async () => {
    const text = inputText.trim();
    if (!text || !token || sending) return;

    setInputText('');
    setSending(true);
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setTypingText('Thinking...');

    try {
      let sid = activeSessionRef.current;
      if (!sid) {
        const sData = await apiFetch('/chat/ai/session', { method: 'POST' });
        const session = sData.data;
        sid = session._id || session.id;
        setActiveSessionId(sid);
        activeSessionRef.current = sid;
        log('Auto-created session: ' + sid, 'ok');
        await loadSessions();
      }

      await apiFetch('/chat/ai/message', {
        method: 'POST',
        body: JSON.stringify({ sessionId: sid, message: text }),
      });
      log('Message sent, awaiting stream for session ' + sid, 'info');
    } catch (e) {
      setTypingText(null);
      setSending(false);
      setMessages((prev) => [...prev, { role: 'system', content: 'Failed to send: ' + e.message }]);
      log('Send failed: ' + e.message, 'err');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      doSendMessage();
    }
  };

  return (
    <>
      {/* Header */}
      <div className="header">
        <h1>AstroApp Chat Tester</h1>
        <span className={`status-pill ${token ? 'ok' : 'err'}`}>
          {token ? 'Logged in' : 'Not logged in'}
        </span>
        <span className={`status-pill ${socketConnected ? 'ok' : 'err'}`}>
          {socketConnected ? 'Socket on' : 'Socket off'}
        </span>
        {token && (
          <button className="btn btn-ghost btn-sm" onClick={() => setAuthCollapsed((c) => !c)}>
            Auth
          </button>
        )}
      </div>

      {/* Auth bar */}
      <div className={`auth-bar ${authCollapsed ? 'collapsed' : ''}`}>
        <label>API URL</label>
        <input
          className="api-url"
          value={apiUrl}
          onChange={(e) => setApiUrl(e.target.value)}
          placeholder="http://localhost:3001"
        />
        <label>Phone</label>
        <input
          className="phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+911234567890"
        />
        <button className="btn btn-primary" onClick={doSendOtp} disabled={!!token}>
          Send OTP
        </button>
        <input
          className="otp"
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          placeholder="OTP"
        />
        <button className="btn btn-primary" onClick={doVerifyOtp} disabled={!!token}>
          Verify
        </button>
        {token && (
          <button className="btn btn-danger" onClick={doLogout}>
            Logout
          </button>
        )}
      </div>

      {/* Main layout */}
      <div className="main">
        {/* Sidebar */}
        <div className="sidebar">
          <div className="sidebar-header">
            <button
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={doNewSession}
              disabled={!token}
            >
              + New Session
            </button>
          </div>
          <div className="session-list">
            {!token && (
              <div style={{ padding: 20, textAlign: 'center', color: '#4B5563', fontSize: 13 }}>
                Login to see sessions
              </div>
            )}
            {token && sessions.length === 0 && (
              <div style={{ padding: 20, textAlign: 'center', color: '#4B5563', fontSize: 13 }}>
                No sessions yet.
                <br />
                Send a message to start!
              </div>
            )}
            {sessions.map((s) => {
              const id = s._id || s.id;
              return (
                <div
                  key={id}
                  className={`session-item ${id === activeSessionId ? 'active' : ''}`}
                  onClick={() => selectSession(id)}
                >
                  <div>
                    <div className="title">{s.title || 'New Chat'}</div>
                    <div className="meta">
                      {s.messageCount || 0} msgs &middot;{' '}
                      {s.updatedAt ? new Date(s.updatedAt).toLocaleDateString() : ''}
                    </div>
                  </div>
                  <button
                    className="del-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      doDeleteSession(id);
                    }}
                    title="Delete"
                  >
                    &times;
                  </button>
                </div>
              );
            })}
          </div>
          <div className="logs-toggle">
            <button
              className="btn btn-ghost btn-sm"
              style={{ width: '100%' }}
              onClick={() => setLogsOpen((o) => !o)}
            >
              Toggle Logs
            </button>
          </div>
          <div className={`logs-panel ${logsOpen ? 'open' : ''}`}>
            <div className="logs-panel-inner">
              {logs.map((l, i) => (
                <div key={i} className={`log-entry ${l.type}`}>
                  <span className="ts">[{l.ts}]</span> {l.msg}
                </div>
              ))}
              <div ref={logsEndRef} />
            </div>
          </div>
        </div>

        {/* Chat panel */}
        <div className="chat-panel">
          <div className="chat-messages" ref={chatPanelRef}>
            {messages.length === 0 && !typingText && (
              <div className="chat-empty">
                {token
                  ? 'No messages yet. Start the conversation!'
                  : 'Login and start chatting with AI Astrologer'}
              </div>
            )}
            {messages.map((m, i) => (
              <div key={m.key || i} className={`msg ${m.role} ${m.streaming ? 'streaming' : ''}`}>
                {m.content}
              </div>
            ))}
            {typingText && <div className="typing-indicator">{typingText}</div>}
          </div>
          <div className="input-area">
            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question..."
              disabled={!token}
            />
            <button onClick={doSendMessage} disabled={!token || sending}>
              &#10148;
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
