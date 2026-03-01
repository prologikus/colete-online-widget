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

```bash
cp proxy/config.example.php proxy/config.php
# Edit proxy/config.php with your credentials
```

Upload `proxy/proxy.php`, `proxy/config.php`, and `proxy/.htaccess` to your hosting.

### 2. Add the widget to your page

```html
<div id="colete-online-shipping"
     data-proxy-url="/proxy.php"
     data-weight="0.5"
     data-country="RO">
</div>
<script src="colete-online-widget.js"></script>
```

### 3. Listen for the selection event

```js
document.addEventListener('colete-online:selected', (e) => {
    console.log(e.detail);
    // { type, address, locker, price, serviceId, recipientName, recipientPhone }
});
```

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

## Development

```bash
# Start local PHP proxy for testing
cd proxy && php -S localhost:8080

# Open demo page
open demo/index.html

# Build for production
node build.js
```

## License

MIT
