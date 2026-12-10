var DL = (function () {
    var SEED = true;          
    var TIMES = ["10:00", "13:00", "17:00", "21:00", "00:00", "03:00"];
    var PRICE_BASE = 4500;    // цена за 4 человек и меньше
    var PRICE_MORE = 500;     // за каждого следующего игрока
    var PRICE_EXTRA = 1000;   // дополнительный актёр
    var PRICE_NIGHT = 1000;   // ночной сеанс

    function read(key, def) {
        try {
            var v = localStorage.getItem("dl_" + key);
            return v ? JSON.parse(v) : def;
        } catch (e) { return def; }
    }
    function write(key, val) {
        try { localStorage.setItem("dl_" + key, JSON.stringify(val)); } catch (e) {}
    }
    function pad(n) { return n < 10 ? "0" + n : "" + n; }
    function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
    function digits(s) { return String(s || "").replace(/\D/g, ""); }

    function dateLabel(isoStr) {
        var p = isoStr.split("-");
        var d = new Date(+p[0], +p[1] - 1, +p[2]);
        return d.toLocaleDateString("ru-RU", { weekday: "short", day: "numeric", month: "short" }).replace(".", "").replace(/\.$/, "");
    }

    function days(count) {
        var list = [];
        var d = new Date();
        while (list.length < count) {
            if (d.getDay() !== 1) list.push(iso(d));
            d = new Date(d.getTime() + 864e5);
        }
        return list;
    }

    function hash(str) {
        var h = 0;
        for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 9973;
        return h;
    }

    function isNight(time) {
        var h = parseInt(time, 10);
        return h >= 22 || h < 6;
    }

    function isPast(date, time) {
        if (date !== iso(new Date())) return false;
        var h = parseInt(time, 10);
        var now = new Date().getHours();
        return h < 6 ? false : h <= now;
    }

    function isBusy(date, time, qid) {
        if (isPast(date, time)) return true;
        if (hash(date + time + qid) % 10 < 3) return true;
        var all = read("bookings", []);
        for (var i = 0; i < all.length; i++) {
            if (all[i].q === qid && all[i].date === date && all[i].time === time) return true;
        }
        return false;
    }

    function dayBusy(date, qid) {
        if (hash(date + "d" + qid) % 7 === 0) return true;
        for (var i = 0; i < TIMES.length; i++) {
            if (!isBusy(date, TIMES[i], qid)) return false;
        }
        return true;
    }

    function price(people, extra, time) {
        var p = PRICE_BASE + PRICE_MORE * Math.max(0, people - 4);
        if (extra) p += PRICE_EXTRA;
        if (time && isNight(time)) p += PRICE_NIGHT;
        return p;
    }
    function money(n) { return n.toLocaleString("ru-RU") + " ₽"; }

    function rate(n, icon) {
        var s = "";
        for (var i = 1; i <= 5; i++) s += "<i" + (i > n ? " class=\"off\"" : "") + ">" + icon + "</i>";
        return s;
    }

    function cardHTML(q) {
        return "<a class=\"card\" href=\"quest.html?id=" + q.id + "\">" +
            "<div class=\"card-pic\"><img src=\"image/quests/q" + q.id + "-1.webp\" alt=\"\" loading=\"lazy\"><h3>" + q.title + "</h3></div>" +
            "<div class=\"card-info\">" +
            "<div><small>Страх:</small><span class=\"rate\">" + rate(q.fear, "💀") + "</span></div>" +
            "<div><small>Сложность:</small><span class=\"rate\">" + rate(q.hard, "🗝️") + "</span></div>" +
            "<span class=\"age\">" + q.age + "</span></div></a>";
    }

    function questById(id) {
        for (var i = 0; i < QUESTS.length; i++) if (QUESTS[i].id === +id) return QUESTS[i];
        return null;
    }

    function users() { return read("users", []); }
    function current() {
        var phone = read("current", "");
        var list = users();
        for (var i = 0; i < list.length; i++) if (list[i].phone === phone) return list[i];
        return null;
    }
    function saveUser(u) {
        var list = users();
        var found = false;
        for (var i = 0; i < list.length; i++) {
            if (list[i].phone === u.phone) { list[i] = u; found = true; }
        }
        if (!found) list.push(u);
        write("users", list);
    }
    function login(phone, pass) {
        var list = users();
        for (var i = 0; i < list.length; i++) {
            if (list[i].phone === digits(phone) && list[i].pass === pass) {
                write("current", list[i].phone);
                return list[i];
            }
        }
        return null;
    }
    function logout() { write("current", ""); }

    function shiftDay(n) {
        var d = new Date(new Date().getTime() + n * 864e5);
        if (d.getDay() === 1) d = new Date(d.getTime() + 864e5);
        return iso(d);
    }

    function seed(u) {
        var all = read("bookings", []);
        var base = { owner: u.phone, name: u.name, surname: u.surname, phone: u.phone, comment: "", extra: false };
        var demo = [
            { q: 7, date: shiftDay(14), time: "13:00", people: 6, status: "ok" },
            { q: 1, date: shiftDay(26), time: "21:00", people: 8, status: "wait" },
            { q: 2, date: shiftDay(-70), time: "17:00", people: 5, status: "done" },
            { q: 9, date: shiftDay(-90), time: "10:00", people: 7, status: "done" },
            { q: 3, date: shiftDay(-120), time: "13:00", people: 5, status: "done" }
        ];
        for (var i = 0; i < demo.length; i++) {
            var b = {};
            for (var k in base) b[k] = base[k];
            for (var k2 in demo[i]) b[k2] = demo[i][k2];
            b.id = "demo" + u.phone + i;
            b.price = price(b.people, false, b.time);
            all.push(b);
        }
        write("bookings", all);
    }

    function userBookings(u) {
        var all = read("bookings", []);
        var today = iso(new Date());
        var out = [];
        var changed = false;
        for (var i = 0; i < all.length; i++) {
            if (all[i].status === "ok" && all[i].date < today) { all[i].status = "done"; changed = true; }
            if (all[i].owner === u.phone) out.push(all[i]);
        }
        if (changed) write("bookings", all);
        return out;
    }

    function addBooking(b) {
        var all = read("bookings", []);
        all.push(b);
        write("bookings", all);
    }
    function confirmBooking(id) {
        var all = read("bookings", []);
        for (var i = 0; i < all.length; i++) if (all[i].id === id) all[i].status = "ok";
        write("bookings", all);
    }

    function toggleFav(id) {
        var u = current();
        if (!u) return null;
        u.fav = u.fav || [];
        var i = u.fav.indexOf(id);
        if (i === -1) u.fav.push(id); else u.fav.splice(i, 1);
        saveUser(u);
        return i === -1;
    }
    function isFav(id) {
        var u = current();
        return !!(u && u.fav && u.fav.indexOf(id) !== -1);
    }

    function reviews(qid) { return read("reviews", {})[qid] || []; }
    function addReview(qid, r) {
        var all = read("reviews", {});
        all[qid] = all[qid] || [];
        all[qid].push(r);
        write("reviews", all);
    }

    return {
        TIMES: TIMES, SEED: SEED, read: read, write: write, iso: iso, digits: digits, dateLabel: dateLabel,
        days: days, isBusy: isBusy, dayBusy: dayBusy, isNight: isNight, price: price, money: money, rate: rate,
        cardHTML: cardHTML, questById: questById, users: users, current: current, saveUser: saveUser,
        login: login, logout: logout, seed: seed, userBookings: userBookings, addBooking: addBooking,
        confirmBooking: confirmBooking, toggleFav: toggleFav, isFav: isFav, reviews: reviews, addReview: addReview
    };
})();

(function () {
    var burger = document.getElementById("burger");
    var nav = document.getElementById("nav");
    function setOpen(open) {
        nav.classList.toggle("open", open);
        burger.setAttribute("aria-expanded", open ? "true" : "false");
    }
    burger.addEventListener("click", function () { setOpen(!nav.classList.contains("open")); });
    nav.addEventListener("click", function (e) { if (e.target.tagName === "A") setOpen(false); });
})();

var UI = (function () {
    function hole(x, y, w, h) { return "style=\"--x:" + x + ";--y:" + y + ";--w:" + w + ";--h:" + h + "\""; }

    function open(modal) {
        modal.classList.add("on");
        document.body.classList.add("lock");
        var first = modal.querySelector("input,select");
        if (first) first.focus();
    }
    function close(modal) {
        modal.classList.remove("on");
        if (!document.querySelector(".modal.on")) document.body.classList.remove("lock");
    }
    function make(id, cls, html) {
        var old = document.getElementById(id);
        if (old) old.parentNode.removeChild(old);
        var m = document.createElement("div");
        m.className = "modal";
        m.id = id;
        m.setAttribute("role", "dialog");
        m.setAttribute("aria-modal", "true");
        m.innerHTML = "<div class=\"modal-in " + cls + "\"><button class=\"modal-x\" type=\"button\" aria-label=\"Закрыть\">×</button>" + html + "</div>";
        document.body.appendChild(m);
        m.addEventListener("click", function (e) {
            if (e.target === m || e.target.className === "modal-x") close(m);
        });
        return m;
    }
    document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape") return;
        var m = document.querySelector(".modal.on");
        if (m) close(m);
    });

    function mask(input) {
        input.addEventListener("input", function () {
            var d = input.value.replace(/\D/g, "");
            if (d[0] === "8") d = "7" + d.slice(1);
            if (d !== "" && d[0] !== "7") d = "7" + d;
            d = d.slice(0, 11);
            var r = "";
            if (d.length > 0) r = "+7";
            if (d.length > 1) r += " (" + d.slice(1, 4);
            if (d.length > 4) r += ") " + d.slice(4, 7);
            if (d.length > 7) r += " " + d.slice(7, 9);
            if (d.length > 9) r += "-" + d.slice(9, 11);
            input.value = r;
        });
    }
    function say(el, text, kind) {
        el.textContent = text;
        el.classList.remove("error", "ok");
        if (kind) el.classList.add(kind);
    }
    return { hole: hole, open: open, close: close, make: make, mask: mask, say: say };
})();

(function () {
    var authBtn = document.getElementById("auth");
    var loginModal, regModal;

    function refreshNav() {
        var u = DL.current();
        authBtn.textContent = u ? "Личный кабинет" : "Предъявить талон";
        authBtn.setAttribute("href", u ? "cabinet.html" : "#");
    }

    function afterAuth() {
        refreshNav();
        document.dispatchEvent(new Event("dl-auth"));
    }

    function buildLogin() {
        loginModal = UI.make("m-login", "login",
            "<form id=\"f-login\" novalidate>" +
            "<div class=\"paper paper-login\">" +
            "<input class=\"hole\" id=\"l-phone\" type=\"tel\" autocomplete=\"tel\" placeholder=\"+7 (___) ___ __-__\" aria-label=\"Телефон\" " + UI.hole(12.93, 42.33, 76.42, 9.78) + ">" +
            "<input class=\"hole\" id=\"l-pass\" type=\"password\" autocomplete=\"current-password\" aria-label=\"Пароль\" " + UI.hole(13.66, 65.1, 75.45, 10.02) + ">" +
            "<img class=\"paper-bg\" src=\"image/login.webp\" alt=\"Талон пациента\">" +
            "</div>" +
            "<div class=\"form-foot\"><button class=\"btn btn-fill\" type=\"submit\">Предъявить талон</button>" +
            "<p class=\"status\" id=\"l-status\"></p>" +
            "<button class=\"link\" type=\"button\" id=\"to-reg\">Нет талона? Заполните анкету пациента!</button></div></form>");
        UI.mask(document.getElementById("l-phone"));
        document.getElementById("to-reg").addEventListener("click", function () {
            UI.close(loginModal);
            openRegister();
        });
        document.getElementById("f-login").addEventListener("submit", function (e) {
            e.preventDefault();
            var status = document.getElementById("l-status");
            var phone = document.getElementById("l-phone");
            var pass = document.getElementById("l-pass");
            if (phone.value.replace(/\D/g, "").length < 11) { UI.say(status, "Введите телефон полностью: 11 цифр.", "error"); phone.focus(); return; }
            if (pass.value === "") { UI.say(status, "Введите пароль.", "error"); pass.focus(); return; }
            if (!DL.login(phone.value, pass.value)) { UI.say(status, "Талон не найден: проверьте телефон и пароль.", "error"); return; }
            UI.close(loginModal);
            afterAuth();
        });
    }

    function buildRegister() {
        regModal = UI.make("m-reg", "",
            "<form id=\"f-reg\" novalidate>" +
            "<div class=\"paper paper-register\">" +
            "<input class=\"hole\" id=\"r-surname\" autocomplete=\"family-name\" aria-label=\"Фамилия\" " + UI.hole(23.96, 31.93, 42.9, 6.15) + ">" +
            "<input class=\"hole\" id=\"r-name\" autocomplete=\"given-name\" aria-label=\"Имя\" " + UI.hole(23.89, 39.55, 42.97, 6.74) + ">" +
            "<input class=\"hole\" id=\"r-phone\" type=\"tel\" autocomplete=\"tel\" placeholder=\"+7 (___) ___ __-__\" aria-label=\"Телефон\" " + UI.hole(23.83, 48.24, 43.23, 6.35) + ">" +
            "<input class=\"hole\" id=\"r-pass\" type=\"password\" autocomplete=\"new-password\" aria-label=\"Пароль\" " + UI.hole(23.96, 56.45, 43.16, 6.35) + ">" +
            "<input class=\"hole\" id=\"r-teeth\" type=\"number\" min=\"0\" max=\"100\" placeholder=\"от 0 до 100\" aria-label=\"Количество зубов\" " + UI.hole(8.4, 75.29, 30.73, 6.45) + ">" +
            "<input class=\"hole\" id=\"r-eyes\" type=\"number\" min=\"1\" max=\"10\" placeholder=\"от 1 до 10\" aria-label=\"Количество глаз\" " + UI.hole(42.06, 75.39, 25.07, 6.25) + ">" +
            "<input class=\"hole\" id=\"r-bio\" type=\"checkbox\" aria-label=\"Могу быть использован как биоматериал\" " + UI.hole(72.98, 44.82, 5.47, 7.71) + ">" +
            "<input class=\"hole\" id=\"r-agree\" type=\"checkbox\" aria-label=\"Согласие на обработку персональных данных\" " + UI.hole(73.63, 73.05, 5.34, 7.32) + ">" +
            "<img class=\"paper-bg\" src=\"image/register.webp\" alt=\"Анкета пациента\">" +
            "</div>" +
            "<div class=\"form-foot\"><button class=\"btn btn-fill\" type=\"submit\">Поступить на лечение</button>" +
            "<p class=\"status\" id=\"r-status\"></p>" +
            "<button class=\"link\" type=\"button\" id=\"to-login\">Уже есть талон? Войти</button></div></form>");
        UI.mask(document.getElementById("r-phone"));
        document.getElementById("to-login").addEventListener("click", function () {
            UI.close(regModal);
            openLogin();
        });
        document.getElementById("f-reg").addEventListener("submit", function (e) {
            e.preventDefault();
            var status = document.getElementById("r-status");
            var f = function (id) { return document.getElementById(id); };
            var surname = f("r-surname").value.trim();
            var name = f("r-name").value.trim();
            var phone = DL.digits(f("r-phone").value);
            var pass = f("r-pass").value;
            var teeth = f("r-teeth").value;
            var eyes = f("r-eyes").value;
            if (surname === "") { UI.say(status, "Напишите фамилию.", "error"); f("r-surname").focus(); return; }
            if (name === "") { UI.say(status, "Напишите имя.", "error"); f("r-name").focus(); return; }
            if (phone.length < 11) { UI.say(status, "Введите телефон полностью: 11 цифр.", "error"); f("r-phone").focus(); return; }
            if (pass.length < 6) { UI.say(status, "Пароль: минимум 6 символов.", "error"); f("r-pass").focus(); return; }
            if (teeth === "" || +teeth < 0 || +teeth > 100) { UI.say(status, "Количество зубов: от 0 до 100.", "error"); f("r-teeth").focus(); return; }
            if (eyes === "" || +eyes < 1 || +eyes > 10) { UI.say(status, "Количество глаз: от 1 до 10.", "error"); f("r-eyes").focus(); return; }
            if (!f("r-agree").checked) { UI.say(status, "Поставьте галочку согласия на обработку данных.", "error"); return; }
            var list = DL.users();
            for (var i = 0; i < list.length; i++) {
                if (list[i].phone === phone) { UI.say(status, "Этот телефон уже зарегистрирован. Нажмите «Войти».", "error"); return; }
            }
            var user = {
                id: 1000 + list.length * 7 + (+phone.slice(-3) % 7),
                surname: surname, name: name, phone: phone, pass: pass,
                teeth: +teeth, eyes: +eyes, bio: f("r-bio").checked, fav: []
            };
            DL.saveUser(user);
            if (DL.SEED) DL.seed(user);
            DL.login(phone, pass);
            UI.close(regModal);
            afterAuth();
        });
    }

    function openLogin() {
        if (!loginModal) buildLogin();
        UI.open(loginModal);
    }
    function openRegister() {
        if (!regModal) buildRegister();
        UI.open(regModal);
    }
    window.openLogin = openLogin;

    authBtn.addEventListener("click", function (e) {
        if (DL.current()) return;
        e.preventDefault();
        openLogin();
    });
    refreshNav();
})();

// Форма брони (на главной и в окне квеста)
DL.bookingForm = function (box, opts) {
    opts = opts || {};
    var H = UI.hole;
    var qOpts = "";
    for (var i = 0; i < QUESTS.length; i++) qOpts += "<option value=\"" + QUESTS[i].id + "\">" + QUESTS[i].title + "</option>";
    var pOpts = "";
    for (var p = 3; p <= 10; p++) pOpts += "<option value=\"" + p + "\">" + p + "</option>";

    box.innerHTML =
        "<form class=\"book-form\" novalidate>" +
        "<div class=\"paper paper-book\">" +
        "<select class=\"hole b-q\" aria-label=\"Квест\" " + H(15.68, 22.07, 70.52, 4.03) + ">" + qOpts + "</select>" +
        "<select class=\"hole b-date\" aria-label=\"Дата\" " + H(15.92, 30.14, 27.71, 3.32) + "></select>" +
        "<select class=\"hole b-time\" aria-label=\"Время\" " + H(58.49, 29.91, 27.95, 3.32) + "></select>" +
        "<select class=\"hole b-people\" aria-label=\"Количество человек\" " + H(15.68, 37.5, 70.52, 3.56) + ">" + pOpts + "</select>" +
        "<input class=\"hole b-extra\" type=\"checkbox\" aria-label=\"Дополнительный актёр\" " + H(14.74, 45.73, 7.31, 3.16) + ">" +
        "<input class=\"hole b-name\" autocomplete=\"given-name\" aria-label=\"Имя\" " + H(15.68, 53.4, 70.64, 3.4) + ">" +
        "<input class=\"hole b-surname\" autocomplete=\"family-name\" aria-label=\"Фамилия\" " + H(15.68, 60.68, 70.87, 3.32) + ">" +
        "<input class=\"hole b-phone\" type=\"tel\" autocomplete=\"tel\" placeholder=\"+7\" aria-label=\"Телефон\" " + H(15.45, 67.56, 70.99, 3.48) + ">" +
        "<input class=\"hole b-comment\" maxlength=\"200\" aria-label=\"Комментарий\" " + H(15.09, 74.84, 71.7, 3.4) + ">" +
        "<div class=\"hole hole-text b-price\" " + H(43.99, 80.85, 19.46, 3.48) + "></div>" +
        "<input class=\"hp\" name=\"website\" tabindex=\"-1\" autocomplete=\"off\" aria-hidden=\"true\">" +
        "<img class=\"paper-bg\" src=\"image/booking.webp\" alt=\"Заявка на бронь\">" +
        "</div>" +
        "<div class=\"form-foot\"><button class=\"btn btn-fill\" type=\"submit\">Отправить</button><p class=\"status b-status\"></p></div></form>";

    var form = box.firstChild;
    var q = function (c) { return form.querySelector(c); };
    var selQ = q(".b-q"), selDate = q(".b-date"), selTime = q(".b-time"), selPeople = q(".b-people");
    var extra = q(".b-extra"), phone = q(".b-phone"), status = q(".b-status");
    UI.mask(phone);

    function fillDates() {
        var keep = selDate.value || opts.date || "";
        var html = "<option value=\"\">Дата</option>";
        var list = DL.days(14);
        for (var i = 0; i < list.length; i++) {
            var busy = DL.dayBusy(list[i], +selQ.value);
            html += "<option value=\"" + list[i] + "\"" + (busy ? " disabled" : "") + ">" + DL.dateLabel(list[i]) + (busy ? " (занято)" : "") + "</option>";
        }
        selDate.innerHTML = html;
        selDate.value = keep;
        if (selDate.value !== keep) selDate.value = "";
        fillTimes();
    }
    function fillTimes() {
        var keep = selTime.value || opts.time || "";
        var html = "<option value=\"\">Время</option>";
        for (var i = 0; i < DL.TIMES.length; i++) {
            var t = DL.TIMES[i];
            var busy = selDate.value !== "" && DL.isBusy(selDate.value, t, +selQ.value);
            html += "<option value=\"" + t + "\"" + (busy ? " disabled" : "") + ">" + t + (busy ? " (занято)" : "") + "</option>";
        }
        selTime.innerHTML = html;
        selTime.value = keep;
        if (selTime.value !== keep) selTime.value = "";
        showPrice();
    }
    function showPrice() {
        q(".b-price").textContent = DL.money(DL.price(+selPeople.value, extra.checked, selTime.value));
    }

    if (opts.questId) selQ.value = opts.questId;
    var u = DL.current();
    if (u) { q(".b-name").value = u.name; q(".b-surname").value = u.surname; phone.value = ""; phone.value = u.phone; phone.dispatchEvent(new Event("input")); }

    selQ.addEventListener("change", function () { opts.date = ""; opts.time = ""; fillDates(); });
    selDate.addEventListener("change", function () { opts.time = ""; fillTimes(); });
    selTime.addEventListener("change", showPrice);
    selPeople.addEventListener("change", showPrice);
    extra.addEventListener("change", showPrice);
    fillDates();

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (q(".hp").value !== "") return;
        var name = q(".b-name").value.trim();
        var surname = q(".b-surname").value.trim();
        if (selDate.value === "") { UI.say(status, "Выберите дату.", "error"); selDate.focus(); return; }
        if (selTime.value === "") { UI.say(status, "Выберите время.", "error"); selTime.focus(); return; }
        if (name === "") { UI.say(status, "Напишите имя.", "error"); q(".b-name").focus(); return; }
        if (surname === "") { UI.say(status, "Напишите фамилию.", "error"); q(".b-surname").focus(); return; }
        if (phone.value.replace(/\D/g, "").length < 11) { UI.say(status, "Введите телефон полностью: 11 цифр.", "error"); phone.focus(); return; }
        var cur = DL.current();
        var people = +selPeople.value;
        var booking = {
            id: "b" + new Date().getTime(),
            owner: cur ? cur.phone : "",
            q: +selQ.value, date: selDate.value, time: selTime.value, people: people, extra: extra.checked,
            name: name, surname: surname, phone: DL.digits(phone.value), comment: q(".b-comment").value.trim(),
            price: DL.price(people, extra.checked, selTime.value), status: "wait"
        };
        var btn = form.querySelector(".btn");
        btn.disabled = true;
        UI.say(status, "Отправляем заявку…");

        fetch(FORM_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify({
                quest: DL.questById(booking.q).title,
                date: DL.dateLabel(booking.date), time: booking.time, people: people,
                extra: booking.extra ? "да" : "нет", price: DL.money(booking.price),
                name: name, surname: surname, phone: phone.value, comment: booking.comment,
                website: q(".hp").value
            })
        })
            .then(function (res) {
                if (!res.ok) throw new Error("http " + res.status);
                DL.addBooking(booking);
                UI.say(status, "Заявка отправлена! Администратор перезвонит и подтвердит бронь." + (cur ? " Она появилась в личном кабинете." : ""), "ok");
                opts.date = ""; opts.time = "";
                fillDates();
                if (opts.onSent) opts.onSent();
            })
            .catch(function () {
                // Сервер (PHP) недоступен: бронь остаётся в кабинете, но администратор о ней не узнал
                DL.addBooking(booking);
                UI.say(status, "Заявка сохранена в кабинете, но на сервер не ушла. Позвоните " + FALLBACK_PHONE + ".", "error");
                fillDates();
                if (opts.onSent) opts.onSent();
            })
            .then(function () { btn.disabled = false; });
    });
    return { refresh: fillDates };
};

(function () {
    var doors = document.getElementById("doors");
    var cards = document.getElementById("cards");
    if (!doors || !cards) return;

    var tip = document.getElementById("doors-tip");
    var html = "";
    var list = "";
    for (var i = 0; i < QUESTS.length; i++) {
        var q = QUESTS[i];
        html += "<a class=\"door\" style=\"--r:" + q.door + "\" href=\"quest.html?id=" + q.id + "\" data-n=\"" + i + "\" aria-label=\"Дверь " + q.id + ": " + q.title + "\">" +
            "<img src=\"image/doors/door" + q.id + ".webp\" alt=\"\"><span>" + q.id + "</span></a>";
        list += DL.cardHTML(q);
    }
    doors.innerHTML = html;
    cards.innerHTML = list;

    function showTip(e) {
        var d = e.target.closest ? e.target.closest(".door") : null;
        if (!d) return;
        var q = QUESTS[+d.getAttribute("data-n")];
        tip.textContent = q.id + ". " + q.title + " — " + q.place.toLowerCase();
    }
    doors.addEventListener("mouseover", showTip);
    doors.addEventListener("focusin", showTip);

    var holder = document.getElementById("book-form");
    if (holder) DL.bookingForm(holder, {});
})();
