const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage blocked: the page still works, just without saving */
    }
  },
};

/* ---------- Classes page: Book → trainer + date + time → My Booking ---------- */
const bookPanel = document.querySelector("[data-book-panel]");
if (bookPanel) {
  /* edit trainers and time slots here */
  const CLASSES = {
    Yoga: {
      trainers: [
        { name: "Lina Haddad", note: "Hatha & flow" },
        { name: "Omar Khalil", note: "Power yoga" },
        { name: "Sara Nasser", note: "Beginners" },
      ],
      slots: ["8:00 AM", "10:00 AM", "6:00 PM"],
    },
    Zumba: {
      trainers: [
        { name: "Maya Saleh", note: "Latin dance" },
        { name: "Rami Awad", note: "Cardio party" },
        { name: "Dana Fouad", note: "Low impact" },
      ],
      slots: ["9:00 AM", "11:00 AM", "7:00 PM"],
    },
    Boxing: {
      trainers: [
        { name: "Coach Karim", note: "Pro boxer" },
        { name: "Coach Tamer", note: "Conditioning" },
        { name: "Coach Hala", note: "Technique" },
      ],
      slots: ["12:00 PM", "4:00 PM", "8:00 PM"],
    },
    Spinning: {
      trainers: [
        { name: "Yousef Darwish", note: "Endurance rides" },
        { name: "Nour Jaber", note: "Interval rides" },
      ],
      slots: ["2:00 PM", "5:00 PM", "7:30 PM"],
    },
  };

  const el = {
    title: bookPanel.querySelector("[data-book-title]"),
    trainers: bookPanel.querySelector("[data-book-trainers]"),
    date: bookPanel.querySelector("[data-book-date]"),
    slots: bookPanel.querySelector("[data-book-slots]"),
    confirm: bookPanel.querySelector("[data-book-confirm]"),
    status: bookPanel.querySelector("[data-book-status]"),
  };

  let current = null; /* class name */
  let pick = { trainer: null, time: null };

  /* date: today onwards */
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  el.date.min = el.date.value = now.toISOString().slice(0, 10);

  const makeOption = (label, note, extraClass) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "opt" + (extraClass ? " " + extraClass : "");
    btn.append(label);
    if (note) {
      const small = document.createElement("small");
      small.textContent = note;
      btn.append(small);
    }
    return btn;
  };

  const select = (container, btn) => {
    container.querySelectorAll(".opt").forEach((o) => o.classList.remove("sel"));
    btn.classList.add("sel");
  };

  const updateState = () => {
    const ready = Boolean(current && pick.trainer && pick.time && el.date.value);
    el.confirm.disabled = !ready;
    el.status.className = "book-hint";
    el.status.textContent = ready ? "" : "Pick a trainer, date and time";
  };

  document.querySelectorAll("[data-book]").forEach((btn) => {
    btn.addEventListener("click", () => {
      current = btn.dataset.class;
      pick = { trainer: null, time: null };
      const info = CLASSES[current];

      document.querySelectorAll("[data-class-card]").forEach((c)=>c.classList.remove("is-active"));
      const card =btn.closest("[data-class-card]");
      if (card) card.classList.add("is-active");

      el.title.textContent = "Book " + current;

      el.trainers.replaceChildren(
        ...info.trainers.map((t) => {
          const o = makeOption(t.name, t.note, "opt-trainer");
          o.addEventListener("click", () => {
            select(el.trainers, o);
            pick.trainer = t.name;
            updateState();
          });
          return o;
        })
      );

      el.slots.replaceChildren(
        ...info.slots.map((s) => {
          const o = makeOption(s);
          o.addEventListener("click", () => {
            select(el.slots, o);
            pick.time = s;
            updateState();
          });
          return o;
        })
      );

      bookPanel.hidden = false;
      bookPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      updateState();
    });
  });

  el.date.addEventListener("input", updateState);

  el.confirm.addEventListener("click", () => {
    const bookings = store.get("fz-bookings", []);
    const date = el.date.value;

    const exists = bookings.some(
      (b) => b.name === current && b.date === date && b.time === pick.time
    );
    if (exists) {
      el.status.textContent = "You already booked this class at this date and time.";
      el.status.className = "book-hint error";
      return;
    }

    bookings.push({ id: Date.now(), name: current, trainer: pick.trainer, date, time: pick.time });
    store.set("fz-bookings", bookings);
    window.location.href = "booking.html";
  });
}

/* ---------- Membership page: remember the chosen plan ---------- */
document.querySelectorAll("[data-plan]").forEach((btn) => {
  btn.addEventListener("click", () => {
    store.set("fz-plan", { plan: btn.dataset.plan, price: btn.dataset.price });
  });
});

/* ---------- My Booking page: draw + cancel bookings ---------- */
const bookingList = document.querySelector("[data-bookings]");
if (bookingList) {
  const addCard = bookingList.querySelector(".booking-add");
  let bookings = store.get("fz-bookings", []);

  const toMinutes = (t) => {
    const m = /^(\d+):(\d+)\s*(AM|PM)$/i.exec(t || "");
    if (!m) return 0;
    return ((Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)) * 60 + Number(m[2]);
  };

  const formatDate = (d) =>
    new Date(d + "T00:00").toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });

  const render = () => {
    bookingList.querySelectorAll(".booking-card").forEach((c) => c.remove());

    /* soonest first */
    const sorted = [...bookings].sort(
      (a, b) => (a.date || "").localeCompare(b.date || "") || toMinutes(a.time) - toMinutes(b.time)
    );

    sorted.forEach((b) => {
      const card = document.createElement("article");
      card.className = "booking-card";

      const title = document.createElement("h2");
      title.textContent = b.name;
      card.append(title);

      if (b.trainer) {
        const trainer = document.createElement("p");
        trainer.className = "meta";
        trainer.textContent = b.trainer;
        card.append(trainer);
      }

      const time = document.createElement("p");
      time.className = "time";
      time.textContent = b.date ? `${formatDate(b.date)} · ${b.time}` : b.time;

      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "btn-dark";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", () => {
        bookings = bookings.filter((x) => x.id !== b.id);
        store.set("fz-bookings", bookings);
        render();
      });

      card.append(time, cancel);
      bookingList.insertBefore(card, addCard);
    });
  };

  render();
}

/* ---------- Enter your info page ---------- */
const infoForm = document.querySelector("[data-info-form]");
if (infoForm) {
  const PRICES = { Basic: 20, Standard: 35, Premium: 50 }; /* $ per month */
  const f = infoForm.elements;
  const summary = infoForm.querySelector("[data-summary]");
  const phoneError = infoForm.querySelector("[data-phone-error]");
  const modal = document.querySelector("[data-modal]");
  const sum = (k) => infoForm.querySelector(`[data-sum="${k}"]`);

  /* Jordanian mobile: 077 / 078 / 079 + 7 digits, or +962 / 00962 prefix */
  const JO_PHONE = /^(?:0|\+962|00962)7[789]\d{7}$/;
  const cleanPhone = (v) => v.replace(/[\s-]/g, "");
  const phoneOk = () => JO_PHONE.test(cleanPhone(f.phone.value));

  /* start date = today */
  const today = new Date();
  const startISO = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 10);
  const startText = today.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  /* pre-select the plan chosen on the Membership page */
  const chosen = store.get("fz-plan", null);
  if (chosen) {
    const key = Object.keys(PRICES).find(
      (k) => k.toLowerCase() === String(chosen.plan).toLowerCase()
    );
    if (key) f.plan.value = key;
  }

  let phoneTouched = false;

  const readForm = () => {
    const name = f.name.value.trim();
    const age = Number(f.age.value);
    const plan = f.plan.value;
    const months = Number(f.duration.value);
    const payment = f.payment.value; /* "" if none selected */
    const ok =
      name && phoneOk() && age >= 10 && age <= 100 &&
      PRICES[plan] && months && payment;
    return { ok: Boolean(ok), name, age, plan, months, payment, phone: cleanPhone(f.phone.value) };
  };

  const update = () => {
    const bad = phoneTouched && f.phone.value !== "" && !phoneOk();
    phoneError.hidden = !bad;
    f.phone.setAttribute("aria-invalid", bad ? "true" : "false");

    const s = readForm();
    summary.hidden = !s.ok;
    if (s.ok) {
      sum("plan").textContent = s.plan;
      sum("duration").textContent = s.months === 1 ? "1 month" : `${s.months} months`;
      sum("start").textContent = startText;
      sum("payment").textContent = s.payment;
      sum("total").textContent = `$${PRICES[s.plan] * s.months}`;
    }
  };

  f.phone.addEventListener("blur", () => { phoneTouched = true; update(); });
  infoForm.addEventListener("input", update);
  infoForm.addEventListener("change", update);

  infoForm.addEventListener("submit", (e) => {
    e.preventDefault();
    phoneTouched = true;
    const s = readForm();
    update();
    if (!s.ok) return;

    store.set("fz-member", {
      name: s.name, phone: s.phone, age: s.age,
      plan: s.plan, months: s.months, payment: s.payment,
      start: startISO, total: PRICES[s.plan] * s.months,
    });

    modal.querySelector("[data-modal-name]").textContent = s.name;
    modal.showModal();
  });

  modal.querySelector("[data-modal-close]").addEventListener("click", () => modal.close());

  update();
}