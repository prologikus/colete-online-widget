# Colete-Online Widget - Design Document

**Date:** 2026-03-01
**Status:** Approved

## Overview

A configurable, plug-and-play JavaScript widget + PHP proxy for integrating Colete-Online.ro shipping into static websites. Enables address selection, EasyBox/locker selection, price estimation, and AWB generation (via API or one-tap dashboard link).

## Architecture

```
colete-online-widget/
  src/
    widget.js          # Main widget (vanilla JS, zero dependencies)
    widget.css         # Styles (injected inline by widget)
  proxy/
    proxy.php          # Backend proxy - auth + API forwarding
    config.php         # Credentials + sender defaults (gitignored)
    config.example.php # Config template
  demo/
    index.html         # Demo page for testing
  dist/
    colete-online-widget.js   # Bundled (JS + CSS inlined)
    proxy.php                 # Proxy ready-to-deploy
```

## Integration (3 lines)

```html
<div id="colete-online-shipping"
     data-proxy-url="/proxy.php"
     data-weight="0.5"
     data-country="RO">
</div>
<script src="colete-online-widget.js"></script>
```

## UX Flow

1. **Step 1 - Delivery type:** Two cards: "La adresa" | "La EasyBox/Locker"
2. **Step 2a (Address):** County (dropdown) -> City (autocomplete) -> Street (autocomplete) -> Number/Building/Apt -> Postal code (auto-filled)
3. **Step 2b (Locker):** County (dropdown) -> Locker list with: courier name, address, schedule. Search/filter.
4. **Step 3 - Price:** Show estimated price from API (POST /order/price). "Confirm shipping" button.
5. **Output:** Widget emits `colete-online:selected` JS event with all data.

## PHP Proxy

- Reads `config.php` (clientId, clientSecret, sender defaults)
- OAuth2 auth with token caching (file-based, 2h expiry)
- Exposed endpoints:
  - `GET ?action=locations&county=XX&needle=YY`
  - `GET ?action=cities&county=XX&needle=YY`
  - `GET ?action=streets&city=XX&county=YY&needle=ZZ`
  - `GET ?action=shipping-points&county=XX`
  - `POST ?action=price`
  - `POST ?action=order` (AWB api mode)
  - `GET ?action=one-tap-link` (AWB link mode)
- CORS headers configurable
- Simple rate limiting (optional)

## AWB Modes

Configurable in `config.php`:
- **`link`**: Generates URL to `colete-online.ro/order/new?...` with pre-filled params
- **`api`**: POST /order directly, returns AWB number + PDF link

## Config Schema

```php
return [
    'client_id' => 'xxx',
    'client_secret' => 'xxx',
    'staging' => true,
    'awb_mode' => 'link', // 'link' | 'api'
    'sender' => [
        'name' => '...',
        'phone' => '...',
        'email' => '...',
        'county' => '...',
        'city' => '...',
        'street' => '...',
        'number' => '...',
        'postalCode' => '...',
        'countryCode' => 'RO'
    ],
    'default_package' => [
        'type' => 'parcel',
        'weight' => 0.5,
        'width' => 20,
        'height' => 15,
        'length' => 10
    ],
    'allowed_origins' => ['https://gritual.ro']
];
```

## JS Events API

```js
document.addEventListener('colete-online:selected', (e) => {
    // e.detail: { type, address, locker, price, serviceId, recipientName, recipientPhone }
});
```

## UI Design

- Minimal white with subtle borders, system font
- Responsive (mobile-first)
- Dark mode via CSS custom properties
- Zero external dependencies
- ~15KB total
