<?php

require_once dirname(__DIR__) . '/app/config/bootstrap.php';

require_guest();

$error = '';
$success = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!csrf_is_valid($_POST['csrf_token'] ?? null)) {
            throw new InvalidArgumentException('Your session token has expired. Refresh and try again.');
        }
        $name = clean_text($_POST['full_name'] ?? '', 100);
        $email = strtolower(clean_text($_POST['email'] ?? '', 190));
        $password = (string)($_POST['password'] ?? '');

        // Validate name and email
        if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new InvalidArgumentException(
                'Enter your name and a valid email.'
            );
        }

        // Validate password
        if (
            strlen($password) < 10 ||
            !preg_match('/[A-Z]/', $password) ||
            !preg_match('/[0-9]/', $password)
        ) {
            throw new InvalidArgumentException(
                'Use at least 10 characters with an uppercase letter and number.'
            );
        }

        // Confirm password
        if (
            !hash_equals(
                $password,
                (string)($_POST['confirm_password'] ?? '')
            )
        ) {
            throw new InvalidArgumentException(
                'Passwords do not match.'
            );
        }

        // Generate user ID
        $id = (new ReminderService())->uuid();

        db()->beginTransaction();
        try {
            // The schema uses users.name; the UI keeps the more descriptive full_name field.
            $s = db()->prepare(
                'INSERT INTO users(id, name, email, password_hash)
                 VALUES(?, ?, ?, ?)'
            );
            $s->execute([$id, $name, $email, password_hash($password, PASSWORD_DEFAULT)]);

            db()->prepare('INSERT INTO notification_preferences(user_id) VALUES(?)')->execute([$id]);
            db()->commit();
        } catch (Throwable $e) {
            db()->rollBack();
            throw $e;
        }

        // Audit registration
        audit(
            'user.registered',
            'user',
            $id
        );

        $success = 'Registration successful. You can now log in.';

    } catch (PDOException $e) {

        if ($e->getCode() === '23000') {
            $error = 'An account with that email already exists.';
        } else {
            error_log($e->getMessage());
            $error = 'Unable to create your account right now. Please try again.';
        }

    } catch (InvalidArgumentException $e) {

        $error = $e->getMessage();

    } catch (Throwable $e) {

        error_log($e->getMessage());
        $error = 'Unable to create your account right now. Please try again.';
    }
}

?>

<!doctype html>
<html>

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

    <title>Create account · BOARDING</title>
</head>

<body class="auth">

    <a class="brand" href="index.php">
        BOARD<span>ING</span>
    </a>

    <form class="auth-card" method="post">

        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">

        <p class="eyebrow">
            GET STARTED
        </p>

        <h1>
            Create your space
        </h1>

        <?php if ($error): ?>

            <p class="alert error">
                <?= e($error) ?>
            </p>

        <?php endif; ?>

        <?php if ($success): ?>

            <p class="alert success">
                <?= e($success) ?>
            </p>

        <?php endif; ?>

        <label>
            Full name

            <input
                name="full_name"
                required
                maxlength="100"
                value="<?= e($_POST['full_name'] ?? '') ?>"
            >
        </label>

        <label>
            Email

            <input
                name="email"
                type="email"
                required
                value="<?= e($_POST['email'] ?? '') ?>"
            >
        </label>

        <label>
            Password

            <input
                name="password"
                type="password"
                required
                autocomplete="new-password"
            >

            <small>
                10+ characters, including an uppercase letter and number.
            </small>
        </label>

        <label>
            Confirm password

            <input
                name="confirm_password"
                type="password"
                required
                autocomplete="new-password"
            >
        </label>

        <button
            class="primary"
            type="submit"
        >
            Create account
        </button>

        <p>
            Already have an account?
            <a href="login.php">Log in</a>
        </p>

    </form>

</body>

</html>
