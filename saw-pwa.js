'use strict';
if('serviceWorker' in navigator&&window.isSecureContext){
 window.addEventListener('load',()=>{navigator.serviceWorker.register('./saw-sw.js').catch(()=>{/* Online studio remains available. */})});
}
