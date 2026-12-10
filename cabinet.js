
(function () {
    var body = document.getElementById("cab-body");
    var title = document.getElementById("cab-title");

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }

    function fullDate(iso) {
        var p = iso.split("-");
        return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("ru-RU", { day: "numeric", month: "long", weekday: "short" });
    }

    function bookingCard(b, onConfirm) {
        var q = DL.questById(b.q);
        var c = el("article", "bk");
        var state = "";
        if (b.status === "ok") state = "<span class=\"st st-ok\">Подтверждена</span>";
        if (b.status === "done") state = "<span class=\"st st-done\">Пройдено</span>";
        if (b.status === "wait") state = "<span class=\"st st-wait\">ждёт подтверждения</span><br><button class=\"btn\" type=\"button\" data-id=\"" + b.id + "\">Подтвердить</button>";
        c.innerHTML =
            "<h3>" + q.title + "</h3>" +
            "<div class=\"bk-row\"><img src=\"image/quests/q" + q.id + "-1.webp\" alt=\"\" loading=\"lazy\">" +
            "<div class=\"bk-d\">" +
            "<p><span>Дата:</span><b>" + fullDate(b.date) + "</b></p>" +
            "<p><span>Время:</span><b>" + b.time + "</b></p>" +
            "<p><span>Адрес:</span><b>Комсомольский пр., 100</b></p>" +
            "<p><span>Игроков:</span><b>" + b.people + "</b></p>" +
            "<p><span>Стоимость:</span><b>" + DL.money(b.price) + "</b></p>" +
            "<div class=\"bk-st\">" + state + "</div></div></div>";
        var btn = c.querySelector("button");
        if (btn) btn.addEventListener("click", function () { DL.confirmBooking(b.id); onConfirm(); });
        return c;
    }

    function section(name, node) {
        var h = el("h2", "", name);
        body.appendChild(h);
        body.appendChild(node);
    }

    function render() {
        body.innerHTML = "";
        var u = DL.current();
        if (!u) {
            title.textContent = "Личный кабинет";
            var p = el("p", "empty", "Кабинет открывается по талону. Предъявите его, чтобы увидеть брони, избранное и купоны.");
            var b = el("button", "btn btn-fill", "Предъявить талон");
            b.type = "button";
            b.style.marginTop = "20px";
            b.addEventListener("click", function () { window.openLogin(); });
            body.appendChild(p);
            body.appendChild(b);
            return;
        }
        title.innerHTML = "Пациент №" + u.id + "<span class=\"stamp\">Принят</span>";

        var all = DL.userBookings(u).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
        var next = all.filter(function (b) { return b.status !== "done"; });
        var done = all.filter(function (b) { return b.status === "done"; }).reverse();

        var g1 = el("div", "bks");
        next.forEach(function (b) { g1.appendChild(bookingCard(b, render)); });
        if (next.length === 0) g1.appendChild(el("p", "empty", "Броней пока нет. Выберите дверь на главной странице."));
        section("Брони", g1);

        var g2 = el("div", "bks");
        done.forEach(function (b) { g2.appendChild(bookingCard(b, render)); });
        if (done.length === 0) g2.appendChild(el("p", "empty", "Здесь появятся пройденные квесты."));
        section("История посещений", g2);

        var g3 = el("div", "cards");
        (u.fav || []).forEach(function (id) { g3.insertAdjacentHTML("beforeend", DL.cardHTML(DL.questById(id))); });
        if (!u.fav || u.fav.length === 0) g3.appendChild(el("p", "empty", "Нажмите закладку на странице квеста, и он появится здесь."));
        section("Избранное", g3);

        var count = Math.floor(done.length / 3);
        var g4 = el("div", "");
        for (var k = 1; k <= count; k++) {
            (function (n) {
                var c = el("button", "coupon", "<b>−5% на следующее посещение</b><span>Нажмите, чтобы открыть</span>");
                c.type = "button";
                c.style.marginRight = "16px";
                c.addEventListener("click", function () { showCoupon(u, n); });
                g4.appendChild(c);
            })(k);
        }
        if (count === 0) g4.appendChild(el("p", "empty", "Купон дарим за каждое третье посещение. Пройдено: " + done.length + " из 3."));
        section("Купоны", g4);

        var out = el("button", "link", "Выйти из кабинета");
        out.type = "button";
        out.style.marginTop = "50px";
        out.addEventListener("click", function () { DL.logout(); location.href = "index.html"; });
        body.appendChild(out);
    }

    function showCoupon(u, n) {
        var m = UI.make("m-coupon", "narrow",
            "<div class=\"coupon-box\"><div class=\"coupon\"><b>Купон на скидку 5%</b></div>" +
            "<p style=\"margin-top:18px\">Скидка 5% на следующее посещение. Действует 30 дней со дня выдачи.</p>" +
            "<p class=\"coupon-code\">DEAD-" + u.id + "-" + n + "</p>" +
            "<p class=\"q-small\">Назовите промокод администратору, когда он перезвонит для подтверждения брони.</p></div>");
        UI.open(m);
    }

    document.addEventListener("dl-auth", render);
    render();
})();
