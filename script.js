const API_URL = "https://themba-loans-web.onrender.com";

function fmt(n) {
  return "K " + Math.round(n).toLocaleString("en-US");
}

function monthlyPayment(principal, annualRatePct, months) {
  const r = (annualRatePct / 100) / 12;
  if (r === 0) return principal / months;
  return (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
}

function buildSchedule(principal, annualRatePct, months) {
  const r = (annualRatePct / 100) / 12;
  const payment = monthlyPayment(principal, annualRatePct, months);
  let balance = principal;
  const rows = [];
  for (let m = 1; m <= months; m++) {
    const interest = balance * r;
    const principalPaid = payment - interest;
    balance = Math.max(0, balance - principalPaid);
    rows.push({ month: m, payment, interest, principalPaid, balance });
  }
  return rows;
}

function wireCalculator(prefix) {
  const amt = document.getElementById("amt" + prefix);
  const term = document.getElementById("term" + prefix);
  const rate = document.getElementById("rate" + prefix);
  if (!amt || !term || !rate) return;

  const amtOut = document.getElementById("amtOut" + prefix);
  const termOut = document.getElementById("termOut" + prefix);
  const rateOut = document.getElementById("rateOut" + prefix);
  const monthlyOut = document.getElementById("monthlyOut" + prefix);
  const totalOut = document.getElementById("totalOut" + prefix);
  const interestOut = document.getElementById("interestOut" + prefix);
  const scheduleBody = document.getElementById("scheduleBody");

  function update() {
    const principal = parseFloat(amt.value);
    const months = parseInt(term.value, 10);
    const annualRate = parseFloat(rate.value);

    amtOut.textContent = fmt(principal);
    termOut.textContent = months + (months === 1 ? " month" : " months");
    rateOut.textContent = annualRate + "%";

    const payment = monthlyPayment(principal, annualRate, months);
    const total = payment * months;
    const interest = total - principal;

    monthlyOut.textContent = fmt(payment);
    totalOut.textContent = fmt(total);
    interestOut.textContent = fmt(interest);

    if (scheduleBody) {
      const rows = buildSchedule(principal, annualRate, months);
      scheduleBody.innerHTML = rows.map(r => `
          <tr><td>${r.month}</td><td>${fmt(r.payment)}</td><td>${fmt(r.interest)}</td><td>${fmt(r.principalPaid)}</td><td>${fmt(r.balance)}</td></tr>
        `).join("");
    }
  }

  [amt, term, rate].forEach(el => el.addEventListener("input", update));
  update();
}

wireCalculator("");
wireCalculator("2");

// ---------- contact form ----------
const contactForm = document.getElementById("contactForm");
if (contactForm) {
  contactForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    const data = {
      name: document.getElementById("name").value,
      email: document.getElementById("email").value,
      phone: document.getElementById("phone").value,
      subject: document.getElementById("subject").value,
      message: document.getElementById("message").value
    };

    try {
      const response = await fetch(`${API_URL}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });

      if (!response.ok) throw new Error("Server responded with an error");

      document.getElementById("contactMsg").classList.add("show");
      contactForm.reset();
    } catch (err) {
      console.error("Failed to send message:", err);
      alert("Something went wrong sending your message. Make sure the backend server is running.");
    }
  });
}

// ---------- application form ----------
const applyForm = document.getElementById("applyForm");
if (applyForm) {
  applyForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    const data = {
      fullName: document.getElementById("fullName").value,
      nrc: document.getElementById("nrc").value,
      email: document.getElementById("aEmail").value,
      phone: document.getElementById("aPhone").value,
      loanType: document.getElementById("loanType").value,
      loanAmount: document.getElementById("loanAmount").value,
      loanTerm: document.getElementById("loanTerm").value,
      income: document.getElementById("income").value,
      purpose: document.getElementById("purpose").value
    };

    try {
      const response = await fetch(`${API_URL}/api/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });

      if (!response.ok) throw new Error("Server responded with an error");

      const result = await response.json();
      console.log("Server response:", result);
      document.getElementById("applyMsg").classList.add("show");
      applyForm.reset();
    } catch (err) {
      console.error("Failed to submit application:", err);
      alert("Something went wrong submitting your application. Make sure the backend server is running.");
    }
  });
}

// ---------- auth: toggle between login/signup forms ----------
const showLoginBtn = document.getElementById("showLogin");
const showSignupBtn = document.getElementById("showSignup");
const loginFormEl = document.getElementById("loginForm");
const signupFormEl = document.getElementById("signupForm");
const authTitle = document.getElementById("authTitle");
const authSub = document.getElementById("authSub");
const authError = document.getElementById("authError");

function showError(message) {
  authError.textContent = message;
  authError.style.display = "block";
}
function clearError() {
  authError.style.display = "none";
}

if (showLoginBtn && showSignupBtn) {
  showLoginBtn.addEventListener("click", () => {
    loginFormEl.style.display = "block";
    signupFormEl.style.display = "none";
    authTitle.textContent = "Welcome back";
    authSub.textContent = "Log in to check your loan status and repayment schedule.";
    clearError();
  });

  showSignupBtn.addEventListener("click", () => {
    loginFormEl.style.display = "none";
    signupFormEl.style.display = "block";
    authTitle.textContent = "Create your account";
    authSub.textContent = "Set up an account to track loan applications.";
    clearError();
  });
}

// ---------- real login ----------
if (loginFormEl) {
  loginFormEl.addEventListener("submit", async function (e) {
    e.preventDefault();
    clearError();

    const email = document.getElementById("lEmail").value;
    const password = document.getElementById("lPass").value;

    try {
      const response = await fetch(`${API_URL}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const result = await response.json();

      if (!response.ok) {
        showError(result.error || "Something went wrong logging in.");
        return;
      }

      localStorage.setItem("thembaToken", result.token);
      localStorage.setItem("thembaName", result.fullName);
      localStorage.setItem("thembaIsAdmin", result.isAdmin ? "true" : "false");

      if (result.isAdmin) {
        window.location.href = "admin.html";
      } else {
        window.location.href = "dashboard.html";
      }
    } catch (err) {
      console.error("Login failed:", err);
      showError("Couldn't reach the server. Make sure the backend is running.");
    }
  });
}

// ---------- real signup ----------
if (signupFormEl) {
  signupFormEl.addEventListener("submit", async function (e) {
    e.preventDefault();
    clearError();

    const fullName = document.getElementById("sName").value;
    const email = document.getElementById("sEmail").value;
    const password = document.getElementById("sPass").value;

    try {
      const response = await fetch(`${API_URL}/api/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password })
      });

      const result = await response.json();

      if (!response.ok) {
        showError(result.error || "Something went wrong creating your account.");
        return;
      }
      localStorage.setItem("thembaToken", result.token);
      localStorage.setItem("thembaName", result.fullName);
      localStorage.setItem("thembaIsAdmin", "false");
      window.location.href = "dashboard.html";
    } catch (err) {
      console.error("Signup failed:", err);
      showError("Couldn't reach the server. Make sure the backend is running.");
    }
  });
}

// ---------- admin dashboard ----------
const adminTableBody = document.getElementById("adminApplicationsBody");
if (adminTableBody) {
  const token = localStorage.getItem("thembaToken");
  const isAdmin = localStorage.getItem("thembaIsAdmin") === "true";

  if (!token || !isAdmin) {
    window.location.href = "login.html";
  } else {
    fetch(`${API_URL}/api/admin/applications`, {
      headers: { "Authorization": `Bearer ${token}` }
    })
      .then(res => {
        if (!res.ok) throw new Error("Not authorized");
        return res.json();
      })
      .then(applications => {
        document.getElementById("adminCount").textContent = applications.length;
        adminTableBody.innerHTML = applications.map(a => `
          <tr>
            <td>${a.id}</td>
            <td>${a.fullName}</td>
            <td>${a.email}</td>
            <td>${a.phone}</td>
            <td>${a.loanType}</td>
            <td>${fmt(Number(a.loanAmount))}</td>
            <td>${a.loanTerm} mo</td>
            <td>${new Date(a.submittedAt).toLocaleDateString()}</td>
          </tr>
        `).join("");
      })
      .catch(err => {
        console.error("Failed to load admin data:", err);
        window.location.href = "login.html";
      });
  }
}
