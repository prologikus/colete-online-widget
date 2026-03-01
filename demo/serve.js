// Simple dev server with mock proxy for testing
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const ROOT = path.join(__dirname, '..');

const MIME = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
};

// Mock data for testing
const MOCK_LOCATIONS = [
    { name: 'Mures', county: 'Mures', countyCode: 'MS' },
    { name: 'Cluj', county: 'Cluj', countyCode: 'CJ' },
    { name: 'Bucuresti', county: 'Bucuresti', countyCode: 'B' },
    { name: 'Timis', county: 'Timis', countyCode: 'TM' },
    { name: 'Iasi', county: 'Iasi', countyCode: 'IS' },
    { name: 'Constanta', county: 'Constanta', countyCode: 'CT' },
    { name: 'Brasov', county: 'Brasov', countyCode: 'BV' },
    { name: 'Sibiu', county: 'Sibiu', countyCode: 'SB' },
    { name: 'Dolj', county: 'Dolj', countyCode: 'DJ' },
    { name: 'Bihor', county: 'Bihor', countyCode: 'BH' },
];

const MOCK_CITIES = {
    'Mures': [
        { city: 'Targu Mures', name: 'Targu Mures' },
        { city: 'Reghin', name: 'Reghin' },
        { city: 'Sighisoara', name: 'Sighisoara' },
        { city: 'Tarnaveni', name: 'Tarnaveni' },
    ],
    'Cluj': [
        { city: 'Cluj-Napoca', name: 'Cluj-Napoca' },
        { city: 'Turda', name: 'Turda' },
        { city: 'Dej', name: 'Dej' },
        { city: 'Campia Turzii', name: 'Campia Turzii' },
    ],
    'Bucuresti': [
        { city: 'Bucuresti Sector 1', name: 'Bucuresti Sector 1' },
        { city: 'Bucuresti Sector 2', name: 'Bucuresti Sector 2' },
        { city: 'Bucuresti Sector 3', name: 'Bucuresti Sector 3' },
        { city: 'Bucuresti Sector 4', name: 'Bucuresti Sector 4' },
        { city: 'Bucuresti Sector 5', name: 'Bucuresti Sector 5' },
        { city: 'Bucuresti Sector 6', name: 'Bucuresti Sector 6' },
    ],
};

const MOCK_STREETS = [
    { street: 'Strada Mioritei', name: 'Strada Mioritei' },
    { street: 'Strada Principala', name: 'Strada Principala' },
    { street: 'Bulevardul 1 Decembrie 1918', name: 'Bulevardul 1 Decembrie 1918' },
    { street: 'Strada Libertatii', name: 'Strada Libertatii' },
    { street: 'Strada Republicii', name: 'Strada Republicii' },
];

const MOCK_LOCKERS = [
    { id: 'SP001', name: 'EasyBox Kaufland Mures Mall', courier: 'SameDay', address: 'Str. Gh. Doja nr. 243, Targu Mures', schedule: 'Non-stop', county: 'Mures', city: 'Targu Mures' },
    { id: 'SP002', name: 'EasyBox Mega Image Cornisa', courier: 'SameDay', address: 'Str. Cornisa nr. 1, Targu Mures', schedule: 'L-D: 08:00-22:00', county: 'Mures', city: 'Targu Mures' },
    { id: 'SP003', name: 'FanBox Petrom Pandurilor', courier: 'FanCourier', address: 'Str. Pandurilor nr. 85, Targu Mures', schedule: 'Non-stop', county: 'Mures', city: 'Targu Mures' },
    { id: 'SP004', name: 'DPD Pickup Tudor Vladimirescu', courier: 'DPD', address: 'Str. Tudor Vladimirescu nr. 54, Targu Mures', schedule: 'L-V: 09:00-18:00, S: 09:00-13:00', county: 'Mures', city: 'Targu Mures' },
    { id: 'SP005', name: 'Cargus Ship&Go Lidl', courier: 'Cargus', address: 'Bd. 1848 nr. 45, Targu Mures', schedule: 'L-D: 07:00-22:00', county: 'Mures', city: 'Targu Mures' },
    { id: 'SP006', name: 'EasyBox Profi Budai Nagy', courier: 'SameDay', address: 'Str. Budai Nagy Antal nr. 12, Targu Mures', schedule: 'Non-stop', county: 'Mures', city: 'Targu Mures' },
];

function handleProxy(req, res) {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const action = url.searchParams.get('action');
    const needle = (url.searchParams.get('needle') || '').toLowerCase();
    const county = url.searchParams.get('county') || '';

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');

    // Simulate 200ms API latency
    setTimeout(() => {
        switch (action) {
            case 'locations': {
                const results = MOCK_LOCATIONS.filter(l => l.name.toLowerCase().includes(needle));
                res.end(JSON.stringify(results));
                break;
            }
            case 'cities': {
                const cityList = MOCK_CITIES[county] || MOCK_CITIES['Mures'];
                const results = cityList.filter(c => c.name.toLowerCase().includes(needle));
                res.end(JSON.stringify(results));
                break;
            }
            case 'streets': {
                const results = MOCK_STREETS.filter(s => s.name.toLowerCase().includes(needle));
                res.end(JSON.stringify(results));
                break;
            }
            case 'postal-code': {
                res.end(JSON.stringify([{ postalCode: '540' + String(Math.floor(Math.random() * 900) + 100) }]));
                break;
            }
            case 'shipping-points': {
                res.end(JSON.stringify(MOCK_LOCKERS));
                break;
            }
            case 'services': {
                res.end(JSON.stringify([
                    { id: 1, name: 'Standard', courier: 'FanCourier' },
                    { id: 2, name: 'Express', courier: 'SameDay' },
                ]));
                break;
            }
            case 'price': {
                let body = '';
                req.on('data', chunk => body += chunk);
                req.on('end', () => {
                    const data = JSON.parse(body || '{}');
                    const weight = data.weight || 0.5;
                    const basePrice = 12 + weight * 3;
                    res.end(JSON.stringify({
                        price: parseFloat(basePrice.toFixed(2)),
                        totalPrice: parseFloat(basePrice.toFixed(2)),
                        total: parseFloat(basePrice.toFixed(2)),
                        courierName: 'FanCourier',
                        serviceName: 'Standard',
                        serviceId: 1,
                        noVat: parseFloat((basePrice / 1.19).toFixed(2)),
                    }));
                });
                return; // Don't end response yet
            }
            case 'order': {
                let body = '';
                req.on('data', chunk => body += chunk);
                req.on('end', () => {
                    res.end(JSON.stringify({
                        mode: 'link',
                        url: 'https://www.colete-online.ro/order/new?demo=true',
                    }));
                });
                return;
            }
            default:
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Unknown action: ' + action }));
        }
    }, 200);
}

const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);

    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.statusCode = 204;
        res.end();
        return;
    }

    // Mock proxy
    if (url.pathname === '/proxy.php' || url.pathname === '/proxy') {
        return handleProxy(req, res);
    }

    // Static file serving
    let filePath = path.join(ROOT, url.pathname === '/' ? '/demo/index.html' : url.pathname);
    const ext = path.extname(filePath);

    if (!fs.existsSync(filePath)) {
        res.statusCode = 404;
        res.end('Not found: ' + url.pathname);
        return;
    }

    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
    console.log(`Dev server running at http://localhost:${PORT}`);
    console.log(`Demo page: http://localhost:${PORT}/demo/index.html`);
    console.log(`Mock proxy: http://localhost:${PORT}/proxy.php?action=...`);
    console.log('\nPress Ctrl+C to stop');
});
