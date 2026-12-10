import { type Bot, InlineKeyboard } from "grammy";
import { resetCartMessageTracking } from "../views/cart-view.js";

const welcomeKeyboard = new InlineKeyboard().text("Continue", "continue");

export function registerStartHandler(bot: Bot) {
  bot.command("start", async (ctx) => {
    resetCartMessageTracking(ctx.chat.id);

    await ctx.reply(
      `Welcome to our shop!

I built this demo to showcase my skills in backend development and working with the Telegram Bot API.`,
      {
        reply_markup: welcomeKeyboard,
      },
    );
  });
}
