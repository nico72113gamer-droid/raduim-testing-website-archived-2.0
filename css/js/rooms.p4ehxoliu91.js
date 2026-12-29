(() => {
    "use strict";

    document.querySelectorAll("[data-room-thumbs-next]").forEach((button) => {
        const strip = button.parentElement?.querySelector("[data-room-thumbs]");

        if (!strip) {
            return;
        }

        const update = () => {
            button.hidden = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1;
        };

        button.addEventListener("click", () => strip.scrollBy({ left: strip.clientWidth, behavior: "smooth" }));
        strip.addEventListener("scroll", update, { passive: true });
        update();
    });
})();
