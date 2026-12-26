// The full-screen view of a product: the 3D canvas moves into a <dialog> and back.

/** `onChange(open)` is called after the canvas has moved. */
export function fullView({ dialog, canvas, buttons, onChange }) {
  const home = document.createComment('3D model');
  canvas.before(home);
  for (const button of buttons) {
    button.addEventListener('click', () => {
      dialog.prepend(canvas);
      dialog.showModal();
      onChange(true);
    });
  }
  dialog.addEventListener('close', () => {
    home.after(canvas);
    onChange(false);
  });
}
