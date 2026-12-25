(function () {
    'use strict';

    var prints = Array.prototype.slice.call(document.querySelectorAll('.print'));
    if (!prints.length || !window.HTMLDialogElement) return;

    var held = document.createElement('dialog');
    held.className = 'held';
    held.setAttribute('aria-label', 'Photo');
    held.innerHTML =
        '<div class="held-frame">' +
        '<button type="button" class="held-prev" aria-label="Previous photo">←</button>' +
        '<figure><img alt=""><figcaption><span class="held-caption"></span><span class="held-count"></span></figcaption></figure>' +
        '<button type="button" class="held-next" aria-label="Next photo">→</button>' +
        '<button type="button" class="held-close" aria-label="Close">×</button>' +
        '</div>';
    document.body.appendChild(held);

    var image = held.querySelector('img');
    var caption = held.querySelector('.held-caption');
    var count = held.querySelector('.held-count');
    var at = 0;

    function show(index) {
        at = (index + prints.length) % prints.length;
        var print = prints[at];
        var thumb = print.querySelector('img');
        var href = print.getAttribute('href');
        if (image.getAttribute('src') !== href) {
            // Hidden until it loads, so the last photo never sits under this caption.
            image.style.visibility = 'hidden';
            image.onload = image.onerror = function () { image.style.visibility = ''; };
            image.src = href;
        }
        image.alt = thumb.alt;
        image.width = thumb.width;
        image.height = thumb.height;
        caption.textContent = print.querySelector('.print-caption').textContent;
        count.textContent = (at + 1) + ' / ' + prints.length;
    }

    prints.forEach(function (print, index) {
        print.addEventListener('click', function (event) {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            show(index);
            held.showModal();
        });
    });

    held.querySelector('.held-prev').addEventListener('click', function () { show(at - 1); });
    held.querySelector('.held-next').addEventListener('click', function () { show(at + 1); });
    held.querySelector('.held-close').addEventListener('click', function () { held.close(); });
    held.addEventListener('click', function (event) {
        if (event.target === held || event.target.classList.contains('held-frame')) held.close();
    });
    held.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowLeft') show(at - 1);
        if (event.key === 'ArrowRight') show(at + 1);
    });
    // Closing puts focus back on the print that was picked up last, so the page scrolls to it.
    held.addEventListener('close', function () { prints[at].focus(); });
})();
