# Suraj Kiran Admin (development branch)

This is an unfinished admin-panel foundation. It is intentionally not linked from the public website.

## Before enabling it
1. Add the Supabase Project URL and Publishable key in `config.js`.
2. Create the intended single administrator in Supabase Auth.
3. Verify administrator-only access using database RLS policies. A hidden page or a successful login alone is not database security.
4. Create and test the database schema and policies before connecting orders, products, inventory, or reports.
5. Keep all Supabase secret/service-role keys on a trusted server only. Never place them in this public repository or browser code.

The current dashboard is a placeholder after authentication. It does not yet read or modify customer, order, product, or stock data.

## Development
This folder is on the `admin-panel-foundation` branch. Do not merge it into `main` or publish it until configuration, database policies, and end-to-end tests are complete.
