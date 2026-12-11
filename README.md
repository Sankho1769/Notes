# Notes

A framework-free PHP 8 / MySQL 8 productivity and reminder application.

## Local installation (XAMPP)

1. Copy this folder to `xampp/htdocs/Notes`.
2. Copy `.env.example` to `.env` and adjust MySQL values if necessary.
3. Import `database/schema.sql`, then `database/seed.sql`, in that order.
4. Start Apache and MySQL in the XAMPP control panel.
5. Open `http://localhost/Notes/` and create an account.

The root entry point redirects to `public/` for a normal XAMPP folder install. For production Apache, make `public/` the document root.

Password-reset records use a hashed, single-use, 30-minute token and the included `public/reset-password.php` consumer. Connect your normal mail provider to deliver its tokenized link before enabling the feature in production; the application intentionally does not pretend to send email.

## Security model

- Prepared PDO statements and native prepares
- Session-based authentication with HttpOnly, SameSite cookies and session rotation on login
- CSRF tokens for all state-changing JSON APIs
- Server-side ownership and sharing-permission checks
- Password hashing and generic sign-in/reset responses
- Login rate limiting by email/IP and audit logging

## Manual test checklist

- Register, log in, log out, reject duplicate emails and incorrect passwords.
- Create, search, filter, sort, edit, complete, duplicate and delete a reminder.
- Confirm calendar month navigation and timeline day navigation show only relevant dates.
- Create/use/delete a template; share a reminder with another registered account; revoke it.
- Try a state-changing API request without the CSRF header and a different user's reminder ID: both must fail.
- Check 320px, 375px, 768px, 1024px, 1440px and 1920px layouts.
