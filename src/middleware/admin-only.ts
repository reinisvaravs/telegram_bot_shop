import { type Context, type MiddlewareFn } from "grammy";

const adminTelegramId = Number(process.env.ADMIN_TELEGRAM_ID);

if (!Number.isSafeInteger(adminTelegramId) || adminTelegramId <= 0) {
  throw new Error("ADMIN_TELEGRAM_ID must be a valid Telegram user ID");
}

export const protectAdminActions: MiddlewareFn<Context> = async (ctx, next) => {
  if (ctx.from?.id === adminTelegramId) {
    await next();
    return;
  }

  const messageText = ctx.message?.text;
  const callbackData = ctx.callbackQuery?.data;
  const isAdminCommand =
    messageText !== undefined &&
    /^\/(admin|cancel)(@\w+)?(?:\s|$)/.test(messageText);
  const isAdminButton = callbackData?.startsWith("admin:") === true;

  if (isAdminCommand) {
    await ctx.reply("This command is only available to the admin.");
    return;
  }

  if (isAdminButton) {
    try {
      await ctx.answerCallbackQuery({
        text: "This action is only available to the admin.",
        show_alert: true,
      });
    } catch {
      console.warn("Ignored an expired admin button press");
    }

    return;
  }

  await next();
};
