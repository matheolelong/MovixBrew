(function () {
  "use strict";
  if (window.top !== window || location.hostname !== "movix.show" || window.movixBrewActive) return;
  window.movixBrewActive = true;
  // Filter the main document only. Never inspect third-party player frames.
  var adHosts = ("doubleclick.net googlesyndication.com googleadservices.com " +
    "adservice.google.com googletagservices.com adsterra.com popads.net popcash.net " +
    "propellerads.com onclkds.com onclicka.com exoclick.com exosrv.com " +
    "trafficjunky.net adform.net taboola.com outbrain.com mgid.com " +
    "adnxs.com adsrvr.org criteo.com criteo.net hilltopads.net clickadu.com " +
    "monetag.com popunder.net").split(" ");
  var slots = "ins.adsbygoogle,[data-ad-slot],[data-ad-client],.ad-banner,.ad-container," +
    ".ad-wrapper,.advertisement,.pub-banner,[id^='google_ads_iframe'],[id^='div-gpt-ad']";
  function parse(value) {
    try { return new URL(value,location.href); } catch (ignore) { return null; }
  }
  function blocked(value) {
    if (!value) return false;
    var url = parse(value);
    if (!url) return false;
    var host = url.hostname.toLowerCase().replace(/\.$/,"");
    while (host) {
      if (adHosts.indexOf(host) >= 0) return true;
      if (host.indexOf(".") < 0) break;
      host = host.slice(host.indexOf(".")+1);
    }
    return false;
  }
  function internal(value) {
    var url = value && parse(value);
    return url && url.origin === location.origin && url.protocol === "https:";
  }
  var originalOpen = window.open;
  window.open = function (url) {
    if (!internal(url)) return null;
    return originalOpen.apply(window,arguments);
  };
  window.addEventListener("click",function(e){
    var a = e.target;
    while (a && a.tagName !== "A") a = a.parentNode;
    if (!a || !a.href) return;
    if (blocked(a.href) || (a.target && !/^_(self|parent|top)$/i.test(a.target) && !internal(a.href))) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
  if (window.fetch) {
    var originalFetch = window.fetch;
    window.fetch = function(input) {
      if (blocked(input && input.url || input)) return Promise.reject(new TypeError("MovixBrew: ad blocked"));
      return originalFetch.apply(window,arguments);
    };
  }
  if (window.XMLHttpRequest) {
    var xhr = window.XMLHttpRequest.prototype, originalXHR = xhr.open;
    xhr.open = function(method,url) {
      if (blocked(url)) arguments[1] = "data:text/plain,";
      return originalXHR.apply(this,arguments);
    };
  }
  function filterResource(el) {
    if (el.parentNode && /^(SCRIPT|IFRAME|IMG|SOURCE|VIDEO|EMBED)$/.test(el.tagName) &&
        blocked(el.getAttribute("src"))) el.parentNode.removeChild(el);
  }
  function scan(node) {
    if (node.nodeType !== 1) return;
    filterResource(node);
    var nodes = node.querySelectorAll("script[src],iframe[src],img[src],source[src],video[src],embed[src]");
    for (var j=0;j<nodes.length;j++) filterResource(nodes[j]);
  }
  var pending = false, lastPrompt = null, lastStep = "";
  function visible(el) {
    var r = el.getBoundingClientRect();
    return !el.disabled && el.getAttribute("aria-disabled") !== "true" &&
      r.width > 0 && r.height > 0 && r.left < innerWidth && r.top < innerHeight &&
      r.left+r.width > 0 && r.top+r.height > 0 && getComputedStyle(el).visibility !== "hidden";
  }
  function checkPrompt() {
    pending = false;
    var list = document.querySelectorAll("button,[role=button]");
    for (var i=0;i<list.length;i++) {
      var btn=list[i], label=(btn.textContent||"").trim().toLowerCase();
      var play=label==="lecture";
      if ((!play && label!=="voir une publicit\u00e9") || !visible(btn) || btn.closest("a,form")) continue;
      var box=btn.parentNode;
      for(var n=0;box && box!==document.body && n<7;n++,box=box.parentNode) {
        var text=(box.textContent||"").replace(/\s+/g," ").toLowerCase();
        if(text.length>800) break;
        if(play ? !(/merci pour ton aide/.test(text) && /movix reste gratuit/.test(text)) :
          !(/une pub et c['\u2019]est parti/.test(text) && /fen\u00eatre pub/.test(text))) continue;
        if(lastPrompt===btn && lastStep===label) return;
        lastPrompt=btn; lastStep=label;
        var action=play ? btn : box.querySelector('button[aria-label="Fermer"],button[aria-label="Close"],button[title="Fermer"]');
        if(action && visible(action) && !action.closest("a,form")) {
          mark(action);
          action.click();
        } else mark(btn);
        return;
      }
    }
    lastPrompt=null;
  }
  function schedulePrompt() {
    if(pending) return;
    pending=true;
    setTimeout(checkPrompt,120);
  }
  if (window.MutationObserver) {
    new window.MutationObserver(function(records){
      schedulePrompt();
      records.forEach(function(record){
        if (record.type === "attributes") filterResource(record.target);
        else if(record.type==="childList") for(var j=0;j<record.addedNodes.length;j++) scan(record.addedNodes[j]);
      });
    }).observe(document,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:["src","disabled","aria-disabled","hidden"]});
    if (document.documentElement) scan(document.documentElement);
  }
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
    css.textContent=slots+"{display:none!important;pointer-events:none!important}"+ "[data-mv-focus]{outline:5px solid #ffbc45!important;outline-offset:-4px!important;box-shadow:0 0 0 3px #151525!important}";
    document.head.appendChild(css);
    window.addEventListener("keydown",key,true);
    move(40);
    schedulePrompt();
    setTimeout(function(){if(!active || !document.contains(active)) move(40);},1800);
  }
  if (document.readyState==="loading" || !document.head) document.addEventListener("DOMContentLoaded",start);
  else start();
}());
