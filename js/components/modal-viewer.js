"use strict";

(() => {
  const viewerSelector = "[data-viewer-src], [data-viewer-youtube]";
  const carouselState = { items: [], index: -1, kind: "" };

  document.addEventListener("click", event => {
    const navigation = event.target.closest("[data-viewer-prev], [data-viewer-next]");
    if (navigation && carouselState.items.length > 1) {
      event.preventDefault();
      const direction = navigation.hasAttribute("data-viewer-next") ? 1 : -1;
      navigateCarousel(direction, direction);
      return;
    }

    const trigger = event.target.closest(viewerSelector);
    if (!trigger) return;

    const stage = document.querySelector("#dynamicContent");
    if (!stage) return;

    const youtubeId = trigger.dataset.viewerYoutube;
    const src = trigger.dataset.viewerSrc;
    if (!src && !youtubeId) return;

    event.preventDefault();
    openViewer(trigger, stage);
  });

  document.addEventListener("keydown", event => {
    const stage = document.querySelector("#contentStage");
    if (carouselState.items.length < 2 || !stage || !stage.contains(event.target)
        || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        || event.target.closest?.("input, select, textarea, [contenteditable], video, iframe")) return;

    const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!direction) return;
    event.preventDefault();
    const focusedArrow = event.target.closest?.("[data-viewer-prev], [data-viewer-next]");
    const focusDirection = focusedArrow ? (focusedArrow.hasAttribute("data-viewer-next") ? 1 : -1) : 0;
    navigateCarousel(direction, focusDirection);
  });

  document.addEventListener("talvaren:contentloaded", clearViewerState);

  function openViewer(trigger, stage) {
    const gallery = trigger.closest("[data-viewer-gallery], .artwork-grid");
    carouselState.kind = gallery ? (gallery.dataset.viewerGallery || "artwork") : "";
    carouselState.items = gallery
      ? [...gallery.querySelectorAll(viewerSelector)]
          .filter(node => !node.disabled && !node.closest(".media-slot"))
          .map(describeViewerItem)
          .filter(item => item.src || item.youtubeId)
      : [];
    carouselState.index = carouselState.items.findIndex(item => item.node === trigger);
    if (carouselState.index < 0) carouselState.items = [];
    renderViewer(stage, describeViewerItem(trigger));
  }

  function describeViewerItem(node) {
    const youtubeId = node.dataset.viewerYoutube || "";
    const src = node.dataset.viewerSrc || "";
    return {
      node,
      src,
      youtubeId,
      type: youtubeId ? "youtube" : (node.dataset.viewerType || inferType(src)),
      title: node.dataset.viewerTitle || node.getAttribute("aria-label") || "Expanded media",
      frame: node.dataset.viewerFrame || "",
      watch: node.dataset.viewerWatch || "",
      poster: node.dataset.viewerPoster || ""
    };
  }

  function navigateCarousel(direction, focusDirection = 0) {
    const stage = document.querySelector("#dynamicContent");
    if (!stage || carouselState.items.length < 2) return;
    const total = carouselState.items.length;
    carouselState.index = (carouselState.index + direction + total) % total;
    renderViewer(stage, carouselState.items[carouselState.index]);
    if (focusDirection) stage.querySelector(focusDirection > 0 ? "[data-viewer-next]" : "[data-viewer-prev]")?.focus({ preventScroll: true });
  }

  function renderViewer(stage, item) {
    const mediaMarkup = item.type === "youtube"
      ? "<iframe src=\"https://www.youtube-nocookie.com/embed/" + escapeAttribute(item.youtubeId) + "?autoplay=1\" title=\"" + escapeAttribute(item.title) + "\" allow=\"autoplay; encrypted-media; picture-in-picture\" allowfullscreen></iframe>"
      : item.type === "video"
        ? "<video src=\"" + escapeAttribute(item.src) + "\" controls autoplay playsinline" + (item.poster ? " poster=\"" + escapeAttribute(item.poster) + "\"" : "") + "></video>"
        : createZoomImageMarkup(item.src, item.title);

    const displayedMedia = item.frame && !item.watch
      ? "<div class=\"viewer-framed-media\"><div class=\"viewer-framed-stage\"><div class=\"viewer-framed-content" + (item.type === "youtube" || item.type === "video" ? " viewer-framed-content--video" : "") + "\">" + mediaMarkup + "</div><img class=\"viewer-media-frame\" src=\"" + escapeAttribute(item.frame) + "\" alt=\"\" aria-hidden=\"true\"></div></div>"
      : mediaMarkup;

    const hasCarousel = carouselState.items.length > 1;
    const gatewayGallery = carouselState.kind === "image" || carouselState.kind === "video";
    const label = gatewayGallery ? carouselState.kind : "artwork";
    const carouselClass = gatewayGallery ? "viewer-carousel viewer-carousel--gateway" : "viewer-carousel";
    const previousButton = hasCarousel ? `<button class="viewer-carousel-button viewer-carousel-button--prev" type="button" data-viewer-prev aria-label="Previous ${label}">‹</button>` : "";
    const nextButton = hasCarousel ? `<button class="viewer-carousel-button viewer-carousel-button--next" type="button" data-viewer-next aria-label="Next ${label}">›</button>` : "";
    const viewerBody = hasCarousel
      ? `<div class="${carouselClass}">${previousButton}<div class="viewer-content">${displayedMedia}</div>${nextButton}</div>`
      : "<div class=\"viewer-content\">" + displayedMedia + "</div>";

    const videoToolbar = item.watch ? `<div class="watch-toolbar viewer-video-toolbar" data-video-actions>
      ${item.type === "video" ? '<button class="watch-action" type="button" data-video-fullscreen hidden>Fullscreen</button>' : ""}
      <a class="watch-action" data-video-share href="${escapeAttribute(item.watch)}" aria-label="Share ${escapeAttribute(item.title)}" data-video-title="${escapeAttribute(item.title)}">Share</a>
      <span class="video-share-status" data-video-status role="status"></span>
    </div>` : "";
    stage.innerHTML = "<section class=\"viewer-stage" + (item.watch ? " viewer-stage--watch" : "") + "\" aria-label=\"" + escapeAttribute(item.title) + "\">" + viewerBody + videoToolbar + "</section>";
    if (item.watch) document.dispatchEvent(new Event("talvaren:videoopened"));
    window.TalvarenAnalytics?.event(item.type === "image" ? "image_open" : "video_open", { media_title: item.title, media_kind: item.type === "image" ? "image" : "video" });
    stage.classList.add("viewer-stage-active");
    document.body.classList.remove("portal-landing-active", "talvaren-section-active");
    document.querySelector("#contentStage")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "smooth" });

    const zoomViewport = stage.querySelector("[data-zoom-viewport]");
    if (zoomViewport) initializeImageZoom(zoomViewport);
  }
  function createZoomImageMarkup(src, title) {
    return `
      <div class="viewer-zoom-viewport" data-zoom-viewport tabindex="0" aria-label="${escapeAttribute(title)}">
        <img class="viewer-zoom-image" data-zoom-image src="${escapeAttribute(src)}" alt="${escapeAttribute(title)}" draggable="false">
        <p class="viewer-zoom-hint" data-zoom-hint>Pinch or double-tap to zoom</p>
      </div>`;
  }

  function initializeImageZoom(viewport) {
    const image = viewport.querySelector("[data-zoom-image]");
    const hint = viewport.querySelector("[data-zoom-hint]");
    if (!image || viewport.dataset.zoomBound === "true") return;

    viewport.dataset.zoomBound = "true";

    let scale = 1;
    let translateX = 0;
    let translateY = 0;
    let lastTap = 0;
    let pinchStartDistance = 0;
    let pinchStartScale = 1;
    let pinchStartTranslateX = 0;
    let pinchStartTranslateY = 0;
    let pinchFocusX = 0;
    let pinchFocusY = 0;
    let singleTouchStartX = 0;
    let singleTouchStartY = 0;
    let singleTouchTranslateX = 0;
    let singleTouchTranslateY = 0;

    const maxScale = 4;

    const getDistance = (touches) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    };

    const getMidpoint = (touches) => ({
      x: ((touches[0].clientX + touches[1].clientX) / 2) - viewport.getBoundingClientRect().left,
      y: ((touches[0].clientY + touches[1].clientY) / 2) - viewport.getBoundingClientRect().top
    });

    const clampTranslation = () => {
      const baseWidth = image.offsetWidth;
      const baseHeight = image.offsetHeight;
      const viewportWidth = viewport.clientWidth;
      const viewportHeight = viewport.clientHeight;
      const scaledWidth = baseWidth * scale;
      const scaledHeight = baseHeight * scale;

      const minimumX = Math.min(0, viewportWidth - scaledWidth);
      const minimumY = Math.min(0, viewportHeight - scaledHeight);

      translateX = Math.min(0, Math.max(minimumX, translateX));
      translateY = Math.min(0, Math.max(minimumY, translateY));
    };

    const render = () => {
      clampTranslation();
      image.style.transform = `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`;
      image.classList.toggle("is-zoomed", scale > 1.01);
      if (hint) hint.hidden = scale > 1.01;
    };

    const reset = () => {
      scale = 1;
      translateX = 0;
      translateY = 0;
      render();
    };

    const zoomAt = (nextScale, focusX, focusY) => {
      const boundedScale = Math.min(maxScale, Math.max(1, nextScale));
      const imagePointX = (focusX - translateX) / scale;
      const imagePointY = (focusY - translateY) / scale;

      scale = boundedScale;
      translateX = focusX - imagePointX * scale;
      translateY = focusY - imagePointY * scale;
      render();
    };

    const toggleDoubleTapZoom = (clientX, clientY) => {
      const bounds = viewport.getBoundingClientRect();
      const focusX = clientX - bounds.left;
      const focusY = clientY - bounds.top;
      if (scale > 1.01) reset();
      else zoomAt(2.25, focusX, focusY);
    };

    image.addEventListener("load", render, { once: true });

    viewport.addEventListener("dblclick", event => {
      event.preventDefault();
      toggleDoubleTapZoom(event.clientX, event.clientY);
    });

    viewport.addEventListener("touchstart", event => {
      if (event.touches.length >= 2) {
        event.preventDefault();
        pinchStartDistance = getDistance(event.touches);
        pinchStartScale = scale;
        pinchStartTranslateX = translateX;
        pinchStartTranslateY = translateY;
        const midpoint = getMidpoint(event.touches);
        pinchFocusX = midpoint.x;
        pinchFocusY = midpoint.y;
        return;
      }

      const touch = event.touches[0];
      singleTouchStartX = touch.clientX;
      singleTouchStartY = touch.clientY;
      singleTouchTranslateX = translateX;
      singleTouchTranslateY = translateY;
    }, { passive: false });

    viewport.addEventListener("touchmove", event => {
      if (event.touches.length >= 2) {
        event.preventDefault();

        const distance = getDistance(event.touches);
        const midpoint = getMidpoint(event.touches);
        const nextScale = pinchStartScale * (distance / Math.max(1, pinchStartDistance));
        const focusX = midpoint.x;
        const focusY = midpoint.y;
        const imagePointX = (pinchFocusX - pinchStartTranslateX) / pinchStartScale;
        const imagePointY = (pinchFocusY - pinchStartTranslateY) / pinchStartScale;

        scale = Math.min(maxScale, Math.max(1, nextScale));
        translateX = focusX - imagePointX * scale;
        translateY = focusY - imagePointY * scale;
        render();
        return;
      }

      if (scale <= 1.01) return;

      event.preventDefault();
      const touch = event.touches[0];
      translateX = singleTouchTranslateX + (touch.clientX - singleTouchStartX);
      translateY = singleTouchTranslateY + (touch.clientY - singleTouchStartY);
      render();
    }, { passive: false });

    viewport.addEventListener("touchend", event => {
      if (event.touches.length > 0) return;

      const now = Date.now();
      const changedTouch = event.changedTouches[0];
      if (changedTouch && now - lastTap < 300) {
        event.preventDefault();
        toggleDoubleTapZoom(changedTouch.clientX, changedTouch.clientY);
        lastTap = 0;
      } else {
        lastTap = now;
      }
    }, { passive: false });

    viewport.addEventListener("touchcancel", reset, { passive: true });

    viewport.addEventListener("wheel", event => {
      if (!event.ctrlKey) return;
      event.preventDefault();

      const bounds = viewport.getBoundingClientRect();
      const focusX = event.clientX - bounds.left;
      const focusY = event.clientY - bounds.top;
      const nextScale = scale * (event.deltaY < 0 ? 1.12 : 0.89);
      zoomAt(nextScale, focusX, focusY);
    }, { passive: false });

    viewport.addEventListener("keydown", event => {
      if (event.key === "Escape") reset();
      if (event.key === "+" || event.key === "=") zoomAt(scale * 1.25, viewport.clientWidth / 2, viewport.clientHeight / 2);
      if (event.key === "-" || event.key === "_") zoomAt(scale * 0.8, viewport.clientWidth / 2, viewport.clientHeight / 2);
    });

    requestAnimationFrame(render);
  }

  function clearViewerState() {
    carouselState.items = [];
    carouselState.index = -1;
    carouselState.kind = "";
    document.querySelector("#dynamicContent")?.classList.remove("viewer-stage-active");
  }

  function inferType(src) {
    return /\.(mp4|webm|mov)(\?|$)/i.test(src) ? "video" : "image";
  }

  function escapeAttribute(value) {
    return String(value).replace(/[&<>\"]/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;"
    })[character]);
  }
})();
