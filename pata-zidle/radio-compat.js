(function () {
  var panel = document.getElementById("pz-radio-compat");
  if (!panel || !/(^|\s)morfiai-compat(\s|$)/.test(document.documentElement.className)) return;
  var tracks = (window.pataZidleTracks || []).concat([
    { title:"Under the Floorboard", src:"/pata-zidle/audio/skladba-11.mp3" },
    { title:"Hudba do menu", src:"/pata-zidle/audio/hudba-do-menu.mp3" }
  ]);
  var select = panel.getElementsByTagName("select")[0];
  var audio = panel.getElementsByTagName("audio")[0];
  var seen = {};
  for (var i = 0; i < tracks.length; i++) {
    var track = tracks[i];
    if (!/^\/pata-zidle\/audio\/(radio\/)?[a-z0-9][a-z0-9_.-]*\.mp3$/i.test(track.src)) continue;
    if (seen[track.src]) continue;
    seen[track.src] = true;
    var option = document.createElement("option");
    option.value = track.src;
    option.appendChild(document.createTextNode(track.title));
    select.appendChild(option);
  }
  select.addEventListener("change", function () {
    if (!select.value) return;
    audio.src = select.value;
    var playback = audio.play();
    if (playback && playback.catch) playback.catch(function () {});
  });
  document.addEventListener("play", function (event) {
    var videos = document.getElementsByTagName("video");
    if (event.target === audio) {
      for (var i = 0; i < videos.length; i++) if (!videos[i].paused) videos[i].pause();
    } else if (String(event.target.tagName).toLowerCase() === "video") audio.pause();
  }, true);
}());
