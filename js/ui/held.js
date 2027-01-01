// A push button that acts as long as it is held, as the buttons at a steering gear do. It is let go wherever the pointer goes up, when
// the pointer slides off the button or the window loses the focus, also when the button itself has been drawn anew meanwhile.
const ENDS = ['pointerup', 'pointercancel', 'blur'];
/** on() when it is pressed, off() when it is let go; returns a function that lets go. */
export function whileHeld(button, on, off) {
  let held = 0; const end = () => { if (!held) return; held = 0; for (const n of ENDS) window.removeEventListener(n, end); off(); };
  button.addEventListener('pointerdown', (e) => { e.preventDefault(); if (held) return; held = 1; for (const n of ENDS) window.addEventListener(n, end); on(); }); button.addEventListener('pointerleave', end);
  return end;
}
