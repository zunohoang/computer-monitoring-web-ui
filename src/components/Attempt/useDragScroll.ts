import { useEffect, useRef, useCallback } from "react";
import type { RefObject } from "react";

const DRAG_THRESHOLD_PX = 6;

type UseDragScrollOptions = {
  enabled: boolean;
};

type DragState = {
  pointerId: number | null;
  startX: number;
  scrollLeft: number;
  moved: boolean;
  active: boolean;
};

export const useDragScroll = (
  containerRef: RefObject<HTMLDivElement | null>,
  { enabled }: UseDragScrollOptions
) => {
  const dragStateRef = useRef<DragState>({
    pointerId: null,
    startX: 0,
    scrollLeft: 0,
    moved: false,
    active: false,
  });
  const preventClickRef = useRef(false);

  useEffect(() => {
    const container = containerRef.current;
    const state = dragStateRef.current;

    state.pointerId = null;
    state.moved = false;
    state.active = false;
    preventClickRef.current = false;

    if (!container || !enabled) {
      if (container) {
        container.style.cursor = "";
      }
      return;
    }

    if (typeof window === "undefined") {
      return;
    }

    const supportsPointer = "PointerEvent" in window;

    const startDrag = (clientX: number, pointerId: number | null) => {
      state.pointerId = pointerId;
      state.startX = clientX;
    state.scrollLeft = container.scrollLeft;
    state.moved = false;
    state.active = true;
    preventClickRef.current = false;
    container.style.cursor = "grabbing";
  };

  const updateDrag = (clientX: number) => {
    if (!state.active) {
      return;
    }
    const delta = clientX - state.startX;
    if (!state.moved && Math.abs(delta) > DRAG_THRESHOLD_PX) {
      state.moved = true;
      if (
        typeof state.pointerId === "number" &&
        !container.hasPointerCapture(state.pointerId)
      ) {
        container.setPointerCapture(state.pointerId);
      }
    }
    if (!state.moved) {
      return;
    }
    container.scrollLeft = state.scrollLeft - delta;
    };

    const finishDrag = () => {
      if (!state.active) {
        return;
      }
      container.style.cursor = "";
      if (state.moved) {
        preventClickRef.current = true;
      }
      state.pointerId = null;
      state.moved = false;
      state.active = false;
    };

    if (supportsPointer) {
      const handlePointerDown = (event: PointerEvent) => {
        if (!event.isPrimary || event.button !== 0 || state.active) {
          return;
        }
        startDrag(event.clientX, event.pointerId);
      };

      const handlePointerMove = (event: PointerEvent) => {
        if (state.pointerId !== event.pointerId || !state.active) {
          return;
        }
        updateDrag(event.clientX);
      };

      const handlePointerEnd = (event: PointerEvent) => {
        if (state.pointerId !== event.pointerId) {
          return;
        }
        if (container.hasPointerCapture(event.pointerId)) {
          container.releasePointerCapture(event.pointerId);
        }
        finishDrag();
      };

      container.addEventListener("pointerdown", handlePointerDown);
      container.addEventListener("pointermove", handlePointerMove);
      container.addEventListener("pointerup", handlePointerEnd);
      container.addEventListener("pointercancel", handlePointerEnd);

      return () => {
        container.removeEventListener("pointerdown", handlePointerDown);
        container.removeEventListener("pointermove", handlePointerMove);
        container.removeEventListener("pointerup", handlePointerEnd);
        container.removeEventListener("pointercancel", handlePointerEnd);

        if (
          dragStateRef.current.pointerId !== null &&
          container.hasPointerCapture(dragStateRef.current.pointerId)
        ) {
          container.releasePointerCapture(dragStateRef.current.pointerId);
        }

        finishDrag();
        preventClickRef.current = false;
      };
    }

    const handleMouseMove = (event: MouseEvent) => {
      updateDrag(event.clientX);
    };

    const handleMouseUp = () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      finishDrag();
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (event.button !== 0 || state.active) {
        return;
      }
      startDrag(event.clientX, null);
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (!state.active) {
        return;
      }
      const touch = event.touches[0] ?? event.changedTouches[0];
      if (!touch) {
        return;
      }
      updateDrag(touch.clientX);
      event.preventDefault();
    };

    const endTouch = () => {
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", endTouch);
      window.removeEventListener("touchcancel", endTouch);
      finishDrag();
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (state.active) {
        return;
      }
      const touch = event.touches[0];
      if (!touch) {
        return;
      }
      startDrag(touch.clientX, null);
      event.preventDefault();
      window.addEventListener("touchmove", handleTouchMove, {
        passive: false,
      });
      window.addEventListener("touchend", endTouch);
      window.addEventListener("touchcancel", endTouch);
    };

    container.addEventListener("mousedown", handleMouseDown);
    container.addEventListener("touchstart", handleTouchStart, {
      passive: false,
    });

    return () => {
      container.removeEventListener("mousedown", handleMouseDown);
      container.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", endTouch);
      window.removeEventListener("touchcancel", endTouch);
      finishDrag();
      preventClickRef.current = false;
    };
  }, [containerRef, enabled]);

  const consumeClickSuppression = useCallback(() => {
    if (preventClickRef.current) {
      preventClickRef.current = false;
      return true;
    }
    return false;
  }, []);

  return { consumeClickSuppression };
};
