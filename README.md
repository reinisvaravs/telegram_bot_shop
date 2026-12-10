# Telegram Shop Bot

A Telegram bot for a small local shop. Customers can view available products,
add products to a cart, review their cart, and discard it.

The deployed project uses Telegram webhooks through Node's built-in HTTP server.
It does not need Express or a REST API framework.

## Current features

- Welcome message and **Continue** button
- Public shop access with admin actions restricted by Telegram user ID
- Telegram `/admin` inventory menu
- Complete admin inventory list, including out-of-stock products
- Guided Telegram flow for adding inventory products
- Telegram controls for editing product details and stock
- Product catalogue loaded from PostgreSQL
- Product stock and prices shown in Telegram
- Transaction-safe cart quantity validation against available stock
- Per-product cart controls for decreasing quantities and removing items
- Existing draft-order recovery for returning customers
- Add-to-cart buttons
- Cart totals
- `/cart` command
- Cart message updates without creating a new message every time
- Temporary `Updated ✅` indicator after adding an item
- **Discard** button that deletes the draft order and clears the cart message
- Placeholder **Checkout** button

Checkout is not implemented yet. Clicking it currently replies:

> Checkout is not supported yet.

## Technology

- Node.js
- TypeScript
- [grammY](https://grammy.dev/) for the Telegram Bot API
- PostgreSQL
- `pg` for database access
- `tsx` for development

## Project structure

```text
src/
├── handlers/
│   ├── cart.ts       # Cart commands and button handlers
│   ├── catalog.ts    # Product catalogue and Continue button
│   ├── admin.ts      # Admin menu and inventory controls
│   └── start.ts      # /start and welcome message
├── views/
│   └── cart-view.ts  # Cart formatting, keyboard, and message editing
├── bot.ts            # Creates the bot and registers handlers
├── db.ts             # Database connection, tables, and queries
├── helper.ts         # Shared helper functions
└── index.ts          # Initializes the database and webhook server
```

## Setup

### Requirements

- Node.js and npm
- A running PostgreSQL server
- A Telegram bot token

### 1. Install dependencies

```bash
npm install
```

### 2. Create a Telegram bot

Create a bot through [@BotFather](https://t.me/BotFather) and copy its token.

Never commit the real bot token to Git or share it publicly. If it is exposed,
revoke it through BotFather and generate a new one.

### 3. Configure PostgreSQL

Create a PostgreSQL database for the bot. The configured database user must be
able to create and modify tables. The application automatically creates the
following tables when it starts:

- `inventory`
- `orders`
- `order_items`

### 4. Configure environment variables

Copy the example environment file:

```bash
cp .env.example .env
```

Then fill in `.env`:

```env
BOT_TOKEN=your_telegram_bot_token
ADMIN_TELEGRAM_ID=your_numeric_telegram_user_id

DB_HOST=localhost
DB_PORT=5432
DB_NAME=postgres
DB_USER=your_database_user
DB_PASSWORD=your_database_password

WEBHOOK_BASE_URL=
PORT=3000
```

Anyone can use the customer-facing shop and cart. Only the Telegram account
matching `ADMIN_TELEGRAM_ID` can use `/admin`, `/cancel`, or admin buttons.

### 5. Add inventory

Products can be added from Telegram with `/admin` → **Add product**. You can
also seed products directly in PostgreSQL if needed:

```sql
INSERT INTO inventory (name, category, stock_quantity, price)
VALUES ('Green Tea', 'Tea', 10, 5.00);
```

### 6. Run the bot

Development mode with automatic restarts:

```bash
npm run dev
```

Leave `WEBHOOK_BASE_URL` empty to use long polling locally. Set it to a public
HTTPS URL that forwards to `PORT` if you want to test webhooks. Render uses
`RENDER_EXTERNAL_URL` automatically.

If you share a bot token between environments, stop the other instance before
switching. Starting local polling removes the bot's webhook. Restart Render
when you switch back so it registers the webhook again.

The terminal should print something similar to:

```text
Long polling active as @your_bot_username
```

Open the bot in Telegram and send `/start`.

## Scripts

```bash
npm run dev        # Run the TypeScript source in watch mode
npm run typecheck  # Check TypeScript without creating build files
npm run build      # Compile TypeScript into dist/
npm start          # Run the compiled application
```

Run `npm run build` before `npm start`.

## How the cart works

1. The customer sends `/start` and presses **Continue**.
2. The bot fetches products whose `stock_quantity` is greater than zero.
3. Pressing a product button creates a draft order or reuses the customer's
   most recently created draft order.
4. The product is inserted into `order_items`, or its quantity is increased.
5. The cart message is created or edited to show the latest contents and total.
6. Pressing **Discard** deletes the customer's draft order. Its order items are
   deleted automatically by the database's `ON DELETE CASCADE` rule.

## Planned work

- Full checkout flow
- Delivery address or Telegram location collection
- Delivery-area review
- Payment instructions and manual payment confirmation
- Admin notifications and order approval
- Order status updates
- Decreasing or removing individual cart items
- Safely reducing inventory when an order is confirmed

## Important limitation

Cart quantities cannot exceed the current stock value. However, stock is not
reserved or reduced until a real order-confirmation flow is implemented. The
project should not be used for real orders in its current demo state.

## License

This project is unlicensed and intended for private development.
