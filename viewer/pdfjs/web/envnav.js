var envT=0;function envC(){var a=window.PDFViewerApplication;if(a&&a.viewsManager&&a.viewsManager.isOpen)a.viewsManager.close()}
document.addEventListener('click',function(e){if(e.target.closest('#viewsManagerToggleButton'))envT=0;if(innerWidth<900&&e.target.closest('#outlinesView a')){envT=Date.now();setTimeout(envC,200)}},true);
new MutationObserver(function(){if(envT&&Date.now()-envT<3000)setTimeout(envC,50)}).observe(document.getElementById('outerContainer'),{attributes:true,attributeFilter:['class']});
