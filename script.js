/* ==========================================================================
   Projectile Simulator - Script Logic
   STEM Physics simulation with interactive aim, levels, and particle FX
   ========================================================================== */

// --- Game Configurations & Constants ---
const GRAVITY = 220;           // Gravity in pixels/second^2
const BALL_RADIUS = 10;
const CANNON_BASE_X = 80;
const CANNON_BASE_Y = 470;     // Standard ground level is Y=480, pivot is 470
const CANNON_LENGTH = 65;
const GROUND_Y = 490;
const MAX_AMMO = 3;            // User specified: 3 shots per level

// Fireworks Palette
const FIREWORK_COLORS = ['#06b6d4', '#f43f5e', '#f59e0b', '#10b981', '#a855f7', '#ec4899', '#f97316'];

// --- Level Design Definitions ---
const LEVELS = [
    {
        id: 1,
        name: "ด่าน 1: เป้าหมายบนพื้น (ง่าย)",
        target: { x: 800, y: 466, radius: 24, moving: false }, // resting on ground Y=490 (466 + 24 = 490)
        obstacle: null,
        description: "ปรับมุมยิงเป้าหมายที่ตั้งอยู่บนพื้นหญ้าตรงหน้า"
    },
    {
        id: 2,
        name: "ด่าน 2: เป้าหมายบนอากาศ (ปานกลาง)",
        target: { x: 850, y: 220, radius: 20, moving: false }, // high up in the air
        obstacle: null,
        description: "เป้าหมายลอยสูงขึ้น ปรับมุมชันขึ้นเพื่อโค้งกระสุนเข้าหาเป้าหมาย"
    },
    {
        id: 3,
        name: "ด่าน 3: อ้อมหลังสิ่งกีดขวาง (ยาก)",
        target: { x: 820, y: 466, radius: 20, moving: false }, // on ground behind wall
        obstacle: { x: 450, y: 200, width: 40, height: 290 },  // Wall block
        description: "เป้าหมายหลบอยู่หลังสิ่งกีดขวาง ยิงข้ามผ่านขอบบนของกำแพง"
    }
];

// --- State Variables ---
let currentLevelIndex = 0;
let angleDegrees = 45;
let launchSpeed = 390;          // Mutable initial velocity (v₀) in pixels/second (default: 65 m/s * 6 = 390)
let score = 0;                  // Total running score
let scoreAtLevelStart = 0;      // Score checkpoints for resetting on level failure
let ammoRemaining = MAX_AMMO;   // Remaining shots for current level
let isVictoryState = false;     // Triggered when completing the last level

// Physics objects
let activeBall = null;        // Currently active flying projectile
let pastPaths = [];           // Historical paths of shots { points: [{x,y}], color }
let particles = [];           // Hit / spark particles
let targetState = null;       // Current target details

// Victory Fireworks objects
let fwRockets = [];           // Flying fireworks rockets
let fwSparks = [];            // Bursting firework sparks
let fwSpawnTimer = 0;         // Timer to launch consecutive fireworks

// Canvas Setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// DOM Elements
const appContainer = document.querySelector('.app-container');
const angleSlider = document.getElementById('angleSlider');
const angleVal = document.getElementById('angleVal');
const velocitySlider = document.getElementById('velocitySlider');
const velocityVal = document.getElementById('velocityVal');
const hudAngle = document.getElementById('hudAngle');
const hudVelocity = document.getElementById('hudVelocity');
const hudDistance = document.getElementById('hudDistance');
const hudMaxHeight = document.getElementById('hudMaxHeight');
const shootBtn = document.getElementById('shootBtn');
const clearPathsBtn = document.getElementById('clearPathsBtn');
const levelBadge = document.getElementById('levelBadge');
const scoreBadge = document.getElementById('scoreBadge');
const levelClearedOverlay = document.getElementById('levelClearedOverlay');
const levelFailedOverlay = document.getElementById('levelFailedOverlay');
const gameCompleteOverlay = document.getElementById('gameCompleteOverlay');
const nextLevelBtn = document.getElementById('nextLevelBtn');
const retryLevelBtn = document.getElementById('retryLevelBtn');
const restartGameBtn = document.getElementById('restartGameBtn');
const winMessage = document.getElementById('winMessage');
const statShots = document.getElementById('statShots');
const statAccuracy = document.getElementById('statAccuracy');
const finalScore = document.getElementById('finalScore');

// --- Initialization ---
function init() {
    loadLevel(0);
    setupEventListeners();
    
    // Start Game Loop
    let lastTime = 0;
    function loop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        const dt = (timestamp - lastTime) / 1000;
        
        // Cap dt to prevent huge jumps when tab is inactive
        update(Math.min(dt, 0.1));
        render();
        
        lastTime = timestamp;
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
}

// --- Load Level State ---
function loadLevel(index) {
    currentLevelIndex = index;
    const lvl = LEVELS[currentLevelIndex];
    
    // Setup Level State
    ammoRemaining = MAX_AMMO;
    activeBall = null;
    pastPaths = [];
    particles = [];
    isVictoryState = false;
    
    // Lock in the score at level start
    score = scoreAtLevelStart;
    scoreBadge.textContent = score;
    
    targetState = { ...lvl.target };
    
    // Reset Controls to Level Defaults
    angleDegrees = 45;
    angleSlider.value = 45;
    angleVal.textContent = '45°';
    hudAngle.textContent = '45°';
    
    launchSpeed = 390; // Default speed: 65 m/s (390 px/s)
    velocitySlider.value = 65;
    velocityVal.textContent = '65 m/s';
    hudVelocity.textContent = '65 m/s';
    
    // Update HTML UI
    levelBadge.textContent = `ด่าน ${lvl.id}`;
    levelClearedOverlay.classList.remove('active');
    levelFailedOverlay.classList.remove('active');
    gameCompleteOverlay.classList.remove('active');
    appContainer.classList.remove('victory-active');
    
    // Clear fireworks arrays
    fwRockets = [];
    fwSparks = [];
    
    // Update ammo dots
    updateAmmoUI();
    
    // Reset HUD metrics
    hudDistance.textContent = '0.0 m';
    hudMaxHeight.textContent = '0.0 m';
}

// --- Update Ammo Dot UI ---
function updateAmmoUI() {
    const ammoDotsContainer = document.getElementById('hudAmmo');
    if (!ammoDotsContainer) return;
    
    ammoDotsContainer.innerHTML = '';
    for (let i = 0; i < MAX_AMMO; i++) {
        const dot = document.createElement('span');
        dot.className = 'ammo-dot';
        if (i < ammoRemaining) {
            dot.classList.add('active');
        } else {
            dot.classList.add('spent');
        }
        ammoDotsContainer.appendChild(dot);
    }
}

// --- Event Handlers Setup ---
function setupEventListeners() {
    // Slider Aiming (Angle)
    angleSlider.addEventListener('input', (e) => {
        angleDegrees = parseInt(e.target.value);
        updateAngleUI();
    });

    // Slider Velocity (Speed)
    velocitySlider.addEventListener('input', (e) => {
        const mps = parseInt(e.target.value);
        velocityVal.textContent = `${mps} m/s`;
        hudVelocity.textContent = `${mps} m/s`;
        launchSpeed = mps * 6; // conversion scale
    });

    // Shoot Button
    shootBtn.addEventListener('click', () => {
        fireProjectile();
    });

    // Clear Paths Button
    clearPathsBtn.addEventListener('click', () => {
        pastPaths = [];
    });

    // Next Level Modal Button
    nextLevelBtn.addEventListener('click', () => {
        if (currentLevelIndex + 1 < LEVELS.length) {
            // Lock in the score earned from clearing this level before loading next
            scoreAtLevelStart = score;
            loadLevel(currentLevelIndex + 1);
        } else {
            triggerVictoryCelebration();
        }
    });

    // Retry Level Modal Button
    retryLevelBtn.addEventListener('click', () => {
        // Reset current level (resets score contribution to scoreAtLevelStart)
        loadLevel(currentLevelIndex);
    });

    // Restart Button
    restartGameBtn.addEventListener('click', () => {
        score = 0;
        scoreAtLevelStart = 0;
        loadLevel(0);
    });

    // Interactive Canvas Mouse Aiming
    let isAiming = false;

    function handleAim(clientX, clientY) {
        // Only allow aiming if ball is not flying and game is active
        if (activeBall || isVictoryState ||
            levelClearedOverlay.classList.contains('active') || 
            levelFailedOverlay.classList.contains('active') ||
            gameCompleteOverlay.classList.contains('active')) {
            return;
        }

        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const mx = (clientX - rect.left) * scaleX;
        const my = (clientY - rect.top) * scaleY;
        
        const dx = mx - CANNON_BASE_X;
        const dy = CANNON_BASE_Y - my; // Invert Y
        
        let rad = Math.atan2(dy, dx);
        let deg = Math.round(rad * (180 / Math.PI));
        
        // Restrict to 0-90 degrees
        if (deg < 0) deg = 0;
        if (deg > 90) deg = 90;
        
        angleDegrees = deg;
        angleSlider.value = deg;
        updateAngleUI();
    }

    canvas.addEventListener('mousedown', (e) => {
        isAiming = true;
        handleAim(e.clientX, e.clientY);
    });

    window.addEventListener('mousemove', (e) => {
        if (isAiming) {
            handleAim(e.clientX, e.clientY);
        }
    });

    window.addEventListener('mouseup', () => {
        isAiming = false;
    });

    // Touch support for tablets/phones
    canvas.addEventListener('touchstart', (e) => {
        isAiming = true;
        if (e.touches.length > 0) {
            handleAim(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
        if (isAiming && e.touches.length > 0) {
            handleAim(e.touches[0].clientX, e.touches[0].clientY);
        }
    }, { passive: true });

    canvas.addEventListener('touchend', () => {
        isAiming = false;
    });
}

function updateAngleUI() {
    angleVal.textContent = `${angleDegrees}°`;
    hudAngle.textContent = `${angleDegrees}°`;
}

// --- Shoot Command ---
function fireProjectile() {
    // Prevent double firing, firing with 0 ammo, or firing when modals are active
    if (activeBall || ammoRemaining <= 0 || isVictoryState) return;
    if (levelClearedOverlay.classList.contains('active') || 
        levelFailedOverlay.classList.contains('active') ||
        gameCompleteOverlay.classList.contains('active')) {
        return;
    }

    // Spend one bullet
    ammoRemaining--;
    updateAmmoUI();

    const rad = angleDegrees * (Math.PI / 180);
    
    // Initial position at muzzle end of cannon barrel
    const muzzleX = CANNON_BASE_X + CANNON_LENGTH * Math.cos(rad);
    const muzzleY = CANNON_BASE_Y - CANNON_LENGTH * Math.sin(rad);

    activeBall = {
        x: muzzleX,
        y: muzzleY,
        vx: launchSpeed * Math.cos(rad),
        vy: -launchSpeed * Math.sin(rad),
        trail: [],
        maxHeight: muzzleY
    };
    
    // Spawn spark particles at muzzle
    createSparks(muzzleX, muzzleY, '#06b6d4', 8);
}

// --- Spawn Particle Sparks ---
function createSparks(x, y, color, count = 15) {
    for (let i = 0; i < count; i++) {
        const speed = 50 + Math.random() * 150;
        const angle = Math.random() * Math.PI * 2;
        particles.push({
            x: x,
            y: y,
            vx: speed * Math.cos(angle),
            vy: speed * Math.sin(angle),
            radius: 2 + Math.random() * 3,
            color: color,
            alpha: 1,
            life: 0.5 + Math.random() * 0.5 // lifetime in seconds
        });
    }
}

// --- Firework Launch Helper ---
function spawnFireworkRocket() {
    const x = 150 + Math.random() * (canvas.width - 300);
    const y = canvas.height; // start at bottom
    const targetY = 80 + Math.random() * 200; // explode height
    const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
    
    // Initial velocity up
    const vy = -380 - Math.random() * 120;
    const vx = -40 + Math.random() * 80;
    
    fwRockets.push({ x, y, vx, vy, color, targetY });
}

// --- Firework Explosion Trigger ---
function explodeFirework(x, y, color) {
    const sparkCount = 65 + Math.floor(Math.random() * 20);
    for (let i = 0; i < sparkCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 160;
        
        fwSparks.push({
            x: x,
            y: y,
            vx: speed * Math.cos(angle),
            vy: speed * Math.sin(angle),
            color: color,
            alpha: 1.0,
            decay: 0.014 + Math.random() * 0.014,
            size: 1.5 + Math.random() * 2.2
        });
    }
}

// --- Update Logic ---
function update(dt) {
    // 1. Check if Victory fireworks are running
    if (isVictoryState) {
        // Spawn scheduler
        fwSpawnTimer -= dt;
        if (fwSpawnTimer <= 0) {
            spawnFireworkRocket();
            fwSpawnTimer = 0.6 + Math.random() * 0.7;
        }

        // Update Rockets
        for (let i = fwRockets.length - 1; i >= 0; i--) {
            const r = fwRockets[i];
            r.x += r.vx * dt;
            r.y += r.vy * dt;
            r.vy += 80 * dt;

            // explode when slowed down at peak or reaching target height
            if (r.vy >= 0 || r.y <= r.targetY) {
                explodeFirework(r.x, r.y, r.color);
                fwRockets.splice(i, 1);
            }
        }

        // Update Sparks
        for (let i = fwSparks.length - 1; i >= 0; i--) {
            const s = fwSparks[i];
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.vy += 90 * dt;
            
            s.vx *= 0.95;
            s.vy *= 0.95;

            s.alpha -= s.decay;

            if (s.alpha <= 0) {
                fwSparks.splice(i, 1);
            }
        }
        return;
    }

    // 2. Normal Gameplay Update
    if (activeBall) {
        // Record trail points
        activeBall.trail.push({ x: activeBall.x, y: activeBall.y });
        if (activeBall.trail.length > 100) activeBall.trail.shift();

        // Standard kinematics
        activeBall.x += activeBall.vx * dt;
        activeBall.y += activeBall.vy * dt;
        activeBall.vy += GRAVITY * dt;

        // Keep track of highest peak reached
        if (activeBall.y < activeBall.maxHeight) {
            activeBall.maxHeight = activeBall.y;
        }

        // Live HUD updates
        const currentDistance = (activeBall.x - CANNON_BASE_X) / 6; // scale factor
        const currentMaxHeight = (CANNON_BASE_Y - activeBall.maxHeight) / 6;
        hudDistance.textContent = `${Math.max(0, currentDistance).toFixed(1)} m`;
        hudMaxHeight.textContent = `${Math.max(0, currentMaxHeight).toFixed(1)} m`;

        // Check Collisions
        let hitSomething = false;
        
        // Ground Collision
        if (activeBall.y >= GROUND_Y) {
            activeBall.y = GROUND_Y;
            createSparks(activeBall.x, activeBall.y, '#64748b', 10);
            hitSomething = true;
        }
        
        // Obstacle Collision
        const lvl = LEVELS[currentLevelIndex];
        if (lvl.obstacle) {
            const obs = lvl.obstacle;
            if (activeBall.x >= obs.x && activeBall.x <= obs.x + obs.width &&
                activeBall.y >= obs.y && activeBall.y <= obs.y + obs.height) {
                createSparks(activeBall.x, activeBall.y, '#ef4444', 15);
                hitSomething = true;
            }
        }

        // Out of Bounds checks
        if (activeBall.x < 0 || activeBall.x > canvas.width) {
            hitSomething = true;
        }

        // Target Collision
        const dx = activeBall.x - targetState.x;
        const dy = activeBall.y - targetState.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist <= BALL_RADIUS + targetState.radius) {
            // TARGET HIT! Success!
            createSparks(targetState.x, targetState.y, '#f59e0b', 35);
            handleLevelCleared();
            return;
        }

        // If hit ground, obstacle or went offscreen, save trail and deactivate
        if (hitSomething) {
            pastPaths.push({
                points: [...activeBall.trail, { x: activeBall.x, y: activeBall.y }],
                color: 'rgba(148, 163, 184, 0.25)'
            });
            activeBall = null;

            // Check if ammo is depleted and ball is gone
            if (ammoRemaining === 0) {
                handleLevelFailed();
            }
        }
    }

    // Update active gameplay particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        p.alpha = Math.max(0, p.life);
        
        if (p.life <= 0) {
            particles.splice(i, 1);
        }
    }
}

// --- Level Success Trigger ---
function handleLevelCleared() {
    activeBall = null;
    
    // Add 100 points
    score += 100;
    scoreBadge.textContent = score;

    // Check if this was the last level
    if (currentLevelIndex === LEVELS.length - 1) {
        setTimeout(() => {
            triggerVictoryCelebration();
        }, 500);
        return;
    }
    
    // Normal level success card
    const shotsUsed = MAX_AMMO - ammoRemaining;
    const accuracy = Math.round((1 / shotsUsed) * 100);
    
    statShots.textContent = shotsUsed;
    statAccuracy.textContent = `${accuracy}%`;
    winMessage.textContent = `ชนะด่าน ${LEVELS[currentLevelIndex].id}!`;
    
    setTimeout(() => {
        levelClearedOverlay.classList.add('active');
    }, 400);
}

// --- Level Failure Trigger ---
function handleLevelFailed() {
    activeBall = null;
    
    setTimeout(() => {
        levelFailedOverlay.classList.add('active');
    }, 400);
}

// --- Trigger Victory Celebration State ---
function triggerVictoryCelebration() {
    isVictoryState = true;
    
    // Hide game interfaces via CSS transition
    appContainer.classList.add('victory-active');
    
    // Set score badge in modal
    finalScore.textContent = score;
    
    // Open Complete Overlay
    gameCompleteOverlay.classList.add('active');
    
    // Prime immediate rockets
    fwSpawnTimer = 0;
    for (let i = 0; i < 3; i++) {
        setTimeout(spawnFireworkRocket, i * 250);
    }
}

// --- Rendering Loop ---
function render() {
    // 1. Victory Render Screen (Pure black + Colorful Fireworks)
    if (isVictoryState) {
        ctx.fillStyle = 'rgba(9, 13, 22, 0.16)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw Rockets
        for (let r of fwRockets) {
            ctx.save();
            ctx.fillStyle = r.color;
            ctx.shadowBlur = 10;
            ctx.shadowColor = r.color;
            ctx.beginPath();
            ctx.arc(r.x, r.y, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Draw Sparks
        for (let s of fwSparks) {
            ctx.save();
            ctx.globalAlpha = s.alpha;
            ctx.fillStyle = s.color;
            ctx.shadowBlur = 8;
            ctx.shadowColor = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        return;
    }

    // 2. Normal Gameplay Rendering
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Grid Lines
    drawGrid();

    // Draw Obstacles
    const lvl = LEVELS[currentLevelIndex];
    if (lvl.obstacle) {
        drawObstacle(lvl.obstacle);
    }

    // Draw Target
    if (targetState) {
        drawTarget(targetState);
    }

    // Draw Ground
    drawGround();

    // Draw Trajectory Prediction (when ball is not flying and ammo is left)
    if (!activeBall && ammoRemaining > 0 &&
        !levelClearedOverlay.classList.contains('active') &&
        !levelFailedOverlay.classList.contains('active')) {
        drawPrediction();
    }

    // Draw Past Shot Trails
    drawPastTrails();

    // Draw Cannon
    drawCannon();

    // Draw Active Projectile
    if (activeBall) {
        drawProjectile(activeBall);
    }

    // Draw Particles
    drawParticles();
}

// --- Sub-draw methods ---

function drawGrid() {
    ctx.strokeStyle = 'rgba(32, 46, 76, 0.15)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    
    // Vertical gridlines
    for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    
    // Horizontal gridlines
    for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

function drawGround() {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);
    
    ctx.strokeStyle = '#202e4c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(canvas.width, GROUND_Y);
    ctx.stroke();
}

function drawObstacle(obs) {
    const gradient = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.width, obs.y + obs.height);
    gradient.addColorStop(0, '#1e293b');
    gradient.addColorStop(1, '#0f172a');
    ctx.fillStyle = gradient;
    ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
    
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 4;
    ctx.shadowColor = 'rgba(244, 63, 94, 0.4)';
    ctx.strokeRect(obs.x, obs.y, obs.width, obs.height);
    
    ctx.shadowBlur = 0;
}

function drawTarget(target) {
    const pulseFactor = 2 + Math.abs(Math.sin(Date.now() / 250)) * 4;
    
    ctx.shadowBlur = 8 + pulseFactor;
    ctx.shadowColor = 'rgba(245, 158, 11, 0.6)';
    
    // Ring 1 (Outer - Gold)
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
    ctx.fill();

    // Ring 2 (Inner Dark)
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0b0f19';
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius * 0.65, 0, Math.PI * 2);
    ctx.fill();

    // Ring 3 (Bulls-eye)
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    
    // Support pole
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(target.x, target.y + target.radius);
    ctx.lineTo(target.x, GROUND_Y);
    ctx.stroke();
}

function drawCannon() {
    const rad = angleDegrees * (Math.PI / 180);

    ctx.save();
    ctx.translate(CANNON_BASE_X, CANNON_BASE_Y);
    ctx.rotate(-rad);

    const barrelGrad = ctx.createLinearGradient(0, -12, CANNON_LENGTH, 12);
    barrelGrad.addColorStop(0, '#1e293b');
    barrelGrad.addColorStop(0.5, '#38bdf8');
    barrelGrad.addColorStop(1, '#0284c7');

    ctx.fillStyle = barrelGrad;
    ctx.shadowBlur = 6;
    ctx.shadowColor = 'rgba(6, 182, 212, 0.4)';
    ctx.fillRect(0, -12, CANNON_LENGTH, 24);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(CANNON_LENGTH - 4, -13, 4, 26);
    
    ctx.restore();

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(CANNON_BASE_X, CANNON_BASE_Y, 26, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.arc(CANNON_BASE_X, CANNON_BASE_Y, 6, 0, Math.PI * 2);
    ctx.fill();
}

function drawProjectile(ball) {
    if (ball.trail.length > 1) {
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ball.trail[0].x, ball.trail[0].y);
        for (let pt of ball.trail) {
            ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
    }

    ctx.shadowBlur = 10;
    ctx.shadowColor = '#06b6d4';

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
}

function drawPrediction() {
    const rad = angleDegrees * (Math.PI / 180);
    const muzzleX = CANNON_BASE_X + CANNON_LENGTH * Math.cos(rad);
    const muzzleY = CANNON_BASE_Y - CANNON_LENGTH * Math.sin(rad);

    let x = muzzleX;
    let y = muzzleY;
    let vx = launchSpeed * Math.cos(rad);
    let vy = -launchSpeed * Math.sin(rad);

    ctx.strokeStyle = 'rgba(6, 182, 212, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y);

    const stepDt = 0.05;
    const lvl = LEVELS[currentLevelIndex];

    for (let t = 0; t < 3; t += stepDt) {
        x += vx * stepDt;
        y += vy * stepDt;
        vy += GRAVITY * stepDt;

        ctx.lineTo(x, y);

        if (y >= GROUND_Y) {
            break;
        }

        if (lvl.obstacle) {
            const obs = lvl.obstacle;
            if (x >= obs.x && x <= obs.x + obs.width && y >= obs.y && y <= obs.y + obs.height) {
                break;
            }
        }
    }
    ctx.stroke();
    ctx.setLineDash([]);
}

// Draw past trails
function drawPastTrails() {
    ctx.lineWidth = 1.5;
    for (let path of pastPaths) {
        ctx.strokeStyle = path.color;
        ctx.beginPath();
        ctx.moveTo(path.points[0].x, path.points[0].y);
        for (let pt of path.points) {
            ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
    }
}

// Draw normal gameplay particles
function drawParticles() {
    for (let p of particles) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// --- Start the Game on DOM Load ---
window.addEventListener('DOMContentLoaded', () => {
    init();
});
