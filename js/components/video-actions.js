"use strict";

(() => {
  const status = (control, message) => {
    const region = control.closest("[data-video-actions], .media-share-row")?.querySelector("[data-video-status]");
    if (region) region.textContent = message;
  };

  let expanded;

  function revealFullscreen() {
    for (const button of document.querySelectorAll("[data-video-fullscreen]")) {
      const video = findVideo(button);
      button.hidden = !video;
    }
  }

  function findVideo(button) {
    return button.closest(".viewer-stage, .watch-shell")?.querySelector("video");
  }

  function closeExpanded(restoreFocus = true) {
    if (!expanded) return;
    const {player, closeButton, opener} = expanded;
    expanded = null;
    if (player.hasAttribute("popover") && typeof player.hidePopover === "function") player.hidePopover();
    player.removeAttribute("popover");
    player.classList.remove("video-fill");
    closeButton.remove();
    if (restoreFocus && opener.isConnected) opener.focus({preventScroll:true});
  }

  function expandInPage(video, opener) {
    closeExpanded(false);
    const player = video.parentElement;
    const closeButton = document.createElement("button");
    closeButton.className = "watch-action video-fill-close";
    closeButton.type = "button";
    closeButton.textContent = "Exit fullscreen";
    closeButton.addEventListener("click", () => closeExpanded());
    player.append(closeButton);
    player.classList.add("video-fill");
    expanded = {player, closeButton, opener};
    if (typeof player.showPopover === "function") {
      player.setAttribute("popover", "manual");
      try { player.showPopover(); } catch { player.removeAttribute("popover"); }
    }
    closeButton.focus({preventScroll:true});
  }

  document.addEventListener("keydown", event => {
    if (!expanded || event.key !== "Escape") return;
    event.preventDefault();
    closeExpanded();
  });

  document.addEventListener("talvaren:contentloaded", () => closeExpanded(false));
  document.addEventListener("DOMContentLoaded", revealFullscreen);
  document.addEventListener("talvaren:videoopened", revealFullscreen);

  document.addEventListener("click", async event => {
    const fullscreen = event.target.closest("[data-video-fullscreen]");
    if (fullscreen) {
      const video = findVideo(fullscreen);
      if (!video) return;
      if (document.fullscreenEnabled && typeof video.requestFullscreen === "function") {
        try { await video.requestFullscreen(); return; } catch { /* Try the native iOS player or fill this viewport. */ }
      }
      if (typeof video.webkitEnterFullscreen === "function") {
        try { video.webkitEnterFullscreen(); return; } catch { /* Metadata or native fullscreen can be unavailable. */ }
      }
      expandInPage(video, fullscreen);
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
        window.TalvarenAnalytics?.event("share", { media_title: data.title, media_kind: "video", method: "native_share" });
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(data.url);
      window.TalvarenAnalytics?.event("share", { media_title: data.title, media_kind: "video", method: "copy_link" });
      status(link, "Link copied.");
    } catch {
      window.prompt("Copy this video link:", data.url);
    }
  });
})();
