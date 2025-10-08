// Stagetimer Pro - Enhanced JavaScript
class StageTimerPro {
  constructor() {
    this.init();
  }

  init() {
    // Core state
    this.setupState();
    this.setupNetwork();
    this.setupKeyboardShortcuts();
    this.setupThemes();
    this.setupAudio();
    this.setupNotifications();
    this.setupSettings();
    this.setupVisibilityHandling();
    this.boot();
  }

  setupState() {
    // Timer state
    this.totalMs = 10 * 60 * 1000;
    this.remaining = this.totalMs;
    this.running = false;
    this.lastTick = 0;
    this.rafId = null;
    this.isOvertime = false;
    
    // Network state
    this.peer = null;
    this.conns = [];
    this.questions = [];
    
    // UI state - simplified
    this.timerBgColor = localStorage.getItem('stagetimer-timer-bg') || '#f3f4f6';
    this.warningTimes = [5 * 60 * 1000, 2 * 60 * 1000, 1 * 60 * 1000];
    this.warningsTriggered = new Set();
    
    // URLs and room
    this.url = new URL(location.href);
    this.room = this.url.searchParams.get('room');
    this.role = this.url.searchParams.get('role') || 'controller';
    
    if (!this.room) {
      this.room = this.generateRoomId();
      this.url.searchParams.set('room', this.room);
      this.url.searchParams.set('role', this.role);
      history.replaceState({}, '', this.url.toString());
    }
    
    this.hubId = `stagetimer-${this.room}`;
    
    // Cache DOM elements for performance
    this.cachedElements = {};
  }

  setupNetwork() {
    // Simplified network - no auto-reconnection spam
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 3;
    this.reconnectDelay = 5000;
    this.offlineMode = false;
    this.networkInitialized = false;
  }

  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Global shortcuts
      if (e.key === 'Escape') {
        this.closeAllModals();
        return;
      }
      
      // Role-specific shortcuts
      if (this.role === 'controller') {
        this.handleControllerKeys(e);
      } else if (this.role === 'presenter') {
        this.handlePresenterKeys(e);
      } else if (this.role === 'audience') {
        this.handleAudienceKeys(e);
      }
    });
    
    // Form submission shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('#msg')) {
        this.sendMessage();
      }
      if (e.key === 'Enter' && e.target.matches('#aQ')) {
        this.submitQuestion();
      }
    });
  }

  setupThemes() {
    // Apply saved timer background color
    this.applyTimerBackground(this.timerBgColor);
  }

  setupAudio() {
    this.soundEnabled = localStorage.getItem('stagetimer-sound') !== 'false';
    
    // Create audio context for beeps
    this.audioContext = null;
    this.initAudioContext();
  }

  setupNotifications() {
    this.notificationsEnabled = localStorage.getItem('stagetimer-notifications') === 'true';
    
    // Request permission if enabled
    if (this.notificationsEnabled && 'Notification' in window) {
      Notification.requestPermission();
    }
  }

  setupSettings() {
    this.showProgress = localStorage.getItem('stagetimer-progress') !== 'false';
    this.loadWarningTimes();
    this.loadSettings();
  }

  // Keyboard handlers
  handleControllerKeys(e) {
    if (e.target.matches('input, textarea')) return;
    
    switch (e.key) {
      case ' ':
        e.preventDefault();
        this.running ? this.pause() : this.start();
        break;
      case 'r':
      case 'R':
        e.preventDefault();
        this.reset();
        break;
      case 's':
      case 'S':
        e.preventDefault();
        this.start();
        break;
      case 'p':
      case 'P':
        e.preventDefault();
        this.pause();
        break;
      case 'm':
      case 'M':
        e.preventDefault();
        this.toggleMenu();
        break;
      case '1': this.setPreset(1); break;
      case '2': this.setPreset(5); break;
      case '3': this.setPreset(10); break;
      case '4': this.setPreset(15); break;
      case '5': this.setPreset(30); break;
      case '6': this.setPreset(45); break;
    }
  }

  handlePresenterKeys(e) {
    if (e.target.matches('input, textarea')) return;
    
    switch (e.key) {
      case ' ':
        e.preventDefault();
        this.toggleTimer();
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        this.toggleFullscreen();
        break;
      case 'r':
      case 'R':
        e.preventDefault();
        // Presenters can reset via network
        if (this.mainConnection && this.mainConnection.open) {
          this.mainConnection.send({ 
            type: 'presenterControl', 
            action: 'reset'
          });
        } else {
          this.reset();
        }
        break;
    }
  }

  handleAudienceKeys(e) {
    if (e.key === 'Enter' && e.ctrlKey && e.target.matches('#aQ')) {
      this.submitQuestion();
    }
  }

  // Timer functions
  start() {
    if (this.remaining <= 0) {
      this.remaining = this.totalMs;
      this.isOvertime = false;
      this.warningsTriggered.clear();
    }
    
    if (!this.running) {
      this.running = true;
      this.setStatus('Running');
      this.updateTimerClass();
      this.playSound('start');
      
      // Reset timestamp to prevent time skipping when resuming
      this.lastTick = 0;
      
      // Only controller runs the actual timer loop
      if (this.role === 'controller') {
        this.broadcast({ type: 'start', at: Date.now(), remaining: this.remaining });
        this.rafId = requestAnimationFrame((t) => this.loop(t));
      }
      
      this.updateButtons();
    }
  }

  pause() {
    if (this.running) {
      this.running = false;
      this.setStatus('Paused');
      this.updateTimerClass();
      this.playSound('pause');
      cancelAnimationFrame(this.rafId);
      
      // Only controller broadcasts pause
      if (this.role === 'controller') {
        this.broadcast({ type: 'pause', remaining: this.remaining });
      }
      
      this.updateButtons();
    }
  }

  reset() {
    this.running = false;
    this.isOvertime = false;
    this.warningsTriggered.clear();
    cancelAnimationFrame(this.rafId);
    this.remaining = this.totalMs;
    this.renderTime(this.remaining);
    this.setStatus('Ready');
    this.updateTimerClass();
    this.updateProgress();
    this.playSound('reset');
    
    // Only controller broadcasts reset
    if (this.role === 'controller') {
      this.broadcast({ type: 'reset', remaining: this.remaining });
    }
    
    this.updateButtons();
  }

  loop(timestamp) {
    if (!this.running) return;
    
    // Initialize timestamp on first run or after pause/resume
    if (!this.lastTick) this.lastTick = timestamp;
    const deltaTime = timestamp - this.lastTick;
    this.lastTick = timestamp;
    
    this.remaining -= deltaTime;
    
    // Check for overtime
    if (this.remaining <= 0 && !this.isOvertime) {
      this.remaining = 0;
      this.isOvertime = true;
      this.setStatus('OVERTIME!');
      this.playSound('overtime');
      this.showNotification('Timer Completed!', 'The timer has reached zero.');
      this.broadcast({ type: 'overtime' });
    } else if (this.remaining < 0) {
      // Continue in overtime
      this.remaining = Math.abs(this.remaining);
    }
    
    // Only update UI every 5 frames to dramatically reduce lag (12fps instead of 60fps)
    this.frameCount = (this.frameCount || 0) + 1;
    if (this.frameCount % 5 === 0) {
      this.checkWarnings();
      this.renderTime(this.remaining);
      this.updateTimerClass();
      this.updateProgress();
    }
    
    // Throttle broadcasts to every 250ms to reduce network load
    if (this.role === 'controller') {
      const now = Date.now();
      if (!this.lastBroadcast || now - this.lastBroadcast > 250) {
        this.broadcast({ 
          type: 'timeUpdate', 
          remaining: this.remaining, 
          isOvertime: this.isOvertime 
        });
        this.lastBroadcast = now;
      }
    }
    
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  checkWarnings() {
    if (this.isOvertime) return;
    
    for (let i = 0; i < this.warningTimes.length; i++) {
      const warningTime = this.warningTimes[i];
      if (this.remaining <= warningTime && !this.warningsTriggered.has(i)) {
        this.warningsTriggered.add(i);
        const minutes = Math.floor(warningTime / 60000);
        this.playSound('warning');
        this.showNotification(`${minutes} Minute Warning`, `${minutes} minute(s) remaining.`);
        this.broadcast({ type: 'warning', minutes });
        break;
      }
    }
  }

  // Enhanced UI functions - ultra-optimized to prevent lag
  renderTime(ms) {
    const isNegative = this.isOvertime && ms > 0;
    const absMs = Math.abs(ms);
    const minutes = Math.floor(absMs / 60000);
    const seconds = Math.floor((absMs % 60000) / 1000);
    
    const timeString = `${isNegative ? '-' : ''}${this.fmt(minutes)}:${this.fmt(seconds)}`;
    
    // Always try to find the element fresh
    const timeElement = this.$('#time');
    
    // Update if we have an element and time changed
    if (timeElement && this.lastTimeString !== timeString) {
      timeElement.textContent = timeString;
      
      // Only toggle class if state changed
      const shouldShowOvertime = isNegative;
      if (timeElement.classList.contains('overtime') !== shouldShowOvertime) {
        timeElement.classList.toggle('overtime', shouldShowOvertime);
      }
      
      this.lastTimeString = timeString;
    }
  }

  updateTimerClass() {
    if (!this.timerElement) {
      this.timerElement = this.$('.timer');
    }
    
    if (!this.timerElement) return;
    
    // Build new state
    const newState = {
      overtime: this.isOvertime,
      running: this.running && !this.isOvertime,
      warning: this.running && !this.isOvertime && this.remaining <= this.warningTimes[1] && this.remaining > this.warningTimes[2],
      danger: this.running && !this.isOvertime && this.remaining <= this.warningTimes[2]
    };
    
    // Only update if state actually changed
    const stateKey = JSON.stringify(newState);
    if (this.lastTimerStateKey !== stateKey) {
      // Batch DOM updates
      if (window.requestIdleCallback) {
        window.requestIdleCallback(() => {
          if (this.timerElement) {
            this.timerElement.classList.toggle('overtime', newState.overtime);
            this.timerElement.classList.toggle('running', newState.running);
            this.timerElement.classList.toggle('warning', newState.warning);
            this.timerElement.classList.toggle('danger', newState.danger);
          }
        });
      } else {
        this.timerElement.classList.toggle('overtime', newState.overtime);
        this.timerElement.classList.toggle('running', newState.running);
        this.timerElement.classList.toggle('warning', newState.warning);
        this.timerElement.classList.toggle('danger', newState.danger);
      }
      
      this.lastTimerStateKey = stateKey;
    }
  }

  updateProgress() {
    if (!this.showProgress) return;
    
    if (!this.progressBar) {
      this.progressBar = this.$('#progressBar');
      this.progressFill = this.$('#progressFill');
    }
    
    if (this.progressBar && this.progressFill) {
      const shouldShow = this.running || this.isOvertime;
      
      // Only update visibility if changed
      if (this.progressBar.classList.contains('show') !== shouldShow) {
        this.progressBar.classList.toggle('show', shouldShow);
      }
      
      // Calculate and update width only if changed
      let width;
      if (this.isOvertime) {
        width = '100%';
      } else {
        const percentage = Math.max(0, Math.min(100, ((this.totalMs - this.remaining) / this.totalMs) * 100));
        width = `${percentage}%`;
      }
      
      // Use requestIdleCallback for non-critical progress updates
      if (this.progressFill.style.width !== width) {
        if (window.requestIdleCallback) {
          window.requestIdleCallback(() => {
            if (this.progressFill) {
              this.progressFill.style.width = width;
            }
          });
        } else {
          this.progressFill.style.width = width;
        }
      }
    }
  }

  updateButtons() {
    // Cache button elements and only update when state changes
    if (!this.startBtn) {
      this.startBtn = this.$('#start');
      this.pauseBtn = this.$('#pause');
      this.resetBtn = this.$('#reset');
    }
    
    const shouldDisableStart = this.running;
    const shouldDisablePause = !this.running;
    
    // Batch button updates
    if (window.requestIdleCallback) {
      window.requestIdleCallback(() => {
        if (this.startBtn && this.startBtn.disabled !== shouldDisableStart) {
          this.startBtn.disabled = shouldDisableStart;
        }
        if (this.pauseBtn && this.pauseBtn.disabled !== shouldDisablePause) {
          this.pauseBtn.disabled = shouldDisablePause;
        }
        if (this.resetBtn && this.resetBtn.disabled !== false) {
          this.resetBtn.disabled = false;
        }
      });
    } else {
      if (this.startBtn && this.startBtn.disabled !== shouldDisableStart) {
        this.startBtn.disabled = shouldDisableStart;
      }
      if (this.pauseBtn && this.pauseBtn.disabled !== shouldDisablePause) {
        this.pauseBtn.disabled = shouldDisablePause;
      }
      if (this.resetBtn && this.resetBtn.disabled !== false) {
        this.resetBtn.disabled = false;
      }
    }
  }

  // Audio system
  initAudioContext() {
    if (!this.soundEnabled) return;
    
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn('Audio not supported');
    }
  }

  playSound(type) {
    if (!this.soundEnabled || !this.audioContext) return;
    
    const frequencies = {
      start: [800, 600],
      pause: [600, 400],
      reset: [400, 600],
      warning: [1000, 800, 1000],
      overtime: [400, 600, 400, 600, 400]
    };
    
    const sequence = frequencies[type] || [800];
    this.playToneSequence(sequence);
  }

  playToneSequence(frequencies) {
    frequencies.forEach((freq, index) => {
      setTimeout(() => {
        this.playTone(freq, 0.1);
      }, index * 150);
    });
  }

  playTone(frequency, duration) {
    if (!this.audioContext) return;
    
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);
    
    oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);
    
    oscillator.start(this.audioContext.currentTime);
    oscillator.stop(this.audioContext.currentTime + duration);
  }

  // Notification system
  showNotification(title, body) {
    if (this.notificationsEnabled && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, {
        body,
        icon: '/favicon.ico',
        silent: false
      });
    }
    
    // Always show toast
    this.toast(title);
  }

  toast(message, type = 'info') {
    const toast = this.$('#toast');
    if (!toast) return;
    
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.classList.add('show');
    
    setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  // Simplified theme system - timer background only
  applyTimerBackground(color) {
    this.timerBgColor = color;
    localStorage.setItem('stagetimer-timer-bg', color);
    
    // Apply to all timer elements
    const timers = this.$$('.timer');
    timers.forEach(timer => {
      timer.style.background = color;
      timer.style.setProperty('--timer-bg-custom', color);
    });
  }

  setupTimerColorPicker() {
    const colorPicker = this.$('#timerColorPicker');
    if (colorPicker) {
      colorPicker.value = this.timerBgColor;
      colorPicker.onchange = () => {
        this.applyTimerBackground(colorPicker.value);
        this.toast('Timer color updated!', 'success');
      };
    }
  }

  // Enhanced preset system
  setPreset(minutes) {
    this.totalMs = minutes * 60 * 1000;
    this.remaining = this.totalMs;
    this.clearElementCache(); // Clear cache to ensure fresh elements
    this.renderTime(this.remaining);
    this.updateProgress();
    this.broadcast({ type: 'setTotal', totalMs: this.totalMs, remaining: this.remaining });
    this.toast(`Timer set to ${minutes} minutes`);
  }

  addTime(minutes) {
    this.totalMs += minutes * 60 * 1000;
    this.remaining += minutes * 60 * 1000;
    this.renderTime(this.remaining);
    this.updateProgress();
    this.broadcast({ type: 'setTotal', totalMs: this.totalMs, remaining: this.remaining });
    this.toast(`Added ${minutes} minutes`);
  }

  // Network functions - fixed synchronization
  initNetwork() {
    if (this.networkInitialized) return;
    this.networkInitialized = true;
    
    try {
      if (this.role === 'controller') {
        this.peer = new Peer(this.hubId);
        this.peer.on('open', () => {
          this.online(true);
          this.reconnectAttempts = 0;
        });
        this.peer.on('connection', (conn) => this.setupConnection(conn));
      } else {
        // Non-controllers connect to the hub
        this.peer = new Peer();
        this.peer.on('open', () => {
          const conn = this.peer.connect(this.hubId, { reliable: true });
          conn.on('open', () => {
            this.setupConnection(conn, true);
            conn.send({ type: 'hello', role: this.role });
            this.online(true);
          });
          conn.on('error', () => {
            this.online(false);
          });
        });
      }
      
      this.peer.on('error', (error) => this.handleNetworkError(error));
      this.peer.on('disconnected', () => {
        if (this.peer && !this.peer.destroyed) {
          this.online(false);
        }
      });
      
    } catch (error) {
      console.warn('PeerJS not available:', error);
      this.online(false);
      this.offlineMode = true;
    }
  }

  setupConnection(conn, isOutgoing = false) {
    if (this.role === 'controller') {
      this.conns.push(conn);
      this.online(true);
      
      // Send current state immediately to new connections
      const state = {
        type: 'state',
        totalMs: this.totalMs,
        remaining: this.remaining,
        running: this.running,
        isOvertime: this.isOvertime
      };
      
      setTimeout(() => {
        if (conn.open) {
          conn.send(state);
        }
      }, 100);
    } else {
      // Store connection for non-controllers
      this.mainConnection = conn;
    }
    
    conn.on('data', (data) => this.handleMessage(data));
    conn.on('close', () => {
      if (this.role === 'controller') {
        this.conns = this.conns.filter(c => c !== conn);
        this.online(!!this.conns.length);
      } else {
        this.mainConnection = null;
        this.online(false);
      }
    });
    
    conn.on('error', (error) => {
      console.error('Connection error:', error);
    });
  }

  handleNetworkError(error) {
    console.warn('Network error:', error.type);
    this.online(false);
    
    // Only show error toast for controller role, and only after first few attempts
    if (this.role === 'controller' && this.reconnectAttempts > 1) {
      this.toast('Network connection issues', 'warning');
    }
    
    // Less aggressive reconnection
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      setTimeout(() => {
        if (!this.peer || this.peer.destroyed) {
          this.networkInitialized = false;
          this.initNetwork();
        }
      }, this.reconnectDelay);
    } else {
      this.offlineMode = true;
      if (this.role === 'controller') {
        this.toast('Working in offline mode', 'info');
      }
    }
  }

  handleDisconnection() {
    // Only update UI if we actually had a connection
    if (this.reconnectAttempts > 0) {
      this.online(false);
    }
  }

  broadcast(data) {
    if (this.role !== 'controller') return;
    
    data.room = this.room;
    data.timestamp = Date.now();
    
    for (const conn of this.conns) {
      try {
        if (conn.open) {
          conn.send(data);
        }
      } catch (error) {
        console.error('Broadcast error:', error);
      }
    }
  }

  handleMessage(data) {
    if (this.role === 'controller' && data.type === 'hello') {
      // Send current state to new connection
      const state = {
        type: 'state',
        totalMs: this.totalMs,
        remaining: this.remaining,
        running: this.running,
        isOvertime: this.isOvertime
      };
      
      // Find the connection that just sent hello
      const conn = this.conns[this.conns.length - 1];
      if (conn && conn.open) {
        setTimeout(() => conn.send(state), 50);
      }
      return;
    }
    
    if (this.role === 'controller' && data.type === 'requestState') {
      // Send current state when requested (e.g., when tab becomes visible)
      const state = {
        type: 'state',
        totalMs: this.totalMs,
        remaining: this.remaining,
        running: this.running,
        isOvertime: this.isOvertime
      };
      
      // Send to all connections
      this.broadcast(state);
      return;
    }
    
    if (this.role === 'controller' && data.type === 'presenterControl') {
      // Handle presenter control commands
      if (data.action === 'start' && !this.running) {
        this.start();
      } else if (data.action === 'pause' && this.running) {
        this.pause();
      } else if (data.action === 'reset') {
        this.reset();
      }
      return;
    }
    
    if (this.role === 'controller' && data.type === 'question') {
      this.questions.push(data.question);
      this.renderQuestions();
      this.broadcast({ type: 'questionList', list: this.questions });
      this.toast('New question received!');
      return;
    }
    
    if (this.role !== 'controller') {
      this.handleRemoteCommand(data);
    }
  }

  handleRemoteCommand(data) {
    switch (data.type) {
      case 'state':
        this.totalMs = data.totalMs;
        this.remaining = data.remaining;
        this.running = data.running;
        this.isOvertime = data.isOvertime || false;
        this.renderTime(this.remaining);
        this.setStatus(this.running ? 'Running' : 'Ready');
        this.updateTimerClass();
        this.updateProgress();
        break;
        
      case 'setTotal':
        this.totalMs = data.totalMs;
        this.remaining = data.remaining || data.totalMs;
        this.renderTime(this.remaining);
        this.updateProgress();
        this.updateTimerClass();
        break;
        
      case 'start':
        this.remaining = data.remaining;
        this.running = true;
        this.lastTick = 0; // Reset timestamp to prevent time skipping
        this.setStatus('Running');
        this.updateTimerClass();
        this.updateButtons();
        cancelAnimationFrame(this.rafId);
        // Start local timer for real-time updates when tab becomes inactive
        this.startLocalTimer();
        this.playSound('start');
        break;
        
      case 'pause':
        this.running = false;
        this.remaining = data.remaining; // Sync remaining time on pause
        this.setStatus('Paused');
        this.updateTimerClass();
        this.updateButtons();
        this.renderTime(this.remaining); // Update display immediately
        cancelAnimationFrame(this.rafId);
        this.stopLocalTimer();
        this.playSound('pause');
        break;
        
      case 'reset':
        this.running = false;
        this.isOvertime = false;
        this.remaining = data.remaining;
        this.renderTime(this.remaining);
        this.setStatus('Ready');
        this.updateTimerClass();
        this.updateProgress();
        this.stopLocalTimer();
        this.playSound('reset');
        break;
        
      case 'timeUpdate':
        // Receive real-time updates from controller - only if we're not the controller
        if (this.role !== 'controller') {
          this.lastNetworkUpdate = Date.now();
          this.remaining = data.remaining;
          this.isOvertime = data.isOvertime;
          this.renderTime(this.remaining);
          this.updateTimerClass();
          this.updateProgress();
          
          // Update local timer reference point
          if (this.running) {
            this.localTimerStart = Date.now();
            this.localTimerRemaining = this.remaining;
          }
        }
        break;
        
      case 'overtime':
        this.isOvertime = true;
        this.setStatus('OVERTIME!');
        this.updateTimerClass();
        this.playSound('overtime');
        break;
        
      case 'message':
        if (this.role === 'presenter') {
          this.showSpeakerMessage(data.text);
        }
        break;
        
      case 'questionList':
        this.renderQuestions(data.list);
        break;
    }
  }

  // View functions
  controllerView() {
    const root = this.$('#root');
    root.className = 'wrap';
    root.innerHTML = this.header() + `
      <div class="card panel stack">
        <div class="row" style="justify-content: space-between; align-items: center;">
          <h1 class="h1">🎛️ Controller</h1>
          <button id="settingsBtn" class="btn ghost">⚙️ Settings</button>
        </div>
        
        <div class="grid two">
          <div class="stack">
            <label>📝 Event Title</label>
            <input id="title" class="input" placeholder="Keynote – Morning Session"/>

            <!-- Quick Presets -->
            <div class="stack">
              <label>⚡ Quick Presets</label>
              <div class="preset-grid">
                <button class="preset-btn" onclick="app.setPreset(1)">1 min</button>
                <button class="preset-btn" onclick="app.setPreset(5)">5 min</button>
                <button class="preset-btn" onclick="app.setPreset(10)">10 min</button>
                <button class="preset-btn" onclick="app.setPreset(15)">15 min</button>
                <button class="preset-btn" onclick="app.setPreset(30)">30 min</button>
                <button class="preset-btn" onclick="app.setPreset(45)">45 min</button>
              </div>
            </div>

            <div class="row" style="gap:16px">
              <div class="stack" style="flex:1 1 240px;min-width:240px">
                <label>⏱️ Custom Time (mm:ss)</label>
                <div class="row">
                  <input id="mm" class="input mini-input" value="10"/>
                  <span style="font-weight:600">:</span>
                  <input id="ss" class="input mini-input" value="00"/>
                  <button id="preset5" class="btn ghost">+5m</button>
                  <button id="preset10" class="btn ghost">+10m</button>
                </div>
              </div>
              
              <div class="stack" style="flex:1 1 240px;min-width:240px">
                <label>🎮 Controls</label>
                <div class="row">
                  <button id="start" class="btn good">▶️ Start</button>
                  <button id="pause" class="btn warn">⏸️ Pause</button>
                  <button id="reset" class="btn danger">🔄 Reset</button>
                </div>
              </div>
            </div>

            <!-- Timer Color Picker -->
            <div class="stack">
              <label>🎨 Timer Background Color</label>
              <div class="row">
                <input type="color" id="timerColorPicker" value="${this.timerBgColor}" style="width:60px;height:40px;border:1px solid var(--border);border-radius:8px;cursor:pointer;">
                <button onclick="app.applyTimerBackground('#f3f4f6')" class="btn ghost">Reset</button>
              </div>
            </div>

            <!-- Time Adjustment -->
            <div class="stack">
              <label>⏰ Adjust Time</label>
              <div class="row">
                <button onclick="app.addTime(-5)" class="btn ghost">-5m</button>
                <button onclick="app.addTime(-1)" class="btn ghost">-1m</button>
                <button onclick="app.addTime(1)" class="btn ghost">+1m</button>
                <button onclick="app.addTime(5)" class="btn ghost">+5m</button>
              </div>
            </div>

            <div class="stack">
              <label>💬 Message to Presenter</label>
              <div class="row">
                <input id="msg" class="input" placeholder="Wrap up in 30 seconds..."/>
                <button id="sendMsg" class="btn">📤 Send</button>
              </div>
            </div>

            ${this.renderQuestionsSection()}
          </div>
          
          <div class="stack">
            <div class="timer" onclick="app.toggleTimer()" style="background: var(--timer-bg-custom, var(--timer-bg));">
              <div style="text-align:center">
                <div id="time" class="time">${this.fmt(Math.floor(this.remaining / 60000))}:${this.fmt(Math.floor((this.remaining % 60000) / 1000))}</div>
                <div id="status" class="status">Ready</div>
              </div>
            </div>
            
            <div class="row">
              <a class="btn ghost" href="${this.linkFor('presenter')}" target="_blank">🎯 Presenter</a>
              <a class="btn ghost" href="${this.linkFor('audience')}" target="_blank">❓ Audience</a>
            </div>
            
            <div class="row">
              <span class="muted">Press Space to start/pause • R to reset</span>
            </div>
          </div>
        </div>
      </div>`;
      
    this.clearElementCache(); // Clear cache after DOM change
    this.wireController();
    this.setupMenu();
    
    // Initialize timer display and apply background color
    this.renderTime(this.remaining);
    this.setStatus('Ready');
    this.applyTimerBackground(this.timerBgColor);
    this.updateButtons();
    this.setupTimerColorPicker();
  }

  presenterView() {
    document.body.style.background = 'var(--bg)';
    const root = this.$('#root');
    root.className = 'presenter-wrap';
    root.innerHTML = `
      <div class="presenter-timer">
        <div class="timer" onclick="app.toggleTimer()" style="min-height:70vh;background: var(--timer-bg-custom, var(--timer-bg));">
          <div style="text-align:center">
            <div id="time" class="time" style="font-size:clamp(72px,20vw,280px)">${this.fmt(Math.floor(this.remaining / 60000))}:${this.fmt(Math.floor((this.remaining % 60000) / 1000))}</div>
            <div id="status" class="status">Ready — Click to start/pause • F for fullscreen • R to reset</div>
          </div>
        </div>
      </div>`;
      
    this.clearElementCache(); // Clear cache after DOM change
    this.setupMenu();
    
    // Initialize timer display and apply background color
    this.renderTime(this.remaining);
    this.setStatus('Ready');
    this.applyTimerBackground(this.timerBgColor);
    
    // Start local timer if already running
    if (this.running && this.role !== 'controller') {
      this.startLocalTimer();
    }
  }

  audienceView() {
    const root = this.$('#root');
    root.className = 'wrap';
    root.innerHTML = this.header() + `
      <div class="card panel stack" style="max-width:720px;margin:0 auto">
        <h1 class="h1">❓ Ask a Question</h1>
        <p class="muted">Room: <b>${this.room}</b></p>
        
        <label>👤 Your Name (Optional)</label>
        <input id="aName" class="input" placeholder="Enter your name..."/>
        
        <label>💭 Your Question</label>
        <textarea id="aQ" rows="4" class="input" placeholder="What would you like to ask?"></textarea>
        
        <div class="row">
          <button id="sendQ" class="btn">📤 Submit Question</button>
          <span class="muted">Press Ctrl+Enter to submit</span>
        </div>
        
        <div class="muted" style="font-size:12px;text-align:center;margin-top:16px">
          Your question will be sent to the presenter anonymously
        </div>
      </div>`;
      
    this.clearElementCache(); // Clear cache after DOM change
    this.wireAudience();
    this.setupMenu();
  }

  // Utility functions
  // Simplified DOM utilities for better performance with caching
  $(selector, parent = document) {
    // Use cache for frequently accessed elements
    const cacheKey = `${parent === document ? 'doc' : 'elem'}_${selector}`;
    if (this.cachedElements[cacheKey]) {
      return this.cachedElements[cacheKey];
    }
    
    const element = parent.querySelector(selector);
    
    // Cache elements that are accessed frequently
    if (selector.includes('#time') || selector.includes('.timer') || 
        selector.includes('#progressBar') || selector.includes('#start') || 
        selector.includes('#pause') || selector.includes('#reset')) {
      this.cachedElements[cacheKey] = element;
    }
    
    return element;
  }

  $$(selector, parent = document) {
    return Array.from(parent.querySelectorAll(selector));
  }

  // Cached element access for performance
  getCachedElement(selector) {
    if (!this.cachedElements[selector]) {
      this.cachedElements[selector] = this.$(selector);
    }
    return this.cachedElements[selector];
  }

  // Clear cache when DOM changes
  clearElementCache() {
    this.cachedElements = {};
  }

  fmt(num) {
    return num.toString().padStart(2, '0');
  }

  generateRoomId(length = 8) {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    return Array.from(crypto.getRandomValues(new Uint8Array(length)))
      .map(x => chars[x % chars.length])
      .join('');
  }

  linkFor(role) {
    const base = location.origin + location.pathname;
    return `${base}?room=${this.room}&role=${role}`;
  }

  // Enhanced UI helpers
  setStatus(status) {
    const el = this.$('#status');
    if (el) el.textContent = status;
  }

  online(isOnline) {
    // Cache the network status element
    if (!this.netElement) {
      this.netElement = this.$('#net');
    }
    
    if (this.netElement) {
      const dot = `<span style="width:8px;height:8px;border-radius:999px;background:${isOnline ? '#16a34a' : '#777'};display:inline-block"></span>`;
      let text;
      
      if (isOnline) {
        text = this.role === 'controller' ? `${this.conns.length} connected` : 'connected';
      } else {
        text = this.role === 'controller' ? 'waiting for connections' : 'not connected';
      }
      
      const newContent = `${dot} ${text}`;
      if (this.lastNetContent !== newContent) {
        this.netElement.innerHTML = newContent;
        this.lastNetContent = newContent;
      }
    }
  }

  toggleTimer() {
    if (this.role === 'presenter') {
      // Presenters can now control the timer via network
      if (this.mainConnection && this.mainConnection.open) {
        const action = this.running ? 'pause' : 'start';
        this.mainConnection.send({ 
          type: 'presenterControl', 
          action: action,
          remaining: this.remaining 
        });
      } else {
        // Fallback to local control if not connected
        this.running ? this.pause() : this.start();
      }
    }
  }

  toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen();
    }
  }

  toggleMenu() {
    const drawer = this.$('#drawer');
    drawer.classList.toggle('show');
  }

  closeAllModals() {
    this.$$('.modal, .drawer').forEach(el => {
      el.classList.remove('show');
    });
  }

  // Component renderers
  header() {
    return `
      <header>
        <div class="logo">
          <div class="name">⏱️ Stagetimer Pro</div>
        </div>
        <div class="statusbar">
          <span id="net" class="pill">📡 offline</span>
          <span class="pill">🏠 Room: <b>${this.room}</b></span>
          <button id="menuBtn" class="menuBtn" aria-label="Open menu">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
      </header>`;
  }

  

  renderQuestionsSection() {
    return `
      <div class="card panel stack">
        <div class="row" style="justify-content:space-between;align-items:center">
          <strong>❓ Audience Questions</strong>
          <button id="clearQuestions" class="btn ghost">🗑️ Clear</button>
        </div>
        <div id="qList" class="list"></div>
      </div>`;
  }

  // Event handlers
  wireController() {
    this.setupMenu();
    this.updateButtons();
    
    // Timer color picker
    this.setupTimerColorPicker();
    
    // Preset buttons
    this.$('#preset5').onclick = () => this.addTime(5);
    this.$('#preset10').onclick = () => this.addTime(10);
    
    // Control buttons
    this.$('#start').onclick = () => this.start();
    this.$('#pause').onclick = () => this.pause();
    this.$('#reset').onclick = () => this.reset();
    
    // Time inputs - debounced for performance
    let timeoutId;
    const recalc = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        const mm = parseInt(this.$('#mm').value || '0');
        const ss = parseInt(this.$('#ss').value || '0');
        this.totalMs = (mm * 60 + ss) * 1000;
        this.remaining = this.totalMs;
        this.renderTime(this.remaining);
        this.updateProgress();
        this.broadcast({ type: 'setTotal', totalMs: this.totalMs, remaining: this.remaining });
      }, 300);
    };
    
    this.$('#mm').oninput = recalc;
    this.$('#ss').oninput = recalc;
    
    // Message sending
    this.$('#sendMsg').onclick = () => this.sendMessage();
    
    // Settings
    this.$('#settingsBtn').onclick = () => this.toggleSettings();
    
    // Questions
    this.$('#clearQuestions').onclick = () => this.clearQuestions();
    
    // Render components
    this.renderLinks();
    this.drawQR(this.$('#qrPresenter'), this.linkFor('presenter'));
    this.drawQR(this.$('#qrAudience'), this.linkFor('audience'));
    this.renderQuestions();
    
    // Apply timer background color
    this.applyTimerBackground(this.timerBgColor);
  }

  wireAudience() {
    this.$('#sendQ').onclick = () => this.submitQuestion();
  }

  setupMenu() {
    const drawer = this.$('#drawer');
    const scrim = this.$('.scrim', drawer);
    const menuBtn = this.$('#menuBtn');
    const closeBtn = this.$('#closeDrawer');
    const xBtn = this.$('#xClose');
    
    const open = () => {
      drawer.classList.add('show');
      drawer.setAttribute('aria-hidden', 'false');
    };
    
    const close = () => {
      drawer.classList.remove('show');
      drawer.setAttribute('aria-hidden', 'true');
    };
    
    if (menuBtn) menuBtn.onclick = open;
    if (closeBtn) closeBtn.onclick = close;
    if (xBtn) xBtn.onclick = close;
    if (scrim) scrim.onclick = close;
    
    // Navigation buttons
    const presenterBtn = this.$('#gotoPresenter');
    const audienceBtn = this.$('#gotoAudience');
    const controllerBtn = this.$('#gotoController');
    
    if (presenterBtn) {
      presenterBtn.onclick = () => window.open(this.linkFor('presenter'), '_blank', 'noopener');
    }
    if (audienceBtn) {
      audienceBtn.onclick = () => window.open(this.linkFor('audience'), '_blank', 'noopener');
    }
    if (controllerBtn) {
      controllerBtn.onclick = () => window.open(this.linkFor('controller'), '_blank', 'noopener');
    }
    
    // Share links in drawer
    this.renderDrawerLinks();
  }

  renderLinks() {
    const container = this.$('#links');
    if (!container) return;
    
    const links = [
      ['🎛️ Controller', this.linkFor('controller')],
      ['🎯 Presenter View', this.linkFor('presenter')],
      ['❓ Audience Q&A', this.linkFor('audience')]
    ];
    
    container.innerHTML = '';
    
    links.forEach(([title, url]) => {
      const item = document.createElement('div');
      item.className = 'item';
      item.innerHTML = `
        <div class="row" style="justify-content:space-between;gap:12px;align-items:flex-start">
          <div style="min-width:0">
            <strong>${title}</strong>
            <div class="muted url" style="font-size:12px">${url}</div>
          </div>
          <button class="btn ghost" data-copy="${url}">📋 Copy</button>
        </div>`;
      container.appendChild(item);
    });
    
    container.onclick = (e) => {
      const btn = e.target.closest('[data-copy]');
      if (btn) {
        navigator.clipboard.writeText(btn.dataset.copy);
        this.toast('Link copied!', 'success');
      }
    };
    
    const copyAllBtn = this.$('#copyAll');
    if (copyAllBtn) {
      copyAllBtn.onclick = () => {
        const text = links.map(([title, url]) => `${title}: ${url}`).join('\n');
        navigator.clipboard.writeText(text);
        this.toast('All links copied!', 'success');
      };
    }
  }

  renderDrawerLinks() {
    const container = this.$('#drawerLinks');
    if (!container) return;
    
    const links = [
      ['🎯 Presenter', this.linkFor('presenter')],
      ['❓ Audience', this.linkFor('audience')],
      ['🎛️ Controller', this.linkFor('controller')]
    ];
    
    container.innerHTML = '';
    
    links.forEach(([title, url]) => {
      const item = document.createElement('div');
      item.className = 'item';
      item.innerHTML = `
        <div class="row" style="justify-content:space-between;gap:8px;align-items:flex-start">
          <div style="min-width:0">
            <strong>${title}</strong>
            <div class="muted url" style="font-size:11px">${url}</div>
          </div>
          <button class="btn ghost" data-copy="${url}">📋</button>
        </div>`;
      container.appendChild(item);
    });
    
    container.onclick = (e) => {
      const btn = e.target.closest('[data-copy]');
      if (btn) {
        navigator.clipboard.writeText(btn.dataset.copy);
        this.toast('Link copied!', 'success');
      }
    };
  }

  renderQuestions(list = null) {
    const container = this.$('#qList');
    if (!container) return;
    
    const questions = list || this.questions;
    container.innerHTML = '';
    
    if (questions.length === 0) {
      container.innerHTML = '<div class="muted" style="text-align:center;padding:20px;">No questions yet</div>';
      return;
    }
    
    questions.forEach((q, index) => {
      const item = document.createElement('div');
      item.className = 'item';
      item.innerHTML = `
        <div class="row" style="justify-content:space-between;gap:12px">
          <div style="min-width:0">
            <strong>${q.name || 'Anonymous'}</strong>
            <div class="muted" style="font-size:13px;margin-top:4px">${q.text}</div>
            <div class="muted" style="font-size:11px;margin-top:4px">
              ${new Date(q.at).toLocaleTimeString()}
            </div>
          </div>
          <div class="row">
            <button class="btn ghost" data-show="${index}">📺 Show</button>
            <button class="btn ghost" data-remove="${index}">🗑️</button>
          </div>
        </div>`;
      container.appendChild(item);
    });
    
    container.onclick = (e) => {
      const showBtn = e.target.closest('[data-show]');
      const removeBtn = e.target.closest('[data-remove]');
      
      if (showBtn) {
        const index = parseInt(showBtn.dataset.show);
        const question = questions[index];
        this.broadcast({ type: 'message', text: `Q: ${question.text}` });
        this.toast('Question sent to presenter!', 'success');
      }
      
      if (removeBtn) {
        const index = parseInt(removeBtn.dataset.remove);
        this.questions.splice(index, 1);
        this.renderQuestions();
        this.broadcast({ type: 'questionList', list: this.questions });
      }
    };
  }

  drawQR(element, text) {
    if (!element) return;
    element.innerHTML = '';
    element.appendChild(QR.make(text));
  }

  sendMessage() {
    const input = this.$('#msg');
    if (!input) return;
    
    const message = input.value.trim();
    if (!message) return;
    
    this.broadcast({ type: 'message', text: message });
    input.value = '';
    this.toast('Message sent!', 'success');
  }

  submitQuestion() {
    const nameInput = this.$('#aName');
    const questionInput = this.$('#aQ');
    
    if (!questionInput) return;
    
    const question = {
      name: nameInput ? nameInput.value.trim() : '',
      text: questionInput.value.trim(),
      at: Date.now()
    };
    
    if (!question.text) {
      this.toast('Please enter a question.', 'warning');
      return;
    }
    
    // Use the main connection for non-controllers
    if (this.mainConnection && this.mainConnection.open) {
      this.mainConnection.send({ type: 'question', question });
      questionInput.value = '';
      if (nameInput) nameInput.value = '';
      this.toast('Question submitted!', 'success');
    } else {
      this.toast('Not connected to session', 'error');
    }
  }

  showSpeakerMessage(text) {
    const popup = this.$('#speakerPop');
    const textEl = this.$('#speakerText');
    
    if (popup && textEl) {
      textEl.textContent = text;
      popup.style.display = 'grid';
      
      // Auto-hide after 5 seconds
      setTimeout(() => {
        popup.style.display = 'none';
      }, 5000);
    }
    
    const closeBtn = this.$('#closeSpeaker');
    if (closeBtn) {
      closeBtn.onclick = () => popup.style.display = 'none';
    }
  }

  clearQuestions() {
    this.questions = [];
    this.renderQuestions();
    this.broadcast({ type: 'questionList', list: this.questions });
    this.toast('Questions cleared', 'success');
  }

  toggleSettings() {
    const panel = this.$('#settingsPanel');
    if (panel) {
      panel.classList.toggle('show');
    }
  }

  loadSettings() {
    // Load settings from localStorage
    const soundEnabled = this.$('#soundEnabled');
    const browserNotifications = this.$('#browserNotifications');
    const showProgress = this.$('#showProgress');
    
    if (soundEnabled) soundEnabled.checked = this.soundEnabled;
    if (browserNotifications) browserNotifications.checked = this.notificationsEnabled;
    if (showProgress) showProgress.checked = this.showProgress;
    
    // Warning times
    const warning1 = this.$('#warning1');
    const warning2 = this.$('#warning2');
    const warning3 = this.$('#warning3');
    
    if (warning1) warning1.value = Math.floor(this.warningTimes[0] / 60000);
    if (warning2) warning2.value = Math.floor(this.warningTimes[1] / 60000);
    if (warning3) warning3.value = Math.floor(this.warningTimes[2] / 60000);
    
    // Setup event listeners
    this.setupSettingsListeners();
  }

  setupSettingsListeners() {
    const closeBtn = this.$('#closeSettings');
    if (closeBtn) {
      closeBtn.onclick = () => this.toggleSettings();
    }
    
    const soundEnabled = this.$('#soundEnabled');
    if (soundEnabled) {
      soundEnabled.onchange = () => {
        this.soundEnabled = soundEnabled.checked;
        localStorage.setItem('stagetimer-sound', this.soundEnabled);
        if (this.soundEnabled) this.initAudioContext();
      };
    }
    
    const browserNotifications = this.$('#browserNotifications');
    if (browserNotifications) {
      browserNotifications.onchange = () => {
        this.notificationsEnabled = browserNotifications.checked;
        localStorage.setItem('stagetimer-notifications', this.notificationsEnabled);
        if (this.notificationsEnabled && 'Notification' in window) {
          Notification.requestPermission();
        }
      };
    }
    
    const showProgress = this.$('#showProgress');
    if (showProgress) {
      showProgress.onchange = () => {
        this.showProgress = showProgress.checked;
        localStorage.setItem('stagetimer-progress', this.showProgress);
        this.updateProgress();
      };
    }
    
    // Warning time inputs
    const warningInputs = ['#warning1', '#warning2', '#warning3'];
    warningInputs.forEach((selector, index) => {
      const input = this.$(selector);
      if (input) {
        input.onchange = () => {
          const minutes = parseInt(input.value) || 1;
          this.warningTimes[index] = minutes * 60 * 1000;
          this.saveWarningTimes();
        };
      }
    });
  }

  loadWarningTimes() {
    const saved = localStorage.getItem('stagetimer-warnings');
    if (saved) {
      try {
        this.warningTimes = JSON.parse(saved);
      } catch (e) {
        console.warn('Failed to load warning times');
      }
    }
  }

  saveWarningTimes() {
    localStorage.setItem('stagetimer-warnings', JSON.stringify(this.warningTimes));
  }

  // Performance optimization utilities
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func.apply(this, args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  throttle(func, limit) {
    let inThrottle;
    return function() {
      const args = arguments;
      const context = this;
      if (!inThrottle) {
        func.apply(context, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    }
  }

  // Optimized DOM operations
  batchDOMUpdates(updates) {
    if (window.requestIdleCallback) {
      window.requestIdleCallback(() => {
        updates.forEach(update => update());
      });
    } else {
      updates.forEach(update => update());
    }
  }

  // Local timer for non-controller views to maintain real-time updates
  startLocalTimer() {
    if (this.role === 'controller') return; // Only for non-controllers
    
    this.stopLocalTimer(); // Clear any existing timer
    this.localTimerStart = Date.now();
    this.localTimerRemaining = this.remaining;
    
    // Use setInterval instead of requestAnimationFrame for background compatibility
    this.localTimerInterval = setInterval(() => {
      if (this.running && !this.isOvertime) {
        const elapsed = Date.now() - this.localTimerStart;
        const newRemaining = Math.max(0, this.localTimerRemaining - elapsed);
        
        // Only update if we don't have recent network data
        const timeSinceLastUpdate = Date.now() - (this.lastNetworkUpdate || 0);
        if (timeSinceLastUpdate > 500) { // If no network update for 500ms, use local timer
          this.remaining = newRemaining;
          this.renderTime(this.remaining);
          
          // Check for overtime locally
          if (this.remaining <= 0 && !this.isOvertime) {
            this.isOvertime = true;
            this.setStatus('OVERTIME!');
            this.updateTimerClass();
            this.playSound('overtime');
          }
        }
      }
    }, 100); // Update every 100ms for smooth countdown
  }
  
  stopLocalTimer() {
    if (this.localTimerInterval) {
      clearInterval(this.localTimerInterval);
      this.localTimerInterval = null;
    }
  }
  
  // Handle visibility changes to ensure updates when tab becomes active
  setupVisibilityHandling() {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.role !== 'controller') {
        // Tab became visible - request fresh state from controller
        if (this.mainConnection && this.mainConnection.open) {
          this.mainConnection.send({ type: 'requestState' });
        }
      }
    });
    
    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
      this.destroy();
    });
  }

  boot() {
    // Determine view based on role
    if (this.role === 'controller') {
      this.controllerView();
      // Controllers start networking immediately but with delay for UX
      setTimeout(() => this.initNetwork(), 500);
    } else if (this.role === 'presenter') {
      this.presenterView();
      // Presenters need networking to sync with controller
      setTimeout(() => this.initNetwork(), 500);
    } else if (this.role === 'audience') {
      this.audienceView();
      // Audience needs networking for questions
      setTimeout(() => this.initNetwork(), 500);
    }
    
    this.renderTime(this.remaining);
    this.setStatus('Ready');
    this.updateProgress();
    this.loadSettings();
    
    // Show welcome message
    if (this.role === 'controller') {
      setTimeout(() => {
        this.toast('Welcome to Stagetimer Pro! Press Space to start/pause.', 'success');
      }, 1000);
    }
  }

  // Cleanup method
  destroy() {
    this.stopLocalTimer();
    cancelAnimationFrame(this.rafId);
    if (this.peer && !this.peer.destroyed) {
      this.peer.destroy();
    }
  }
}

// Initialize the app
const app = new StageTimerPro();
