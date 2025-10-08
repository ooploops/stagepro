# ⏱️ Stage Timer Pro

A modern, real-time presentation timer with multi-device synchronization, perfect for conferences, presentations, and events.

## ✨ Features

### 🎛️ **Controller Mode**
- **Real-time timer control** - Start, pause, reset with keyboard shortcuts
- **Quick presets** - 1, 5, 10, 15, 30, 45 minute buttons
- **Custom time setting** - Set precise minutes and seconds
- **Time adjustment** - Add/subtract time on the fly
- **Timer customization** - Change background colors
- **Presenter messaging** - Send messages directly to presenter
- **Audience Q&A management** - Review and display questions
- **Multi-device sync** - All connected devices update in real-time

### 🎯 **Presenter Mode**
- **Full-screen timer display** - Large, clear countdown for audiences
- **Real-time updates** - Works even when tab is in background
- **Visual warnings** - Color changes for time warnings and overtime
- **Presenter controls** - Click to start/pause, keyboard shortcuts
- **Speaker messages** - Receive messages from controller
- **Fullscreen support** - F key for distraction-free presentation

### ❓ **Audience Mode**
- **Question submission** - Anonymous or named questions
- **Real-time sync** - Questions appear instantly on controller
- **Simple interface** - Easy to use on any device

### 🔧 **Advanced Features**
- **Offline mode** - Works without internet connection
- **Performance optimized** - Smooth animations, minimal lag
- **Responsive design** - Works on desktop, tablet, and mobile
- **Audio notifications** - Customizable sound alerts
- **Browser notifications** - System notifications for warnings
- **Progress bar** - Visual progress indicator
- **Keyboard shortcuts** - Full keyboard control
- **QR code sharing** - Easy device connection
- **Room-based sessions** - Multiple timers for different events

## 🚀 Quick Start

### Option 1: Direct File Usage
1. Download all files to a folder
2. Open `index.html` in any modern web browser
3. The timer will automatically create a unique room and start in Controller mode

### Option 2: Web Server
1. Serve the files from any web server (Apache, Nginx, or simple HTTP server)
2. Access via `http://your-server/index.html`
3. Share the generated room URLs with other devices

## 📱 Multi-Device Setup

### 1. Start the Controller
- Open `index.html` in your browser
- You'll see the controller interface with timer controls
- Note the **Room ID** displayed at the top

### 2. Connect Presenter Display
- Click **"🎯 Presenter"** button or scan the QR code
- Opens presenter view with large timer display
- Automatically syncs with controller

### 3. Share with Audience
- Click **"❓ Audience"** button or share QR code
- Audience members can submit questions
- Questions appear in real-time on controller

### 4. Room URLs
All devices connect using URLs like:
```
https://your-domain.com/index.html?room=abc12345&role=controller
https://your-domain.com/index.html?room=abc12345&role=presenter  
https://your-domain.com/index.html?room=abc12345&role=audience
```

## ⌨️ Keyboard Shortcuts

### Controller Mode
- **Space** - Start/Pause timer
- **R** - Reset timer
- **S** - Start timer
- **P** - Pause timer
- **M** - Open menu
- **1-6** - Quick presets (1min, 5min, 10min, 15min, 30min, 45min)
- **Esc** - Close modals/menus

### Presenter Mode
- **Space** - Start/Pause timer (if connected to controller)
- **F** - Toggle fullscreen
- **R** - Reset timer (if connected to controller)
- **Esc** - Close modals

### Audience Mode
- **Ctrl+Enter** - Submit question

## 🎨 Customization

### Timer Appearance
- **Background Color** - Use color picker in controller
- **Warning Times** - Configure 3 warning thresholds
- **Progress Bar** - Toggle progress bar visibility

### Audio Settings
- **Sound Notifications** - Enable/disable audio alerts
- **Browser Notifications** - System notifications for warnings

### Warning System
- **First Warning** - Default: 5 minutes remaining (green → yellow)
- **Second Warning** - Default: 2 minutes remaining (yellow → orange)
- **Final Warning** - Default: 1 minute remaining (orange → red)
- **Overtime** - Timer turns red and shows negative time

## 🔧 Technical Requirements

### Browser Support
- **Chrome/Edge** - Full support (recommended)
- **Firefox** - Full support
- **Safari** - Full support
- **Mobile browsers** - Full support

### Network Requirements
- **Internet connection** - Required for multi-device sync
- **WebRTC support** - For real-time communication
- **Local network** - Works on same WiFi network
- **Offline mode** - Single device usage without internet

## 📂 File Structure

```
Stage Timer/
├── index.html              # Main HTML file
├── app.js                   # Core JavaScript application
├── styles.css               # Styling and animations
├── qr-generator.js          # QR code generation
└── README.md               # This documentation
```

## 🚀 Deployment Options

### 1. Static Web Hosting
Upload all files to any static hosting service:
- **GitHub Pages** - Free hosting for public repos
- **Netlify** - Drag and drop deployment
- **Vercel** - Git-based deployment
- **Firebase Hosting** - Google's hosting platform

### 2. Self-Hosted
Run on your own server:
```bash
# Simple Python server
python -m http.server 8000

# Node.js server
npx http-server

# Apache/Nginx
# Copy files to web root directory
```

### 3. Local Development
```bash
# Clone or download files
cd stage-timer
python -m http.server 8000
# Open http://localhost:8000 in browser
```

## 🎯 Use Cases

### Conference Presentations
- **Keynote speakers** - Large timer display for audience
- **Session management** - Multiple rooms with different timers
- **Q&A sessions** - Collect questions from audience

### Educational Settings
- **Classroom presentations** - Students can submit questions
- **Exam timing** - Visual countdown for tests
- **Group activities** - Time management for exercises

### Corporate Events
- **Board meetings** - Keep presentations on schedule
- **Team meetings** - Time-boxed discussions
- **Training sessions** - Workshop time management

### Live Events
- **Webinars** - Online presentation timing
- **Workshops** - Activity time management
- **Conferences** - Speaker time limits

## 🔧 Troubleshooting

### Connection Issues
- **"Not connected"** - Check internet connection
- **"Offline mode"** - Refresh page or check network
- **Devices not syncing** - Ensure same room ID

### Performance Issues
- **Slow animations** - Close other browser tabs
- **Timer lag** - Refresh page or restart browser
- **Memory issues** - Clear browser cache

### Audio Issues
- **No sound** - Check browser audio permissions
- **Audio context error** - Click somewhere on page first
- **Notifications not working** - Allow browser notifications

### Display Issues
- **Timer not showing** - Refresh page
- **Wrong time format** - Check browser timezone
- **Fullscreen problems** - Use F11 or F key

## 🛡️ Privacy & Security

### Data Handling
- **No data storage** - All data stays in browser
- **Temporary rooms** - Room IDs expire when browser closes  
- **Anonymous questions** - No personal data required
- **Local processing** - No server-side data processing

### Network Security
- **WebRTC encryption** - Peer-to-peer encrypted communication
- **No external tracking** - No analytics or tracking scripts
- **Local execution** - Runs entirely in browser

## 🔄 Updates & Maintenance

### Version Control
- Check release notes for new features
- Backup your customizations before updating
- Test in development environment first

### Performance Monitoring
- Monitor browser console for errors
- Check network connectivity for multi-device setups
- Regular browser cache clearing recommended

## 📞 Support

### Common Solutions
1. **Refresh the page** - Solves most issues
2. **Check browser console** - Look for error messages
3. **Test with single device** - Isolate network issues
4. **Try different browser** - Browser compatibility check

### Reporting Issues
When reporting problems, include:
- Browser name and version
- Device type (desktop/mobile)
- Room ID (if relevant)
- Steps to reproduce
- Console error messages

## 📄 License

This project is open source and available under the MIT License.

## 🎉 Credits

Built with modern web technologies:
- **PeerJS** - WebRTC peer-to-peer communication
- **Vanilla JavaScript** - No framework dependencies
- **CSS Grid/Flexbox** - Responsive layouts
- **Web APIs** - Fullscreen, Notifications, Audio

---

**Stage Timer Pro** - Making presentations run on time, beautifully. ⏱️✨
