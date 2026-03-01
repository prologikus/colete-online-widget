# Colete-Online Widget Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a configurable, plug-and-play JavaScript widget + PHP proxy that integrates Colete-Online.ro shipping (address selection, EasyBox/locker selection, price estimation, AWB generation) into any static website.

**Architecture:** A single vanilla JS widget (~15KB) renders inside a host page div, communicating with a PHP proxy on the same hosting. The proxy handles OAuth2 auth, token caching, and forwards requests to Colete-Online API. The widget emits a custom event with all selected shipping data for the host page to consume.

**Tech Stack:** Vanilla JavaScript (ES6+), CSS (injected inline), PHP 7.4+ (proxy), Colete-Online.ro API v1

**API Reference:**
- Auth: `POST https://auth.colete-online.ro/token` with Basic auth (base64 of clientId:clientSecret), body `{grant_type: 'client_credentials'}` -> returns `{access_token, token_type, expires_in}`
- Base URL: `https://api.colete-online.ro/v1/` (production) or `https://api.colete-online.ro/v1/staging/` (test)
- Search: `GET /search/location/{countryCode}/{needle}`, `GET /search/city/{countryCode}/{county}/{needle}`, `GET /search/street/{countryCode}/{city}/{county}/{needle}`, `GET /search/postal-code/{countryCode}/{city}/{county}/{street}`
- Shipping Points: `POST /shipping-points/localities-list`, `POST /shipping-points/list/{county}`
- Order: `POST /order` (create), `POST /order/price` (estimate), `GET /order/awb/{uniqueId}` (download AWB PDF)
- Services: `GET /service/list`

---

### Task 1: Project Scaffolding & Config

**Files:**
- Create: `src/widget.js` (empty placeholder)
- Create: `src/widget.css` (empty placeholder)
- Create: `proxy/config.example.php`
- Create: `proxy/.htaccess`
- Create: `demo/index.html` (minimal shell)
- Create: `.gitignore`
- Create: `README.md`

**Step 1: Create .gitignore**

```
proxy/config.php
proxy/token_cache.json
node_modules/
dist/
.DS_Store
Thumbs.db
```

**Step 2: Create config.example.php**

```php
<?php
// Copy this file to config.php and fill in your credentials
// Get credentials from: https://www.colete-online.ro/info/integration
return [
    'client_id'     => 'YOUR_CLIENT_ID',
    'client_secret' => 'YOUR_CLIENT_SECRET',
    'staging'       => true, // true = test mode, false = production

    'awb_mode' => 'link', // 'link' = one-tap dashboard link, 'api' = auto-generate AWB

    'sender' => [
        'name'        => 'Company Name S.R.L.',
        'phone'       => '0700000000',
        'email'       => 'contact@example.com',
        'countryCode' => 'RO',
        'county'      => 'Mures',
        'city'        => 'Targu Mures',
        'street'      => 'Strada Example',
        'number'      => '1',
        'postalCode'  => '540000',
    ],

    'default_package' => [
        'type'   => 'parcel', // 'parcel' or 'envelope'
        'weight' => 0.5,      // kg
        'width'  => 20,       // cm
        'height' => 15,       // cm
        'length' => 10,       // cm
    ],

    'allowed_origins' => [
        'http://localhost',
        'http://127.0.0.1',
        // 'https://yourdomain.ro',
    ],
];
```

**Step 3: Create proxy/.htaccess**

```apache
# Deny direct access to config files
<Files "config.php">
    Order Allow,Deny
    Deny from all
</Files>

<Files "config.example.php">
    Order Allow,Deny
    Deny from all
</Files>

<Files "token_cache.json">
    Order Allow,Deny
    Deny from all
</Files>
```

**Step 4: Create empty src placeholders**

`src/widget.js`:
```js
// Colete-Online Widget - Entry point
```

`src/widget.css`:
```css
/* Colete-Online Widget Styles */
```

**Step 5: Create demo/index.html**

```html
<!DOCTYPE html>
<html lang="ro">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Colete-Online Widget - Demo</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f5f5; padding: 40px 20px; }
        .container { max-width: 600px; margin: 0 auto; }
        h1 { font-size: 1.5rem; margin-bottom: 8px; }
        p { color: #666; margin-bottom: 24px; }
        #output { margin-top: 24px; background: #1a1a2e; color: #0f0; padding: 16px; border-radius: 8px; font-family: monospace; font-size: 13px; white-space: pre-wrap; display: none; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Colete-Online Widget Demo</h1>
        <p>Widget-ul de mai jos este plug-and-play. Integreaza-l pe orice site static.</p>

        <div id="colete-online-shipping"
             data-proxy-url="http://localhost:8080/proxy.php"
             data-weight="0.5"
             data-country="RO">
        </div>

        <div id="output"></div>
    </div>

    <script src="../src/widget.js"></script>
    <script>
        document.addEventListener('colete-online:selected', (e) => {
            const out = document.getElementById('output');
            out.style.display = 'block';
            out.textContent = 'Event: colete-online:selected\n' + JSON.stringify(e.detail, null, 2);
        });
    </script>
</body>
</html>
```

**Step 6: Create README.md**

```markdown
# colete-online-widget

Configurable, plug-and-play JavaScript widget for integrating [Colete-Online.ro](https://www.colete-online.ro) shipping into static websites.

## Features

- Address autocomplete (county > city > street > postal code)
- EasyBox/Locker selection (all couriers: SameDay, FanCourier, DPD, etc.)
- Real-time shipping price estimation
- AWB generation (auto via API or one-tap dashboard link)
- Zero dependencies, ~15KB total
- Mobile-first responsive design
- Dark mode support

## Quick Start

### 1. Deploy the proxy

Copy `proxy/config.example.php` to `proxy/config.php` and fill in your Colete-Online API credentials:

\```bash
cp proxy/config.example.php proxy/config.php
# Edit proxy/config.php with your credentials
\```

Upload `proxy/proxy.php`, `proxy/config.php`, and `proxy/.htaccess` to your hosting.

### 2. Add the widget to your page

\```html
<div id="colete-online-shipping"
     data-proxy-url="/proxy.php"
     data-weight="0.5"
     data-country="RO">
</div>
<script src="colete-online-widget.js"></script>
\```

### 3. Listen for the selection event

\```js
document.addEventListener('colete-online:selected', (e) => {
    console.log(e.detail);
    // { type, address, locker, price, serviceId, recipientName, recipientPhone }
});
\```

## Configuration

### data-* attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `data-proxy-url` | required | URL to your proxy.php |
| `data-weight` | `0.5` | Package weight in kg |
| `data-country` | `RO` | Country code |
| `data-width` | `20` | Package width in cm |
| `data-height` | `15` | Package height in cm |
| `data-length` | `10` | Package length in cm |

### AWB Modes

Set `awb_mode` in `config.php`:

- `link` - Generates a pre-filled URL to the Colete-Online dashboard. You click and confirm.
- `api` - Auto-generates AWB via API when order is placed. Returns AWB number + PDF.

## License

MIT
```

**Step 7: Commit**

```bash
git add -A
git commit -m "feat: project scaffolding with config, demo shell, and README"
```

---

### Task 2: PHP Proxy - Authentication & Token Caching

**Files:**
- Create: `proxy/proxy.php`

**Step 1: Write proxy.php with auth, token caching, CORS, and routing skeleton**

```php
<?php
/**
 * Colete-Online API Proxy
 *
 * Handles OAuth2 authentication, token caching, and forwards
 * requests to the Colete-Online API. Keeps credentials server-side.
 */

// Load config
$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    http_response_code(500);
    echo json_encode(['error' => 'Missing config.php. Copy config.example.php to config.php and fill in credentials.']);
    exit;
}
$config = require $configPath;

// CORS
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $config['allowed_origins'] ?? [], true)) {
    header("Access-Control-Allow-Origin: $origin");
} elseif (in_array('*', $config['allowed_origins'] ?? [])) {
    header("Access-Control-Allow-Origin: *");
}
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

// Handle preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// --- Token Management ---

function getTokenCachePath(): string {
    return __DIR__ . '/token_cache.json';
}

function getCachedToken(): ?string {
    $path = getTokenCachePath();
    if (!file_exists($path)) return null;

    $data = json_decode(file_get_contents($path), true);
    if (!$data || !isset($data['access_token'], $data['expires_at'])) return null;

    // Refresh 5 minutes before expiry
    if (time() >= ($data['expires_at'] - 300)) return null;

    return $data['access_token'];
}

function authenticate(array $config): string {
    $cached = getCachedToken();
    if ($cached) return $cached;

    $credentials = base64_encode($config['client_id'] . ':' . $config['client_secret']);

    $ch = curl_init('https://auth.colete-online.ro/token');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => [
            "Authorization: Basic $credentials",
            'Content-Type: application/x-www-form-urlencoded',
        ],
        CURLOPT_POSTFIELDS     => 'grant_type=client_credentials',
        CURLOPT_TIMEOUT        => 10,
    ]);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($httpCode !== 200) {
        http_response_code(502);
        echo json_encode(['error' => 'Authentication failed', 'details' => $response]);
        exit;
    }

    $data = json_decode($response, true);
    if (!isset($data['access_token'])) {
        http_response_code(502);
        echo json_encode(['error' => 'Invalid auth response']);
        exit;
    }

    // Cache token
    $cacheData = [
        'access_token' => $data['access_token'],
        'expires_at'   => time() + ($data['expires_in'] ?? 7199),
    ];
    file_put_contents(getTokenCachePath(), json_encode($cacheData), LOCK_EX);

    return $data['access_token'];
}

// --- API Request Helper ---

function apiBaseUrl(array $config): string {
    return ($config['staging'] ?? true)
        ? 'https://api.colete-online.ro/v1/staging'
        : 'https://api.colete-online.ro/v1';
}

function apiGet(string $path, array $config): array {
    $token = authenticate($config);
    $url = apiBaseUrl($config) . $path;

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => ["Authorization: Bearer $token"],
        CURLOPT_TIMEOUT        => 15,
    ]);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    return ['status' => $httpCode, 'body' => json_decode($response, true) ?? $response];
}

function apiPost(string $path, array $body, array $config): array {
    $token = authenticate($config);
    $url = apiBaseUrl($config) . $path;

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => [
            "Authorization: Bearer $token",
            'Content-Type: application/json',
        ],
        CURLOPT_POSTFIELDS     => json_encode($body),
        CURLOPT_TIMEOUT        => 15,
    ]);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    return ['status' => $httpCode, 'body' => json_decode($response, true) ?? $response];
}

// --- Route Handling ---

$action = $_GET['action'] ?? '';

switch ($action) {
    case 'locations':
        $county = $_GET['needle'] ?? '';
        if (strlen($county) < 2) {
            echo json_encode(['error' => 'Needle must be at least 2 characters']);
            exit;
        }
        $countryCode = $_GET['country'] ?? 'RO';
        $result = apiGet("/search/location/$countryCode/" . urlencode($county), $config);
        http_response_code($result['status']);
        echo json_encode($result['body']);
        break;

    case 'cities':
        $county = $_GET['county'] ?? '';
        $needle = $_GET['needle'] ?? '';
        $countryCode = $_GET['country'] ?? 'RO';
        if (!$county || strlen($needle) < 2) {
            echo json_encode(['error' => 'County required, needle must be at least 2 characters']);
            exit;
        }
        $result = apiGet("/search/city/$countryCode/" . urlencode($county) . "/" . urlencode($needle), $config);
        http_response_code($result['status']);
        echo json_encode($result['body']);
        break;

    case 'streets':
        $city = $_GET['city'] ?? '';
        $county = $_GET['county'] ?? '';
        $needle = $_GET['needle'] ?? '';
        $countryCode = $_GET['country'] ?? 'RO';
        if (!$city || !$county || strlen($needle) < 2) {
            echo json_encode(['error' => 'City, county required, needle must be at least 2 characters']);
            exit;
        }
        $result = apiGet("/search/street/$countryCode/" . urlencode($city) . "/" . urlencode($county) . "/" . urlencode($needle), $config);
        http_response_code($result['status']);
        echo json_encode($result['body']);
        break;

    case 'postal-code':
        $city = $_GET['city'] ?? '';
        $county = $_GET['county'] ?? '';
        $street = $_GET['street'] ?? '';
        $countryCode = $_GET['country'] ?? 'RO';
        if (!$city || !$county) {
            echo json_encode(['error' => 'City and county required']);
            exit;
        }
        $streetParam = $street ? "/" . urlencode($street) : '';
        $result = apiGet("/search/postal-code/$countryCode/" . urlencode($city) . "/" . urlencode($county) . $streetParam, $config);
        http_response_code($result['status']);
        echo json_encode($result['body']);
        break;

    case 'shipping-points':
        $county = $_GET['county'] ?? '';
        if (!$county) {
            echo json_encode(['error' => 'County required']);
            exit;
        }
        $result = apiPost("/shipping-points/list/$county", [], $config);
        http_response_code($result['status']);
        echo json_encode($result['body']);
        break;

    case 'shipping-points-localities':
        $result = apiPost("/shipping-points/localities-list", [], $config);
        http_response_code($result['status']);
        echo json_encode($result['body']);
        break;

    case 'services':
        $result = apiGet("/service/list", $config);
        http_response_code($result['status']);
        echo json_encode($result['body']);
        break;

    case 'price':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'POST required']);
            exit;
        }
        $input = json_decode(file_get_contents('php://input'), true);
        if (!$input) {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid JSON body']);
            exit;
        }

        // Build order body for pricing
        $sender = $config['sender'];
        $pkg = $config['default_package'];

        $orderBody = [
            'senderAddress' => [
                'contact' => [
                    'name'  => $sender['name'],
                    'phone' => $sender['phone'],
                    'email' => $sender['email'],
                ],
                'address' => [
                    'countryCode' => $sender['countryCode'],
                    'postalCode'  => $sender['postalCode'],
                    'city'        => $sender['city'],
                    'county'      => $sender['county'],
                    'street'      => $sender['street'],
                    'number'      => $sender['number'],
                ],
            ],
            'recipientAddress' => $input['recipientAddress'],
            'packages' => [
                'type'    => $input['packageType'] ?? $pkg['type'],
                'content' => $input['content'] ?? 'Produse',
                'list'    => [[
                    'weight' => (float)($input['weight'] ?? $pkg['weight']),
                    'width'  => (int)($input['width'] ?? $pkg['width']),
                    'height' => (int)($input['height'] ?? $pkg['height']),
                    'length' => (int)($input['length'] ?? $pkg['length']),
                ]],
            ],
            'service' => [
                'selectionType' => 'bestPrice',
            ],
        ];

        // Add shipping point if locker selected
        if (!empty($input['shippingPointId'])) {
            $orderBody['service']['shippingPointId'] = $input['shippingPointId'];
        }

        $result = apiPost("/order/price", $orderBody, $config);
        http_response_code($result['status']);
        echo json_encode($result['body']);
        break;

    case 'order':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'POST required']);
            exit;
        }

        $awbMode = $config['awb_mode'] ?? 'link';
        $input = json_decode(file_get_contents('php://input'), true);
        if (!$input) {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid JSON body']);
            exit;
        }

        $sender = $config['sender'];
        $pkg = $config['default_package'];

        $orderBody = [
            'senderAddress' => [
                'contact' => [
                    'name'  => $sender['name'],
                    'phone' => $sender['phone'],
                    'email' => $sender['email'],
                ],
                'address' => [
                    'countryCode' => $sender['countryCode'],
                    'postalCode'  => $sender['postalCode'],
                    'city'        => $sender['city'],
                    'county'      => $sender['county'],
                    'street'      => $sender['street'],
                    'number'      => $sender['number'],
                ],
            ],
            'recipientAddress' => $input['recipientAddress'],
            'packages' => [
                'type'    => $input['packageType'] ?? $pkg['type'],
                'content' => $input['content'] ?? 'Produse',
                'list'    => [[
                    'weight' => (float)($input['weight'] ?? $pkg['weight']),
                    'width'  => (int)($input['width'] ?? $pkg['width']),
                    'height' => (int)($input['height'] ?? $pkg['height']),
                    'length' => (int)($input['length'] ?? $pkg['length']),
                ]],
            ],
            'service' => [
                'selectionType' => 'bestPrice',
            ],
        ];

        if (!empty($input['serviceId'])) {
            $orderBody['service'] = [
                'selectionType' => 'byId',
                'serviceId'     => (int)$input['serviceId'],
            ];
        }

        if (!empty($input['shippingPointId'])) {
            $orderBody['service']['shippingPointId'] = $input['shippingPointId'];
        }

        if (!empty($input['extraOptions'])) {
            $orderBody['extraOptions'] = $input['extraOptions'];
        }

        if ($awbMode === 'link') {
            // Build one-tap link to Colete-Online dashboard
            $params = http_build_query([
                'sender_name'      => $sender['name'],
                'sender_phone'     => $sender['phone'],
                'sender_county'    => $sender['county'],
                'sender_city'      => $sender['city'],
                'sender_street'    => $sender['street'],
                'sender_number'    => $sender['number'],
                'recipient_name'   => $input['recipientAddress']['contact']['name'] ?? '',
                'recipient_phone'  => $input['recipientAddress']['contact']['phone'] ?? '',
                'recipient_county' => $input['recipientAddress']['address']['county'] ?? '',
                'recipient_city'   => $input['recipientAddress']['address']['city'] ?? '',
                'recipient_street' => $input['recipientAddress']['address']['street'] ?? '',
                'recipient_number' => $input['recipientAddress']['address']['number'] ?? '',
                'weight'           => $input['weight'] ?? $pkg['weight'],
            ]);
            echo json_encode([
                'mode' => 'link',
                'url'  => 'https://www.colete-online.ro/order/new?' . $params,
                'orderData' => $orderBody,
            ]);
        } else {
            // API mode - create order directly
            $result = apiPost("/order", $orderBody, $config);
            http_response_code($result['status']);
            echo json_encode(array_merge(['mode' => 'api'], (array)$result['body']));
        }
        break;

    default:
        http_response_code(400);
        echo json_encode(['error' => 'Unknown action. Valid: locations, cities, streets, postal-code, shipping-points, shipping-points-localities, services, price, order']);
        break;
}
```

**Step 2: Commit**

```bash
git add proxy/
git commit -m "feat: PHP proxy with OAuth2 auth, token caching, and all API routes"
```

---

### Task 3: Widget CSS

**Files:**
- Create: `src/widget.css`

**Step 1: Write the full widget CSS**

The CSS must be self-contained, scoped under `.col-widget`, mobile-first, with dark mode support via CSS custom properties. System font stack. Minimal and clean.

Key UI elements:
- `.col-widget` - outer container
- `.col-step` - step container (hidden/visible)
- `.col-card` - delivery type selection cards (address vs locker)
- `.col-input`, `.col-select` - form inputs
- `.col-autocomplete` - dropdown suggestion list
- `.col-locker-list` - locker results grid
- `.col-locker-item` - individual locker card
- `.col-price-box` - price display
- `.col-btn` - primary action button
- `.col-back` - back navigation
- `.col-loading` - spinner overlay

Color scheme uses CSS variables for easy theming:
```css
--col-bg: #ffffff
--col-text: #1a1a1a
--col-border: #e5e7eb
--col-accent: #2563eb
--col-accent-hover: #1d4ed8
--col-success: #16a34a
--col-muted: #6b7280
--col-card-bg: #f9fafb
--col-input-bg: #ffffff
```

**Step 2: Commit**

```bash
git add src/widget.css
git commit -m "feat: widget CSS with dark mode, mobile-first responsive design"
```

---

### Task 4: Widget JS - Core Structure & Rendering

**Files:**
- Create: `src/widget.js`

**Step 1: Write the widget JS with IIFE structure**

The widget is wrapped in an IIFE that:
1. Finds the container element (`#colete-online-shipping` or `[data-colete-online]`)
2. Reads `data-*` config attributes
3. Injects CSS into `<head>` (the full widget.css content, inlined as a string)
4. Renders Step 1 (delivery type selection)
5. Manages state internally
6. Emits `colete-online:selected` CustomEvent on completion

Internal state:
```js
{
    step: 1,               // 1=type, 2=address/locker, 3=price
    deliveryType: null,    // 'address' | 'locker'
    county: null,
    city: null,
    street: null,
    number: '',
    postalCode: '',
    building: '',
    entrance: '',
    apartment: '',
    floor: '',
    recipientName: '',
    recipientPhone: '',
    recipientEmail: '',
    selectedLocker: null,
    priceData: null,
    serviceId: null,
}
```

Key functions:
- `render()` - re-renders current step
- `renderStep1()` - delivery type cards
- `renderStep2Address()` - address form with autocomplete
- `renderStep2Locker()` - locker selection
- `renderStep3Price()` - price display + confirm
- `api(action, params)` - fetch wrapper to proxy
- `emit(data)` - dispatch custom event
- `debounce(fn, ms)` - for autocomplete inputs

**Step 2: Commit**

```bash
git add src/widget.js
git commit -m "feat: widget JS core - IIFE structure, state management, rendering"
```

---

### Task 5: Widget JS - Step 1 (Delivery Type Selection)

**Files:**
- Modify: `src/widget.js`

**Step 1: Implement renderStep1()**

Two clickable cards side by side:
- Card 1: Icon (house) + "La adresa" + subtitle "Livrare la usa"
- Card 2: Icon (box) + "La EasyBox / Locker" + subtitle "Ridicare din punct de livrare"

Plus recipient info fields above (name, phone, email) since both flows need them.

On card click -> set `deliveryType`, go to step 2.

**Step 2: Test in browser**

Open `demo/index.html` in Chrome. Verify:
- Two cards render
- Click transitions to step 2 placeholder
- Responsive on mobile

**Step 3: Commit**

```bash
git add src/widget.js
git commit -m "feat: step 1 - delivery type selection UI with recipient info"
```

---

### Task 6: Widget JS - Step 2a (Address Form with Autocomplete)

**Files:**
- Modify: `src/widget.js`

**Step 1: Implement renderStep2Address()**

Form fields:
1. **Judet** - searchable dropdown. On type (debounced 300ms), calls `?action=locations&needle=X`. Shows suggestions. On select, stores county.
2. **Oras** - autocomplete. Calls `?action=cities&county=X&needle=Y`. On select, stores city.
3. **Strada** - autocomplete. Calls `?action=streets&city=X&county=Y&needle=Z`. On select, stores street.
4. **Numar** - free text input
5. **Bloc / Scara / Etaj / Apartament** - optional row of small inputs
6. **Cod postal** - auto-fetched via `?action=postal-code&city=X&county=Y&street=Z`. Editable.

Back button to return to step 1.
"Continua" button (disabled until county+city+street+number filled) -> go to step 3.

Autocomplete behavior:
- Show dropdown below input with matches
- Keyboard navigation (up/down/enter)
- Click to select
- Close on blur (with slight delay for click)
- Minimum 2 characters to trigger search

**Step 2: Test in browser with PHP proxy running**

Start local PHP server:
```bash
cd proxy && php -S localhost:8080
```

Test autocomplete flow in Chrome.

**Step 3: Commit**

```bash
git add src/widget.js
git commit -m "feat: step 2a - address form with autocomplete for county, city, street"
```

---

### Task 7: Widget JS - Step 2b (Locker Selection)

**Files:**
- Modify: `src/widget.js`

**Step 1: Implement renderStep2Locker()**

1. **Judet** - same searchable dropdown as address form
2. On county select, fetch `?action=shipping-points&county=X`
3. Display locker list as cards:
   - Courier logo/name (SameDay, FanCourier, DPD, etc.)
   - Locker name
   - Address
   - Schedule (if available)
4. Search/filter input to filter the list by name or address
5. On click -> select locker (highlight), show "Continua" button -> go to step 3

Back button to return to step 1.

**Step 2: Test in browser**

Verify locker list loads and filtering works.

**Step 3: Commit**

```bash
git add src/widget.js
git commit -m "feat: step 2b - locker/easybox selection with county-based filtering"
```

---

### Task 8: Widget JS - Step 3 (Price Estimation & Confirmation)

**Files:**
- Modify: `src/widget.js`

**Step 1: Implement renderStep3Price()**

1. Show loading spinner
2. Call `POST ?action=price` with:
   - recipientAddress (from step 2a or 2b)
   - weight/dimensions from data-* attributes
   - shippingPointId (if locker selected)
3. Display result:
   - Courier name + service name
   - Price with and without VAT
   - Estimated delivery time (if available)
4. Summary of selected address/locker
5. "Confirma livrarea" button -> emit event + show success state

On confirm, dispatch:
```js
new CustomEvent('colete-online:selected', {
    detail: {
        type: state.deliveryType,
        address: { county, city, street, number, postalCode, building, entrance, floor, apartment },
        locker: state.selectedLocker,
        price: state.priceData,
        serviceId: state.serviceId,
        recipientName: state.recipientName,
        recipientPhone: state.recipientPhone,
        recipientEmail: state.recipientEmail,
    },
    bubbles: true,
})
```

**Step 2: Test full flow in browser**

Test both address and locker flows end-to-end.

**Step 3: Commit**

```bash
git add src/widget.js
git commit -m "feat: step 3 - price estimation, confirmation, and event emission"
```

---

### Task 9: Build Script (Bundle JS + CSS)

**Files:**
- Create: `build.js`

**Step 1: Write a simple Node.js build script**

No build tools needed. Just a script that:
1. Reads `src/widget.css`
2. Reads `src/widget.js`
3. Replaces the CSS placeholder in widget.js with the actual CSS content
4. Minifies (basic: remove comments, collapse whitespace) or just concatenate
5. Writes to `dist/colete-online-widget.js`
6. Copies `proxy/proxy.php` to `dist/proxy.php`

```bash
node build.js
```

**Step 2: Commit**

```bash
git add build.js
git commit -m "feat: build script to bundle JS + CSS into dist/"
```

---

### Task 10: Demo Page Polish & Full Integration Test

**Files:**
- Modify: `demo/index.html`

**Step 1: Update demo page**

- Add product weight selector (simulate per-product weights)
- Add dark mode toggle
- Show the emitted event data nicely formatted
- Add instructions text

**Step 2: Full end-to-end test with Chrome DevTools**

1. Start PHP proxy: `cd proxy && php -S localhost:8080`
2. Open `demo/index.html` in Chrome
3. Test address flow: select county -> city -> street -> number -> get price -> confirm
4. Test locker flow: select county -> pick locker -> get price -> confirm
5. Verify event emission in console
6. Test on mobile viewport (Chrome DevTools device mode)
7. Test dark mode
8. Verify no console errors

**Step 3: Commit**

```bash
git add demo/
git commit -m "feat: polished demo page with dark mode toggle and event display"
```

---

### Task 11: Create GitHub Repository & Push

**Step 1: Create public GitHub repo**

```bash
cd /path/to/colete-online-widget
gh repo create colete-online-widget --public --description "Plug-and-play JavaScript widget for Colete-Online.ro shipping integration on static websites" --source=. --push
```

**Step 2: Verify on GitHub**

Check the repo is public and README renders correctly.

---

### Task 12: Test with Chrome DevTools (Live)

**Step 1: Open demo in browser and take snapshots**

Use Chrome DevTools MCP tools to:
1. Navigate to the demo page
2. Take screenshots of each step
3. Verify accessibility (a11y tree)
4. Test mobile viewport
5. Check network requests to proxy
6. Verify no console errors

**Step 2: Fix any issues found**

**Step 3: Final commit**

```bash
git add -A
git commit -m "fix: address issues found during Chrome DevTools testing"
git push
```
