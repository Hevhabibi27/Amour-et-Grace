// public/js/home.js

window.initHomeCarousel = function () {
    console.log('Home page loaded — initializing carousel.');

    const carousel = document.getElementById('menu-carousel');
    if (!carousel) return;

    // Prevent duplicate listeners if initHomeCarousel is called again on the same DOM
    if (carousel.dataset.initialized === 'true') {
        if (typeof window.resumeHomeCarousel === 'function') {
            window.resumeHomeCarousel();
        }
        return;
    }
    carousel.dataset.initialized = 'true';

    const cards = carousel.querySelectorAll('.menu-card');
    if (cards.length === 0) return;

    const prevBtn = document.getElementById('menu-carousel-prev');
    const nextBtn = document.getElementById('menu-carousel-next');
    const dotsContainer = document.getElementById('menu-carousel-dots');
    const dots = dotsContainer ? dotsContainer.querySelectorAll('.carousel-dot') : [];

    let currentCenter = 0;
    let intervalId = null;

    function updatePositions() {
        const total = cards.length;
        const leftIdx = (currentCenter - 1 + total) % total;
        const centerIdx = currentCenter;
        const rightIdx = (currentCenter + 1) % total;
        const farLeftIdx = total > 3 ? (currentCenter - 2 + total) % total : -1;
        const farRightIdx = total > 3 ? (currentCenter + 2) % total : -1;

        cards.forEach((card, idx) => {
            card.classList.remove(
                'card-left',
                'card-center',
                'card-right',
                'card-hidden-left',
                'card-hidden-right',
                'card-hidden'
            );

            if (idx === centerIdx) {
                card.classList.add('card-center');
            } else if (idx === leftIdx) {
                card.classList.add('card-left');
            } else if (idx === rightIdx) {
                card.classList.add('card-right');
            } else if (idx === farLeftIdx) {
                card.classList.add('card-hidden-left');
            } else if (idx === farRightIdx) {
                card.classList.add('card-hidden-right');
            } else {
                card.classList.add('card-hidden');
            }
        });

        dots.forEach((dot, idx) => {
            const isActive = idx === centerIdx;
            dot.classList.toggle('active', isActive);
            if (isActive) {
                dot.setAttribute('aria-current', 'true');
            } else {
                dot.removeAttribute('aria-current');
            }
        });
    }

    function prevSlide() {
        currentCenter = (currentCenter - 1 + cards.length) % cards.length;
        updatePositions();
    }

    function nextSlide() {
        currentCenter = (currentCenter + 1) % cards.length;
        updatePositions();
    }

    function goToSlide(index) {
        if (index < 0 || index >= cards.length) return;
        currentCenter = index;
        updatePositions();
    }

    function startAutoPlay() {
        if (intervalId) return; // already running
        intervalId = setInterval(nextSlide, 5000);
    }

    function stopAutoPlay() {
        if (intervalId) {
            clearInterval(intervalId);
            intervalId = null;
        }
    }

    function restartAutoPlay() {
        stopAutoPlay();
        startAutoPlay();
    }

    function onMouseEnter() { stopAutoPlay(); }
    function onMouseLeave() { startAutoPlay(); }

    function onClick(e) {
        const clickedCard = e.target.closest('.menu-card');
        if (!clickedCard) return;

        if (clickedCard.classList.contains('card-left')) {
            e.preventDefault();
            prevSlide();
            restartAutoPlay();
        } else if (clickedCard.classList.contains('card-right')) {
            e.preventDefault();
            nextSlide();
            restartAutoPlay();
        }
    }

    // Touch swipe support for mobile
    let touchStartX = 0;
    carousel.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length > 0) {
            touchStartX = e.touches[0].clientX;
            stopAutoPlay();
        }
    }, { passive: true });

    carousel.addEventListener('touchend', (e) => {
        if (e.changedTouches && e.changedTouches.length > 0) {
            const deltaX = e.changedTouches[0].clientX - touchStartX;
            if (Math.abs(deltaX) > 40) {
                if (deltaX < 0) {
                    nextSlide();
                } else {
                    prevSlide();
                }
            }
            startAutoPlay();
        }
    }, { passive: true });

    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            prevSlide();
            restartAutoPlay();
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            nextSlide();
            restartAutoPlay();
        });
    }

    dots.forEach((dot) => {
        dot.addEventListener('click', () => {
            const slideIdx = parseInt(dot.getAttribute('data-slide'), 10);
            if (!isNaN(slideIdx)) {
                goToSlide(slideIdx);
                restartAutoPlay();
            }
        });
    });

    carousel.addEventListener('mouseenter', onMouseEnter);
    carousel.addEventListener('mouseleave', onMouseLeave);
    carousel.addEventListener('click', onClick);

    // Initialize
    updatePositions();
    startAutoPlay();

    // Expose pause / resume so the router can toggle without destroying
    window.pauseHomeCarousel = function () {
        stopAutoPlay();
    };

    window.resumeHomeCarousel = function () {
        startAutoPlay();
    };
};

window.initTestimonialsCarousel = function () {
    const wrapper = document.querySelector('.testimonials-wrapper');
    const scroll = document.querySelector('.testimonials-scroll');
    if (!scroll) return;

    // Cancel any previous animation before re-initialising (SPA navigation)
    if (window._testimonialsRafId) {
        cancelAnimationFrame(window._testimonialsRafId);
        window._testimonialsRafId = null;
    }

    // Reset state so re-init always works cleanly
    scroll.dataset.initialized = '';
    // Remove any previously injected clones
    scroll.querySelectorAll('.testimonial-clone').forEach(el => el.remove());
    scroll.style.transform = '';

    const originals = Array.from(scroll.children);
    if (originals.length === 0) return;

    // Clone the full set TWICE so the loop-back point is always off-screen
    [...originals, ...originals].forEach(card => {
        const clone = card.cloneNode(true);
        clone.classList.add('testimonial-clone');
        scroll.appendChild(clone);
    });

    // Read measurements after a paint so offsetWidth / gap are accurate
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            const cardWidth = originals[0].offsetWidth;

            // Read the actual gap from computed style
            const computedGap = parseFloat(
                getComputedStyle(scroll).columnGap ||
                getComputedStyle(scroll).gap ||
                '20'
            ) || 20;

            // The loop point: one full set of original cards
            const loopWidth = originals.length * (cardWidth + computedGap);

            let offset = 0;
            let paused = false;
            const speed = 0.5; // px per frame (~30px/sec at 60fps)

            const tick = () => {
                if (!paused) {
                    offset += speed;
                    // Seamless reset: modulo keeps offset in [0, loopWidth)
                    // with zero fractional drift — no visible jump
                    if (offset >= loopWidth) {
                        offset -= loopWidth; // identical to modulo, avoids float drift
                    }
                    scroll.style.transform = `translateX(-${offset}px)`;
                }
                window._testimonialsRafId = requestAnimationFrame(tick);
            };

            // Pause on hover / touch so users can read cards
            scroll.addEventListener('mouseenter', () => { paused = true; });
            scroll.addEventListener('mouseleave', () => { paused = false; });
            scroll.addEventListener('touchstart', () => { paused = true; }, { passive: true });
            scroll.addEventListener('touchend', () => {
                setTimeout(() => { paused = false; }, 800);
            }, { passive: true });

            window._testimonialsRafId = requestAnimationFrame(tick);

            window.stopTestimonialsCarousel = () => {
                cancelAnimationFrame(window._testimonialsRafId);
                window._testimonialsRafId = null;
            };
        });
    });
};

// ── Gallery Lightbox ──
window.initGalleryLightbox = function () {
    const lightbox = document.getElementById('gallery-lightbox');
    if (!lightbox) return;

    const lightboxImg = lightbox.querySelector('.lightbox-img');
    const lightboxVideo = lightbox.querySelector('.lightbox-video');
    const closeBtn = lightbox.querySelector('.lightbox-close');

    function showImage(src, alt) {
        if (!src) return;
        if (lightboxVideo) { lightboxVideo.pause(); lightboxVideo.style.display = 'none'; lightboxVideo.removeAttribute('src'); }
        lightboxImg.src = src;
        lightboxImg.alt = alt || 'Poster preview';
        lightboxImg.style.display = 'block';
        lightbox.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function showVideo(src) {
        if (!src) return;
        lightboxImg.style.display = 'none';
        lightboxImg.removeAttribute('src');
        if (lightboxVideo) {
            lightboxVideo.src = src;
            lightboxVideo.style.display = 'block';
            lightboxVideo.play().catch(function () { /* autoplay may be blocked */ });
            lightbox.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeLightbox() {
        lightbox.classList.remove('active');
        document.body.style.overflow = '';
        if (lightboxVideo) { lightboxVideo.pause(); lightboxVideo.removeAttribute('src'); lightboxVideo.style.display = 'none'; }
        lightboxImg.removeAttribute('src');
        lightboxImg.style.display = 'none';
    }

    if (!lightbox._hasGlobalListeners) {
        if (closeBtn) closeBtn.addEventListener('click', function (e) { e.stopPropagation(); closeLightbox(); });
        lightbox.addEventListener('click', closeLightbox);
        if (lightboxImg) lightboxImg.addEventListener('click', function (e) { e.stopPropagation(); });
        if (lightboxVideo) lightboxVideo.addEventListener('click', function (e) { e.stopPropagation(); });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && lightbox.classList.contains('active')) { closeLightbox(); }
        });

        // Global delegated click handler for any image/video trigger across all pages
        document.addEventListener('click', function (e) {
            var target = e.target.closest('.gallery-item .gallery-img, .gallery-play-btn, .lightbox-trigger, [data-lightbox-src], .halloween-poster-img, .event-poster-img');
            if (!target) return;
            e.stopPropagation();

            if (target.classList.contains('gallery-play-btn')) {
                var thumb = target.parentElement.querySelector('.gallery-video-thumb');
                if (thumb && thumb.getAttribute('data-video-src')) {
                    showVideo(thumb.getAttribute('data-video-src'));
                }
                return;
            }

            var videoSrc = target.getAttribute('data-video-src');
            if (videoSrc) {
                showVideo(videoSrc);
                return;
            }

            var imgSrc = target.getAttribute('data-lightbox-src') || target.currentSrc || target.src;
            if (!imgSrc && target.querySelector('img')) {
                var innerImg = target.querySelector('img');
                imgSrc = innerImg.getAttribute('data-lightbox-src') || innerImg.currentSrc || innerImg.src;
            }
            if (imgSrc) {
                showImage(imgSrc, target.alt || 'Poster preview');
            }
        });

        lightbox._hasGlobalListeners = true;
    }
};

// Run on DOM load for initial page load
document.addEventListener('DOMContentLoaded', () => {
    if (typeof initGalleryLightbox === 'function') initGalleryLightbox();
    if (window.location.hash === '' || window.location.hash === '#home') {
        setTimeout(() => {
            if (typeof initHomeCarousel === 'function') initHomeCarousel();
            if (typeof initTestimonialsCarousel === 'function') initTestimonialsCarousel();
        }, 100);
    }
});

// Also initialize lightbox immediately if DOM is already parsed
if (document.readyState === 'interactive' || document.readyState === 'complete') {
    if (typeof initGalleryLightbox === 'function') initGalleryLightbox();
}
