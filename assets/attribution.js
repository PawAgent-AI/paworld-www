(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PaworldAttribution = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';
  var KEY = 'paworld_acquisition_v1';
  var TTL = 30 * 60 * 1000;
  function label(value, fallback) {
    return value && /^[a-z0-9_. -]{1,80}$/i.test(value) ? value.toLowerCase().replace(/ /g, '_') : fallback;
  }
  function pageKey(path) {
    var known = {'/': 'home', '/index.html': 'home', '/blog/identify-dog-breed-from-photo.html': 'dog_breed', '/blog/identify-cat-breed-from-photo.html': 'cat_breed', '/blog/ai-animal-identifier.html': 'animal_id'};
    return known[path] || path.replace(/^\/|\.html$|\/$/g, '').replace(/[^a-z0-9]/g, '_').slice(0, 45) || 'home';
  }
  function acquire(href, referrer, storage, now) {
    var url = new URL(href), old;
    try { old = JSON.parse(storage.getItem(KEY)); } catch (_) {}
    var source = label(url.searchParams.get('utm_source'), null);
    var medium = label(url.searchParams.get('utm_medium'), 'referral');
    var campaign = label(url.searchParams.get('utm_campaign'), pageKey(url.pathname));
    if (!source && referrer) {
      try {
        var host = new URL(referrer).hostname.toLowerCase();
        if (host !== 'getpaworld.com' && !host.endsWith('.getpaworld.com') && host !== url.hostname) {
          var search = /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.yahoo\.com)$/.exec(host);
          source = search ? search[2].split('.')[0] : label(host, 'external');
          medium = search ? 'organic' : 'referral';
        }
      } catch (_) {}
    }
    var value = !source && old && old.expires > now ? old : {
      source: source || 'direct', medium: source ? medium : 'none', campaign: campaign,
      landing_page: url.pathname
    };
    value.expires = now + TTL;
    try { storage.setItem(KEY, JSON.stringify(value)); } catch (_) {}
    return value;
  }
  function decorate(href, store, touch, path, placement) {
    var url = new URL(href);
    var page = pageKey(path);
    var params = new URLSearchParams({utm_source: touch.source, utm_medium: touch.medium, utm_campaign: touch.campaign, utm_content: page + ':' + label(placement, 'unknown')});
    if (store === 'google_play' && url.hostname === 'play.google.com') {
      url.searchParams.set('referrer', params.toString());
    } else if (store === 'app_store' && url.hostname === 'apps.apple.com') {
      // Provider token copied from this app's App Store Connect campaign generator.
      url.searchParams.set('pt', '128778562');
      var channel = touch.medium === 'organic' ? 'seo' : touch.source === 'direct' ? 'direct' : touch.source + '_' + touch.medium + '_' + touch.campaign;
      var key = pageKey(touch.landing_page);
      // Stable hash prevents long article names sharing a truncated campaign token.
      var token = channel + '_' + key;
      var hash = 0; for (var i = 0; i < token.length; i++) hash = ((hash * 31) + token.charCodeAt(i)) >>> 0;
      if (token.length > 30) token = token.slice(0, 22) + '_' + hash.toString(36);
      url.searchParams.set('ct', token);
      url.searchParams.set('mt', '8');
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(function (key) { url.searchParams.delete(key); });
    }
    // The web app uses a separate GA stream. Carry the original source, not website/download.
    if (store === 'web' && url.hostname === 'app.getpaworld.com') {
      params.forEach(function (value, key) { url.searchParams.set(key, value); });
    }
    return url.toString();
  }
  return {acquire: acquire, decorate: decorate, pageKey: pageKey};
});
