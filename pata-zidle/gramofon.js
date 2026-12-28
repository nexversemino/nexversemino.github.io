(() => {
  "use strict";
  const root = document.querySelector("[data-pz-gramophone]");
  if (!root) return;
  const part = name => root.querySelector("[data-pz-" + name + "]");
  const colors = ["#b66a44", "#567472", "#bf8d43", "#87564e", "#6e794e", "#ad776b", "#526779"];
  const fallback = [
    { title: "Under the Floorboard", src: "/pata-zidle/audio/skladba-11.mp3", tag: "Skladba 11" },
    { title: "Hudba do menu", src: "/pata-zidle/audio/hudba-do-menu.mp3", tag: "Ze hry" }
  ];
  const supplied = Array.isArray(window.pataZidleTracks) ? window.pataZidleTracks : [];
  const all = [...supplied, ...fallback];
  const seen = new Set();
  const tracks = all.filter(t => {
    if (!t || !t.title || typeof t.src !== "string" ||
      !/^\/pata-zidle\/audio\/(?:radio\/)?[a-z\d][a-z\d_.-]*\.(mp3|m4a|ogg|wav)$/i.test(t.src) ||
      seen.has(t.src)) return false;
    seen.add(t.src);
    return true;
  });
  const audio = part("audio"), records = part("records"), title = part("title"), status = part("status"),
    play = part("play"), prev = part("prev"), next = part("next"), seek = part("seek"),
    elapsed = part("elapsed"), duration = part("duration");
  const lpSlot = root.querySelector(".pz-lp-slot");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const buttons = [];
  let active = -1, animationId = 0, request = 0;
  const clock = time => {
    const seconds = Math.max(0, Math.floor(time));
    return Number.isFinite(seconds) ? Math.floor(seconds/60) + ":" + String(seconds % 60).padStart(2,"0") : "–:–";
  };
  const timeState = () => {
    const total = audio.duration, valid = Number.isFinite(total) && total > 0;
    seek.disabled = !valid;
    seek.max = valid ? total : 1;
    seek.value = valid ? audio.currentTime : 0;
    seek.setAttribute("aria-valuetext", valid ? clock(audio.currentTime) + " z " + clock(total) : "0:00");
    elapsed.textContent = clock(audio.currentTime);
    duration.textContent = valid ? clock(total) : "–:–";
  };
  function stopped(label) {
    root.removeAttribute("data-playing");
    play.setAttribute("aria-label", "Přehrát");
    if (label) status.textContent = label;
  }
  function showError() {
    stopped("Skladbu se nepodařilo načíst. Zkuste ji znovu nebo vyberte jinou.");
  }
  function requestPlayback() {
    const id = ++request;
    // Keep play() inside the initiating gesture; waiting for the animation breaks Safari/iOS.
    const pending = audio.play();
    if (pending && typeof pending.catch === "function") {
      pending.catch(error => {
        if (id !== request || error.name === "AbortError") return;
        if (error.name === "NotAllowedError") stopped("Stiskněte tlačítko Přehrát.");
        else showError();
      });
    }
  }
  function load(index) {
    const pick = tracks[index];
    if (!pick) return;
    if (active === index && !audio.error) {
      if (audio.ended) audio.currentTime = 0;
      requestPlayback(); return;
    }
    active = index;
    buttons.forEach((b, n) => b.setAttribute("aria-pressed", String(n === index)));
    title.textContent = pick.title;
    status.textContent = "Nasazuji desku…";
    stopped();
    root.style.setProperty("--pzg-tone", colors[index % colors.length]);
    root.setAttribute("data-loaded", "");
    root.removeAttribute("data-loading-lp");
    window.clearTimeout(animationId);
    if (!reduced.matches) {
      void lpSlot.offsetWidth; // restart the insertion animation, including during rapid changes
      root.setAttribute("data-loading-lp", "");
      animationId = window.setTimeout(() => root.removeAttribute("data-loading-lp"), 720);
    }
    play.disabled = false;
    prev.disabled = tracks.length < 2;
    next.disabled = tracks.length < 2;
    audio.src = pick.src;
    timeState();
    requestPlayback();
  }
  tracks.forEach((item, index) => {
    const li = document.createElement("li"), button = document.createElement("button"), art = document.createElement("span"),
      number = document.createElement("span"), tag = document.createElement("span"), name = document.createElement("span");
    button.type = "button";
    button.className = "pz-record";
    button.setAttribute("aria-pressed", "false");
    button.style.setProperty("--pzg-tone", colors[index % colors.length]);
    art.className = "pz-record-art";
    art.setAttribute("aria-hidden", "true");
    number.className = "pz-record-no";
    number.textContent = String(index + 1).padStart(2,"0");
    art.append(number);
    tag.className = "pz-record-tag";
    tag.textContent = item.tag || "Rádio 1954";
    name.className = "pz-record-title";
    name.textContent = item.title;
    button.append(art, tag, name);
    button.addEventListener("click", event => {
      load(index);
      // A phone can show the shelf below the deck; reveal insertion for a pointer selection.
      if (event.detail > 0 && window.matchMedia("(max-width: 850px)").matches) {
        const board = root.querySelector(".pz-turntable").getBoundingClientRect();
        if (board.top < 64 || board.bottom > window.innerHeight) {
          root.querySelector(".pz-deck").scrollIntoView({ block: "start", behavior: "instant" });
        }
      }
    });
    li.append(button);
    records.append(li);
    buttons.push(button);
  });
  part("count").textContent = tracks.length + (tracks.length < 5 ? (tracks.length === 1 ? " deska" : " desky") : " desek");
  root.hidden = false;
  play.addEventListener("click", () => {
    if (active < 0) return;
    if (audio.error) load(active);
    else if (audio.paused || audio.ended) {
      if (audio.ended) audio.currentTime = 0;
      requestPlayback();
    } else {
      ++request;
      audio.pause();
    }
  });
  prev.addEventListener("click", () => load((active + tracks.length - 1) % tracks.length));
  next.addEventListener("click", () => load((active + 1) % tracks.length));
  seek.addEventListener("input", () => {
    if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value);
  });
  audio.addEventListener("playing", () => {
    root.setAttribute("data-playing", "");
    play.setAttribute("aria-label", "Pozastavit");
    status.textContent = "Hraje";
  });
  audio.addEventListener("pause", () => {
    // When the source changes, the old track can emit a queued pause.
    if (!audio.paused) return;
    stopped(audio.error ? "" : (audio.ended ? "Dohráno" : "Pozastaveno"));
  });
  audio.addEventListener("ended", () => stopped("Dohráno"));
  audio.addEventListener("error", showError);
  audio.addEventListener("waiting", () => {
    if (!audio.paused) status.textContent = "Načítám skladbu…";
  });
  for (const event of ["loadedmetadata", "durationchange", "timeupdate", "emptied"]) audio.addEventListener(event, timeState);
  // Do not play the walkthrough and a record over one another.
  document.addEventListener("play", event => {
    if (event.target === audio) document.querySelectorAll(".chair-main video").forEach(video => video.pause());
    else if (event.target instanceof HTMLVideoElement && !audio.paused) audio.pause();
  }, true);
})();