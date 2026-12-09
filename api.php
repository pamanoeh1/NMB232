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

function getBearerToken(): string {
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
        return trim($matches[1]);
    }
    $alt = $_SERVER['HTTP_X_ADMIN_TOKEN'] ?? '';
    return trim((string)$alt);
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

function sanitizeOverrides($raw): array {
    $result = [
        'version' => 1,
        'updatedAt' => gmdate('c'),
        'items' => [],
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
    $token = getBearerToken();
    if (!verifyToken($token, $auth['tokenSecret'])) {
        jsonResponse(['ok' => false, 'error' => 'Sesi admin tidak valid atau telah berakhir.'], 401);
    }
    return $auth;
}

ensureDirectories($dataDir, $uploadsDir);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = trim((string)($_GET['action'] ?? 'content_get'));

if ($method === 'GET' && $action === 'status') {
    $auth = loadAuthState($authFile);
    $token = getBearerToken();
    $authenticated = $auth ? verifyToken($token, $auth['tokenSecret']) : false;
    jsonResponse([
        'ok' => true,
        'backend' => 'php',
        'hasPassword' => (bool)$auth,
        'authenticated' => $authenticated,
    ]);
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
    jsonResponse(['ok' => true, 'token' => createToken($state['tokenSecret'])]);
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
    jsonResponse(['ok' => true, 'token' => createToken($auth['tokenSecret'])]);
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
    $data = ['version' => 1, 'updatedAt' => '', 'items' => new stdClass()];
    if (file_exists($contentFile)) {
        $raw = @file_get_contents($contentFile);
        $parsed = $raw ? json_decode($raw, true) : null;
        if (is_array($parsed)) {
            $data = [
                'version' => (int)($parsed['version'] ?? 1),
                'updatedAt' => (string)($parsed['updatedAt'] ?? ''),
                'items' => isset($parsed['items']) && is_array($parsed['items']) && count($parsed['items']) > 0
                    ? $parsed['items']
                    : new stdClass(),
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
