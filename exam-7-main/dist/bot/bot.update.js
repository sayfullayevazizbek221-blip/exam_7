"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BotUpdate = void 0;
const common_1 = require("@nestjs/common");
const telegraf_1 = require("telegraf");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const env_1 = require("../config/env");
const product_schema_1 = require("./schemas/product.schema");
const user_schema_1 = require("./schemas/user.schema");
const roles_util_1 = require("./utils/roles.util");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
let BotUpdate = class BotUpdate {
    productModel;
    userModel;
    bot;
    constructor(productModel, userModel) {
        this.productModel = productModel;
        this.userModel = userModel;
        this.bot = new telegraf_1.Telegraf(env_1.BOT_TOKEN);
        this.bot.start(async (ctx) => {
            const telegramId = ctx.from.id;
            const username = ctx.from.username || ctx.from.first_name;
            let user = await this.userModel.findOne({ telegramId });
            if (!user) {
                user = await this.userModel.create({
                    telegramId,
                    username,
                    role: telegramId === env_1.ADMIN_ID ? roles_util_1.Role.ADMIN : roles_util_1.Role.CLIENT,
                    cart: [],
                });
            }
            if (telegramId === env_1.ADMIN_ID && user.role !== roles_util_1.Role.ADMIN) {
                user.role = roles_util_1.Role.ADMIN;
                await user.save();
            }
            if (user.role === roles_util_1.Role.ADMIN) {
                return ctx.reply('👑 Панель администратора\n\n' +
                    '📸 Добавление товара — отправь фото с подписью:\n' +
                    'Название | Цена\n\n' +
                    '✏️ Редактировать меню — управлять товарами', {
                    reply_markup: {
                        keyboard: [['✏️ Редактировать меню']],
                        resize_keyboard: true,
                        one_time_keyboard: false,
                    },
                });
            }
            return ctx.reply('📞 Отправьте номер телефона', {
                reply_markup: {
                    keyboard: [[{ text: '📞 Отправить номер', request_contact: true }]],
                    resize_keyboard: true,
                    one_time_keyboard: true,
                },
            });
        });
        this.bot.on('contact', async (ctx) => {
            const user = await this.userModel.findOne({ telegramId: ctx.from.id });
            if (!user || user.role === roles_util_1.Role.ADMIN)
                return;
            user.phone = ctx.message.contact.phone_number;
            await user.save();
            await ctx.reply('📍 Теперь отправьте геолокацию', {
                reply_markup: {
                    keyboard: [[{ text: '📍 Отправить гео', request_location: true }]],
                    resize_keyboard: true,
                    one_time_keyboard: true,
                },
            });
        });
        this.bot.on('location', async (ctx) => {
            const user = await this.userModel.findOne({ telegramId: ctx.from.id });
            if (!user || user.role === roles_util_1.Role.ADMIN)
                return;
            user.location = {
                lat: ctx.message.location.latitude,
                long: ctx.message.location.longitude,
            };
            await user.save();
            await ctx.reply('✅ Всё готово! Нажмите «Меню»', {
                reply_markup: {
                    keyboard: [['Меню']],
                    resize_keyboard: true,
                },
            });
        });
        this.bot.on('photo', async (ctx) => {
            const user = await this.userModel.findOne({ telegramId: ctx.from.id });
            if (!user || user.role !== roles_util_1.Role.ADMIN)
                return;
            if (!ctx.message.caption) {
                return ctx.reply('❌ Формат: Название | Цена');
            }
            const [name, priceText] = ctx.message.caption.split('|');
            const price = Number(priceText?.trim());
            if (!name || isNaN(price)) {
                return ctx.reply('❌ Ошибка. Формат: Название | Цена');
            }
            const uploadDir = path.join(process.cwd(), 'uploads');
            if (!fs.existsSync(uploadDir))
                fs.mkdirSync(uploadDir);
            const fileId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
            const file = await ctx.telegram.getFile(fileId);
            const filePath = path.join(uploadDir, `${Date.now()}.jpg`);
            const fileUrl = `https://api.telegram.org/file/bot${env_1.BOT_TOKEN}/${file.file_path}`;
            const res = await fetch(fileUrl);
            const buffer = Buffer.from(await res.arrayBuffer());
            fs.writeFileSync(filePath, buffer);
            await this.productModel.create({
                name: name.trim(),
                price,
                photo: filePath,
            });
            await ctx.reply(`✅ Товар "${name.trim()}" добавлен`);
        });
        this.bot.hears('✏️ Редактировать меню', async (ctx) => {
            const user = await this.userModel.findOne({ telegramId: ctx.from.id });
            if (!user || user.role !== roles_util_1.Role.ADMIN)
                return;
            const products = await this.productModel.find();
            if (products.length === 0)
                return ctx.reply('📦 Товаров пока нет');
            for (const p of products) {
                await ctx.replyWithPhoto(telegraf_1.Input.fromLocalFile(p.photo), {
                    caption: `${p.name}\n💰 ${p.price}`,
                    reply_markup: {
                        inline_keyboard: [[{ text: '🗑 Удалить товар', callback_data: `del_${p._id}` }]],
                    },
                });
            }
        });
        this.bot.hears('Меню', async (ctx) => {
            const user = await this.userModel.findOne({ telegramId: ctx.from.id });
            if (!user || user.role === roles_util_1.Role.ADMIN)
                return;
            const products = await this.productModel.find();
            for (const p of products) {
                const item = user.cart.find(i => i.productId === String(p._id));
                const qty = item ? item.quantity : 0;
                await ctx.replyWithPhoto(telegraf_1.Input.fromLocalFile(p.photo), {
                    caption: `${p.name}\n💰 ${p.price}`,
                    reply_markup: this.productKeyboard(String(p._id), qty),
                });
            }
        });
        this.bot.action(/del_(.+)/, async (ctx) => {
            const user = await this.userModel.findOne({ telegramId: ctx.from.id });
            if (!user || user.role !== roles_util_1.Role.ADMIN)
                return;
            await this.productModel.findByIdAndDelete(ctx.match[1]);
            await ctx.editMessageCaption('❌ Товар удалён');
        });
        this.bot.action(/add_(.+)/, async (ctx) => {
            const productId = ctx.match[1];
            const user = await this.userModel.findOne({ telegramId: ctx.from.id });
            if (!user || user.role === roles_util_1.Role.ADMIN)
                return;
            const existing = user.cart.find(i => i.productId === productId);
            if (!existing)
                user.cart.push({ productId, quantity: 1 });
            await user.save();
            await ctx.editMessageReplyMarkup(this.productKeyboard(productId, 1));
            await ctx.answerCbQuery();
        });
        this.bot.action(/inc_(.+)/, async (ctx) => {
            const productId = ctx.match[1];
            const user = await this.userModel.findOne({ telegramId: ctx.from.id });
            if (!user || user.role === roles_util_1.Role.ADMIN)
                return;
            const item = user.cart.find(i => i.productId === productId);
            if (!item)
                return;
            item.quantity++;
            await user.save();
            await ctx.editMessageReplyMarkup(this.productKeyboard(productId, item.quantity));
            await ctx.answerCbQuery();
        });
        this.bot.action(/dec_(.+)/, async (ctx) => {
            const productId = ctx.match[1];
            const user = await this.userModel.findOne({ telegramId: ctx.from.id });
            if (!user || user.role === roles_util_1.Role.ADMIN)
                return;
            const item = user.cart.find(i => i.productId === productId);
            if (!item)
                return;
            item.quantity--;
            if (item.quantity <= 0) {
                user.cart = user.cart.filter(i => i.productId !== productId);
            }
            await user.save();
            await ctx.editMessageReplyMarkup(this.productKeyboard(productId, item?.quantity || 0));
            await ctx.answerCbQuery();
        });
        this.bot.action('checkout', async (ctx) => {
            const user = await this.userModel.findOne({ telegramId: ctx.from.id });
            if (!user || user.cart.length === 0)
                return;
            let text = '🧾 Заказ:\n\n';
            let total = 0;
            for (const item of user.cart) {
                const product = await this.productModel.findById(item.productId);
                if (!product)
                    continue;
                const sum = product.price * item.quantity;
                total += sum;
                text += `${product.name} × ${item.quantity} = ${sum}\n`;
            }
            text += `\n💰 Итого: ${total}`;
            await ctx.reply(text, {
                reply_markup: {
                    inline_keyboard: [[{ text: '💳 Оплатить', callback_data: 'pay' }]],
                },
            });
            await ctx.telegram.sendMessage(env_1.ADMIN_ID, `📦 Новый заказ\nОт: ${user.username}\nID: ${user.telegramId}\n\n${text}`);
            user.cart = [];
            await user.save();
            await ctx.answerCbQuery();
        });
        this.bot.action('pay', async (ctx) => {
            await ctx.reply('✅ Спасибо за заказ! Курьер с вами свяжется.');
            await ctx.answerCbQuery();
        });
        this.bot.launch();
    }
    productKeyboard(productId, qty = 0) {
        if (qty > 0) {
            return {
                inline_keyboard: [
                    [
                        { text: '➖', callback_data: `dec_${productId}` },
                        { text: `🛒 ${qty}`, callback_data: 'noop' },
                        { text: '➕', callback_data: `inc_${productId}` },
                    ],
                    [{ text: '🛒 Оформить заказ', callback_data: 'checkout' }],
                ],
            };
        }
        return {
            inline_keyboard: [[{ text: '➕ В корзину', callback_data: `add_${productId}` }]],
        };
    }
};
exports.BotUpdate = BotUpdate;
exports.BotUpdate = BotUpdate = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(product_schema_1.Product.name)),
    __param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object])
], BotUpdate);
//# sourceMappingURL=bot.update.js.map