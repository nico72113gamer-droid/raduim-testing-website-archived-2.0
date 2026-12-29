(() => {
    "use strict";

    document.documentElement.classList.add("js");

    const markLoaded = (img) => img.closest(".img-frame")?.classList.add("is-loaded");

    document.addEventListener("load", (event) => {
        if (event.target instanceof HTMLImageElement) {
            markLoaded(event.target);
        }
    }, true);

    document.addEventListener("error", (event) => {
        const img = event.target;

        if (!(img instanceof HTMLImageElement)) {
            return;
        }

        const fallback = img.dataset.fallback;

        if (fallback && !img.dataset.fellBack) {
            img.dataset.fellBack = "true";
            img.src = fallback;
            return;
        }

        markLoaded(img);
    }, true);

    const initImages = (root) => {
        root.querySelectorAll(".img-frame img").forEach((img) => {
            if (img.complete && img.naturalWidth > 0) {
                markLoaded(img);
            }
        });
    };

    const initSiteSearch = () => {
        const form = document.querySelector("[data-site-search]");
        const input = form?.querySelector("[data-site-search-input]");
        const results = form?.querySelector("[data-site-search-results]");

        if (!form || !input || !results) {
            return;
        }

        const update = () => {
            const term = input.value.trim();
            results.hidden = !term;

            results.querySelectorAll("[data-search-scope]").forEach((link) => {
                link.href = `${link.dataset.searchScope}?q=${encodeURIComponent(term)}`;
                link.querySelector("[data-search-term]").textContent = term;
            });
        };

        input.addEventListener("input", update);
        input.addEventListener("focus", update);
        form.addEventListener("focusout", (event) => {
            if (!form.contains(event.relatedTarget)) {
                results.hidden = true;
            }
        });
        form.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                results.hidden = true;
            }
        });
    };

    const timeFormats = {
        date: { day: "numeric", month: "short", year: "numeric" },
        longdate: { day: "numeric", month: "long", year: "numeric" },
        monthyear: { month: "long", year: "numeric" },
        datetime: { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }
    };

    const timeAgo = (date) => {
        const now = new Date();
        const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (seconds < 60) return `${Math.max(0, seconds)}s`;
        if (minutes < 60) return `${minutes}m`;
        if (hours < 24) return `${hours}h`;
        if (days < 7) return `${days}d`;

        const options = { day: "numeric", month: "short" };
        if (date.getFullYear() !== now.getFullYear()) {
            options.year = "numeric";
        }

        return date.toLocaleDateString(undefined, options);
    };

    const eventWhen = (start, end) => {
        const now = new Date();

        if (start <= now && (!end || end > now)) {
            return "Happening now";
        }

        const day = start.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
        const from = start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
        const to = end?.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

        return to ? `${day} · ${from} – ${to}` : `${day} · ${from}`;
    };

    const localizeTimes = (root) => {
        root.querySelectorAll("time[data-format]").forEach((element) => {
            const date = new Date(element.getAttribute("datetime"));

            if (Number.isNaN(date.getTime())) {
                return;
            }

            const format = element.dataset.format;

            if (format === "ago") {
                element.textContent = timeAgo(date);
            } else if (format === "posted") {
                const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
                const month = date.toLocaleString(undefined, { month: "short" });
                element.textContent = `${time} - ${date.getDate()} ${month} ${date.getFullYear()}`;
            } else if (format === "event") {
                const end = element.dataset.end ? new Date(element.dataset.end) : null;
                element.textContent = eventWhen(date, end && !Number.isNaN(end.getTime()) ? end : null);
            } else if (timeFormats[format]) {
                element.textContent = format === "datetime"
                    ? date.toLocaleString(undefined, timeFormats[format])
                    : date.toLocaleDateString(undefined, timeFormats[format]);
            }
        });
    };

    const enhance = (root) => {
        initImages(root);
        localizeTimes(root);
        observeAutoLoaders(root);
    };

    const loadMore = async (link) => {
        if (link.classList.contains("is-loading")) {
            return;
        }

        const target = document.getElementById(link.dataset.target);
        const slot = link.closest("[data-more-slot]");

        if (!target || !slot) {
            window.location.href = link.href;
            return;
        }

        const label = link.textContent;
        link.classList.add("is-loading");
        link.textContent = link.dataset.loadingLabel || "Loading...";

        try {
            const response = await fetch(link.href, { headers: { "X-Fragment": "1" }, credentials: "same-origin" });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const page = document.createElement("template");
            page.innerHTML = await response.text();

            const items = page.content.querySelector("template[data-fragment-items]");
            const more = page.content.querySelector("template[data-fragment-more]");

            if (items) {
                const nodes = Array.from(items.content.children);
                target.append(...nodes);
                nodes.forEach(enhance);
            }

            slot.replaceChildren(...(more ? Array.from(more.content.children) : []));
            enhance(slot);
        } catch {
            link.classList.remove("is-loading");
            link.textContent = label;
            link.classList.remove("load-more--auto");
            link.classList.add("btn", "btn-block");
            delete link.dataset.auto;
        }
    };

    const autoLoadObserver = "IntersectionObserver" in window
        ? new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    autoLoadObserver.unobserve(entry.target);
                    loadMore(entry.target);
                }
            });
        }, { rootMargin: "200px 0px" })
        : null;

    function observeAutoLoaders(root) {
        if (!autoLoadObserver) {
            return;
        }

        const links = root.matches?.("a[data-load-more][data-auto]") ? [root] : root.querySelectorAll("a[data-load-more][data-auto]");
        links.forEach((link) => autoLoadObserver.observe(link));
    }

    document.addEventListener("click", (event) => {
        const link = event.target.closest?.("a[data-load-more]");

        if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
            event.preventDefault();
            loadMore(link);
        }
    });

    const initAutoSubmit = () => {
        document.addEventListener("change", (event) => {
            const input = event.target.closest?.("[data-autosubmit]");
            input?.form?.requestSubmit();
        });
    };

    const initGallery = () => {
        document.querySelectorAll("[data-gallery]").forEach((gallery) => {
            const main = gallery.querySelector("[data-gallery-main]");

            gallery.addEventListener("click", (event) => {
                const thumb = event.target.closest("[data-gallery-thumb]");

                if (!thumb || !main) {
                    return;
                }

                event.preventDefault();
                main.closest(".img-frame")?.classList.remove("is-loaded");
                main.src = thumb.dataset.src;
                main.alt = thumb.dataset.alt;

                gallery.querySelectorAll("[data-gallery-thumb]").forEach((other) => {
                    const active = other === thumb;
                    other.classList.toggle("active", active);
                    other.setAttribute("aria-pressed", String(active));
                });
            });
        });
    };

    const initPhotoPicker = () => {
        document.querySelectorAll("[data-photo-picker]").forEach((picker) => {
            const preview = picker.querySelector("[data-photo-preview]");
            const image = picker.querySelector("[data-photo-preview-image]");

            picker.addEventListener("change", (event) => {
                const input = event.target;

                if (!(input instanceof HTMLInputElement) || input.type !== "radio" || !preview || !image) {
                    return;
                }

                image.closest(".img-frame")?.classList.remove("is-loaded");
                image.src = input.dataset.previewSrc;
                preview.hidden = false;
            });
        });
    };

    const initCopyButtons = () => {
        document.addEventListener("click", async (event) => {
            const button = event.target.closest?.("[data-copy]");

            if (!button) {
                return;
            }

            try {
                await navigator.clipboard.writeText(button.dataset.copy);
                button.textContent = "Copied!";
                window.setTimeout(() => { button.textContent = "Copy"; }, 1500);
            } catch {
                button.textContent = "Copy";
            }
        });
    };

    const initCharCounters = () => {
        document.querySelectorAll("[data-char-count]").forEach((field) => {
            const counter = document.getElementById(field.dataset.charCount);
            field.addEventListener("input", () => {
                if (counter) {
                    counter.textContent = String(field.value.length);
                }
            });
        });
    };

    const initMaxChecked = () => {
        document.querySelectorAll("[data-max-checked]").forEach((group) => {
            const boxes = Array.from(group.querySelectorAll('input[type="checkbox"]'));
            const update = () => {
                const isFull = boxes.filter((box) => box.checked).length >= Number(group.dataset.maxChecked);
                boxes.forEach((box) => {
                    box.disabled = isFull && !box.checked;
                });
            };

            group.addEventListener("change", update);
            update();
        });
    };

    const initUsernameCheck = () => {
        const input = document.querySelector("[data-username-check]");
        const message = document.querySelector("[data-username-message]");
        const group = input?.closest(".form-group");

        if (!input || !message) {
            return;
        }

        const pattern = /^[A-Za-z0-9._@+-]+$/;
        let timer = 0;
        let sequence = 0;

        const show = (text, isError) => {
            message.textContent = text;
            group?.classList.toggle("has-error", isError);
            input.setAttribute("aria-invalid", String(isError));
        };

        input.addEventListener("input", () => {
            window.clearTimeout(timer);
            const username = input.value.trim();
            const current = ++sequence;

            if (!username) {
                show(message.dataset.default, false);
                return;
            }

            if (username.length < input.minLength) return show(`Username must be at least ${input.minLength} characters`, true);
            if (username.length > input.maxLength) return show(`Username must be at most ${input.maxLength} characters`, true);
            if (!pattern.test(username)) return show("Username can only contain letters, numbers, and . _ @ + -", true);

            show("Checking username availability...", false);

            timer = window.setTimeout(async () => {
                try {
                    const response = await fetch(`${input.dataset.usernameCheck}?username=${encodeURIComponent(username)}`, { credentials: "same-origin" });

                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}`);
                    }

                    const result = await response.json();

                    if (current === sequence) {
                        show(result.message, result.code !== 0);
                    }
                } catch {
                    if (current === sequence) {
                        show("Unable to verify username availability right now.", true);
                    }
                }
            }, 350);
        });
    };

    const initDatePicker = () => {
        document.querySelectorAll("[data-date-picker]").forEach((picker) => {
            const month = picker.querySelector("[data-date-month]");
            const day = picker.querySelector("[data-date-day]");
            const year = picker.querySelector("[data-date-year]");

            const clampDays = () => {
                const maxDays = month.value && year.value ? new Date(Number(year.value), Number(month.value), 0).getDate() : 31;

                Array.from(day.options).forEach((option) => {
                    if (option.value) {
                        option.hidden = Number(option.value) > maxDays;
                    }
                });

                if (day.value && Number(day.value) > maxDays) {
                    day.value = "";
                }
            };

            month?.addEventListener("change", clampDays);
            year?.addEventListener("change", clampDays);
        });
    };

    const initSubmitOnce = () => {
        document.addEventListener("submit", (event) => {
            const button = event.target.querySelector?.("[data-submit-once]");

            if (!button) {
                return;
            }

            if (button.disabled) {
                event.preventDefault();
                return;
            }

            window.setTimeout(() => {
                button.disabled = true;
                button.classList.add("is-loading");
            }, 0);
        });
    };

    initSiteSearch();
    initAutoSubmit();
    initGallery();
    initPhotoPicker();
    initCopyButtons();
    initCharCounters();
    initMaxChecked();
    initUsernameCheck();
    initDatePicker();
    initSubmitOnce();
    enhance(document);
})();
