<?php
declare(strict_types=1);

@ini_set('display_errors', '0');
ob_start();

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate');

$rootDir = __DIR__;
$dataDir = $rootDir . DIRECTORY_SEPARATOR . 'data';
$uploadsDir = $rootDir . DIRECTORY_SEPARATOR . 'uploads';
$authFile = $dataDir . DIRECTORY_SEPARATOR . 'auth.json';
$contentFile = $dataDir . DIRECTORY_SEPARATOR . 'site-overrides.json';

function jsonResponse(array $payload, int $status = 200): void {
    if (ob_get_length()) {
        ob_clean();
    }
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function ensureDirectories(string $dataDir, string $uploadsDir): void {
    if (!is_dir($dataDir)) {
        @mkdir($dataDir, 0750, true);
    }
    if (!is_dir($uploadsDir)) {
        @mkdir($uploadsDir, 0755, true);
    }
    $htaccessPath = $dataDir . DIRECTORY_SEPARATOR . '.htaccess';
    if (!file_exists($htaccessPath)) {
        @file_put_contents($htaccessPath, "Order allow,deny\nDeny from all\n<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n");
    }
}

function safeWriteJson(string $path, array $data): bool {
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        return false;
    }
    $written = @file_put_contents($path, $json, LOCK_EX);
    if ($written === false) {
        $written = @file_put_contents($path, $json);
    }
    return $written !== false;
}

const ADMIN_COOKIE_NAME = 'psbnmb_admin_session';

function sendSessionCookie(string $token, int $maxAgeSec): void {
    $cookieVal = $maxAgeSec <= 0
        ? ADMIN_COOKIE_NAME . '=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None; Partitioned'
        : ADMIN_COOKIE_NAME . '=' . rawurlencode($token) . '; Path=/; Max-Age=' . $maxAgeSec . '; HttpOnly; Secure; SameSite=None; Partitioned';
    header('Set-Cookie: ' . $cookieVal, false);
}

function extractAuthToken(): array {
    $auth = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? '';
    if (!$auth && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        foreach ($headers as $k => $v) {
            if (strtolower($k) === 'authorization') {
                $auth = $v;
                break;
            }
        }
    }
    if (preg_match('/Bearer\s+(.+)$/i', $auth, $matches)) {
        $bearer = trim($matches[1]);
        if ($bearer !== '') {
            return ['token' => $bearer, 'source' => 'header'];
        }
    }
    $alt = trim((string)($_SERVER['HTTP_X_ADMIN_TOKEN'] ?? ''));
    if ($alt !== '') {
        return ['token' => $alt, 'source' => 'header'];
    }
    $cookieToken = trim((string)($_COOKIE[ADMIN_COOKIE_NAME] ?? ''));
    if ($cookieToken !== '' && preg_match('/^[A-Za-z0-9_.-]+$/', $cookieToken)) {
        return ['token' => $cookieToken, 'source' => 'cookie'];
    }
    return ['token' => '', 'source' => 'none'];
}

function verifyCookieCsrf(): bool {
    $xrw = trim((string)($_SERVER['HTTP_X_REQUESTED_WITH'] ?? ''));
    if ($xrw !== '') {
        return true;
    }
    $origin = trim((string)($_SERVER['HTTP_ORIGIN'] ?? ''));
    if ($origin === '') {
        return false;
    }
    $parsed = @parse_url($origin);
    if (!is_array($parsed) || empty($parsed['host'])) {
        return false;
    }
    $originHost = strtolower($parsed['host']) . (isset($parsed['port']) ? ':' . $parsed['port'] : '');
    $xfHostRaw = (string)($_SERVER['HTTP_X_FORWARDED_HOST'] ?? '');
    $xfHost = strtolower(trim(explode(',', $xfHostRaw)[0]));
    $host = strtolower(trim((string)($_SERVER['HTTP_HOST'] ?? '')));
    $expectedHost = $xfHost !== '' ? $xfHost : $host;
    return $expectedHost !== '' && $originHost === $expectedHost;
}

function base64UrlEncode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string {
    $remainder = strlen($data) % 4;
    if ($remainder) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    $decoded = base64_decode(strtr($data, '-_', '+/'), true);
    return $decoded === false ? '' : $decoded;
}

function loadAuthState(string $authFile): ?array {
    if (file_exists($authFile)) {
        $raw = @file_get_contents($authFile);
        $parsed = $raw ? json_decode($raw, true) : null;
        if (is_array($parsed) && !empty($parsed['passwordHash']) && !empty($parsed['tokenSecret'])) {
            return $parsed;
        }
    }
    $envPass = trim((string)(getenv('ADMIN_PASSCODE') ?: ''));
    if (strlen($envPass) >= 4) {
        $state = [
            'passwordHash' => password_hash($envPass, PASSWORD_DEFAULT),
            'tokenSecret' => bin2hex(random_bytes(32)),
            'updatedAt' => gmdate('c'),
        ];
        safeWriteJson($authFile, $state);
        return $state;
    }
    return null;
}

function createToken(string $secret): string {
    $payload = base64UrlEncode((string)json_encode([
        'role' => 'admin',
        'exp' => time() + (12 * 3600),
        'nonce' => bin2hex(random_bytes(8)),
    ]));
    $sig = base64UrlEncode(hash_hmac('sha256', $payload, $secret, true));
    return $payload . '.' . $sig;
}

function verifyToken(string $token, string $secret): bool {
    if (!$token || strpos($token, '.') === false) {
        return false;
    }
    [$payload, $sig] = explode('.', $token, 2);
    if (!$payload || !$sig) {
        return false;
    }
    $expected = base64UrlEncode(hash_hmac('sha256', $payload, $secret, true));
    if (!hash_equals($expected, $sig)) {
        return false;
    }
    $decoded = json_decode(base64UrlDecode($payload), true);
    return is_array($decoded)
        && ($decoded['role'] ?? '') === 'admin'
        && isset($decoded['exp'])
        && (int)$decoded['exp'] > time();
}

function isSafeUrl(string $url): bool {
    $trimmed = trim($url);
    if ($trimmed === '') {
        return true;
    }
    if (preg_match('/^(javascript|vbscript|data):/i', $trimmed)) {
        return false;
    }
    if (preg_match('/^(https?:\/\/|mailto:|tel:|#|\/|\.)/i', $trimmed)) {
        return true;
    }
    return strpos($trimmed, ':') === false;
}

function sanitizeSafeHtml(string $html): string {
    $cleaned = preg_replace('/<script[\s\S]*?>[\s\S]*?<\/script>/i', '', $html) ?? '';
    $cleaned = preg_replace('/<style[\s\S]*?>[\s\S]*?<\/style>/i', '', $cleaned) ?? '';
    $cleaned = preg_replace('/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/i', '', $cleaned) ?? '';
    $cleaned = preg_replace('/<(object|embed|svg|form|meta|link)[^>]*>[\s\S]*?<\/\1>/i', '', $cleaned) ?? '';
    $cleaned = preg_replace('/<(script|style|iframe|object|embed|svg|form|meta|link)[^>]*\/?>/i', '', $cleaned) ?? '';

    $allowed = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'h3', 'h4', 'blockquote', 'a'];
    $cleaned = preg_replace_callback('/<\/?([a-zA-Z0-9-]+)([^>]*)>/', function ($m) use ($allowed) {
        $full = $m[0];
        $tag = strtolower($m[1]);
        $attrs = $m[2] ?? '';
        $isClose = strlen($full) > 1 && $full[1] === '/';
        if (!in_array($tag, $allowed, true)) {
            return '';
        }
        if ($isClose) {
            return $tag === 'br' ? '' : '</' . $tag . '>';
        }
        if ($tag === 'br') {
            return '<br>';
        }
        if ($tag === 'a') {
            $href = '#';
            if (preg_match('/\bhref\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+))/i', $attrs, $hm)) {
                $cand = trim($hm[1] !== '' ? $hm[1] : ($hm[2] !== '' ? $hm[2] : ($hm[3] ?? '')));
                if ($cand !== '' && isSafeUrl($cand)) {
                    $href = $cand;
                }
            }
            return '<a href="' . htmlspecialchars($href, ENT_QUOTES, 'UTF-8') . '" target="_blank" rel="noopener noreferrer">';
        }
        return '<' . $tag . '>';
    }, $cleaned) ?? '';

    return substr($cleaned, 0, 30000);
}

function sanitizeRapotPageRecord($raw): ?array {
    if (!is_array($raw)) {
        return null;
    }
    $bannerImg = isset($raw['bannerImg']) && is_string($raw['bannerImg']) ? trim($raw['bannerImg']) : '';
    if ($bannerImg !== '' && !isSafeUrl($bannerImg)) {
        $bannerImg = '';
    }
    $authorHref = isset($raw['authorHref']) && is_string($raw['authorHref']) ? trim($raw['authorHref']) : '';
    if ($authorHref !== '' && !isSafeUrl($authorHref)) {
        $authorHref = '';
    }
    $classes = [];
    if (isset($raw['classes']) && is_array($raw['classes'])) {
        foreach ($raw['classes'] as $idx => $cls) {
            if (count($classes) >= 30 || !is_array($cls)) {
                continue;
            }
            $cid = isset($cls['id']) && is_string($cls['id']) && preg_match('/^[a-zA-Z0-9_-]{1,60}$/', trim($cls['id']))
                ? trim($cls['id'])
                : 'kelas_' . ((int)$idx + 1);
            $cname = isset($cls['name']) && is_string($cls['name']) ? substr(trim($cls['name']), 0, 80) : '';
            if ($cname === '') {
                continue;
            }
            $links = [];
            if (isset($cls['links']) && is_array($cls['links'])) {
                foreach ($cls['links'] as $j => $lnk) {
                    if (count($links) >= 40 || !is_array($lnk)) {
                        continue;
                    }
                    $lid = isset($lnk['id']) && is_string($lnk['id']) && preg_match('/^[a-zA-Z0-9_-]{1,60}$/', trim($lnk['id']))
                        ? trim($lnk['id'])
                        : $cid . '_' . ((int)$j + 1);
                    $label = isset($lnk['label']) && is_string($lnk['label']) ? substr(trim($lnk['label']), 0, 60) : '';
                    $href = isset($lnk['href']) && is_string($lnk['href']) ? trim($lnk['href']) : '';
                    if ($label === '' || ($href !== '' && !isSafeUrl($href))) {
                        continue;
                    }
                    $links[] = ['id' => $lid, 'label' => $label, 'href' => substr($href, 0, 1000)];
                }
            }
            $classes[] = ['id' => $cid, 'name' => $cname, 'links' => $links];
        }
    }
    return [
        'title' => isset($raw['title']) && is_string($raw['title']) ? substr(trim($raw['title']), 0, 150) : 'PENGISIAN NILAI RAPOT',
        'unitLabel' => isset($raw['unitLabel']) && is_string($raw['unitLabel']) ? substr(trim($raw['unitLabel']), 0, 150) : '',
        'yearLabel' => isset($raw['yearLabel']) && is_string($raw['yearLabel']) ? substr(trim($raw['yearLabel']), 0, 80) : '',
        'date' => isset($raw['date']) && is_string($raw['date']) ? substr(trim($raw['date']), 0, 80) : '',
        'author' => isset($raw['author']) && is_string($raw['author']) ? substr(trim($raw['author']), 0, 80) : '',
        'authorHref' => substr($authorHref, 0, 1000),
        'bannerImg' => substr($bannerImg, 0, 1000),
        'category' => isset($raw['category']) && is_string($raw['category']) ? substr(trim($raw['category']), 0, 60) : 'Kegiatan',
        'classes' => $classes,
    ];
}

function sanitizeCollections($raw): array {
    $validArticleCats = ['category_ui' => 'Berita', 'category_design' => 'Kegiatan', 'category_ecommerce' => 'Catatan'];
    $validGalleryCats = [
        'category_detailed' => 'Biografi',
        'category_vimeo-videos' => 'Kegiatan',
        'category_mockups' => 'Bangunan',
        'category_soundcloud' => 'SoundCloud',
        'category_youtube-videos' => 'YouTube Videos',
    ];
    $validGalleryModes = ['lightbox-image', 'lightbox-iframe', 'ajax', 'link'];

    $col = [
        'articles' => [],
        'gallery' => [],
        'rapotHeading' => '',
        'rapotLinks' => [],
        'rapotPages' => new stdClass(),
        'themeColors' => new stdClass(),
    ];
    if (!is_array($raw)) {
        return $col;
    }

    if (isset($raw['articles']) && is_array($raw['articles'])) {
        $seen = [];
        foreach ($raw['articles'] as $entry) {
            if (count($col['articles']) >= 100 || !is_array($entry)) {
                continue;
            }
            $id = isset($entry['id']) && is_string($entry['id']) ? trim($entry['id']) : '';
            if (!preg_match('/^[a-zA-Z0-9_-]{1,60}$/', $id) || isset($seen[$id])) {
                continue;
            }
            $seen[$id] = true;
            $catKey = isset($entry['categoryKey']) && is_string($entry['categoryKey']) && isset($validArticleCats[$entry['categoryKey']])
                ? $entry['categoryKey']
                : 'category_ui';
            $catLabel = isset($entry['categoryLabel']) && is_string($entry['categoryLabel']) && trim($entry['categoryLabel']) !== ''
                ? substr(trim($entry['categoryLabel']), 0, 40)
                : $validArticleCats[$catKey];
            $image = isset($entry['image']) && is_string($entry['image']) ? trim($entry['image']) : '';
            if ($image !== '' && !isSafeUrl($image)) {
                $image = '';
            }
            $href = isset($entry['href']) && is_string($entry['href']) ? trim($entry['href']) : '';
            if ($href !== '' && !isSafeUrl($href)) {
                $href = '';
            }
            $sourceFile = isset($entry['sourceFile']) && is_string($entry['sourceFile']) ? trim($entry['sourceFile']) : '';
            if ($sourceFile !== '' && !isSafeUrl($sourceFile)) {
                $sourceFile = '';
            }
            $tags = [];
            if (isset($entry['tags']) && is_array($entry['tags'])) {
                foreach ($entry['tags'] as $t) {
                    if (count($tags) >= 15) {
                        break;
                    }
                    if (is_string($t) && trim($t) !== '') {
                        $tags[] = substr(trim($t), 0, 40);
                    }
                }
            }
            $col['articles'][] = [
                'id' => $id,
                'sourceFile' => substr($sourceFile, 0, 120),
                'deleted' => !empty($entry['deleted']),
                'title' => isset($entry['title']) && is_string($entry['title']) ? substr(trim($entry['title']), 0, 250) : '',
                'categoryKey' => $catKey,
                'categoryLabel' => $catLabel,
                'date' => isset($entry['date']) && is_string($entry['date']) ? substr(trim($entry['date']), 0, 80) : '',
                'author' => isset($entry['author']) && is_string($entry['author']) ? substr(trim($entry['author']), 0, 80) : '',
                'image' => substr($image, 0, 1000),
                'alt' => isset($entry['alt']) && is_string($entry['alt']) ? substr(trim($entry['alt']), 0, 250) : '',
                'href' => substr($href, 0, 1000),
                'bodyHtml' => isset($entry['bodyHtml']) && is_string($entry['bodyHtml']) ? sanitizeSafeHtml($entry['bodyHtml']) : '',
                'tags' => $tags,
            ];
        }
    }

    if (isset($raw['gallery']) && is_array($raw['gallery'])) {
        $seen = [];
        foreach ($raw['gallery'] as $entry) {
            if (count($col['gallery']) >= 150 || !is_array($entry)) {
                continue;
            }
            $id = isset($entry['id']) && is_string($entry['id']) ? trim($entry['id']) : '';
            if (!preg_match('/^[a-zA-Z0-9_-]{1,60}$/', $id) || isset($seen[$id])) {
                continue;
            }
            $seen[$id] = true;
            $catKey = isset($entry['categoryKey']) && is_string($entry['categoryKey']) && isset($validGalleryCats[$entry['categoryKey']])
                ? $entry['categoryKey']
                : 'category_mockups';
            $catLabel = isset($entry['categoryLabel']) && is_string($entry['categoryLabel']) && trim($entry['categoryLabel']) !== ''
                ? substr(trim($entry['categoryLabel']), 0, 40)
                : $validGalleryCats[$catKey];
            $mediaMode = isset($entry['mediaMode']) && is_string($entry['mediaMode']) && in_array($entry['mediaMode'], $validGalleryModes, true)
                ? $entry['mediaMode']
                : 'lightbox-image';
            $image = isset($entry['image']) && is_string($entry['image']) ? trim($entry['image']) : '';
            if ($image !== '' && !isSafeUrl($image)) {
                $image = '';
            }
            $href = isset($entry['href']) && is_string($entry['href']) ? trim($entry['href']) : '';
            if ($href !== '' && !isSafeUrl($href)) {
                $href = '';
            }
            $col['gallery'][] = [
                'id' => $id,
                'deleted' => !empty($entry['deleted']),
                'titlePrefix' => isset($entry['titlePrefix']) && is_string($entry['titlePrefix']) ? substr(trim($entry['titlePrefix']), 0, 80) : '',
                'titleRest' => isset($entry['titleRest']) && is_string($entry['titleRest']) ? substr(trim($entry['titleRest']), 0, 180) : '',
                'categoryKey' => $catKey,
                'categoryLabel' => $catLabel,
                'mediaMode' => $mediaMode,
                'image' => substr($image, 0, 1000),
                'alt' => isset($entry['alt']) && is_string($entry['alt']) ? substr(trim($entry['alt']), 0, 200) : '',
                'href' => substr($href, 0, 1000),
                'popupTitle' => isset($entry['popupTitle']) && is_string($entry['popupTitle']) ? substr(trim($entry['popupTitle']), 0, 250) : '',
            ];
        }
    }

    if (isset($raw['rapotHeading']) && is_string($raw['rapotHeading'])) {
        $col['rapotHeading'] = substr(trim($raw['rapotHeading']), 0, 120);
    }

    if (isset($raw['rapotLinks']) && is_array($raw['rapotLinks'])) {
        $seen = [];
        foreach ($raw['rapotLinks'] as $entry) {
            if (count($col['rapotLinks']) >= 40 || !is_array($entry)) {
                continue;
            }
            $id = isset($entry['id']) && is_string($entry['id']) ? trim($entry['id']) : '';
            if (!preg_match('/^[a-zA-Z0-9_-]{1,60}$/', $id) || isset($seen[$id])) {
                continue;
            }
            $href = isset($entry['href']) && is_string($entry['href']) ? trim($entry['href']) : '';
            if ($href !== '' && !isSafeUrl($href)) {
                continue;
            }
            $seen[$id] = true;
            $col['rapotLinks'][] = [
                'id' => $id,
                'deleted' => !empty($entry['deleted']),
                'unitName' => isset($entry['unitName']) && is_string($entry['unitName']) ? substr(trim($entry['unitName']), 0, 120) : '',
                'linkText' => isset($entry['linkText']) && is_string($entry['linkText']) ? substr(trim($entry['linkText']), 0, 80) : 'di sini.',
                'href' => substr($href, 0, 1000),
            ];
        }
    }

    if (isset($raw['rapotPages']) && is_array($raw['rapotPages'])) {
        $pages = [];
        if (isset($raw['rapotPages']['puteri'])) {
            $cleanPuteri = sanitizeRapotPageRecord($raw['rapotPages']['puteri']);
            if ($cleanPuteri !== null) {
                $pages['puteri'] = $cleanPuteri;
            }
        }
        if (isset($raw['rapotPages']['putera'])) {
            $cleanPutera = sanitizeRapotPageRecord($raw['rapotPages']['putera']);
            if ($cleanPutera !== null) {
                $pages['putera'] = $cleanPutera;
            }
        }
        if (count($pages) > 0) {
            $col['rapotPages'] = $pages;
        }
    }

    if (isset($raw['themeColors']) && is_array($raw['themeColors'])) {
        $themeKeys = [
            'accentColor', 'darkBgColor', 'darkCardColor', 'darkHeadingColor', 'darkTextColor', 'darkLinkColor',
            'lightBgColor', 'lightCardColor', 'lightHeadingColor', 'lightTextColor', 'lightLinkColor',
        ];
        $cleanColors = [];
        foreach ($themeKeys as $tk) {
            $val = isset($raw['themeColors'][$tk]) && is_string($raw['themeColors'][$tk])
                ? trim($raw['themeColors'][$tk])
                : '';
            if (preg_match('/^#([0-9a-fA-F]{3})$/', $val, $m3)) {
                $h = strtolower($m3[1]);
                $cleanColors[$tk] = '#' . $h[0] . $h[0] . $h[1] . $h[1] . $h[2] . $h[2];
            } elseif (preg_match('/^#[0-9a-fA-F]{6}$/', $val)) {
                $cleanColors[$tk] = strtolower($val);
            }
        }
        if (count($cleanColors) > 0) {
            $col['themeColors'] = $cleanColors;
        }
    }

    return $col;
}

function sanitizeOverrides($raw): array {
    $result = [
        'version' => 1,
        'updatedAt' => gmdate('c'),
        'items' => [],
        'collections' => sanitizeCollections(is_array($raw) && isset($raw['collections']) ? $raw['collections'] : null),
    ];
    if (!is_array($raw) || !isset($raw['items']) || !is_array($raw['items'])) {
        return $result;
    }
    foreach ($raw['items'] as $key => $item) {
        if (!is_string($key) || !preg_match('/^[a-zA-Z0-9_.:-]{1,80}$/', $key) || !is_array($item)) {
            continue;
        }
        $type = in_array($item['type'] ?? 'text', ['text', 'image', 'link'], true)
            ? $item['type']
            : 'text';
        $clean = ['type' => $type];
        if (isset($item['label']) && is_string($item['label'])) {
            $clean['label'] = substr($item['label'], 0, 120);
        }
        if ($type === 'text' && isset($item['text']) && is_string($item['text'])) {
            $clean['text'] = substr($item['text'], 0, 10000);
        }
        if ($type === 'image' && isset($item['src']) && is_string($item['src']) && isSafeUrl($item['src'])) {
            $clean['src'] = substr(trim($item['src']), 0, 1000);
            if (isset($item['alt']) && is_string($item['alt'])) {
                $clean['alt'] = substr($item['alt'], 0, 300);
            }
        }
        if ($type === 'link') {
            if (isset($item['href']) && is_string($item['href'])) {
                if (!isSafeUrl($item['href'])) {
                    continue;
                }
                $clean['href'] = substr(trim($item['href']), 0, 1000);
            }
            if (isset($item['text']) && is_string($item['text'])) {
                $clean['text'] = substr($item['text'], 0, 500);
            }
            if (!isset($clean['href']) && !isset($clean['text'])) {
                continue;
            }
        }
        $result['items'][$key] = $clean;
    }
    return $result;
}

function readJsonBody(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function requireAdminAuth(string $authFile): array {
    $auth = loadAuthState($authFile);
    if (!$auth) {
        jsonResponse(['ok' => false, 'error' => 'Sandi admin belum diatur.'], 401);
    }
    $extracted = extractAuthToken();
    if (!verifyToken($extracted['token'], $auth['tokenSecret'])) {
        jsonResponse(['ok' => false, 'error' => 'Sesi admin tidak valid atau telah berakhir.'], 401);
    }
    if ($extracted['source'] === 'cookie' && !verifyCookieCsrf()) {
        jsonResponse(['ok' => false, 'error' => 'Permintaan ditolak (verifikasi asal/CSRF gagal).'], 403);
    }
    return $auth;
}

ensureDirectories($dataDir, $uploadsDir);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = trim((string)($_GET['action'] ?? 'content_get'));

if ($method === 'GET' && $action === 'status') {
    $auth = loadAuthState($authFile);
    $extracted = extractAuthToken();
    $authenticated = $auth ? verifyToken($extracted['token'], $auth['tokenSecret']) : false;
    jsonResponse([
        'ok' => true,
        'backend' => 'php',
        'hasPassword' => (bool)$auth,
        'authenticated' => $authenticated,
    ]);
}

if ($method === 'POST' && $action === 'logout') {
    sendSessionCookie('', 0);
    jsonResponse(['ok' => true]);
}

if ($method === 'POST' && $action === 'setup') {
    if (loadAuthState($authFile) !== null) {
        jsonResponse(['ok' => false, 'error' => 'Sandi admin sudah pernah dibuat.'], 409);
    }
    $body = readJsonBody();
    $password = trim((string)($body['password'] ?? ''));
    if (strlen($password) < 6) {
        jsonResponse(['ok' => false, 'error' => 'Sandi minimal 6 karakter.'], 400);
    }
    $state = [
        'passwordHash' => password_hash($password, PASSWORD_DEFAULT),
        'tokenSecret' => bin2hex(random_bytes(32)),
        'updatedAt' => gmdate('c'),
    ];
    if (!safeWriteJson($authFile, $state)) {
        jsonResponse(['ok' => false, 'error' => 'Gagal menyimpan sandi admin ke server.'], 500);
    }
    $token = createToken($state['tokenSecret']);
    sendSessionCookie($token, 12 * 3600);
    jsonResponse(['ok' => true, 'token' => $token]);
}

if ($method === 'POST' && $action === 'login') {
    $auth = loadAuthState($authFile);
    if (!$auth) {
        jsonResponse(['ok' => false, 'error' => 'Sandi admin belum dibuat.', 'needsSetup' => true], 400);
    }
    $body = readJsonBody();
    $password = (string)($body['password'] ?? '');
    if (!password_verify($password, $auth['passwordHash'])) {
        jsonResponse(['ok' => false, 'error' => 'Sandi admin salah.'], 401);
    }
    $token = createToken($auth['tokenSecret']);
    sendSessionCookie($token, 12 * 3600);
    jsonResponse(['ok' => true, 'token' => $token]);
}

if ($method === 'POST' && $action === 'change_password') {
    $auth = requireAdminAuth($authFile);
    $body = readJsonBody();
    $current = (string)($body['currentPassword'] ?? '');
    $next = trim((string)($body['newPassword'] ?? ''));
    if (!password_verify($current, $auth['passwordHash'])) {
        jsonResponse(['ok' => false, 'error' => 'Sandi lama tidak sesuai.'], 401);
    }
    if (strlen($next) < 6) {
        jsonResponse(['ok' => false, 'error' => 'Sandi baru minimal 6 karakter.'], 400);
    }
    $auth['passwordHash'] = password_hash($next, PASSWORD_DEFAULT);
    $auth['updatedAt'] = gmdate('c');
    if (!safeWriteJson($authFile, $auth)) {
        jsonResponse(['ok' => false, 'error' => 'Gagal memperbarui sandi admin.'], 500);
    }
    jsonResponse(['ok' => true, 'message' => 'Sandi admin berhasil diperbarui.']);
}

if ($method === 'GET' && $action === 'content_get') {
    $data = [
        'version' => 1,
        'updatedAt' => '',
        'items' => new stdClass(),
        'collections' => sanitizeCollections(null),
    ];
    if (file_exists($contentFile)) {
        $raw = @file_get_contents($contentFile);
        $parsed = $raw ? json_decode($raw, true) : null;
        if (is_array($parsed)) {
            $clean = sanitizeOverrides($parsed);
            $data = [
                'version' => (int)($parsed['version'] ?? 1),
                'updatedAt' => (string)($parsed['updatedAt'] ?? ''),
                'items' => count($clean['items']) > 0 ? $clean['items'] : new stdClass(),
                'collections' => $clean['collections'],
            ];
        }
    }
    jsonResponse(['ok' => true, 'data' => $data]);
}

if ($method === 'POST' && $action === 'content_save') {
    requireAdminAuth($authFile);
    $body = readJsonBody();
    $sanitized = sanitizeOverrides($body);
    if (!safeWriteJson($contentFile, $sanitized)) {
        jsonResponse(['ok' => false, 'error' => 'Gagal menyimpan perubahan ke server PHP.'], 500);
    }
    if (count($sanitized['items']) === 0) {
        $sanitized['items'] = new stdClass();
    }
    jsonResponse(['ok' => true, 'data' => $sanitized]);
}

if ($method === 'POST' && $action === 'upload') {
    requireAdminAuth($authFile);
    if (!isset($_FILES['image']) || !is_array($_FILES['image'])) {
        jsonResponse(['ok' => false, 'error' => 'Tidak ada berkas gambar yang dikirim.'], 400);
    }
    $file = $_FILES['image'];
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonResponse(['ok' => false, 'error' => 'Terjadi kesalahan saat mengunggah gambar.'], 400);
    }
    if (($file['size'] ?? 0) > 5 * 1024 * 1024) {
        jsonResponse(['ok' => false, 'error' => 'Ukuran gambar maksimal 5 MB.'], 400);
    }
    $tmpPath = (string)$file['tmp_name'];
    $info = @getimagesize($tmpPath);
    $allowedMime = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp'];
    $mime = $info['mime'] ?? '';
    if (!$info || !isset($allowedMime[$mime])) {
        jsonResponse(['ok' => false, 'error' => 'Format file harus JPG, PNG, GIF, atau WEBP.'], 400);
    }
    $filename = 'img_' . time() . '_' . bin2hex(random_bytes(6)) . '.' . $allowedMime[$mime];
    $destPath = $uploadsDir . DIRECTORY_SEPARATOR . $filename;
    if (!@move_uploaded_file($tmpPath, $destPath)) {
        jsonResponse(['ok' => false, 'error' => 'Gagal memindahkan file ke folder uploads.'], 500);
    }
    jsonResponse(['ok' => true, 'url' => 'uploads/' . $filename]);
}

jsonResponse(['ok' => false, 'error' => 'Aksi API tidak dikenal.'], 404);
