
(function () {
    var id = +(new URLSearchParams(location.search).get("id"));
    var quest = DL.questById(id);
    if (!quest) { location.replace("index.html#catalog"); return; }

    var $ = function (s) { return document.getElementById(s); };
    var photo = 1;
    var date = "";
    var time = "";

    document.title = quest.title + " — DeadLock";
    $("q-title").textContent = quest.title;
    $("q-text").textContent = quest.text;
    $("q-tags").innerHTML =
        "<span class=\"tag\">Страх " + quest.fear + "/5</span>" +
        "<span class=\"tag\">Сложность " + quest.hard + "/5</span>" +
        "<span class=\"tag\">" + quest.age + "</span>";

    var thumbs = "";
    for (var i = 1; i <= 4; i++) {
        thumbs += "<button type=\"button\" data-p=\"" + i + "\" aria-label=\"Фото " + i + "\"><img src=\"image/quests/q" + id + "-" + i + ".webp\" alt=\"\"></button>";
    }
    $("g-thumbs").innerHTML = thumbs;

    function showPhoto(n) {
        photo = n < 1 ? 4 : (n > 4 ? 1 : n);
        $("g-img").src = "image/quests/q" + id + "-" + photo + ".webp";
        $("g-img").alt = quest.title + ", фото " + photo;
        var b = $("g-thumbs").children;
        for (var k = 0; k < b.length; k++) b[k].classList.toggle("on", k + 1 === photo);
    }
    $("g-prev").addEventListener("click", function () { showPhoto(photo - 1); });
    $("g-next").addEventListener("click", function () { showPhoto(photo + 1); });
    $("g-thumbs").addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (b) showPhoto(+b.getAttribute("data-p"));
    });
    showPhoto(1);

    function renderDates() {
        var list = DL.days(14);
        var html = "";
        if (date === "") {
            for (var i = 0; i < list.length; i++) {
                if (!DL.dayBusy(list[i], id)) { date = list[i]; break; }
            }
        }
        for (var k = 0; k < list.length; k++) {
            var busy = DL.dayBusy(list[k], id);
            html += "<button class=\"chip" + (list[k] === date ? " on" : "") + "\" type=\"button\" data-d=\"" + list[k] + "\"" + (busy ? " disabled" : "") + ">" + DL.dateLabel(list[k]) + "</button>";
        }
        $("q-dates").innerHTML = html;
        renderTimes();
    }
    function renderTimes() {
        var html = "";
        if (time !== "" && DL.isBusy(date, time, id)) time = "";
        for (var i = 0; i < DL.TIMES.length; i++) {
            var t = DL.TIMES[i];
            html += "<button class=\"chip" + (t === time ? " on" : "") + "\" type=\"button\" data-t=\"" + t + "\"" + (DL.isBusy(date, t, id) ? " disabled" : "") + ">" + t + "</button>";
        }
        $("q-times").innerHTML = html;
    }
    $("q-dates").addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (!b) return;
        date = b.getAttribute("data-d");
        renderDates();
    });
    $("q-times").addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (!b) return;
        time = b.getAttribute("data-t");
        renderTimes();
    });
    renderDates();

    $("q-book").addEventListener("click", function () {
        var status = $("q-status");
        if (date === "" || time === "") { UI.say(status, "Выберите дату и время.", "error"); return; }
        UI.say(status, "");
        var m = UI.make("m-book", "narrow", "<div id=\"bk-box\"></div>");
        DL.bookingForm($("bk-box"), {
            questId: id, date: date, time: time,
            onSent: function () { time = ""; renderDates(); }
        });
        UI.open(m);
    });

    function renderFav() {
        var on = DL.isFav(id);
        $("q-fav").classList.toggle("on", on);
        $("q-fav").setAttribute("aria-pressed", on ? "true" : "false");
        $("q-fav").textContent = on ? "🔖" : "🏷️";
    }
    $("q-fav").addEventListener("click", function () {
        if (!DL.current()) { window.openLogin(); return; }
        DL.toggleFav(id);
        renderFav();
    });
    renderFav();

    var SAMPLES = {
        1: [
            { who: "Некий М.Л.", text: "Был на квесте «Меню дня», надеялся, что покормят семенами Чиа, не покормили даже бананом. Ну что Вы делайте! Как можно так подло поступать с людьми. И загадки были лёгкие, в одном квесте вообще нужно было просто найти √12 (((" },
            { who: "Анастасия П.", text: "Да вы угараете, это че такое !? Во всем виновата Ира!" }
        ]
    };
    function renderReviews() {
        var list = (SAMPLES[id] || []).concat(DL.reviews(id));
        var box = $("reviews");
        box.innerHTML = "";
        if (list.length === 0) {
            var p = document.createElement("p");
            p.className = "empty";
            p.textContent = "Отзывов пока нет. Будьте первым, кто выберется и расскажет.";
            box.appendChild(p);
        }
        list.forEach(function (r) {
            var d = document.createElement("div");
            d.className = "rev";
            var h = document.createElement("h3");
            h.textContent = r.who;
            var t = document.createElement("p");
            t.textContent = r.text;
            d.appendChild(h);
            d.appendChild(t);
            box.appendChild(d);
        });
    }
    $("rev-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var status = $("rev-status");
        var u = DL.current();
        var text = $("rev-text").value.trim();
        if (!u) { UI.say(status, "Чтобы оставить отзыв, предъявите талон (войдите).", "error"); window.openLogin(); return; }
        if (text.length < 5) { UI.say(status, "Напишите хотя бы пару слов.", "error"); return; }
        DL.addReview(id, { who: u.name + " " + u.surname.charAt(0) + ".", text: text });
        $("rev-text").value = "";
        UI.say(status, "Спасибо! Отзыв опубликован.", "ok");
        renderReviews();
    });
    renderReviews();

    document.addEventListener("dl-auth", renderFav);
})();
