(function () {
  "use strict";

  var STORAGE_KEY = "scp_complaints";
  var ID_KEY = "scp_next_id";

  var SAMPLE_COMPLAINTS = [
    {
      id: "SC-1024",
      title: "Broken classroom chair",
      category: "Broken Furniture",
      studentName: "Ali Khan",
      studentClass: "10-A",
      description: "One of the classroom chairs is damaged and needs repair.",
      date: "2026-08-30",
      status: "Pending"
    },
    {
      id: "SC-1019",
      title: "Ceiling fan not working",
      category: "Maintenance",
      studentName: "Sara Ahmed",
      studentClass: "10-B",
      description: "The ceiling fan in the classroom has stopped working.",
      date: "2026-08-28",
      status: "In Progress"
    },
    {
      id: "SC-1011",
      title: "Classroom window needs repair",
      category: "Classroom Issue",
      studentName: "Bilal Raza",
      studentClass: "9-A",
      description: "A classroom window does not close properly.",
      date: "2026-08-24",
      status: "Resolved"
    }
  ];

  // ---------- Storage (falls back to in-memory if localStorage is unavailable) ----------
  var memoryStore = {};
  var storageWorks = true;

  var safeStorage = {
    get: function (key) {
      try {
        return storageWorks ? localStorage.getItem(key) : memoryStore[key];
      } catch (e) {
        storageWorks = false;
        return memoryStore[key];
      }
    },
    set: function (key, value) {
      memoryStore[key] = value; // always keep an in-memory copy as backup
      try {
        if (storageWorks) localStorage.setItem(key, value);
      } catch (e) {
        storageWorks = false;
      }
    }
  };

  // ---------- State ----------
  function loadComplaints() {
    var raw = safeStorage.get(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch (e) { /* corrupted data, fall through to sample data */ }
    }
    safeStorage.set(STORAGE_KEY, JSON.stringify(SAMPLE_COMPLAINTS));
    return SAMPLE_COMPLAINTS.slice();
  }

  function saveComplaints(list) {
    safeStorage.set(STORAGE_KEY, JSON.stringify(list));
  }

  function nextComplaintId() {
    var n = parseInt(safeStorage.get(ID_KEY) || "1025", 10);
    safeStorage.set(ID_KEY, String(n + 1));
    return "SC-" + n;
  }

  var complaints = loadComplaints();

  // ---------- Navigation ----------
  var screens = document.querySelectorAll(".screen");
  var navLinks = document.querySelectorAll("[data-screen-target]");
  var menuToggle = document.getElementById("menuToggle");
  var mobileNav = document.getElementById("mobileNav");

  function showScreen(name) {
    screens.forEach(function (s) {
      s.hidden = s.getAttribute("data-screen") !== name;
    });
    updateActiveNav(name);
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    closeMobileNav();

    if (name === "status") renderComplaintList();
    if (name === "home") renderStats();
  }

  function updateActiveNav(name) {
    document.querySelectorAll(".nav-link, .mobile-nav-link").forEach(function (link) {
      var target = link.getAttribute("data-nav");
      link.classList.toggle("is-active", target === name);
    });
  }

  navLinks.forEach(function (el) {
    el.addEventListener("click", function () {
      showScreen(el.getAttribute("data-screen-target"));
    });
  });

  function closeMobileNav() {
    mobileNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
  }

  menuToggle.addEventListener("click", function () {
    var isOpen = mobileNav.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  // ---------- Stats ----------
  function renderStats() {
    var total = complaints.length;
    var pending = complaints.filter(function (c) { return c.status === "Pending"; }).length;
    var progress = complaints.filter(function (c) { return c.status === "In Progress"; }).length;
    var resolved = complaints.filter(function (c) { return c.status === "Resolved"; }).length;

    document.getElementById("statTotal").textContent = total;
    document.getElementById("statPending").textContent = pending;
    document.getElementById("statProgress").textContent = progress;
    document.getElementById("statResolved").textContent = resolved;
  }

  // ---------- Complaint list rendering ----------
  function formatDate(iso) {
    var d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function statusMeta(status) {
    if (status === "In Progress") return { badgeClass: "badge-progress", cardClass: "status-progress" };
    if (status === "Resolved") return { badgeClass: "badge-resolved", cardClass: "status-resolved" };
    return { badgeClass: "badge-pending", cardClass: "status-pending" };
  }

  function renderComplaintList() {
    var listEl = document.getElementById("complaintList");
    var emptyEl = document.getElementById("emptyState");

    if (!complaints.length) {
      listEl.innerHTML = "";
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;

    var sorted = complaints.slice().sort(function (a, b) {
      return new Date(b.date) - new Date(a.date);
    });

    listEl.innerHTML = sorted.map(function (c) {
      var meta = statusMeta(c.status);
      return (
        '<article class="complaint-card ' + meta.cardClass + '">' +
          '<div class="complaint-top">' +
            '<h3 class="complaint-title">' + escapeHtml(c.title) + '</h3>' +
            '<span class="badge ' + meta.badgeClass + '">' + escapeHtml(c.status) + '</span>' +
          '</div>' +
          '<div class="complaint-meta">' +
            '<span><strong>' + escapeHtml(c.category) + '</strong></span>' +
            '<span>Class ' + escapeHtml(c.studentClass) + '</span>' +
            '<span>#' + escapeHtml(c.id) + '</span>' +
            '<span>' + formatDate(c.date) + '</span>' +
          '</div>' +
        '</article>'
      );
    }).join("");
  }

  function escapeHtml(str) {
    var div = document.createElement("div");
    div.textContent = str == null ? "" : String(str);
    return div.innerHTML;
  }

  // ---------- Form validation & submission ----------
  var form = document.getElementById("complaintForm");

  var validators = {
    studentName: function (v) { return v.trim().length > 0; },
    studentClass: function (v) { return v.trim().length > 0; },
    category: function (v) { return v.trim().length > 0; },
    title: function (v) { return v.trim().length > 0; },
    description: function (v) { return v.trim().length > 0; }
  };

  var errorMessages = {
    studentName: "Please enter your full name.",
    studentClass: "Please select your class.",
    category: "Please select a category.",
    title: "Please enter your complaint title.",
    description: "Please describe the problem."
  };

  function setFieldError(name, hasError) {
    var field = document.getElementById(name).closest(".field");
    var errorEl = document.getElementById("err-" + name);
    field.classList.toggle("has-error", hasError);
    errorEl.textContent = hasError ? errorMessages[name] : "";
  }

  function validateForm() {
    var valid = true;
    var firstInvalid = null;
    Object.keys(validators).forEach(function (name) {
      var el = document.getElementById(name);
      var ok = validators[name](el.value);
      setFieldError(name, !ok);
      if (!ok) {
        valid = false;
        if (!firstInvalid) firstInvalid = el;
      }
    });
    if (firstInvalid) firstInvalid.focus();
    return valid;
  }

  // live-clear errors as the student fixes fields
  Object.keys(validators).forEach(function (name) {
    var el = document.getElementById(name);
    el.addEventListener("input", function () {
      if (validators[name](el.value)) setFieldError(name, false);
    });
    el.addEventListener("change", function () {
      if (validators[name](el.value)) setFieldError(name, false);
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validateForm()) {
      showToast("Please fix the highlighted fields.");
      return;
    }

    var newComplaint = {
      id: nextComplaintId(),
      title: document.getElementById("title").value.trim(),
      category: document.getElementById("category").value,
      studentName: document.getElementById("studentName").value.trim(),
      studentClass: document.getElementById("studentClass").value,
      description: document.getElementById("description").value.trim(),
      date: new Date().toISOString().slice(0, 10),
      status: "Pending"
    };

    complaints.push(newComplaint);
    saveComplaints(complaints);

    document.getElementById("successId").textContent = "#" + newComplaint.id;
    form.reset();
    Object.keys(validators).forEach(function (name) { setFieldError(name, false); });

    showScreen("success");
  });

  // ---------- Toast ----------
  var toastEl = document.getElementById("toast");
  var toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("is-visible");
    }, 2800);
  }

  // ---------- Init ----------
  renderStats();
  renderComplaintList();
  showScreen("home");
})();