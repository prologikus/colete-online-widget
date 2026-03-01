#!/usr/bin/env node

/**
 * build.js - Bundle widget JS + CSS into a single distributable file.
 *
 * Usage: node build.js
 *
 * What it does:
 *  1. Reads src/widget.css and src/widget.js
 *  2. Minifies CSS (strips comments, collapses whitespace)
 *  3. Injects the CSS into widget.js (replaces the CSS_PLACEHOLDER)
 *  4. Writes the bundled file to dist/colete-online-widget.js
 *  5. Copies proxy files to dist/
 *  6. Prints file sizes
 *
 * No dependencies - uses only Node.js built-in modules.
 */

const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

const ROOT = __dirname;
const SRC_CSS = path.join(ROOT, 'src', 'widget.css');
const SRC_JS = path.join(ROOT, 'src', 'widget.js');
const DIST_DIR = path.join(ROOT, 'dist');
const DIST_JS = path.join(DIST_DIR, 'colete-online-widget.js');

const PROXY_FILES = [
    { src: path.join(ROOT, 'proxy', 'proxy.php'),          dest: path.join(DIST_DIR, 'proxy.php') },
    { src: path.join(ROOT, 'proxy', 'config.example.php'), dest: path.join(DIST_DIR, 'config.example.php') },
    { src: path.join(ROOT, 'proxy', '.htaccess'),           dest: path.join(DIST_DIR, '.htaccess') },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    return (bytes / 1024).toFixed(1) + ' KB';
}

/**
 * Minify CSS: remove comments and collapse whitespace.
 * This is intentionally simple - no dependency needed.
 */
function minifyCSS(css) {
    return css
        // Remove CSS comments (/* ... */)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        // Collapse runs of whitespace (spaces, tabs, newlines) into a single space
        .replace(/\s+/g, ' ')
        // Remove spaces around { } ; : ,
        .replace(/\s*([{}:;,])\s*/g, '$1')
        // Remove trailing semicolons before closing braces
        .replace(/;}/g, '}')
        .trim();
}

/**
 * Escape CSS content so it is safe to embed inside a JS single-quoted string.
 *  - Backslashes  ->  \\
 *  - Single quotes -> \'
 *  - Newlines are already collapsed by minifyCSS, but handle them just in case
 */
function escapeForSingleQuotedString(str) {
    return str
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '');
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function build() {
    console.log('Building colete-online-widget...\n');

    // 1. Ensure dist/ exists
    if (!fs.existsSync(DIST_DIR)) {
        fs.mkdirSync(DIST_DIR, { recursive: true });
        console.log('  Created dist/ directory');
    }

    // 2. Read sources
    const cssRaw = fs.readFileSync(SRC_CSS, 'utf8');
    const jsRaw = fs.readFileSync(SRC_JS, 'utf8');

    console.log('  Source sizes:');
    console.log('    widget.css  ' + formatSize(Buffer.byteLength(cssRaw)));
    console.log('    widget.js   ' + formatSize(Buffer.byteLength(jsRaw)));

    // 3. Minify CSS
    const cssMinified = minifyCSS(cssRaw);

    // 4. Escape for embedding inside a single-quoted JS string
    const cssEscaped = escapeForSingleQuotedString(cssMinified);

    // 5. Replace the placeholder in widget.js
    const placeholder = "var CSS = '/* CSS_PLACEHOLDER */';";
    const replacement = "var CSS = '" + cssEscaped + "';";

    if (jsRaw.indexOf(placeholder) === -1) {
        console.error('\n  ERROR: Could not find CSS_PLACEHOLDER in widget.js');
        console.error('  Expected line: ' + placeholder);
        process.exit(1);
    }

    const jsBundled = jsRaw.replace(placeholder, replacement);

    // 6. Write the bundled JS
    fs.writeFileSync(DIST_JS, jsBundled, 'utf8');

    // 7. Copy proxy files
    for (const file of PROXY_FILES) {
        if (fs.existsSync(file.src)) {
            fs.copyFileSync(file.src, file.dest);
        } else {
            console.warn('  WARNING: ' + file.src + ' not found, skipping');
        }
    }

    // 8. Print output sizes
    console.log('\n  Output files:');

    const distJS = fs.statSync(DIST_JS);
    console.log('    dist/colete-online-widget.js  ' + formatSize(distJS.size));

    for (const file of PROXY_FILES) {
        const basename = path.basename(file.dest);
        if (fs.existsSync(file.dest)) {
            const stat = fs.statSync(file.dest);
            console.log('    dist/' + basename + '  ' + formatSize(stat.size));
        }
    }

    const cssReduction = ((1 - cssMinified.length / cssRaw.length) * 100).toFixed(0);
    console.log('\n  CSS minification: ' + formatSize(Buffer.byteLength(cssRaw)) + ' -> ' + formatSize(Buffer.byteLength(cssMinified)) + ' (-' + cssReduction + '%)');

    console.log('\n  Build complete!');
}

build();
