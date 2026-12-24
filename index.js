(function () {
  "use strict";
  if (window.top !== window || location.hostname !== "movix.show" || window.movixBrewActive) return;
  window.movixBrewActive = true;
  var active, edit = false, previous = location.href, depth = 0;
  var selector = "a[href],button,input,textarea,select,video,[role=button],[role=link],[tabindex],[onclick]";
  function mark(el) {
    if (active) active.removeAttribute("data-mv-focus");
    active = el;
    el.setAttribute("data-mv-focus","1");
    var r = el.getBoundingClientRect();
    if (r.bottom > innerHeight || r.top < 0 || r.left < 0 || r.right > innerWidth) el.scrollIntoView(r.top < 0);
  }
  function move(k) {
    var from = active && document.contains(active) && active.getBoundingClientRect();
    var horizontal = k === 37 || k === 39, sign = k < 39 ? -1 : 1;
    var best, cost = Infinity, modal = document.querySelector('[aria-modal="true"]');
    var all = (modal || document).querySelectorAll(selector);
    for (var i = 0; i < all.length; i++) {
      var el = all[i], r = el.getBoundingClientRect();
      if (el.disabled || r.width < 4 || r.height < 4 || el.getAttribute("aria-disabled")==="true") continue;
      var style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.opacity === "0") continue;
      var x = r.left + r.width/2, y = r.top + r.height/2, score;
      if (!from || !from.width || !from.height) {
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
        score = y * 4 + x;
      } else {
        var dx = x - from.left - from.width/2, dy = y - from.top - from.height/2;
        var along = sign * (horizontal ? dx : dy), cross = Math.abs(horizontal ? dy : dx);
        if (along < 3 || cross > along * 2 + 60) continue;
        score = along + cross * 3;
      }
      if (score < cost) { cost = score; best = el; }
    }
    if (best) mark(best);
    else if (!horizontal) window.scrollBy(0, sign * innerHeight * 0.6);
  }
  function media(v,k) {
    if (k === 412 || k === 417) {
      if (isFinite(v.duration)) v.currentTime = Math.max(0,Math.min(v.duration,v.currentTime+(k===412?-10:10)));
    } else if (k === 415 || (k !== 19 && v.paused)) {
      var p = v.play(); if (p && p.catch) p.catch(function(){});
    } else v.pause();
  }
  function key(e) {
    var k=e.keyCode, back=k===10009 || k===27;
    if (location.href !== previous) { depth++; previous=location.href; active=null; edit=false; }
    if (edit && document.activeElement !== active) edit=false;
    if (edit && !back) return;
    if (back && !edit && !depth) return;
    var v = document.querySelector("video");
    var playback = [415,19,10252,412,417].indexOf(k)>=0;
    if (!back && !(k>=37 && k<=40) && k!==13 && !(playback && v)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (back) {
      if (edit) { active.blur(); edit=false; }
      else {depth--; history.back(); setTimeout(function(){previous=location.href;},350);}
    } else if (playback) media(v,k);
    else if (k!==13 || !active || !document.contains(active)) move(k);
    else if (!e.repeat) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) {edit=true; active.focus();}
      if (active.tagName==="VIDEO") media(active,10252);
      else active.click();
    }
  }
  function start() {
    var css=document.createElement("style");
    css.textContent="[data-mv-focus]{outline:5px solid #ffbc45!important;outline-offset:-4px!important;box-shadow:0 0 0 3px #151525!important}";
    document.head.appendChild(css);
    window.addEventListener("keydown",key,true);
    move(40);
    setTimeout(function(){if(!active || !document.contains(active)) move(40);},1800);
  }
  if (document.readyState==="loading") document.addEventListener("DOMContentLoaded",start);
  else start();
}());
