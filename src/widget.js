(function () {
    'use strict';

    // =========================================================================
    // CSS Injection
    // =========================================================================

    var CSS = '/* CSS_PLACEHOLDER */';

    if (!document.getElementById('col-widget-styles')) {
        if (CSS.indexOf('CSS_PLACEHOLDER') !== -1 || CSS.trim() === '') {
            // Dev mode: load CSS from same directory as this script
            var scriptEl = document.currentScript || document.querySelector('script[src*="widget"]');
            if (scriptEl) {
                var cssUrl = scriptEl.src.replace(/widget\.js$/, 'widget.css');
                var link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = cssUrl;
                link.id = 'col-widget-styles';
                document.head.appendChild(link);
            }
        } else {
            var style = document.createElement('style');
            style.id = 'col-widget-styles';
            style.textContent = CSS;
            document.head.appendChild(style);
        }
    }

    // =========================================================================
    // Find Container & Read Config
    // =========================================================================

    var container = document.getElementById('colete-online-shipping')
        || document.querySelector('[data-proxy-url]');
    if (!container) return;

    var proxyUrl = container.dataset.proxyUrl;
    var country = container.dataset.country || 'RO';

    if (!proxyUrl) {
        container.textContent = 'Error: data-proxy-url is required';
        return;
    }

    container.classList.add('col-widget');

    // =========================================================================
    // State
    // =========================================================================

    var state = {
        step: 1,
        deliveryType: null,
        county: '',
        countyCode: '',
        city: '',
        street: '',
        number: '',
        postalCode: '',
        building: '',
        entrance: '',
        floor: '',
        apartment: '',
        recipientName: '',
        recipientPhone: '',
        recipientEmail: '',
        selectedLocker: null,
        lockers: [],
        priceData: null,
        serviceId: null,
        confirmed: false,
        priceLoading: false,
        priceError: null,
    };

    // =========================================================================
    // Utility: debounce
    // =========================================================================

    function debounce(fn, ms) {
        var timer;
        return function () {
            var args = arguments;
            var ctx = this;
            clearTimeout(timer);
            timer = setTimeout(function () { fn.apply(ctx, args); }, ms);
        };
    }

    // =========================================================================
    // Utility: DOM helper
    // =========================================================================

    function el(tag, attrs, children) {
        attrs = attrs || {};
        children = children || [];
        var e = document.createElement(tag);
        Object.keys(attrs).forEach(function (k) {
            var v = attrs[k];
            if (k === 'className') e.className = v;
            else if (k === 'innerHTML') e.innerHTML = v;
            else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2).toLowerCase(), v);
            else e.setAttribute(k, v);
        });
        children.forEach(function (c) {
            if (typeof c === 'string') e.appendChild(document.createTextNode(c));
            else if (c) e.appendChild(c);
        });
        return e;
    }

    // =========================================================================
    // Utility: SVG icons
    // =========================================================================

    var ICON_HOUSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>';

    var ICON_BOX = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>';

    var ICON_ARROW_LEFT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>';

    var ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

    // =========================================================================
    // API Helper
    // =========================================================================

    function api(action, params, method, body) {
        params = params || {};
        method = method || 'GET';
        body = body || null;

        var url = proxyUrl + '?action=' + action;
        Object.keys(params).forEach(function (k) {
            if (params[k]) url += '&' + k + '=' + encodeURIComponent(params[k]);
        });

        var opts = { method: method };
        if (body) {
            opts.body = JSON.stringify(body);
            opts.headers = { 'Content-Type': 'application/json' };
        }

        return fetch(url, opts).then(function (res) { return res.json(); });
    }

    // =========================================================================
    // Validation helpers
    // =========================================================================

    function isValidPhone(phone) {
        var cleaned = phone.replace(/[\s\-().]/g, '');
        return /^0[0-9]{9}$/.test(cleaned);
    }

    function isValidName(name) {
        return name.trim().length >= 2;
    }

    // =========================================================================
    // Step indicator
    // =========================================================================

    function renderStepIndicator(currentStep) {
        var indicator = el('div', { className: 'col-step-indicator' });
        for (var i = 1; i <= 3; i++) {
            var dotClass = 'col-dot';
            if (i === currentStep) dotClass += ' col-dot-active';
            else if (i < currentStep) dotClass += ' col-dot-completed';
            indicator.appendChild(el('div', { className: dotClass }));
        }
        return indicator;
    }

    // =========================================================================
    // Back button
    // =========================================================================

    function renderBackButton(onClick) {
        return el('button', {
            className: 'col-back',
            innerHTML: ICON_ARROW_LEFT + ' Inapoi',
            onClick: function (e) {
                e.preventDefault();
                onClick();
            }
        });
    }

    // =========================================================================
    // Autocomplete component
    // =========================================================================

    function createAutocomplete(cfg) {
        // cfg: { label, placeholder, disabled, value, onSearch, onSelect, onClear }
        var wrapper = el('div', { className: 'col-form-group' });
        var labelEl = el('label', { className: 'col-label' }, [cfg.label]);
        var acWrap = el('div', { className: 'col-autocomplete' });
        var input = el('input', {
            className: 'col-input',
            type: 'text',
            placeholder: cfg.placeholder || '',
            autocomplete: 'off',
        });

        if (cfg.value) input.value = cfg.value;
        if (cfg.disabled) input.disabled = true;

        var listEl = null;
        var items = [];
        var highlightIndex = -1;
        var isOpen = false;
        var seqCounter = 0;

        function closeList() {
            if (listEl && listEl.parentNode) {
                listEl.parentNode.removeChild(listEl);
            }
            listEl = null;
            isOpen = false;
            highlightIndex = -1;
        }

        function renderList(results) {
            closeList();
            if (!results || results.length === 0) {
                listEl = el('div', { className: 'col-autocomplete-list' }, [
                    el('div', { className: 'col-autocomplete-empty' }, ['Niciun rezultat gasit'])
                ]);
                acWrap.appendChild(listEl);
                isOpen = true;
                return;
            }

            items = results;
            highlightIndex = -1;

            listEl = el('div', { className: 'col-autocomplete-list' });
            results.forEach(function (item, idx) {
                var displayText = item.name || item.city || item.street || item.county || item.label || String(item);
                var itemEl = el('div', {
                    className: 'col-autocomplete-item',
                    onMousedown: function (e) {
                        e.preventDefault();
                        selectItem(idx);
                    },
                });
                itemEl.textContent = displayText;
                listEl.appendChild(itemEl);
            });

            acWrap.appendChild(listEl);
            isOpen = true;
        }

        function updateHighlight() {
            if (!listEl) return;
            var allItems = listEl.querySelectorAll('.col-autocomplete-item');
            for (var i = 0; i < allItems.length; i++) {
                if (i === highlightIndex) {
                    allItems[i].classList.add('col-highlighted');
                    allItems[i].scrollIntoView({ block: 'nearest' });
                } else {
                    allItems[i].classList.remove('col-highlighted');
                }
            }
        }

        function selectItem(idx) {
            if (idx < 0 || idx >= items.length) return;
            var selected = items[idx];
            var displayText = selected.name || selected.city || selected.street || selected.county || selected.label || String(selected);
            input.value = displayText;
            closeList();
            if (cfg.onSelect) cfg.onSelect(selected, displayText);
        }

        var debouncedSearch = debounce(function (needle) {
            if (needle.length < 2) {
                closeList();
                return;
            }
            seqCounter++;
            var mySeq = seqCounter;
            cfg.onSearch(needle).then(function (results) {
                // Only use results if this is still the latest request
                if (mySeq !== seqCounter) return;
                if (Array.isArray(results)) {
                    renderList(results);
                } else {
                    renderList([]);
                }
            }).catch(function () {
                if (mySeq !== seqCounter) return;
                renderList([]);
            });
        }, 300);

        input.addEventListener('input', function () {
            var val = input.value.trim();
            if (cfg.onClear) cfg.onClear();
            debouncedSearch(val);
        });

        input.addEventListener('keydown', function (e) {
            if (!isOpen || !listEl) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                highlightIndex = Math.min(highlightIndex + 1, items.length - 1);
                updateHighlight();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                highlightIndex = Math.max(highlightIndex - 1, 0);
                updateHighlight();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (highlightIndex >= 0) selectItem(highlightIndex);
            } else if (e.key === 'Escape') {
                closeList();
            }
        });

        input.addEventListener('blur', function () {
            // Delay close to allow click on item to register
            setTimeout(closeList, 150);
        });

        input.addEventListener('focus', function () {
            if (input.value.trim().length >= 2 && items.length > 0) {
                renderList(items);
            }
        });

        wrapper.appendChild(labelEl);
        acWrap.appendChild(input);
        wrapper.appendChild(acWrap);

        return { wrapper: wrapper, input: input, close: closeList };
    }

    // =========================================================================
    // Loading overlay
    // =========================================================================

    function renderLoading() {
        return el('div', { className: 'col-loading' }, [
            el('div', { className: 'col-spinner' })
        ]);
    }

    // =========================================================================
    // Error message
    // =========================================================================

    function renderError(message, onRetry) {
        var children = [document.createTextNode(message)];
        var errDiv = el('div', { className: 'col-error-msg' }, children);
        if (onRetry) {
            var retryBtn = el('button', {
                className: 'col-btn-secondary',
                style: 'margin-top:12px',
                onClick: function (e) {
                    e.preventDefault();
                    onRetry();
                }
            }, ['Reincearca']);
            return el('div', {}, [errDiv, retryBtn]);
        }
        return errDiv;
    }

    // =========================================================================
    // Main Render
    // =========================================================================

    function render() {
        container.innerHTML = '';

        if (state.confirmed) {
            renderConfirmed();
            return;
        }

        var stepEl;
        switch (state.step) {
            case 1: stepEl = renderStep1(); break;
            case 2:
                stepEl = state.deliveryType === 'address' ? renderStep2Address() : renderStep2Locker();
                break;
            case 3: stepEl = renderStep3(); break;
        }

        if (stepEl) {
            stepEl.classList.add('col-fade-in');
            container.appendChild(stepEl);
        }
    }

    // =========================================================================
    // Step 1: Delivery Type Selection + Recipient Info
    // =========================================================================

    function renderStep1() {
        var step = el('div', { className: 'col-step col-active' });

        // Step indicator
        step.appendChild(renderStepIndicator(1));

        // Recipient section
        var recipientSection = el('div', { className: 'col-recipient-section' });

        var sectionTitle = el('div', {
            className: 'col-label',
            style: 'font-size:13px;margin-bottom:12px;text-transform:none;letter-spacing:0',
        }, ['Date destinatar']);

        recipientSection.appendChild(sectionTitle);

        // Name
        var nameGroup = el('div', { className: 'col-form-group' });
        nameGroup.appendChild(el('label', { className: 'col-label' }, ['Nume complet *']));
        var nameInput = el('input', {
            className: 'col-input',
            type: 'text',
            placeholder: 'Nume si prenume',
            value: state.recipientName,
        });
        nameInput.addEventListener('input', function () { state.recipientName = nameInput.value; });
        nameGroup.appendChild(nameInput);
        recipientSection.appendChild(nameGroup);

        // Phone
        var phoneGroup = el('div', { className: 'col-form-group' });
        phoneGroup.appendChild(el('label', { className: 'col-label' }, ['Telefon *']));
        var phoneInput = el('input', {
            className: 'col-input',
            type: 'tel',
            placeholder: '07XX XXX XXX',
            value: state.recipientPhone,
        });
        phoneInput.addEventListener('input', function () { state.recipientPhone = phoneInput.value; });
        phoneGroup.appendChild(phoneInput);
        recipientSection.appendChild(phoneGroup);

        // Email
        var emailGroup = el('div', { className: 'col-form-group' });
        emailGroup.appendChild(el('label', { className: 'col-label' }, ['Email (optional)']));
        var emailInput = el('input', {
            className: 'col-input',
            type: 'email',
            placeholder: 'email@exemplu.ro',
            value: state.recipientEmail,
        });
        emailInput.addEventListener('input', function () { state.recipientEmail = emailInput.value; });
        emailGroup.appendChild(emailInput);
        recipientSection.appendChild(emailGroup);

        step.appendChild(recipientSection);

        // Delivery type title
        step.appendChild(el('div', {
            className: 'col-label',
            style: 'font-size:13px;margin-bottom:12px;text-transform:none;letter-spacing:0',
        }, ['Metoda de livrare']));

        // Type cards
        var cards = el('div', { className: 'col-type-cards' });

        // Card: La adresa
        var addressCard = el('div', {
            className: 'col-type-card' + (state.deliveryType === 'address' ? ' col-selected' : ''),
            onClick: function () { handleTypeSelect('address', nameInput, phoneInput); },
        });
        addressCard.appendChild(el('div', { className: 'col-type-icon', innerHTML: ICON_HOUSE }));
        addressCard.appendChild(el('div', { className: 'col-type-card-title' }, ['La adresa']));
        addressCard.appendChild(el('div', { className: 'col-type-card-subtitle' }, ['Livrare la usa']));
        cards.appendChild(addressCard);

        // Card: La EasyBox / Locker
        var lockerCard = el('div', {
            className: 'col-type-card' + (state.deliveryType === 'locker' ? ' col-selected' : ''),
            onClick: function () { handleTypeSelect('locker', nameInput, phoneInput); },
        });
        lockerCard.appendChild(el('div', { className: 'col-type-icon', innerHTML: ICON_BOX }));
        lockerCard.appendChild(el('div', { className: 'col-type-card-title' }, ['La EasyBox / Locker']));
        lockerCard.appendChild(el('div', { className: 'col-type-card-subtitle' }, ['Ridicare din locker']));
        cards.appendChild(lockerCard);

        step.appendChild(cards);

        return step;
    }

    function handleTypeSelect(type, nameInput, phoneInput) {
        // Validate recipient
        var name = nameInput.value.trim();
        var phone = phoneInput.value.trim();

        if (!isValidName(name)) {
            showFieldError(nameInput, 'Introduceti numele complet');
            nameInput.focus();
            return;
        }

        if (!isValidPhone(phone)) {
            showFieldError(phoneInput, 'Introduceti un numar de telefon valid (10 cifre, incepe cu 0)');
            phoneInput.focus();
            return;
        }

        state.recipientName = name;
        state.recipientPhone = phone;
        state.deliveryType = type;
        state.step = 2;
        render();
    }

    function showFieldError(inputEl, message) {
        // Remove any existing error for this field
        var parent = inputEl.parentNode;
        var existing = parent.querySelector('.col-error-msg');
        if (existing) parent.removeChild(existing);

        var err = el('div', { className: 'col-error-msg', style: 'margin-top:6px;margin-bottom:0' }, [message]);
        parent.appendChild(err);

        inputEl.style.borderColor = 'var(--col-error)';
        inputEl.addEventListener('input', function handler() {
            inputEl.style.borderColor = '';
            if (err.parentNode) err.parentNode.removeChild(err);
            inputEl.removeEventListener('input', handler);
        });
    }

    // =========================================================================
    // Step 2a: Address Form with Autocomplete
    // =========================================================================

    function renderStep2Address() {
        var step = el('div', { className: 'col-step col-active' });

        // Back button
        step.appendChild(renderBackButton(function () {
            state.step = 1;
            render();
        }));

        // Step indicator
        step.appendChild(renderStepIndicator(2));

        // County autocomplete
        var countyAC = createAutocomplete({
            label: 'Judet *',
            placeholder: 'Cauta judet...',
            value: state.county,
            onSearch: function (needle) {
                return api('locations', { needle: needle, country: country });
            },
            onSelect: function (item, text) {
                state.county = item.county || item.name || text;
                state.countyCode = item.countyCode || item.code || '';
                state.city = '';
                state.street = '';
                state.postalCode = '';
                // Re-render to enable city input
                render();
            },
            onClear: function () {
                state.county = '';
                state.countyCode = '';
                state.city = '';
                state.street = '';
                state.postalCode = '';
            },
        });
        step.appendChild(countyAC.wrapper);

        // City autocomplete
        var cityAC = createAutocomplete({
            label: 'Oras *',
            placeholder: state.county ? 'Cauta oras...' : 'Selecteaza judetul mai intai',
            value: state.city,
            disabled: !state.county,
            onSearch: function (needle) {
                return api('cities', { county: state.county, needle: needle, country: country });
            },
            onSelect: function (item, text) {
                state.city = item.city || item.name || text;
                state.street = '';
                state.postalCode = '';
                render();
            },
            onClear: function () {
                state.city = '';
                state.street = '';
                state.postalCode = '';
            },
        });
        step.appendChild(cityAC.wrapper);

        // Street autocomplete
        var streetAC = createAutocomplete({
            label: 'Strada',
            placeholder: state.city ? 'Cauta strada...' : 'Selecteaza orasul mai intai',
            value: state.street,
            disabled: !state.city,
            onSearch: function (needle) {
                return api('streets', { city: state.city, county: state.county, needle: needle, country: country });
            },
            onSelect: function (item, text) {
                state.street = item.street || item.name || text;
                // Auto-fetch postal code
                fetchPostalCode();
            },
            onClear: function () {
                state.street = '';
                state.postalCode = '';
            },
        });
        step.appendChild(streetAC.wrapper);

        // Number
        var numGroup = el('div', { className: 'col-form-group' });
        numGroup.appendChild(el('label', { className: 'col-label' }, ['Numar *']));
        var numInput = el('input', {
            className: 'col-input',
            type: 'text',
            placeholder: 'Nr.',
            value: state.number,
        });
        numInput.addEventListener('input', function () {
            state.number = numInput.value;
            updateContinueBtn();
        });
        numGroup.appendChild(numInput);
        step.appendChild(numGroup);

        // Bloc / Scara / Etaj / Apartament row
        var row = el('div', { className: 'col-input-row' });

        var buildingInput = el('input', {
            className: 'col-input-sm',
            type: 'text',
            placeholder: 'Bloc',
            value: state.building,
        });
        buildingInput.addEventListener('input', function () { state.building = buildingInput.value; });

        var entranceInput = el('input', {
            className: 'col-input-sm',
            type: 'text',
            placeholder: 'Scara',
            value: state.entrance,
        });
        entranceInput.addEventListener('input', function () { state.entrance = entranceInput.value; });

        var floorInput = el('input', {
            className: 'col-input-sm',
            type: 'text',
            placeholder: 'Etaj',
            value: state.floor,
        });
        floorInput.addEventListener('input', function () { state.floor = floorInput.value; });

        var aptInput = el('input', {
            className: 'col-input-sm',
            type: 'text',
            placeholder: 'Ap.',
            value: state.apartment,
        });
        aptInput.addEventListener('input', function () { state.apartment = aptInput.value; });

        row.appendChild(buildingInput);
        row.appendChild(entranceInput);
        row.appendChild(floorInput);
        row.appendChild(aptInput);
        step.appendChild(el('div', { className: 'col-form-group' }, [
            el('label', { className: 'col-label' }, ['Detalii adresa (optional)']),
            row,
        ]));

        // Postal code
        var postalGroup = el('div', { className: 'col-form-group' });
        postalGroup.appendChild(el('label', { className: 'col-label' }, ['Cod Postal']));
        var postalInput = el('input', {
            className: 'col-input',
            type: 'text',
            placeholder: 'Cod postal',
            value: state.postalCode,
            id: 'col-postal-code',
        });
        postalInput.addEventListener('input', function () { state.postalCode = postalInput.value; });
        postalGroup.appendChild(postalInput);
        step.appendChild(postalGroup);

        // Continue button
        var canContinue = state.county && state.city && state.number;
        var continueBtn = el('button', {
            className: 'col-btn',
            disabled: canContinue ? undefined : 'disabled',
            id: 'col-continue-address',
            onClick: function (e) {
                e.preventDefault();
                if (state.county && state.city && state.number) {
                    state.step = 3;
                    render();
                }
            }
        }, ['Continua']);
        if (!canContinue) continueBtn.disabled = true;
        step.appendChild(continueBtn);

        // We need a way for sub-inputs to update the button state
        function updateContinueBtn() {
            var btn = step.querySelector('#col-continue-address');
            if (btn) {
                btn.disabled = !(state.county && state.city && state.number);
            }
        }

        return step;
    }

    function fetchPostalCode() {
        if (!state.city || !state.county) return;
        api('postal-code', {
            city: state.city,
            county: state.county,
            street: state.street || '',
            country: country,
        }).then(function (data) {
            if (data && data.postalCode) {
                state.postalCode = data.postalCode;
                var pcInput = document.getElementById('col-postal-code');
                if (pcInput) pcInput.value = data.postalCode;
            } else if (Array.isArray(data) && data.length > 0 && data[0].postalCode) {
                state.postalCode = data[0].postalCode;
                var pcInput2 = document.getElementById('col-postal-code');
                if (pcInput2) pcInput2.value = data[0].postalCode;
            }
        }).catch(function () {
            // Postal code auto-fill failed silently
        });
    }

    // =========================================================================
    // Step 2b: Locker Selection
    // =========================================================================

    function renderStep2Locker() {
        var step = el('div', { className: 'col-step col-active' });

        // Back button
        step.appendChild(renderBackButton(function () {
            state.step = 1;
            state.selectedLocker = null;
            state.lockers = [];
            render();
        }));

        // Step indicator
        step.appendChild(renderStepIndicator(2));

        // County autocomplete for locker
        var countyAC = createAutocomplete({
            label: 'Judet *',
            placeholder: 'Cauta judet...',
            value: state.county,
            onSearch: function (needle) {
                return api('locations', { needle: needle, country: country });
            },
            onSelect: function (item, text) {
                state.county = item.county || item.name || text;
                state.countyCode = item.countyCode || item.code || '';
                state.selectedLocker = null;
                state.lockers = [];
                render();
                // Fetch lockers for selected county
                fetchLockers();
            },
            onClear: function () {
                state.county = '';
                state.countyCode = '';
                state.selectedLocker = null;
                state.lockers = [];
            },
        });
        step.appendChild(countyAC.wrapper);

        // If county is selected, show locker list or loading
        if (state.county) {
            if (state.lockers.length === 0 && !step.querySelector('.col-locker-grid')) {
                // Show loading while lockers are being fetched
                var loadingDiv = el('div', { style: 'text-align:center;padding:24px 0;', id: 'col-locker-loading' }, [
                    el('div', { className: 'col-spinner', style: 'margin:0 auto' })
                ]);
                step.appendChild(loadingDiv);

                // Auto-fetch lockers if not yet loaded
                if (state.lockers.length === 0) {
                    fetchLockersInto(step);
                }
            } else if (state.lockers.length > 0) {
                step.appendChild(renderLockerList(step));
            }
        }

        // Continue button
        var canContinue = !!state.selectedLocker;
        var continueBtn = el('button', {
            className: 'col-btn',
            id: 'col-continue-locker',
            onClick: function (e) {
                e.preventDefault();
                if (state.selectedLocker) {
                    state.step = 3;
                    render();
                }
            }
        }, ['Continua']);
        if (!canContinue) continueBtn.disabled = true;
        step.appendChild(continueBtn);

        return step;
    }

    function fetchLockers() {
        api('shipping-points', { county: state.county }).then(function (data) {
            if (Array.isArray(data)) {
                state.lockers = data;
            } else if (data && Array.isArray(data.data)) {
                state.lockers = data.data;
            } else if (data && Array.isArray(data.shippingPoints)) {
                state.lockers = data.shippingPoints;
            } else {
                state.lockers = [];
            }
            render();
        }).catch(function () {
            state.lockers = [];
            render();
        });
    }

    function fetchLockersInto(step) {
        api('shipping-points', { county: state.county }).then(function (data) {
            if (Array.isArray(data)) {
                state.lockers = data;
            } else if (data && Array.isArray(data.data)) {
                state.lockers = data.data;
            } else if (data && Array.isArray(data.shippingPoints)) {
                state.lockers = data.shippingPoints;
            } else {
                state.lockers = [];
            }
            render();
        }).catch(function () {
            state.lockers = [];
            render();
        });
    }

    function renderLockerList() {
        var wrapper = el('div', {});

        // Search/filter
        var searchInput = el('input', {
            className: 'col-locker-search',
            type: 'text',
            placeholder: 'Cauta locker...',
        });

        var grid = el('div', { className: 'col-locker-grid' });

        function renderLockerItems(filter) {
            grid.innerHTML = '';
            var filtered = state.lockers;
            if (filter) {
                var q = filter.toLowerCase();
                filtered = state.lockers.filter(function (locker) {
                    var name = (locker.name || '').toLowerCase();
                    var address = (locker.address || '').toLowerCase();
                    var courier = (locker.courier || '').toLowerCase();
                    return name.indexOf(q) !== -1 || address.indexOf(q) !== -1 || courier.indexOf(q) !== -1;
                });
            }

            if (filtered.length === 0) {
                grid.appendChild(el('div', {
                    className: 'col-autocomplete-empty',
                    style: 'padding:20px;',
                }, ['Niciun locker gasit']));
                return;
            }

            filtered.forEach(function (locker) {
                var isSelected = state.selectedLocker && state.selectedLocker.id === locker.id;
                var item = el('div', {
                    className: 'col-locker-item' + (isSelected ? ' col-selected' : ''),
                    onClick: function () {
                        state.selectedLocker = {
                            id: locker.id,
                            name: locker.name || '',
                            courier: locker.courier || '',
                            address: locker.address || '',
                            schedule: locker.schedule || locker.openingHours || '',
                            county: locker.county || state.county,
                            city: locker.city || '',
                        };
                        // Update selection visuals
                        var allItems = grid.querySelectorAll('.col-locker-item');
                        allItems.forEach(function (el) { el.classList.remove('col-selected'); });
                        item.classList.add('col-selected');
                        // Enable continue button
                        var btn = container.querySelector('#col-continue-locker');
                        if (btn) btn.disabled = false;
                    }
                });

                if (locker.courier) {
                    item.appendChild(el('div', { className: 'col-locker-courier' }, [locker.courier]));
                }
                item.appendChild(el('div', { className: 'col-locker-name' }, [locker.name || 'Locker']));
                if (locker.address) {
                    item.appendChild(el('div', { className: 'col-locker-address' }, [locker.address]));
                }
                var schedule = locker.schedule || locker.openingHours || '';
                if (schedule) {
                    item.appendChild(el('div', { className: 'col-locker-schedule' }, [schedule]));
                }

                grid.appendChild(item);
            });
        }

        searchInput.addEventListener('input', function () {
            renderLockerItems(searchInput.value.trim());
        });

        renderLockerItems('');

        wrapper.appendChild(searchInput);
        wrapper.appendChild(grid);

        return wrapper;
    }

    // =========================================================================
    // Step 3: Price Estimation & Confirmation
    // =========================================================================

    function renderStep3() {
        var step = el('div', { className: 'col-step col-active' });

        // Back button
        step.appendChild(renderBackButton(function () {
            state.step = 2;
            state.priceData = null;
            state.priceError = null;
            state.priceLoading = false;
            render();
        }));

        // Step indicator
        step.appendChild(renderStepIndicator(3));

        if (state.priceLoading) {
            step.appendChild(el('div', { style: 'text-align:center;padding:32px 0;' }, [
                el('div', { className: 'col-spinner', style: 'margin:0 auto 12px' }),
                el('div', { className: 'col-label', style: 'text-transform:none;letter-spacing:0' }, ['Se calculeaza pretul...'])
            ]));
            return step;
        }

        if (state.priceError) {
            step.appendChild(renderError(state.priceError, function () {
                fetchPrice();
            }));
            return step;
        }

        if (state.priceData) {
            // Price box
            var priceValue = state.priceData.price || state.priceData.totalPrice || state.priceData.total || 0;
            var courierName = state.priceData.courierName || state.priceData.courier || '';
            var serviceName = state.priceData.serviceName || state.priceData.service || '';
            state.serviceId = state.priceData.serviceId || state.priceData.service_id || null;

            var priceBox = el('div', { className: 'col-price-box' });
            priceBox.appendChild(el('div', {
                className: 'col-price-amount',
                innerHTML: parseFloat(priceValue).toFixed(2) + ' <span>RON</span>',
            }));

            var detailsParts = [];
            if (courierName) detailsParts.push('Curier: ' + courierName);
            if (serviceName) detailsParts.push('Serviciu: ' + serviceName);
            if (detailsParts.length > 0) {
                priceBox.appendChild(el('div', { className: 'col-price-details' }, [detailsParts.join(' | ')]));
            }

            step.appendChild(priceBox);

            // Summary card
            var summaryContent = '';
            if (state.deliveryType === 'address') {
                summaryContent = '<strong>Livrare la adresa</strong><br>';
                summaryContent += state.recipientName + '<br>';
                summaryContent += state.street ? (state.street + ' nr. ' + state.number) : ('Nr. ' + state.number);
                if (state.building) summaryContent += ', bl. ' + state.building;
                if (state.entrance) summaryContent += ', sc. ' + state.entrance;
                if (state.floor) summaryContent += ', et. ' + state.floor;
                if (state.apartment) summaryContent += ', ap. ' + state.apartment;
                summaryContent += '<br>' + state.city + ', ' + state.county;
                if (state.postalCode) summaryContent += ', ' + state.postalCode;
                summaryContent += '<br>' + state.recipientPhone;
            } else {
                summaryContent = '<strong>Livrare la locker</strong><br>';
                summaryContent += state.recipientName + '<br>';
                if (state.selectedLocker) {
                    if (state.selectedLocker.courier) summaryContent += state.selectedLocker.courier + ' - ';
                    summaryContent += state.selectedLocker.name + '<br>';
                    if (state.selectedLocker.address) summaryContent += state.selectedLocker.address + '<br>';
                }
                summaryContent += state.recipientPhone;
            }

            step.appendChild(el('div', { className: 'col-price-summary', innerHTML: summaryContent }));

            // Confirm button
            step.appendChild(el('button', {
                className: 'col-btn',
                onClick: function (e) {
                    e.preventDefault();
                    confirmDelivery();
                }
            }, ['Confirma livrarea']));

            return step;
        }

        // If no price data yet, fetch it
        fetchPrice();
        state.priceLoading = true;

        step.appendChild(el('div', { style: 'text-align:center;padding:32px 0;' }, [
            el('div', { className: 'col-spinner', style: 'margin:0 auto 12px' }),
            el('div', { className: 'col-label', style: 'text-transform:none;letter-spacing:0' }, ['Se calculeaza pretul...'])
        ]));

        return step;
    }

    function fetchPrice() {
        state.priceLoading = true;
        state.priceError = null;
        state.priceData = null;
        render();

        var recipientAddress;
        if (state.deliveryType === 'address') {
            recipientAddress = {
                contact: {
                    name: state.recipientName,
                    phone: state.recipientPhone,
                    email: state.recipientEmail,
                },
                address: {
                    countryCode: country,
                    county: state.county,
                    city: state.city,
                    street: state.street,
                    number: state.number,
                    postalCode: state.postalCode,
                },
            };
        } else {
            recipientAddress = {
                contact: {
                    name: state.recipientName,
                    phone: state.recipientPhone,
                    email: state.recipientEmail,
                },
                address: {
                    countryCode: country,
                    county: (state.selectedLocker && state.selectedLocker.county) || state.county,
                    city: (state.selectedLocker && state.selectedLocker.city) || '',
                    street: (state.selectedLocker && state.selectedLocker.address) || '',
                    number: '',
                    postalCode: '',
                },
            };
        }

        var priceBody = {
            recipientAddress: recipientAddress,
            weight: parseFloat(container.dataset.weight || '0.5'),
            width: parseInt(container.dataset.width || '20', 10),
            height: parseInt(container.dataset.height || '15', 10),
            length: parseInt(container.dataset.length || '10', 10),
        };

        if (state.selectedLocker) {
            priceBody.shippingPointId = state.selectedLocker.id;
        }

        api('price', {}, 'POST', priceBody).then(function (data) {
            state.priceLoading = false;
            if (data && data.error) {
                state.priceError = data.error;
            } else if (data) {
                state.priceData = data;
            } else {
                state.priceError = 'Raspuns invalid de la server.';
            }
            render();
        }).catch(function (err) {
            state.priceLoading = false;
            state.priceError = 'Eroare la calcularea pretului. Verificati conexiunea si incercati din nou.';
            render();
        });
    }

    // =========================================================================
    // Confirm delivery + emit event
    // =========================================================================

    function confirmDelivery() {
        var detail = {
            type: state.deliveryType,
            address: state.deliveryType === 'address' ? {
                county: state.county,
                city: state.city,
                street: state.street,
                number: state.number,
                postalCode: state.postalCode,
                building: state.building,
                entrance: state.entrance,
                floor: state.floor,
                apartment: state.apartment,
            } : null,
            locker: state.selectedLocker,
            price: state.priceData,
            serviceId: state.serviceId,
            recipientName: state.recipientName,
            recipientPhone: state.recipientPhone,
            recipientEmail: state.recipientEmail,
        };

        container.dispatchEvent(new CustomEvent('colete-online:selected', {
            detail: detail,
            bubbles: true,
        }));

        state.confirmed = true;
        render();
    }

    // =========================================================================
    // Confirmed state render
    // =========================================================================

    function renderConfirmed() {
        var step = el('div', { className: 'col-step col-active col-fade-in' });

        // Success message
        var successMsg = el('div', { className: 'col-success-msg', style: 'display:flex;align-items:center;gap:8px;' });
        var checkIcon = el('span', {
            innerHTML: ICON_CHECK,
            style: 'width:20px;height:20px;flex-shrink:0;display:inline-flex;',
        });
        successMsg.appendChild(checkIcon);
        successMsg.appendChild(document.createTextNode('Livrare confirmata!'));
        step.appendChild(successMsg);

        // Price summary
        if (state.priceData) {
            var priceValue = state.priceData.price || state.priceData.totalPrice || state.priceData.total || 0;
            var courierName = state.priceData.courierName || state.priceData.courier || '';

            var priceBox = el('div', { className: 'col-price-box', style: 'margin-top:12px;' });
            priceBox.appendChild(el('div', {
                className: 'col-price-amount',
                innerHTML: parseFloat(priceValue).toFixed(2) + ' <span>RON</span>',
            }));
            if (courierName) {
                priceBox.appendChild(el('div', { className: 'col-price-details' }, ['Curier: ' + courierName]));
            }
            step.appendChild(priceBox);
        }

        // Delivery summary
        var summaryContent = '';
        if (state.deliveryType === 'address') {
            summaryContent = '<strong>Livrare la adresa</strong><br>';
            summaryContent += state.recipientName + '<br>';
            summaryContent += state.street ? (state.street + ' nr. ' + state.number) : ('Nr. ' + state.number);
            if (state.building) summaryContent += ', bl. ' + state.building;
            if (state.entrance) summaryContent += ', sc. ' + state.entrance;
            if (state.floor) summaryContent += ', et. ' + state.floor;
            if (state.apartment) summaryContent += ', ap. ' + state.apartment;
            summaryContent += '<br>' + state.city + ', ' + state.county;
            if (state.postalCode) summaryContent += ', ' + state.postalCode;
            summaryContent += '<br>' + state.recipientPhone;
        } else {
            summaryContent = '<strong>Livrare la locker</strong><br>';
            summaryContent += state.recipientName + '<br>';
            if (state.selectedLocker) {
                if (state.selectedLocker.courier) summaryContent += state.selectedLocker.courier + ' - ';
                summaryContent += state.selectedLocker.name + '<br>';
                if (state.selectedLocker.address) summaryContent += state.selectedLocker.address + '<br>';
            }
            summaryContent += state.recipientPhone;
        }

        step.appendChild(el('div', { className: 'col-price-summary', innerHTML: summaryContent }));

        container.appendChild(step);
    }

    // =========================================================================
    // Initial render
    // =========================================================================

    render();
})();
