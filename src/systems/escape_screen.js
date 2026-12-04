export function showEscapeScreen() {
  // Prevent multiple screens from being created
  if (document.getElementById('escape-screen')) return;

  const overlay = document.createElement('div');
  overlay.id = 'escape-screen';

  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    backgroundColor: 'black',
    color: 'white',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    fontSize: '32px',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
    zIndex: '99999'
  });

  overlay.textContent = 'Congratulations! You escaped Boelter Hall!';

  document.body.appendChild(overlay);
}