(function(){
  "use strict";
  if(window.top!==window||location.origin!=="https://matheolelong.ddns.net:8081"||location.pathname.indexOf("/movix/")!==0)return;
  // The page handles navigation and playback. Unsupported keys must not block launch.
  try{
    var input=window.tizen&&window.tizen.tvinputdevice;
    if(input)["MediaPlayPause","MediaPlay","MediaPause","MediaRewind","MediaFastForward"].forEach(function(key){
      try{input.registerKey(key);}catch(ignore){}
    });
  }catch(ignore){}
}());