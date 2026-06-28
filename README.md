# Projectile Physics Simulator Game

A minimalist, high-fidelity 2D physics simulation game built with **Vanilla HTML5 Canvas, CSS Grid, and JavaScript**. This project serves as an interactive STEM learning tool where players adjust launch parameters to hit targets using real-world kinematic physics equations.

![Screenshot / Demo Concept](https://images.unsplash.com/photo-1614064641938-3bbee52942c7?q=80&w=1000&auto=format&fit=crop) *(Placeholder for gameplay)*

## Features

- **Interactive Double-Slider Controls**: Dynamically adjust both the **Launch Angle** ($30^\circ$ to $100^\circ$) and the **Initial Velocity** ($30\text{ m/s}$ to $100\text{ m/s}$).
- **Mouse Aiming**: Click and drag directly on the Canvas to direct the cannon barrel towards the target.
- **STEM Trajectory Predictor**: A real-time dotted calculation path updates instantly as you adjust parameters, showing gravity's parabolic effect before you fire.
- **Shot Limitations & Ammo HUD**: Exactly **3 shots** permitted per level. HUD dots turn red as ammo is consumed.
- **Level Failure Checkpoint Scoring**:
  - Hitting the target awards **100 points**.
  - Failing a level (running out of 3 shots) resets only the current level progress and restores the score to the checkpoint at the start of that level.
- **Repeating Firework Celebrations**: Clearing the final level transitions the layout (hiding UI overlays) and runs a custom particle physics fireworks show on the canvas.

## Game Levels

1. **Level 1 (Easy)**: Target resting on the ground.
2. **Level 2 (Medium)**: Target floating high in the air, requiring velocity/angle coordination.
3. **Level 3 (Hard)**: Target hidden behind a tall central wall barrier, requiring the user to loft the ball over the obstacle.

## File Structure

- `index.html` - Game structure, HUD stats panel, controls deck, and overlay screens.
- `style.css` - Sleek dark slate layout, custom styled sliders, glassmorphic HUD panel, and animations.
- `script.js` - Kinematics loop, fireworks physics system, and game state management.

---

## Physics Engine Formulas

The simulation computes positions frame-by-frame utilizing standard Newtonian equations of motion:

- **Horizontal Kinematics**:
  \[x(t) = x_0 + v_{0}\cos(\theta) \cdot t\]
- **Vertical Kinematics** (canvas coordinate system has $Y$ increasing downwards):
  \[y(t) = y_0 - v_{0}\sin(\theta) \cdot t + \frac{1}{2} g \cdot t^2\]
- **Firework Air Resistance (Velocity Decay)**:
  \[v_{new} = v_{old} \times 0.95\]
