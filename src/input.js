export class Input {
  constructor(canvas) {
    this.canvas         = canvas;
    this._down          = {};
    this._onPress       = [];
    this._onClick       = [];
    this._onRightClick  = [];
    this.mouseX = -1; this.mouseY = -1; this.mouseOn = false;
    this.mouseDown = false;

    window.addEventListener('keydown', e => {
      if (!e.repeat) for (const cb of this._onPress) cb(e.code, e);
      this._down[e.code] = true;
    });
    window.addEventListener('keyup', e => { this._down[e.code] = false; });

    canvas.addEventListener('mousemove', e => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = e.clientX - r.left;
      this.mouseY = e.clientY - r.top;
      this.mouseOn = true;
    });
    canvas.addEventListener('mouseleave', () => { this.mouseOn = false; this.mouseDown = false; });
    canvas.addEventListener('mousedown', e => {
      if (e.button === 0) {
        this.mouseDown = true;
        const r = canvas.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        for (const cb of this._onClick) cb(x, y, e);
      }
    });
    canvas.addEventListener('mouseup', e => { if (e.button === 0) this.mouseDown = false; });
    canvas.addEventListener('contextmenu', e => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      for (const cb of this._onRightClick) cb(x, y, e);
    });
  }

  held(code)       { return !!this._down[code]; }
  anyHeld(codes)   { return codes.some(c => this._down[c]); }
  onPress(cb)      { this._onPress.push(cb); return this; }
  onClick(cb)      { this._onClick.push(cb); return this; }
  onRightClick(cb) { this._onRightClick.push(cb); return this; }

  axis() {
    const x = (this.anyHeld(['ArrowRight', 'KeyD']) ? 1 : 0) - (this.anyHeld(['ArrowLeft',  'KeyA']) ? 1 : 0);
    const y = (this.anyHeld(['ArrowDown',  'KeyS']) ? 1 : 0) - (this.anyHeld(['ArrowUp',    'KeyW']) ? 1 : 0);
    return { x, y };
  }
}
