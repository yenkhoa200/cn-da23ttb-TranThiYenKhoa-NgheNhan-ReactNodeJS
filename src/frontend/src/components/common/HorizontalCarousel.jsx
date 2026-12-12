import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Single-row horizontal card carousel with left/right navigation arrows.
 */
export default function HorizontalCarousel({
  children,
  trackClassName = "",
  wrapperClassName = "",
  label = "Danh sách nội dung",
}) {
  const trackRef = useRef(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const maxScrollLeft = track.scrollWidth - track.clientWidth;
    setCanScrollPrev(track.scrollLeft > 4);
    setCanScrollNext(maxScrollLeft - track.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;

    updateScrollState();
    const rafId = window.requestAnimationFrame(updateScrollState);
    track.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    let resizeObserver;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(updateScrollState);
      resizeObserver.observe(track);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      track.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
      resizeObserver?.disconnect();
    };
  }, [children, updateScrollState]);

  const scrollByStep = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const firstCard = track.firstElementChild;
    const styles = window.getComputedStyle(track);
    const gap = parseFloat(styles.columnGap || styles.gap || "0") || 0;
    const step = firstCard
      ? firstCard.getBoundingClientRect().width + gap
      : track.clientWidth * 0.8;
    track.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const hasOverflow = canScrollPrev || canScrollNext;

  return (
    <div className={`carousel-shell${wrapperClassName ? ` ${wrapperClassName}` : ""}`}>
      {hasOverflow && (
        <button
          type="button"
          className="carousel-arrow carousel-arrow-prev"
          aria-label={`Xem ${label} trước`}
          disabled={!canScrollPrev}
          onClick={() => scrollByStep(-1)}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
      )}
      <div
        ref={trackRef}
        className={`carousel-track${trackClassName ? ` ${trackClassName}` : ""}`}
        role="region"
        aria-label={label}
      >
        {children}
      </div>
      {hasOverflow && (
        <button
          type="button"
          className="carousel-arrow carousel-arrow-next"
          aria-label={`Xem ${label} tiếp theo`}
          disabled={!canScrollNext}
          onClick={() => scrollByStep(1)}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
