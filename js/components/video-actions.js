"use strict";

(() => {
  const status = (control, message) => {
    const region = control.closest("[data-video-actions], .media-share-row")?.querySelector("[data-video-status]");
    if (region) region.textContent = message;
  };

  function revealFullscreen() {
    for (const button of document.querySelectorAll("[data-video-fullscreen]")) {
      const video = findVideo(button);
      button.hidden = !video || !(typeof video.webkitEnterFullscreen === "function" ||
        (document.fullscreenEnabled && typeof video.requestFullscreen === "function"));
    }
  }

  function findVideo(button) {
    return button.closest(".viewer-stage, .watch-shell")?.querySelector("video");
  }

  document.addEventListener("DOMContentLoaded", revealFullscreen);
  document.addEventListener("talvaren:videoopened", revealFullscreen);

  document.addEventListener("click", async event => {
    const fullscreen = event.target.closest("[data-video-fullscreen]");
    if (fullscreen) {
      const video = findVideo(fullscreen);
      if (!video) return;
      try {
        if (document.fullscreenEnabled && typeof video.requestFullscreen === "function") {
          await video.requestFullscreen();
        } else if (typeof video.webkitEnterFullscreen === "function") {
          video.webkitEnterFullscreen();
        }
        status(fullscreen, "");
      } catch {
        status(fullscreen, "Use the fullscreen control on the video.");
      }
      return;
    }

    const link = event.target.closest("a[data-video-share]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    status(link, "");
    const heading = link.closest(".watch-shell")?.querySelector("h1")?.textContent;
    const cardTitle = link.closest(".media-card")?.querySelector("[data-viewer-title]")?.dataset.viewerTitle;
    const data = { title: link.dataset.videoTitle || heading || cardTitle || "Talvaren video", url: link.href };
    if (typeof navigator.share === "function") {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(data.url);
      status(link, "Link copied.");
    } catch {
      window.prompt("Copy this video link:", data.url);
    }
  });
})();
