export type Lang = "en" | "ru";

const translations = {
  en: {
    welcome: `🚀 *Welcome to NeedIt Bot!*\n\nThe marketplace where you post *what you need* and the community helps you out.\n\nPublish requests, get recommendations, and earn reputation!`,
    mainMenu: "🏠 *Main Menu*\nChoose an option:",
    feedBtn: "📢 Request Feed",
    createBtn: "➕ Create Request",
    notificationsBtn: "🔔 Notifications",
    profileBtn: "👤 My Profile",
    leaderboardBtn: "⭐ Leaderboard",
    settingsBtn: "⚙️ Settings",
    savedBtn: "🔖 Saved",
    chooseCategory: "📂 *Choose a category for your request:*",
    categories: {
      shopping: "🛍️ Shopping",
      services: "🔧 Services",
      communication: "💬 Communication",
      design: "🎨 Design",
      programming: "💻 Programming",
      gaming: "🎮 Gaming",
      business: "💼 Business",
      education: "📚 Education",
      entertainment: "🎭 Entertainment",
      other: "📦 Other",
    },
    enterTitle: "✏️ *Enter a title for your request:*\n\n_(max 100 characters)_",
    enterDescription: "📝 *Describe your request in detail:*\n\n_(max 500 characters)_",
    chooseBudgetCurrency: "💰 *Do you have a budget for this request?*\n\nSelect a currency or skip:",
    budgetRub: "₽ Rubles",
    budgetUsd: "$ Dollars",
    budgetNone: "No budget",
    enterBudgetAmount: (currency: string) => `💰 *Enter the amount in ${currency}:*\n\nExample: 500\n\nOr tap *Skip* to leave blank.`,
    skipBtn: "⏭️ Skip",
    backBtn: "◀️ Back",
    cancelBtn: "❌ Cancel",
    confirmPost: (title: string, desc: string, cat: string, budget: string | null) =>
      `✅ *Confirm your request:*\n\n📌 *Title:* ${title}\n📝 *Description:* ${desc}\n📂 *Category:* ${cat}\n💰 *Budget:* ${budget || "Not specified"}\n\nPublish it?`,
    publishBtn: "🚀 Publish",
    editBtn: "✏️ Edit",
    postPublished: "🎉 *Your request has been published!*\nOthers can now see and respond to it.",
    postCard: (title: string, desc: string, cat: string, budget: string | null, author: string, isPremiumAuthor: boolean, answers: number, likes: number, time: string) =>
      `📌 *${title}*\n\n${desc}\n\n📂 ${cat}${budget ? `\n💰 Budget: ${budget}` : ""}\n👤 ${isPremiumAuthor ? "💎 " : ""}${author}\n💬 ${answers} answers · 👍 ${likes} likes\n🕐 ${time}`,
    likeBtn: "👍 Helpful",
    dislikeBtn: "👎 Not helpful",
    replyBtn: "💬 Reply",
    saveBtn: "⭐ Save",
    reportBtn: "🚩 Report",
    nextBtn: "➡️ Next",
    prevBtn: "⬅️ Prev",
    noMorePosts: "🎉 You've seen all active requests!\nCheck back later or create your own.",
    enterReply: "✍️ *Write your reply:*\n\nYour response will be visible to everyone.",
    replySent: "✅ *Reply sent!* The author has been notified.",
    replyReceived: (postTitle: string, from: string, text: string) =>
      `🔔 *New reply on your request!*\n\n📌 "${postTitle}"\n\n👤 ${from}:\n${text}`,
    reportReasons: "🚩 *Why are you reporting this?*",
    reportReasonSpam: "📨 Spam",
    reportReasonOffensive: "🤬 Offensive",
    reportReasonFraud: "💰 Fraud",
    reportReasonInappropriate: "🔞 Inappropriate",
    reportReasonFake: "🤥 Fake info",
    reportReasonOther: "📝 Other",
    reportSent: "✅ *Report submitted.* Our team will review it shortly.",
    savedPost: "⭐ *Saved!*",
    alreadySaved: "Already in your saved list.",
    profile: (user: { firstName: string; username: string | null; rating: number; requestCount: number; answerCount: number; likeCount: number; isPremium: boolean; premiumUntil?: Date | null; createdAt: Date }) =>
      `👤 *Your Profile*\n\n` +
      `${user.isPremium ? "💎 *PREMIUM MEMBER*\n" : ""}` +
      `*Name:* ${user.firstName}${user.username ? ` (@${user.username})` : ""}\n` +
      `⭐ *Rating:* ${user.rating}\n` +
      `📢 *Requests:* ${user.requestCount}\n` +
      `💬 *Answers:* ${user.answerCount}\n` +
      `👍 *Likes received:* ${user.likeCount}\n` +
      (user.isPremium && user.premiumUntil ? `📅 *Premium until:* ${user.premiumUntil.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}\n` : "") +
      `📅 *Member since:* ${user.createdAt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`,
    achievementsBtn: "🏆 My Achievements",
    myPostsBtn: "📋 My Requests",
    premiumBtn: "💎 Go Premium",
    settings: "⚙️ *Settings*",
    languageBtn: "🌍 Language / Язык",
    notifToggleOn: "🔔 Notifications: ON",
    notifToggleOff: "🔕 Notifications: OFF",
    anonymousModeOn: "👻 Anonymous Mode: ON",
    anonymousModeOff: "🙋 Anonymous Mode: OFF",
    languageChanged: "✅ Language set to *English*",
    notifEnabled: "🔔 Notifications *enabled*",
    notifDisabled: "🔕 Notifications *disabled*",
    anonEnabled: "👻 Anonymous mode *enabled*. Your posts won't show your name.",
    anonDisabled: "🙋 Anonymous mode *disabled*",
    leaderboard: (users: Array<{ firstName: string; username: string | null; rating: number; rank: number; isPremium: boolean }>) =>
      `⭐ *Top Users by Rating*\n\n` +
      users.map(u => `${u.rank === 1 ? "🥇" : u.rank === 2 ? "🥈" : u.rank === 3 ? "🥉" : `${u.rank}.`} ${u.isPremium ? "💎 " : ""}*${u.firstName}*${u.username ? ` @${u.username}` : ""} — ${u.rating} pts`).join("\n"),
    noNotifications: "🔔 No new notifications.",
    notifications: "🔔 *Your Notifications*\n\n",
    premiumInfo: `💎 *NeedIt Premium*\n\nUnlock exclusive features:\n\n📌 *Pin* your requests to the top of the feed\n🚀 *Unlimited* posts per day (free: 3/day)\n⏳ Posts stay active *30 days* (free: 7 days)\n✨ *Premium badge* shown next to your name\n📊 Priority in search results\n\nGet Premium via @tribute!`,
    getPremiumBtn: "💎 Subscribe via @tribute",
    tributeLink: "https://tribute.tg/needitbot",
    contentBlocked: "⛔ *Your request was blocked* by our content filter.\n\nPlease review our community guidelines and try again without prohibited content.",
    banned: "🚫 *You are banned* from using this bot.\n\nReason: ",
    titleTooLong: "⚠️ Title is too long. Please keep it under 100 characters.",
    descTooLong: "⚠️ Description is too long. Please keep it under 500 characters.",
    titleTooShort: "⚠️ Title must be at least 5 characters.",
    descTooShort: "⚠️ Description must be at least 10 characters.",
    qualityError: "⚠️ *Your text looks like spam or gibberish.*\n\nPlease write a real, meaningful request in complete sentences. Random characters, repeated letters, or digit-only text won't be accepted.",
    noSavedPosts: "🔖 You have no saved requests yet.",
    savedPosts: "🔖 *Your Saved Requests:*\n\n",
    myPosts: "📋 *Your Requests:*\n\n",
    noMyPosts: "📋 You haven't created any requests yet.",
    achievements: "🏆 *Your Achievements:*\n\n",
    noAchievements: "🏆 No achievements yet. Start posting and helping others!",
    trendingBtn: "🔥 Trending",
    filterBtn: "🔍 Filter by Category",
    postExpiredSoon: (title: string) => `⏰ *Your request is expiring soon!*\n\n"${title}" will close in 1 hour.`,
    likeThanks: "👍 Marked as helpful!",
    dislikeDone: "👎 Got it.",
    cantVoteOwn: "You can't vote on your own content.",
    postDeleted: "🗑️ Request deleted.",
    deleteBtn: "🗑️ Delete",
    confirmDelete: "Are you sure you want to delete this request?",
    yesBtn: "✅ Yes",
    noBtn: "❌ No",
    filterCategory: "🔍 *Filter by category:*\nTap All to see everything.",
    allCategories: "📋 All Categories",
    digestTitle: "📰 *Your Daily Digest*\n\nHere are trending requests from today:\n\n",
    postLimitReached: "⚠️ *Daily limit reached.*\n\nFree users can post *3 requests per day*.\n\n💎 Upgrade to Premium for unlimited posts!",
  },
  ru: {
    welcome: `🚀 *Добро пожаловать в NeedIt Bot!*\n\nМаркетплейс запросов, где ты пишешь *что тебе нужно*, а сообщество помогает.\n\nПубликуй запросы, получай советы и зарабатывай репутацию!`,
    mainMenu: "🏠 *Главное меню*\nВыберите действие:",
    feedBtn: "📢 Лента запросов",
    createBtn: "➕ Создать запрос",
    notificationsBtn: "🔔 Уведомления",
    profileBtn: "👤 Мой профиль",
    leaderboardBtn: "⭐ Рейтинг",
    settingsBtn: "⚙️ Настройки",
    savedBtn: "🔖 Сохранённые",
    chooseCategory: "📂 *Выберите категорию запроса:*",
    categories: {
      shopping: "🛍️ Покупки",
      services: "🔧 Услуги",
      communication: "💬 Общение",
      design: "🎨 Дизайн",
      programming: "💻 Программирование",
      gaming: "🎮 Игры",
      business: "💼 Бизнес",
      education: "📚 Образование",
      entertainment: "🎭 Развлечения",
      other: "📦 Другое",
    },
    enterTitle: "✏️ *Введите заголовок запроса:*\n\n_(максимум 100 символов)_",
    enterDescription: "📝 *Опишите свой запрос подробнее:*\n\n_(максимум 500 символов)_",
    chooseBudgetCurrency: "💰 *Укажите валюту бюджета:*\n\nВыберите валюту или пропустите:",
    budgetRub: "₽ Рубли",
    budgetUsd: "$ Доллары",
    budgetNone: "Без бюджета",
    enterBudgetAmount: (currency: string) => `💰 *Введите сумму в ${currency}:*\n\nПример: 500\n\nИли нажмите *Пропустить*.`,
    skipBtn: "⏭️ Пропустить",
    backBtn: "◀️ Назад",
    cancelBtn: "❌ Отмена",
    confirmPost: (title: string, desc: string, cat: string, budget: string | null) =>
      `✅ *Подтвердите публикацию:*\n\n📌 *Заголовок:* ${title}\n📝 *Описание:* ${desc}\n📂 *Категория:* ${cat}\n💰 *Бюджет:* ${budget || "Не указан"}\n\nОпубликовать?`,
    publishBtn: "🚀 Опубликовать",
    editBtn: "✏️ Изменить",
    postPublished: "🎉 *Ваш запрос опубликован!*\nДругие пользователи уже могут его видеть и отвечать.",
    postCard: (title: string, desc: string, cat: string, budget: string | null, author: string, isPremiumAuthor: boolean, answers: number, likes: number, time: string) =>
      `📌 *${title}*\n\n${desc}\n\n📂 ${cat}${budget ? `\n💰 Бюджет: ${budget}` : ""}\n👤 ${isPremiumAuthor ? "💎 " : ""}${author}\n💬 ${answers} ответов · 👍 ${likes} лайков\n🕐 ${time}`,
    likeBtn: "👍 Полезно",
    dislikeBtn: "👎 Бесполезно",
    replyBtn: "💬 Ответить",
    saveBtn: "⭐ Сохранить",
    reportBtn: "🚩 Пожаловаться",
    nextBtn: "➡️ Следующий",
    prevBtn: "⬅️ Пред.",
    noMorePosts: "🎉 Вы просмотрели все активные запросы!\nЗагляните позже или создайте свой.",
    enterReply: "✍️ *Напишите ваш ответ:*\n\nОтвет будет виден всем пользователям.",
    replySent: "✅ *Ответ отправлен!* Автор получит уведомление.",
    replyReceived: (postTitle: string, from: string, text: string) =>
      `🔔 *Новый ответ на ваш запрос!*\n\n📌 "${postTitle}"\n\n👤 ${from}:\n${text}`,
    reportReasons: "🚩 *Причина жалобы:*",
    reportReasonSpam: "📨 Спам",
    reportReasonOffensive: "🤬 Оскорбление",
    reportReasonFraud: "💰 Мошенничество",
    reportReasonInappropriate: "🔞 Неприемлемый контент",
    reportReasonFake: "🤥 Фейковая информация",
    reportReasonOther: "📝 Другое",
    reportSent: "✅ *Жалоба отправлена.* Команда модерации рассмотрит её.",
    savedPost: "⭐ *Сохранено!*",
    alreadySaved: "Уже в вашем списке сохранённых.",
    profile: (user: { firstName: string; username: string | null; rating: number; requestCount: number; answerCount: number; likeCount: number; isPremium: boolean; premiumUntil?: Date | null; createdAt: Date }) =>
      `👤 *Ваш профиль*\n\n` +
      `${user.isPremium ? "💎 *PREMIUM УЧАСТНИК*\n" : ""}` +
      `*Имя:* ${user.firstName}${user.username ? ` (@${user.username})` : ""}\n` +
      `⭐ *Рейтинг:* ${user.rating}\n` +
      `📢 *Запросов:* ${user.requestCount}\n` +
      `💬 *Ответов:* ${user.answerCount}\n` +
      `👍 *Лайков получено:* ${user.likeCount}\n` +
      (user.isPremium && user.premiumUntil ? `📅 *Premium до:* ${user.premiumUntil.toLocaleDateString("ru-RU", { year: "numeric", month: "long", day: "numeric" })}\n` : "") +
      `📅 *Участник с:* ${user.createdAt.toLocaleDateString("ru-RU", { year: "numeric", month: "long", day: "numeric" })}`,
    achievementsBtn: "🏆 Мои достижения",
    myPostsBtn: "📋 Мои запросы",
    premiumBtn: "💎 Получить Premium",
    settings: "⚙️ *Настройки*",
    languageBtn: "🌍 Language / Язык",
    notifToggleOn: "🔔 Уведомления: ВКЛ",
    notifToggleOff: "🔕 Уведомления: ВЫКЛ",
    anonymousModeOn: "👻 Аноним: ВКЛ",
    anonymousModeOff: "🙋 Аноним: ВЫКЛ",
    languageChanged: "✅ Язык изменён на *Русский*",
    notifEnabled: "🔔 Уведомления *включены*",
    notifDisabled: "🔕 Уведомления *отключены*",
    anonEnabled: "👻 Анонимный режим *включён*. Ваше имя не будет отображаться.",
    anonDisabled: "🙋 Анонимный режим *отключён*",
    leaderboard: (users: Array<{ firstName: string; username: string | null; rating: number; rank: number; isPremium: boolean }>) =>
      `⭐ *Топ пользователей по рейтингу*\n\n` +
      users.map(u => `${u.rank === 1 ? "🥇" : u.rank === 2 ? "🥈" : u.rank === 3 ? "🥉" : `${u.rank}.`} ${u.isPremium ? "💎 " : ""}*${u.firstName}*${u.username ? ` @${u.username}` : ""} — ${u.rating} очков`).join("\n"),
    noNotifications: "🔔 Нет новых уведомлений.",
    notifications: "🔔 *Ваши уведомления*\n\n",
    premiumInfo: `💎 *NeedIt Premium*\n\nОткрой эксклюзивные возможности:\n\n📌 *Закрепление* запросов в ленте\n🚀 *Безлимитные* посты в день (бесплатно: 3/день)\n⏳ Запросы живут *30 дней* (бесплатно: 7 дней)\n✨ *Значок Premium* рядом с вашим именем\n📊 Приоритет в выдаче\n\nПолучи Premium через @tribute!`,
    getPremiumBtn: "💎 Подписаться через @tribute",
    tributeLink: "https://tribute.tg/needitbot",
    contentBlocked: "⛔ *Ваш запрос заблокирован* фильтром контента.\n\nПожалуйста, ознакомьтесь с правилами сообщества и попробуйте снова без запрещённого контента.",
    banned: "🚫 *Вы заблокированы* в этом боте.\n\nПричина: ",
    titleTooLong: "⚠️ Заголовок слишком длинный. Максимум 100 символов.",
    descTooLong: "⚠️ Описание слишком длинное. Максимум 500 символов.",
    titleTooShort: "⚠️ Заголовок должен быть не менее 5 символов.",
    descTooShort: "⚠️ Описание должно быть не менее 10 символов.",
    qualityError: "⚠️ *Ваш текст похож на спам или набор символов.*\n\nПожалуйста, напишите осмысленный запрос полными словами. Случайные символы, повторяющиеся буквы или только цифры не принимаются.",
    noSavedPosts: "🔖 У вас нет сохранённых запросов.",
    savedPosts: "🔖 *Ваши сохранённые запросы:*\n\n",
    myPosts: "📋 *Ваши запросы:*\n\n",
    noMyPosts: "📋 Вы ещё не создавали запросов.",
    achievements: "🏆 *Ваши достижения:*\n\n",
    noAchievements: "🏆 Достижений пока нет. Начните публиковать и помогать другим!",
    trendingBtn: "🔥 Популярное",
    filterBtn: "🔍 Фильтр по категории",
    postExpiredSoon: (title: string) => `⏰ *Ваш запрос скоро закроется!*\n\n"${title}" закроется через 1 час.`,
    likeThanks: "👍 Отмечено как полезное!",
    dislikeDone: "👎 Принято.",
    cantVoteOwn: "Нельзя голосовать за свой контент.",
    postDeleted: "🗑️ Запрос удалён.",
    deleteBtn: "🗑️ Удалить",
    confirmDelete: "Вы уверены, что хотите удалить этот запрос?",
    yesBtn: "✅ Да",
    noBtn: "❌ Нет",
    filterCategory: "🔍 *Выберите категорию:*\nНажмите Все, чтобы видеть всё.",
    allCategories: "📋 Все категории",
    digestTitle: "📰 *Ваш ежедневный дайджест*\n\nПопулярные запросы сегодня:\n\n",
    postLimitReached: "⚠️ *Лимит постов на сегодня исчерпан.*\n\nБесплатные пользователи могут создавать *3 запроса в день*.\n\n💎 Оформи Premium — без ограничений!",
  },
} as const;

export type Translations = typeof translations.en;

export function t(lang: Lang): Translations {
  return translations[lang] || translations.en;
}

export function formatTimeAgo(date: Date, lang: Lang): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return lang === "ru" ? "только что" : "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return lang === "ru" ? `${minutes} мин. назад` : `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return lang === "ru" ? `${hours} ч. назад` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return lang === "ru" ? `${days} д. назад` : `${days}d ago`;
}
