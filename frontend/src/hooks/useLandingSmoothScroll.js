import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Provides silky inertial wheel scrolling synced with GSAP ScrollTrigger,
 * plus non-blocking boundary progression between Phase 1 (Hero),
 * Phase 2 (#shop-locations), and Phase 3 (#product-knowledge).
 */
export function useLandingSmoothScroll() {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const html = document.documentElement;
    const prevBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let lastWrittenY = window.scrollY;
    let isAnimating = false;
    let isProgrammaticAssist = false;
    let assistLockUntil = 0;

    let settledAtHeroEndSince = 0;
    let settledAtPhase2Since = 0;
    let lastWheelAt = 0;

    function getNavHeight() {
      const nav = document.querySelector('.navbar');
      return nav ? Math.round(nav.getBoundingClientRect().height) : 70;
    }

    function getMaxScroll() {
      return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function getPhaseAnchors() {
      const navH = getNavHeight();
      const heroTrigger = ScrollTrigger.getById('hero-main');
      const heroEnd = heroTrigger ? Math.round(heroTrigger.end) : 0;
      const heroProgress = heroTrigger ? heroTrigger.progress : 0;

      const p2 = document.getElementById('shop-locations');
      const p3 = document.getElementById('product-knowledge');

      const p2Top = p2
        ? Math.round(p2.getBoundingClientRect().top + window.scrollY - navH)
        : null;
      const p2Bottom = p2
        ? Math.round(p2.getBoundingClientRect().bottom + window.scrollY)
        : null;
      const p3Top = p3
        ? Math.round(p3.getBoundingClientRect().top + window.scrollY - navH)
        : null;

      return { navH, heroEnd, heroProgress, p2Top, p2Bottom, p3Top };
    }

    function isInsideScrollableChild(target) {
      let node = target;
      while (node && node !== document.body && node !== document.documentElement) {
        if (node instanceof HTMLElement) {
          const style = window.getComputedStyle(node);
          const canScrollY =
            (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
            node.scrollHeight > node.clientHeight + 2;
          if (canScrollY) return true;
        }
        node = node.parentElement;
      }
      return false;
    }

    function glideTo(destY, duration = 0.95) {
      const maxS = getMaxScroll();
      const clamped = Math.max(0, Math.min(maxS, destY));
      isProgrammaticAssist = true;
      assistLockUntil = performance.now() + duration * 1000 * 0.75;
      targetY = clamped;
      isAnimating = true;
    }

    function onWheel(e) {
      if (e.ctrlKey || e.metaKey || isInsideScrollableChild(e.target)) return;

      // Normalize delta across pixel / line / page modes
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= window.innerHeight;

      if (Math.abs(delta) < 0.5) return;

      e.preventDefault();

      const now = performance.now();
      const pauseGap = now - lastWheelAt;
      lastWheelAt = now;

      const { heroEnd, heroProgress, p2Top, p2Bottom, p3Top } = getPhaseAnchors();
      const maxS = getMaxScroll();

      // If user reverses direction or scrolls while an assist glide is running, yield immediately
      if (isProgrammaticAssist) {
        if (delta < 0 && targetY > currentY) {
          isProgrammaticAssist = false;
          targetY = currentY;
        } else if (delta > 0 && targetY < currentY) {
          isProgrammaticAssist = false;
          targetY = currentY;
        } else if (now < assistLockUntil) {
          // Gently ignore extra momentum ticks of the same gesture right after triggering a phase transition
          return;
        } else {
          isProgrammaticAssist = false;
        }
      }

      // Transition 1: Once hero scroll animation completes (progress >= 0.94), next downward scroll glides to Phase 2
      if (delta > 0 && p2Top !== null && heroEnd > 0) {
        const atCompletedHero = heroProgress >= 0.94 && currentY < p2Top - 28;
        const settledHero =
          atCompletedHero &&
          (pauseGap > 120 || (settledAtHeroEndSince > 0 && now - settledAtHeroEndSince > 120));

        if (settledHero) {
          glideTo(p2Top, 0.85);
          return;
        }
      }

      // Transition 2: From Phase 2 bottom/fit, next downward scroll glides to Phase 3
      if (delta > 0 && p2Top !== null && p3Top !== null && p2Bottom !== null) {
        const phase2BottomThreshold = Math.max(p2Top, p2Bottom - window.innerHeight - 30);
        const atPhase2Exit =
          currentY >= p2Top - 36 && currentY >= phase2BottomThreshold - 30 && currentY < p3Top - 28;
        const settledPhase2 =
          atPhase2Exit &&
          (pauseGap > 120 || (settledAtPhase2Since > 0 && now - settledAtPhase2Since > 120));

        if (settledPhase2) {
          glideTo(p3Top, 0.9);
          return;
        }
      }

      // Smooth upward return from Phase 2 top back to Hero completion frame
      if (delta < 0 && p2Top !== null && heroEnd > 0) {
        const atPhase2Top = currentY <= p2Top + 28 && currentY > heroEnd + 24;
        if (atPhase2Top && pauseGap > 140) {
          glideTo(heroEnd, 0.85);
          return;
        }
      }

      targetY = Math.max(0, Math.min(maxS, targetY + delta));
      isAnimating = true;
    }

    function onNativeScroll() {
      // Sync if user dragged the scrollbar, used keyboard navigation, or clicked an anchor
      if (!isAnimating || Math.abs(window.scrollY - lastWrittenY) > 8) {
        currentY = window.scrollY;
        targetY = window.scrollY;
        lastWrittenY = window.scrollY;
        isAnimating = false;
        isProgrammaticAssist = false;
      }
    }

    function tick(_time, deltaMs) {
      const dt = Math.min((deltaMs || 16.67) / 1000, 0.05);
      const { heroProgress, p2Top, p2Bottom } = getPhaseAnchors();
      const now = performance.now();

      // Track settle windows near phase boundaries
      if (heroProgress >= 0.94 && (p2Top === null || currentY < p2Top - 28)) {
        if (settledAtHeroEndSince === 0) settledAtHeroEndSince = now;
      } else {
        settledAtHeroEndSince = 0;
      }

      if (p2Top !== null && p2Bottom !== null) {
        const phase2Exit = Math.max(p2Top, p2Bottom - window.innerHeight - 24);
        if (currentY >= phase2Exit - 24 && currentY < p2Bottom) {
          if (settledAtPhase2Since === 0) settledAtPhase2Since = now;
        } else {
          settledAtPhase2Since = 0;
        }
      }

      if (!isAnimating) return;

      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.35) {
        currentY = targetY;
        isAnimating = false;
        isProgrammaticAssist = false;
      } else {
        const speed = isProgrammaticAssist ? 6.8 : 9.8;
        const alpha = 1 - Math.exp(-dt * speed);
        currentY += diff * alpha;
      }

      lastWrittenY = Math.round(currentY);
      window.scrollTo({ top: currentY, behavior: 'instant' });
      ScrollTrigger.update();
    }

    // Listen for custom phase-jump events (from clickable "Next Phase" pointers)
    function onJumpToPhase(ev) {
      const targetId = ev.detail?.id;
      if (!targetId) return;
      const el = document.getElementById(targetId);
      if (!el) return;
      const navH = getNavHeight();
      const dest = Math.round(el.getBoundingClientRect().top + window.scrollY - navH);
      glideTo(dest, 0.95);
    }

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onNativeScroll, { passive: true });
    window.addEventListener('ntat:jump-phase', onJumpToPhase);
    gsap.ticker.add(tick);

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('ntat:jump-phase', onJumpToPhase);
      gsap.ticker.remove(tick);
      html.style.scrollBehavior = prevBehavior;
    };
  }, []);
}

export function jumpToLandingPhase(id) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'auto' });
    return;
  }
  window.dispatchEvent(new CustomEvent('ntat:jump-phase', { detail: { id } }));
}
