(function playerHelpers(root){
 'use strict';
 function errorMessage(code){return ({1:'Playback was interrupted. Press Retry to load the video again.',2:'Network error. The video server or connection may be unavailable.',3:'Safari could not decode this video. Its codec or file may be unsupported.',4:'Safari cannot play this source or the server denied access.'})[code]||'Playback could not start. Check the connection and try again.'}
 function resumeTime(saved,duration){return Number.isFinite(saved)&&saved>0&&Number.isFinite(duration)&&saved<duration-0.5?saved:0}
 function canSave(time,duration,ready){return ready>=1&&Number.isFinite(time)&&time>=0&&(!Number.isFinite(duration)||time<=duration)}
 root.VaultPlayer={errorMessage,resumeTime,canSave};
})(globalThis);
