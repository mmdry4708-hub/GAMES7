
const { 
  Client, 
  GatewayIntentBits, 
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder
} = require('discord.js');

// 📂 ملفات
const riddles = require('./riddles.json');
const islamQuestions = require('./islam.json');
const words = require('./words.json');

const client = new Client({ 
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ] 
});

const prefix = "!";

// 📊 بيانات
let points = {};
let streak = {};
let xp = {};
let level = {};
let inventory = {};

let activeGame = null;
let challengeMode = false;

// 🧠 تنظيف
const normalize = (txt) => txt.replace(/\s+/g, "").toLowerCase();

// ✅ READY (تم إصلاحه)
client.on('ready', () => {
    console.log(`Logged in as ${client.user.tag}`);
});

// 🆙 لفل
function checkLevelUp(userId) {
    let currentXP = xp[userId] || 0;
    let currentLevel = level[userId] || 1;

    let neededXP = currentLevel * 50;

    if (currentXP >= neededXP) {
        xp[userId] = currentXP - neededXP;
        level[userId] = currentLevel + 1;
        return true;
    }
    return false;
}

// 🎯 نقاط + XP
function givePoints(userId, base = 10) {
    streak[userId] = (streak[userId] || 0) + 1;

    let total = base + (streak[userId] * 2);
    points[userId] = (points[userId] || 0) + total;

    let gainedXP = Math.floor(total / 2);
    xp[userId] = (xp[userId] || 0) + gainedXP;

    let leveledUp = checkLevelUp(userId);

    return { 
        total, 
        streak: streak[userId], 
        xp: gainedXP, 
        level: level[userId] || 1, 
        leveledUp 
    };
}

// ⚡ سرعة
function speedBonus(timeLeft) {
    if (timeLeft > 7000) return 5;
    if (timeLeft > 4000) return 3;
    return 1;
}

// 🌍 اعلام
const flags = [
["السعودية","sa"],["الكويت","kw"],["مصر","eg"],["العراق","iq"],
["الإمارات","ae"],["قطر","qa"],["البحرين","bh"],["عمان","om"],
["فرنسا","fr"],["ألمانيا","de"],["إيطاليا","it"],["إسبانيا","es"],
["بريطانيا","gb"],["امريكا","us"],["كندا","ca"],
["البرازيل","br"],["الأرجنتين","ar"],["اليابان","jp"],
["الصين","cn"],["الهند","in"],["تركيا","tr"],["روسيا","ru"]
];

// 🎮 لغز / دين
function startGame(channel, list, title) {
    return new Promise(resolve => {
        activeGame = true;

        let item = list[Math.floor(Math.random() * list.length)];
        let startTime = Date.now();
        let answered = false;

        channel.send(`${title}\n\n${item.q}`);

        const collector = channel.createMessageCollector({ time: 10000 });

        collector.on('collect', m => {
            if (answered || m.author.bot) return;

            if (normalize(m.content).includes(normalize(item.a))) {
                answered = true;

                let bonus = speedBonus(10000 - (Date.now() - startTime));
                let res = givePoints(m.author.id, 10 + bonus);

                channel.send(`🏆 ${m.author}
💰 +${res.total}
✨ XP +${res.xp}
⚡ +${bonus}
🔥 ستريك: ${res.streak}
🎖️ لفل: ${res.level}
${res.leveledUp ? "🚀 لفلت أب!" : ""}`);

                activeGame = null;
                collector.stop();
            }
        });

        collector.on('end', () => {
            if (!answered) channel.send(`⏰ الإجابة: ${item.a}`);
            activeGame = null;
            setTimeout(resolve, 2000);
        });
    });
}

// ✍️ أسرع
function startTypingGame(channel) {
    return new Promise(resolve => {
        activeGame = true;

        let word = words[Math.floor(Math.random() * words.length)];
        let startTime = Date.now();

        channel.send(`🔥🔥 اكتب بسرعة 🔥🔥\n\n✍️ **${word}**`);

        const collector = channel.createMessageCollector({ time: 10000 });

        collector.on('collect', m => {
            if (m.author.bot) return;

            if (normalize(m.content) === normalize(word)) {
                let bonus = speedBonus(10000 - (Date.now() - startTime));
                let res = givePoints(m.author.id, 10 + bonus);

                channel.send(`🏆 ${m.author}
💰 +${res.total}
✨ XP +${res.xp}
🎖️ لفل: ${res.level}
${res.leveledUp ? "🚀" : ""}`);

                activeGame = null;
                collector.stop();
            }
        });

        collector.on('end', () => {
            activeGame = null;
            resolve();
        });
    });
}

// 🌍 اعلام
function startFlagGame(channel) {
    return new Promise(resolve => {
        activeGame = true;

        let f = flags[Math.floor(Math.random() * flags.length)];
        let answered = false;

        const embed = new EmbedBuilder()
            .setTitle("🌍 خمن الدولة")
            .setImage(`https://flagcdn.com/w640/${f[1]}.png`);

        channel.send({ embeds: [embed] });

        const collector = channel.createMessageCollector({ time: 10000 });

        collector.on('collect', m => {
            if (answered || m.author.bot) return;

            if (normalize(m.content).includes(normalize(f[0]))) {
                answered = true;

                let res = givePoints(m.author.id, 10);

                channel.send(`🏆 ${m.author}
💰 +${res.total}
✨ XP +${res.xp}`);

                activeGame = null;
                collector.stop();
            }
        });

        collector.on('end', () => {
            if (!answered) channel.send(`⏰ الإجابة: ${f[0]}`);
            activeGame = null;
            setTimeout(resolve, 2000);
        });
    });
}

// 💬 أوامر
client.on('messageCreate', async message => {
    if (message.author.bot) return;

    if (!message.content.startsWith(prefix)) return;

    const command = message.content.slice(prefix.length).trim();

    if (activeGame) return message.reply("في لعبة شغالة!");

    if (command === "لغز") return startGame(message.channel, riddles, "🧠 لغز");
    if (command === "دين") return startGame(message.channel, islamQuestions, "🕌 سؤال ديني");
    if (command === "اسرع") return startTypingGame(message.channel);
    if (command === "اعلام") return startFlagGame(message.channel);

    if (command === "لفلي") {
        let id = message.author.id;
        return message.reply(`🎖️ لفل: ${level[id] || 1}
✨ XP: ${xp[id] || 0}
💰 نقاط: ${points[id] || 0}`);
    }

    if (command === "نقاطي") {
        return message.reply(`💰 نقاطك: ${points[message.author.id] || 0}`);
    }
});

// 🚀 تشغيل البوت
client.login(process.env.TOKEN);
```