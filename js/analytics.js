"use strict";

(() => {
  const id = "G-CHWQ21MLFX";
  const preferenceKey = "talvaren-analytics-choice-v1";
  const supported = /^(www\.)?talvarenstudios\.com$/i.test(location.hostname);
  const seenVideos = new WeakSet();
  let choice = "";
  let started = false;
  let currentPage;
  let lastPage = "";

  try { choice = localStorage.getItem(preferenceKey) || ""; } catch {}
  window["ga-disable-" + id] = choice !== "allow";

  function remember(value) {
    choice = value;
    try { localStorage.setItem(preferenceKey, value); } catch {}
  }

  function cleanUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(value, location.origin);
      return url.origin + url.pathname;
    } catch { return ""; }
  }

  function makePage(route) {
    const params = new URLSearchParams();
    if (route?.portalId && /^[a-z0-9-]+$/.test(route.portalId)) params.set("portal", route.portalId);
    if (route?.itemId && /^[a-z0-9-]+$/.test(route.itemId)) params.set("section", route.itemId);
    const page_location = location.origin + location.pathname + (params.size ? "#" + params.toString() : "");
    return { page_location, page_title: document.title, page_referrer: cleanUrl(document.referrer) };
  }

  function trackPage(route) {
    currentPage = makePage(route);
    if (choice !== "allow") return;
    if (!started) { start(); return; }
    if (currentPage.page_location === lastPage) return;
    lastPage = currentPage.page_location;
    window.gtag("set", { page_location: currentPage.page_location, page_title: currentPage.page_title });
    window.gtag("event", "page_view", currentPage);
  }

  function start() {
    if (started || choice !== "allow" || !supported || !currentPage) return;
    window["ga-disable-" + id] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    });
    window.gtag("js", new Date());
    window.gtag("config", id, {
      send_page_view: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: currentPage.page_location,
      page_title: currentPage.page_title,
      page_referrer: currentPage.page_referrer
    });
    started = true;
    // Google emits the first page view on config; only subsequent route changes are manual.
    lastPage = currentPage.page_location;
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    script.dataset.talvarenAnalytics = "true";
    document.head.append(script);
  }

  function event(name, detail = {}) {
    if (!started || choice !== "allow") return;
    window.gtag("event", name, { ...detail, ...(currentPage || makePage()) });
  }

  function clearAnalyticsCookies() {
    try {
      for (const raw of document.cookie.split(";")) {
        const name = raw.split("=")[0].trim();
        if (!/^_ga(?:_|$)/.test(name)) continue;
        for (const domain of ["", "; domain=" + location.hostname, "; domain=.talvarenstudios.com"]) {
          document.cookie = name + "=; Max-Age=0; path=/; SameSite=Lax" + domain;
        }
      }
    } catch {}
  }

  function finish(value) {
    const prior = choice;
    remember(value);
    document.getElementById("talvaren-analytics-notice")?.remove();
    if (prior === value) return;
    if (value === "allow") {
      window["ga-disable-" + id] = false;
      if (started) {
        window.gtag("consent", "update", { analytics_storage: "granted" });
        if (currentPage && currentPage.page_location !== lastPage) {
          lastPage = currentPage.page_location;
          window.gtag("event", "page_view", currentPage);
        }
      } else start();
    } else {
      window["ga-disable-" + id] = true;
      if (started) {
        window.gtag("consent", "update", { analytics_storage: "denied" });
        clearAnalyticsCookies();
      }
    }
  }

  function showChoices() {
    if (document.getElementById("talvaren-analytics-notice")) return;
    const notice = document.createElement("aside");
    notice.id = "talvaren-analytics-notice";
    notice.className = "talvaren-analytics-notice";
    notice.setAttribute("aria-label", "Website analytics preferences");
    notice.innerHTML = '<strong>Help us improve Talvaren</strong><p>Optional analytics tell us which pages, films and screenshots visitors enjoy. No advertising tracking. <a href="/privacy.html">Privacy policy</a></p><div><button type="button" data-choice="decline">No thanks</button><button type="button" data-choice="allow">Allow analytics</button></div>';
    notice.addEventListener("click", e => {
      const value = e.target.closest("[data-choice]")?.dataset.choice;
      if (value) finish(value);
    });
    document.body.append(notice);
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!document.querySelector("#dynamicContent")) trackPage();
    if (choice === "allow") start();
    else if (choice !== "decline") showChoices();
  });

  document.addEventListener("click", e => {
    const preferences = e.target.closest("[data-analytics-preferences]");
    if (preferences) { e.preventDefault(); showChoices(); return; }
    const watch = e.target.closest("a.editorial-video-link");
    if (watch) {
      event("video_open", { media_title: watch.querySelector("strong")?.textContent?.trim() || "Talvaren video", media_kind: "video" });
    }
    const download = e.target.closest("a.playable-demo-button, a[href='https://talvarenstudios.itch.io/talvaren']");
    if (download) event("demo_download_click");
    const share = e.target.closest("[data-video-share], [data-share-button]");
    if (share) event("share_attempt", {
      media_title: share.dataset.videoTitle || share.closest(".media-card")?.querySelector("strong")?.textContent?.trim() || share.closest(".watch-shell")?.querySelector("h1")?.textContent?.trim() || share.dataset.shareTitle || document.title,
      media_kind: share.hasAttribute("data-video-share") ? "video" : "page"
    });
  }, true);

  function videoTitle(video) {
    return video.getAttribute("aria-label") || video.closest(".viewer-stage")?.getAttribute("aria-label") || document.querySelector("h1")?.textContent?.trim() || "Talvaren video";
  }
  document.addEventListener("playing", e => {
    if (!(e.target instanceof HTMLVideoElement) || seenVideos.has(e.target) || !started || choice !== "allow") return;
    seenVideos.add(e.target);
    event("video_start", { media_title: videoTitle(e.target), media_kind: "video" });
  }, true);
  document.addEventListener("ended", e => {
    if (!(e.target instanceof HTMLVideoElement) || !seenVideos.has(e.target)) return;
    event("video_complete", { media_title: videoTitle(e.target), media_kind: "video" });
    seenVideos.delete(e.target);
  }, true);

  window.TalvarenAnalytics = { page: trackPage, event };
})();
