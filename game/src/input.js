// Emberwild — keyboard and mouse. Tracks held keys, the pointer in screen and
// world space, and click events the game loop consumes once each.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseScreen = { x: 0, y: 0 };
    this.mouseWorld = { x: 0, y: 0 };
    this.mouseDown = false;
    this.clickQueue = [];
    this.anyKeyQueue = [];
    this.canvas = canvas;
    this.attach();
  }

  attach() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!e.repeat) this.anyKeyQueue.push(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (e) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      this.keys.delete(key);
    });
    window.addEventListener('blur', () => this.keys.clear());
    this.canvas.addEventListener('mousemove', (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouseScreen.x = e.clientX - r.left;
      this.mouseScreen.y = e.clientY - r.top;
    });
    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.mouseDown = true;
      const r = this.canvas.getBoundingClientRect();
      this.clickQueue.push({
        x: e.clientX - r.left,
        y: e.clientY - r.top,
      });
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  held(...names) {
    return names.some((n) => this.keys.has(n));
  }

  takeClicks() {
    const clicks = this.clickQueue;
    this.clickQueue = [];
    return clicks;
  }

  takeAnyKeys() {
    const keys = this.anyKeyQueue;
    this.anyKeyQueue = [];
    return keys;
  }
}
