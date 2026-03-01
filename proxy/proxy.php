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
