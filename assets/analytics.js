(function () {
  var GA_ID = "G-HG81NR15ZB";

  // Queue events immediately — gtag.js picks these up when it loads
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("config", GA_ID, { anonymize_ip: true });

  // Defer the actual gtag.js load until the browser is idle,
  // so its initialization reflow happens after LCP.
  function loadGA() {
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return;
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.appendChild(s);
  }
  if (window.requestIdleCallback) {
    requestIdleCallback(loadGA, { timeout: 3000 });
  } else {
    window.addEventListener("load", function () { setTimeout(loadGA, 1500); });
  }

  var attribution = window.PaworldAttribution;
  var storage;
  try { storage = window.sessionStorage; } catch (_) {}
  var touch = attribution.acquire(location.href, document.referrer, storage, Date.now());
  function decorate(a) {
    a.href = attribution.decorate(a.href, a.getAttribute('data-download'), touch, location.pathname, a.getAttribute('data-location'));
  }
  document.querySelectorAll('a[data-download]').forEach(decorate);
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a) return;
    if (a.getAttribute('href') === '#download') {
      gtag('event', 'download_cta_click', {page_path: location.pathname, link_text: a.textContent.trim().slice(0, 80)});
    }
    if (!a.hasAttribute('data-download')) return;
    decorate(a);
    var store = a.getAttribute('data-download');
    var params = {
      store: store,
      location: a.getAttribute('data-location') || 'unknown',
      page_path: location.pathname,
      landing_page: touch.landing_page,
      acquisition_source: touch.source,
      acquisition_medium: touch.medium,
      acquisition_campaign: touch.campaign,
      transport_type: 'beacon'
    };
    // Legacy event retained for historical comparisons. It is a click, never an install.
    gtag('event', 'app_download', params);
    gtag('event', store === 'web' ? 'web_app_click' : 'store_click', params);
  }, true);
})();
