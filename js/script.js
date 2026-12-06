// Starter workout list
const starterWorkouts = [
  { id: 1, name: "Push-Ups", type: "reps", amount: 10, difficulty: "Easy" },
  { id: 2, name: "Bodyweight Squats", type: "reps", amount: 20, difficulty: "Medium" },
  { id: 3, name: "Plank", type: "minutes", amount: 2, difficulty: "Medium" },
  { id: 4, name: "Jumping Jacks", type: "reps", amount: 50, difficulty: "Hard" },
  { id: 5, name: "Walk or Jog", type: "minutes", amount: 15, difficulty: "Easy" }
];

// A harder workout gives a larger profit.
const rewardRates = { Easy: 0.5, Medium: 1, Hard: 1.5 };

function copyStarterWorkouts() {
  return starterWorkouts.map(function(workout) {
    return { ...workout };
  });
}

// Save and load data

function loadData(key, defaultValue) {
  try {
    const savedValue = localStorage.getItem(key);
    return savedValue === null ? defaultValue : JSON.parse(savedValue);
  } catch (error) {
    return defaultValue;
  }
}

const stateKey = "fitWagerState";
const savedState = loadData(stateKey, null);

let workouts, balance, history, activeBet;

// Read the four older keys once so existing workouts and scores still load.
applyState(savedState || {
  workouts: loadData("fitWagerWorkouts", copyStarterWorkouts()),
  balance: loadData("fitWagerBalance", 100),
  history: loadData("fitWagerHistory", []),
  activeBet: loadData("fitWagerActiveBet", null)
});

function applyState(state) {
  workouts = Array.isArray(state.workouts) ? state.workouts : copyStarterWorkouts();
  balance = Number.isFinite(state.balance) && state.balance >= 0 ? state.balance : 100;
  history = Array.isArray(state.history) ? state.history : [];
  activeBet = state.activeBet;
  if (!activeBet || !activeBet.workout || !Number.isFinite(activeBet.wager) ||
      !Number.isFinite(activeBet.payout)) {
    activeBet = null;
  }
}

function saveData() {
  try {
    localStorage.setItem(stateKey, JSON.stringify({ workouts, balance, history, activeBet }));
    return true;
  } catch (error) {
    console.warn("Progress could not be saved in this browser.");
    return false;
  }
}

// Helper functions

function goalText(workout) {
  const unit = workout.type === "reps" ? "rep" : "minute";
  const ending = workout.amount === 1 ? "" : "s";
  return workout.amount + " " + unit + ending;
}

function calculatePayout(wager, difficulty) {
  const profit = wager * rewardRates[difficulty];
  return Math.round(wager + profit);
}

function showMessage(id, text, type) {
  const message = document.getElementById(id);
  message.textContent = text;
  message.className = "message show " + type;
}

function clearMessage(id) {
  const message = document.getElementById(id);
  message.textContent = "";
  message.className = "message";
}

function completedHistory() {
  return history.filter(function(entry) {
    return entry.result === "Completed";
  });
}

function currentStreak() {
  let streak = 0;

  // History is newest first, so stop after the first failed workout.
  for (const entry of history) {
    if (entry.result === "Completed") streak++;
    else break;
  }
  return streak;
}

// Makes a table cell safely with textContent.
function addCell(row, text, className) {
  const cell = document.createElement("td");
  cell.textContent = text;
  if (className) cell.className = className;
  row.appendChild(cell);
  return cell;
}

// Workout game

const workoutSelect = document.getElementById("workoutSelect");
const wagerInput = document.getElementById("wagerAmount");

function renderWorkoutChoices() {
  const previousSelection = workoutSelect.value;
  workoutSelect.innerHTML = "";

  workouts.forEach(function(workout) {
    const option = document.createElement("option");
    option.value = workout.id;
    option.textContent = workout.name;
    workoutSelect.appendChild(option);
  });

  const wagerButton = document.getElementById("placeWagerButton");
  wagerButton.disabled = workouts.length === 0 || balance < 1;
  workoutSelect.disabled = workouts.length === 0;

  if (workouts.length === 0) {
    const option = document.createElement("option");
    option.textContent = "No workouts available";
    workoutSelect.appendChild(option);
  }
  if (workouts.some(function(workout) { return String(workout.id) === previousSelection; })) {
    workoutSelect.value = previousSelection;
  }

  if (balance < 1 && activeBet === null) {
    showMessage(
      "gameMessage",
      "You have 0 points. Open Admin and reset player progress to play again.",
      "error"
    );
  } else {
    clearMessage("gameMessage");
  }

  renderWorkoutPreview();
}

function renderWorkoutPreview() {
  const selectedId = Number(workoutSelect.value);
  const workout = workouts.find(function(item) {
    return item.id === selectedId;
  });
  const preview = document.getElementById("workoutPreview");
  preview.innerHTML = "";

  if (!workout) {
    preview.textContent = "Add a workout in Admin to begin.";
    return;
  }

  const wager = Number(wagerInput.value);
  let payoutLine = "Enter a whole-number wager to see the payout.";
  if (Number.isInteger(wager) && wager > 0) {
    if (wager <= balance) {
      payoutLine = "Payout if you finish: " + calculatePayout(wager, workout.difficulty) + " points total";
    } else {
      payoutLine = "You can wager up to " + balance + " points.";
    }
  }
  const lines = [
    "Goal: " + goalText(workout),
    "Difficulty: " + workout.difficulty,
    payoutLine
  ];

  lines.forEach(function(text, index) {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    if (index === 1) paragraph.className = "difficulty";
    preview.appendChild(paragraph);
  });
}

function renderActiveChallenge() {
  const setup = document.getElementById("betSetup");
  const challenge = document.getElementById("activeChallenge");

  if (activeBet === null) {
    setup.hidden = false;
    challenge.hidden = true;
    return;
  }

  setup.hidden = true;
  challenge.hidden = false;
  document.getElementById("challengeName").textContent = activeBet.workout.name;
  const groupLabel = document.getElementById("challengeGroup");
  groupLabel.hidden = !activeBet.group;
  groupLabel.textContent = activeBet.group ? "Group bet: " + activeBet.group.name : "";
  document.getElementById("challengeGoal").textContent = goalText(activeBet.workout);
  document.getElementById("challengePayout").textContent =
    "Wager: " + activeBet.wager +
    " points | Win payout: " + activeBet.payout + " points";
}

function placeWager(event) {
  event.preventDefault();
  if (activeBet !== null) return;
  clearMessage("gameMessage");
  const workoutId = Number(workoutSelect.value);
  const workout = workouts.find(function(item) {
    return item.id === workoutId;
  });
  const wager = Number(wagerInput.value);

  if (!workout) {
    showMessage("gameMessage", "Choose a valid workout.", "error");
    return;
  }
  if (!Number.isInteger(wager) || wager < 1) {
    showMessage("gameMessage", "Enter a whole-number wager of at least 1.", "error");
    return;
  }
  if (wager > balance) {
    showMessage("gameMessage", "You do not have enough points.", "error");
    return;
  }

  if (!startWorkout(workout, wager)) return;
  renderEverything();
  document.getElementById("challengeName").focus();
}

// Solo and group bets use the same balance and payout rules.
function startWorkout(workout, wager, group = null) {
  if (activeBet || !Number.isSafeInteger(wager) || wager < 1 || wager > balance) {
    return false;
  }
  if (group && history.some(entry => entry.group && entry.group.id === group.id)) {
    return false;
  }

  balance = balance - wager;
  activeBet = {
    workout: { ...workout },
    wager: wager,
    payout: calculatePayout(wager, workout.difficulty),
    group: group
  };

  // A group bet opens Game, so the wager must survive leaving this page.
  if (!saveData() && group) {
    balance = balance + wager;
    activeBet = null;
    return false;
  }
  return true;
}

function finishChallenge(didComplete) {
  if (activeBet === null) return;

  let result;
  let coinChange;

  if (didComplete) {
    balance = balance + activeBet.payout;
    result = "Completed";
    coinChange = activeBet.payout - activeBet.wager;
  } else {
    result = "Failed";
    coinChange = -activeBet.wager;
  }

  history.unshift({
    date: new Date().toLocaleDateString(),
    workoutName: activeBet.workout.name,
    type: activeBet.workout.type,
    amount: activeBet.workout.amount,
    goal: goalText(activeBet.workout),
    result: result,
    coinChange: coinChange,
    group: activeBet.group
  });

  activeBet = null;
  saveData();
  renderEverything();
  if (didComplete) {
    showMessage("gameMessage", "Workout logged. You earned " + coinChange + " points.", "success");
  } else if (balance > 0) {
    showMessage("gameMessage", "Workout logged. You lost " + -coinChange + " points.", "error");
  }
  workoutSelect.focus();
}

if (workoutSelect) {
  workoutSelect.addEventListener("change", renderWorkoutPreview);
  wagerInput.addEventListener("input", renderWorkoutPreview);
  document.getElementById("wagerForm").addEventListener("submit", placeWager);
  document.getElementById("completeButton").addEventListener("click", function() {
    finishChallenge(true);
  });
  document.getElementById("failButton").addEventListener("click", function() {
    finishChallenge(false);
  });
}

// Progress tracker

function renderTracker() {
  const completed = completedHistory();
  const totalReps = completed
    .filter(function(entry) { return entry.type === "reps"; })
    .reduce(function(total, entry) { return total + entry.amount; }, 0);
  const totalMinutes = completed
    .filter(function(entry) { return entry.type === "minutes"; })
    .reduce(function(total, entry) { return total + entry.amount; }, 0);

  document.getElementById("trackerCompleted").textContent = completed.length;
  document.getElementById("trackerReps").textContent = totalReps;
  document.getElementById("trackerMinutes").textContent = totalMinutes;

  const tableBody = document.getElementById("historyBody");
  const emptyMessage = document.getElementById("emptyHistory");
  tableBody.innerHTML = "";
  emptyMessage.hidden = history.length > 0;
  document.getElementById("historyTable").hidden = history.length === 0;

  history.forEach(function(entry) {
    const row = document.createElement("tr");
    const resultClass = entry.result === "Completed" ? "completed" : "failed";
    const coinText = entry.coinChange > 0 ? "+" + entry.coinChange : entry.coinChange;

    addCell(row, entry.date);
    const workoutCell = addCell(row, entry.workoutName);
    if (entry.group) {
      const groupLabel = document.createElement("div");
      groupLabel.className = "small text-body-secondary";
      groupLabel.textContent = "Group bet: " + entry.group.name;
      workoutCell.appendChild(groupLabel);
    }
    addCell(row, entry.goal);
    addCell(row, entry.result, resultClass);
    addCell(row, coinText);
    tableBody.appendChild(row);
  });
}

// Admin page

function login(event) {
  event.preventDefault();
  const pin = document.getElementById("adminPin").value;

  if (pin === "1234") {
    document.getElementById("adminLogin").hidden = true;
    document.getElementById("adminPortal").hidden = false;
    document.getElementById("adminPin").value = "";
    clearMessage("loginMessage");
    document.getElementById("workoutName").focus();
  } else {
    showMessage("loginMessage", "Incorrect PIN.", "error");
  }
}

function logout() {
  document.getElementById("adminLogin").hidden = false;
  document.getElementById("adminPortal").hidden = true;
  resetWorkoutForm();
  document.getElementById("adminPin").focus();
}

function saveWorkout(event) {
  event.preventDefault();
  clearMessage("adminMessage");
  const id = Number(document.getElementById("workoutId").value);
  const name = document.getElementById("workoutName").value.trim();
  const type = document.getElementById("workoutType").value;
  const amount = Number(document.getElementById("workoutAmount").value);
  const difficulty = document.getElementById("workoutDifficulty").value;

  if (name === "" || !Number.isInteger(amount) || amount < 1 || amount > 200) {
    showMessage("adminMessage", "Enter a name and a whole-number goal from 1 to 200.", "error");
    return;
  }

  if (id) {
    const workout = workouts.find(function(item) {
      return item.id === id;
    });
    if (!workout) return;

    workout.name = name;
    workout.type = type;
    workout.amount = amount;
    workout.difficulty = difficulty;
    showMessage("adminMessage", "Workout updated.", "success");
  } else {
    workouts.push({
      id: Date.now(),
      name: name,
      type: type,
      amount: amount,
      difficulty: difficulty
    });
    showMessage("adminMessage", "Workout added.", "success");
  }

  saveData();
  resetWorkoutForm(false);
  renderEverything();
}

function editWorkout(id) {
  const workout = workouts.find(function(item) {
    return item.id === id;
  });
  if (!workout) return;

  document.getElementById("workoutId").value = workout.id;
  document.getElementById("workoutName").value = workout.name;
  document.getElementById("workoutType").value = workout.type;
  document.getElementById("workoutAmount").value = workout.amount;
  document.getElementById("workoutDifficulty").value = workout.difficulty;
  document.getElementById("formTitle").textContent = "Edit Workout";
  document.getElementById("saveWorkoutButton").textContent = "Save Changes";
  document.getElementById("cancelEditButton").hidden = false;
  clearMessage("adminMessage");
  document.getElementById("workoutName").focus();
}

function deleteWorkout(id) {
  const workout = workouts.find(function(item) {
    return item.id === id;
  });
  if (!workout || !confirm("Delete " + workout.name + "?")) return;

  workouts = workouts.filter(function(item) {
    return item.id !== id;
  });
  saveData();
  resetWorkoutForm();
  renderEverything();
}

function resetWorkoutForm(clearNotice = true) {
  document.getElementById("workoutId").value = "";
  document.getElementById("workoutName").value = "";
  document.getElementById("workoutType").value = "reps";
  document.getElementById("workoutAmount").value = 10;
  document.getElementById("workoutDifficulty").value = "Easy";
  document.getElementById("formTitle").textContent = "Add a Workout";
  document.getElementById("saveWorkoutButton").textContent = "Add Workout";
  document.getElementById("cancelEditButton").hidden = true;
  if (clearNotice) clearMessage("adminMessage");
}

function renderAdminWorkouts() {
  const tableBody = document.getElementById("adminWorkoutBody");
  tableBody.innerHTML = "";
  document.getElementById("emptyWorkouts").hidden = workouts.length > 0;

  workouts.forEach(function(workout) {
    const row = document.createElement("tr");
    addCell(row, workout.name);
    addCell(row, goalText(workout));
    addCell(row, workout.difficulty);

    const actionCell = addCell(row, "");
    actionCell.className = "text-nowrap";
    const editButton = document.createElement("button");
    editButton.className = "btn btn-sm btn-outline-secondary";
    editButton.textContent = "Edit";
    editButton.addEventListener("click", function() {
      editWorkout(workout.id);
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "btn btn-sm btn-outline-danger ms-1";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", function() {
      deleteWorkout(workout.id);
    });

    actionCell.append(editButton, deleteButton);
    tableBody.appendChild(row);
  });
}

if (document.getElementById("adminLoginForm")) {
  document.getElementById("adminLoginForm").addEventListener("submit", login);
  document.getElementById("logoutButton").addEventListener("click", logout);
  document.getElementById("workoutForm").addEventListener("submit", saveWorkout);
  document.getElementById("cancelEditButton").addEventListener("click", function() {
    resetWorkoutForm();
  });

  document.getElementById("resetWorkoutsButton").addEventListener("click", function() {
    if (confirm("Replace the list with the starter workouts?")) {
      workouts = copyStarterWorkouts();
      saveData();
      resetWorkoutForm();
      renderEverything();
    }
  });

  document.getElementById("resetPlayerButton").addEventListener("click", function() {
    if (confirm("Reset to 100 points and erase workout history?")) {
      balance = 100;
      history = [];
      activeBet = null;
      saveData();
      renderEverything();
    }
  });
}

// Update the page

function renderHeader() {
  document.getElementById("headerBalance").textContent = balance;
  document.getElementById("headerCompleted").textContent = completedHistory().length;
  document.getElementById("headerStreak").textContent = currentStreak();
}

function renderEverything() {
  if (workoutSelect) {
    renderHeader();
    renderWorkoutChoices();
    renderActiveChallenge();
  }
  if (document.getElementById("historyBody")) renderTracker();
  if (document.getElementById("adminWorkoutBody")) renderAdminWorkouts();
}

renderEverything();

// Some browsers keep the old page in memory when you press Back.
function refreshState() {
  const latestState = loadData(stateKey, null);
  if (latestState) {
    applyState(latestState);
    renderEverything();
    window.dispatchEvent(new Event("workoutstatechange"));
  }
}

window.addEventListener("pageshow", function(event) {
  if (event.persisted) refreshState();
});

window.addEventListener("storage", function(event) {
  if (event.key === stateKey) refreshState();
});
