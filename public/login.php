<?php

require_once dirname(__DIR__) . '/app/config/bootstrap.php';

require_guest();

$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {

    $email = strtolower(
        clean_text($_POST['email'] ?? '', 190)
    );

    $password = (string)($_POST['password'] ?? '');

    try {

        if (!csrf_is_valid($_POST['csrf_token'] ?? null)) {
            throw new InvalidArgumentException('Your session token has expired. Refresh and try again.');
        }

        /*
         * RATE LIMIT
         *
         * Your rate_limit_attempts table has:
         * id
         * bucket_key
         * created_at
         *
         * So we use bucket_key instead of email/ip_address.
         */

        $emailBucket = 'login:email:' . hash('sha256', $email);
        $ipBucket = 'login:ip:' . hash('sha256', client_ip());

        // Check failed attempts for this email
        $s = db()->prepare(
            'SELECT COUNT(*)
             FROM rate_limit_attempts
             WHERE bucket_key = ?
             AND created_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)'
        );

        $s->execute([$emailBucket]);

        $emailAttempts = (int)$s->fetchColumn();

        // Check failed attempts for this IP
        $s = db()->prepare(
            'SELECT COUNT(*)
             FROM rate_limit_attempts
             WHERE bucket_key = ?
             AND created_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)'
        );

        $s->execute([$ipBucket]);

        $ipAttempts = (int)$s->fetchColumn();

        if ($emailAttempts >= 5 || $ipAttempts >= 5) {

            throw new RuntimeException(
                'Too many attempts. Please wait 15 minutes and try again.'
            );
        }


        /*
         * FIND USER
         */

        $s = db()->prepare(
            'SELECT *
             FROM users
             WHERE email = ?
             LIMIT 1'
        );

        $s->execute([$email]);

        $user = $s->fetch();


        /*
         * VERIFY PASSWORD
         */

        $ok =
            $user &&
            $user['status'] === 'active' &&
            password_verify(
                $password,
                $user['password_hash']
            );


        /*
         * If login fails, record the attempt.
         */

        if (!$ok) {

            // Record failed attempt against email
            db()->prepare(
                'INSERT INTO rate_limit_attempts
                 (bucket_key)
                 VALUES (?)'
            )->execute([
                $emailBucket
            ]);

            // Record failed attempt against IP
            db()->prepare(
                'INSERT INTO rate_limit_attempts
                 (bucket_key)
                 VALUES (?)'
            )->execute([
                $ipBucket
            ]);

            throw new RuntimeException(
                'Invalid email or password.'
            );
        }


        /*
         * LOGIN SUCCESSFUL
         */

        session_regenerate_id(true);

        $_SESSION['user_id'] = $user['id'];

        $_SESSION['csrf_token'] = bin2hex(
            random_bytes(32)
        );


        /*
         * Update last login time
         */

        db()->prepare(
            'UPDATE users
             SET last_login_at = NOW()
             WHERE id = ?'
        )->execute([
            $user['id']
        ]);


        /*
         * Audit log
         */

        audit(
            'user.login',
            'user',
            $user['id']
        );


        /*
         * Go to dashboard
         */

        header('Location: ' . APP_URL . '/public/dashboard.php');

        exit;


    } catch (InvalidArgumentException|RuntimeException $e) {

        $error = $e->getMessage();

    } catch (Throwable $e) {

        error_log($e->getMessage());
        $error = 'Unable to log in right now. Please try again.';
    }
}

?>

<!doctype html>

<html lang="en">

<head>

    <meta charset="utf-8">

    <meta
        name="viewport"
        content="width=device-width, initial-scale=1"
    >

    <link
        rel="stylesheet"
        href="../assets/css/style.css"
    >

    <title>Log in · BOARDING</title>

</head>

<body class="auth">

    <a class="brand" href="index.php">
        BOARD<span>ING</span>
    </a>


    <form
        class="auth-card"
        method="post"
    >

        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">

        <p class="eyebrow">
            WELCOME BACK
        </p>

        <h1>
            Pick up where you left off
        </h1>


        <?php if ($error): ?>

            <p class="alert error">
                <?= e($error) ?>
            </p>

        <?php endif; ?>


        <label>
            Email

            <input
                name="email"
                type="email"
                required
                autocomplete="email"
                value="<?= e($_POST['email'] ?? '') ?>"
            >
        </label>


        <label>
            Password

            <input
                name="password"
                type="password"
                required
                autocomplete="current-password"
            >
        </label>


        <button
            class="primary"
            type="submit"
        >
            Log in
        </button>


        <p>
            <a href="forgot-password.php">
                Forgot password?
            </a>
        </p>


        <p>
            New here?

            <a href="register.php">
                Create an account
            </a>
        </p>

    </form>

</body>

</html>
