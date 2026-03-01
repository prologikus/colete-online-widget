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
