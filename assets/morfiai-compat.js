/* ES5: this path must run on older television browsers. */
(function () {
  var root = document.documentElement;
  var css = window.CSS;
  var force = /(?:^|[?&])tv=1(?:&|$)/.test(window.location.search);
  function enable() {
    if (!/(^|\s)morfiai-compat(\s|$)/.test(root.className)) root.className += " morfiai-compat";
  }
  window.morfiaiCompat = enable;
  if (force || !window.CSSLayerBlockRule || !css || !css.supports || !css.supports("color", "oklch(80% 0 0)")) enable();
}());
