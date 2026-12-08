// Keyboard + mouse state for the human Striker.
// Held movement is read every frame; pass / shoot / switch are one-shot
// flags the main loop consumes and clears.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 640, y: 360, down: false, clicked: false };
    this.passQueued = false;
    this.shootQueued = false;
    this.switchQueued = false;
    this.anyKey = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.anyKey = true;
        if (e.code === 'Space') this.passQueued = true;
        if (e.code === 'KeyX' || e.code === 'KeyK') this.shootQueued = true;
        if (e.code === 'KeyQ' || e.code === 'Tab') { e.preventDefault(); this.switchQueued = true; }
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    const toGame = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * canvas.width,
        y: ((e.clientY - r.top) / r.height) * canvas.height,
      };
    };
    canvas.addEventListener('mousemove', (e) => {
      const p = toGame(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = toGame(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.anyKey = true;
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
  }

  movement() {
    let mx = 0;
    let my = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    const len = Math.hypot(mx, my);
    if (len > 0) { mx /= len; my /= len; }
    return { mx, my };
  }

  get sprint() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  // Build the match input for this frame and clear one-shots.
  frame(controlled, ballOwnerIsControlled) {
    const { mx, my } = this.movement();
    let shootAngle = null;
    let shoot = this.shootQueued;
    if (this.mouse.clicked && ballOwnerIsControlled) {
      shoot = true;
      shootAngle = Math.atan2(this.mouse.y - controlled.y, this.mouse.x - controlled.x);
    }
    const input = {
      mx, my,
      sprint: this.sprint,
      pass: this.passQueued,
      shoot,
      shootAngle,
      switchPlayer: this.switchQueued,
    };
    this.passQueued = false;
    this.shootQueued = false;
    this.switchQueued = false;
    this.mouse.clicked = false;
    return input;
  }
}
