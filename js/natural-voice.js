// D55: read aloud with the most natural-sounding voice on the device, on every Study Scoop page.
// The build (scripts/build-site.js) links this file into the <head> of every published page, so pages keep their own
// read-aloud code and only the voice changes. Order: Natural voices (Edge "Online (Natural)", ChromeOS), then Chrome's
// "Google US English", then Apple's Enhanced/Premium voices, then other pleasant voices, then any English voice.
// Online voices send the sentence being read to the browser's voice provider (Google or Microsoft); nothing about the
// child is in it. If an online voice fails (no internet), the sentence is spoken again with the page's own voice.
(function () {
  var s = window.speechSynthesis;
  if (!s || typeof window.SpeechSynthesisUtterance !== 'function' || s.__ssNaturalVoice) return;
  s.__ssNaturalVoice = true;
  function score(v) {
    if (!v) return -1;
    var n = v.name || '', lang = v.lang || '';
    var x = /^en[-_]US/i.test(lang) ? 1000 : /^en/i.test(lang) ? 0 : -1;
    if (x < 0) return x;
    if (/natural/i.test(n)) x += 100;
    else if (/^Google US English$/i.test(n)) x += 90;
    else if (/enhanced|premium|siri/i.test(n)) x += 80;
    else if (/samantha|ava|allison|susan|aria|jenny/i.test(n)) x += 60;
    if (/jenny|aria|samantha|ava/i.test(n)) x += 5;
    if (/espeak|robot|whisper|zarvox|bad news|good news|bells|boing|bubbles|cellos|deranged|hysterical|organ|trinoids|albert|jester|wobble|superstar/i.test(n)) x -= 500;
    return x;
  }
  function best() {
    var list = [], b = null, bs = -1;
    try { list = s.getVoices() || []; } catch (e) { return null; }
    for (var i = 0; i < list.length; i++) { var x = score(list[i]); if (x > bs) { bs = x; b = list[i]; } }
    return b;
  }
  var speak = s.speak;
  s.speak = function (u) {
    try {
      var b = best();
      if (b && u && (!u.lang || /^en/i.test(u.lang)) && score(b) > score(u.voice)) {
        var own = u.voice || null;
        u.voice = b;
        if (!b.localService) {
          var onerror = u.onerror;
          u.onerror = function (e) {
            var why = (e && e.error) || '';
            if (/interrupted|canceled/.test(why)) { if (onerror) onerror.call(u, e); return; }
            var again = new window.SpeechSynthesisUtterance(u.text);
            again.lang = u.lang; again.rate = u.rate; again.pitch = u.pitch; again.volume = u.volume;
            if (own) again.voice = own;
            again.onend = u.onend; again.onerror = onerror;
            speak.call(s, again);
          };
        }
      }
    } catch (e) { /* keep the page's own voice */ }
    return speak.call(s, u);
  };
}());
