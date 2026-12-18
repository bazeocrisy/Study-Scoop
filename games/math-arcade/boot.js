// Start-up watch for the Math Arcade page. This small script is not part of the arcade's modules, so it still runs when
// one of them cannot be loaded (a dropped connection, a file that did not arrive). The arcade marks the page ready when
// its first screen is drawn; if that has not happened, the "Warming up" line is replaced by a plain message and a
// button to try again. It reads and saves nothing.
(() => {
  const WAIT_MS = 10000;
  const main = document.getElementById('arcade');
  const ready = () => !!document.body.dataset.ready;
  function tell() {
    if (ready() || !main || main.querySelector('.boot-fail')) return;
    const line = main.querySelector('.loading');
    const box = document.createElement('div');
    box.className = 'loading boot-fail';
    box.setAttribute('role', 'alert');
    const text = document.createElement('p');
    text.textContent = 'Math Arcade could not start. Check the internet connection, then try again.';
    const again = document.createElement('button');
    again.type = 'button'; again.className = 'btn btn-go'; again.dataset.act = 'boot-reload';
    again.textContent = 'Try again';
    again.addEventListener('click', () => location.reload());
    box.append(text, again);
    if (line) line.replaceWith(box); else main.prepend(box);
  }
  // A module that cannot be fetched fires "error" on the script tag; a module that hangs is caught by the timer.
  const app = document.querySelector('script[type="module"]');
  if (app) app.addEventListener('error', tell);
  setTimeout(tell, WAIT_MS);
})();
